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
    pub google_client_id: String,
    pub cookie_secure: bool,
    pub trust_proxy: usize,
    pub rate_ip: u32,
    pub rate_user: u32,
    pub xp_max_batch: i64,
    pub xp_max_day: i64,
    pub courses: Vec<String>,
    pub clan_coleaders: i64,
    pub chat_min_gap_ms: i64,
    pub war_hours: i64,
    pub war_max_lessons: i64,
    pub war_min_gap_sec: i64,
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
            google_client_id: var("GOOGLE_CLIENT_ID").unwrap_or_default(),
            cookie_secure: var("COOKIE_SECURE").map_or(prod, |v| v == "1"),
            trust_proxy: num("TRUST_PROXY", 0),
            rate_ip: num("RATE_IP_PER_MIN", 240),
            rate_user: num("RATE_USER_PER_MIN", 300),
            xp_max_batch: num("XP_MAX_PER_BATCH", 600),
            xp_max_day: num("XP_MAX_PER_DAY", 4000),
            clan_coleaders: num("CLAN_MAX_COLEADERS", 5),
            chat_min_gap_ms: num("CHAT_MIN_GAP_MS", 800),
            war_hours: num("WAR_HOURS", 24),
            war_max_lessons: num("WAR_MAX_LESSONS", 12),
            war_min_gap_sec: num("WAR_MIN_GAP_SEC", 45),
            courses: var("COURSES").unwrap_or_else(|| "preescolar,primaria,secundaria,preparatoria,ingenieria-computacion,derecho,fisica,economia".into())
                .split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect(),
        }
    }
}
