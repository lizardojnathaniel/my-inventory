const sharp = require("sharp");
const fs = require("fs");
const pngToIco = require("png-to-ico");
(async () => {
  await sharp("pioneer1-mark.svg").resize(192, 192).png().toFile("icon-192.png");
  await sharp("pioneer1-mark.svg").resize(512, 512).png().toFile("icon-512.png");
  const ico = await pngToIco("icon-512.png");
  fs.mkdirSync("electron", { recursive: true });
  fs.writeFileSync("electron/icon.ico", ico);
})().catch(err => { console.error(err); process.exit(1); });
