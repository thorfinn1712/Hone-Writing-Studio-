# Project notes

Hone is a private, open-source alternative to Grammarly, built with React 19, TypeScript, Vite+ (Bun package manager), and Harper.js.

- Keep proofreading and rewrite work on-device. Do not add accounts, analytics, or services that read drafts without an explicit user request.
- Harper's slim WASM binary is generated into `public/vendor/harper_wasm_slim_bg.wasm.gz` by `scripts/vendor-harper.mjs` (run before `dev` and `build`, git-ignored). Keeping it gzip-compressed (~8 MB) matters: Freecode publishing caps uploads at 20 MB and the raw engine alone is 20 MB. The loader sniffs the gzip magic number: some hosts (Vite dev, possibly GitHub Pages) send `.gz` with `Content-Encoding: gzip` so the bytes arrive already decompressed, otherwise it unpacks with `DecompressionStream`. It then passes a blob URL to Harper with `glueFlavor="slim"`. Do not commit the raw `.wasm` to `public/`.
- Rewrites are rules-based in `src/lib/rewrite.ts`; the UI labels them as suggestions, not generative AI.
- Drafts, settings, and the custom dictionary use `localStorage` through `src/lib/storage.ts`. Bump the key version if stored shapes change.
- `bun run build` runs `tsc -b` then `vp build` and outputs to `dist/`. `wrangler.jsonc` serves `dist/` as assets.
- Vite's `base` comes from the `BASE_PATH` env var (default `/`). `.github/workflows/deploy.yml` sets it to `/<repo-name>/` for GitHub Pages; the app resolves the WASM binary and fonts relative to that base, so keep those URLs base-aware.
- Before publishing, verify the editing, suggestion, and persistence flow in the preview.
- Desktop apps: `electron/main.cjs` serves `dist/` to the window over `app://hone`. `scripts/desktop.mjs` keeps Electron/electron-builder in a user cache outside the project; `bun run desktop` launches the built app and `bun run desktop:build` packages installers into `release/` (git-ignored). `.github/workflows/desktop.yml` builds Windows/macOS/Linux installers and locates the folder containing `package.json`, so it works for root or nested layouts. Desktop icons live in `electron/resources/` (not `build/`, which the workspace restore drops).
