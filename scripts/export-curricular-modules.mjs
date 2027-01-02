#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { countingModule, numberSystemsModule } from "../src/data/engineering.js";
import { calculusModule } from "../src/data/calculus.js";
import { algebraModule } from "../src/data/algebra.js";
import { societyModule } from "../src/data/society.js";
import { geometryModule } from "../src/data/geometry.js";
import { physicsModule } from "../src/data/physics.js";
import { programmingModule } from "../src/data/programming.js";
import { linearAlgebraModule } from "../src/data/algebra-lineal.js";

const modules = {
  conteo: countingModule,
  "sistemas-numeracion": numberSystemsModule,
  calculo: calculusModule,
  "algebra-superior": algebraModule,
  "ingeniero-sociedad": societyModule,
  "geometria-analitica": geometryModule,
  fisica: physicsModule,
  "programacion-1": programmingModule,
  "algebra-lineal": linearAlgebraModule
};

function assertSerializable(value, path = "$", ancestors = new WeakSet()) {
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new TypeError(\`Valor no serializable en \${path}\`);
  }
  if (!value || typeof value !== "object") return;
  if (ancestors.has(value)) throw new TypeError(\`Referencia circular en \${path}\`);
  ancestors.add(value);
  for (const [key, child] of Object.entries(value)) {
    assertSerializable(child, \`\${path}.\${key}\`, ancestors);
  }
  ancestors.delete(value);
}
for (const [id, module] of Object.entries(modules)) {
  if (!module || !Array.isArray(module.units)) {
    throw new TypeError(\`El módulo \${id} debe exponer units[]\`);
  }
}
assertSerializable(modules);
const content = JSON.stringify(modules, null, 2) + "\\n";
const target = fileURLToPath(new URL("../rust/client-logic/data/curricular-modules.json", import.meta.url));
await mkdir(dirname(target), { recursive: true });
await writeFile(target, content, "utf8");
process.stdout.write(\`Exportados \${Object.keys(modules).length} módulos curriculares (\${Buffer.byteLength(content)} bytes)\\n\`);
