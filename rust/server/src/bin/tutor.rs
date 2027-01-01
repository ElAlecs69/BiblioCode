use bibliocode_server::{config::Config, limiter::Limiter, tutor::Tutor};
use std::{error::Error, io, sync::Arc};

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    dotenvy::dotenv().ok();
    let cfg = Config::from_env();
    let tutor = Arc::new(
        Tutor::new(cfg.tutor.clone())
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidInput, error))?,
    );
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", cfg.tutor.port)).await?;
    println!(
        "Proxy del tutor Rust en http://127.0.0.1:{}/api/tutor",
        cfg.tutor.port
    );
    bibliocode_server::tutor::serve(listener, tutor, Arc::new(Limiter::default()), cfg.origins)
        .await?;
    Ok(())
}
