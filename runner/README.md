# Ejecutor de código

El proxy y el instalador de Piston están implementados en Rust.

Desde la raíz del proyecto:

1. docker compose -f runner/docker-compose.yml up -d
2. cargo run --release -p bibliocode-runner --bin install-languages (la primera vez descarga varios GB).
3. En otra terminal: cargo run --release -p bibliocode-runner --bin bibliocode-runner.

El ejecutor escucha en 127.0.0.1:2001 y Piston en 127.0.0.1:2000. No publiques esos
puertos en Internet. Configura la URL de Piston con PISTON_URL y, opcionalmente,
la dirección loopback del ejecutor con RUNNER_ADDR.
