//! Configuración desde el entorno (port parcial de `config.js`).
use std::{env, str::FromStr};

#[derive(Clone)]
pub struct TranslationConfig {
    pub providers: Vec<String>,
    pub gemini_key: String,
    pub gemini_models: Vec<String>,
    pub gemini_base: String,
    pub google_key: String,
    pub mymemory_email: String,
    pub langs: String,
    pub max_texts: usize,
    pub max_chars: usize,
    pub daily_char_budget: u64,
    pub timeout_ms: u64,
}

#[derive(Clone)]
pub struct TutorConfig {
    pub port: u16,
    pub provider: String,
    pub gemini_key: String,
    pub deepseek_key: String,
    pub upstream_base: String,
    pub model: String,
    pub max_tokens: u32,
    pub rate_limit_per_min: u32,
    pub reasoning_effort: String,
}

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
    pub chat_retention_days: i64,
    pub war_hours: i64,
    pub war_max_lessons: i64,
    pub war_min_gap_sec: i64,
    pub state_max_bytes: usize,
    pub duel_rounds: i16,
    pub duel_max_rounds: i16,
    pub duel_countdown_sec: i64,
    pub duel_gap_sec: i64,
    pub duel_lockout_sec: i64,
    pub duel_max_attempts: i64,
    pub duel_invite_ttl_min: i64,
    pub duel_queue_ttl_min: i64,
    pub translation: TranslationConfig,
    pub tutor: TutorConfig,
}

fn var(k: &str) -> Option<String> {
    env::var(k).ok().filter(|v| !v.is_empty())
}
fn num<T: FromStr>(k: &str, d: T) -> T {
    var(k).and_then(|v| v.parse().ok()).unwrap_or(d)
}
fn list(value: String) -> Vec<String> {
    value
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .collect()
}

impl Config {
    pub fn from_env() -> Self {
        let prod = var("NODE_ENV").as_deref() == Some("production");
        let tutor_provider = var("PROVIDER").unwrap_or_else(|| "gemini".into());
        let (tutor_base, tutor_model, tutor_max_tokens) = match tutor_provider.as_str() {
            "gemini" => (
                "https://generativelanguage.googleapis.com/v1beta/openai",
                "gemini-4-hydrogen",
                2000,
            ),
            "deepseek" => ("https://api.deepseek.com", "deepseek-flash", 800),
            _ => ("", "", 2000),
        };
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
            chat_retention_days: num("CHAT_RETENTION_DAYS", 30).max(1),
            war_hours: num("WAR_HOURS", 24),
            war_max_lessons: num("WAR_MAX_LESSONS", 12),
            war_min_gap_sec: num("WAR_MIN_GAP_SEC", 45),
            state_max_bytes: 600 * 1024,
            duel_rounds: 3,
            duel_max_rounds: 5,
            duel_countdown_sec: num("DUEL_COUNTDOWN_SEC", 5),
            duel_gap_sec: num("DUEL_GAP_SEC", 4),
            duel_lockout_sec: num("DUEL_LOCKOUT_SEC", 5),
            duel_max_attempts: 10,
            duel_invite_ttl_min: 10,
            duel_queue_ttl_min: 5,
            translation: TranslationConfig {
                providers: list(var("TRANSLATION_PROVIDERS").unwrap_or_else(|| "gemini,google,mymemory".into())),
                gemini_key: var("GEMINI_API_KEY").unwrap_or_default(),
                gemini_models: list(var("TRANSLATION_MODELS").or_else(|| var("TRANSLATION_MODEL"))
                    .unwrap_or_else(|| "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite".into())),
                gemini_base: var("GEMINI_BASE_URL").unwrap_or_else(|| "https://generativelanguage.googleapis.com/v1beta".into())
                    .trim_end_matches('/').to_owned(),
                google_key: var("GOOGLE_TRANSLATE_API_KEY").unwrap_or_default(),
                mymemory_email: var("MYMEMORY_EMAIL").unwrap_or_default(),
                langs: var("TRANSLATION_LANGS").unwrap_or_else(|| "default".into()),
                max_texts: num("TRANSLATION_MAX_TEXTS", 8),
                max_chars: num("TRANSLATION_MAX_CHARS", 1200),
                daily_char_budget: num("TRANSLATION_DAILY_CHAR_BUDGET", 0),
                timeout_ms: num("TRANSLATION_TIMEOUT_MS", 30_000),
            },
            tutor: TutorConfig {
                port: num("TUTOR_PORT", 8787),
                provider: tutor_provider,
                gemini_key: var("GEMINI_API_KEY").unwrap_or_default(),
                deepseek_key: var("DEEPSEEK_API_KEY").unwrap_or_default(),
                upstream_base: var("UPSTREAM_BASE_URL")
                    .unwrap_or_else(|| tutor_base.into())
                    .trim_end_matches('/')
                    .to_owned(),
                model: var("TUTOR_MODEL").unwrap_or_else(|| tutor_model.into()),
                max_tokens: num("MAX_TOKENS", tutor_max_tokens),
                rate_limit_per_min: num("RATE_LIMIT_PER_MIN", 20),
                reasoning_effort: var("REASONING_EFFORT").unwrap_or_else(|| "none".into()),
            },
            courses: var("COURSES").unwrap_or_else(|| "preescolar,primaria,secundaria,preparatoria,ingenieria-computacion,derecho,fisica,economia".into())
                .split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect(),
        }
    }
}
