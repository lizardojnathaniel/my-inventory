const { app, BrowserWindow, shell, dialog, Notification, protocol, net } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { autoUpdater } = require("electron-updater");
const APP_SCHEME="pioneer",APP_HOST="warehouse",APP_ORIGIN=APP_SCHEME+"://"+APP_HOST,APP_URL=APP_ORIGIN+"/index.html";
protocol.registerSchemesAsPrivileged([{scheme:APP_SCHEME,privileges:{standard:true,secure:true,supportFetchAPI:true,allowServiceWorkers:true,corsEnabled:true}}]);
app.setName("Pioneer 1 Warehouse");app.setAppUserModelId("com.pioneer1.warehouse");
autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;autoUpdater.allowPrerelease=false;let updateCheckTimer;
function notifyUpdateAvailable(version){if(Notification.isSupported())new Notification({title:"Pioneer 1 Warehouse update available",body:`Version ${version} is available. It will download automatically.`}).show()}
autoUpdater.on("update-available",info=>notifyUpdateAvailable(info.version));
autoUpdater.on("update-downloaded",async info=>{const r=await dialog.showMessageBox({type:"info",title:"Pioneer 1 Warehouse update ready",message:`Version ${info.version} has been downloaded.`,detail:"Restart Pioneer 1 Warehouse now to install the update?",buttons:["Restart now","Later"],defaultId:0,cancelId:1});if(r.response===0)autoUpdater.quitAndInstall()});
autoUpdater.on("error",e=>console.error("Updater:",e));
function checkForUpdates(){if(app.isPackaged)autoUpdater.checkForUpdates().catch(e=>console.error("Update check:",e))}
function registerAppProtocol(){const root=app.isPackaged?app.getAppPath():path.join(__dirname,"..");protocol.handle(APP_SCHEME,request=>{const u=new URL(request.url);if(u.hostname!==APP_HOST||request.method!=="GET")return new Response("Not found",{status:404});let pathname=decodeURIComponent(u.pathname);if(pathname==="/")pathname="/index.html";const target=path.resolve(root,"."+pathname),relative=path.relative(root,target);if(!relative||relative.startsWith("..")||path.isAbsolute(relative))return new Response("Forbidden",{status:403});return net.fetch(pathToFileURL(target).toString())})}
function createWindow(){const win=new BrowserWindow({width:1440,height:940,minWidth:900,minHeight:650,show:false,autoHideMenuBar:true,backgroundColor:"#102b49",title:"Pioneer 1 Warehouse",webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,spellcheck:false}});
 win.once("ready-to-show",()=>win.show());
 win.webContents.setWindowOpenHandler(({url})=>{if(url==="about:blank")return{action:"allow",overrideBrowserWindowOptions:{width:1100,height:850,autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,spellcheck:false}}};try{const u=new URL(url);if(u.protocol==="https:"&&u.hostname!=="github.com"&&u.hostname!=="lizardojnathaniel.github.io")shell.openExternal(url)}catch(_){}return{action:"deny"}});
 win.webContents.on("will-navigate",(e,url)=>{if(!url.startsWith(APP_ORIGIN+"/"))e.preventDefault()});
 const ses=win.webContents.session;
 ses.setPermissionRequestHandler((wc,p,cb,d)=>{let o="";try{o=new URL(d.requestingUrl||wc.getURL()).origin}catch(_){}cb(o===APP_ORIGIN&&["media","notifications"].includes(p))});
 ses.setPermissionCheckHandler((wc,p,o)=>o===APP_ORIGIN&&["media","notifications"].includes(p));
 win.loadURL(APP_URL);
}
app.whenReady().then(()=>{registerAppProtocol();createWindow();checkForUpdates();updateCheckTimer=setInterval(checkForUpdates,6*60*60*1000);app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})});
app.on("before-quit",()=>{if(updateCheckTimer)clearInterval(updateCheckTimer)});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});
