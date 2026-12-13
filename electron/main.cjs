const { app, BrowserWindow, session, shell } = require("electron");

const APP_URL = "https://lizardojnathaniel.github.io/my-inventory/";
const APP_ORIGIN = new URL(APP_URL).origin;

app.setName("Pioneer 1 Warehouse");
app.setAppUserModelId("com.pioneer1.warehouse");

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 900,
    minHeight: 650,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#102b49",
    title: "Pioneer 1 Warehouse",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: false
    }
  });

  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") && !url.startsWith(APP_ORIGIN)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestingOrigin = details.requestingUrl ? new URL(details.requestingUrl).origin : "";
    const allowed = requestingOrigin === APP_ORIGIN &&
      (permission === "media" || permission === "notifications");
    callback(allowed);
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    return requestingOrigin === APP_ORIGIN &&
      (permission === "media" || permission === "notifications");
  });

  win.loadURL(APP_URL);
  win.webContents.on("did-fail-load", (_event, code, description, validatedURL, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      win.webContents.executeJavaScript(`
        document.body.innerHTML = '<main style="font:16px system-ui;max-width:620px;margin:12vh auto;padding:32px;color:#17263b;background:#fff;border-radius:16px"><h1>Pioneer 1 Warehouse</h1><p>Connect to the internet for the first launch. Once the app has loaded and synchronized on this device, its cached version can open offline.</p><p style="color:#64748b">Please check your connection and try again.</p><button onclick="location.reload()" style="padding:12px 18px">Try again</button></main>';
      `).catch(() => {});
    }
  });
}

app.whenReady().then(() => {
  session.defaultSession.setCacheEnabled(true);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
