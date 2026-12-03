This project will use the following high level technical stack, carried over from the `trailblazer-bike-web` prototype:

1. Node.js 22 LTS (22 or later works) for the server, using Express 4, with `index.js` as the entry point at the repo root
2. Server-rendered pages using EJS templates in `views/` (`views/pages/` for pages, `views/partials/` for the shared header and nav), with static assets (images, CSS) served from `public/`
3. Plain browser JavaScript as ES modules in `public/js/`, one per page, with no inline scripts and no front-end framework or build step. The server passes values to a page as `data-*` attributes on `<body>`, which the module reads from `document.body.dataset`
4. Pico CSS, self-hosted in `public/vendor/` (no CDN), plus the app's own stylesheets in `public/stylesheets/`
5. The brand fonts from `docs/BRAND.md` (Instrument Sans, Instrument Serif, JetBrains Mono), all SIL Open Font License, self-hosted as `.woff2` files in `public/vendor/fonts/` with their `OFL.txt`, loaded with `@font-face`. Each `font-family` falls back to the system stack:
   - sans: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
   - serif: `ui-serif, Georgia, "Times New Roman", serif`
   - mono: `ui-monospace, "SF Mono", Menlo, Consolas, monospace`
6. The Google Maps JavaScript API for the map and Street View panorama, loaded on demand by `public/js/maps-loader.js` with the key from the `MAP_API_KEY` environment variable when set, or in Google's development mode without one

The ride works like this: the user picks a start point on the map (`/start`), then rides in a Street View panorama (`/bike?lat=..&long=..`). The server checks that `lat` and `long` are numbers in range and answers 400 if not. The browser keeps a WebSocket open to the server, using the `ws` library on the same HTTP server. Each pedal stroke from the bike-trainer reaches the server as `POST /forward`, and the server tells every connected browser to step the panorama to the next Street View link closest to the current heading. The WebSocket is server-to-browser only; the browser saves the last position in `localStorage` so a ride can resume.

The bike-trainer connects through a separate IoT device, an ESP8266 NodeMCU board (see the `trailblazer-bike-esp8266` repo), which calls `POST /forward` over HTTP. For local testing without the device, `curl -X POST http://localhost:3000/forward` does the same.

There is no database for now. Ride state lives in the browser.

Configuration comes from environment variables, never from committed files:

- `PORT`, the HTTP port, defaults to 3000
- `MAP_API_KEY`, the Google Maps API key, optional; without it maps run in development mode with a watermark

Prefer popular, well-supported libraries to custom code. Don't hand-roll what a mature library does well. Self-host third-party front-end assets in `public/vendor/` rather than loading them from a CDN; Google Maps is the only external script.

The app runs locally.

Commands are npm scripts in `package.json` at the repo root, so they work the same on Mac, Linux and Windows:

- `npm start` starts the server
- `npm test` runs the unit and server tests and fails if any test fails
- `npm run test:e2e` runs the end-to-end tests
- `npm run check` runs every check (formatting, lint, types, secrets, unit tests with coverage, e2e) and fails if any fails; `npm run check:quick` skips the e2e tests
- `npm run format` fixes formatting

`docs/STATUS.md` says how to run the app.

Testing will cover:

1. Server tests in `test.mjs` using Vitest and `node:assert`, covering the HTTP routes, input checks and the WebSocket, with the `ws` client. They start the server themselves on their own port, so `npm test` needs nothing else running.
2. Front-end unit tests in `test.mjs` for the pure ride logic in `public/js/ride-logic.js` (no DOM, no Maps). Coverage of `index.js` and `ride-logic.js` must be at least 70%.
3. End-to-end tests in `e2e/` with `@playwright/test` (dev dependency only) in Chromium, using a test double for Google Maps so they run offline. One opt-in smoke test runs against real Google Maps.

Code checks, run by `npm run check` (details in `docs/spec.md`, Checks):

1. Prettier for formatting; ESLint with `@eslint/js`, `eslint-plugin-n` and `@html-eslint` (HTML and accessibility rules on the EJS templates), and a maximum cyclomatic complexity of 15 per function
2. TypeScript `tsc` in `checkJs` strict mode for type checking the plain JavaScript, with types written as JSDoc
3. gitleaks (installed separately, for example `brew install gitleaks`) for secrets
4. lefthook (dev dependency) for the git pre-commit hook, installed by `npm install`
5. No Python yet, so no `ruff`; when Python is added, use `ruff format`, `ruff check` and C901 with a maximum of 15
