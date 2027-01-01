use std::{
    env,
    error::Error,
    fs,
    path::{Path, PathBuf},
    process::Command,
};

fn project_root() -> Result<PathBuf, Box<dyn Error>> {
    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    let root = manifest
        .parent()
        .and_then(Path::parent)
        .ok_or("No se pudo resolver la raíz del repositorio")?;
    Ok(root.to_path_buf())
}

fn main() -> Result<(), Box<dyn Error>> {
    let root = project_root()?;
    let status = Command::new("cargo")
        .args([
            "build",
            "--release",
            "-p",
            "bibliocode-client-logic",
            "--target",
            "wasm32-unknown-unknown",
        ])
        .current_dir(&root)
        .status()?;

    if !status.success() {
        return Err(
            "Falló la compilación WASM. Instala el destino con rustup target add wasm32-unknown-unknown."
                .into(),
        );
    }

    let target_dir = env::var_os("CARGO_TARGET_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| root.join("target"));
    let target_dir = if target_dir.is_absolute() {
        target_dir
    } else {
        root.join(target_dir)
    };

    let source = target_dir
        .join("wasm32-unknown-unknown")
        .join("release")
        .join("bibliocode_client_logic.wasm");
    let output_dir = root.join("src").join("wasm");
    let output = output_dir.join("client_logic.wasm");

    if !source.is_file() {
        return Err(format!("No se encontró el WASM compilado: {}", source.display()).into());
    }

    fs::create_dir_all(&output_dir)?;
    fs::copy(&source, &output)?;
    println!("WASM de BiblioCode actualizado: {}", output.display());
    Ok(())
}
