const fs = require("node:fs"),
  path = require("node:path");
const { test, expect } = require("@playwright/test");
test("approved artwork update preserves the live gallery, merged details and Home images", async ({
  page,
}) => {
  test.skip(
    process.env.VERIFY_APPROVED_CONTENT !== "1",
    "One-time verification of an explicitly applied content plan.",
  );
  test.setTimeout(240000);
  const root = path.resolve(__dirname, "../.."),
    plan = JSON.parse(fs.readFileSync(process.env.APPROVED_CONTENT_PLAN)),
    content = require("../../scripts/lib/approved-content.cjs"),
    audit = require("../../docs/ARTWORK-CONTENT-REVIEW.json");
  const { initializeApp, deleteApp } = require("firebase/app"),
    api = require("firebase/firestore"),
    env = require("dotenv").parse(
      fs.readFileSync(path.join(root, ".env.local")),
    );
  const app = initializeApp(
      {
        apiKey: env.REACT_APP_FIREBASE_API_KEY,
        projectId: env.REACT_APP_FIREBASE_PROJECT_ID,
        appId: env.REACT_APP_FIREBASE_APP_ID,
      },
      "content-browser-verification",
    ),
    db = api.getFirestore(app);
  let records;
  try {
    const snapshot = await api.getDocs(api.collection(db, "myWorks"));
    records = snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));
    expect(content.verify(records, plan)).toMatchObject({
      ok: true,
      works: 28,
      failures: [],
    });
  } finally {
    await api.terminate(db);
    await deleteApp(app);
  }
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/works");
  await expect(page.locator(".gallery-card").first()).toBeVisible({
    timeout: 30000,
  });
  for (
    let pageNumber = 0;
    pageNumber < 10 && (await page.locator(".gallery-end").count()) === 0;
    pageNumber++
  ) {
    await page.locator(".gallery-more").scrollIntoViewIfNeeded();
    const count = await page.locator(".gallery-card").count(),
      more = page.getByRole("button", { name: "Load more", exact: true });
    if (await more.isEnabled({ timeout: 1000 }).catch(() => false))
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
  await expect(page.locator(".gallery-card")).toHaveCount(28);
  let coversChecked = 0;
  for (const image of await page.locator(".gallery-card img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0), {
        timeout: 20000,
      })
      .toBe(true);
    coversChecked++;
  }
  const years = (
    await page.locator(".gallery-caption>span").allTextContents()
  ).map((text) => Number(text.match(/(\d{4})\s*$/)?.[1]));
  expect(years).toEqual([...years].sort((a, b) => b - a));
  const row = await Promise.all(
    [0, 1, 2].map((index) =>
      page.locator(".gallery-card").nth(index).boundingBox(),
    ),
  );
  expect(Math.abs(row[0].y - row[1].y)).toBeLessThan(2);
  expect(Math.abs(row[0].y - row[2].y)).toBeLessThan(2);
  expect(row[0].x).toBeLessThan(row[1].x);
  expect(row[1].x).toBeLessThan(row[2].x);
  await expect(page.getByRole("combobox", { name: /sort/i })).toHaveCount(0);
  console.log({ galleryCoversLoaded: coversChecked, newestFirst: true });
  const byId = new Map(records.map((record) => [record.id, record]));
  let mergedImagesChecked = 0;
  for (const group of audit.mergeGroups) {
    const work = byId.get(group.keepId),
      card = page.getByRole("button", {
        name: "View " + work.title,
        exact: true,
      });
    await expect(card).toHaveCount(1);
    const cover = work.images.find((image) => image.id === work.coverImageId);
    await expect(card.locator("img")).toHaveAttribute(
      "src",
      cover.thumbLink || cover.imageLink,
    );
    await card.scrollIntoViewIfNeeded();
    await card.click();
    const dialog = page.getByRole("dialog");
    const choices = dialog.locator(".artwork-viewer-thumbnails button");
    await expect(choices).toHaveCount(2);
    const ordered = [
      cover,
      ...work.images.filter((image) => image.id !== cover.id),
    ];
    const displayed = [];
    for (let index = 0; index < ordered.length; index++) {
      await choices.nth(index).click();
      const image = dialog.locator(".artwork-viewer-stage img");
      await expect(image).toHaveAttribute("src", ordered[index].imageLink);
      await expect
        .poll(
          () => image.evaluate((el) => el.complete && el.naturalWidth > 0),
          { timeout: 20000 },
        )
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
      expect(fit.inside).toBe(true);
      expect(Math.abs(fit.ratio - fit.natural)).toBeLessThan(0.02);
      displayed.push(await image.getAttribute("src"));
      mergedImagesChecked++;
    }
    expect(displayed.sort()).toEqual(
      work.images.map((image) => image.imageLink).sort(),
    );
    const links = [
      ...new Set([work.instaPostLink, ...(work.instagramLinks || [])]),
    ].filter((link) => /^https:\/\/(www\.)?instagram\.com\//i.test(link || ""));
    await expect(dialog.locator(".artwork-detail-links a")).toHaveCount(
      links.length,
    );
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
  console.log({ mergedFullImagesLoaded: mergedImagesChecked });
  await page.goto("/works?category=anime-manga");
  await expect(
    page.getByRole("button", { name: "View Kid Goku", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".gallery-card")).toHaveCount(1);
  await page.goto("/");
  for (const name of ["Sonu Nigam", "Shreya Ghoshal"]) {
    const work = records.find((record) => record.title === name),
      featured = work.images.find((image) => image.id === work.featuredImageId);
    const image = page.getByAltText(name, { exact: true }).first();
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute(
      "src",
      featured.thumbLink || featured.imageLink,
    );
    await expect
      .poll(() => image.evaluate((el) => el.complete && el.naturalWidth > 0), {
        timeout: 20000,
      })
      .toBe(true);
  }
  expect(errors).toEqual([]);
  const result = {
    passed: true,
    activeWorks: records.length,
    storedImages: records.reduce(
      (sum, record) => sum + content.photos(record).length,
      0,
    ),
    galleryCoversLoaded: coversChecked,
    mergedFullImagesLoaded: mergedImagesChecked,
    retiredPosts: 5,
    homeFeaturedPhotosPreserved: ["Sonu Nigam", "Shreya Ghoshal"],
    categoryFilter: "Anime & Manga verified",
    sorting: "Newest year first; visual row order verified",
    viewer: "All merged images selectable in one viewer",
    consoleErrors: errors,
  };
  fs.writeFileSync(
    path.join(root, "docs/approved-content-browser-results.json"),
    JSON.stringify(result, null, 2),
  );
  console.log(result);
});
