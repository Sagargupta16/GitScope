# Firefox compatibility notes

Research date: 2026-12-17. This is a source and documentation audit plus runtime QA on Firefox 162.0.1; results and remaining checks are recorded below.

## What already works

The extension uses only a small slice of the Chrome extension APIs, all through the `chrome.*` callback namespace that Firefox also exposes:

| API | Where | Firefox |
| --- | --- | --- |
| `chrome.storage.local` / `chrome.storage.sync` + `lastError` | `src/js/background.js`, `src/js/storage.js` | Supported |
| `chrome.storage.onChanged` | `src/js/api.js`, `src/js/content.js` | Supported |
| `chrome.runtime.sendMessage` + `lastError` | `src/js/api.js`, `src/js/storage.js` | Supported |
| `chrome.runtime.onMessage` | `src/js/background.js` | Supported |
| `chrome.runtime.getManifest().version` | `src/js/popup.js` | Supported |
| `fetch` from the background context | `src/js/background.js` | Supported |

There is no use of `chrome.tabs`, `chrome.identity`, `chrome.scripting`, `chrome.action`, `chrome.contextMenus`, offscreen documents, or declarativeNetRequest. That means no browser-specific auth or tab handling is required for the initial port.

## Manifest differences

### Background entry

`src/manifest.json` currently has:

```json
"background": { "service_worker": "js/background.js" }
```

Firefox MV3 does not support `background.service_worker` (MDN, Firefox bug 1573659); it uses `background.scripts`. Before Firefox 120 a background page was not started if `service_worker` was present (bug 1860304); Firefox 121+ starts it regardless. Since GitScope targets Firefox 140+, the clean approach is a generated manifest with:

```json
"background": { "scripts": ["js/background.js"] }
```

Do not put both keys in the committed manifest: Chrome before 121 rejects an MV3 extension that contains `background.scripts` or `background.page`, and Chrome 121+ only ignores them. A per-browser generated manifest avoids relying on ignored keys.

Firefox MV3 background scripts are event pages, not Chrome service workers. `background.js` only keeps an in-memory `authQueue` promise plus message handlers, so it does not depend on a permanent process. The sign-in flow and simultaneous API calls should still be tested in Firefox.

### `browser_specific_settings.gecko`

Firefox requires a `gecko.id` for MV3 signing (AMO or self-distribution). Proposed value:

```json
"browser_specific_settings": {
  "gecko": {
    "id": "gitscope@sagargupta16.github.io",
    "strict_min_version": "140.0",
    "data_collection_permissions": {
      "required": ["authenticationInfo"]
    }
  }
}
```

- The ID is a stable, email-like identifier; it is not verified as an email address by Firefox. It should be owned/confirmed by the upstream maintainer before the first AMO submission. Changing it later creates a different add-on entry. A UUID is the alternative if the maintainer prefers not to use a project-domain-style ID.
- `strict_min_version` is `140.0` because the built-in data-consent mechanism is available on desktop Firefox 140+ (Android 142+), and new AMO submissions must declare data collection. This baseline can be lowered only by adding a custom consent experience, which is out of scope.
- Existing releases that need to receive updates should stay on a supported Firefox line (115 ESR or 128 and later as applicable).

### Data collection declaration

From 2025-11-03, new extensions submitted to addons.mozilla.org must declare `browser_specific_settings.gecko.data_collection_permissions`. The declaration covers data transmitted or handled outside the add-on or local browser.

GitScope's OAuth access token is exchanged through the Cloudflare Worker and stored locally; authenticated API requests send the token to `api.github.com`, and the signed-in GitHub account name is used for viewer data. The proposed declaration is therefore `required: ["authenticationInfo"]`, not `"none"`. `authenticationInfo` includes usernames and account/registration information for account-based services.

Not declared:

- `websiteContent`: the extension reads GitHub profile pages only in the browser to render the dashboard and does not send page content to the developer.
- `technicalAndInteraction`: no analytics or telemetry are collected; this category must be optional when used.
- Any optional categories: none at launch.

This classification is a judgment call that should be confirmed during AMO submission review. Do not downgrade to `"none"` without checking current AMO guidance against the OAuth token flow.

### Host permissions

