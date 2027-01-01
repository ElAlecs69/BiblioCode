//! Rutas de ingreso y sesión.
use crate::{error, App};
use axum::{
    extract::{rejection::JsonRejection, ConnectInfo, DefaultBodyLimit, Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use bibliocode_server::{
    chat, clans, duels, google, league, profile, sessions, state, translation, war, xp,
};
use bibliocode_server_lib::{errors::HttpError, validate};
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::{
    net::SocketAddr,
    time::{Duration, Instant},
};
use uuid::Uuid;

const COOKIE: &str = "bc_sid";
type Peer = ConnectInfo<SocketAddr>;
type Reply = Result<Response, Response>;

fn internal<E: std::fmt::Display>(e: E) -> Response {
    eprintln!("[api] {e}");
    error(
        StatusCode::INTERNAL_SERVER_ERROR,
        "internal",
        "Error interno. Inténtalo de nuevo.",
    )
}

fn limit(app: &App, key: String, max: u32) -> Result<(), Response> {
    app.limiter
        .hit(key, max, Duration::from_secs(60))
        .map_err(|wait| {
            let mut res = error(
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
                "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.",
            );
            res.headers_mut().insert(header::RETRY_AFTER, wait.into());
            res
        })
}

// Límite general por IP y el propio de la ruta.
fn guard(
    app: &App,
    headers: &HeaderMap,
    peer: SocketAddr,
    name: &str,
    max: u32,
) -> Result<(), Response> {
    let forwarded = (app.cfg.trust_proxy > 0)
        .then(|| headers.get("x-forwarded-for")?.to_str().ok())
        .flatten()
        .and_then(|v| {
            v.split(',')
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .rev()
                .nth(app.cfg.trust_proxy - 1)
        });
    let ip = forwarded.map_or_else(|| peer.ip().to_string(), String::from);
    limit(app, format!("ip:{ip}"), app.cfg.rate_ip)?;
    limit(app, format!("{name}:{ip}"), max)
}

fn cookie(app: &App, value: &str, max_age: i64) -> (header::HeaderName, String) {
    let secure = if app.cfg.cookie_secure {
        "; Secure"
    } else {
        ""
    };
    (
        header::SET_COOKIE,
        format!("{COOKIE}={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure}"),
    )
}

fn token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::COOKIE)?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|p| p.trim().strip_prefix(COOKIE)?.strip_prefix('='))
}

// Sesión vigente, con caché de 60 s. Devuelve (usuario, renovar cookie).
async fn session(app: &App, headers: &HeaderMap) -> Result<(Uuid, String, bool), Response> {
    let unauthorized = || {
        let body = error(
            StatusCode::UNAUTHORIZED,
            "unauthorized",
            "Inicia sesión para continuar.",
        );
        ([cookie(app, "", 0)], body).into_response()
    };
    let t = token(headers).ok_or_else(unauthorized)?.to_string();
    let cached = app
        .cache
        .lock()
        .unwrap()
        .get(&t)
        .filter(|c| c.1 > Instant::now())
        .map(|c| c.0);
    let (user, stale) = match cached {
        Some(user) => (user, false),
        None => {
            let found = sessions::resolve(&app.pool, &t, app.cfg.idle_days)
                .await
                .map_err(internal)?;
            let (user, stale) = found.ok_or_else(unauthorized)?;
            let mut cache = app.cache.lock().unwrap();
            if cache.len() >= 100_000 {
                cache.clear();
            }
            cache.insert(t.clone(), (user, Instant::now() + Duration::from_secs(60)));
            (user, stale)
        }
    };
    limit(app, format!("u:{user}"), app.cfg.rate_user)?;
    Ok((user, t, stale))
}

async fn config(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "config", app.cfg.rate_ip)?;
    let id = &app.cfg.google_client_id;
    Ok(
        Json(
            json!({ "googleClientId": (!id.is_empty()).then_some(id), "enabled": !id.is_empty() }),
        )
        .into_response(),
    )
}

async fn nonce(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "nonce", 30)?;
    let mut bytes = [0u8; 18];
    OsRng.fill_bytes(&mut bytes);
    let nonce = URL_SAFE_NO_PAD.encode(bytes);
    sqlx::query("INSERT INTO auth_nonces (nonce_hash, expires_at) VALUES ($1, now() + interval '15 minutes')")
        .bind(Sha256::digest(nonce.as_bytes()).to_vec()).execute(&app.pool).await.map_err(internal)?;
    Ok(Json(json!({ "nonce": nonce })).into_response())
}

