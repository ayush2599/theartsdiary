const { test } = require("@playwright/test");
const verifyLive = require("../helpers/verify-live-sketchbook.cjs");
test.use({
  channel: "chromium",
  trace: "off",
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("live sketchbook loads the complete oldest-first collection and preserves grid/detail behavior", async ({
  page,
}) => {
  test.setTimeout(180000);
  await verifyLive({ page });
});