Current permissions are `storage` plus host permissions for `https://api.github.com/*`, `*://github.com/*`, and `*://gpi-auth.sg85207.workers.dev/*` (the latter two via content scripts). Firefox 127+ shows host permissions in the install prompt for signed installs; Firefox 126 and earlier did not show MV3 host permissions. In Firefox MV3 the hosts are user-grantable: on a temporary load (`about:debugging`, Firefox 162) they appear as optional toggles in `about:addons`, off until granted.

Initial scope: keep the manifest permissions unchanged and document how to re-enable access in `about:addons`. Manually tested (Firefox 162, temporary load): with the `github.com` toggle off the content script is not injected, so the dashboard simply does not appear on profile pages and the popup shows no error. Firefox itself surfaces a green dot on the toolbar button ("click to authorize to read and change data"); clicking it grants access to the current site and the panel comes back. The popup and sign-in are unaffected by the `github.com` toggle (they only need the worker and `api.github.com` hosts). The built-in data-consent panel correctly lists `authenticationInfo` under required. The signed-install grant path was not exercised. Optional hardening (not required for the first port): in the popup, call `permissions.contains` and offer `permissions.request` when GitHub hosts are denied. That would affect Chrome UI too and should be a separate decision.

## OAuth and auth flow

No worker or website change is expected:

1. The popup opens `https://gpi-auth.sg85207.workers.dev/login` with `window.open(..., "gpi_auth", "width=600,height=700")`.
2. The worker stores a signed OAuth state in a `__Host-gitscope_oauth` cookie and redirects to GitHub with `read:user read:org`.
3. GitHub redirects back to the worker's `/callback`; the worker exchanges the code and renders a page that sets `document.body.dataset.gpiToken` with a CSP nonce.
4. The extension's content script matching `*://gpi-auth.sg85207.workers.dev/*` polls that attribute and saves the token to `chrome.storage.local`.
5. The popup reads the token and calls GitHub; the background handles GraphQL/search fetches with the stored token.

The worker does not sniff the browser or need a per-browser `redirect_uri`, and the content script runs in Firefox's isolated world regardless of the page CSP. Verify on real Firefox that the popup window stays open long enough, that the callback content script receives the token, that `__Host-` cookies are accepted on the worker origin, and that a reopened popup shows the signed-in state.

## Build and tooling

- `build.js` bundles Chrome with esbuild target `chrome120` and Firefox with `firefox140`. `npm run build:firefox` writes `dist-firefox/` and generates the Firefox manifest from `src/manifest.json` via `scripts/firefox-manifest.cjs`.
- `web-ext lint` validates the generated `dist-firefox/` directory and runs in PR CI after `npm run build:firefox`.
- `web-ext build` packages the directory through `npm run package:firefox` into `.artifacts/firefox/` (already gitignored via `.artifacts/`).
- `dist-firefox/` is ignored in `.gitignore`.
- No new runtime or dev dependencies are added. The lint/package scripts run `npx --yes web-ext@10.10.0`, so `package-lock.json` stays unchanged and CI fetches the pinned `web-ext` on demand.
- Keep Firefox changes to build plumbing, the generated manifest, tests, CI, and `firefox/` docs; use browser-neutral comments in shared code and leave `worker/`, `website/`, and `docs/` untouched.
- Firefox docs live in `firefox/` because `docs/` is generated website output (`website/vite.config.ts` sets `outDir: "../docs"` with `emptyOutDir: true`) and is wiped by every website build.
- Temporary install without `web-ext run`: `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on** -> `dist-firefox/manifest.json`.
- AMO signing is separate from the build: `npx --yes web-ext@10.10.0 sign --channel=listed` (or `unlisted` for self-distribution) reads `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` and belongs in an opt-in workflow so the Chrome release pipeline is untouched.
- Current `web-ext lint` result (2026-12-17, web-ext 10.10.0): 0 errors and 6 warnings. Five are pre-existing `UNSAFE_VAR_ASSIGNMENT` (`innerHTML`) warnings in the bundled `js/content.js`; one is `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION` because `data_collection_permissions` needs Firefox for Android 142 while `strict_min_version` is 140.0 for desktop. These are accepted for the initial desktop port and should be revisited if Android support or an `innerHTML` refactor is requested.

## Real Firefox QA (2026-12-17)

Environment: Firefox 162.0.1 on Windows 11 Pro (10.0.26300), `web-ext` 10.10.0, temporary add-on id `gitscope@sagargupta16.github.io`.

Local checks:
- `npm run build` and `npm run build:firefox` pass.
- `npm test` passes 95/95.
- `npm run lint:firefox` reports 0 errors and 6 warnings (see [Build and tooling](#build-and-tooling)).

Runtime checks (temporary profile with a real GitHub token; callback script also exercised on the worker origin):
- Adding the extension through both `web-ext run` and `about:debugging` succeeded.
- A GitHub profile page renders one `#gpi-panel`; with a saved token it shows the loaded dashboard ("Insights loaded for ...") including stats, language breakdown, top repositories, and activity sections. `chrome.storage.local` holds `ghToken`, `gpi_auth_session`, and `gpi_v2_*` cache entries.
- Forcing GitHub's `data-color-mode` between `light` and `dark` updates the panel background, foreground, and border to the matching GitHub CSS variables.
- Clicking from a profile to its Repositories tab (`?tab=repositories`) keeps exactly one panel with no duplicates. A `turbo:load` listener did not fire during that click, so explicit pushState/Turbo instrumentation remains unverified.
- Popup version shows `v1.3.0`; the sign-in button calls `window.open("https://gpi-auth.sg85207.workers.dev/login", "gpi_auth", "width=600,height=700")` and a click opened GitHub's login URL in a new window. Popup reload after a saved token shows the signed-in account; sign-out clears `ghToken` and returns the GitHub panel to the sign-in prompt.
- On the worker callback origin, the content script found `document.body.dataset.gpiToken`, saved it through `GPI_AUTH`, deleted the attribute, and set the status text to "Sign-in saved. You can close this tab." Saving a token again after sign-out reloads the dashboard.
- Manual check in the default-release profile (user-loaded via `about:debugging`): real GitHub OAuth sign-in completed successfully.