async fn sign_in(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "login", 20)?;
    let bad = || {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    };
    let Json(body) = body.map_err(|_| bad())?;
    let credential = body["credential"].as_str().ok_or_else(bad)?;
    let invalid = || {
        error(
            StatusCode::UNAUTHORIZED,
            "unauthorized",
            "Token de Google no válido.",
        )
    };
    let claims = app
        .google
        .verify(credential, &app.cfg.google_client_id)
        .await
        .map_err(|e| match e {
            google::Reject::Invalid => invalid(),
            google::Reject::Unavailable => internal("no se pudieron obtener las claves de Google"),
        })?;
    let nonce = claims["nonce"].as_str().unwrap_or_default();
    let used = sqlx::query("DELETE FROM auth_nonces WHERE nonce_hash = $1 AND expires_at > now()")
        .bind(Sha256::digest(nonce.as_bytes()).to_vec())
        .execute(&app.pool)
        .await
        .map_err(internal)?;
    if used.rows_affected() != 1 {
        return Err(invalid());
    }
    let user = google::login(&app.pool, &claims)
        .await
        .map_err(internal)?
        .ok_or_else(|| {
            error(
                StatusCode::FORBIDDEN,
                "account_disabled",
                "Esta cuenta no está disponible.",
            )
        })?;
    let agent = headers
        .get(header::USER_AGENT)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    let t = sessions::create(
        &app.pool,
        user,
        agent,
        app.cfg.idle_days,
        app.cfg.absolute_days,
    )
    .await
    .map_err(internal)?;
    let max_age = i64::from(app.cfg.idle_days) * 86400;
    let me = profile::me(&app.pool, user).await.map_err(internal)?;
    Ok(([cookie(&app, &t, max_age)], Json(me)).into_response())
}

async fn logout(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, t, _) = session(&app, &headers).await?;
    app.cache.lock().unwrap().remove(&t);
    sessions::revoke(&app.pool, &t).await.map_err(internal)?;
    Ok(([cookie(&app, "", 0)], Json(json!({ "ok": true }))).into_response())
}

async fn logout_all(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (user, _, _) = session(&app, &headers).await?;
    app.cache.lock().unwrap().retain(|_, c| c.0 != user);
    sqlx::query("DELETE FROM sessions WHERE user_id = $1")
        .bind(user)
        .execute(&app.pool)
        .await
        .map_err(internal)?;
    Ok(([cookie(&app, "", 0)], Json(json!({ "ok": true }))).into_response())
}

async fn username_available(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Query<HashMap<String, String>>,
) -> Reply {
    guard(&app, &headers, peer, "uname-ip", app.cfg.rate_ip)?;
    let (user, t, stale) = session(&app, &headers).await?;
    limit(&app, format!("uname:{user}"), 40)?;
    let name = validate::username(q.get("u").map_or("", String::as_str))
        .map_err(|e| error(StatusCode::BAD_REQUEST, &e.code, &e.message))?;
    let taken: Option<i32> = sqlx::query_scalar("SELECT 1 FROM profiles WHERE username = $1")
        .bind(&name)
        .fetch_optional(&app.pool)
        .await
        .map_err(internal)?;
    let mut res = Json(json!({ "available": taken.is_none() })).into_response();
    if stale {
        let (key, value) = cookie(&app, &t, i64::from(app.cfg.idle_days) * 86400);
        if let Ok(value) = value.parse() {
            res.headers_mut().insert(key, value);
        }
    }
    Ok(res)
}

async fn my_league(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "league-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("league:{user}"), 60)?;
    let view = league::mine(&app.pool, user)
        .await
        .map_err(internal)?
        .ok_or_else(|| {
            error(
                StatusCode::FORBIDDEN,
                "profile_required",
                "Primero crea tu perfil.",
            )
        })?;
    Ok(Json(view).into_response())
}

async fn me(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "me", app.cfg.rate_ip)?;
    let (user, t, stale) = session(&app, &headers).await?;
    let view = profile::me(&app.pool, user)
        .await
        .map_err(internal)?
        .ok_or_else(|| {
            error(
                StatusCode::UNAUTHORIZED,
                "unauthorized",
                "Inicia sesión para continuar.",
            )
        })?;
    let mut res = Json(view).into_response();
    if stale {
        let (key, value) = cookie(&app, &t, i64::from(app.cfg.idle_days) * 86400);
        if let Ok(value) = value.parse() {
            res.headers_mut().insert(key, value);
        }
    }
    Ok(res)
}

async fn delete_me(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "delete-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    app.limiter
        .hit(format!("delete:{user}"), 3, Duration::from_secs(3600))
        .map_err(|wait| {
            let mut response = error(
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
                "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.",
            );
            response
                .headers_mut()
                .insert(header::RETRY_AFTER, wait.into());
            response
        })?;
    let Json(body) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if body.get("confirm").and_then(Value::as_str) != Some("DELETE") {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "confirm_required",
            "Confirma el borrado enviando confirm: \"DELETE\".",
        ));
    }
    if !profile::delete_account(&app.pool, user)
        .await
        .map_err(internal)?
    {
        return Err(error(
            StatusCode::NOT_FOUND,
            "not_found",
            "La cuenta ya no existe.",
        ));
    }
    app.cache
        .lock()
        .unwrap()
        .retain(|_, cached| cached.0 != user);
    Ok(([cookie(&app, "", 0)], Json(json!({ "ok": true }))).into_response())
}

async fn get_state(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "state-get", 30).await?;
    Ok(Json(state::get(&app.pool, user).await.map_err(internal)?).into_response())
}

