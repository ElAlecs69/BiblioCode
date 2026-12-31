//! Configuración desde el entorno (port parcial de `config.js`).
use std::{env, str::FromStr};

#[derive(Clone)]
pub struct Config {
    pub port: u16,
    pub host: String,
    pub database_url: String,
    pub pool_max: u32,
    pub statement_timeout_ms: u64,
    pub origins: Vec<String>,
    pub idle_days: i32,
    pub absolute_days: i32,
    pub serve_static: bool,
    pub auto_migrate: bool,
}

fn var(k: &str) -> Option<String> { env::var(k).ok().filter(|v| !v.is_empty()) }
fn num<T: FromStr>(k: &str, d: T) -> T { var(k).and_then(|v| v.parse().ok()).unwrap_or(d) }

impl Config {
    pub fn from_env() -> Self {
        let prod = var("NODE_ENV").as_deref() == Some("production");
        Self {
            port: num("PORT", 8080),
            host: var("HOST").unwrap_or_else(|| "0.0.0.0".into()),
            database_url: var("DATABASE_URL").unwrap_or_default(),
            pool_max: num("DB_POOL_MAX", 20),
            statement_timeout_ms: num("DB_STATEMENT_TIMEOUT_MS", 15000),
            origins: var("ALLOWED_ORIGINS").unwrap_or_default()
                .split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect(),
            idle_days: num("SESSION_IDLE_DAYS", 30),
            absolute_days: num("SESSION_ABSOLUTE_DAYS", 180),
            serve_static: var("SERVE_STATIC").map_or(!prod, |v| v == "1"),
            auto_migrate: var("AUTO_MIGRATE").as_deref() != Some("0"),
        }
    }
}
