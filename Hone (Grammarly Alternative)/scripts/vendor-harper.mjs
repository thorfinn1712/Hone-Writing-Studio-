// Copies the Harper proofreading engine from node_modules into public/vendor as
// a gzip file. The browser decompresses it on load; shipping it compressed keeps
// the static site well under hosting size limits (about 8 MB instead of 20 MB).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { constants, gzipSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "harper.js", "dist", "harper_wasm_slim_bg.wasm");
const targetDir = join(root, "public", "vendor");
const target = join(targetDir, "harper_wasm_slim_bg.wasm.gz");

if (!existsSync(source)) {
  console.error("Hone: harper.js is not installed. Run `bun install` first.");
  process.exit(1);
}

mkdirSync(targetDir, { recursive: true });

const wasm = readFileSync(source);
const compressed = gzipSync(wasm, { level: constants.Z_BEST_COMPRESSION });
writeFileSync(target, compressed);

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
console.log(`Hone: proofreading engine ${mb(wasm.length)} -> ${mb(compressed.length)} (public/vendor/harper_wasm_slim_bg.wasm.gz)`);
