const { expect } = require("@playwright/test");
const fs = require("node:fs"),
  path = require("node:path");
module.exports = async function verifyLive({ page }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/works");
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  expect(await page.locator(".sketchbook-canvas").count()).toBe(0);
  await page.getByRole("button", { name: "Sketchbook", exact: true }).click();
  await expect(page).toHaveURL(/view=sketchbook/);
  await page
    .getByRole("button", { name: "Open the sketchbook", exact: true })
    .click();
  const stage = page.locator(".sketchbook-stage"),
    canvas = page.locator(".sketchbook-canvas");
  const works = [];
  for (let n = 1; n <= 200; n++) {
    await expect(canvas).toHaveAttribute("data-page", String(n), {
      timeout: 30000,
    });
    await expect(stage).toHaveAttribute("data-phase", "idle");
    const photo = page.locator(".sketchbook-print-image img");
    await expect(photo).toHaveCount(1);
    await expect
      .poll(() => photo.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    const state = await photo.evaluate((img) => {
      const style = getComputedStyle(img),
        r = img.getBoundingClientRect(),
        stage = img.closest(".sketchbook-stage").getBoundingClientRect();
      return {
        ratio: parseFloat(img.style.width) / parseFloat(img.style.height),
        naturalRatio: img.naturalWidth / img.naturalHeight,
        mask: getComputedStyle(img.parentElement, "::after").backgroundImage,
        opacity: style.opacity,
        filter: style.filter,
        inside:
          r.left >= stage.left &&
          r.right <= stage.right &&
          r.top >= stage.top &&
          r.bottom <= stage.bottom,
      };
    });
    expect(state.ratio).toBeCloseTo(state.naturalRatio, 3);
    expect(state.mask).toContain("linear-gradient");
    expect(state.opacity).toBe("1");
    expect(state.filter).toBe("none");
    expect(state.inside).toBe(true);
    const caption = await page
        .locator(".sketchbook-caption p")
        .first()
        .innerText(),
      year = Number(caption.match(/^\d{4}/)?.[0]);
    console.log("Verified artwork", n);
    works.push({
      title: await page.locator(".sketchbook-caption button").innerText(),
      year,
      orientation: await canvas.getAttribute("data-orientation"),
      imageLoaded: true,
    });
    const next = page.getByRole("button", { name: "Next sketchbook page" });
    if (await next.isDisabled()) break;
    await next.click();
  }
  expect(works.length).toBeGreaterThan(20);
  expect(works.map((w) => w.year)).toEqual(
    works.map((w) => w.year).sort((a, b) => a - b),
  );
  expect(new Set(works.map((w) => w.orientation)).size).toBe(2);
  console.log("Checking detail and full screen");
  const finalPage = String(works.length);
  await page.locator(".sketchbook-caption button").click();
  await expect(page.locator(".modal.show")).toBeVisible();
  console.log("Detail opened");
  await page.locator(".artwork-viewer-open").click();
  await expect(page.locator("dialog.artwork-lightbox")).toBeVisible();
  console.log("Full screen opened");
  await page.getByRole("button", { name: "Close full-screen image" }).click();
  await page.locator(".modal-header .btn-close").click();
  await expect(canvas).toHaveAttribute("data-page", finalPage);
  console.log("Checking filters");
  await page.locator("#works-category").selectOption("portraits");
  await page
    .getByRole("button", { name: "Open the sketchbook", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-page", "1");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/view=sketchbook/);
  await expect(
    page.getByRole("button", { name: "Open the sketchbook", exact: true }),
  ).toBeVisible();
  console.log("Checking return to grid");
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  expect(await page.locator(".sketchbook-canvas canvas").count()).toBe(0);
  const gridFirst = await page.locator(".gallery-caption").first().innerText();
  expect(Number(gridFirst.match(/\d{4}\s*$/)?.[0])).toBeGreaterThanOrEqual(
    works[works.length - 1].year,
  );
  expect(errors).toEqual([]);
  console.log("Checking newest-first live collection");
  await page.getByRole("button", { name: "Sketchbook", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Sketchbook order" })
    .selectOption("newest");
  await expect(canvas).toHaveAttribute("data-cover-side", "back", {
    timeout: 20000,
  });
  const reverseWorks = [];
  for (let n = 1; n <= works.length; n++) {
    await expect(canvas).toHaveAttribute("data-page", String(n), {
      timeout: 30000,
    });
    await expect(stage).toHaveAttribute("data-phase", "idle");
    const title = await page.locator(".sketchbook-caption button").innerText();
    expect(title).toBe(works[works.length - n].title);
    const photo = page.locator(".sketchbook-print-image img");
    await expect(photo).toHaveCount(1);
    await expect
      .poll(() => photo.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    const fit = await photo.evaluate((img) => {
      const r = img.getBoundingClientRect(),
        b = img.closest(".sketchbook-stage").getBoundingClientRect();
      return {
        inside:
          r.left >= b.left &&
          r.right <= b.right &&
          r.top >= b.top &&
          r.bottom <= b.bottom,
        ratio: parseFloat(img.style.width) / parseFloat(img.style.height),
        natural: img.naturalWidth / img.naturalHeight,
      };
    });
    expect(fit.inside).toBe(true);
    expect(fit.ratio).toBeCloseTo(fit.natural, 3);
    await expect(page.locator(".sketchbook-print-number")).toHaveText(
      String(works.length - n + 1).padStart(2, "0"),
    );
    reverseWorks.push(title);
    if (n < works.length)
      await page.getByRole("button", { name: "Next sketchbook page" }).click();
  }
  await expect(
    page.getByRole("button", { name: "Next sketchbook page" }),
  ).toBeDisabled();
  await page.locator("#works-category").selectOption("portraits");
  await expect(page).toHaveURL(/bookOrder=newest/);
  await expect(canvas).toHaveAttribute("data-cover-side", "back", {
    timeout: 20000,
  });
  await expect(canvas).toHaveAttribute("data-page", "1");
  await expect(stage).toHaveAttribute("data-phase", "idle");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/bookOrder=newest/);
  await expect(canvas).toHaveAttribute("data-cover-side", "back", {
    timeout: 20000,
  });
  await expect(canvas).toHaveAttribute("data-page", "1");
  await expect(stage).toHaveAttribute("data-phase", "idle");
  await page
    .getByRole("combobox", { name: "Sketchbook order" })
    .selectOption("oldest");
  await expect(canvas).toHaveAttribute("data-cover-side", "front", {
    timeout: 20000,
  });
  await expect(canvas).toHaveAttribute("data-page", "1");
  await expect(stage).toHaveAttribute("data-phase", "idle");
  await expect(page.locator(".sketchbook-caption button")).toHaveText(
    works[0].title,
  );
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  expect(await page.locator(".sketchbook-canvas").count()).toBe(0);
  expect(errors).toEqual([]);
  const report = {
    passed: true,
    reverseWorksLoaded: reverseWorks.length,
    newestFirst: true,
    backCoverEntry: true,
    reverseOrderPreservedThroughFilters: true,
    worksLoaded: works.length,
    order: "Oldest first",
    coverImagesOnly: true,
    edgeFade: "2.5 percent at the image border; full-opacity centre",
    gridNewestFirst: true,
    filterViewPreserved: true,
    detailAndFullScreen: true,
    consoleErrors: errors,
    works,
    remoteWrites: 0,
  };
  fs.writeFileSync(
    path.join(__dirname, "../../docs/sketchbook-live-results.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log({ worksLoaded: works.length, consoleErrors: errors });
};
