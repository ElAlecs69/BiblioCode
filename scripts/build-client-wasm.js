import {execFileSync} from 'node:child_process';
import {chmod, copyFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'rust/client-logic/target/wasm32-unknown-unknown/release/bibliocode_client_logic.wasm');
const outputDir = path.join(root, 'src/wasm');
const output = path.join(outputDir, 'client_logic.wasm');

execFileSync('cargo', [
  'build',
  '--release',
  '--manifest-path',
  'rust/client-logic/Cargo.toml',
  '--target',
  'wasm32-unknown-unknown',
], {cwd: root, stdio: 'inherit'});

await mkdir(outputDir, {recursive: true});
await copyFile(source, output);
await chmod(output, 0o644);
