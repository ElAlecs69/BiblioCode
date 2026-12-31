mod routes;

use axum::{
    extract::{Request, State},
    http::{header, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use bibliocode_server::{
    config::Config, db, duels, google::Google, limiter::Limiter, translation::Translator,
    tutor::Tutor, war, xp,
};
use serde_json::json;
use sqlx::PgPool;
use std::{
    collections::HashMap,
    net::SocketAddr,
    path::Path,
    sync::{Arc, Mutex},
    time::Instant,
};
use tower_http::services::{ServeDir, ServeFile};
use uuid::Uuid;

#[derive(Clone)]
struct App {
    cfg: Arc<Config>,
    pool: PgPool,
    google: Arc<Google>,
    limiter: Arc<Limiter>,
    translator: Arc<Translator>,
    cache: Arc<Mutex<HashMap<String, (Uuid, Instant)>>>,
}

fn error(status: StatusCode, code: &str, message: &str) -> Response {
    (
        status,
        Json(json!({ "error": { "code": code, "message": message } })),
    )
        .into_response()
}

async fn ready(State(app): State<App>) -> Response {
    match sqlx::query("SELECT 1").execute(&app.pool).await {
        Ok(_) => Json(json!({ "ok": true })).into_response(),
        Err(_) => error(
            StatusCode::SERVICE_UNAVAILABLE,
            "busy",
            "El servidor está ocupado. Inténtalo de nuevo en unos segundos.",
        ),
    }
}

// CORS, protección por Origin y cabeceras de seguridad (solo en la API).
async fn security(State(app): State<App>, req: Request, next: Next) -> Response {
    let origin = req.headers().get(header::ORIGIN).cloned();
    let host = req
        .headers()
        .get(header::HOST)
        .and_then(|h| h.to_str().ok());
    let allowed = origin
        .as_ref()
        .and_then(|o| o.to_str().ok())
        .is_some_and(|o| {
            app.cfg.origins.iter().any(|x| x == o) || o.split_once("://").map(|p| p.1) == host
        });
    let method = req.method().clone();
    let mutating = [Method::POST, Method::PUT, Method::PATCH, Method::DELETE].contains(&method);
    let mut res = if origin.is_some() && !allowed && mutating {
        error(
            StatusCode::FORBIDDEN,
            "origin_not_allowed",
            "Origen no permitido.",
        )
    } else if method == Method::OPTIONS {
        StatusCode::NO_CONTENT.into_response()
    } else {
        next.run(req).await
    };
    let h = res.headers_mut();
    h.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    h.insert("cache-control", HeaderValue::from_static("no-store"));
    h.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    if let (true, Some(o)) = (allowed, origin) {
        h.insert("access-control-allow-origin", o);
        h.insert("vary", HeaderValue::from_static("Origin"));
        h.insert(
            "access-control-allow-credentials",
            HeaderValue::from_static("true"),
        );
        h.insert(
            "access-control-allow-headers",
            HeaderValue::from_static("Content-Type"),
        );
        h.insert(
            "access-control-allow-methods",
            HeaderValue::from_static("GET,POST,PUT,PATCH,DELETE,OPTIONS"),
        );
        h.insert("access-control-max-age", HeaderValue::from_static("600"));
    }
    res
}

#[tokio::main]
async fn main() -> Result<(), db::Error> {
    // Se ejecuta desde la raíz del proyecto.
    dotenvy::dotenv().ok();
    let cfg = Arc::new(Config::from_env());
    let tutor = Arc::new(
        Tutor::new(cfg.tutor.clone())
            .map_err(|error| std::io::Error::new(std::io::ErrorKind::InvalidInput, error))?,
    );
    let tutor_listener = tokio::net::TcpListener::bind(("127.0.0.1", cfg.tutor.port)).await?;
    if cfg.database_url.is_empty() {
        return Err("Falta DATABASE_URL.".into());
    }
    let pool = db::connect(&cfg).await?;
    if cfg.auto_migrate {
        db::migrate(&pool, Path::new("server/migrations")).await?;
    }
    let translator = Arc::new(Translator::new(cfg.translation.clone())?);
    let tutor_limiter = Arc::new(Limiter::default());
    let tutor_origins = cfg.origins.clone();
    tokio::spawn(async move {
        if let Err(error) =
            bibliocode_server::tutor::serve(tutor_listener, tutor, tutor_limiter, tutor_origins)
                .await
        {
            eprintln!("[tutor] servidor detenido: {error}");
        }
    });
    println!(
        "Proxy del tutor Rust en http://127.0.0.1:{}",
        cfg.tutor.port
    );

    xp::ensure_partitions(&pool).await;
    let background = pool.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(3600)).await;
            xp::ensure_partitions(&background).await;
        }
    });

    let wars = pool.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(60)).await;
            if let Err(e) = war::settle_due(&wars).await {
                eprintln!("[guerras] {e}");
            }
        }
    });

    let duel_pool = pool.clone();
    let duel_rules = duels::Rules {
        rounds: cfg.duel_rounds,
        max_rounds: cfg.duel_max_rounds,
        countdown_sec: cfg.duel_countdown_sec,
        gap_sec: cfg.duel_gap_sec,
        lockout_sec: cfg.duel_lockout_sec,
        max_attempts: cfg.duel_max_attempts,
        invite_ttl_min: cfg.duel_invite_ttl_min,
        queue_ttl_min: cfg.duel_queue_ttl_min,
    };
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(60)).await;
            if let Err(e) = duels::sweep(&duel_pool, duel_rules).await {
                eprintln!("[duelos] {e}");
            }
        }
    });

    let state = App {
        cfg: cfg.clone(),
        pool,
        google: Default::default(),
        limiter: Default::default(),
        cache: Default::default(),
        translator,
    };
    let mut router = Router::new()
        .route("/healthz", get(|| async { Json(json!({ "ok": true })) }))
        .route("/readyz", get(ready))
        .merge(routes::router(cfg.state_max_bytes.saturating_add(1024)))
        .route_layer(middleware::from_fn_with_state(state.clone(), security))
        .with_state(state);
    if cfg.serve_static {
        router = router
            .route_service("/", ServeFile::new("index.html"))
            .route_service("/index.html", ServeFile::new("index.html"))
            .nest_service("/src", ServeDir::new("src"));
    }
    let listener = tokio::net::TcpListener::bind((cfg.host.as_str(), cfg.port)).await?;
    println!("BiblioCode (Rust) en http://{}:{}", cfg.host, cfg.port);
    axum::serve(
        listener,
        router.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(async {
        tokio::signal::ctrl_c().await.ok();
    })
    .await?;
    Ok(())
}
