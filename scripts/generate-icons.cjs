const sharp = require("sharp");
(async () => {
  await sharp("pioneer1-mark.svg").resize(192, 192).png().toFile("icon-192.png");
  await sharp("pioneer1-mark.svg").resize(512, 512).png().toFile("icon-512.png");
})().catch(err => { console.error(err); process.exit(1); });
