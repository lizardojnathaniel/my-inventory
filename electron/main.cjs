const { app, BrowserWindow, session, shell, dialog, Notification } = require("electron");
const { autoUpdater } = require("electron-updater");

const APP_URL = "https://lizardojnathaniel.github.io/my-inventory/";
const APP_ORIGIN = new URL(APP_URL).origin;

app.setName("Rig Site Warehouse Inventory");
app.setAppUserModelId("com.pioneer1.warehouse");

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowPrerelease = false;

let updateCheckTimer;

function notifyUpdateAvailable(version) {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: "Rig Site Warehouse Inventory update available",
      body: `Version ${version} is available. It will download automatically.`
    });
    notification.show();
  }
}

autoUpdater.on("update-available", (info) => notifyUpdateAvailable(info.version));
autoUpdater.on("update-downloaded", async (info) => {
  const result = await dialog.showMessageBox({
    type: "info",
    title: "Rig Site Warehouse Inventory updated",
    message: `Version ${info.version} has been downloaded.`,
    detail: "Restart Rig Site Warehouse Inventory now to install the update?",
    buttons: ["Restart now", "Later"],
    defaultId: 0,
    cancelId: 1
  });
  if (result.response === 0) autoUpdater.quitAndInstall();
});
autoUpdater.on("error", (error) => {
  console.error("Rig Site Warehouse Inventory update check failed:", error);
});

function checkForUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.checkForUpdates().catch((error) => {
    console.error("Rig Site Warehouse Inventory update check failed:", error);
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
      spellcheck: false
    }
  });

  win.once("ready-to-show", () => win.show());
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

  // Report popups begin as about:blank. Do not print on the first did-finish-load:
  // the page writes the report into that window only after window.open() returns.
  // Wait until the actual report DOM exists, then invoke Electron's native print API.
  win.webContents.on("did-create-window", (child) => {
    let printStarted = false;
    let attempts = 0;
    const poll = setInterval(async () => {
      if (printStarted || child.isDestroyed() || child.webContents.isDestroyed()) {
        clearInterval(poll);
        return;
      }
      attempts += 1;
      try {
        const ready = await child.webContents.executeJavaScript(
          "document.readyState === 'complete' && !!document.querySelector('main.print-content') && document.querySelector('main.print-content').innerText.trim().length > 0"
        );
        if (ready) {
          printStarted = true;
          clearInterval(poll);
          // First try the standard dialog with background graphics. Some Windows
          // printer drivers reject Chromium's background-print setting, so retry
          // once with Electron's minimal/default printer settings.
          const finishPrint = (success, failureReason) => {
            if (success) {
              if (!child.isDestroyed()) child.close();
              return;
            }
            child.webContents.print({ silent: false }, (retrySuccess, retryReason) => {
              if (!retrySuccess && !win.isDestroyed()) {
                dialog.showMessageBox(win, {
                  type: "warning",
                  title: "Unable to print report",
                  message: "Windows rejected the print settings in the Pioneer 1 Warehouse app.",
                  detail: "First attempt: " + (failureReason || "Unknown printer error") +
                    "\\nRetry with default settings: " + (retryReason || "Unknown printer error"),
                  buttons: ["OK"]
                }).catch(() => {});
              }
              if (!child.isDestroyed()) child.close();
            });
          };
          child.webContents.print({ silent: false, printBackground: true }, finishPrint);
        } else if (attempts >= 100) {
          clearInterval(poll);
          console.error("Print report window did not receive report content before timeout.");
          if (!win.isDestroyed()) {
            dialog.showMessageBox(win, {
              type: "warning",
              title: "Report not ready",
              message: "The report window did not finish preparing.",
              detail: "Please try printing again.",
              buttons: ["OK"]
            }).catch(() => {});
          }
          if (!child.isDestroyed()) child.close();
        }
      } catch (error) {
        clearInterval(poll);
        console.error("Unable to inspect print report window:", error);
      }
    }, 100);
    child.on("closed", () => clearInterval(poll));
    child.webContents.on("render-process-gone", (_event, details) => {
      clearInterval(poll);
      console.error("Print window renderer stopped:", details);
    });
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

  win.loadURL(APP_URL);
  win.webContents.on("did-fail-load", (_event, code, description, validatedURL, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      win.webContents.executeJavaScript(`
        document.body.innerHTML = '<main style="font:16px system-ui;max-width:620px;margin:12vh auto;padding:32px;color:#17263b;background:#fff;border-radius:16px"><h1>Rig Site Warehouse Inventory</h1><p>Connect to the internet for the first launch. Once the app has loaded and synchronized on this device, its cached version can open offline.</p><p style="color:#64748b">Please check your connection and try again.</p><button onclick="location.reload()" style="padding:12px 18px">Try again</button></main>';
      `).catch(() => {});
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  checkForUpdates();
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
