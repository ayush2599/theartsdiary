// Exercises the actual Three.js scene using local images; never writes Firebase.
process.env.NODE_ENV = "production";
process.env.BABEL_ENV = "production";
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const webpack = require("webpack"),
  { chromium, expect } = require("@playwright/test");
const root = path.resolve(__dirname, ".."),
  out = path.join(root, "node_modules/.cache/sketchbook-ui");
async function compile() {
  await new Promise((resolve, reject) => {
    const compiler = webpack({
      mode: "production",
      entry: path.join(root, "tests/fixtures/sketchbook-preview.tsx"),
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
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><style>body{margin:0}*{box-sizing:border-box}</style></head><body><div id="root"></div><script src="/preview.js"></script></body></html>',
  );
}
async function main() {
  await compile();
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, "http://localhost").pathname,
      base = name.startsWith("/assets/") ? path.join(root, "public") : out;
    const file = path.resolve(
      base,
      "." + (name === "/" ? "/index.html" : name),
    );
    if (!file.startsWith(base + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.setHeader(
        "Content-Type",
        file.endsWith(".js")
          ? "text/javascript"
          : file.endsWith(".png")
            ? "image/png"
            : file.endsWith(".jpg")
              ? "image/jpeg"
              : "text/html",
      );
      res.end(data);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  let browser, browserServer;
  const report = {
    passed: false,
    checks: [],
    screenshots: [],
    consoleErrors: [],
    remoteWrites: 0,
  };
  try {
    browserServer = await chromium.launchServer({
      channel: "chromium",
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    browser = await chromium.connect(browserServer.wsEndpoint());
    for (const mobile of [false, true]) {
      const context = await browser.newContext({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1440, height: 1080 },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto(url);
      const stage = page.locator(".sketchbook-stage"),
        canvas = page.locator(".sketchbook-canvas");
      await stage.scrollIntoViewIfNeeded();
      const capture = async (name) => {
        const file =
          "docs/screenshots/sketchbook-" +
          (mobile ? "mobile-" : "desktop-") +
          name +
          ".png";
        await stage.screenshot({ path: path.join(root, file) });
        report.screenshots.push(file);
      };
      await capture("cover");
      const matchingFilter = await page.evaluate(() => {
        const actual = document
            .querySelector("#sketchbook-reading-order")
            .closest("label"),
          parent = document.createElement("div");
        parent.className = "gallery-filters";
        parent.style.display = "none";
        const reference = document.createElement("label"),
          span = document.createElement("span"),
          select = document.createElement("select");
        span.className = "gallery-filter-label";
        span.textContent = "Category";
        reference.append(span, select);
        parent.appendChild(reference);
        actual.closest("[data-theme]").appendChild(parent);
        const fields = [
          "backgroundColor",
          "borderTopLeftRadius",
          "borderTopRightRadius",
          "borderBottomLeftRadius",
          "borderBottomRightRadius",
          "paddingTop",
          "paddingRight",
        ];
        const a = getComputedStyle(actual),
          b = getComputedStyle(reference),
          input = getComputedStyle(actual.querySelector("select")),
          baseline = getComputedStyle(select);
        const equal =
          fields.every((key) => a[key] === b[key]) &&
          input.fontFamily === baseline.fontFamily &&
          input.backgroundColor === baseline.backgroundColor;
        parent.remove();
        return equal;
      });
      assert.equal(
        matchingFilter,
        true,
        "Reading order uses shared gallery filter styling",
      );
      const filterShot =
        "docs/screenshots/sketchbook-filter-" +
        (mobile ? "mobile" : "desktop") +
        ".png";
      await page
        .locator(".sketchbook-heading")
        .screenshot({ path: path.join(root, filterShot) });
      report.screenshots.push(filterShot);

      await page
        .getByRole("button", { name: "Open the sketchbook", exact: true })
        .click();
      const settled = async (n) => {
        await expect(canvas).toHaveAttribute("data-page", String(n), {
          timeout: 20000,
        });
        await expect(stage).toHaveAttribute("data-phase", "idle");
      };
      const fits = async () => {
        const debug = await page.evaluate(() => window.__book.debug),
          b = debug.pageBounds,
          c = debug.canvas;
        assert(
          b.left >= 0 &&
            b.top >= 0 &&
            b.right <= c.width &&
            b.bottom <= c.height,
          JSON.stringify({ b, c }),
        );
        assert(debug.textures <= 7);
        assert(debug.images <= 5);
        assert.equal(debug.frameScheduled, false);
        return debug;
      };
      await settled(1);
      const firstPaper = await page.evaluate(
        () => window.__book.debug.paperStacks,
      );
      await expect(canvas).toHaveAttribute("data-orientation", "portrait");
      await fits();
      await capture("portrait");
      const soundToggle = page.getByRole("button", {
        name: "Mute page-turn sound",
      });
      await soundToggle.click();
      await expect(
        page.getByRole("button", { name: "Enable page-turn sound" }),
      ).toHaveAttribute("aria-pressed", "false");
      await page
        .getByRole("button", { name: "Enable page-turn sound" })
        .click();
      if (!mobile) {
        const samples = await page.evaluate(() => window.__renderPaperSound());
        const rms = Math.sqrt(
            samples.reduce((sum, v) => sum + v * v, 0) / samples.length,
          ),
          peak = Math.max(...samples.map(Math.abs));
        assert(rms > 0.001 && rms < 0.04);
        assert(peak < 0.3);
        const wav = Buffer.alloc(44 + samples.length * 2);
        wav.write("RIFF");
        wav.writeUInt32LE(wav.length - 8, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(24000, 24);
        wav.writeUInt32LE(48000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(samples.length * 2, 40);
        samples.forEach((v, n) =>
          wav.writeInt16LE(
            Math.round(Math.max(-1, Math.min(1, v)) * 32767),
            44 + n * 2,
          ),
        );
        fs.writeFileSync(
          path.join(root, "docs/review-assets/page-turn-preview.wav"),
          wav,
        );
        report.paperSound = {
          rms,
          peak,
          duration: samples.length / 24000,
          muteControl: true,
        };
      }

      await page.evaluate(() => {
        window.__phases = [];
        window.__turnSamples = [];
        new MutationObserver(() =>
          window.__phases.push(
            document.querySelector(".sketchbook-stage").dataset.phase,
          ),
        ).observe(document.querySelector(".sketchbook-stage"), {
          attributes: true,
          attributeFilter: ["data-phase"],
        });
      });
      await page.getByRole("button", { name: "Next sketchbook page" }).click();
      await settled(2);
      await expect(canvas).toHaveAttribute("data-orientation", "landscape");
      const phases = await page.evaluate(() => window.__phases);
      const samples = await page.evaluate(() => window.__turnSamples);
      assert(
        samples.some((p) => p > 0.02 && p < 0.98),
        "A real intermediate curved frame must render",
      );
      (report.animationFrames ||= []).push({
        mobile,
        frames: samples.length,
        intermediate: samples.filter((p) => p > 0 && p < 1).length,
      });
      assert(
        phases.indexOf("rotating") >= 0 &&
          phases.indexOf("turning") > phases.indexOf("rotating"),
        phases.join(","),
      );
      await fits();
      const laterPaper = await page.evaluate(
        () => window.__book.debug.paperStacks,
      );
      assert(
        laterPaper.left.depth > firstPaper.left.depth &&
          laterPaper.right.depth < firstPaper.right.depth,
      );
      await capture("landscape");
      if (mobile) {
        const box = await stage.boundingBox(),
          y = box.y + box.height * 0.5,
          x = box.x + box.width * 0.7;
        const cdp = await context.newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - 100, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await settled(3);
      } else {
        await stage.focus();
        await page.keyboard.press("ArrowRight");
        await settled(3);
      }
      await expect(
        page.getByRole("button", { name: "Next sketchbook page" }),
      ).toBeDisabled();
      await fits();
      await page
        .getByRole("button", { name: "Previous sketchbook page" })
        .click();
      await settled(2);
      await fits();
      if (mobile) {
        const box = await stage.boundingBox(),
          x = box.x + box.width * 0.5,
          y = box.y + box.height * 0.35;
        const cdp = await context.newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y + 100, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      } else
        await page
          .getByRole("button", { name: "Previous sketchbook page" })
          .click();
      await settled(1);
      await fits();
      await page.getByRole("button", { name: "Toggle theme" }).click();
      await capture("dark");
      // Current artwork is a real hit-test target and routes to the existing detail.
      const debug = await fits(),
        box = await stage.boundingBox(),
        b = debug.pageBounds;
      await page.mouse.click(
        box.x + (b.left + b.right) / 2,
        box.y + (b.top + b.bottom) / 2,
      );
      await expect(page.getByRole("note")).toHaveText("The beauty within");
      await page.getByRole("button", { name: "Close sketchbook" }).click();
      await settled("cover");
      await page
        .getByRole("button", { name: "Open the sketchbook", exact: true })
        .click();
      await settled(1);
      // Reverse reading must be a back-cover entry, not just a reversed list.
      await page.evaluate(() => {
        window.__coverSamples = [];
      });
      const order = page.getByRole("combobox", { name: "Sketchbook order" });
      await order.selectOption("newest");
      await expect(order).toBeDisabled();
      await expect(canvas).toHaveAttribute("data-cover-side", "back", {
        timeout: 20000,
      });
      await settled(1);
      await expect(page.locator(".sketchbook-caption button")).toContainText(
        "Another little moment",
      );
      let reverseState = await fits();
      assert.equal(reverseState.reversed, true);
      assert.equal(reverseState.coverFlips, 1);
      const coverSamples = await page.evaluate(() => window.__coverSamples);
      assert(
        coverSamples.some((p) => p > 0 && p < 1) && coverSamples.includes(1),
      );
      if (!mobile)
        assert(
          (reverseState.pageBounds.left + reverseState.pageBounds.right) / 2 >
            reverseState.canvas.width / 2,
        );
      await expect(page.locator(".sketchbook-print-number")).toHaveText("03");
      await capture("newest-portrait");
      const swipe = async (dx, dy) => {
        const rect = await stage.boundingBox(),
          x = rect.x + rect.width * 0.5,
          y = rect.y + rect.height * 0.5;
        const cdp = await context.newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + dx, y: y + dy, id: 1 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      };
      if (mobile) await swipe(100, 0);
      else {
        await stage.focus();
        await page.keyboard.press("ArrowLeft");
      }
      await settled(2);
      await expect(canvas).toHaveAttribute("data-orientation", "landscape");
      await fits();
      await capture("newest-landscape");
      console.log("Reverse landscape captured",mobile);
      if (mobile) await swipe(0, -100);
      else
        await page
          .getByRole("button", { name: "Next sketchbook page" })
          .click();
      await settled(3);
      console.log("Reverse oldest reached",mobile);
      await expect(page.locator(".sketchbook-caption button")).toContainText(
        "The beauty within",
      );
      await fits();
      if (mobile) await swipe(-100, 0);
      else {
        await stage.focus();
        await page.keyboard.press("ArrowRight");
      }
      await settled(2);
      if (mobile) await swipe(0, 100);
      else
        await page
          .getByRole("button", { name: "Previous sketchbook page" })
          .click();
      await settled(1);
      await page.getByRole("button", { name: "Close sketchbook" }).click();
      console.log("Closing reverse cover",mobile);
      await settled("back-cover");
      await capture("back-cover");
      await page
        .getByRole("button", { name: "Open the sketchbook", exact: true })
        .click();
      await settled(1);
      assert.equal((await fits()).coverFlips, 1);
      await order.selectOption("oldest");
      await expect(canvas).toHaveAttribute("data-cover-side", "front", {
        timeout: 20000,
      });
      await settled(1);
      await expect(page.locator(".sketchbook-caption button")).toContainText(
        "The beauty within",
      );
      assert.equal((await fits()).coverFlips, 2);
      report.checks.push(
        (mobile ? "Mobile" : "Desktop") +
          ": newest-first back-cover turnover, reversed page turns, right-hand artwork, upright two-sided print, reverse portrait swipes, landscape up/down, reopen and return to front",
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      const start = Date.now();
      await page.getByRole("button", { name: "Next sketchbook page" }).click();
      await settled(2);
      assert(Date.now() - start < 1500);
      await fits();
      const idleFrames = await page.evaluate(async () => {
        const a = window.__book.debug.renderedFrames;
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        return [a, window.__book.debug.renderedFrames];
      });
      assert.equal(idleFrames[0], idleFrames[1]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      assert.equal(overflow, false);
      await page.getByRole("button", { name: "Toggle mount" }).click();
      assert.equal(await page.locator("canvas").count(), 0);
      assert.equal(await page.locator(".sketchbook-print-layer").count(), 0);
      const released = await page.evaluate(() => window.__book.debug);
      assert.equal(released.textures, 0);
      assert.equal(released.images, 0);
      assert.deepEqual(errors, []);
      report.checks.push(
        (mobile ? "Mobile" : "Desktop") +
          ": cover, complete artwork fit, rotate-before-turn, both directions, limits, detail hit-test, dark theme, close/reopen, reduced motion, idle rendering and cleanup",
      );
      await context.close();
    }
    const context = await browser.newContext({
        viewport: { width: 1280, height: 960 },
      }),
      page = await context.newPage();
    await page.route("**/assets/wall_mockup_beautyWithin.jpg", (route) =>
      route.abort(),
    );
    await page.goto(url);
    await page
      .getByRole("button", { name: "Open the sketchbook", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("could not load");
    await page.unroute("**/assets/wall_mockup_beautyWithin.jpg");
    await page.getByRole("button", { name: "Retry page" }).click();
    await expect(page.locator(".sketchbook-canvas")).toHaveAttribute(
      "data-page",
      "1",
      { timeout: 20000 },
    );
    await page.evaluate(() =>
      window.__book.renderer
        .getContext()
        .getExtension("WEBGL_lose_context")
        .loseContext(),
    );
    await expect(
      page.getByText("The 3D sketchbook is unavailable on this device."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to grid" }).click();
    await expect(page.getByRole("note")).toHaveText("Grid selected");
    report.checks.push(
      "Image failure/retry and WebGL context loss provide working recovery",
    );
    await context.close();
    report.passed = true;
    fs.writeFileSync(
      path.join(root, "docs/sketchbook-browser-results.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report, null, 2));
  } catch(error){console.error("Sketchbook fixture failed:",error);throw error;} finally {
    if (browserServer) {
      await Promise.race([
        browserServer.kill().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
      if (browserServer.process()?.exitCode === null)
        browserServer.process().kill("SIGKILL");
    }
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
