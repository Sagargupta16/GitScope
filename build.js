const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
const { createFirefoxManifest } = require("./scripts/firefox-manifest.cjs");

const isWatch = process.argv.includes("--watch");
const isFirefox = process.argv.includes("--firefox");

const distDir = path.join(__dirname, isFirefox ? "dist-firefox" : "dist");
const sourceManifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, "src", "manifest.json"), "utf8"),
);
const manifest = isFirefox ? createFirefoxManifest(sourceManifest) : sourceManifest;

// Clean and create output
if (fs.existsSync(distDir)) fs.rmSync(distDir, { recursive: true });
fs.mkdirSync(distDir, { recursive: true });

// Write the browser-specific manifest
if (isFirefox) {
  fs.writeFileSync(
    path.join(distDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
} else {
  fs.copyFileSync(
    path.join(__dirname, "src", "manifest.json"),
    path.join(distDir, "manifest.json"),
  );
}

// Copy static files
const staticFiles = ["css/insights.css", "html/popup.html"];
const staticDirs = ["icons"];

for (const file of staticFiles) {
  const dest = path.join(distDir, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "src", file), dest);
}

for (const dir of staticDirs) {
  const srcDir = path.join(__dirname, "src", dir);
  const destDir = path.join(distDir, dir);
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of fs.readdirSync(srcDir)) {
    fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
  }
}

// Bundle JS entry points
const entryPoints = {
  "js/content": "src/js/content.js",
  "js/auth-callback": "src/js/auth-callback.js",
  "js/popup": "src/js/popup.js",
  "js/background": "src/js/background.js",
};

const buildOptions = {
  entryPoints: Object.entries(entryPoints).map(([out, entry]) => ({
    in: entry,
    out: out,
  })),
  bundle: true,
  outdir: distDir,
  format: "iife",
  target: [isFirefox ? "firefox140" : "chrome120"],
  minify: !isWatch,
  sourcemap: isWatch,
};

function manifestFiles(manifest) {
  const files = new Set();
  const add = (file) => {
    if (typeof file === "string" && file) files.add(file);
  };

  for (const file of Object.values(manifest.icons || {})) add(file);
  if (manifest.action) {
    add(manifest.action.default_popup);
    for (const file of Object.values(manifest.action.default_icon || {})) add(file);
  }
  if (manifest.background) {
    add(manifest.background.service_worker);
    add(manifest.background.page);
    for (const file of manifest.background.scripts || []) add(file);
  }
  for (const script of manifest.content_scripts || []) {
    for (const file of script.js || []) add(file);
    for (const file of script.css || []) add(file);
  }
  add(manifest.options_page);
  add(manifest.options_ui?.page);

  return files;
}

function verifyManifestReferences() {
  const missing = [...manifestFiles(manifest)].filter(
    (file) => !fs.existsSync(path.join(distDir, file)),
  );
  if (missing.length) {
    throw new Error("Missing files referenced by manifest: " + missing.join(", "));
  }
}

async function run() {
  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    console.log("Watching for changes...");
  } else {
    await esbuild.build(buildOptions);
    verifyManifestReferences();
    console.log("Build complete -> " + path.basename(distDir) + "/");
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
