# Migración a Rust (por etapas)

El JavaScript sigue siendo la versión activa hasta que cada etapa compile y pase sus pruebas.

1. Evaluador de expresiones (`rust/duel-expr`): probado.
2. Generadores de duelos (`problems.rs`, `units.rs`): escritos; las unidades están sin compilar. Utilidades (`rust/server-lib`): escritas, sin compilar.
3. Servidor (`rust/server`): base probada. Google, sesiones y límites de tasa escritos, sin compilar. `/api/auth/google` aún no devuelve el perfil. Etapa 4 iniciada: `/api/username-available` probada; `/api/league` probada; `/api/me` probada; crear perfil escrito, sin compilar.
4. Servicios: perfil, EXP, ligas, clanes, social, duelos, guerra, chat, traducción y tutor.
5. Lógica del cliente en WebAssembly: validación, maestría, analítica.
6. Interfaz, juego y mundo isométrico (`rust/tiles.rs` ya es Rust).
7. Datos (cursos, ejercicios, traducciones) a JSON y retirada del JavaScript.

Probar etapa 1: `cargo test --manifest-path rust/duel-expr/Cargo.toml`
