const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const sourceManifest = JSON.parse(fs.readFileSync(path.join(ROOT, "src/manifest.json"), "utf8"));

function loadTransform() {
  return require("../scripts/firefox-manifest.cjs");
}

function buildFirefox() {
  const result = spawnSync(process.execPath, ["build.js", "--firefox"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return path.join(ROOT, "dist-firefox");
}

test("Firefox manifest uses background scripts and required gecko metadata", () => {
  const {
    FIREFOX_DATA_COLLECTION,
    FIREFOX_EXTENSION_ID,
    FIREFOX_MIN_VERSION,
    createFirefoxManifest,
  } = loadTransform();
  const manifest = createFirefoxManifest(sourceManifest);

  assert.deepEqual(manifest.background, { scripts: ["js/background.js"] });
  assert.equal(manifest.background.service_worker, undefined);
  assert.equal(FIREFOX_EXTENSION_ID, "gitscope@sagargupta16.github.io");
  assert.match(FIREFOX_EXTENSION_ID, /^[a-zA-Z0-9-._]+@[a-zA-Z0-9-._]+$/);
  assert.ok(FIREFOX_EXTENSION_ID.length <= 80);
  assert.equal(FIREFOX_MIN_VERSION, "140.0");
  assert.deepEqual(FIREFOX_DATA_COLLECTION, { required: ["authenticationInfo"] });
  assert.deepEqual(manifest.browser_specific_settings, {
    gecko: {
      id: FIREFOX_EXTENSION_ID,
      strict_min_version: FIREFOX_MIN_VERSION,
      data_collection_permissions: FIREFOX_DATA_COLLECTION,
    },
  });
});

test("Firefox manifest is a deep clone and preserves Chrome-shared fields", () => {
  const { createFirefoxManifest } = loadTransform();
  const original = structuredClone(sourceManifest);
  const manifest = createFirefoxManifest(sourceManifest);

  for (const field of [
    "manifest_version",
    "name",
    "version",
    "description",
    "permissions",
    "host_permissions",
    "content_scripts",
    "action",
    "icons",
  ]) {
    assert.deepEqual(manifest[field], sourceManifest[field], field);
  }
  assert.deepEqual(sourceManifest, original);
  assert.notEqual(manifest.content_scripts, sourceManifest.content_scripts);
  assert.notEqual(manifest.content_scripts[0], sourceManifest.content_scripts[0]);
  assert.notEqual(manifest.icons, sourceManifest.icons);

  manifest.content_scripts[0].js.push("js/injected.js");
  manifest.icons["16"] = "icons/other.png";
  assert.deepEqual(sourceManifest, original);
});

test("Firefox manifest serializes cleanly and remains MV3 with a gecko block", () => {
  const { createFirefoxManifest } = loadTransform();
  const manifest = createFirefoxManifest(sourceManifest);
  const serialized = JSON.stringify(manifest);
  const parsed = JSON.parse(serialized);

  assert.deepEqual(parsed, manifest);
  assert.equal(parsed.manifest_version, 3);
  assert.deepEqual(parsed.background, { scripts: ["js/background.js"] });
  assert.equal(parsed.browser_specific_settings.gecko.strict_min_version, "140.0");
  assert.deepEqual(parsed.browser_specific_settings.gecko.data_collection_permissions, {
    required: ["authenticationInfo"],
  });
});

test("Firefox build emits a manifest and every referenced file", () => {
  const outDir = buildFirefox();
  const manifest = JSON.parse(fs.readFileSync(path.join(outDir, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.background, { scripts: ["js/background.js"] });
  assert.equal(manifest.browser_specific_settings.gecko.id, "gitscope@sagargupta16.github.io");

  const referenced = new Set();
  const add = (file) => {
    if (file) referenced.add(file);
  };
  for (const file of ["css/insights.css", "html/popup.html"]) add(file);
  for (const file of Object.values(manifest.icons || {})) add(file);
  add(manifest.action && manifest.action.default_popup);
  for (const file of Object.values((manifest.action && manifest.action.default_icon) || {})) add(file);
  for (const script of manifest.content_scripts || []) {
    for (const file of [...(script.js || []), ...(script.css || [])]) add(file);
  }
  for (const file of (manifest.background && manifest.background.scripts) || []) add(file);

  for (const file of referenced) {
    assert.ok(fs.existsSync(path.join(outDir, file)), `missing ${file}`);
  }
});

test("Chrome build still emits the source manifest unchanged", () => {
  const result = spawnSync(process.execPath, ["build.js"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "dist/manifest.json"), "utf8"));
  assert.deepEqual(manifest, sourceManifest);
  assert.equal(manifest.background.service_worker, "js/background.js");
});
