use bibliocode_server::{config::Config, db};
use std::path::Path;

#[tokio::main]
async fn main() -> Result<(), db::Error> {
    dotenvy::dotenv().ok();
    let cfg = Config::from_env();
    if cfg.database_url.is_empty() {
        return Err("Falta DATABASE_URL.".into());
    }
    let pool = db::connect(&cfg).await?;
    let applied = db::migrate(&pool, Path::new("server/migrations")).await?;
    if applied.is_empty() {
        println!("Base al día.");
    } else {
        println!("Aplicadas: {}", applied.join(", "));
    }
    pool.close().await;
    Ok(())
}
