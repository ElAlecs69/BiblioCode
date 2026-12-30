# Ejecutor de código
JavaScript y HTML funcionan sin instalar nada. Para los demás lenguajes, desde la raíz del proyecto:

1. `docker compose -f runner/docker-compose.yml up -d`
2. `node runner/install-languages.js` (la primera vez descarga varios GB)
3. `node runner/run-proxy.js` (dejarlo abierto mientras se usa la app)

Es solo para uso local: no publiques los puertos 2000 ni 2001 en Internet.
