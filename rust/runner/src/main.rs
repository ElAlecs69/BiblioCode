use axum::{
    extract::{rejection::JsonRejection, DefaultBodyLimit, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, options, post},
    Json, Router,
};
use reqwest::Client;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{env, net::SocketAddr, time::Duration};
use url::Url;

#[derive(Clone)]
struct AppState {
    http: Client,
    piston_api: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct RunRequest {
    language: String,
    code: String,
    #[serde(default)]
    stdin: String,
}

fn is_local_origin(value: &str) -> bool {
    let Ok(url) = Url::parse(value) else {
        return false;
    };

    url.scheme() == "http"
        && matches!(url.host_str(), Some("localhost") | Some("127.0.0.1"))
        && url.username().is_empty()
        && url.password().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
        && (url.path().is_empty() || url.path() == "/")
}

fn response(status: StatusCode, body: Value, origin: Option<&str>) -> Response {
    let mut result = (status, Json(body)).into_response();

    if let Some(origin) = origin.filter(|value| is_local_origin(value)) {
        if let Ok(value) = HeaderValue::from_str(origin) {
            result.headers_mut().insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, value);
            result.headers_mut().insert(header::VARY, HeaderValue::from_static("Origin"));
            result.headers_mut().insert(
                header::ACCESS_CONTROL_ALLOW_HEADERS,
                HeaderValue::from_static("Content-Type"),
            );
            result.headers_mut().insert(
                header::ACCESS_CONTROL_ALLOW_METHODS,
                HeaderValue::from_static("POST,OPTIONS"),
            );
        }
    }

    result
}

fn error(status: StatusCode, message: &str, origin: Option<&str>) -> Response {
    response(status, json!({ "error": message }), origin)
}

fn request_origin(headers: &HeaderMap) -> Option<String> {
    headers
        .get(header::ORIGIN)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned)
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true, "service": "bibliocode-runner" }))
}

async fn preflight(headers: HeaderMap) -> Response {
    let origin = request_origin(&headers);
    if !origin.as_deref().is_some_and(is_local_origin) {
        return error(StatusCode::FORBIDDEN, "Origen no permitido.", None);
    }
    response(StatusCode::OK, json!({}), origin.as_deref())
}

async fn run(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: Result<Json<RunRequest>, JsonRejection>,
) -> Response {
    let origin = request_origin(&headers);
    if !origin.as_deref().is_some_and(is_local_origin) {
        return error(StatusCode::FORBIDDEN, "Origen no permitido.", None);
    }

    let Json(input) = match body {
        Ok(value) => value,
        Err(rejection) => {
            let status = rejection.status();
            let message = if status == StatusCode::PAYLOAD_TOO_LARGE {
                "Código demasiado largo."
            } else {
                "Solicitud JSON no válida."
            };
            return error(status, message, origin.as_deref());
        }
    };

    let valid_language = !input.language.is_empty()
        && input.language.len() <= 40
        && input.language.trim() == input.language
        && input.language.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '+' | '-' | '.'));
    if !valid_language {
        return error(StatusCode::BAD_REQUEST, "Lenguaje no válido.", origin.as_deref());
    }
    if input.code.len() > 80_000 || input.stdin.len() > 20_000 {
        return error(StatusCode::PAYLOAD_TOO_LARGE, "Código demasiado largo.", origin.as_deref());
    }

    let execute_url = format!("{}/execute", state.piston_api.trim_end_matches('/'));
    let upstream = match state
        .http
        .post(execute_url)
        .json(&json!({
            "language": input.language,
            "version": "*",
            "files": [{ "content": input.code }],
            "stdin": input.stdin
        }))
        .send()
        .await
    {
        Ok(result) => result,
        Err(_) => {
            return error(
                StatusCode::BAD_GATEWAY,
                "Piston no responde. Comprueba que el contenedor esté encendido.",
                origin.as_deref(),
            );
        }
    };

    let status = upstream.status();
    let payload: Value = match upstream.json().await {
        Ok(value) => value,
        Err(_) => {
            return error(
                StatusCode::BAD_GATEWAY,
                "Piston devolvió una respuesta no válida.",
                origin.as_deref(),
            );
        }
    };

    if !status.is_success() {
        let message = payload["message"]
            .as_str()
            .unwrap_or("Lenguaje no instalado.");
        return error(StatusCode::BAD_GATEWAY, message, origin.as_deref());
    }

    let compile = &payload["compile"];
    let execution = &payload["run"];
    let compile_failed = compile["code"].as_i64().unwrap_or(0) != 0;
    let failed = compile_failed
        || execution["code"].as_i64().unwrap_or(0) != 0
        || execution["signal"].as_str().is_some_and(|value| !value.is_empty());

    let stdout = if compile_failed {
        ""
    } else {
        execution["stdout"].as_str().unwrap_or("")
    };
    let stderr = if compile_failed {
        compile["stderr"]
            .as_str()
            .filter(|value| !value.is_empty())
            .or_else(|| compile["output"].as_str())
            .unwrap_or("Error de compilación.")
    } else if failed {
        execution["stderr"]
            .as_str()
            .filter(|value| !value.is_empty())
            .or_else(|| execution["output"].as_str())
            .unwrap_or("La ejecución terminó con un error.")
    } else {
        ""
    };

    response(
        StatusCode::OK,
        json!({ "out": stdout, "err": stderr }),
        origin.as_deref(),
    )
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();

    let piston_api = env::var("PISTON_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:2000/api/v2".to_owned());
    let address = env::var("RUNNER_ADDR")
        .unwrap_or_else(|_| "127.0.0.1:2001".to_owned())
        .parse::<SocketAddr>()?;

    if !address.ip().is_loopback() {
        return Err("RUNNER_ADDR debe ser una dirección loopback por seguridad.".into());
    }

    let state = AppState {
        http: Client::builder().timeout(Duration::from_secs(30)).build()?,
        piston_api,
    };

    let app = Router::new()
        .route("/health", get(health))
        .route("/run", post(run).options(preflight))
        .layer(DefaultBodyLimit::max(100_000))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(address).await?;
    println!("Ejecutor Rust de BiblioCode en http://{address}");

    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await?;

    Ok(())
}
