# Put Hone online with GitHub Pages

This tutorial publishes Hone at:

```
https://<your-username>.github.io/<repo-name>/
```

For example, if your GitHub username is `alex` and you name the repository `hone`, the address is `https://alex.github.io/hone/`. There is no `.freecode.page` address.

You only do the setup once. After that, every push to `main` rebuilds and republishes the site automatically.

**Before you start**

- A free GitHub account.
- The Hone project folder (download the source from Freecode and unzip it).
- The repository must be **public** — GitHub Pages on the Free plan does not publish from private repositories.

**Tip:** If you use a Mac, press `Cmd + Shift + .` in Finder to show hidden files. The project has a hidden `.github` folder that contains the deploy workflow and must be included.

---

## Option A — GitHub Desktop (no commands)

This is the easiest route if you do not use a terminal.

### 1. Install GitHub Desktop and sign in

Download it from [desktop.github.com](https://desktop.github.com), install it, and sign in to your GitHub account.

### 2. Unzip and find the right folder

Unzip the Hone download. Open the unzipped folder until you can see `package.json`, `TUTORIAL.md`, and the `src` folder. You will add this folder to GitHub Desktop.

### 3. Add the folder to GitHub Desktop

1. In GitHub Desktop, choose **File → Add local repository…**
2. Click **Choose…** and select the unzipped Hone folder.
3. GitHub Desktop says it is not a Git repository yet. Click **create a repository** in that message.
4. In the dialog:
   - **Name:** `hone` (or any name you like — the website address will use it).
   - **Local path:** leave as suggested, or pick a folder you can find again.
   - **Initialize with a README:** leave unchecked.
   - **Git ignore:** None.
   - **License:** None.
5. Click **Create repository**.

GitHub Desktop now lists all the project files as changes. `node_modules` and `dist` are skipped automatically.

### 4. Make the first commit

1. In the **Summary** box at the bottom left, type `Initial commit`.
2. Click **Commit to main**.

### 5. Publish the repository

1. Click **Publish repository** in the top bar.
2. Uncheck **Keep this code private**.
3. Confirm the name is `hone` (or your chosen name).
4. Click **Publish repository**.

Your code is now on GitHub. The deploy workflow may fail on this first run — that is expected if Pages has not been switched on yet. Step 6 fixes it.

**Check that the workflow arrived.** On the repository page, the file list should show a `.github` folder near the top. It is a hidden folder on your computer, but GitHub displays it like any other folder. If it is missing, the Actions tab will have no **Deploy Hone to GitHub Pages** workflow — use the first entry under [Troubleshooting](#troubleshooting) to create it in your browser.

### 6. Turn on GitHub Pages

1. Open your repository in a browser at `https://github.com/<your-username>/<repo-name>`.
2. Click **Settings** (the gear icon in the top tab bar of the repository).
3. In the left sidebar, click **Pages**.
4. Under **Build and deployment**, open the **Source** dropdown and choose **GitHub Actions**.

Do not choose “Deploy from a branch” — Hone ships with its own workflow.

### 7. Run the deployment

1. Click the **Actions** tab at the top of the repository.
2. In the left list, click **Deploy Hone to GitHub Pages**. If you do not see it, the workflow file is missing from the repository — follow [I cannot find the “Deploy Hone to GitHub Pages” workflow](#i-cannot-find-the-deploy-hone-to-github-pages-workflow).
3. If the latest run shows a red X, click **Run workflow** on the right, then click the green **Run workflow** button. (Or open the failed run and click **Re-run all jobs**.)
4. Wait until both jobs — **build** and **deploy** — show green check marks. This usually takes one to three minutes.

### 8. Open your site

The deploy summary shows the address. It is:

```
https://<your-username>.github.io/<repo-name>/
```

For a repo named `hone` owned by `alex`, that is `https://alex.github.io/hone/`. The first visit downloads the compressed proofreading engine (about 8 MB) and unpacks it in your browser; after that it is cached, so give it a few seconds.

---

## Option B — Terminal (Git command line)

Use this if you already have Git installed and prefer typing commands.

### 1. Open a terminal in the unzipped Hone folder

```sh
cd path/to/hone
```

### 2. Create the first commit

```sh
git init -b main
git add .
git commit -m "Initial commit"
```

### 3. Create an empty public repository on GitHub

On [github.com/new](https://github.com/new):

- **Repository name:** `hone` (or another name — it becomes part of the URL).
- **Public** selected.
- Leave **Add a README file**, **.gitignore**, and **Choose a license** empty.

Click **Create repository**.

### 4. Connect and push

Replace `<your-username>` and `<repo-name>`:

```sh
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

If Git asks you to sign in, follow the browser prompt or use a personal access token as your password.

### 5. Turn on GitHub Pages and deploy

1. In the repository: **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open **Actions → Deploy Hone to GitHub Pages**. If the first run failed because Pages was off, click **Run workflow** (or **Re-run all jobs**).
4. Wait for green checks, then open `https://<your-username>.github.io/<repo-name>/`.

---

## Desktop app for Windows, macOS, and Linux (optional)

The project can also build downloadable installers. This is separate from the website — you can do both from the same repository.

1. Update your repository to this version of the project — it adds the `electron` folder, `electron-builder.yml`, and `scripts/desktop.mjs`, plus a desktop workflow at `.github/workflows/desktop.yml`. GitHub's web upload skips hidden folders, so add `.github/workflows/desktop.yml` with **Add file → Create new file** (type the full path including the slashes), or use GitHub Desktop. The workflow automatically finds the folder that contains `package.json`, so it works whether the project is at the repository root or inside `Hone (Grammarly Alternative)`.
2. On GitHub, open **Actions → Build Hone desktop apps → Run workflow**, then click the green **Run workflow** button.
3. Wait for the **windows**, **macos**, and **linux** jobs to show green checks (usually 5–10 minutes).
4. Open the finished run and download **hone-windows**, **hone-macos**, and **hone-linux** from the **Artifacts** section.
   - **Windows:** run the downloaded `.exe` installer.
   - **macOS:** open the `.dmg` and drag Hone to Applications. Because the app is unsigned, right-click Hone and choose **Open** the first time.
   - **Linux:** make the `.AppImage` executable and run it, or install the `.deb` package.

If you push a tag such as `v0.1.0`, the installers are also attached to a GitHub Release so friends can download them from a single page.

## Updating the site later

Any push to `main` starts a new deployment automatically. When it finishes, refresh your site (hard-refresh with `Ctrl + Shift + R` or `Cmd + Shift + R` if you still see the old version).

- **GitHub Desktop:** copy your updated project files into the repository folder, type a summary, click **Commit to main**, then **Push origin**.
- **Terminal:** commit your changes with Git, then run `git push`.

If you rename the repository on GitHub, the deploy workflow follows the new name automatically. Update your bookmark to match.

---

## Troubleshooting

### GitHub says “File is too big” or the upload commit fails

GitHub's website uploader rejects any single file larger than 25 MB. Hone's source has no file bigger than 8 MB, so this means the selection included a folder that should never be uploaded: `node_modules`, `dist`, or `release` (or an installer file). Those are build tools and build output; GitHub rebuilds them automatically.

Fix it by uploading only the project files:

1. Download and unzip the project again if needed.
2. In the unzipped folder, delete `node_modules`, `dist`, and `release` if they exist. Keep `package.json`, `bun.lock`, `src`, `public`, `electron`, `scripts`, and the hidden `.github` folder.
3. On GitHub, open the repository and choose **Add file → Upload files**.
4. Select all the files **inside** the unzipped folder (not the folder itself) and drag them in. On a Mac, press `Cmd + Shift + .` first so `.github` is included.
5. Click **Commit changes**.

If you are updating a repository that already has a cloned copy, GitHub Desktop is more reliable: clone the repository, copy the unzipped project files over it, commit, and push.

### I cannot find the “Deploy Hone to GitHub Pages” workflow

The **Actions** tab only lists workflows whose files exist in the repository, and Hone’s workflow lives in a hidden folder called `.github`. Some ZIP tools and upload flows skip folders that start with a dot, so that file can be left behind even though everything else uploaded fine.

**Check:** open `https://github.com/<your-username>/<repo-name>/tree/main/.github/workflows` in your browser (use `master` instead of `main` if that is your default branch). If GitHub shows a 404 page, the file is missing. The usual cause is a file named `deploy.yml` at the top level of the repository: GitHub only reads workflows from `.github/workflows/`, so that file does nothing. You can delete it by opening it and clicking the trash-can icon.

No terminal or re-upload is needed — create the file in the right place directly on GitHub:

1. Open your repository’s main page.
2. Click **Add file → Create new file**.
3. In the filename box at the top, type `.github/workflows/deploy.yml` — including all the slashes. As you type each `/`, GitHub turns that part into a folder path. Do not put the path in the large text box below. Do not name the file just `deploy.yml`: a workflow file at the top level is ignored by Actions.
4. Paste this exact text into the large text box below the filename:

   ```yaml
   name: Deploy Hone to GitHub Pages

   on:
     push:
       branches: ["main", "master"]
     workflow_dispatch:

   permissions:
     contents: read
     pages: write
     id-token: write

   concurrency:
     group: pages
     cancel-in-progress: true

   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - name: Checkout
           uses: actions/checkout@v4

         - name: Set up Bun
           uses: oven-sh/setup-bun@v2
           with:
             bun-version: "1.4.5"

         - name: Install dependencies
           run: bun install --frozen-lockfile

         - name: Build site for the repository subpath
           env:
             BASE_PATH: /${{ github.event.repository.name }}/
           run: bun run build

         - name: Upload static site
           uses: actions/upload-pages-artifact@v3
           with:
             path: dist

     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - name: Deploy to GitHub Pages
           id: deployment
           uses: actions/deploy-pages@v4
   ```

5. Click **Commit changes…**, then **Commit changes** in the dialog.
6. Go to **Settings → Pages → Build and deployment** and confirm **Source** is **GitHub Actions**.
7. Open the **Actions** tab. **Deploy Hone to GitHub Pages** is now in the left-hand list. Click it, click **Run workflow** on the right, then click the green **Run workflow** button.

You can also make these edits in GitHub Desktop: right-click the repository folder, choose **Show in Explorer** (Windows) or **Reveal in Finder** (Mac), and check that `.github/workflows/deploy.yml` exists, then commit and push. On a Mac, press `Cmd + Shift + .` to reveal hidden folders.

**The Actions tab says workflows are disabled.**
Open **Settings → Actions → General** and choose **Allow all actions and reusable workflows**, then save.

**The workflow fails at “Deploy to GitHub Pages”.**
Pages is not set to GitHub Actions yet. Go to **Settings → Pages → Source → GitHub Actions**, then open **Actions → Deploy Hone to GitHub Pages → Run workflow**. The run has to happen after the Pages setting is saved.

**The workflow fails at “Install dependencies”.**
Make sure `bun.lock` was included when you uploaded. It must sit next to `package.json` in the repository root.

**The page loads but the proofreader never becomes ready.**
The build regenerates the compressed proofreading engine from `bun.lock` during deployment, so make sure `scripts/vendor-harper.mjs`, `package.json`, and `bun.lock` were pushed. If the page says the browser cannot unpack the engine, update to a current browser (Chrome, Edge, Firefox 113+, or Safari 16.4+).

**I get a 404.**
Check that the repository is public, that the latest workflow run has a green **deploy** job, and that the URL includes the trailing slash: `https://<your-username>.github.io/<repo-name>/`. GitHub can take a minute or two to publish a new Pages site.

**The site looks unstyled or the buttons do nothing.**
The build needs to know the repository name so it can load files from the right subpath. The included workflow sets `BASE_PATH` automatically. If you changed the workflow or built locally, run `BASE_PATH=/<repo-name>/ bun run build` before deploying.

**I want to use a custom domain later.**
Add it under **Settings → Pages → Custom domain**. After DNS is verified, enable **Enforce HTTPS**. The repository name stays in the URLs the build produces, so no code changes are needed.