Residual checks and limits:
- `about:addons` host-permission revocation and recovery were verified manually on 2026-12-22 (Firefox 162, temporary load): the three hosts show as optional toggles; with `github.com` off the panel does not render and the popup shows no error; Firefox's green-dot toolbar affordance re-grants the current site on click. WebDriver BiDi cannot open `about:addons`, so this stays a manual check.
- The actual toolbar popup click was not automated. Popup DOM/API behavior was verified by loading `html/popup.html` in an iframe harness under a test-only `web_accessible_resources` entry; the source manifest was never changed and `dist-firefox/` was rebuilt clean afterwards.
- Page-console capture on the profile dashboard showed no errors; extension background/content-script console output was not separately captured.
- Real OAuth was confirmed manually; the scripted callback test used a real GitHub token placed in the callback DOM.

## Risks and validation needed

| Risk | Impact | Validation / mitigation |
| --- | --- | --- |
| Residual runtime QA gaps | Toolbar popup click, extension console capture, and explicit pushState/Turbo instrumentation are not automated (`about:addons` revocation was checked manually) | Core runtime QA passed on Firefox 162.0.1; finish the residual checks listed in [Real Firefox QA](#real-firefox-qa-2026-12-17) before AMO submission |
| Data-consent category rejected or disputed | AMO submission blocked or delayed | Confirm `authenticationInfo` with AMO review; keep declaration honest and explain flow in submission notes |
| Add-on ID chosen by contributor | Upstream maintainer may not want this identity | Treat as a pre-signing decision; single constant in the manifest helper |
| Host permission revoked or not granted | Dashboard cannot fetch or inject | Temporary-load recovery verified (green-dot click-to-grant); signed-install grant path still to test; consider popup permission prompt later |
| Firefox event page suspends the background | In-flight OAuth or API request interrupted | Test concurrent sign-in and API calls; background is designed as stateless besides the queue |
| `npx` fetch of the pinned `web-ext` in CI | CI lint step fails | Version pinned to 10.10.0; verify the lint step in CI |
| Source review of minified bundle | Signing review delay | Keep source repository link in AMO submission; upload the source archive when requested |

## References

- MDN, `background` manifest key: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background (including Firefox bug 1573659 and bug 1860304 references)
- MDN, `browser_specific_settings`: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings
- MDN, `host_permissions`: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/host_permissions
- Extension Workshop, Firefox built-in consent for data collection and transmission: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- Extension Workshop, `web-ext` command reference: https://extensionworkshop.com/documentation/develop/web-ext-command-reference/

All links accessed 2026-12-17.
