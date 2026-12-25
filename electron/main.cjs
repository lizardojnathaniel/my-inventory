const { app, BrowserWindow, session, shell, dialog, ipcMain, Menu, net } = require("electron");
const { autoUpdater } = require("electron-updater");

const APP_URL = "https://lizardojnathaniel.github.io/my-inventory/";
const APP_ORIGIN = new URL(APP_URL).origin;

app.setName("Rig Site Warehouse Inventory");
app.setAppUserModelId("com.pioneer1.warehouse");

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowPrerelease = false;

let updateCheckTimer;

let mainWindow = null;
let updateState = "idle";
function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("updater:status", payload);
}
autoUpdater.on("checking-for-update", () => {
  updateState = "checking";
  sendUpdateStatus({ state: "checking" });
});
autoUpdater.on("update-available", (info) => {
  updateState = "available";
  sendUpdateStatus({ state: "available", version: info.version });
});
autoUpdater.on("update-not-available", (info) => {
  updateState = "current";
  sendUpdateStatus({ state: "current", version: info.version });
});
autoUpdater.on("download-progress", (progress) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("updater:progress", {
    percent: Math.round(progress.percent || 0)
  });
});
autoUpdater.on("update-downloaded", (info) => {
  updateState = "downloaded";
  sendUpdateStatus({ state: "downloaded", version: info.version });
});
autoUpdater.on("error", (error) => {
  updateState = "error";
  console.error("Desktop update error:", error);
  sendUpdateStatus({ state: "error", message: error && error.message ? error.message : String(error) });
});
ipcMain.handle("updater:get-state", () => ({ state: updateState }));
ipcMain.handle("updater:check", async () => {
  if (!app.isPackaged) return { state: "error", message: "Updates are available only in the installed desktop app." };
  try {
    updateState = "checking";
    await autoUpdater.checkForUpdates();
    return { state: updateState };
  } catch (error) {
    updateState = "error";
    return { state: "error", message: error.message || String(error) };
  }
});
ipcMain.handle("updater:download", async () => {
  try {
    await autoUpdater.downloadUpdate();
    // downloadUpdate resolves after the update-downloaded event. Return the
    // final state instead of "downloading" so the IPC response cannot
    // overwrite the completed status sent by the event listener.
    return { state: updateState };
  } catch (error) {
    updateState = "error";
    return { state: "error", message: error.message || String(error) };
  }
});
ipcMain.handle("updater:install", () => {
  if (updateState !== "downloaded") return { state: "error", message: "The update has not finished downloading." };
  autoUpdater.quitAndInstall();
  return { state: "installing" };
});
function checkForUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.checkForUpdates().catch((error) => {
    console.error("Desktop update check failed:", error);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 900,
    minHeight: 650,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#102b49",
    title: "Rig Site Warehouse Inventory",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: require("path").join(__dirname, "preload.cjs"),
      spellcheck: false
    }
  });

  mainWindow = win;
  win.once("ready-to-show", () => win.show());
  win.on("closed", () => { if (mainWindow === win) mainWindow = null; });
  // Reliable hard refresh for the hosted inventory inside Electron.
  // Ctrl+Shift+R clears Chromium's HTTP, service-worker and Cache Storage data,
  // then reloads the hosted application from GitHub Pages.
  win.webContents.on("before-input-event", async (event, input) => {
    if (input.type !== "keyDown" || !input.control || !input.shift || input.key.toLowerCase() !== "r") return;
    event.preventDefault();
    try {
      await session.defaultSession.clearCache();
      await session.defaultSession.clearStorageData({ storages: ["serviceworkers", "cachestorage"] });
    } catch (error) {
      console.error("Rig Site Warehouse Inventory hard refresh failed:", error);
    }
    win.webContents.reloadIgnoringCache();
  });

  // Report popups print themselves from the renderer after their content loads.
  // Keep a native menu and Ctrl+P fallback for users who want to print manually.
  win.webContents.on("did-create-window", (child) => {
    const childIsAlive = () =>
      !child.isDestroyed() && child.webContents && !child.webContents.isDestroyed();

    const printReport = () => {
      if (!childIsAlive()) return;
      try {
        child.show();
        child.focus();
        child.webContents.focus();
        child.webContents.executeJavaScript("window.print()").catch((error) => {
          console.error("Unable to invoke report print:", error);
        });
      } catch (error) {
        console.error("Unable to open report print dialog:", error);
      }
    };

    const reportMenu = Menu.buildFromTemplate([
      { label: "File", submenu: [
        { label: "Print", accelerator: "CmdOrCtrl+P", click: printReport },
        { type: "separator" },
        { label: "Close", accelerator: "Esc", click: () => { if (childIsAlive()) child.close(); } }
      ]},
      { label: "Edit", submenu: [{ role: "copy" }, { role: "selectAll" }] },
      { label: "View", submenu: [{ role: "reload" }, { role: "toggleDevTools" }] }
    ]);
    if (typeof child.setMenu === "function") child.setMenu(reportMenu);
    child.webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown" && input.control && !input.shift && input.key.toLowerCase() === "p") {
        event.preventDefault();
        printReport();
      }
    });
  });

  // Ctrl+P in the main inventory window supports label printing and other
  // in-page print layouts that call window.print().
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.control && !input.shift && input.key.toLowerCase() === "p") {
      event.preventDefault();
      win.webContents.executeJavaScript("window.print()").catch((error) => {
        console.error("Unable to invoke inventory print:", error);
      });
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    // The inventory opens a temporary about:blank window for printable reports.
    // Allow blank and same-origin windows so Electron can display its print dialog.
    if (url === "about:blank") return { action: "allow" };
    try {
      if (new URL(url).origin === APP_ORIGIN) return { action: "allow" };
    } catch (error) {}
    if (url.startsWith("https://")) shell.openExternal(url);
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

  // Prefer the hosted app when a network is available. If the PC starts offline,
  // open the packaged copy immediately so saved local data remains accessible.
  const loadLocalCopy = () => {
    if (win.isDestroyed()) return;
    win.__usingLocalCopy = true;
    win.loadFile(require("path").join(app.getAppPath(), "index.html")).catch((error) => {
      console.error("Unable to open the packaged offline inventory:", error);
    });
  };
  if (net.isOnline()) {
    win.loadURL(APP_URL);
  } else {
    loadLocalCopy();
  }
  // Start the first update check only after the renderer and preload bridge are ready.
  // This prevents the available-update event from arriving before the UI can receive it.
  win.webContents.once("did-finish-load", () => {
    setTimeout(() => checkForUpdates(), 1800);
  });
  // Never replace the inventory UI with an error page when the network drops.
  // The service worker serves the previously cached app shell and localStorage data.
  win.webContents.on("did-fail-load", (_event, code, description, validatedURL, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      console.warn("Inventory navigation failed:", code, description, validatedURL);
      // A first offline launch may not have a service-worker cache yet. Fall
      // back to the installer-packaged copy rather than showing a network error.
      if (!win.__usingLocalCopy) loadLocalCopy();
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  updateCheckTimer = setInterval(checkForUpdates, 6 * 60 * 60 * 1000);
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  if (updateCheckTimer) clearInterval(updateCheckTimer);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
