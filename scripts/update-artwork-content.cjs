#!/usr/bin/env node
// Default: read-only preparation. Only explicit --apply/--rollback changes Firebase.
const fs = require("node:fs"),
  path = require("node:path"),
  { parseArgs } = require("node:util");
const { initializeApp, deleteApp } = require("firebase/app");
const firestore = require("firebase/firestore");
const { getAuth, signOut } = require("firebase/auth");
const { ask, login } = require("./migrate-artworks.cjs"),
  migration = require("./lib/artwork-migration.cjs"),
  content = require("./lib/approved-content.cjs");
async function main() {
  const { values: args } = parseArgs({
    options: {
      help: { type: "boolean" },
      "dry-run": { type: "boolean" },
      apply: { type: "string" },
      rollback: { type: "string" },
      verify: { type: "string" },
      out: { type: "string" },
      email: { type: "string" },
    },
  });
  if (args.help) {
    console.log(
      "npm.cmd run update:artworks -- --dry-run\nnpm.cmd run update:artworks -- --apply PATH/plan.json\nnpm.cmd run update:artworks -- --verify PATH/plan.json\nnpm.cmd run update:artworks -- --rollback PATH/plan.json\nApply and rollback prompt for Firebase admin login locally. Original Storage objects are never deleted.",
    );
    return;
  }
  if (
    [args.apply, args.rollback, args.verify].filter(Boolean).length > 1 ||
    (args["dry-run"] && (args.apply || args.rollback))
  )
    throw new Error("Choose one operation.");
  const root = path.resolve(__dirname, ".."),
    env = {
      ...require("dotenv").parse(
        fs.readFileSync(path.join(root, ".env.local")),
      ),
      ...process.env,
    },
    config = {
      apiKey: env.REACT_APP_FIREBASE_API_KEY,
      projectId: env.REACT_APP_FIREBASE_PROJECT_ID,
      authDomain: env.REACT_APP_FIREBASE_AUTH_DOMAIN,
      appId: env.REACT_APP_FIREBASE_APP_ID,
    };
  if (config.projectId !== content.PROJECT)
    throw new Error("Unexpected Firebase project.");
  const app = initializeApp(config),
    db = firestore.getFirestore(app);
  let authenticated = false;
  const read = async () => {
    const snapshot = await firestore.getDocs(
      firestore.collection(db, "myWorks"),
    );
    return snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));
  };
  try {
    if (!args.apply && !args.rollback && !args.verify) {
      const records = await read(),
        audit = JSON.parse(
          fs.readFileSync(path.join(root, "docs/ARTWORK-CONTENT-REVIEW.json")),
        ),
        plan = content.buildPlan(records, audit, config.projectId),
        dir = path.resolve(
          args.out ||
            path.join(
              root,
              "migration-artifacts",
              "approved-content-" + Date.now(),
            ),
        );
      if (fs.existsSync(path.join(dir, "plan.json")))
        throw new Error("Output plan already exists. Choose a new folder.");
      migration.json(path.join(dir, "backup.json"), {
        projectId: plan.projectId,
        createdAt: plan.createdAt,
        records: records.map(content.encode),
      });
      migration.json(path.join(dir, "plan.json"), plan);
      migration.json(
        path.join(root, "migration-artifacts", "approved-content-latest.json"),
        { directory: dir },
      );
      let preview =
        "# Approved content update — prepared, not applied\n\n" +
        JSON.stringify(plan.summary, null, 2) +
        "\n\n";
      for (const item of plan.operations) {
        preview += "## " + item.before.title + "\n\n";
        if (item.retire)
          preview +=
            "Retire the redundant post after preserving its images in the canonical work.\n\n";
        else
          preview +=
            "New title: " +
            item.patch.title +
            "\n\n" +
            item.patch.description +
            "\n\n";
      }
      fs.writeFileSync(path.join(dir, "preview.md"), preview);
      console.log({ ...plan.summary, remoteWrites: 0 });
      console.log("Plan: " + path.join(dir, "plan.json"));
      return;
    }
    const planFile = path.resolve(args.apply || args.rollback || args.verify),
      dir = path.dirname(planFile),
      plan = JSON.parse(fs.readFileSync(planFile));
    content.validatePlan(plan, config.projectId);
    if (args.verify) {
      const report = content.verify(await read(), plan);
      migration.json(path.join(dir, "verification.json"), report);
      console.log(report);
      if (!report.ok) process.exitCode = 1;
      return;
    }
    console.log(
      (args.rollback
        ? "Restore original 33 posts"
        : "Apply approved update: 28 works, retire 5 redundant posts") +
        " in " +
        config.projectId +
        ". All Storage objects are retained.",
    );
    const email =
      args.email ||
      process.env.FIREBASE_MIGRATION_EMAIL ||
      (await ask("Firebase admin email: "));
    await login(app, email);
    authenticated = true;
    const result = await content.transact(db, plan, firestore, !!args.rollback);
    migration.json(
      path.join(
        dir,
        args.rollback ? "rollback-checkpoint.json" : "apply-checkpoint.json",
      ),
      result,
    );
    const records = await read(),
      verification = content.verify(records, plan, !!args.rollback);
    let catalogError;
    try {
      await firestore.setDoc(
        firestore.doc(db, "gallery", "catalog"),
        content.catalog(records),
      );
    } catch (error) {
      catalogError = error.code || error.message;
    }
    const report = {
      ...result,
      verification,
      catalogRebuilt: !catalogError,
      ...(catalogError ? { catalogError } : {}),
      finishedAt: new Date().toISOString(),
    };
    migration.json(
      path.join(
        dir,
        args.rollback ? "rollback-results.json" : "apply-results.json",
      ),
      report,
    );
    console.log(report);
    if (!verification.ok || catalogError) process.exitCode = 1;
  } finally {
    if (authenticated) await signOut(getAuth(app)).catch(() => {});
    await firestore.terminate(db);
    await deleteApp(app);
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error("Content update failed: " + (error.code || error.message));
    process.exitCode = 1;
  });
module.exports = { main };
