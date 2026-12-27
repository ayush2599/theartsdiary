// Render the actual image editor/detail components with local fixtures; no Firebase writes.
process.env.NODE_ENV = "production";
process.env.BABEL_ENV = "production";
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const webpack = require("webpack"),
  { chromium, expect } = require("@playwright/test");
const root = path.resolve(__dirname, ".."),
  out = path.join(root, "node_modules/.cache/artwork-ui");
async function main() {
  await new Promise((resolve, reject) => {
    const compiler = webpack({
      mode: "production",
      entry: path.join(root, "tests/fixtures/artwork-preview.tsx"),
      output: { path: out, filename: "preview.js", publicPath: "/" },
      devtool: false,
      optimization: { minimize: false },
      resolve: { extensions: [".tsx", ".ts", ".js"] },
      module: {
        rules: [
          {
            test: /\.[jt]sx?$/,
            exclude: /node_modules/,
            use: {
              loader: require.resolve("babel-loader"),
              options: {
                babelrc: false,
                configFile: false,
                presets: [
                  [
                    require.resolve("babel-preset-react-app"),
                    { runtime: "automatic" },
                  ],
                ],
              },
            },
          },
          {
            test: /\.css$/,
            use: [
              require.resolve("style-loader"),
              require.resolve("css-loader"),
            ],
          },
          { test: /\.(jpg|png|ttf|woff2?)$/, type: "asset/resource" },
        ],
      },
    });
    compiler.run((error, stats) =>
      compiler.close(() =>
        error
          ? reject(error)
          : stats.hasErrors()
            ? reject(new Error(stats.toString({ all: false, errors: true })))
            : resolve(),
      ),
    );
  });
  fs.writeFileSync(
    path.join(out, "index.html"),
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script src="/preview.js"></script></body></html>',
  );
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".ttf": "font/ttf",
  };
  const server = http.createServer((req, res) => {
    const filename = path.resolve(
      out,
      "." +
        new URL(req.url, "http://localhost").pathname.replace(
          /^\/$/,
          "/index.html",
        ),
    );
    if (!filename.startsWith(out + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(filename, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.setHeader(
        "Content-Type",
        types[path.extname(filename)] || "application/octet-stream",
      );
      res.end(data);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  let browser;
  const errors = [];
  const screenshots = path.join(root, "docs/screenshots");
  fs.mkdirSync(screenshots, { recursive: true });
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 960 },
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.getByLabel("Gallery cover image 2").check();
    await expect(page.getByLabel("Gallery cover image 1")).not.toBeChecked();
    await expect(page.getByLabel("Featured image 1")).toBeChecked();
    const cover = await page.getByTestId("cover-preview").getAttribute("src"),
      featured = await page.getByTestId("featured-preview").getAttribute("src");
    assert.notEqual(cover, featured);
    await expect(
      page.getByRole("table", { name: "Manage artworks" }),
    ).toBeVisible();
    await expect(
      page.getByText("Graphite + Pen & Ink", { exact: true }),
    ).toBeVisible();
    await page
      .locator(".admin-works-table-wrap")
      .screenshot({ path: path.join(screenshots, "admin-works-table.png") });
    await page.locator(".new-work").screenshot({
      path: path.join(screenshots, "multi-image-editor-light.png"),
    });
    await page.getByRole("button", { name: "Dark theme" }).click();
    await expect(
      page.getByRole("columnheader", { name: "Medium", exact: true }),
    ).toHaveCSS("color", "rgb(255, 255, 255)");
    await page.locator(".new-work").screenshot({
      path: path.join(screenshots, "multi-image-editor-dark.png"),
    });
    await page.getByRole("button", { name: "Open artwork detail" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".artwork-viewer-stage img")).toHaveCount(1);
    await expect(dialog.locator(".artwork-viewer-stage img")).toHaveAttribute(
      "src",
      cover,
    );
    await expect(dialog.getByText("Graphite + Pen & Ink")).toBeVisible();
    await expect(dialog.getByText("A5 · 148 × 210 mm")).toBeVisible();
    await expect(dialog.getByText("Location", { exact: true })).toHaveCount(0);
    const choices = dialog.locator(".artwork-viewer-thumbnails button");
    await expect(choices).toHaveCount(2);
    for (const choice of await choices.all()) {
      await choice.click();
      const image = dialog.locator(".artwork-viewer-stage img");
      await expect
        .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      const fit = await image.evaluate((element) => {
        const image = element.getBoundingClientRect(),
          frame = element
            .closest(".artwork-viewer-stage")
            .getBoundingClientRect();
        return {
          inside:
            image.top >= frame.top - 1 &&
            image.bottom <= frame.bottom + 1 &&
            image.left >= frame.left - 1 &&
            image.right <= frame.right + 1,
          ratio: image.width / image.height,
          natural: element.naturalWidth / element.naturalHeight,
        };
      });
      assert.equal(fit.inside, true);
      assert.ok(Math.abs(fit.ratio - fit.natural) < 0.02);
    }
    const desktopViewer = await dialog.locator(".artwork-viewer").boundingBox(),
      desktopInfo = await dialog.locator(".artwork-detail-info").boundingBox();
    assert.ok(desktopViewer.x + desktopViewer.width <= desktopInfo.x + 2);
    await dialog.locator(".modal-body").evaluate((element) => {
      element.scrollTop = 0;
    });
    await dialog.screenshot({
      path: path.join(screenshots, "multi-image-detail-dark.png"),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
    const mobileViewer = await dialog.locator(".artwork-viewer").boundingBox(),
      mobileInfo = await dialog.locator(".artwork-detail-info").boundingBox();
    assert.ok(mobileViewer.y + mobileViewer.height <= mobileInfo.y + 2);
    await dialog.getByRole("button", { name: "Next image" }).click();
    await dialog.getByRole("button", { name: "Next image" }).press("ArrowLeft");
    await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
    await dialog.locator(".modal-body").evaluate((element) => {
      element.scrollTop = 0;
    });
    await dialog.screenshot({
      path: path.join(screenshots, "multi-image-detail-mobile.png"),
    });
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    const tableScroll = page.locator(
      ".admin-works-table-wrap .table-responsive",
    );
    assert.equal(
      await tableScroll.evaluate(
        (element) => element.scrollWidth > element.clientWidth,
      ),
      true,
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
    await tableScroll.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    await page.locator(".admin-works-table-wrap").screenshot({
      path: path.join(screenshots, "admin-works-table-mobile-actions.png"),
    });
    await page.getByRole("button", { name: "Light theme" }).click();
    await page.locator(".new-work").screenshot({
      path: path.join(screenshots, "multi-image-editor-mobile.png"),
    });
    await page
      .getByLabel("Artwork images", { exact: true })
      .setInputFiles(path.join(root, "public/assets/thumb_works.jpg"));
    await expect(page.locator(".artwork-photo-card")).toHaveCount(3);
    await page.getByRole("button", { name: "Remove image 3" }).click();
    await expect(page.locator(".artwork-photo-card")).toHaveCount(2);
    await page.getByRole("button", { name: "Remove image 2" }).click();
    await expect(page.getByLabel("Gallery cover image 1")).toBeChecked();
    const fullScreen=await require("../tests/helpers/verify-fullscreen.cjs")(browser,"http://127.0.0.1:"+server.address().port,screenshots);
    assert.deepEqual(errors, []);
    const report = {
      passed: true,
      fullScreen,
      checks: [
        "independent single cover and featured choice",
        "detail photo viewer selects every image, cover first",
        "formatted populated fields and hidden empty fields",
        "light/dark editor styling",
        "desktop photos beside facts; complete mobile viewer before facts",
        "multiple file input and removal",
      ],
      consoleErrors: errors,
      adminTable: "metadata columns and horizontal containment verified",
      remoteWrites: 0,
    };
    fs.writeFileSync(
      path.join(root, "docs/multi-image-ui-results.json"),
      JSON.stringify(report, null, 2),
    );
    console.log(report);
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
