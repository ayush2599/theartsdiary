const { test, expect } = require("@playwright/test");
test("Home displays immediately, uses compressed hero and links to urban sketches", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Weaving Dreams into Artistic Realities",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Urban Sketchbook" }),
  ).toBeAttached();
  const hero = page.locator(".header-image");
  await expect(hero).toHaveJSProperty("complete", true);
  expect(await hero.evaluate((el) => el.currentSrc)).toContain(
    "header-optimized.webp",
  );
  await expect(
    page.getByRole("link", { name: "Explore urban sketches" }),
  ).toHaveAttribute("href", "/works?category=urban-sketches");
  expect(errors).toEqual([]);
  await expect(page.locator(".header-title")).toHaveCSS("opacity", "1");
  await page.screenshot({
    path: "test-results/home-desktop.png",
    fullPage: true,
  });
});
test("gallery filters survive direct links, clear correctly and expose failures", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/works?category=urban-sketches&year=2026");
  await expect(
    page.getByRole("heading", { name: "Urban Sketchbook" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Category", exact: true }),
  ).toHaveValue("urban-sketches");
  await expect(
    page.getByRole("combobox", { name: "Year", exact: true }),
  ).toHaveValue("2026");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/works$/);
  await expect(
    page.getByRole("heading", { name: "Works & Sketches" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "test-results/works-desktop.png",
    fullPage: true,
  });
});
test("mobile layout fits the viewport and requests the smaller hero", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hero = page.locator(".header-image");
  await expect(hero).toHaveJSProperty("complete", true);
  expect(await hero.evaluate((el) => el.currentSrc)).toContain(
    "header-mobile.webp",
  );
  await page.goto("/works");
  await expect(
    page.getByRole("combobox", { name: "Category", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  await page.locator(".gallery-card img").first().scrollIntoViewIfNeeded();
  await expect
    .poll(
      () =>
        page
          .locator(".gallery-card img")
          .first()
          .evaluate((img) => img.complete && img.naturalWidth > 0),
      { timeout: 20000 },
    )
    .toBe(true);
  await page.screenshot({
    path: "test-results/works-mobile.png",
    fullPage: true,
  });
});
test("admin tools require login; public page does not download the migration bundle", async ({
  page,
}) => {
  const scripts = [];
  page.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(r.url());
  });
  await page.goto("/works");
  expect(scripts.filter((s) => /\d+\..*chunk/.test(s)).length).toBeLessThan(3);
  await page.goto("/admin/gallery-tools");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(
    page.getByRole("heading", { name: "Admin Login" }),
  ).toBeVisible();
});

test("all existing gallery images load while paging through the collection", async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto("/works");
  await expect(page.locator(".gallery-card").first()).toBeVisible({
    timeout: 30000,
  });
  const checked = new Set(),
    failures = [];
  let ended = false;
  for (let round = 0; round < 100; round++) {
    const cards = page.locator(".gallery-card");
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i),
        name = await card.getAttribute("aria-label");
      if (checked.has(i)) continue;
      checked.add(i);
      await card.scrollIntoViewIfNeeded();
      try {
        await expect
          .poll(
            async () => {
              const img = card.locator("img");
              return (await img.count()) > 0
                ? await img.evaluate((el) => el.complete && el.naturalWidth > 0)
                : false;
            },
            { timeout: 15000 },
          )
          .toBe(true);
      } catch {
        failures.push(name);
      }
    }
    if ((await cards.count()) > checked.size) continue;
    if (await page.locator(".gallery-end").isVisible()) {
      ended = true;
      break;
    }
    await page.locator(".gallery-more").scrollIntoViewIfNeeded();
    const more = page.getByRole("button", { name: "Load more", exact: true });
    if (await more.isEnabled().catch(() => false))
      await more.click({ timeout: 1000 }).catch(() => {});
    await expect
      .poll(
        async () =>
          (await page.locator(".gallery-card").count()) > count ||
          (await page.locator(".gallery-end").count()) > 0,
        { timeout: 20000 },
      )
      .toBe(true);
  }
  const result = { checked: checked.size, failures, ended };
  require("fs").writeFileSync(
    "test-results/image-audit.json",
    JSON.stringify(result, null, 2),
  );
  expect(ended).toBe(true);
  expect(failures).toEqual([]);
});

test("public pages load their images without uncaught application errors", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors = [],
    summary = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of ["/", "/orders", "/about", "/contact"]) {
    await page.goto(route);
    if (route === "/")
      await page.locator(".custom-card").first().waitFor({ timeout: 30000 });
    if (route === "/orders")
      await page.locator(".order-form-container").waitFor({ timeout: 30000 });
    const images = page.locator("img");
    let checked = 0;
    for (let i = 0; i < (await images.count()); i++) {
      const img = images.nth(i);
      if (
        !(await img.isVisible()) ||
        (await img.evaluate(
          (el) => !!el.closest('.slick-slide[aria-hidden="true"]'),
        ))
      )
        continue;
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0), {
          timeout: 15000,
        })
        .toBe(true);
      checked++;
    }
    summary.push({ route, checked });
  }
  require("fs").writeFileSync(
    "test-results/public-image-audit.json",
    JSON.stringify(summary, null, 2),
  );
  expect(errors).toEqual([]);
});

test("gallery follows the existing light and dark theme colours", async ({
  page,
}) => {
  await page.goto("/works");
  await expect(page.locator(".gallery-page")).toHaveCSS(
    "background-color",
    "rgb(219, 207, 207)",
  );
  await page.getByRole("button", { name: "Toggle colour theme" }).click();
  await expect(page.locator(".gallery-page")).toHaveCSS(
    "background-color",
    "rgb(67, 64, 64)",
  );
  await expect(page.locator(".gallery-page")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
});

test("live legacy category and year filters show matching existing work", async ({
  page,
}) => {
  await page.goto("/works");
  const category = page.getByRole("combobox", {
      name: "Medium",
      exact: true,
    }),
    year = page.getByRole("combobox", { name: "Year", exact: true });
  await expect(category.locator('option[value="graphite"]')).toBeAttached({
    timeout: 30000,
  });
  await category.selectOption("graphite");
  await year.selectOption("2024");
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  const captions = await page.locator(".gallery-caption").allTextContents();
  expect(captions.length).toBeGreaterThan(0);
  expect(
    captions.every(
      (text) => text.includes("2024") && text.includes("Graphite"),
    ),
  ).toBe(true);
  await expect(page.locator('[role="alert"]')).toHaveCount(0);
});

test("existing artwork opens formatted details with a loaded display image", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/works");
  await expect(page.locator(".gallery-card").first()).toBeVisible({
    timeout: 30000,
  });
  await page.locator(".gallery-card").first().click();
  let dialog = page.getByRole("dialog");
  await expect(dialog.getByText("About this artwork")).toBeVisible();
  await expect(dialog.getByText("Year", { exact: true })).toBeVisible();
  const image = dialog.locator(".artwork-detail-images img").first();
  await expect
    .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0), {
      timeout: 20000,
    })
    .toBe(true);
  for (const value of await dialog.locator("dd").allTextContents())
    expect(value.trim().length).toBeGreaterThan(0);
  await dialog.screenshot({
    path: "docs/screenshots/live-artwork-detail-light.png",
  });
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Toggle colour theme" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".gallery-card").first().click();
  dialog = page.getByRole("dialog");
  await expect(dialog.locator(".artwork-detail-info")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  await expect(
    dialog.getByRole("button", { name: "Close", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await dialog.screenshot({
    path: "docs/screenshots/live-artwork-detail-mobile-dark.png",
  });
  expect(errors).toEqual([]);
});
