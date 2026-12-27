const path = require("node:path"),
  { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const result = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules/@playwright/test/cli.js"),
    "test",
    "tests/e2e/approved-content.spec.cjs",
    "--reporter=list",
  ],
  {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      VERIFY_APPROVED_CONTENT: "1",
      APPROVED_CONTENT_PLAN: path.resolve(
        process.argv[2] ||
          path.join(root, "migration-artifacts/approved-content-v1/plan.json"),
      ),
    },
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