async fn put_state(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "state-put", 30).await?;
    let bad = |code: &str, message: &str| error(StatusCode::BAD_REQUEST, code, message);
    let Json(body) = body.map_err(|_| bad("invalid_body", "Petición no válida."))?;
    if !body.is_object() {
        return Err(bad("invalid_body", "El cuerpo debe ser un objeto JSON."));
    }
    let data = body
        .get("data")
        .filter(|v| v.is_object())
        .ok_or_else(|| bad("invalid_data", "Falta «data»."))?;
    let max_version = (1u64 << 52) as f64;
    let base_version = body
        .get("baseVersion")
        .and_then(Value::as_f64)
        .filter(|n| n.is_finite() && n.fract() == 0.0 && *n >= 0.0 && *n <= max_version)
        .map(|n| n as i64)
        .ok_or_else(|| {
            bad(
                "invalid_baseVersion",
                "«baseVersion» debe ser un entero entre 0 y 4503599627370496.",
            )
        })?;

    match state::put(&app.pool, user, base_version, data, app.cfg.state_max_bytes)
        .await
        .map_err(internal)?
    {
        state::PutResult::Saved(out) => Ok(Json(out).into_response()),
        state::PutResult::TooLarge => Err(bad(
            "state_too_large",
            "El progreso es demasiado grande para sincronizarse.",
        )),
        state::PutResult::Conflict => {
            let current = state::get(&app.pool, user).await.map_err(internal)?;
            Err((
                StatusCode::CONFLICT,
                Json(json!({ "error": {
                    "code": "state_conflict",
                    "message": "Tu progreso cambió en otro dispositivo.",
                    "current": current,
                }})),
            )
                .into_response())
        }
    }
}

// `validate::username` usa el código de `?u=`; en el cuerpo el campo se llama `username`.
fn bad_username(mut e: HttpError) -> Response {
    e.code = "invalid_username".into();
    error(StatusCode::BAD_REQUEST, &e.code, &e.message)
}

async fn create_profile(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "profile-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("profile-create:{user}"), 10)?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let invalid = |e: HttpError| error(StatusCode::BAD_REQUEST, &e.code, &e.message);
    let text = |k: &'static str| b[k].as_str().unwrap_or_default();
    let new = profile::NewProfile {
        username: validate::username(text("username")).map_err(bad_username)?,
        display_name: validate::display_name(text("displayName")).map_err(invalid)?,
        country: validate::country(text("country")).map_err(invalid)?,
        tz: b
            .get("tz")
            .map(|v| validate::tz(v.as_str().unwrap_or_default()))
            .transpose()
            .map_err(invalid)?,
        avatar: validate::avatar(&b["avatar"]).map_err(invalid)?,
    };
    profile::create(&app.pool, user, new)
        .await
        .map_err(|e| match e {
            profile::CreateError::Http(e) => error(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
                &e.code,
                &e.message,
            ),
            profile::CreateError::Db(e) => internal(e),
        })?;
    let view = profile::me(&app.pool, user).await.map_err(internal)?;
    Ok(Json(view).into_response())
}

async fn patch_profile(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "profile-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("profile-edit:{user}"), 20)?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if !b.is_object() {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "El cuerpo debe ser un objeto JSON.",
        ));
    }
    let invalid = |e: HttpError| error(StatusCode::BAD_REQUEST, &e.code, &e.message);
    let text = |k: &str| b.get(k).map(|v| v.as_str().unwrap_or_default());
    let changes = profile::Patch {
        username: text("username")
            .map(validate::username)
            .transpose()
            .map_err(bad_username)?,
        display_name: text("displayName")
            .map(validate::display_name)
            .transpose()
            .map_err(invalid)?,
        country: text("country")
            .map(validate::country)
            .transpose()
            .map_err(invalid)?,
        tz: text("tz").map(validate::tz).transpose().map_err(invalid)?,
        avatar: b
            .get("avatar")
            .map(validate::avatar)
            .transpose()
            .map_err(invalid)?,
    };
    profile::patch(&app.pool, user, changes)
        .await
        .map_err(|e| match e {
            profile::CreateError::Http(e) => error(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
                &e.code,
                &e.message,
            ),
            profile::CreateError::Db(e) => internal(e),
        })?;
    let view = profile::me(&app.pool, user).await.map_err(internal)?;
    Ok(Json(view).into_response())
}

async fn add_xp(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "xp-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("xp:{user}"), 60)?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let device = b["device"]
        .as_str()
        .map(str::trim)
        .filter(|d| {
            (8..=64).contains(&d.len())
                && d.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
        })
        .ok_or_else(|| {
            error(
                StatusCode::BAD_REQUEST,
                "invalid_device",
                "«device» no tiene un formato válido.",
            )
        })?;
    let int = |k: &str, max: i64| {
        b[k].as_f64()
            .filter(|n| n.fract() == 0.0 && *n >= 1.0 && *n <= max as f64)
            .map(|n| n as i64)
            .ok_or_else(|| {
                error(
                    StatusCode::BAD_REQUEST,
                    &format!("invalid_{k}"),
                    &format!("«{k}» debe ser un entero entre 1 y {max}."),
                )
            })
    };
    let seq = int("seq", 1 << 52)?;
    let amount = int("xp", app.cfg.xp_max_batch)?;
    let out = xp::credit(&app.pool, user, device, seq, amount, app.cfg.xp_max_day)
        .await
        .map_err(internal)?
        .ok_or_else(|| {
            error(
                StatusCode::FORBIDDEN,
                "profile_required",
                "Primero crea tu perfil.",
            )
        })?;
    Ok(Json(out).into_response())
}

