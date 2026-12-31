use crate::{config::TutorConfig, limiter::Limiter, translation::strip_think};
use axum::{
    extract::{rejection::JsonRejection, ConnectInfo, DefaultBodyLimit, State},
    http::{header, HeaderValue, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde_json::{json, Value};
use std::{
    net::SocketAddr,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

enum Provider {
    Gemini,
    Deepseek,
}

struct ActiveModel {
    name: String,
    switched_at: Option<Instant>,
}

pub struct Tutor {
    provider: Provider,
    provider_name: &'static str,
    key_name: &'static str,
    key: String,
    upstream_base: String,
    primary_model: String,
    fallback_models: Vec<String>,
    max_tokens: u32,
    rate_limit_per_min: u32,
    reasoning_effort: String,
    client: reqwest::Client,
    active: Mutex<ActiveModel>,
}

impl Tutor {
    pub fn new(config: TutorConfig) -> Result<Self, String> {
        let (provider, provider_name, key_name, key, default_fallbacks) =
            match config.provider.as_str() {
                "gemini" => (
                    Provider::Gemini,
                    "gemini",
                    "GEMINI_API_KEY",
                    config.gemini_key,
                    vec![
                        "gemini-3.8-flash".to_owned(),
                        "gemini-3.6-flash".to_owned(),
                        "gemini-3.5-flash-lite".to_owned(),
                    ],
                ),
                "deepseek" => (
                    Provider::Deepseek,
                    "deepseek",
                    "DEEPSEEK_API_KEY",
                    config.deepseek_key,
                    Vec::new(),
                ),
                _ => return Err("PROVIDER debe ser gemini o deepseek".into()),
            };
        let primary_model = config.model;
        let fallback_models = default_fallbacks
            .into_iter()
            .filter(|model| model != &primary_model)
            .collect();
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(90))
            .build()
            .map_err(|e| format!("No se pudo crear el cliente HTTP del tutor: {e}"))?;
        Ok(Self {
            provider,
            provider_name,
            key_name,
            key,
            upstream_base: config.upstream_base,
            active: Mutex::new(ActiveModel {
                name: primary_model.clone(),
                switched_at: None,
            }),
            primary_model,
            fallback_models,
            max_tokens: config.max_tokens,
            rate_limit_per_min: config.rate_limit_per_min,
            reasoning_effort: config.reasoning_effort,
            client,
        })
    }

    fn key_configured(&self) -> bool {
        !self.key.is_empty()
    }

    fn active_model(&self) -> String {
        let mut active = self.active.lock().unwrap_or_else(|e| e.into_inner());
        if active
            .switched_at
            .is_some_and(|at| at.elapsed() > Duration::from_secs(300))
        {
            active.name.clone_from(&self.primary_model);
            active.switched_at = None;
        }
        active.name.clone()
    }

    fn remember_model(&self, model: &str, previous: &str) {
        if model != previous {
            let mut active = self.active.lock().unwrap_or_else(|e| e.into_inner());
            active.name = model.to_owned();
            active.switched_at = Some(Instant::now());
        }
    }

    async fn complete(&self, body: &Value) -> (StatusCode, String) {
        let messages = normalize_messages(&body["messages"]);
        if messages.is_empty() {
            return (
                StatusCode::BAD_REQUEST,
                json!({"error":"no_messages"}).to_string(),
            );
        }

        let temperature = body["temperature"]
            .as_f64()
            .filter(|value| *value != 0.0)
            .unwrap_or(0.3)
            .clamp(0.0, 1.5);
        let max_tokens = body["max_tokens"]
            .as_f64()
            .filter(|value| *value != 0.0)
            .unwrap_or(self.max_tokens as f64)
            .min(self.max_tokens as f64);
        let active = self.active_model();
        let mut order = vec![active.clone()];
        order.extend(
            std::iter::once(&self.primary_model)
                .chain(self.fallback_models.iter())
                .filter(|model| *model != &active)
                .cloned(),
        );
        let mut last_status = StatusCode::BAD_GATEWAY;
        let mut last_body = json!({"error":"upstream_unavailable"}).to_string();

        for model in order {
            let mut include_reasoning = self.provider_name == "gemini";
            loop {
                let mut request_body = json!({
                    "model": model,
                    "messages": messages.clone(),
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                    "stream": false
                });
                if let Provider::Deepseek = self.provider {
                    request_body["thinking"] = json!({"type":"disabled"});
                }
                if include_reasoning {
                    request_body["reasoning_effort"] = json!(self.reasoning_effort);
                }

                let response = self
                    .client
                    .post(format!("{}/chat/completions", self.upstream_base))
                    .header(reqwest::header::CONTENT_TYPE, "application/json")
                    .header(
                        reqwest::header::AUTHORIZATION,
                        format!("Bearer {}", self.key),
                    )
                    .header("x-goog-api-key", &self.key)
                    .json(&request_body)
                    .send()
                    .await;
                let response = match response {
                    Ok(response) => response,
                    Err(error) => {
                        eprintln!("[tutor] {model} sin conexión: {error}");
                        return (
                            StatusCode::BAD_GATEWAY,
                            json!({"error":"upstream_unavailable"}).to_string(),
                        );
                    }
                };
                let status = response.status();
                let status =
                    StatusCode::from_u16(status.as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
                let text = match response.text().await {
                    Ok(text) => text,
                    Err(error) => {
                        eprintln!("[tutor] no se pudo leer respuesta de {model}: {error}");
                        return (
                            StatusCode::BAD_GATEWAY,
                            json!({"error":"upstream_unavailable"}).to_string(),
                        );
                    }
                };

                if status.is_success() {
                    if let Some(output) = response_text(&text) {
                        if !output.trim().is_empty() {
                            self.remember_model(&model, &active);
                            let finish_reason =
                                serde_json::from_str::<Value>(&text).ok().and_then(|data| {
                                    let data = if let Some(items) = data.as_array() {
                                        items.first()?.clone()
                                    } else {
                                        data
                                    };
                                    data["choices"][0]["finish_reason"]
                                        .clone()
                                        .as_str()
                                        .map(str::to_owned)
                                });
                            let mut choice = json!({
                                "message": {"role":"assistant","content":output.trim()},
                            });
                            if let Some(finish_reason) = finish_reason {
                                choice["finish_reason"] = json!(finish_reason);
                            }
                            return (StatusCode::OK, json!({"choices":[choice]}).to_string());
                        }
                    }
                    eprintln!(
                        "[tutor] {model} devolvió una respuesta vacía: {}",
                        text.chars().take(300).collect::<String>()
                    );
                    last_status = StatusCode::BAD_GATEWAY;
                    last_body = json!({"error":"empty_response"}).to_string();
                    break;
                }

                eprintln!(
                    "[tutor] {model} → HTTP {status}: {}",
                    text.chars().take(300).collect::<String>()
                );
                if status == StatusCode::BAD_REQUEST
                    && include_reasoning
                    && text.to_ascii_lowercase().contains("reasoning")
                {
                    include_reasoning = false;
                    continue;
                }
                last_status = status;
                last_body = text;
                if should_try_fallback(status, &last_body) {
                    break;
                }
                return (last_status, last_body);
            }
        }
        (last_status, last_body)
    }
}

fn truncate_utf16(value: &str, limit: usize) -> String {
    let units: Vec<u16> = value.encode_utf16().take(limit).collect();
    String::from_utf16_lossy(&units)
}

fn js_string(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::String(text) => text.clone(),
        Value::Bool(value) => value.to_string(),
        Value::Number(value) => value.to_string(),
        Value::Array(values) => values
            .iter()
            .map(|value| match value {
                Value::Null => String::new(),
                other => js_string(other),
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".into(),
    }
}

fn normalize_messages(value: &Value) -> Vec<Value> {
    value
        .as_array()
        .into_iter()
        .flatten()
        .rev()
        .take(24)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .map(|message| {
            let role = match message["role"].as_str() {
                Some("system") => "system",
                Some("assistant") => "assistant",
                Some("user") => "user",
                _ => "user",
            };
            json!({
                "role": role,
                "content": truncate_utf16(&js_string(&message["content"]), 6000)
            })
        })
        .collect()
}

fn response_text(text: &str) -> Option<String> {
    let data: Value = serde_json::from_str(text).ok()?;
    let data = if let Some(items) = data.as_array() {
        items.first()?
    } else {
        &data
    };
    let content = &data["choices"][0]["message"]["content"];
    let output = if let Some(text) = content.as_str() {
        text.to_owned()
    } else if let Some(parts) = content.as_array() {
        parts
            .iter()
            .filter_map(|part| part["text"].as_str())
            .collect::<String>()
    } else {
        String::new()
    };
    Some(strip_think(&output).trim().to_owned())
}

fn should_try_fallback(status: StatusCode, body: &str) -> bool {
    matches!(status.as_u16(), 404 | 429 | 500 | 502 | 503 | 504)
        || (status == StatusCode::BAD_REQUEST && body.to_ascii_lowercase().contains("model"))
}

#[derive(Clone)]
struct ProxyState {
    tutor: Arc<Tutor>,
    limiter: Arc<Limiter>,
    extra_origins: Vec<String>,
}

fn local_origin(origin: &str) -> bool {
    let Some(host) = origin.strip_prefix("http://") else {
        return false;
    };
    let (hostname, port) = host
        .split_once(':')
        .map_or((host, None), |(hostname, port)| (hostname, Some(port)));
    matches!(hostname, "localhost" | "127.0.0.1")
        && port
            .is_none_or(|port| !port.is_empty() && port.bytes().all(|byte| byte.is_ascii_digit()))
}

fn is_allowed_origin(origin: &str, extra: &[String]) -> bool {
    local_origin(origin) || extra.iter().any(|allowed| allowed == origin)
}

fn error(status: StatusCode, error: &str) -> Response {
    (status, Json(json!({"error":error}))).into_response()
}

async fn cors(
    State(state): State<ProxyState>,
    req: axum::extract::Request,
    next: Next,
) -> Response {
    let origin = req.headers().get(header::ORIGIN).cloned();
    let allowed = origin
        .as_ref()
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| is_allowed_origin(value, &state.extra_origins));
    let mut response = if origin.is_some() && !allowed {
        error(StatusCode::FORBIDDEN, "origin_not_allowed")
    } else if req.method() == axum::http::Method::OPTIONS {
        StatusCode::NO_CONTENT.into_response()
    } else {
        next.run(req).await
    };
    if let (true, Some(origin)) = (allowed, origin) {
        let headers = response.headers_mut();
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        headers.insert(header::VARY, HeaderValue::from_static("Origin"));
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            HeaderValue::from_static("Content-Type,Authorization"),
        );
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_METHODS,
            HeaderValue::from_static("POST,GET,OPTIONS"),
        );
    }
    response
}

async fn models(State(state): State<ProxyState>) -> Response {
    Json(json!({"data":[{"id":state.tutor.active_model()}]})).into_response()
}

async fn health(State(state): State<ProxyState>) -> Response {
    Json(json!({
        "ok":true,
        "provider":state.tutor.provider_name,
        "keyConfigured":state.tutor.key_configured(),
        "model":state.tutor.active_model()
    }))
    .into_response()
}

async fn chat_completions(
    State(state): State<ProxyState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    body: Result<Json<Value>, JsonRejection>,
) -> Response {
    if !state.tutor.key_configured() {
        return error(
            StatusCode::SERVICE_UNAVAILABLE,
            &format!("Falta {} en el servidor.", state.tutor.key_name),
        );
    }
    if let Err(wait) = state.limiter.hit(
        format!("tutor:{}", peer.ip()),
        state.tutor.rate_limit_per_min,
        Duration::from_secs(60),
    ) {
        let mut response = error(StatusCode::TOO_MANY_REQUESTS, "rate_limited");
        response
            .headers_mut()
            .insert(header::RETRY_AFTER, wait.into());
        return response;
    }
    let Json(body) = match body {
        Ok(body) => body,
        Err(_) => return error(StatusCode::BAD_REQUEST, "invalid_body"),
    };
    let (status, body) = state.tutor.complete(&body).await;
    let mut response = (status, [(header::CONTENT_TYPE, "application/json")], body).into_response();
    if status.is_server_error() || status.is_client_error() {
        eprintln!("[tutor] solicitud rechazada con HTTP {status}");
    }
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    response
}

pub fn router(tutor: Arc<Tutor>, limiter: Arc<Limiter>, extra_origins: Vec<String>) -> Router {
    let state = ProxyState {
        tutor,
        limiter,
        extra_origins,
    };
    Router::new()
        .route("/api/tutor/models", get(models))
        .route("/api/tutor/health", get(health))
        .route(
            "/api/tutor/chat/completions",
            axum::routing::post(chat_completions).layer(DefaultBodyLimit::max(64_000)),
        )
        .layer(middleware::from_fn_with_state(state.clone(), cors))
        .with_state(state)
}

pub async fn serve(
    listener: tokio::net::TcpListener,
    tutor: Arc<Tutor>,
    limiter: Arc<Limiter>,
    extra_origins: Vec<String>,
) -> Result<(), std::io::Error> {
    axum::serve(
        listener,
        router(tutor, limiter, extra_origins).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{Read, Write},
        net::{TcpListener, TcpStream},
        thread,
    };

    fn config(provider: &str) -> TutorConfig {
        TutorConfig {
            port: 8787,
            provider: provider.into(),
            gemini_key: "test-key".into(),
            deepseek_key: "test-key".into(),
            upstream_base: "http://127.0.0.1".into(),
            model: "main-model".into(),
            max_tokens: 1000,
            rate_limit_per_min: 20,
            reasoning_effort: "none".into(),
        }
    }

    #[test]
    fn rejects_unknown_providers_and_keeps_the_fallback_chain_unique() {
        assert!(Tutor::new(config("unknown")).is_err());
        let tutor = Tutor::new(config("gemini")).unwrap();
        assert_eq!(
            tutor.fallback_models,
            [
                "gemini-3.8-flash",
                "gemini-3.6-flash",
                "gemini-3.5-flash-lite"
            ]
        );
    }

    #[test]
    fn normalizes_message_count_roles_and_content_length() {
        let messages = (0..26)
            .map(|index| json!({"role":"unexpected","content":index}))
            .collect::<Vec<_>>();
        let normalized = normalize_messages(&json!(messages));
        assert_eq!(normalized.len(), 24);
        assert_eq!(normalized[0], json!({"role":"user","content":"2"}));
        assert_eq!(normalized[23], json!({"role":"user","content":"25"}));
        let long = normalize_messages(&json!([{"role":"assistant","content":"x".repeat(7000)}]));
        assert_eq!(long[0]["content"].as_str().unwrap().len(), 6000);
    }

    #[test]
    fn handles_openai_responses_with_thinking_blocks_and_fallback_statuses() {
        assert_eq!(
            response_text(
                r#"{"choices":[{"message":{"content":"<think>hidden</think> visible "}}]}"#
            )
            .as_deref(),
            Some("visible")
        );
        assert!(should_try_fallback(StatusCode::NOT_FOUND, ""));
        assert!(should_try_fallback(
            StatusCode::BAD_REQUEST,
            "invalid model"
        ));
        assert!(!should_try_fallback(StatusCode::UNAUTHORIZED, ""));
    }

    #[test]
    fn allows_only_local_or_explicit_origins() {
        assert!(local_origin("http://localhost:8000"));
        assert!(local_origin("http://127.0.0.1"));
        assert!(!local_origin("https://localhost:8000"));
        assert!(!local_origin("http://localhost.attacker.test"));
        assert!(!local_origin("http://localhost:"));
        assert!(is_allowed_origin(
            "https://app.example.test",
            &["https://app.example.test".into()]
        ));
    }

    fn read_request(stream: &mut TcpStream) -> Value {
        let mut bytes = Vec::new();
        let mut chunk = [0u8; 4096];
        let content_length = loop {
            let count = stream.read(&mut chunk).unwrap();
            assert_ne!(count, 0);
            bytes.extend_from_slice(&chunk[..count]);
            if let Some(end) = bytes.windows(4).position(|window| window == b"\r\n\r\n") {
                let headers = String::from_utf8_lossy(&bytes[..end]);
                let content_length = headers
                    .lines()
                    .find_map(|line| {
                        let (key, value) = line.split_once(':')?;
                        key.eq_ignore_ascii_case("content-length")
                            .then(|| value.trim().parse::<usize>().unwrap())
                    })
                    .unwrap_or(0);
                if bytes.len() >= end + 4 + content_length {
                    break content_length;
                }
            }
        };
        let end = bytes
            .windows(4)
            .position(|window| window == b"\r\n\r\n")
            .unwrap()
            + 4;
        serde_json::from_slice(&bytes[end..end + content_length]).unwrap()
    }

    #[tokio::test]
    async fn retries_a_missing_model_and_remembers_the_working_fallback() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        listener.set_nonblocking(false).unwrap();
        let address = listener.local_addr().unwrap();
        let server = thread::spawn(move || {
            for (expected_model, status, body) in [
                (
                    "main-model",
                    "404 Not Found",
                    r#"{"error":"model not found"}"#,
                ),
                (
                    "gemini-3.8-flash",
                    "200 OK",
                    r#"{"choices":[{"message":{"content":"respuesta útil"},"finish_reason":"stop"}]}"#,
                ),
            ] {
                let (mut stream, _) = listener.accept().unwrap();
                stream
                    .set_read_timeout(Some(Duration::from_secs(5)))
                    .unwrap();
                let request = read_request(&mut stream);
                assert_eq!(request["model"], expected_model);
                if expected_model == "gemini-3.8-flash" {
                    assert_eq!(request["reasoning_effort"], "none");
                }
                write!(
                    stream,
                    "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                )
                .unwrap();
            }
        });

        let mut config = config("gemini");
        config.upstream_base = format!("http://{address}");
        let tutor = Tutor::new(config).unwrap();
        let (status, body) = tutor
            .complete(&json!({"messages":[{"role":"user","content":"hola"}]}))
            .await;
        assert_eq!(status, StatusCode::OK);
        let response: Value = serde_json::from_str(&body).unwrap();
        assert_eq!(
            response["choices"][0]["message"]["content"],
            "respuesta útil"
        );
        assert_eq!(response["choices"][0]["finish_reason"], "stop");
        assert_eq!(tutor.active_model(), "gemini-3.8-flash");
        server.join().unwrap();
    }

    #[tokio::test]
    async fn serves_compatible_health_models_and_cors_responses() {
        let mut config = config("gemini");
        config.gemini_key.clear();
        let tutor = Arc::new(Tutor::new(config).unwrap());
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let service = router(
            tutor,
            Arc::new(Limiter::default()),
            vec!["https://app.example.test".into()],
        )
        .into_make_service_with_connect_info::<SocketAddr>();
        let server = tokio::spawn(async move {
            axum::serve(listener, service).await.unwrap();
        });
        let client = reqwest::Client::new();

        let health = client
            .get(format!("http://{address}/api/tutor/health"))
            .header(reqwest::header::ORIGIN, "http://localhost:8000")
            .send()
            .await
            .unwrap();
        assert_eq!(health.status(), StatusCode::OK);
        assert_eq!(
            health.headers()[reqwest::header::ACCESS_CONTROL_ALLOW_ORIGIN],
            "http://localhost:8000"
        );
        let health: Value = health.json().await.unwrap();
        assert_eq!(health["keyConfigured"], false);
        assert_eq!(health["model"], "main-model");

        let models: Value = client
            .get(format!("http://{address}/api/tutor/models"))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(models["data"][0]["id"], "main-model");

        let missing_key = client
            .post(format!("http://{address}/api/tutor/chat/completions"))
            .json(&json!({"messages":[{"role":"user","content":"hola"}]}))
            .send()
            .await
            .unwrap();
        assert_eq!(missing_key.status(), StatusCode::SERVICE_UNAVAILABLE);

        let denied = client
            .get(format!("http://{address}/api/tutor/health"))
            .header(reqwest::header::ORIGIN, "https://not-allowed.example.test")
            .send()
            .await
            .unwrap();
        assert_eq!(denied.status(), StatusCode::FORBIDDEN);
        server.abort();
    }
}
