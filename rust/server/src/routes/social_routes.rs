//! Rutas sociales. Usan la sesión y los límites definidos en `routes.rs`.
use super::{clan_error, clan_user, internal, Peer, Reply};
use crate::{error, App};
use axum::{
    extract::{rejection::JsonRejection, ConnectInfo, DefaultBodyLimit, Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{delete, get, post, put},
    Json, Router,
};
use bibliocode_server::social;
use bibliocode_server_lib::validate;
use serde_json::{json, Value};
use std::collections::HashMap;
use uuid::Uuid;

type Params = Query<HashMap<String, String>>;
type Body = Result<Json<Value>, JsonRejection>;

fn bad(code: &str, message: &str) -> Response {
    error(StatusCode::BAD_REQUEST, code, message)
}
fn no_person() -> Response {
    error(StatusCode::NOT_FOUND, "not_found", "Esa persona no existe.")
}
fn ok() -> Response {
    Json(json!({ "ok": true })).into_response()
}

fn id(raw: &str, field: &str) -> Result<Uuid, Response> {
    Uuid::parse_str(raw.trim())
        .ok()
        .filter(|_| raw.trim().len() == 36)
        .ok_or_else(|| {
            bad(
                &format!("invalid_{field}"),
                &format!("«{field}» no tiene un formato válido."),
            )
        })
}

// Entero opcional de la consulta, dentro de un rango.
fn number(
    q: &HashMap<String, String>,
    k: &str,
    default: i64,
    min: i64,
    max: i64,
) -> Result<i64, Response> {
    q.get(k)
        .map_or(Some(default), |v| v.parse().ok())
        .filter(|n| (min..=max).contains(n))
        .ok_or_else(|| {
            bad(
                &format!("invalid_{k}"),
                &format!("«{k}» debe ser un entero entre {min} y {max}."),
            )
        })
}

async fn player(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "player", 120).await?;
    let out = social::player(&app.pool, user, id(&target, "id")?)
        .await
        .map_err(internal)?
        .ok_or_else(no_person)?;
    Ok(Json(out).into_response())
}

async fn player_xp(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "player-xp", 120).await?;
    let out = social::player_xp(&app.pool, user, id(&target, "id")?)
        .await
        .map_err(internal)?
        .ok_or_else(no_person)?;
    Ok(Json(out).into_response())
}

async fn friends(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Params,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "friends", 60).await?;
    let limit = number(&q, "limit", 100, 1, 100)?;
    let offset = number(&q, "offset", 0, 0, 5000)?;
    Ok(Json(
        social::friends(&app.pool, user, limit, offset)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn follow(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "follow", 60).await?;
    Ok(Json(
        social::follow(&app.pool, user, id(&target, "id")?)
            .await
            .map_err(clan_error)?,
    )
    .into_response())
}

async fn unfollow(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "follow", 60).await?;
    social::unfollow(&app.pool, user, id(&target, "id")?)
        .await
        .map_err(internal)?;
    Ok(ok())
}

async fn blocks(State(app): State<App>, ConnectInfo(peer): Peer, headers: HeaderMap) -> Reply {
    let user = clan_user(&app, &headers, peer, "blocks", 60).await?;
    Ok(Json(social::blocked(&app.pool, user).await.map_err(internal)?).into_response())
}

async fn block(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "block", 30).await?;
    social::block(&app.pool, user, id(&target, "id")?)
        .await
        .map_err(clan_error)?;
    Ok(ok())
}

async fn unblock(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Path(target): Path<String>,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "block", 30).await?;
    social::unblock(&app.pool, user, id(&target, "id")?)
        .await
        .map_err(internal)?;
    Ok(ok())
}

