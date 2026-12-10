const sharp = require("sharp");
(async () => {
  await sharp("jnl-crate-logo.svg").resize(192, 192).png().toFile("icon-192.png");
  await sharp("jnl-crate-logo.svg").resize(512, 512).png().toFile("icon-512.png");
})().catch(err => { console.error(err); process.exit(1); });
