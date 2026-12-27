#!/usr/bin/env node
// No remote writes occur unless --apply or --rollback is explicitly supplied.
const fs = require("node:fs"),
  path = require("node:path"),
  readline = require("node:readline"),
  { Writable } = require("node:stream"),
  { parseArgs } = require("node:util");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  getFirestore,
  getDocs,
  collection,
  doc,
  getDoc,
  runTransaction,
  setDoc,
  deleteField,
  terminate,
} = require("firebase/firestore");
const {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} = require("firebase/auth");
const {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} = require("firebase/storage");
const migration = require("./lib/artwork-migration.cjs");
function ask(prompt, hidden = false) {
  if (hidden && !process.stdin.isTTY)
    throw new Error(
      "Run this command in a terminal for the hidden password prompt.",
    );
  return new Promise((resolve, reject) => {
    let muted = false;
    const output = new Writable({
      write(chunk, encoding, next) {
        if (!muted) process.stdout.write(chunk, encoding);
        next();
      },
    });
    const rl = readline.createInterface({
      input: process.stdin,
      output,
      terminal: !!process.stdin.isTTY,
    });
    rl.on("SIGINT", () => {
      rl.close();
      reject(new Error("Cancelled."));
    });
    rl.question(prompt, (answer) => {
      muted = false;
      if (hidden) process.stdout.write("\n");
      rl.close();
      resolve(answer);
    });
    muted = hidden;
  });
}
async function login(app, email) {
  const auth = getAuth(app);
  let password =
    process.env.FIREBASE_MIGRATION_PASSWORD ||
    (await ask("Firebase admin password (hidden): ", true));
  try {
    await signInWithEmailAndPassword(
      auth,
      email ||
        process.env.FIREBASE_MIGRATION_EMAIL ||
        (await ask("Firebase admin email: ")),
      password,
    );
    return auth;
  } finally {
    password = "";
  }
}
function summary(plan) {
  const groups = {};
  for (const item of plan.items) {
    const key = item.before.category || "(empty)";
    if (!groups[key])
      groups[key] = {
        count: 0,
        medium: item.patch.medium,
        style: item.patch.style,
        format: item.patch.format,
        category: item.patch.category,
      };
    groups[key].count++;
  }
  return {
    project: plan.projectId,
    works: plan.items.length,
    imagesToGenerate: plan.items.filter((item) => item.needsImages).length,
    blocked: plan.items.filter((item) => item.blocked).length,
    collectionReview: plan.items.filter(
      (item) => item.patch.categoryKey === "uncategorized",
    ).length,
    mapping: groups,
  };
}
async function main() {
  const { values: args } = parseArgs({
    options: {
      help: { type: "boolean" },
      "dry-run": { type: "boolean" },
      "prepare-images": { type: "boolean" },
      "metadata-only": { type: "boolean" },
      apply: { type: "string" },
      rollback: { type: "string" },
      out: { type: "string" },
      email: { type: "string" },
    },
  });
  if (args.help) {
    console.log(
      "Usage: npm run migrate:artworks -- [--dry-run] [--prepare-images] [--metadata-only] [--out DIRECTORY]\n       npm run migrate:artworks -- --apply PATH/plan.json [--email ADMIN_EMAIL]\n       npm run migrate:artworks -- --rollback PATH/plan.json [--email ADMIN_EMAIL]\nPassword is requested locally without echo. No credentials are saved. Apply is resumable; original objects are retained.",
    );
    return;
  }
  if (args.apply && args.rollback)
    throw new Error("Choose apply or rollback, not both.");
  if (args["dry-run"] && (args.apply || args.rollback))
    throw new Error("Dry-run cannot be combined with apply/rollback.");
  const projectRoot = path.resolve(__dirname, ".."),
    env = {
      ...require("dotenv").parse(
        fs.readFileSync(path.join(projectRoot, ".env.local")),
      ),
      ...process.env,
    };
  const config = {
    apiKey: env.REACT_APP_FIREBASE_API_KEY,
    authDomain: env.REACT_APP_FIREBASE_AUTH_DOMAIN,
    projectId: env.REACT_APP_FIREBASE_PROJECT_ID,
    storageBucket: env.REACT_APP_FIREBASE_STORAGE_BUCKET,
    appId: env.REACT_APP_FIREBASE_APP_ID,
  };
  if (!config.projectId || !config.apiKey || !config.storageBucket)
    throw new Error("Firebase web configuration is missing from .env.local.");
  const app = initializeApp(config),
    db = getFirestore(app);
  let auth;
  try {
    if (!args.apply && !args.rollback) {
      const snapshot = await getDocs(collection(db, "myWorks"));
      const dir = path.resolve(
        args.out ||
          path.join(
            projectRoot,
            "migration-artifacts",
            "artwork-" + new Date().toISOString().replace(/[:.]/g, "-"),
          ),
      );
      if (fs.existsSync(path.join(dir, "plan.json")))
        throw new Error(
          "A plan already exists in this output folder; choose a new directory.",
        );
      const plan = {
        version: 1,
        projectId: config.projectId,
        bucket: config.storageBucket,
        createdAt: new Date().toISOString(),
        items: snapshot.docs.map((document) =>
          migration.planArtwork(
            document.id,
            document.data(),
            !args["metadata-only"],
          ),
        ),
      };
      migration.json(path.join(dir, "backup.json"), {
        projectId: plan.projectId,
        createdAt: plan.createdAt,
        records: plan.items.map((item) => ({ id: item.id, data: item.before })),
      });
      migration.json(path.join(dir, "plan.json"), plan);
      const report = summary(plan);
      migration.json(path.join(dir, "summary.json"), report);
      console.log(JSON.stringify(report, null, 2));
      console.log("Plan: " + path.join(dir, "plan.json"));
      if (args["prepare-images"]) {
        const prepared = await migration.prepareImages(plan, dir);
        migration.json(path.join(dir, "image-preparation.json"), prepared);
        console.log(prepared);
        if (prepared.failures) process.exitCode = 1;
      }
      console.log(
        "Dry-run complete. No Firebase records or Storage objects were changed.",
      );
      return;
    }
    const planFile = path.resolve(args.apply || args.rollback),
      dir = path.dirname(planFile),
      plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
    migration.validatePlan(plan, config.projectId);
    if (plan.bucket !== config.storageBucket)
      throw new Error("Plan bucket does not match the configured project.");
    console.log(
      (args.rollback ? "Rollback" : "Apply") +
        " for project " +
        config.projectId +
        ", " +
        plan.items.length +
        " artworks.",
    );
    const email =
      args.email ||
      process.env.FIREBASE_MIGRATION_EMAIL ||
      (await ask("Firebase admin email: "));
    auth = await login(app, email);
    const storage = getStorage(app),
      checkpointFile = path.join(dir, "checkpoint.json"),
      checkpoint = fs.existsSync(checkpointFile)
        ? JSON.parse(fs.readFileSync(checkpointFile, "utf8"))
        : { projectId: plan.projectId, items: {} };
    if (checkpoint.projectId !== plan.projectId)
      throw new Error("Checkpoint project mismatch.");
    let failures = 0,
      completed = 0;
    for (const item of plan.items) {
      let state = checkpoint.items[item.id] || {};
      checkpoint.items[item.id] = state;
      try {
        if (item.blocked)
          throw new Error(
            "Correct the invalid year by generating a fresh plan after fixing the source record.",
          );
        const target = doc(db, "myWorks", item.id);
        if (args.rollback) {
          if (!state.patch) {
            console.log("No applied checkpoint for " + item.id + "; skipped.");
            continue;
          }
          await runTransaction(db, async (transaction) => {
            const current = await transaction.get(target);
            if (
              !current.exists() ||
              !migration.patchMatches(current.data(), state.patch)
            )
              throw new Error(
                "Conflict: migrated fields changed; rollback skipped.",
              );
            transaction.update(
              target,
              migration.rollbackPatch(item, state.patch, deleteField),
            );
          });
          state.status = "rolled-back";
          migration.json(checkpointFile, checkpoint);
          completed++;
          console.log("Restored " + item.title);
          continue;
        }
        if (state.status === "rolled-back")
          throw new Error(
            "This plan was rolled back. Generate a fresh plan before applying again.",
          );
        const current = await getDoc(target);
        if (!current.exists())
          throw new Error("Artwork was removed after planning.");
        if (
          state.patch &&
          migration.patchMatches(current.data(), state.patch)
        ) {
          state.status = "done";
          migration.json(checkpointFile, checkpoint);
          completed++;
          console.log("Already migrated: " + item.title);
          continue;
        }
        if (migration.fingerprint(current.data()) !== item.beforeHash)
          throw new Error("Conflict: artwork changed after planning; skipped.");
        let patch = { ...item.patch };
        if (item.needsImages) {
          if (
            !item.prepared ||
            !["small", "thumb", "display"].every(
              (name) =>
                item.prepared[name] &&
                fs.existsSync(
                  migration.resolvePrepared(dir, item.prepared[name].file),
                ),
            )
          ) {
            const preparation = await migration.prepareImages(
              { ...plan, items: [item] },
              dir,
              console.log,
              plan,
            );
            if (preparation.failures)
              throw new Error(
                item.preparationError || "Image preparation failed.",
              );
            migration.json(planFile, plan);
          }
          state.uploads = state.uploads || {};
          for (const name of ["small", "thumb", "display"]) {
            if (state.uploads[name]) continue;
            const prepared = item.prepared[name],
              file = migration.resolvePrepared(dir, prepared.file),
              buffer = fs.readFileSync(file);
            if (migration.fingerprint(Array.from(buffer)) !== prepared.sha256)
              throw new Error("Prepared image was modified: " + name);
            const object = ref(
              storage,
              item.uploadPrefix + "/" + name + ".webp",
            );
            await uploadBytes(object, buffer, {
              contentType: "image/webp",
              cacheControl: "public,max-age=31536000,immutable",
            });
            state.uploads[name] = {
              path: object.fullPath,
              url: await getDownloadURL(object),
            };
            migration.json(checkpointFile, checkpoint);
          }
          patch = {
            ...patch,
            smallLink: state.uploads.small.url,
            thumbLink: state.uploads.thumb.url,
            imageLink: state.uploads.display.url,
            originalLink: item.sourceImage,
            legacyImageLink:
              item.before.legacyImageLink || item.before.imageLink,
            imageWidth: item.prepared.display.width,
            imageHeight: item.prepared.display.height,
            storagePaths: Array.from(
              new Set([
                ...(item.before.storagePaths || []),
                ...Object.values(state.uploads).map((upload) => upload.path),
              ]),
            ),
            imageVariantVersion: 1,
          };
        }
        state.patch = patch;
        state.status = "prepared";
        migration.json(checkpointFile, checkpoint);
        await runTransaction(db, async (transaction) => {
          const latest = await transaction.get(target);
          if (
            !latest.exists() ||
            migration.fingerprint(latest.data()) !== item.beforeHash
          )
            throw new Error(
              "Conflict: artwork changed while processing; skipped.",
            );
          transaction.update(target, patch);
        });
        state.status = "done";
        delete state.error;
        migration.json(checkpointFile, checkpoint);
        completed++;
        console.log("Migrated " + item.title);
      } catch (error) {
        failures++;
        state.error = error.message;
        migration.json(checkpointFile, checkpoint);
        console.error(
          "FAILED " + item.id + ": " + (error.code || error.message),
        );
      }
    }
    const snapshot = await getDocs(collection(db, "myWorks")),
      categories = new Set(),
      mediums = new Set(),
      years = new Set();
    let ready = true;
    snapshot.docs.forEach((document) => {
      const data = document.data(),
        fields =
          require("./lib/taxonomy.cjs").inferArtworkTaxonomy(data).fields;
      categories.add(fields.categoryKey);
      fields.mediums.forEach((id) => mediums.add(id));
      const year = Number(data.year);
      if (Number.isInteger(year) && year >= 1000) years.add(year);
      if (
        data.taxonomyVersion !== migration.taxonomy.version ||
        typeof data.year !== "number" ||
        data.categoryKey !== fields.categoryKey
      )
        ready = false;
    });
    await setDoc(doc(db, "gallery", "catalog"), {
      categories: Array.from(categories),
      mediums: Array.from(mediums),
      years: Array.from(years),
      ready,
      taxonomyVersion: migration.taxonomy.version,
      updatedAt: new Date().toISOString(),
    });
    migration.json(
      path.join(
        dir,
        args.rollback ? "rollback-results.json" : "apply-results.json",
      ),
      { completed, failures, ready, finishedAt: new Date().toISOString() },
    );
    console.log({ completed, failures, catalogReady: ready });
    if (failures) process.exitCode = 1;
  } finally {
    if (auth) await signOut(auth).catch(() => {});
    await terminate(db);
    await deleteApp(app);
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error("Migration failed: " + (error.code || error.message));
    process.exitCode = 1;
  });
module.exports = { main, summary, ask, login };
