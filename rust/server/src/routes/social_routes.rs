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
    let text = validate::uuid_str(raw, field).map_err(|e| bad(&e.code, &e.message))?;
    Uuid::parse_str(&text).map_err(|_| {
        bad(
            &format!("invalid_{field}"),
            &format!("«{field}» no tiene un formato válido."),
        )
    })
}

fn id_value(raw: Option<&Value>, field: &str) -> Result<Uuid, Response> {
    let text = validate::uuid(raw, field).map_err(|e| bad(&e.code, &e.message))?;
    Uuid::parse_str(&text).map_err(|_| {
        bad(
            &format!("invalid_{field}"),
            &format!("«{field}» no tiene un formato válido."),
        )
    })
}

fn page(q: &HashMap<String, String>, max: i64, default: i64) -> Result<validate::Page, Response> {
    validate::page(
        q.get("limit").map(String::as_str),
        q.get("offset").map(String::as_str),
        max,
        default,
    )
    .map_err(|e| bad(&e.code, &e.message))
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
    let validate::Page { limit, offset } = page(&q, 100, 100)?;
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
    let reason = validate::required_string(b.get("reason"), "reason", 0, 200, true)
        .map_err(|e| bad(&e.code, &e.message))?;
    if !["name", "avatar", "harass", "cheat", "spam", "other"].contains(&reason.as_str()) {
        return Err(bad("invalid_reason", "Motivo no válido."));
    }
    let target = id_value(b.get("targetId"), "targetId")?;
    let note = match b.get("note") {
        None | Some(Value::Null) => String::new(),
        Some(value) => validate::required_string(Some(value), "note", 0, 300, true)
            .map_err(|e| bad(&e.code, &e.message))?,
    };
    social::report(&app.pool, user, target, &reason, &note)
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
    let n = validate::query_int(q.get("n").map(String::as_str), "n", 1, 12, 4)
        .map_err(|e| bad(&e.code, &e.message))?;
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
    let li = validate::query_int(q.get("li").map(String::as_str), "li", 0, 16, 0)
        .map_err(|_| bad("invalid_li", "Liga no válida."))? as i32;
    let country = if scope == "country" {
        Some(
            validate::country_query(q.get("country").map(String::as_str), "country")
                .map_err(|e| bad(&e.code, &e.message))?,
        )
    } else {
        None
    };
    let validate::Page { limit, offset } = page(&q, 100, 50)?;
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
