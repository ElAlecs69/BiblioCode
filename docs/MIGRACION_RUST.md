# Migración progresiva de BiblioCode a Rust

Esta rama introduce una migración ejecutable y conservadora. No elimina la aplicación
JavaScript existente ni afirma que la interfaz ya esté reescrita: hacerlo antes de
alcanzar paridad funcional dejaría partes de BiblioCode sin funcionar.

## Estado de esta entrega

| Área | Estado |
| --- | --- |
| API, cuentas, perfiles, clanes, ligas, duelos y traducción | Backend Rust existente; esta rama lo convierte en el arranque principal |
| Servidor de API Node.js | Deja de ser el comando de inicio recomendado |
| Proxy de ejecución Piston | Sustituido por \`bibliocode-runner\` en Rust |
| Instalador de lenguajes Piston | Sustituido por el binario Rust \`install-languages\` |
| Lógica cliente | Gran parte ya existe en \`rust/client-logic\` y se compila a WASM |
| Interfaz y orquestación DOM | Sigue en \`src/**/*.js\`; requiere port por módulos y pruebas de paridad |
| Pruebas históricas Node.js | Se conservan durante la transición |

## Requisitos

- Rust stable y Cargo.
- PostgreSQL configurado con \`DATABASE_URL\`.
- Docker y Docker Compose para el servicio Piston si se usa el editor de código.
- Variables de entorno del proyecto en \`.env\`.

## Desarrollo

Desde la raíz del repositorio:

\`\`\`bash
cargo check --workspace
cargo test --workspace
\`\`\`

Arrancar la API Rust:

\`\`\`bash
cargo run --release --manifest-path rust/server/Cargo.toml --bin bibliocode-server
\`\`\`

El backend Rust utiliza las migraciones conservadas en \`server/migrations\`. Ejecuta el
servidor desde la raíz del repositorio para que las rutas relativas coincidan.

Arrancar el ejecutor Piston:

\`\`\`bash
docker compose -f runner/docker-compose.yml up -d
cargo run --release --manifest-path rust/runner/Cargo.toml --bin bibliocode-runner
\`\`\`

Instalar los paquetes de lenguajes disponibles en Piston:

\`\`\`bash
cargo run --release --manifest-path rust/runner/Cargo.toml --bin install-languages
\`\`\`

El proxy escucha solo en loopback (\`127.0.0.1:2001\`) por defecto. Se puede cambiar el
puerto con \`RUNNER_ADDR\`, pero se rechazan direcciones que no sean loopback. La URL del
servidor Piston se configura con \`PISTON_URL\`.

## Cambio de comando de inicio

\`npm start\` se redirige al servidor Axum que ya implementa la API. Los scripts de pruebas
Node se mantienen temporalmente para verificar compatibilidad mientras se porta el frontend.
La aplicación web sigue cargando \`src/boot.js\` y sus módulos; no se han borrado ni
deshabilitado esos archivos.

## Siguiente fase: frontend

La migración del navegador debe hacerse por grupos funcionales, usando los módulos ya
implementados en \`rust/client-logic\` como fuente de comportamiento y agregando pruebas de
paridad antes de retirar cada módulo JavaScript. Orden recomendado:

1. Estado local, preferencias, audio y sincronización.
2. Autenticación, perfil, ajustes y navegación.
3. Lecciones, práctica, evaluaciones, pistas y tutor.
4. Logros, desafíos, XP, tienda, ligas, clanes y social.
5. Mundo, escenas, animaciones y renderizado.
6. Sustituir el arranque HTML/JS por una aplicación Rust/WASM y retirar dependencias Node
   cuando ninguna ruta activa las necesite.

Los archivos CSS, imágenes, contenido curricular y migraciones SQL no necesitan convertirse
a Rust: son recursos y datos, no código de ejecución JavaScript.
