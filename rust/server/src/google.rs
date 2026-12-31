//! Verificación del ID token de Google y alta de cuentas.
use jsonwebtoken::{decode, decode_header, Algorithm, DecodingKey, Validation};
use serde_json::Value;
use sqlx::PgPool;
use std::{
    collections::HashMap,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::sync::Mutex;
use uuid::Uuid;

#[derive(Default)]
struct Keys {
    map: HashMap<String, (String, String)>,
    fetched: Option<Instant>,
}

#[derive(Default)]
pub struct Google {
    keys: Mutex<Keys>,
    http: reqwest::Client,
}

pub enum Reject {
    Invalid,
    Unavailable,
}

impl Google {
    async fn key(&self, kid: &str) -> Result<Option<(String, String)>, Reject> {
        let mut keys = self.keys.lock().await;
        let age = keys.fetched.map(|t| t.elapsed());
        let stale = age.map_or(true, |a| a > Duration::from_secs(3600));
        let rotated =
            !keys.map.contains_key(kid) && age.is_some_and(|a| a > Duration::from_secs(60));
        if stale || rotated {
            let body: Result<Value, reqwest::Error> = async {
                self.http
                    .get("https://www.googleapis.com/oauth2/v3/certs")
                    .timeout(Duration::from_secs(8))
                    .send()
                    .await?
                    .error_for_status()?
                    .json()
                    .await
            }
            .await;
            match body {
                Ok(v) => {
                    let next: HashMap<_, _> = v["keys"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .filter_map(|k| {
                            Some((
                                k["kid"].as_str()?.into(),
                                (k["n"].as_str()?.into(), k["e"].as_str()?.into()),
                            ))
                        })
                        .collect();
                    if !next.is_empty() {
                        *keys = Keys {
                            map: next,
                            fetched: Some(Instant::now()),
                        };
                    }
                }
                Err(_) if keys.map.is_empty() => return Err(Reject::Unavailable),
                Err(_) => {}
            }
        }
        Ok(keys.map.get(kid).cloned())
    }

    pub async fn verify(&self, token: &str, client_id: &str) -> Result<Value, Reject> {
        if client_id.is_empty() || token.len() > 4096 {
            return Err(Reject::Invalid);
        }
        let kid = decode_header(token)
            .ok()
            .and_then(|h| h.kid)
            .ok_or(Reject::Invalid)?;
        let (n, e) = self.key(&kid).await?.ok_or(Reject::Invalid)?;
        let key = DecodingKey::from_rsa_components(&n, &e).map_err(|_| Reject::Invalid)?;
        let mut rules = Validation::new(Algorithm::RS256);
        rules.set_audience(&[client_id]);
        rules.set_issuer(&["https://accounts.google.com", "accounts.google.com"]);
        rules.set_required_spec_claims(&["exp", "aud", "iss", "sub"]);
        rules.leeway = 30;
        let claims = decode::<Value>(token, &key, &rules)
            .map_err(|_| Reject::Invalid)?
            .claims;
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs());
        let issued_ok = claims["iat"].as_u64().is_some_and(|t| t <= now + 300);
        let sub_ok = claims["sub"]
            .as_str()
            .is_some_and(|s| !s.is_empty() && s.len() <= 64);
        if issued_ok && sub_ok {
            Ok(claims)
        } else {
            Err(Reject::Invalid)
        }
    }
}

/// Devuelve el usuario, o `None` si la cuenta está suspendida.
pub async fn login(pool: &PgPool, claims: &Value) -> sqlx::Result<Option<Uuid>> {
    let sub = claims["sub"].as_str().unwrap_or_default();
    let cut = |k: &str, n: usize| {
        claims[k]
            .as_str()
            .map(|s| s.chars().take(n).collect::<String>())
    };
    let (email, name) = (cut("email", 254), cut("name", 120));
    let picture = cut("picture", 500).filter(|p| p.starts_with("https://"));
    let verified = claims["email_verified"] == true || claims["email_verified"] == "true";
    let find = "SELECT i.user_id, u.status FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = 'google' AND i.subject = $1";
    let mut row: Option<(Uuid, String)> =
        sqlx::query_as(find).bind(sub).fetch_optional(pool).await?;
    if row.is_none() {
        let mut tx = pool.begin().await?;
        let id: Uuid = sqlx::query_scalar("INSERT INTO users DEFAULT VALUES RETURNING id")
            .fetch_one(&mut *tx)
            .await?;
        let added = sqlx::query("INSERT INTO identities (provider, subject, user_id) VALUES ('google', $1, $2) ON CONFLICT DO NOTHING")
            .bind(sub).bind(id).execute(&mut *tx).await?.rows_affected();
        // Dos pestañas a la vez: gana la primera y esta se deshace.
        if added == 1 {
            tx.commit().await?;
        } else {
            tx.rollback().await?;
        }
        row = sqlx::query_as(find).bind(sub).fetch_optional(pool).await?;
    }
    let Some((id, status)) = row else {
        return Err(sqlx::Error::RowNotFound);
    };
    if status != "active" {
        return Ok(None);
    }
    sqlx::query("UPDATE users SET email = $2, email_verified = $3, name = $4, picture = $5, last_login_at = now() WHERE id = $1")
        .bind(id).bind(email).bind(verified).bind(name).bind(picture).execute(pool).await?;
    Ok(Some(id))
}
