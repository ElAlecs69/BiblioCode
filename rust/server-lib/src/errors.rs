//! Errores con código HTTP (port de `lib/errors.js`).
#[derive(Debug, Clone, PartialEq)]
pub struct HttpError {
    pub status: u16,
    pub code: String,
    pub message: String,
    pub retry_after_sec: Option<u64>,
}

impl HttpError {
    pub fn new(status: u16, code: impl Into<String>, message: impl Into<String>) -> Self {
        Self { status, code: code.into(), message: message.into(), retry_after_sec: None }
    }
    pub fn bad(code: &str, message: &str) -> Self { Self::new(400, code, message) }
    pub fn unauthorized() -> Self { Self::new(401, "unauthorized", "Inicia sesión para continuar.") }
    pub fn forbidden(code: &str, message: &str) -> Self { Self::new(403, code, message) }
    pub fn not_found() -> Self { Self::new(404, "not_found", "No encontrado.") }
    pub fn conflict(code: &str, message: &str) -> Self { Self::new(409, code, message) }
    pub fn too_large() -> Self { Self::new(413, "too_large", "La petición es demasiado grande.") }
    pub fn too_many(code: &str, message: &str, retry: Option<u64>) -> Self {
        Self { retry_after_sec: retry, ..Self::new(429, code, message) }
    }
    pub fn unavailable(code: &str, message: &str, retry: Option<u64>) -> Self {
        Self { retry_after_sec: retry, ..Self::new(503, code, message) }
    }
}

impl std::fmt::Display for HttpError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result { f.write_str(&self.message) }
}
impl std::error::Error for HttpError {}
