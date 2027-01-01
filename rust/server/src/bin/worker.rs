use bibliocode_server::{config::Config, db, maintenance};
use std::path::Path;

#[tokio::main]
async fn main() -> Result<(), db::Error> {
    dotenvy::dotenv().ok();
    let cfg = Config::from_env();
    if cfg.database_url.is_empty() {
        return Err("Falta DATABASE_URL.".into());
    }
    let pool = db::connect(&cfg).await?;
    db::migrate(&pool, Path::new("server/migrations")).await?;
    eprintln!("Worker Rust de BiblioCode en marcha.");
    maintenance::run_loop(pool, cfg).await;
    Ok(())
}