async fn xp_series(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "xp-series-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("xp-series:{user}"), 60)?;
    let out = xp::series(&app.pool, user)
        .await
        .map_err(internal)?
        .ok_or_else(|| {
            error(
                StatusCode::FORBIDDEN,
                "profile_required",
                "Primero crea tu perfil.",
            )
        })?;
    Ok(Json(out).into_response())
}

async fn put_stats(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "stats-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("stats:{user}"), 30)?;
    let bad = |code: &str, message: &str| error(StatusCode::BAD_REQUEST, code, message);
    let Json(b) = body.map_err(|_| bad("invalid_body", "Petición no válida."))?;
    let int = |v: &Value, k: &str, max: i64| {
        v.as_f64()
            .filter(|n| n.fract() == 0.0 && *n >= 0.0 && *n <= max as f64)
            .map(|n| n as i64)
            .ok_or_else(|| {
                bad(
                    &format!("invalid_{k}"),
                    &format!("«{k}» debe ser un entero entre 0 y {max}."),
                )
            })
    };
    let mut courses = serde_json::Map::new();
    if let Some(v) = b.get("courses") {
        let map = v
            .as_object()
            .ok_or_else(|| bad("invalid_courses", "«courses» debe ser un objeto."))?;
        for (k, v) in map.iter().take(20) {
            let key: String = k.chars().take(40).collect();
            let score = int(v, "courses", 10_000_000)?;
            if app.cfg.courses.contains(&key) {
                courses.insert(key, score.into());
            }
        }
    }
    let or = |k: &str, d: i64| {
        if b[k].is_null() {
            Value::from(d)
        } else {
            b[k].clone()
        }
    };
    let streak = int(&b["streak"], "streak", 20_000)?;
    let best = int(&or("best", streak), "best", 20_000)?;
    let stats = json!({
        "streak": streak, "best": best.max(streak),
        "top3": int(&or("top3", 0), "top3", 1_000_000)?,
        "lessons": int(&or("lessons", 0), "lessons", 1_000_000)?,
        "courses": courses,
    });
    if !profile::put_stats(&app.pool, user, &stats)
        .await
        .map_err(internal)?
    {
        return Err(error(
            StatusCode::FORBIDDEN,
            "profile_required",
            "Primero crea tu perfil.",
        ));
    }
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn import_xp(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "xp-import-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    app.limiter
        .hit(format!("xp-import:{user}"), 5, Duration::from_secs(3600))
        .map_err(|_| {
            error(
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
                "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.",
            )
        })?;
    let bad = |message: &str| error(StatusCode::BAD_REQUEST, "invalid_history", message);
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let entries = b["history"]
        .as_object()
        .ok_or_else(|| bad("Falta «history»."))?;
    if entries.len() > 1105 {
        return Err(bad("El historial es demasiado largo."));
    }
    let mut history = std::collections::BTreeMap::new();
    for (day, n) in entries {
        let shape = day.len() == 10
            && day.bytes().enumerate().all(|(i, c)| {
                if i == 4 || i == 7 {
                    c == b'-'
                } else {
                    c.is_ascii_digit()
                }
            });
        if !shape {
            return Err(bad("Fecha no válida en el historial."));
        }
        let xp = n
            .as_f64()
            .filter(|n| n.fract() == 0.0 && *n >= 0.0 && *n <= app.cfg.xp_max_day as f64)
            .ok_or_else(|| bad("El historial tiene una cantidad de EXP no válida."))?;
        history.insert(day.clone(), xp as i64);
    }
    let out = xp::import(&app.pool, user, &history, app.cfg.xp_max_day)
        .await
        .map_err(|e| match e {
            profile::CreateError::Http(e) => error(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
                &e.code,
                &e.message,
            ),
            profile::CreateError::Db(e) => internal(e),
        })?;
    Ok(Json(out).into_response())
}

// Sesión más límites de IP y de la ruta, para las rutas de clanes.
async fn clan_user(
    app: &App,
    headers: &HeaderMap,
    peer: SocketAddr,
    name: &str,
    max: u32,
) -> Result<Uuid, Response> {
    guard(app, headers, peer, &format!("{name}-ip"), app.cfg.rate_ip)?;
    let (user, _, _) = session(app, headers).await?;
    limit(app, format!("{name}:{user}"), max)?;
    Ok(user)
}

fn clan_error(e: profile::CreateError) -> Response {
    match e {
        profile::CreateError::Http(e) => {
            let mut res = error(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
                &e.code,
                &e.message,
            );
            if let Some(wait) = e.retry_after_sec {
                res.headers_mut().insert(header::RETRY_AFTER, wait.into());
            }
            res
        }
        profile::CreateError::Db(e) => internal(e),
    }
}

fn clan_id(raw: &str) -> Result<Uuid, Response> {
    Uuid::parse_str(raw)
        .ok()
        .filter(|_| raw.len() == 36)
        .ok_or_else(|| {
            error(
                StatusCode::BAD_REQUEST,
                "invalid_id",
                "«id» no tiene un formato válido.",
            )
        })
}

fn duel_error(e: duels::Error) -> Response {
    match e {
        duels::Error::Http(e) => error(
            StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
            &e.code,
            &e.message,
        ),
        duels::Error::Db(e) => internal(e),
    }
}

fn duel_text(body: &Value, field: &str, min: usize, max: usize) -> Result<String, Response> {
    let bad = |message: String| {
        error(
            StatusCode::BAD_REQUEST,
            &format!("invalid_{field}"),
            &message,
        )
    };
    let value = body
        .get(field)
        .filter(|v| !v.is_null())
        .ok_or_else(|| bad(format!("Falta «{field}».")))?;
    let text = value
        .as_str()
        .ok_or_else(|| bad(format!("«{field}» debe ser texto.")))?
        .trim();
    let length = text.encode_utf16().count();
    if length < min || length > max {
        return Err(bad(format!(
            "«{field}» debe tener entre {min} y {max} caracteres."
        )));
    }
    Ok(text.to_owned())
}

fn duel_int(body: &Value, field: &str, min: i64, max: i64) -> Result<i16, Response> {
    let bad = |message: String| {
        error(
            StatusCode::BAD_REQUEST,
            &format!("invalid_{field}"),
            &message,
        )
    };
    let value = body
        .get(field)
        .filter(|v| !v.is_null())
        .ok_or_else(|| bad(format!("Falta «{field}».")))?;
    let number = value
        .as_f64()
        .filter(|n| n.is_finite() && n.fract() == 0.0 && *n >= min as f64 && *n <= max as f64)
        .ok_or_else(|| bad(format!("«{field}» debe ser un entero entre {min} y {max}.")))?;
    Ok(number as i16)
}

fn duel_uuid(raw: &str, field: &str) -> Result<Uuid, Response> {
    let text = raw.trim();
    if !(36..=36).contains(&text.encode_utf16().count()) {
        return Err(error(
            StatusCode::BAD_REQUEST,
            &format!("invalid_{field}"),
            &format!("«{field}» debe tener entre 36 y 36 caracteres."),
        ));
    }
    let invalid = || {
        error(
            StatusCode::BAD_REQUEST,
            &format!("invalid_{field}"),
            &format!("«{field}» no tiene un formato válido."),
        )
    };
    if text.len() != 36
        || !text.bytes().enumerate().all(|(i, b)| {
            matches!(i, 8 | 13 | 18 | 23) && b == b'-'
                || !matches!(i, 8 | 13 | 18 | 23) && b.is_ascii_hexdigit()
        })
    {
        return Err(invalid());
    }
    Uuid::parse_str(text).map_err(|_| invalid())
}

fn translation_error(e: translation::Error) -> Response {
    match e {
        translation::Error::Http(e) => {
            let mut response = error(
                StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST),
                &e.code,
                &e.message,
            );
            if let Some(retry) = e.retry_after_sec {
                response
                    .headers_mut()
                    .insert(header::RETRY_AFTER, retry.into());
            }
            response
        }
        translation::Error::Db(e) => internal(e),
    }
}

