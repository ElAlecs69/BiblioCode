import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const compose = readFileSync(new URL('./translation-service/docker-compose.yml', import.meta.url), 'utf8');
const dockerfile = readFileSync(new URL('./translation-service/Dockerfile', import.meta.url), 'utf8');
const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8');
const nginx = readFileSync(new URL('./translation-service/nginx-local.conf', import.meta.url), 'utf8');
const settings = readFileSync(new URL('./src/features/settings/settings.js', import.meta.url), 'utf8');
const config = readFileSync(new URL('./src/config.js', import.meta.url), 'utf8');

test('la pila local arranca Nginx y MADLAD-400 en Compose', () => {
  assert.match(compose, /bibliocode-translation:/);
  assert.match(compose, /bibliocode-nginx:/);
  assert.match(compose, /127\.0\.0\.1:8080:80/);
  assert.match(compose, /expose:\s*\n\s+- "8095"/);
  assert.doesNotMatch(compose, /8095:8095/); // el motor no se publica al host
});

test('Nginx local sirve BiblioCode y enruta el endpoint por red privada', () => {
  assert.match(nginx, /root \/usr\/share\/nginx\/html/);
  assert.match(nginx, /proxy_pass http:\/\/bibliocode-translation:8095\//);
  assert.match(nginx, /location \^~ \/api\/translation\//);
  assert.match(nginx, /listen 80/);
  assert.doesNotMatch(nginx, /https:\/\//);
});

test('el frontend usa endpoint relativo y explica el modo local', () => {
  assert.match(config, /baseUrl:\s*'\/api\/translation'/);
  assert.match(settings, /Nginx local sirve la aplicación en http:\/\/127\.0\.0\.1:8080/);
  assert.match(settings, /docker compose -f translation-service\/docker-compose\.yml up -d --build/);
  assert.doesNotMatch(settings, /servidor Rocky Linux/);
});


test('las imágenes usan referencias completas para evitar alias de nombres cortos de Podman', () => {
  assert.match(compose, /image:\s*docker\.io\/library\/nginx:alpine/);
  assert.match(dockerfile, /^FROM docker\.io\/library\/python:3\.11-slim/m);
  assert.match(readme, /short-name-aliases\.conf\.lock: read-only file system/);
  assert.match(readme, /wsl --shutdown/);
});
