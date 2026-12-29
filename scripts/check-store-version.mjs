// Reports the versions the Chrome Web Store has published and in review, and
// optionally asserts that a given version is one of them.
//
// The upload action's publish call has returned HTTP 400 on releases that did in
// fact reach the store (1.2.1 and 1.2.2 both did while the job reported failure),
// so a release must not decide success from that exit code alone. Ask the store.
//
// Runs only in trusted GitHub Actions jobs. Never log credentials or token bodies.
import { requireCredentials, accessToken, itemStatus } from "./store-api.mjs";

requireCredentials();
const status = await itemStatus(await accessToken());
const published = status.publishedItemRevisionStatus;
const submitted = status.submittedItemRevisionStatus;

// The store's response is remote input. Match each field against its expected
// shape here at the log site, so only the matched text is ever printed.
const word = (value) => /^[A-Z_]{1,32}$/.exec(String(value ?? ""))?.[0] ?? "unknown";
const versions = (revision) => (revision?.distributionChannels ?? [])
  .map((channel) => /^[0-9.]{1,32}$/.exec(String(channel.crxVersion ?? ""))?.[0] ?? "unknown");
// The store leaves a revision out when nothing is published or submitted.
const describe = (revision) => (revision ? `${versions(revision).join(", ")} (${word(revision.state)})` : "none");
console.log(`Chrome Web Store: published ${describe(published)}, submitted ${describe(submitted)}.`);
if (status.lastAsyncUploadState) console.log(`Last upload state: ${word(status.lastAsyncUploadState)}.`);
const flags = ["takenDown", "warned"].filter((flag) => status[flag]);
if (flags.length) console.log(`Store policy flags: ${flags.join(", ")}. See the Developer Dashboard.`);

const expected = process.argv[2];
if (expected) {
  const held = [published, submitted].some((revision) =>
    versions(revision).includes(expected) && !["REJECTED", "CANCELLED"].includes(revision.state));
  if (!held) throw new Error(`Chrome Web Store has ${expected} neither in review nor published.`);
  // Review can still reject it. What users are served is reported by
  // check-store-served.mjs, which needs no credentials.
  console.log(`Verified the store has ${expected} in review or published.`);
}
