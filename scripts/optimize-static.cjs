const sharp = require("sharp"),
  fs = require("fs"),
  path = require("path");
(async () => {
  const dir = path.join(__dirname, "../public/assets");
  const original = fs.statSync(path.join(dir, "header.webp")).size;
  for (const [name, width] of [
    ["header-optimized.webp", 1600],
    ["header-mobile.webp", 800],
  ]) {
    const output = path.join(dir, name);
    await sharp(path.join(dir, "header.webp"))
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(output);
    const size = fs.statSync(output).size;
    console.log(
      name +
        ": " +
        size +
        " bytes (" +
        ((1 - size / original) * 100).toFixed(1) +
        "% smaller than " +
        original +
        " byte original)",
    );
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