async fn translation_health(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    guard(&app, &headers, peer, "tr-health", 120)?;
    Ok(Json(app.translator.health()).into_response())
}

async fn translation_languages(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    guard(&app, &headers, peer, "tr-lang", 30)?;
    Ok(Json(app.translator.languages()).into_response())
}

async fn translation_translate(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "tr", 90)?;
    let Json(body) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if !body.is_object() {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "El cuerpo debe ser un objeto JSON.",
        ));
    }
    let texts = body["texts"].as_array().map_or(&[][..], Vec::as_slice);
    let target = body["target"].as_str();
    let target3 = body["target3"].as_str();
    let translated = app
        .translator
        .translate(&app.pool, texts, target, target3)
        .await
        .map_err(translation_error)?;
    Ok(Json(translated).into_response())
}

fn duel_rules(app: &App) -> duels::Rules {
    duels::Rules {
        rounds: app.cfg.duel_rounds,
        max_rounds: app.cfg.duel_max_rounds,
        countdown_sec: app.cfg.duel_countdown_sec,
        gap_sec: app.cfg.duel_gap_sec,
        lockout_sec: app.cfg.duel_lockout_sec,
        max_attempts: app.cfg.duel_max_attempts,
        invite_ttl_min: app.cfg.duel_invite_ttl_min,
        queue_ttl_min: app.cfg.duel_queue_ttl_min,
    }
}

async fn duel_catalog(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    clan_user(&app, &headers, peer, "duel-meta", 60).await?;
    Ok(Json(duels::catalog()).into_response())
}

