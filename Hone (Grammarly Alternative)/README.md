# Hone — a private, open-source writing studio

Hone is a calm alternative to Grammarly that runs entirely in your browser. It gives you a focused editor, on-device grammar and spelling checks, clarity feedback, tone and readability insights, and careful rewrite tools — with no account, subscription, or uploads.

## What it does

- **Private proofreading** — spelling, grammar, punctuation, agreement, commonly confused words, and typos via [Harper](https://writewithharper.com), a local WebAssembly engine.
- **Clarity and style notes** — catches wordy phrases, filler, doubled words, missing apostrophes, and fused words, with one-click fixes.
- **Tone and readability** — Flesch reading ease, sentence length, confidence, warmth, formality, and passive-voice signals.
- **Goal-aware coaching** — choose your audience (general, executive, client, academic, casual) and purpose (inform, persuade, request, explain, celebrate) for tailored advice.
- **Refine tools** — shorten, formalize, casualize, add confidence, or simplify a selection or the whole draft. Changes are shown as a diff before you apply them. This is transparent rules-based editing, not generative AI.
- **Your workspace** — drafts, settings, and a custom dictionary are stored in this browser's local storage. Undo/redo, focus mode, light/dark themes, responsive layout, and Markdown/TXT export and import are built in.
- **No telemetry** — no analytics, accounts, or network calls to read your writing. The only network request after loading the app is the one-time proofreading engine download, which the host serves to your browser.

## Run locally

Requirements: Bun 1.4+ (or Node.js 20+ with npm/pnpm) and a modern browser with WebAssembly and module workers.

```sh
bun install
bun run dev
```

Open the local URL printed by the dev server.

```sh
bun run build     # type-check and create dist/
bun run preview   # serve the production build
bun run lint      # Oxlint via Vite+
```

## How it works

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | App shell, draft state, shortcuts, editor/panel wiring |
| `src/components/` | Editor, review, insights, refine, sidebar, toolbars, dialogs |
| `src/lib/harper.ts`, `src/hooks/useHarper.ts` | Harper engine lifecycle (worker with main-thread fallback) |
| `src/lib/localRules.ts` | Local clarity, wordiness, and usage rules |
| `src/lib/insights.ts` | Readability, tone, draft score, and goal coaching |
| `src/lib/rewrite.ts` | Rules-based rewrites and word-level diffs |
| `src/lib/storage.ts` | Versioned browser-local persistence |
| `public/vendor/`, `scripts/vendor-harper.mjs` | Compressed Harper WebAssembly binary (generated, git-ignored) and Apache-2.0 notice |

The proofreading engine ships gzip-compressed as `public/vendor/harper_wasm_slim_bg.wasm.gz` (about 8 MB). `scripts/vendor-harper.mjs` creates it from the installed `harper.js` package before `dev` and `build`; the browser unpacks it on load and runs it in a Web Worker when possible. If workers are blocked, Hone falls back to running the engine on the main thread. The rest of the app is static files, so the production build can be hosted on any static host or published to Freecode, which caps uploads at 20 MB.

## Limitations

- English only, with American, British, Australian, Canadian, and Indian dialect options.
- Drafts live in the current browser profile; clearing site data removes them. Export anything you want to keep. There is no cross-device sync.
- Rewrites are deterministic rules, not an AI model. Review every suggestion and keep your own voice.
- Tone, readability, and draft health are heuristic estimates, not grades.
- Adding a word to the dictionary keeps it out of future spelling checks on this device.

## Desktop apps (Windows, macOS, Linux)

Hone also runs as a fully offline desktop app through Electron. The same interface is bundled with its proofreading engine, so no network connection is needed after installation.

To build installers for all three platforms, push the project to GitHub and run the **Build Hone desktop apps** workflow (**Actions → Build Hone desktop apps → Run workflow**). When the three jobs finish, download the `hone-windows`, `hone-macos`, and `hone-linux` artifacts from the run. Pushing a version tag (for example `v0.1.0`) also attaches all installers to a GitHub Release automatically.

To run or package the desktop app locally (the project is assumed to sit at the repository root):

```sh
bun install
bun run desktop        # builds and opens Hone in an Electron window
bun run desktop:build  # packages installers for your current platform into release/
```

Electron and electron-builder are build tools only. `scripts/desktop.mjs` installs them into a cache outside the project, so the web build and repository stay small. The desktop workflow finds the folder that contains `package.json`, so it works whether the project sits at the repository root or inside a subfolder such as `Hone (Grammarly Alternative)`.

Installers are unsigned, so Windows SmartScreen and macOS Gatekeeper show a warning on first launch (on macOS, right-click the app and choose **Open**).

## Deploy

The project builds to static assets in `dist/`.

### GitHub Pages (included workflow)

`.github/workflows/deploy.yml` builds and publishes Hone on every push to `main` (or `master`).

**New to GitHub? Follow the step-by-step walkthrough in [TUTORIAL.md](TUTORIAL.md) — it covers GitHub Desktop, the command line, and troubleshooting.**

1. Create a public GitHub repository (for example `hone`) and push this project to it.
2. In the repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Wait for the **Deploy Hone to GitHub Pages** workflow to finish under the **Actions** tab.
4. Open `https://<your-username>.github.io/<repo-name>/`.

The workflow sets `BASE_PATH=/<repo-name>/` automatically, matching how GitHub Pages serves project sites. Rename the repository and the site path follows; no config edits are needed. The Pages source setting must be selected once by hand before the first deployment.

### Cloudflare Workers / other static hosts

`wrangler.jsonc` serves `dist/` as an assets-only Worker. The root-relative build is the default when `BASE_PATH` is unset.

```sh
bun run build
npx wrangler deploy
```

Any static host works too: upload `dist/` and make sure `.wasm` files are served as `application/wasm` (most hosts do this by default). If you host under a subpath, build with `BASE_PATH=/subpath/ bun run build`.

## License and credits

Hone is released under the [MIT License](LICENSE).

- Grammar and spelling engine: [Harper](https://writewithharper.com) by Automattic, Apache-2.0. See `public/vendor/HARPER-LICENSE.txt`.
- Fonts: Fraunces, Newsreader, and DM Sans, all under the SIL Open Font License, bundled through `@fontsource-variable`.
- Icons: [Lucide](https://lucide.dev), ISC License.
