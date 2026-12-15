# Project notes

Hone is a private, open-source alternative to Grammarly, built with React 19, TypeScript, Vite+ (Bun package manager), and Harper.js.

- Keep proofreading and rewrite work on-device. Do not add accounts, analytics, or services that read drafts without an explicit user request.
- Harper's slim WASM binary lives in `public/vendor/`; it is intentionally copied there so static hosts work without a server. Hone uses the slim build with `glueFlavor="slim"` for plain-text linting, which covers all checks the app uses.
- Rewrites are rules-based in `src/lib/rewrite.ts`; the UI labels them as suggestions, not generative AI.
- Drafts, settings, and the custom dictionary use `localStorage` through `src/lib/storage.ts`. Bump the key version if stored shapes change.
- `bun run build` runs `tsc -b` then `vp build` and outputs to `dist/`. `wrangler.jsonc` serves `dist/` as assets.
- Vite's `base` comes from the `BASE_PATH` env var (default `/`). `.github/workflows/deploy.yml` sets it to `/<repo-name>/` for GitHub Pages; the app resolves the WASM binary and fonts relative to that base, so keep those URLs base-aware.
- Before publishing, verify the editing, suggestion, and persistence flow in the preview.
