/**
 * Runs the unit tests (builder/**\/*.test.ts and lib/**\/*.test.ts) with node:test.
 * TypeScript and JSX are compiled on the fly by jiti (already installed with
 * the Tailwind toolchain), with the "@/" path alias from tsconfig.json.
 * Usage: npm test (Node 20+).
 */
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const jiti = createJiti(import.meta.url, { jsx: true, alias: { "@/": `${root}/` }, moduleCache: true });

function findTests(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : findTests(path);
    return /\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const filter = process.argv[2];
const files = ["builder", "lib"].flatMap(dir => findTests(join(root, dir)));
for (const file of files.filter(f => !filter || f.includes(filter))) {
  await jiti.import(file);
}
