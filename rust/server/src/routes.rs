//! Rutas de ingreso y sesión.
use crate::{error, App};
use axum::{
    extract::{rejection::JsonRejection, ConnectInfo, DefaultBodyLimit, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use bibliocode_server::{google, league, profile, sessions, xp};
use bibliocode_server_lib::{errors::HttpError, validate};
use std::collections::HashMap;
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{net::SocketAddr, time::{Duration, Instant}};
use uuid::Uuid;

const COOKIE: &str = "bc_sid";
type Peer = ConnectInfo<SocketAddr>;
type Reply = Result<Response, Response>;

fn internal<E: std::fmt::Display>(e: E) -> Response {
    eprintln!("[api] {e}");
    error(StatusCode::INTERNAL_SERVER_ERROR, "internal", "Error interno. Inténtalo de nuevo.")
}

fn limit(app: &App, key: String, max: u32) -> Result<(), Response> {
    app.limiter.hit(key, max, Duration::from_secs(60)).map_err(|wait| {
        let mut res = error(StatusCode::TOO_MANY_REQUESTS, "rate_limited", "Demasiadas peticiones. Espera un momento e inténtalo de nuevo.");
        res.headers_mut().insert(header::RETRY_AFTER, wait.into());
        res
    })
}

// Límite general por IP y el propio de la ruta.
fn guard(app: &App, headers: &HeaderMap, peer: SocketAddr, name: &str, max: u32) -> Result<(), Response> {
    let forwarded = (app.cfg.trust_proxy > 0)
        .then(|| headers.get("x-forwarded-for")?.to_str().ok())
        .flatten()
        .and_then(|v| v.split(',').map(str::trim).filter(|s| !s.is_empty()).rev().nth(app.cfg.trust_proxy - 1));
    let ip = forwarded.map_or_else(|| peer.ip().to_string(), String::from);
    limit(app, format!("ip:{ip}"), app.cfg.rate_ip)?;
    limit(app, format!("{name}:{ip}"), max)
}

fn cookie(app: &App, value: &str, max_age: i64) -> (header::HeaderName, String) {
    let secure = if app.cfg.cookie_secure { "; Secure" } else { "" };
    (header::SET_COOKIE, format!("{COOKIE}={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure}"))
}

fn token(headers: &HeaderMap) -> Option<&str> {
    headers.get(header::COOKIE)?.to_str().ok()?.split(';')
        .find_map(|p| p.trim().strip_prefix(COOKIE)?.strip_prefix('='))
}

// Sesión vigente, con caché de 60 s. Devuelve (usuario, renovar cookie).
async fn session(app: &App, headers: &HeaderMap) -> Result<(Uuid, String, bool), Response> {
    let unauthorized = || {
        let body = error(StatusCode::UNAUTHORIZED, "unauthorized", "Inicia sesión para continuar.");
        ([cookie(app, "", 0)], body).into_response()
    };
    let t = token(headers).ok_or_else(unauthorized)?.to_string();
    let cached = app.cache.lock().unwrap().get(&t).filter(|c| c.1 > Instant::now()).map(|c| c.0);
    let (user, stale) = match cached {
        Some(user) => (user, false),
        None => {
            let found = sessions::resolve(&app.pool, &t, app.cfg.idle_days).await.map_err(internal)?;
            let (user, stale) = found.ok_or_else(unauthorized)?;
            let mut cache = app.cache.lock().unwrap();
            if cache.len() >= 100_000 { cache.clear(); }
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
    Ok(Json(json!({ "googleClientId": (!id.is_empty()).then_some(id), "enabled": !id.is_empty() })).into_response())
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

async fn sign_in(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap, body: Result<Json<Value>, JsonRejection>) -> Reply {
    guard(&app, &headers, peer, "login", 20)?;
    let bad = || error(StatusCode::BAD_REQUEST, "invalid_body", "Petición no válida.");
    let Json(body) = body.map_err(|_| bad())?;
    let credential = body["credential"].as_str().ok_or_else(bad)?;
    let invalid = || error(StatusCode::UNAUTHORIZED, "unauthorized", "Token de Google no válido.");
    let claims = app.google.verify(credential, &app.cfg.google_client_id).await.map_err(|e| match e {
        google::Reject::Invalid => invalid(),
        google::Reject::Unavailable => internal("no se pudieron obtener las claves de Google"),
    })?;
    let nonce = claims["nonce"].as_str().unwrap_or_default();
    let used = sqlx::query("DELETE FROM auth_nonces WHERE nonce_hash = $1 AND expires_at > now()")
        .bind(Sha256::digest(nonce.as_bytes()).to_vec()).execute(&app.pool).await.map_err(internal)?;
    if used.rows_affected() != 1 { return Err(invalid()); }
    let user = google::login(&app.pool, &claims).await.map_err(internal)?
        .ok_or_else(|| error(StatusCode::FORBIDDEN, "account_disabled", "Esta cuenta no está disponible."))?;
    let agent = headers.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or_default();
    let t = sessions::create(&app.pool, user, agent, app.cfg.idle_days, app.cfg.absolute_days).await.map_err(internal)?;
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
    sqlx::query("DELETE FROM sessions WHERE user_id = $1").bind(user).execute(&app.pool).await.map_err(internal)?;
    Ok(([cookie(&app, "", 0)], Json(json!({ "ok": true }))).into_response())
}

async fn username_available(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap, Query(q): Query<HashMap<String, String>>) -> Reply {
    guard(&app, &headers, peer, "uname-ip", app.cfg.rate_ip)?;
    let (user, t, stale) = session(&app, &headers).await?;
    limit(&app, format!("uname:{user}"), 40)?;
    let name = validate::username(q.get("u").map_or("", String::as_str))
        .map_err(|e| error(StatusCode::BAD_REQUEST, &e.code, &e.message))?;
    let taken: Option<i32> = sqlx::query_scalar("SELECT 1 FROM profiles WHERE username = $1")
        .bind(&name).fetch_optional(&app.pool).await.map_err(internal)?;
    let mut res = Json(json!({ "available": taken.is_none() })).into_response();
    if stale {
        let (key, value) = cookie(&app, &t, i64::from(app.cfg.idle_days) * 86400);
        if let Ok(value) = value.parse() { res.headers_mut().insert(key, value); }
    }
    Ok(res)
}

async fn my_league(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "league-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("league:{user}"), 60)?;
    let view = league::mine(&app.pool, user).await.map_err(internal)?
        .ok_or_else(|| error(StatusCode::FORBIDDEN, "profile_required", "Primero crea tu perfil."))?;
    Ok(Json(view).into_response())
}

async fn me(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "me", app.cfg.rate_ip)?;
    let (user, t, stale) = session(&app, &headers).await?;
    let view = profile::me(&app.pool, user).await.map_err(internal)?
        .ok_or_else(|| error(StatusCode::UNAUTHORIZED, "unauthorized", "Inicia sesión para continuar."))?;
    let mut res = Json(view).into_response();
    if stale {
        let (key, value) = cookie(&app, &t, i64::from(app.cfg.idle_days) * 86400);
        if let Ok(value) = value.parse() { res.headers_mut().insert(key, value); }
    }
    Ok(res)
}

// `validate::username` usa el código de `?u=`; en el cuerpo el campo se llama `username`.
fn bad_username(mut e: HttpError) -> Response {
    e.code = "invalid_username".into();
    error(StatusCode::BAD_REQUEST, &e.code, &e.message)
}

async fn create_profile(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap, body: Result<Json<Value>, JsonRejection>) -> Reply {
    guard(&app, &headers, peer, "profile-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("profile-create:{user}"), 10)?;
    let Json(b) = body.map_err(|_| error(StatusCode::BAD_REQUEST, "invalid_body", "Petición no válida."))?;
    let invalid = |e: HttpError| error(StatusCode::BAD_REQUEST, &e.code, &e.message);
    let text = |k: &'static str| b[k].as_str().unwrap_or_default();
    let new = profile::NewProfile {
        username: validate::username(text("username")).map_err(bad_username)?,
        display_name: validate::display_name(text("displayName")).map_err(invalid)?,
        country: validate::country(text("country")).map_err(invalid)?,
        tz: b.get("tz").map(|v| validate::tz(v.as_str().unwrap_or_default())).transpose().map_err(invalid)?,
        avatar: validate::avatar(&b["avatar"]).map_err(invalid)?,
    };
    profile::create(&app.pool, user, new).await.map_err(|e| match e {
        profile::CreateError::Http(e) => error(StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST), &e.code, &e.message),
        profile::CreateError::Db(e) => internal(e),
    })?;
    let view = profile::me(&app.pool, user).await.map_err(internal)?;
    Ok(Json(view).into_response())
}

async fn patch_profile(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap, body: Result<Json<Value>, JsonRejection>) -> Reply {
    guard(&app, &headers, peer, "profile-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("profile-edit:{user}"), 20)?;
    let Json(b) = body.map_err(|_| error(StatusCode::BAD_REQUEST, "invalid_body", "Petición no válida."))?;
    if !b.is_object() { return Err(error(StatusCode::BAD_REQUEST, "invalid_body", "El cuerpo debe ser un objeto JSON.")); }
    let invalid = |e: HttpError| error(StatusCode::BAD_REQUEST, &e.code, &e.message);
    let text = |k: &str| b.get(k).map(|v| v.as_str().unwrap_or_default());
    let changes = profile::Patch {
        username: text("username").map(validate::username).transpose().map_err(bad_username)?,
        display_name: text("displayName").map(validate::display_name).transpose().map_err(invalid)?,
        country: text("country").map(validate::country).transpose().map_err(invalid)?,
        tz: text("tz").map(validate::tz).transpose().map_err(invalid)?,
        avatar: b.get("avatar").map(validate::avatar).transpose().map_err(invalid)?,
    };
    profile::patch(&app.pool, user, changes).await.map_err(|e| match e {
        profile::CreateError::Http(e) => error(StatusCode::from_u16(e.status).unwrap_or(StatusCode::BAD_REQUEST), &e.code, &e.message),
        profile::CreateError::Db(e) => internal(e),
    })?;
    let view = profile::me(&app.pool, user).await.map_err(internal)?;
    Ok(Json(view).into_response())
}

async fn add_xp(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap, body: Result<Json<Value>, JsonRejection>) -> Reply {
    guard(&app, &headers, peer, "xp-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("xp:{user}"), 60)?;
    let Json(b) = body.map_err(|_| error(StatusCode::BAD_REQUEST, "invalid_body", "Petición no válida."))?;
    let device = b["device"].as_str().map(str::trim)
        .filter(|d| (8..=64).contains(&d.len()) && d.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-'))
        .ok_or_else(|| error(StatusCode::BAD_REQUEST, "invalid_device", "«device» no tiene un formato válido."))?;
    let int = |k: &str, max: i64| b[k].as_f64()
        .filter(|n| n.fract() == 0.0 && *n >= 1.0 && *n <= max as f64)
        .map(|n| n as i64)
        .ok_or_else(|| error(StatusCode::BAD_REQUEST, &format!("invalid_{k}"), &format!("«{k}» debe ser un entero entre 1 y {max}.")));
    let seq = int("seq", 1 << 52)?;
    let amount = int("xp", app.cfg.xp_max_batch)?;
    let out = xp::credit(&app.pool, user, device, seq, amount, app.cfg.xp_max_day).await.map_err(internal)?
        .ok_or_else(|| error(StatusCode::FORBIDDEN, "profile_required", "Primero crea tu perfil."))?;
    Ok(Json(out).into_response())
}

async fn xp_series(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    guard(&app, &headers, peer, "xp-series-ip", app.cfg.rate_ip)?;
    let (user, _, _) = session(&app, &headers).await?;
    limit(&app, format!("xp-series:{user}"), 60)?;
    let out = xp::series(&app.pool, user).await.map_err(internal)?
        .ok_or_else(|| error(StatusCode::FORBIDDEN, "profile_required", "Primero crea tu perfil."))?;
    Ok(Json(out).into_response())
}

pub fn router() -> Router<App> {
    Router::new()
        .route("/api/username-available", get(username_available))
        .route("/api/league", get(my_league))
        .route("/api/xp", post(add_xp).layer(DefaultBodyLimit::max(1024)))
        .route("/api/xp/series", get(xp_series))
        .route("/api/me", get(me))
        .route("/api/profile", post(create_profile).patch(patch_profile))
        .route("/api/auth/config", get(config))
        .route("/api/auth/nonce", post(nonce))
        .route("/api/auth/google", post(sign_in).layer(DefaultBodyLimit::max(8192)))
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/logout-all", post(logout_all))
}
