// Hone desktop shell. The interface is the same static app that runs on the web,
// bundled in `dist/` and served to the window through a private `app://hone`
// origin so fetch, Web Workers, and browser storage work offline.
const { app, BrowserWindow, Menu, nativeTheme, protocol, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");

const APP_ID = "studio.hone.app";
const APP_SCHEME = "app";
const APP_HOST = "hone";
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const DIST_DIR = path.join(__dirname, "..", "dist");
const ICON_PATH = path.join(__dirname, "resources", "icon.png");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
  ".txt": "text/plain; charset=utf-8",
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true,
    },
  },
]);

let mainWindow = null;

function resolveDistFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = decoded === "/" || decoded === "" ? "index.html" : decoded.replace(/^\/+/, "");
  const target = path.resolve(DIST_DIR, relative);
  if (target !== DIST_DIR && !target.startsWith(DIST_DIR + path.sep)) return null;
  return target;
}

async function registerAppProtocol() {
  await protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== APP_HOST) return new Response("Not found", { status: 404 });

    const filePath = resolveDistFile(url.pathname);
    if (!filePath) return new Response("Not found", { status: 404 });

    try {
      const data = await fs.readFile(filePath);
      const type = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
      return new Response(data, {
        headers: {
          "content-type": type,
          "access-control-allow-origin": "*",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

function buildMenu() {
  if (process.platform !== "darwin") return null;
  return Menu.buildFromTemplate([
    {
      label: app.name,
      submenu: [
        { role: "about" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    { label: "View", submenu: [{ role: "togglefullscreen" }] },
    { label: "Window", submenu: [{ role: "minimize" }, { role: "zoom" }, { role: "front" }] },
  ]);
}

function openExternalIfWeb(url) {
  if (url.startsWith("https://") || url.startsWith("http://")) {
    void shell.openExternal(url);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 620,
    title: "Hone",
    icon: ICON_PATH,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0f1714" : "#ebe7df",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Links to websites open in the user's browser; the app window only ever
  // shows Hone's own interface.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalIfWeb(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== APP_ORIGIN && !url.startsWith(`${APP_ORIGIN}/`)) {
      event.preventDefault();
      openExternalIfWeb(url);
    }
  });

  void mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    if (process.platform === "win32") app.setAppUserModelId(APP_ID);
    const menu = buildMenu();
    Menu.setApplicationMenu(menu);
    await registerAppProtocol();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
