//! Pool de PostgreSQL y migraciones compatibles con `migrate.js` (misma tabla, suma y candado).
use crate::config::Config;
use sha2::{Digest, Sha256};
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use std::{path::Path, time::Duration};

pub type Error = Box<dyn std::error::Error + Send + Sync>;

pub async fn connect(cfg: &Config) -> Result<PgPool, Error> {
    // Para TLS se usa `?sslmode=require` en DATABASE_URL.
    let opts: PgConnectOptions = cfg.database_url.parse()?;
    let opts = opts
        .application_name("bibliocode-api")
        .options([("statement_timeout", cfg.statement_timeout_ms.to_string())]);
    Ok(PgPoolOptions::new()
        .max_connections(cfg.pool_max)
        .acquire_timeout(Duration::from_secs(5))
        .connect_with(opts)
        .await?)
}

pub async fn migrate(pool: &PgPool, dir: &Path) -> Result<Vec<String>, Error> {
    // Conexión aparte del pool: al cerrarse libera el candado aunque algo falle.
    let mut conn = pool.acquire().await?.detach();
    sqlx::query("SELECT pg_advisory_lock(727274)")
        .execute(&mut conn)
        .await?;
    sqlx::query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())")
        .execute(&mut conn).await?;

    let mut files: Vec<String> = std::fs::read_dir(dir)?
        .filter_map(|e| e.ok()?.file_name().into_string().ok())
        .filter(|f| {
            f.ends_with(".sql")
                && f.split_once('_')
                    .is_some_and(|(n, _)| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
        })
        .collect();
    files.sort();

    let mut applied = Vec::new();
    for name in files {
        let sql = std::fs::read_to_string(dir.join(&name))?;
        let sum: String = Sha256::digest(sql.as_bytes())
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect();
        let done: Option<String> =
            sqlx::query_scalar("SELECT checksum FROM schema_migrations WHERE name = $1")
                .bind(&name)
                .fetch_optional(&mut conn)
                .await?;
        if let Some(old) = done {
            if old != sum {
                eprintln!("[migrate] {name} cambió después de aplicarse; no se vuelve a ejecutar.");
            }
            continue;
        }
        let mut tx = sqlx::Connection::begin(&mut conn).await?;
        sqlx::raw_sql(&sql).execute(&mut *tx).await?;
        sqlx::query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)")
            .bind(&name)
            .bind(&sum)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        println!("[migrate] aplicada {name}");
        applied.push(name);
    }
    sqlx::Connection::close(conn).await?;
    Ok(applied)
}
