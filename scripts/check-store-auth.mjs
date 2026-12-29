// Confirms the release credentials still work, without uploading or publishing.
// Runs only in trusted GitHub Actions jobs. Never log credentials or token bodies.
import { requireCredentials, accessToken, itemStatus } from "./store-api.mjs";

requireCredentials();
await itemStatus(await accessToken());
console.log("Chrome Web Store credentials and extension access verified.");
