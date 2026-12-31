#!/bin/sh
# Conecta el módulo social sin reemplazar lib.rs ni routes.rs. Se puede ejecutar más de una vez.
set -e
cd "$(dirname "$0")/server/src"
grep -q '^pub mod social;' lib.rs || printf '\npub mod social;\n' >> lib.rs
if ! grep -q 'social_routes' routes.rs; then
  grep -q '^    Router::new()' routes.rs || { echo "No encontré «Router::new()» en routes.rs"; exit 1; }
  sed -i '/^pub fn router()/,$ s/^    Router::new()$/    Router::new()\n        .merge(social_routes::router())/' routes.rs
  printf '\nmod social_routes;\n' >> routes.rs
fi
grep -q 'merge(social_routes' routes.rs || { echo "No pude registrar las rutas"; exit 1; }
echo "Social activado."
