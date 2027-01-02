# Migración progresiva de BiblioCode a Rust

La migración se mantiene por fases y en una rama separada para conservar una versión
funcional mientras se alcanza paridad. No se deben borrar módulos del navegador hasta que
su reemplazo Rust supere las pruebas de comportamiento.

## Estado de esta rama

| Área | Estado |
| --- | --- |
| API, cuentas, perfiles, clanes, ligas, duelos y traducción | Backend Rust existente; es el arranque predeterminado |
| Ejecutor Piston e instalador de lenguajes | Migrados a Rust; JavaScript de ejercicios ejecuta en Node/Piston, no mediante eval/Worker del navegador |
| Compilación de módulos WASM cliente y mundo isométrico/cuaderno | Builder Cargo + rustc; genera client_logic.wasm y tiles.wasm desde Rust |
| Validación de Rust | GitHub Actions comprueba formato, compilación, pruebas y WASM |
| Lógica de aprendizaje, liquidación de respuestas de lección (calificación, combo, XP inmediato, gemas, vidas y pistas seguras), agregado de finalización de sesión por lección, selección de reemplazos al saltar preguntas, evaluaciones, saltos de lección, evaluación de pruebas, seguridad de pistas pedagógicas y score, logros, XP, cola de XP, contadores de lección, rachas/calendario, actividad semanal, analítica educativa (eventos, migración y agregados), liquidación de XP/gemas/score de lecciones, preferencias, sesiones, sincronización de cuenta, respuestas/errores HTTP, ciclos y liquidación de liga, tienda, paneles y gráficas SVG de EXP, caras SVG de logros, insignias de liga, utilidades sociales y primitivas numéricas isométricas, geometría y transiciones de estado del modo aventura (movimiento, encuentros, cámara y animación de enemigos), sprites, cielos/terreno y muestreo de curvas de cinemáticas introductorias, geometría pixel-art, bloques isométricos y temporizadores del juego, además de renderizadores | Implementada en rust/client-logic |
| Orquestación DOM, eventos, autenticación cliente y navegación | Aún hay módulos JS activos; migración pendiente |
| Estilos, contenido, imágenes y SQL | Se conservan como recursos/datos, no requieren convertirse a Rust |

## Requisitos

- Rust stable y Cargo.
- Destino WASM: rustup target add wasm32-unknown-unknown.
- PostgreSQL configurado con DATABASE_URL.
- Docker y Docker Compose para Piston si se usa el editor.
- Variables del proyecto en .env.

## Comandos desde la raíz

Arrancar el backend principal:

    cargo run --release

Verificar y probar todo el workspace:

    cargo fmt --all -- --check
    cargo check --workspace --all-targets
    cargo test --workspace --all-targets
    cargo check -p bibliocode-client-logic --target wasm32-unknown-unknown

Compilar y copiar el WASM que consume actualmente el frontend:

    cargo run --release -p bibliocode-wasm-builder

Arrancar el ejecutor:

    docker compose -f runner/docker-compose.yml up -d
    cargo run --release -p bibliocode-runner --bin install-languages
    cargo run --release -p bibliocode-runner --bin bibliocode-runner

## Siguiente fase del navegador

El crate rust/client-logic contiene la lógica de dominio y muchos renderizadores, pero
src/boot.js, src/main.js y los módulos de src/features siguen administrando eventos,
APIs del navegador, navegación y flujos de pantalla.

Orden de trabajo:

1. Migrar las restantes reglas de almacenamiento/estado local; preferencias y parte de la sincronización ya se delegan a Rust.
2. Completar la orquestación restante de autenticación, peticiones HTTP y sincronización del navegador; sus reglas de sesión, normalización de respuesta y varias políticas de sincronización ya están en Rust.
3. Migrar navegación, controladores de lecciones y eventos de pantallas.
4. Reemplazar progresivamente módulos de cada feature usando los renderizadores Rust ya existentes.
5. Reemplazar el punto de entrada HTML/JS con el cargador WASM mínimo y retirar los módulos
   JavaScript que ya no tengan consumidores.

Los tests Node de paridad se conservan temporalmente como verificación de compatibilidad,
no como runtime de producción.
