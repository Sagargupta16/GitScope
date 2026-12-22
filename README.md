# GitScope

![GitHub stars](https://img.shields.io/github/stars/Sagargupta16/GitScope?style=flat-square&cacheSeconds=86400)
![GitHub forks](https://img.shields.io/github/forks/Sagargupta16/GitScope?style=flat-square&cacheSeconds=86400)
![Last Commit](https://img.shields.io/github/last-commit/Sagargupta16/GitScope?style=flat-square&cacheSeconds=86400)

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/fndaanihifimmlnmkjdmjbbkbdajolff?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/gitscope/fndaanihifimmlnmkjdmjbbkbdajolff)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)](src/manifest.json)
[![Website](https://img.shields.io/badge/Website-GitScope-blue)](https://sagargupta16.github.io/GitScope/)

> Browser extension + web tools for GitHub profile insights - contribution streaks, language breakdown, PR stats, profile comparison, leaderboards, and a personal analytics dashboard with traffic data.

## Screenshots

<p align="center">
  <img src="images/gitscope-dark-top.jpg" alt="GitScope - Stats grid, language breakdown, top repos, and activity heatmap" width="700">
</p>

<p align="center">
  <img src="images/gitscope-dark-bottom.jpg" alt="GitScope - Contribution donut, activity by day, and footer stats" width="700">
</p>

## Features

### Chrome Extension

- **Stats Grid** - 9 stats: stars, contributions, streaks, merged PRs, PR merge rate, repos, forks received, issue close rate
- **Coding Personality** - Badge like "Builder", "Reviewer", or "Collaborator" based on contribution mix
- **Quick Insights** - Avg/day, velocity trend, own/fork ratio, weekend %, language count
- **Language Breakdown** - Color-coded bar chart and legend showing language distribution
- **Top Repositories** - Top 5 repos by stars with language and star count
- **Activity Heatmap** - Compact 20-week contribution heatmap with Less/More legend
- **Contribution Donut** - Commits, PRs, reviews, and issues breakdown chart
- **Activity by Day** - Bar chart showing which day of the week you're most active
- **Repo Growth Timeline** - Bar chart showing repository creation history by year
- **Community & Impact** - Repos contributed to, organizations, follower ratio, account age
- **Profile Comparison** - Compare any profile against your own (contributions, stars, repos, PRs, forks, followers)
- **Achievements** - GitHub's own badges with the earned tier read from the profile and progress to the next tier ("14 of 16 for x3"), plus seven GitScope badges counted from public activity: Open Sourcerer, Heart On Your Sleeve, Reviewer, Bug Reporter, Maintainer, Publisher and Long Service
- **Dark Theme** - Automatically adapts to GitHub's light/dark theme
- **Caching** - 5-minute TTL to avoid redundant API calls

### Website ([sagargupta16.github.io/GitScope](https://sagargupta16.github.io/GitScope/))

- **Dashboard** - Personal analytics dashboard with traffic data (views, clones, referrers), current star/fork totals, and per-repo drill-down. Requires GitHub OAuth with `repo` scope for traffic API access.
- **Repo Detail** - Per-repository traffic charts, referrer breakdown, and stats (views, clones, stars, forks, issues)
- **Compare Tool** - Side-by-side profile comparison with up to 17 head-to-head stats (PR merge rate, issue close rate, weekend %, contributed to, organizations, and more)
- **Achievements** - Badge progress for any username, with the same badge definitions as the extension (`shared/achievements.json`)
- **Leaderboard** - Rank yourself against everyone you follow, sortable by stars, repos, followers, forks, or languages
- **Leaderboard Caching** - Results cached locally for 10 minutes to avoid rate limits
- **Dashboard Caching** - Dashboard data cached locally for 5 minutes; manual "Sync Now" button for refresh
- **Full Stats Mode** - Sign in for contributions, streaks, PRs, personality, velocity, and community stats

## Installation

### Chrome Web Store (Recommended)

Install directly from the [Chrome Web Store](https://chromewebstore.google.com/detail/gitscope/fndaanihifimmlnmkjdmjbbkbdajolff).

### Chrome (Developer Mode)

1. Clone and build:
   ```bash
   git clone https://github.com/Sagargupta16/GitScope.git
   cd GitScope
   npm install
   npm run build
   ```
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the `dist/` folder
5. Click the extension icon and click **"Sign in with GitHub"**

### Firefox (Developer Mode, 140+)

1. Build the Firefox target:
   ```bash
   npm run build:firefox    # Firefox -> dist-firefox/
   npm run lint:firefox     # web-ext lint via npx (pinned web-ext 10.10.0)
   npm run package:firefox  # zip in .artifacts/firefox/
   ```
2. Open `about:debugging#/runtime/this-firefox` in Firefox
3. Click **Load Temporary Add-on** and select `dist-firefox/manifest.json`
4. Click the extension icon and click **"Sign in with GitHub"**

Firefox 140 or later is required. See [firefox/compatibility.md](firefox/compatibility.md) for manifest differences, permissions, and QA notes.

## How It Works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/architecture-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="images/diagrams/architecture-light.svg">
  <img width="880" src="images/diagrams/architecture-light.svg" alt="GitScope architecture. In your browser, the GitScope extension (Manifest V3) has a sign-in part (the popup and the OAuth callback), a content script that detects github.com profiles, keeps a 5 minute cache and injects the stats dashboard into the profile sidebar, and a service worker that keeps the token and sends parameterized GraphQL queries to the GitHub API. The GitScope website, React 19 on GitHub Pages, calls the GitHub REST and GraphQL APIs. Both sign in through the gpi-auth Cloudflare Worker (/login for the extension, /web/login for the website), which holds the client secret and exchanges the code with GitHub OAuth.">
</picture>

The spec behind the picture is [`images/diagrams/architecture.yaml`](images/diagrams/architecture.yaml), rendered with [orrery](https://github.com/Sagargupta16/orrery).

**Authentication** uses GitHub OAuth via a Cloudflare Worker (`worker/`). The worker holds the client secret server-side and validates a signed, short-lived browser-bound state cookie before exchanging the code. Website callbacks also verify the pending login in the initiating tab. Basic sign-in requests profile permissions; traffic analytics is a separate permission upgrade.

## Project Structure

```
GitScope/
  src/                       # Chrome extension source
    manifest.json            # Extension manifest (Manifest V3)
    css/insights.css         # Dashboard styles (GitHub theme-aware)
    html/popup.html          # Extension popup (OAuth sign in/out)
    icons/                   # Extension icons (16/32/48/128px + SVG)
    js/
      content.js             # Entry point (profile detection, SPA nav)
      background.js          # Service worker (API calls, avoids CORS)
      api.js                 # GitHub GraphQL queries (parameterized)
      charts.js              # Pure CSS/SVG chart rendering + analytics
      dashboard.js           # Panel construction and injection
      achievements.js        # Badge tiers, progress, earned badges read from the profile
      storage.js             # Chrome storage + caching helpers
      utils.js               # Utility functions
      popup.js               # Popup OAuth management
      auth-callback.js       # OAuth callback token capture
  website/                   # Landing page + web tools (React + TS)
    src/
      pages/                 # Landing, Compare, Leaderboard, Achievements, Dashboard, RepoDetail, Privacy
      components/            # Header, Footer, Medallion (badge art)
      components/charts/     # StatCard, TrafficAreaChart, TopReposBarChart, ReferrersChart, Sparkline
      lib/                   # GitHub API, analytics, auth, dashboard utilities
    vite.config.ts           # Builds to docs/ for GitHub Pages
  worker/                    # Cloudflare Worker (OAuth token exchange)
    index.js                 # Handles extension + web OAuth flows
    wrangler.toml            # Wrangler config
  shared/achievements.json   # Badge definitions and Octicon paths, used by extension and website
  docs/                      # Built website (deployed to GitHub Pages)
  build.js                   # esbuild bundler for extension
  package.json
```

## Tech Stack

### Extension

- **Manifest V3** - Latest Chrome extension API
- **Vanilla JS** - Zero runtime dependencies
- **esbuild** - Fast bundler (src/ -> dist/ in <1s)
- **GitHub GraphQL API** - Paginated repositories and bounded contribution windows
- **CSS Custom Properties** - GitHub's theme variables for automatic light/dark

### Website

- **React 19** + **TypeScript** - Component-based UI
- **Vite 8** - Build tool with HMR
- **Tailwind CSS v4** - Utility-first styling
- **React Router** - Client-side routing
- **Recharts 3** - React charting library for dashboard traffic/star charts
- **date-fns 4** - Date formatting and manipulation
- **GitHub REST + GraphQL APIs** - Hybrid auth (basic stats without login, full stats with)

### Infrastructure

- **Cloudflare Workers** - Serverless OAuth token exchange
- **GitHub Pages** - Static site hosting
- **GitHub Actions** - CI/CD for extension releases + website deployment

## Privacy

- Extension tokens stay in device-local Chrome storage; website tokens stay in tab sessionStorage
- Client secret stored server-side on Cloudflare Worker
- API responses cached locally (extension: 5 min, leaderboard: 10 min, dashboard: 5 min)
- Dashboard explicitly requests `repo` scope for traffic access. This GitHub permission is broad; GitScope uses it only for read requests.
- No analytics, no tracking, no telemetry
- Source code is fully open and auditable

See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

## Development

```bash
# Extension
npm install
npm run build        # Build to dist/
npm test             # Regression tests across extension, website, and OAuth
npm run typecheck    # Website TypeScript validation (install website deps first)
npm run build:worker # Validate the Worker bundle without deploying
npm run watch        # Watch mode

# Website
cd website
pnpm install
pnpm dev             # Dev server at localhost:5173
pnpm build           # Build to docs/

# Worker
cd worker
npx wrangler dev     # Local dev server
npx wrangler deploy  # Deploy to Cloudflare
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## More Projects

| Project | Description |
|---------|-------------|
| [claude-cost-optimizer](https://github.com/Sagargupta16/claude-cost-optimizer) | Save 30-60% on Claude Code costs - proven strategies and benchmarks |
| [InstagramLikesLeaderboard](https://github.com/Sagargupta16/InstagramLikesLeaderboard) | Browser tool showing who likes your Instagram posts the most |
| [Financial Dashboard](https://github.com/Sagargupta16/Financial-Dashboard) | Modern React financial dashboard with analytics and data visualization |
| [LeetCode Rating Predictor](https://github.com/Sagargupta16/LeetCode_Rating_Predictor) | Full-stack ML-powered LeetCode contest rating predictor |

## License

[MIT](LICENSE)

## Data accuracy and release verification

- Contribution totals cover the last 365 calendar days. Current streaks allow an inactive current day, not earlier inactive days. Velocity compares two complete 28-day periods.
- Language percentages count repositories by primary language. Daily averages are per active day. Repository unique-visitor counts cannot deduplicate a visitor across multiple repositories.
- Repositories and following lists are paginated. Failed traffic endpoints are marked unavailable; partial totals include coverage and warnings. Failed leaderboard requests do not produce an apparently complete rank.
- Pull requests test and build the extension, website, and Worker. Trusted pull requests verify Chrome Web Store access without publishing.
- Deploy the Worker first with `npx wrangler deploy --config worker/wrangler.toml`. `npm run check:auth` verifies the compatible OAuth protocol before client deployment.
- Release-please manages extension versions. Merge its release PR after the fix PR; a GitHub ZIP and Chrome Web Store publication are separate delivery checks. Failed store uploads fail the release workflow.
- After Pages deployment, run `npm run check:production` with `EXPECTED_SHA` set to the deployed commit. The check verifies the release marker, entry assets, SPA fallback, and OAuth service.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/diagrams/release-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="images/diagrams/release-light.svg">
  <img width="880" src="images/diagrams/release-light.svg" alt="How GitScope ships. Every push to main runs release-please in release.yml, which keeps a release PR that bumps the versions. Merging that PR runs build-and-release (tests, build, zip), which checks the gpi-auth Worker's /health, attaches the zip to the GitHub Release and hands the same zip to publish-to-chrome, which uploads it to the Chrome Web Store and then checks that the store holds the version. Pushes that change website/ run pages.yml, which tests and builds the website, checks the Worker's /health and deploys docs/ to GitHub Pages. The Worker itself is deployed by hand with wrangler.">
</picture>

The spec behind the picture is [`images/diagrams/release.yaml`](images/diagrams/release.yaml), rendered with [orrery](https://github.com/Sagargupta16/orrery).
