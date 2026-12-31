//! Sesiones opacas (port de `auth/sessions.js`; la caché está en `routes.rs`).
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::{rngs::OsRng, RngCore};
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use uuid::Uuid;

const MAX_PER_USER: i64 = 10;

fn sha(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

pub async fn create(
    pool: &PgPool,
    user: Uuid,
    agent: &str,
    idle_days: i32,
    absolute_days: i32,
) -> sqlx::Result<String> {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    let token = URL_SAFE_NO_PAD.encode(bytes);
    let agent: String = agent.chars().take(300).collect();
    let mut tx = pool.begin().await?;
    sqlx::query("INSERT INTO sessions (token_hash, user_id, expires_at, absolute_expires_at, user_agent)
                 VALUES ($1, $2, now() + make_interval(days => $3), now() + make_interval(days => $4), NULLIF($5, ''))")
        .bind(sha(&token)).bind(user).bind(idle_days).bind(absolute_days).bind(agent)
        .execute(&mut *tx).await?;
    sqlx::query("DELETE FROM sessions WHERE user_id = $1 AND token_hash NOT IN
                 (SELECT token_hash FROM sessions WHERE user_id = $1 ORDER BY last_seen_at DESC LIMIT $2)")
        .bind(user).bind(MAX_PER_USER).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(token)
}

/// Usuario de una sesión vigente; renueva la sesión si lleva más de 6 horas sin tocarse.
pub async fn resolve(
    pool: &PgPool,
    token: &str,
    idle_days: i32,
) -> sqlx::Result<Option<(Uuid, bool)>> {
    if !(20..=100).contains(&token.len()) {
        return Ok(None);
    }
    let hash = sha(token);
    let row: Option<(Uuid, bool)> = sqlx::query_as(
        "SELECT s.user_id, (now() - s.last_seen_at) > interval '6 hours'
           FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = $1 AND s.expires_at > now() AND s.absolute_expires_at > now() AND u.status = 'active'")
        .bind(&hash).fetch_optional(pool).await?;
    let Some((user, stale)) = row else {
        return Ok(None);
    };
    if stale {
        sqlx::query("UPDATE sessions SET last_seen_at = now(), expires_at = LEAST(absolute_expires_at, now() + make_interval(days => $2)) WHERE token_hash = $1")
            .bind(&hash).bind(idle_days).execute(pool).await?;
    }
    Ok(Some((user, stale)))
}

pub async fn revoke(pool: &PgPool, token: &str) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(sha(token))
        .execute(pool)
        .await?;
    Ok(())
}
