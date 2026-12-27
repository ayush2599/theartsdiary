const { test, expect } = require("@playwright/test");
test.setTimeout(120000);
const fs = require("fs");
function contrast(a, b) {
  const lum = (value) => {
    const rgb = value
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number)
      .map((c) => {
        c /= 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
async function ready(page) {
  const section = page.locator(".urban-sketchbook");
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator(".urban-feature")).toBeVisible({
    timeout: 30000,
  });
  await expect
    .poll(() =>
      section
        .locator(".urban-feature img")
        .evaluate((img) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);
  const images = section.locator(".urban-tile:visible img, .urban-feature img");
  for (let i = 0; i < (await images.count()); i++) {
    const image = images.nth(i);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0), {
        timeout: 20000,
      })
      .toBe(true);
  }
  return section;
}
test("static urban composition preserves its layout and has readable theme/hover colors", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const section = await ready(page);
  await expect(section.locator(".urban-strip")).toHaveCount(2);
  await expect(section.locator(".slick-track")).toHaveCount(0);
  await expect(section.getByRole("button", { name: /slides/i })).toHaveCount(0);
  await expect(
    section.locator(".urban-strip").first().locator(".urban-tile:visible"),
  ).toHaveCount(4);
  fs.mkdirSync("docs/screenshots", { recursive: true });
  const measurements = [];
  for (const theme of ["light", "dark"]) {
    if (theme === "dark")
      await page.getByRole("button", { name: "Toggle colour theme" }).click();
    const colors = await section.evaluate((el) => ({
      text: getComputedStyle(el.querySelector(".urban-description")).color,
      background: getComputedStyle(el).backgroundColor,
    }));
    expect(contrast(colors.text, colors.background)).toBeGreaterThanOrEqual(
      4.5,
    );
    const button = section.locator(".urban-action");
    await button.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await expect(button).toHaveCSS("background-color", colors.text);
    const normal = await button.evaluate((el) => ({
      text: getComputedStyle(el).color,
      background: getComputedStyle(el).backgroundColor,
    }));
    expect(contrast(normal.text, normal.background)).toBeGreaterThanOrEqual(
      4.5,
    );
    await button.hover();
    await expect(button).toHaveCSS("background-color", normal.text);
    await expect(button).toHaveCSS("color", normal.background);
    const hover = await button.evaluate((el) => ({
      text: getComputedStyle(el).color,
      background: getComputedStyle(el).backgroundColor,
    }));
    expect(contrast(hover.text, hover.background)).toBeGreaterThanOrEqual(4.5);
    measurements.push({
      theme,
      textContrast: contrast(colors.text, colors.background),
      buttonNormalContrast: contrast(normal.text, normal.background),
      buttonHoverContrast: contrast(hover.text, hover.background),
    });
    await page.mouse.move(0, 0);
    await section.screenshot({
      path: "docs/screenshots/urban-" + theme + ".png",
      animations: "disabled",
      style: ".navbar.fixed-top,.theme-switcher{visibility:hidden}",
    });
  }
  fs.writeFileSync(
    "docs/visual-contrast.json",
    JSON.stringify(measurements, null, 2),
  );
  expect(errors).toEqual([]);
});
test("refined filters preserve dynamic filtering and fit both desktop and mobile", async ({
  page,
}) => {
  await page.goto("/works");
  const category = page.getByRole("combobox", {
    name: "Medium",
    exact: true,
  });
  await expect(category.locator('option[value="graphite"]')).toBeAttached({
    timeout: 30000,
  });
  await category.selectOption("graphite");
  await page
    .getByRole("combobox", { name: "Year", exact: true })
    .selectOption("2024");
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  await page
    .locator(".gallery-filters")
    .screenshot({ path: "docs/screenshots/filters-light.png" });
  await page.getByRole("button", { name: "Toggle colour theme" }).click();
  await page
    .locator(".gallery-filters")
    .screenshot({ path: "docs/screenshots/filters-dark.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page
    .locator(".gallery-filters")
    .screenshot({ path: "docs/screenshots/filters-mobile.png" });
});
test("mobile urban section shows two images above and below one large image", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const section = await ready(page);
  const strips = section.locator(".urban-strip");
  await expect(strips.first().locator(".urban-tile:visible")).toHaveCount(2);
  await expect(strips.last().locator(".urban-tile:visible")).toHaveCount(2);
  const tiles = await strips.first().locator(".urban-tile:visible").all();
  const first = await tiles[0].boundingBox(),
    second = await tiles[1].boundingBox();
  expect(Math.abs(first.y - second.y)).toBeLessThan(1);
  await expect(section.locator(".urban-feature")).toHaveCount(1);
  await expect(section.getByRole("button", { name: /slides/i })).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await section.screenshot({
    path: "docs/screenshots/urban-mobile.png",
    animations: "disabled",
    style: ".navbar.fixed-top,.theme-switcher{visibility:hidden}",
  });
});

test("cached gallery thumbnails keep full opacity after a warm reload", async ({
  page,
}) => {
  await page.goto("/works");
  await expect(page.locator(".gallery-card").first()).toBeVisible({
    timeout: 30000,
  });
  await page
    .locator(".gallery-card img")
    .first()
    .evaluate((img) => img.decode());
  await page.reload();
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  const images = page.locator(".gallery-card img");
  for (let i = 0; i < Math.min(4, await images.count()); i++) {
    const image = images.nth(i);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);
    await expect(image).toHaveCSS("opacity", "1");
    await expect(image).toHaveClass(/is-loaded/);
  }
});
