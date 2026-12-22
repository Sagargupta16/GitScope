const FIREFOX_EXTENSION_ID = "gitscope@sagargupta16.github.io";
const FIREFOX_MIN_VERSION = "140.0";
const FIREFOX_DATA_COLLECTION = Object.freeze({ required: Object.freeze(["authenticationInfo"]) });

function createFirefoxManifest(sourceManifest) {
  const manifest = structuredClone(sourceManifest);
  const backgroundScript = sourceManifest.background?.service_worker || "js/background.js";

  manifest.background = { scripts: [backgroundScript] };
  manifest.browser_specific_settings = {
    ...(manifest.browser_specific_settings || {}),
    gecko: {
      ...(manifest.browser_specific_settings?.gecko || {}),
      id: FIREFOX_EXTENSION_ID,
      strict_min_version: FIREFOX_MIN_VERSION,
      data_collection_permissions: {
        required: [...FIREFOX_DATA_COLLECTION.required],
      },
    },
  };

  return manifest;
}

module.exports = {
  FIREFOX_EXTENSION_ID,
  FIREFOX_MIN_VERSION,
  FIREFOX_DATA_COLLECTION,
  createFirefoxManifest,
};
