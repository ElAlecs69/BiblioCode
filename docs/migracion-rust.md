# Migración a Rust (por etapas)

Node sigue siendo el servidor activo (`npm start`). No se cambia el comando de arranque hasta cubrir en Rust las rutas que usa la app, comprobar su paridad y conectar el cliente. La interfaz, el juego, los datos curriculares y gran parte de la lógica del cliente siguen en JavaScript.

1. Evaluador y generadores de problemas (`rust/duel-expr`): compilan y pasan pruebas de paridad.
2. Utilidades compartidas (`rust/server-lib`): compilan y pasan pruebas.
3. Servidor (`rust/server`): compila y sus pruebas unitarias pasan. Incluye Google/sesiones, límites de tasa, perfiles, XP, ligas, social, clanes, guerra, chat y duelos.
4. Servicios: ya se portaron perfil, EXP, ligas, clanes, social, guerra, chat, duelo 1vs1, traducción (Gemini, Google Translate y MyMemory, caché compartida y rutas de salud/idiomas/traducción) y el proxy del tutor (Gemini/DeepSeek, modelos alternativos, límite por IP y CORS). La API autenticada de progreso sincronizado (`GET/PUT /api/state`), con límite de tamaño, control optimista de versión y conflicto `409`, también está portada. Falta validar las rutas que usan PostgreSQL y completar la paridad del servidor.
5. Lógica del cliente en WebAssembly (en curso): normalización y calificación estándar, BKT/retención, modelos por lección, agrupamiento y resumen, composición/orden de prioridad de ejercicios, informes agregados, planes de práctica, actualización/reconstrucción de eventos y estadísticas por lección ya se ejecutan en Rust/WASM. Siguen en JavaScript la persistencia local, la extracción de metadatos curriculares, el intercalado visual final, la UI y la ejecución/calificación de ejercicios de código.
6. Interfaz, juego y mundo isométrico (`rust/tiles.rs` ya es Rust).
7. Datos (cursos, ejercicios y traducciones) a JSON y retirada del JavaScript.

Validación Rust: `cargo test --manifest-path rust/duel-expr/Cargo.toml`, `cargo test --manifest-path rust/server-lib/Cargo.toml`, `cargo test --manifest-path rust/server/Cargo.toml` y `cargo test --manifest-path rust/client-logic/Cargo.toml`. Para regenerar el módulo cliente: `rustup target add wasm32-unknown-unknown` (una vez) y `npm run build:client-wasm`. El proxy Rust del tutor escucha en `127.0.0.1:TUTOR_PORT` (8787 por defecto) al iniciar el servidor Rust. Node sigue siendo el servidor activo y `npm run tutor` aún ejecuta el proxy Node. El servidor Rust no se debe activar como reemplazo de Node hasta superar también pruebas de integración con PostgreSQL y paridad de rutas.
