const { expect } = require("@playwright/test");
const assert = require("node:assert/strict"),
  path = require("node:path");
module.exports = async function verifyFullScreen(browser, url, screenshots) {
  const errors = [],
    results = { desktop: false, mobile: false };
  async function open(page) {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(url);
    await page.getByRole("button", { name: "Open artwork detail" }).click();
    await page
      .getByRole("button", { name: "Open Character study full screen" })
      .click();
    const full = page.getByRole("dialog", {
      name: "Full-screen image: Character study",
      exact: true,
    });
    await expect(full).toBeVisible();
    const image = full.locator(".artwork-zoom-image");
    await expect
      .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);
    await expect
      .poll(async () => (await image.boundingBox())?.width || 0)
      .toBeGreaterThan(100);
    return {
      full,
      image,
      canvas: full.locator(".artwork-zoom-canvas"),
      level: full.getByLabel("Zoom level"),
    };
  }
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 960 },
  });
  try {
    const page = await desktop.newPage(),
      { full, image, canvas, level } = await open(page);
    const box = await full.boundingBox();
    assert.ok(
      box.x <= 1 && box.y <= 1 && box.width >= 1278 && box.height >= 958,
    );
    await full.getByRole("button", { name: "Zoom in", exact: true }).click();
    await expect(level).toHaveText("1.5×");
    await full.getByRole("button", { name: "Zoom in", exact: true }).click();
    await expect(level).toHaveText("2.3×");
    const before = await image.boundingBox(),
      area = await canvas.boundingBox();
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      area.x + area.width / 2,
      area.y + area.height / 2 + 70,
      { steps: 6 },
    );
    await page.mouse.up();
    const after = await image.boundingBox();
    assert.ok(after.y - before.y > 30);
    await full.getByRole("button", { name: "Reset zoom to fit" }).click();
    await expect(level).toHaveText("1.0×");
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.wheel(0, -300);
    await expect
      .poll(async () => parseFloat(await level.textContent()))
      .toBeGreaterThan(1.5);
    await full.getByRole("button", { name: "Reset zoom to fit" }).click();
    await full.screenshot({
      path: path.join(screenshots, "fullscreen-image-desktop.png"),
    });
    await page.keyboard.press("Escape");
    await expect(full).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Open Character study full screen" }),
    ).toBeFocused();
    await expect(page.locator(".modal[role=dialog]")).toBeVisible();
    results.desktop = true;
  } finally {
    await desktop.close();
  }
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await mobile.newPage(),
      { full, image, canvas, level } = await open(page);
    const client = await mobile.newCDPSession(page),
      box = await canvas.boundingBox(),
      x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const points = (distance) => [
      { id: 1, x: x - distance, y, radiusX: 4, radiusY: 4 },
      { id: 2, x: x + distance, y, radiusX: 4, radiusY: 4 },
    ];
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: points(35),
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(80),
    });
    await expect
      .poll(async () => parseFloat(await level.textContent()))
      .toBeGreaterThan(2);
    const zoomIn = parseFloat(await level.textContent());
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(45),
    });
    await expect
      .poll(async () => parseFloat(await level.textContent()))
      .toBeLessThan(zoomIn);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    assert.equal(await page.evaluate(() => visualViewport.scale), 1);
    await full.getByRole("button", { name: "Reset zoom to fit" }).click();
    await expect(level).toHaveText("1.0×");
    const fit = await image.boundingBox();
    assert.ok(
      fit.x >= box.x - 1 &&
        fit.y >= box.y - 1 &&
        fit.x + fit.width <= box.x + box.width + 1 &&
        fit.y + fit.height <= box.y + box.height + 1,
    );
    await full.screenshot({
      path: path.join(screenshots, "fullscreen-image-mobile.png"),
    });
    await full.getByRole("button", { name: "Close full-screen image" }).click();
    await expect(full).toHaveCount(0);
    await expect(page.locator(".modal[role=dialog]")).toBeVisible();
    results.mobile = true;
    results.pinchZoomIn = zoomIn;
    results.pageZoomUnchanged = true;
  } finally {
    await mobile.close();
  }
  assert.deepEqual(errors, []);
  return { ...results, consoleErrors: errors };
};
