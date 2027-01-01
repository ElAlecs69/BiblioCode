import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const root = path.dirname(fileURLToPath(import.meta.url));

function nodeRoutes(source) {
  return [...source.matchAll(/\b(get|post|put|patch|del)\(\s*'([^']+)'/g)]
    .filter(([, , route]) => route.startsWith('/'))
    .map(([ , method, route]) => `${method === 'del' ? 'DELETE' : method.toUpperCase()} ${route}`)
    .sort();
}

function rustRoutes(source) {
  const routes = [];
  const starts = /\.route\(\s*"([^"]+)"\s*,/g;
  for (const match of source.matchAll(starts)) {
    const open = source.indexOf('(', match.index);
    let depth = 0;
    let quoted = false;
    let escaped = false;
    let end = open;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === '(') depth += 1;
      else if (char === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }

    const call = source.slice(open, end + 1);
    for (const method of call.matchAll(/\b(get|post|put|patch|delete)\s*\(/g)) {
      routes.push(`${method[1] === 'delete' ? 'DELETE' : method[1].toUpperCase()} ${match[1]}`);
    }
  }
  return routes.sort();
}

test('Rust and Node declare the same HTTP method/path routes', () => {
  const node = nodeRoutes(readFileSync(path.join(root, 'server/src/routes/index.js'), 'utf8'));
  const rust = [
    'rust/server/src/main.rs',
    'rust/server/src/routes.rs',
    'rust/server/src/routes/social_routes.rs',
  ].flatMap(file => rustRoutes(readFileSync(path.join(root, file), 'utf8')));

  assert.deepEqual(rust.sort(), node);
});

test('Rust country codes match Node Intl.DisplayNames validation', () => {
  const source = readFileSync(path.join(root, 'rust/server-lib/src/validate.rs'), 'utf8');
  const rust = new Set(
    [...source.matchAll(/const (?:COUNTRIES|ADDITIONAL_REGIONS): &str =\s*"([^"]+)"/g)]
      .flatMap(([, codes]) => codes.split(' ')),
  );
  const regions = new Intl.DisplayNames(['en'], { type: 'region' });
  const node = new Set();
  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      if (regions.of(code) !== code) node.add(code);
    }
  }

  assert.deepEqual([...rust].sort(), [...node].sort());
});
