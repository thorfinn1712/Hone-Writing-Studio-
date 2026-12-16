// Desktop helper for Hone.
//
// `run`   builds nothing; it launches the already-built app (dist/) with Electron.
// `build` packages the app for the current platform with electron-builder.
// `install` only prepares the tool cache.
//
// Electron and electron-builder are dev tools used only to make installers, not
// runtime dependencies of the app, so they live in a cache outside the project
// instead of in node_modules. That keeps installs and uploads small.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ELECTRON_VERSION = "45.7.0";
const BUILDER_VERSION = "26.18.0";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2] || "build";
const forwarded = process.argv.slice(3).filter((arg) => arg !== "--");

function cacheBase() {
  if (process.platform === "win32") return process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Caches");
  return process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
}

const toolsDir = process.env.HONE_DESKTOP_TOOLS_DIR || path.join(cacheBase(), "hone-desktop-tools");
const toolsPackage = path.join(toolsDir, "package.json");
const wantedManifest = JSON.stringify(
  {
    name: "hone-desktop-tools",
    private: true,
    version: "1.0.0",
    dependencies: { electron: ELECTRON_VERSION, "electron-builder": BUILDER_VERSION },
    trustedDependencies: ["electron"],
  },
  null,
  2,
) + "\n";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function ensureTools() {
  mkdirSync(toolsDir, { recursive: true });
  const current = existsSync(toolsPackage) ? readFileSync(toolsPackage, "utf8").replace(/\r\n/g, "\n") : "";
  const builderCli = path.join(toolsDir, "node_modules", "electron-builder", "cli.js");
  const electronPkg = path.join(toolsDir, "node_modules", "electron", "package.json");
  if (current !== wantedManifest || !existsSync(builderCli) || !existsSync(electronPkg)) {
    if (current !== wantedManifest) writeFileSync(toolsPackage, wantedManifest);
    console.log(`Hone desktop: installing Electron ${ELECTRON_VERSION} and electron-builder ${BUILDER_VERSION} into ${toolsDir} (outside the project)`);
    const bun = spawnSync("bun", ["install"], { cwd: toolsDir, stdio: "inherit" });
    if (bun.error || bun.status !== 0) {
      run("npm", ["install", "--no-audit", "--no-fund"], { cwd: toolsDir });
    }
  }
  return { builderCli, electronPkg };
}

function electronBinary() {
  const requireFromTools = createRequire(path.join(toolsDir, "package.json"));
  return requireFromTools("electron");
}

function runApp() {
  ensureTools();
  const executable = electronBinary();
  run(executable, [projectRoot, ...forwarded], { cwd: projectRoot });
}

function buildInstallers() {
  const { builderCli } = ensureTools();
  if (!existsSync(path.join(projectRoot, "dist", "index.html"))) {
    console.error("Hone desktop: dist/index.html is missing. Run `bun run build` first.");
    process.exit(1);
  }
  const env = {
    ...process.env,
    CSC_IDENTITY_AUTO_DISCOVERY: "false",
    GH_TOKEN: process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "",
  };
  run(process.execPath, [builderCli, "--publish", "never", ...forwarded], { cwd: projectRoot, env });
}

if (mode === "install") {
  ensureTools();
} else if (mode === "run") {
  runApp();
} else if (mode === "build") {
  buildInstallers();
} else {
  console.error("Hone desktop: unknown mode. Use `install`, `run`, or `build`.");
  process.exit(1);
}