async fn duel_current(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-current", 240).await?;
    Ok(Json(
        duels::current(&app.pool, duel_rules(&app), user)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_history(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-meta", 60).await?;
    Ok(Json(duels::history(&app.pool, user).await.map_err(internal)?).into_response())
}

async fn duel_queue_join(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-queue", 30).await?;
    let Json(body) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if !body.is_object() {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "El cuerpo debe ser un objeto JSON.",
        ));
    }
    let course = duel_text(&body, "courseId", 0, 60)?;
    let tier = duel_int(&body, "tier", 1, 3)?;
    Ok(Json(
        duels::queue_join(&app.pool, duel_rules(&app), user, &course, tier)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_queue_leave(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-queue", 60).await?;
    Ok(Json(
        duels::queue_leave(&app.pool, user)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn duel_challenge(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "duel-challenge-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    app.limiter
        .hit(
            format!("duel-challenge:{user}"),
            20,
            Duration::from_secs(3600),
        )
        .map_err(|wait| {
            let mut response = error(
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
                "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.",
            );
            response
                .headers_mut()
                .insert(header::RETRY_AFTER, wait.into());
            response
        })?;
    let Json(body) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if !body.is_object() {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "El cuerpo debe ser un objeto JSON.",
        ));
    }
    let opponent_text = duel_text(&body, "opponentId", 36, 36)?;
    let opponent = duel_uuid(&opponent_text, "opponentId")?;
    let course = duel_text(&body, "courseId", 0, 60)?;
    let tier = duel_int(&body, "tier", 1, 3)?;
    Ok(Json(
        duels::challenge(&app.pool, duel_rules(&app), user, opponent, &course, tier)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_accept(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-act", 60).await?;
    Ok(Json(
        duels::accept(&app.pool, duel_rules(&app), user, duel_uuid(&id, "id")?)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_decline(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-act", 60).await?;
    Ok(Json(
        duels::decline(&app.pool, duel_rules(&app), user, duel_uuid(&id, "id")?)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_cancel(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-act", 60).await?;
    Ok(Json(
        duels::cancel(&app.pool, duel_rules(&app), user, duel_uuid(&id, "id")?)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_forfeit(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-act", 60).await?;
    Ok(Json(
        duels::forfeit(&app.pool, duel_rules(&app), user, duel_uuid(&id, "id")?)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_get(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-get", 300).await?;
    Ok(Json(
        duels::get(&app.pool, duel_rules(&app), user, duel_uuid(&id, "id")?)
            .await
            .map_err(duel_error)?,
    )
    .into_response())
}

async fn duel_answer(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "duel-answer", 120).await?;
    let Json(body) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    if !body.is_object() {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "El cuerpo debe ser un objeto JSON.",
        ));
    }
    let round = duel_int(&body, "round", 1, 5)?;
    let answer = duel_text(&body, "answer", 1, 200)?;
    Ok(Json(
        duels::answer(
            &app.pool,
            duel_rules(&app),
            user,
            duel_uuid(&id, "id")?,
            round,
            &answer,
        )
        .await
        .map_err(duel_error)?,
    )
    .into_response())
}

async fn my_clan(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "clans", 60).await?;
    let id = clans::mine_id(&app.pool, user).await.map_err(internal)?;
    Ok(Json(json!({ "id": id.map(|i| i.to_string()) })).into_response())
}

async fn list_clans(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Query<HashMap<String, String>>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-list", 90).await?;
    let bad = |code: &str, message: &str| error(StatusCode::BAD_REQUEST, code, message);
    let search = q.get("q").map_or("", |s| s.trim());
    if search.encode_utf16().count() > 40 {
        return Err(bad("invalid_q", "«q» debe tener entre 0 y 40 caracteres."));
    }
    let number = |k: &str, default: i64| q.get(k).map_or(Some(default), |v| v.parse::<i64>().ok());
    let size = number("limit", 30)
        .filter(|n| (1..=60).contains(n))
        .ok_or_else(|| bad("invalid_limit", "«limit» debe ser un entero entre 1 y 60."))?;
    let offset = number("offset", 0)
        .filter(|n| (0..=5000).contains(n))
        .ok_or_else(|| bad("invalid_offset", "«offset» no es válido."))?;
    let open = q.get("open").is_some_and(|v| v == "1");
    let out = clans::list(&app.pool, user, search, open, offset, size)
        .await
        .map_err(internal)?;
    Ok(Json(out).into_response())
}

async fn create_clan(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    guard(&app, &headers, peer, "clan-create-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    app.limiter
        .hit(format!("clan-create:{user}"), 5, Duration::from_secs(3600))
        .map_err(|_| {
            error(
                StatusCode::TOO_MANY_REQUESTS,
                "rate_limited",
                "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.",
            )
        })?;
    let bad = |code: &str, message: &str| error(StatusCode::BAD_REQUEST, code, message);
    let Json(b) = body.map_err(|_| bad("invalid_body", "Petición no válida."))?;
    let text = |k: &str| b[k].as_str().unwrap_or_default();
    let name = validate::clan_name(text("name")).map_err(|e| bad(&e.code, &e.message))?;
    let emoji = text("emoji").trim().to_string();
    let pattern = regex::Regex::new(
        r"^[\p{Extended_Pictographic}\p{Emoji_Modifier}\x{200D}\x{FE0F}\x{1F1E6}-\x{1F1FF}]{1,8}$",
    )
    .map_err(internal)?;
    if !pattern.is_match(&emoji) {
        return Err(bad("invalid_emoji", "Elige un emoji."));
    }
    let color = text("color").trim().to_string();
    if !(color.len() == 7
        && color.starts_with('#')
        && color[1..].bytes().all(|c| c.is_ascii_hexdigit()))
    {
        return Err(bad("invalid_color", "«color» no tiene un formato válido."));
    }
    let description = text("description").trim().to_string();
    if description.encode_utf16().count() > 120 {
        return Err(bad(
            "invalid_description",
            "«description» debe tener entre 0 y 120 caracteres.",
        ));
    }
    let out = clans::create(
        &app.pool,
        user,
        &clans::NewClan {
            name,
            description,
            emoji,
            color,
        },
    )
    .await
    .map_err(clan_error)?;
    Ok(Json(out).into_response())
}

async fn clan_detail(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-view", 90).await?;
    let out = clans::detail(&app.pool, user, clan_id(&id)?)
        .await
        .map_err(internal)?
        .ok_or_else(|| error(StatusCode::NOT_FOUND, "not_found", "Ese clan ya no existe."))?;
    Ok(Json(out).into_response())
}

async fn join_clan(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-join", 20).await?;
    clans::join(&app.pool, user, clan_id(&id)?)
        .await
        .map_err(clan_error)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn leave_clan(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-leave", 60).await?;
    let out = clans::leave(&app.pool, user).await.map_err(clan_error)?;
    Ok(Json(out).into_response())
}

async fn my_invites(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-invites", 60).await?;
    Ok(Json(clans::my_invites(&app.pool, user).await.map_err(internal)?).into_response())
}

async fn send_invite(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-invite", 30).await?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let target = clan_id(b["userId"].as_str().unwrap_or_default())?;
    clans::invite(&app.pool, user, target)
        .await
        .map_err(clan_error)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn accept_invite(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-accept", 60).await?;
    let out = clans::accept_invite(&app.pool, user, clan_id(&id)?)
        .await
        .map_err(clan_error)?;
    Ok(Json(out).into_response())
}

async fn decline_invite(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-decline", 60).await?;
    clans::decline_invite(&app.pool, user, clan_id(&id)?)
        .await
        .map_err(internal)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn candidates(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Query<HashMap<String, String>>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-cand", 40).await?;
    let search = q.get("q").map_or("", |s| s.trim());
    if search.encode_utf16().count() > 40 {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "invalid_q",
            "«q» debe tener entre 0 y 40 caracteres.",
        ));
    }
    Ok(Json(
        clans::candidates(&app.pool, user, search)
            .await
            .map_err(clan_error)?,
    )
    .into_response())
}

async fn kick_member(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-kick", 60).await?;
    clans::kick(&app.pool, user, clan_id(&id)?)
        .await
        .map_err(clan_error)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn member_role(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "clan-role", 60).await?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    clans::set_role(
        &app.pool,
        user,
        clan_id(&id)?,
        b["role"].as_str().unwrap_or_default(),
        app.cfg.clan_coleaders,
    )
    .await
    .map_err(clan_error)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

async fn chat_list(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
    Query(q): Query<HashMap<String, String>>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "chat-read", 240).await?;
    let number = |k: &str| match q.get(k).map(String::as_str) {
        None | Some("") => Ok(None),
        Some(v) => v
            .parse::<i64>()
            .ok()
            .filter(|n| (0..=1i64 << 52).contains(n))
            .map(Some)
            .ok_or_else(|| {
                error(
                    StatusCode::BAD_REQUEST,
                    &format!("invalid_{k}"),
                    &format!("«{k}» no es válido."),
                )
            }),
    };
    let out = chat::list(
        &app.pool,
        user,
        clan_id(&id)?,
        number("after")?,
        number("before")?,
        number("limit")?,
    )
    .await
    .map_err(clan_error)?;
    Ok(Json(out).into_response())
}

async fn chat_send(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "chat-send", 40).await?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let text = b["text"]
        .as_str()
        .filter(|t| (1..=2000).contains(&t.encode_utf16().count()))
        .ok_or_else(|| {
            error(
                StatusCode::BAD_REQUEST,
                "invalid_text",
                "«text» debe tener entre 1 y 2000 caracteres.",
            )
        })?;
    let out = chat::send(
        &app.pool,
        user,
        clan_id(&id)?,
        text,
        app.cfg.chat_min_gap_ms,
    )
    .await
    .map_err(clan_error)?;
    Ok(Json(out).into_response())
}

async fn chat_delete(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path((id, mid)): Path<(String, String)>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "chat-del", 60).await?;
    let message = mid.parse::<i64>().ok().filter(|n| *n >= 1).ok_or_else(|| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_mid",
            "«mid» no es válido.",
        )
    })?;
    chat::remove(&app.pool, user, clan_id(&id)?, message)
        .await
        .map_err(clan_error)?;
    Ok(Json(json!({ "ok": true })).into_response())
}

fn war_rules(app: &App) -> war::Rules {
    war::Rules {
        hours: app.cfg.war_hours,
        max_lessons: app.cfg.war_max_lessons,
        min_gap_sec: app.cfg.war_min_gap_sec,
    }
}

async fn war_current(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "war-get", 120).await?;
    Ok(Json(
        war::current(&app.pool, user, war_rules(&app))
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn war_search(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "war-search", 20).await?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let size = b["size"].as_i64().ok_or_else(|| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_size",
            "«size» debe ser un entero.",
        )
    })?;
    Ok(Json(
        war::search(&app.pool, user, size, war_rules(&app))
            .await
            .map_err(clan_error)?,
    )
    .into_response())
}

async fn war_cancel(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "war-cancel", 20).await?;
    Ok(Json(
        war::cancel_search(&app.pool, user)
            .await
            .map_err(clan_error)?,
    )
    .into_response())
}

async fn war_lesson(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Result<Json<Value>, JsonRejection>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "war-lesson", 40).await?;
    let Json(b) = body.map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            "invalid_body",
            "Petición no válida.",
        )
    })?;
    let session_id = b["sessionId"]
        .as_str()
        .map(str::trim)
        .filter(|s| {
            (8..=80).contains(&s.len())
                && s.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || b"_.:-".contains(&c))
        })
        .ok_or_else(|| {
            error(
                StatusCode::BAD_REQUEST,
                "invalid_sessionId",
                "«sessionId» no tiene un formato válido.",
            )
        })?;
    let lesson_id = b["lessonId"]
        .as_str()
        .map(str::trim)
        .filter(|s| (1..=120).contains(&s.encode_utf16().count()))
        .ok_or_else(|| {
            error(
                StatusCode::BAD_REQUEST,
                "invalid_lessonId",
                "«lessonId» debe tener entre 1 y 120 caracteres.",
            )
        })?;
    Ok(Json(
        war::lesson(&app.pool, user, session_id, lesson_id, war_rules(&app))
            .await
            .map_err(clan_error)?,
    )
    .into_response())
}

async fn war_history(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Reply {
    clan_user(&app, &headers, peer, "war-history", 120).await?;
    Ok(Json(
        war::history(&app.pool, clan_id(&id)?)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

pub fn router(state_body_limit: usize) -> Router<App> {
    Router::new()
        .merge(social_routes::router())
        .route("/api/username-available", get(username_available))
        .route("/api/league", get(my_league))
        .route("/api/xp", post(add_xp).layer(DefaultBodyLimit::max(1024)))
        .route("/api/xp/series", get(xp_series))
        .route(
            "/api/clans",
            get(list_clans)
                .post(create_clan)
                .layer(DefaultBodyLimit::max(2048)),
        )
        .route("/api/clans/mine", get(my_clan))
        .route("/api/clans/leave", post(leave_clan))
        .route(
            "/api/clans/invites",
            get(my_invites)
                .post(send_invite)
                .layer(DefaultBodyLimit::max(512)),
        )
        .route(
            "/api/clans/invites/:id",
            axum::routing::delete(decline_invite),
        )
        .route("/api/clans/invites/:id/accept", post(accept_invite))
        .route("/api/clans/candidates", get(candidates))
        .route("/api/clans/members/:id", axum::routing::delete(kick_member))
        .route(
            "/api/clans/members/:id/role",
            axum::routing::put(member_role).layer(DefaultBodyLimit::max(512)),
        )
        .route("/api/clans/war", get(war_current))
        .route(
            "/api/clans/war/search",
            post(war_search)
                .delete(war_cancel)
                .layer(DefaultBodyLimit::max(512)),
        )
        .route(
            "/api/clans/war/lesson",
            post(war_lesson).layer(DefaultBodyLimit::max(1024)),
        )
        .route("/api/clans/:id/wars", get(war_history))
        .route("/api/clans/:id", get(clan_detail))
        .route("/api/clans/:id/join", post(join_clan))
        .route(
            "/api/clans/:id/messages",
            get(chat_list)
                .post(chat_send)
                .layer(DefaultBodyLimit::max(4096)),
        )
        .route(
            "/api/clans/:id/messages/:mid",
            axum::routing::delete(chat_delete),
        )
        .route("/api/duels/catalog", get(duel_catalog))
        .route("/api/duels/current", get(duel_current))
        .route("/api/duels/history", get(duel_history))
        .route(
            "/api/duels/queue",
            post(duel_queue_join)
                .delete(duel_queue_leave)
                .layer(DefaultBodyLimit::max(512)),
        )
        .route(
            "/api/duels",
            post(duel_challenge).layer(DefaultBodyLimit::max(512)),
        )
        .route("/api/duels/:id/accept", post(duel_accept))
        .route("/api/duels/:id/decline", post(duel_decline))
        .route("/api/duels/:id/forfeit", post(duel_forfeit))
        .route(
            "/api/duels/:id/answer",
            post(duel_answer).layer(DefaultBodyLimit::max(1024)),
        )
        .route("/api/duels/:id", get(duel_get).delete(duel_cancel))
        .route("/api/translation/healthz", get(translation_health))
        .route("/api/translation/languages", get(translation_languages))
        .route(
            "/api/translation/translate",
            post(translation_translate).layer(DefaultBodyLimit::max(32 * 1024)),
        )
        .route(
            "/api/xp/import",
            post(import_xp).layer(DefaultBodyLimit::max(128 * 1024)),
        )
        .route(
            "/api/profile/stats",
            axum::routing::put(put_stats).layer(DefaultBodyLimit::max(4096)),
        )
        .route(
            "/api/state",
            get(get_state)
                .put(put_state)
                .layer(DefaultBodyLimit::max(state_body_limit)),
        )
        .route(
            "/api/me",
            get(me).delete(delete_me).layer(DefaultBodyLimit::max(512)),
        )
        .route("/api/profile", post(create_profile).patch(patch_profile))
        .route("/api/auth/config", get(config))
        .route("/api/auth/nonce", post(nonce))
        .route(
            "/api/auth/google",
            post(sign_in).layer(DefaultBodyLimit::max(8192)),
        )
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/logout-all", post(logout_all))
}

mod social_routes;