async fn report(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Body,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "report", 10).await?;
    let Json(b) = body.map_err(|_| bad("invalid_body", "Petición no válida."))?;
    let reason = b["reason"]
        .as_str()
        .map(str::trim)
        .filter(|r| ["name", "avatar", "harass", "cheat", "spam", "other"].contains(r))
        .ok_or_else(|| bad("invalid_reason", "Motivo no válido."))?;
    let target = id(b["targetId"].as_str().unwrap_or_default(), "targetId")?;
    let note = match &b["note"] {
        Value::Null => "",
        v => v
            .as_str()
            .map(str::trim)
            .filter(|n| n.encode_utf16().count() <= 300)
            .ok_or_else(|| {
                bad(
                    "invalid_note",
                    "«note» debe tener entre 0 y 300 caracteres.",
                )
            })?,
    };
    social::report(&app.pool, user, target, reason, note)
        .await
        .map_err(clan_error)?;
    Ok(ok())
}

async fn search(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Params,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "search", 40).await?;
    let text = q.get("q").map_or("", |s| s.trim());
    if text.encode_utf16().count() > 40 {
        return Err(bad("invalid_q", "«q» debe tener entre 0 y 40 caracteres."));
    }
    Ok(Json(
        social::search(&app.pool, user, text)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn suggestions(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Params,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "suggest", 30).await?;
    let n = number(&q, "n", 4, 1, 12)?;
    Ok(Json(
        social::suggestions(&app.pool, user, n)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn boards(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    Query(q): Params,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "boards", 60).await?;
    let get = |k: &str, d: &'static str| {
        q.get(k)
            .filter(|v| !v.is_empty())
            .map_or(d, String::as_str)
            .to_string()
    };
    let (scope, metric) = (get("scope", "world"), get("metric", "total"));
    if scope != "world" && scope != "country" {
        return Err(bad("invalid_scope", "«scope» debe ser world o country."));
    }
    if metric != "total" && metric != "cycle" {
        return Err(bad("invalid_metric", "«metric» debe ser total o cycle."));
    }
    let li = q
        .get("li")
        .map_or(Some(0), |v| v.parse::<i32>().ok())
        .filter(|n| (0..17).contains(n))
        .ok_or_else(|| bad("invalid_li", "Liga no válida."))?;
    let country = if scope == "country" {
        Some(validate::country(&get("country", "")).map_err(|e| bad(&e.code, &e.message))?)
    } else {
        None
    };
    let limit = number(&q, "limit", 50, 1, 100)?;
    let offset = number(&q, "offset", 0, 0, 5000)?;
    let board = social::Board {
        country,
        li,
        total: metric == "total",
        offset,
        limit,
    };
    Ok(Json(
        social::board(&app.pool, user, board)
            .await
            .map_err(internal)?,
    )
    .into_response())
}

async fn league_ack(
    State(app): State<App>,
    ConnectInfo(peer): Peer,
    headers: HeaderMap,
    body: Body,
) -> Reply {
    let user = clan_user(&app, &headers, peer, "league-ack", 30).await?;
    let Json(b) = body.map_err(|_| bad("invalid_body", "Petición no válida."))?;
    let cycle = b["cycle"]
        .as_i64()
        .filter(|n| (0..=10_000_000).contains(n))
        .ok_or_else(|| {
            bad(
                "invalid_cycle",
                "«cycle» debe ser un entero entre 0 y 10000000.",
            )
        })?;
    let cleared = social::ack_result(&app.pool, user, cycle)
        .await
        .map_err(internal)?;
    Ok(Json(json!({ "cleared": cleared })).into_response())
}

pub fn router() -> Router<App> {
    Router::new()
        .route("/api/players/:id", get(player))
        .route("/api/players/:id/xp", get(player_xp))
        .route("/api/friends", get(friends))
        .route("/api/friends/:id", put(follow).delete(unfollow))
        .route("/api/blocks", get(blocks))
        .route("/api/blocks/:id", put(block).merge(delete(unblock)))
        .route(
            "/api/reports",
            post(report).layer(DefaultBodyLimit::max(2048)),
        )
        .route("/api/search", get(search))
        .route("/api/suggestions", get(suggestions))
        .route("/api/boards", get(boards))
        .route(
            "/api/league/ack",
            post(league_ack).layer(DefaultBodyLimit::max(512)),
        )
}
