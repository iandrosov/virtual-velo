# Spec: Virtual-Velo

This document describes the whole product as it stands today. It is the reference for what the code does. Each change updates it in the same branch as the code. The `intent.md` and `plan.md` files under `docs/changes/<branch>/` record why and how a change was made, but this spec takes precedence over them.

Stack: `docs/TECH_STACK.md`. Look and feel: `docs/BRAND.md`. Code was first migrated from the `trailblazer-bike-web` POC (`../trailblazer-bike-web`, commit `c455cc5`).

## Problem

Bicycle touring is a popular way to travel and explore the world. However, it is mainly available to younger and fit individuals who can manage difficult trails and changing weather. The COVID-19 pandemic restricted travel within and across borders. With an aging population and conditions that limit mobility and physical strength, such travel is not possible for many people.

## Product

Virtual-Velo is a virtual physical-wellness platform that lets anyone virtually visit places anywhere in the world while biking. Using Google Maps Street View and a simple stationary bike-trainer connected to a computer, the rider pedals to move along roads and explore the views as if riding them.

### Users

A general home-trainer user: someone with a stationary bike-trainer at home who wants a scenic ride. Standard desktop UI density; no special accessibility tuning beyond sensible defaults. Single user, running the app on their own computer.

### Sections

- **Home** (`/`): basic information about the app, how to set up the bike-trainer device and start a ride, and help on setup and troubleshooting.
- **Journey** (`/start`): a map with preset start markers and the user's own location, if granted. The user picks a preset or clicks any road to start a ride.
- **Ride** (`/bike`): a split page with a navigation map and rider icon on the left and a larger Street View panorama on the right, with distance and elapsed time for the current ride.

### Riding and steering

- Each forward event (on-screen button, Up arrow, or a pedal stroke from the device) steps the panorama to the Street View link closest to the current heading.
- The rider steers by dragging the panorama, with on-screen left and right buttons, or with the Left and Right arrow keys.
- The device sends `POST /forward` to the app over the local network. There is no device authentication and no connection indicator; the movement itself is the feedback.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- Runs locally only, started with one documented command on Mac, Linux and Windows. Needs an internet connection for maps.
- Supported browser: latest Chrome desktop. Light mode, laptop and desktop screens.
- A Google Maps API key (`MAP_API_KEY`) is optional. Without it, Google Maps runs in development mode with a "for development purposes only" watermark.
- Persistence is the last ride position (lat, long, heading) in the browser's `localStorage`, so a ride resumes after a browser refresh or app restart. Distance and elapsed time are not persisted.

### Not built

Sign-in, user accounts or several users; saved rides; route history; group rides; import or export; device authentication or pairing; dark mode; mobile layout; Safari and Firefox.

## Success criteria

Requirements below cite these as `SC`.

1. Someone non-technical can start Virtual-Velo with the one documented command, open it in a browser and land on Home, with a basic explanation and navigation to start a ride.
2. On the Journey map the user sees the preset markers (and their own location, if granted) and can pick a preset or click a road to start a ride.
3. Once a start is selected, the user can move forward and turn in Street View using on-screen buttons, keyboard arrows and panorama drag.
4. With the IoT device connected to the bike-trainer and configured with the laptop's address, each pedal event (`POST /forward`) moves the panorama forward, the same as the Forward button.
5. When the rider moves, by button or by bike-trainer, the left-side map moves the rider icon to the current position.
6. The ride view shows distance and elapsed time for the current ride.
7. After a browser refresh or app restart, the ride resumes at the last saved position.

## Decisions

Product and technical choices that shape the requirements, with the reason for each.

| #   | Topic                                                                                                                                                                             | Decision                                                                                                                                                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | **No `MAP_API_KEY`.**                                                                                                                                                             | The key is optional. The loader leaves out the `key` parameter when there is none. Without a key, Google renders maps and Street View darkened or colour-inverted with a watermark (see `docs/mockups/split-view-map.png`), so Home shows a notice. Agreed 2026-11-30.                                                                                       |
| C2  | **One command for a non-technical user.** Setting an env var differs on Mac, Linux and Windows (`export`, `set`, `$env:`).                                                        | The app runs in Maps development mode by default. Docs give `npm install` once, then `npm start` (`node index.js`, Node 22). `MAP_API_KEY` is read from the environment if set, but Home does not explain how to set it. A `.env` file (`node --env-file-if-exists=.env`, Node 22.9+) is deferred. Decided 2026-11-30.                                       |
| C3  | **Resume after refresh vs. the URL.** `/bike?lat=..&long=..` carries the start point; a refresh would reload it and lose progress.                                                | After every step the page rewrites its own URL with `history.replaceState` to the current `lat`, `long`, `heading`, so a refresh lands where the rider was. After an app restart, Home and Journey show **Continue last ride** built from `localStorage`. The URL always wins over `localStorage`, so picking a new start is never overridden.               |
| C4  | **Heading.**                                                                                                                                                                      | Store `{ lat, lng, heading }`. `/bike` accepts an optional `heading` (0 to 360); out of range or not a number is a 400.                                                                                                                                                                                                                                      |
| C5  | **Browser-to-server messages.** Nothing needs the rider's position on the server.                                                                                                 | The WebSocket is server-to-browser only, and the server ignores incoming messages. There is no `GET /locator`. Bring it back when a feature needs it (for example, group rides). Agreed 2026-11-30.                                                                                                                                                          |
| C6  | **Any device on the LAN can move the ride.** No auth on `POST /forward`, no origin check on the WebSocket; the server listens on all interfaces so the ESP8266 can reach it.      | Accepted. The OS asks to allow incoming connections the first time (macOS and Windows firewall); Home says so. On public Wi-Fi anyone on the network can send `POST /forward`.                                                                                                                                                                               |
| C7  | **The device's server address is compiled into the firmware** (`serverName` in `TrailblazerBikeESP8266.ino`), and the laptop's IP can change with DHCP.                           | Home shows the laptop's LAN address(es) and the full `/forward` URL, read from `os.networkInterfaces()`. Help text suggests a DHCP reservation on the router.                                                                                                                                                                                                |
| C8  | **Street View's own keyboard and click-to-go** cause double turns and moves that skip the step logic.                                                                             | `keyboardShortcuts: false`, `clickToGo: false`, `linksControl: false` on the panorama. The app handles arrow keys at the document level. Drag-to-look stays on.                                                                                                                                                                                              |
| C9  | **Pedal events can arrive faster than panoramas load** (about one a second at 60 to 90 rpm; `setPano` is async).                                                                  | One step in flight at a time, plus at most one queued step. Events past that are dropped. A step that gets no `position_changed` within 3 s is treated as finished.                                                                                                                                                                                          |
| C10 | **Dead ends.** With no Street View link ahead, a pedal stroke does nothing.                                                                                                       | Show a short notice on the panorama: "No road ahead. Turn to find one." It hides after the next successful step.                                                                                                                                                                                                                                             |
| C11 | **Elapsed time and distance.**                                                                                                                                                    | The clock starts on the first forward step of the page load, never pauses, and resets on page load. Distance is in kilometres, summed from step-to-step distances.                                                                                                                                                                                           |
| C12 | **Brand colours fail contrast for small text.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below WCAG AA 4.5:1. Sea Green and Marigold on white are below 2:1. | Brand colours are fills with the brand's text colour. Small text on light backgrounds uses the darkened ink tokens in [Colour tokens](#colour-tokens) (all 4.5:1 or better on white).                                                                                                                                                                        |
| C13 | **`google.maps.Marker` is deprecated** in favour of `AdvancedMarkerElement`, which needs a Map ID.                                                                                | Keep `google.maps.Marker`, so there is no Map ID to set up. Migrate later.                                                                                                                                                                                                                                                                                   |
| C14 | **Front-end logic needs tests.**                                                                                                                                                  | Pure functions live in `public/js/ride-logic.js` (no DOM, no Maps). `test.mjs` imports it and tests it with Vitest. Page behaviour is covered by Playwright against a fake Maps.                                                                                                                                                                             |
| C15 | **Several tabs or browsers on the Ride page.** `POST /forward` goes to every connected browser.                                                                                   | Accepted. Each tab keeps its own ride.                                                                                                                                                                                                                                                                                                                       |
| C16 | **`v-velo-logo.png` and the rider marker are the same image.**                                                                                                                    | Intentional. `v-velo-logo.png` (a 2x PNG of `rider-right.svg`) is used in the header and as the favicon; `rider-right.svg` and `rider-left.svg` for the rider marker only. The rider is a gender-neutral two-tone pictogram (Marigold rider, Sea Green bike, Midnight outline) so it reads on light and dark maps. Confirmed 2026-11-30, redrawn 2026-12-03. |

## Requirements

### Running the app

| ID  | Requirement                                                                                                                               | SC   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| R1  | `npm install` then `npm start` starts the server on `PORT` (default 3000) on Mac, Linux and Windows with Node 22 or later.                | 1    |
| R2  | The server reads `MAP_API_KEY` and `PORT` from the environment. No `.env` file (C2).                                                      | 1    |
| R3  | Without `MAP_API_KEY` the app runs, the map pages load Google Maps in development mode, and Home shows a notice explaining the watermark. | 1    |
| R4  | The server logs one line on start: the local URL and the LAN `/forward` URL(s).                                                           | 1, 4 |
| R5  | `npm test` runs `test.mjs` and needs nothing else running.                                                                                | —    |

### Home (`GET /`)

| ID  | Requirement                                                                                                         | SC  |
| --- | ------------------------------------------------------------------------------------------------------------------- | --- |
| R6  | Shows the logo, a one-line description, and a **Start a ride** button to Journey.                                   | 1   |
| R7  | Shows three setup steps side by side: set up the trainer, pick a start, ride.                                       | 1   |
| R8  | Shows the device address: each LAN IPv4 address as `http://<ip>:<port>/forward`, and a `curl -X POST` test command. | 4   |
| R9  | Shows **Continue last ride** when `localStorage` holds a valid last position.                                       | 7   |
| R10 | Has a short troubleshooting list and links (see [Home copy](#home-1)).                                              | 1   |

### Journey (`GET /start`)

| ID  | Requirement                                                                                                                                                                                                                                                         | SC   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| R11 | Shows a map with the three presets as numbered markers.                                                                                                                                                                                                             | 2    |
| R12 | On open, fits the bounds to all presets plus the user's location if geolocation is granted. If denied, unavailable or slower than 5 s, fits the presets only. The user's location shows as a distinct marker.                                                       | 2    |
| R13 | Clicking a preset opens a card with its name and a **Start ride** button.                                                                                                                                                                                           | 2    |
| R14 | Clicking the map checks Street View coverage within 50 m (`StreetViewService.getPanorama`, outdoor source). With coverage, a card offers **Start ride here**, using the snapped panorama position. Without, the card says "No Street View here. Try a road nearby." | 2    |
| R15 | A side panel lists the presets (clicking one pans to it and opens its card), shows **Continue last ride** if saved, and says "Or click any road on the map."                                                                                                        | 2, 7 |
| R16 | Start links open `/bike?lat=..&long=..` in the same tab.                                                                                                                                                                                                            | 2    |

### Ride (`GET /bike?lat=..&long=..[&heading=..]`)

| ID  | Requirement                                                                                                                                                                                                         | SC   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| R17 | The server answers 400 when `lat` is not a number in [-90, 90], `long` not in [-180, 180], or `heading`, if present, not in [0, 360].                                                                               | —    |
| R18 | Split view: navigation map on the left (one third), Street View panorama on the right (two thirds), filling the window below the header.                                                                            | 3    |
| R19 | **Forward** (button, Up arrow, or `POST /forward`) steps to the panorama link whose heading is closest to the current view heading, then faces along that link. Holding Up does not repeat; each press is one step. | 3, 4 |
| R20 | **Left** and **Right** (buttons, Left/Right arrows) turn the view 15 degrees. Holding a Left or Right arrow repeats. Dragging the panorama also turns.                                                              | 3    |
| R21 | Steps follow the one-in-flight, one-queued rule in C9.                                                                                                                                                              | 4    |
| R22 | At a dead end, show the notice in C10.                                                                                                                                                                              | 3, 4 |
| R23 | The rider marker follows every panorama position change, faces left or right to match the heading (`rider-left.svg` for headings 180 to 360, else `rider-right.svg`), and the map pans to keep it in view.          | 5    |
| R24 | A stats panel shows distance (km, 2 decimals) and elapsed time (`m:ss`, `h:mm:ss` past an hour), per C11.                                                                                                           | 6    |
| R25 | After each step: save `{ lat, lng, heading }` to `localStorage` and rewrite the URL, per C3. Heading changes from turning or dragging are saved too, debounced to 500 ms.                                           | 7    |
| R26 | When the WebSocket closes, reconnect with backoff (1 s, doubling, max 10 s). On-screen and keyboard controls keep working meanwhile.                                                                                | 4    |
| R27 | With no heading in the URL, face along the first link of the starting panorama.                                                                                                                                     | 3    |

### Device (`POST /forward`)

| ID  | Requirement                                                                                                                    | SC  |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | --- |
| R28 | Accepts any body (the firmware sends the text `forward`), sends `{"type":"forward"}` to every open WebSocket, and answers 204. | 4   |
| R29 | No auth, no rate limit (C6, C9).                                                                                               | 4   |

## Design

### Architecture

```mermaid
flowchart LR
  Trainer[Bike-trainer] --> ESP[ESP8266 NodeMCU]
  ESP -- "POST /forward" --> Server
  subgraph Laptop
    Server["Express + ws<br/>index.js"]
    subgraph Chrome
      Home["/ Home"]
      Journey["/start Journey"]
      Ride["/bike Ride"]
      LS[(localStorage)]
    end
  end
  Server -- "WebSocket {type: forward}" --> Ride
  Ride -- "save {lat,lng,heading}" --> LS
  LS -- "Continue last ride" --> Home
  LS -- "Continue last ride" --> Journey
  Journey & Ride -- "Maps JS API" --> Google[(Google Maps)]
```

### Forward step

```mermaid
sequenceDiagram
  participant D as ESP8266
  participant S as Server
  participant R as Ride page
  participant G as Street View
  D->>S: POST /forward
  S-->>D: 204
  S->>R: {"type":"forward"}
  R->>R: queue step (drop if one in flight and one queued)
  R->>G: getLinks(), pick closest to heading
  R->>G: setPano(link.pano), setPov(link.heading)
  G-->>R: position_changed
  R->>R: add distance, move marker, save position, replaceState
```

### Files

```text
README.md                   overview, rider quick start, device, known issues, dev commands, docs index
index.js                    server: routes, input checks, WebSocket, LAN addresses
test.mjs                    server tests + ride-logic tests (Vitest)
package.json                start, test, test:e2e, test:e2e:live, check, check:quick, format; deps: express 4, ejs 3, ws 8
playwright.config.js        projects: fake (fake Maps), live (real Maps)
vitest.config.mjs           unit test files, coverage scope and 70% thresholds
eslint.config.mjs           JS, Node and EJS (HTML + accessibility) rules, complexity 15
.prettierrc.json            Prettier style; .prettierignore skips vendor files and mockups
tsconfig.json               tsc --checkJs, strict, no emit
/.github/workflows/ci.yml   CI: gitleaks first, then npm run check on every push
lefthook.yml                pre-commit: format staged files, then lint, types, gitleaks on staged changes
.claude/hooks/              Claude Code hooks: check:quick on stop (blocks once), block edits to .env
.gitleaks.toml              default gitleaks rules; allows .env and generated or installed files
types/globals.d.ts          Window globals the page modules use
e2e/globals.d.ts            Window globals and fake Maps types for the e2e suite
e2e/fake-maps.js            fake Google Maps for offline e2e
e2e/fixtures.js
e2e/home.spec.js, journey.spec.js, ride.spec.js, live.spec.js
views/partials/head.ejs     <head>: charset, icon, Pico, fonts and app CSS; each page sets its own viewport and <title>
views/partials/header.ejs   logo, nav
views/pages/home.ejs
views/pages/journey.ejs
views/pages/ride.ejs
public/js/maps-loader.js    loads Maps JS (optional key, libraries=geometry)
public/js/ride-logic.js     pure functions, no DOM, no Maps
public/js/last-position.js  read/write localStorage, describe the saved position
public/js/home.js
public/js/journey.js
public/js/ride.js
public/js/presets.js        the three presets
public/js/package.json      "type": "module", so Node tooling reads the page modules as ES modules
public/bike-rest.jpg        owner-provided photo for the Home hero card
public/stylesheets/fonts.css
public/stylesheets/brand.css   tokens + Pico overrides
public/stylesheets/app.css     layout per page; keeps Pico button styles off Google Maps markers and controls
public/vendor/pico.min.css  self-hosted, classless-off, version pinned
```

Page names are `home`, `journey`, `ride` (the POC used `index`, `startmap`, `bikemap`). URLs are `/`, `/start`, `/bike`, as in the POC, so existing bookmarks and the firmware keep working.

### Server (`index.js`)

| Route           | Behaviour                                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`         | Render `home` with `data-lan-urls` (JSON array of `/forward` URLs) and `data-has-key`.                                                          |
| `GET /start`    | Render `journey` with `data-maps-key`.                                                                                                          |
| `GET /bike`     | Validate `lat`, `long`, optional `heading` (R17). Render `ride` with `data-maps-key`, `data-lat`, `data-lng`, `data-heading` (empty if absent). |
| `POST /forward` | R28.                                                                                                                                            |
| static          | `public/`.                                                                                                                                      |

- Input checks use `parseNumberInRange(value, min, max)` (generalised from the POC's `parseCoordinate`).
- LAN addresses: non-internal IPv4 entries from `os.networkInterfaces()`, computed per request (cheap, and picks up network changes).
- Exports `start(port)` and `parseNumberInRange`, so `test.mjs` can start the server on its own port.
- WebSocket: `new WebSocketServer({ server })` from `ws` 8. No message handler (C5). Broadcast with `JSON.stringify({ type: 'forward' })` to clients whose `readyState` is `OPEN`.

### Client modules

**`maps-loader.js`**: `loadGoogleMaps(apiKey)` adds the script tag with `key` only when set and `libraries=geometry`; resolves once if called twice.

**`ride-logic.js`** (pure, unit-tested):

| Function                           | Purpose                                                                 |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `headingDelta(a, b)`               | Smallest angle between two headings, 0 to 180.                          |
| `normalizeHeading(h)`              | Wrap to [0, 360).                                                       |
| `pickNextLink(links, heading)`     | Link with the smallest `headingDelta`, or `null` when none.             |
| `turn(heading, degrees)`           | `normalizeHeading(heading + degrees)`.                                  |
| `riderImageFor(heading)`           | Left or right rider image (R23).                                        |
| `formatDistance(metres)`           | `"1.23 km"`.                                                            |
| `formatElapsed(ms)`                | `"4:05"`, `"1:04:05"`.                                                  |
| `formatCoordinates(lat, lng)`      | `"34.48357, 134.19903"` (5 decimals); shared by Home, Journey and Ride. |
| `parseLastPosition(json)`          | Return `{ lat, lng, heading }` or `null` for anything invalid.          |
| `rideUrl({ lat, lng, heading })`   | `/bike?lat=..&long=..[&heading=..]`.                                    |
| `createStepQueue(step, timeoutMs)` | One in flight, one queued (C9).                                         |

**`last-position.js`**: `localStorage` key `virtualVelo.lastPosition`, value `{"lat":..,"lng":..,"heading":..}`. `readLastPosition()`, `saveLastPosition(position)`; `describePosition(position)` gives the coordinates and heading text for Continue cards. The POC keys `currentlat` and `currentlong` are not read.

**`ride.js`**:

- Panorama options: `position`, `pov: { heading, pitch: 0 }`, `zoom: 1`, `keyboardShortcuts: false`, `clickToGo: false`, `linksControl: false`, `addressControl: true`, `motionTracking: false`, `fullscreenControl: false`.
- Map options: `zoom: 16`, `streetViewControl: false`, `mapTypeControl: false`, `fullscreenControl: false`, zoom control right-centre.
- Distance: on `position_changed` after a step, add `google.maps.geometry.spherical.computeDistanceBetween(previous, current)`. The first position of the page load adds nothing.
- Timer: `setInterval` at 1 s updates the display from `Date.now() - startedAt`, after the first step.
- Keyboard: `keydown` on `document`, ignored when focus is in a text input. Up = forward (key repeat ignored), Left/Right = turn. `preventDefault` to stop page scroll.

**`journey.js`**: presets from `presets.js`; geolocation via `navigator.geolocation.getCurrentPosition` with a 5 s timeout; one shared `InfoWindow`; card HTML built with DOM APIs and `textContent` (no string-built HTML with coordinates).

### Presets

| #   | Name               | Lat         | Long         |
| --- | ------------------ | ----------- | ------------ |
| 1   | Shodoshima Tonosho | `34.483568` | `134.199027` |
| 2   | Nakayama Terrace   | `34.502892` | `134.238773` |
| 3   | Shodo Furusatomura | `34.469356` | `134.238321` |

All three are on Shodoshima, Kagawa, Japan. Preset 1, Shodoshima Tonosho, is the default start: the Journey map centres on it before fitting the bounds, and the e2e fake Maps road starts there. They replace the POC presets in Sanuki and Takamatsu. The Journey layout allows 3 to 5.

## Visual design

Follows `docs/BRAND.md`. Light mode only, desktop and laptop widths (1280 px and up is the design target; nothing breaks down to 1024 px).

### Chosen mockup

**Mockup B, Docked** (`docs/mockups/mockup-b-docked.html`, `.png`), chosen 2026-11-30 because it matches the owner's vision for the design. The Home and Journey sections below follow it.

- Home: the mini map in the hero card is replaced by the owner's own photo (`public/bike-rest.jpg`, 1048 × 767), shown uncropped. See `docs/mockups/mockup-b-docked-photo.html`, `.png`.
- Journey: the docked sidebar has room for more items later (more presets, search, filters) without redoing the layout.
- Mockups A (`mockup-a-classic`) and C (`mockup-c-map-first`) are kept in `docs/mockups/` for reference only.

### Colour tokens

Defined in `brand.css` as CSS custom properties, then mapped onto Pico's variables (`--pico-primary-background`, `--pico-color`, and so on) so Pico components pick up the brand.

| Token                | Value              | Use                                             | Contrast                            |
| -------------------- | ------------------ | ----------------------------------------------- | ----------------------------------- |
| `--vv-page`          | `#F0F4F5`          | page background                                 |                                     |
| `--vv-panel`         | `#FFFFFF`          | panels, cards, header                           |                                     |
| `--vv-ink`           | `#073B4C` Midnight | body text, headings                             | 10.9:1 on page                      |
| `--vv-sea-green`     | `#06D6A0`          | primary button fill, active nav, step 1         | Midnight on it 6.4:1                |
| `--vv-marigold`      | `#FFC145`          | step 2, notices                                 | Midnight on it 7.5:1                |
| `--vv-coral`         | `#F78C6B`          | step 3                                          | Midnight on it 5.1:1                |
| `--vv-cerulean`      | `#118AB2`          | info fills, links on large text                 | white on it 3.96:1, large text only |
| `--vv-raspberry`     | `#EF476F`          | alert fills, dead-end notice                    | white on it 3.62:1, large text only |
| `--vv-sea-green-ink` | `#037A5A`          | small Sea Green text on white                   | 5.3:1                               |
| `--vv-marigold-ink`  | `#8A5D00`          | small Marigold text on white                    | 5.8:1                               |
| `--vv-cerulean-ink`  | `#0E7396`          | links, small info text                          | 5.4:1                               |
| `--vv-raspberry-ink` | `#C9244D`          | small alert text, or alert fill with white text | 5.5:1                               |

The darkened values are this spec's proposal for BRAND.md's "darken them for small text" rule.

### Type

| Use                                | Font             | Size / weight                         |
| ---------------------------------- | ---------------- | ------------------------------------- |
| Body, labels, buttons              | Instrument Sans  | 16 px / 400, buttons 600              |
| Headings                           | Instrument Sans  | h1 40 px / 600, h2 24 px / 600        |
| Tagline on Home                    | Instrument Serif | 28 px / 400 italic                    |
| Stats, coordinates, URLs, commands | JetBrains Mono   | stats 28 px / 500, inline 14 px / 400 |

`fonts.css` declares the six `@font-face` rules from `public/vendor/fonts/` with `font-display: swap` and the fallback stacks from `TECH_STACK.md`.

### Surfaces and shape

- Panels and cards: white, `border-radius: 12px`, no border, a soft shadow (`0 1px 3px rgb(7 59 76 / 0.08)`). No one-edge borders, no rule line under the header.
- Buttons: `border-radius: 8px`. Primary = Sea Green fill, Midnight text. Secondary = white fill, Midnight text.
- Overlays on the map and panorama use the same white panel style so they read as one system.
- No gradients.

### Header (all pages)

White panel bar, full width, 64 px tall: logo (32 px) and the word "Virtual-Velo" on the left; nav on the right: **Home**, **Journey**. Active item is a Sea Green pill with Midnight text.

### Home

```text
+--------------------------------------------------------------+
| [logo] Virtual-Velo                         [Home] [Journey] |
+--------------------------------------------------------------+
|                                  +--hero card--------------+ |
|  Ride anywhere from home.        |                         | |
|  (Instrument Serif)              |      owner's photo      | |
|  Pedal your home trainer and     |                         | |
|  roll through Street View,       +-------------------------+ |
|  anywhere in the world.  (h1)    | Your last ride          | |
|  [ Start a ride ]                | 34.48357, 134.19903     | |
|                                  | heading 72  [Continue..]| |
|                                  +-------------------------+ |
|  +--one panel---------------------------------------------+  |
|  | (1) Set up your  --  (2) Pick a  --  (3) Ride          |  |
|  |     trainer           start                            |  |
|  +--------------------------------------------------------+  |
|  +--Address for your sensor board-+  +--Troubleshooting--+  |
|  | http://192.168.1.20:3000/fwd [Copy] | > Pedalling ...  |  |
|  | http://10.0.0.14:3000/fwd   [Copy] | > The address .. |  |
|  | Test without the board          |  | > The view ...    |  |
|  | [ curl -X POST ... ] (dark)     |  | links: key, board, |  |
|  +---------------------------------+  | Node.js           |  |
|                                       +-------------------+  |
+--------------------------------------------------------------+
```

- Hero: two columns, text left (about 55%), hero card right. The tagline sits above the h1 in Instrument Serif, Sea Green ink. Only **Start a ride** sits under the text.
- Hero card: white panel, photo on top filling the card width (full card width at its natural aspect ratio, about 383 px tall at 1280 px, uncropped, rounded top corners), then a **Your last ride** row (an h2, sized like the step titles) with the coordinates and heading in mono and a primary **Continue last ride** button. With no valid last position (R9), the card shows the photo only.
- Steps: one white panel holding the three steps in a row, joined by short Sea Mist connector lines. Each step has a number badge in Sea Green, Marigold, Coral, in that order, per the brand rule for three things side by side. The panel is headed by a visually hidden h2 **How to start**, so the step titles (h3) follow an h2 for screen readers.
- Address panel: one row per LAN address on a page-coloured fill, mono URL and a **Copy** button (`navigator.clipboard.writeText`). Under it, "Test without the board" and the `curl` command in a Midnight block with Sea Mist mono text.
- No-key notice (R3): not in mockup B. It goes full width between the hero and the steps panel, as a soft Marigold tint (`#FFF3D6`) rounded panel with a Marigold `!` badge, as in mockup A.
- Troubleshooting panel: each item is a `<details>` with the question as `<summary>`, the first one open. The three links sit in a row at the bottom of this panel.

### Journey

```text
+--------------------------------------------------------------+
| header                                                       |
+--------------------------------------------------------------+
+--sidebar 360px-----+-----------------------------------------+
| Pick a start       |                  [legend: start, you]   |
| Suggested places   |                                         |
| in Kagawa, Japan.  |         (1) (2) (3) markers             |
| +--1 Tonosho-----+ |         (o) your location               |
| | 34.48357, ...  | |                                         |
| +----------------+ |      +--card------------+               |
| +--2 Nakayama----+ |      | Street View found|               |
| +--3 Furusato----+ |      | 34.48812, ...    |               |
| +--Continue last-+ |      | [Start ride here]|               |
| | ride [Continue]| |      +--------v---------+               |
| +----------------+ |               .  dropped pin            |
| (+) Or click any   |                                  [+][-] |
|     road on map.   |                                         |
+--------------------+-----------------------------------------+
```

- Sidebar: white, docked, full height below the header, 360 px wide, scrolls on its own if it outgrows the window. Sections stack top to bottom, so new ones can be added later without changing the layout.
- Preset entries: page-coloured rounded cards with a Sea Green number badge, the name, and the coordinates in mono (5 decimals). Clicking one pans to it and opens its card (R15).
- Continue card: Cerulean tint (`#E2F3F8`), saved coordinates and heading in mono, primary **Continue** button. Hidden with no valid last position.
- Map: fills the rest of the width. Legend panel top right ("Suggested start", "You are here"). Zoom control bottom right.
- Preset markers: Sea Green teardrop pin with white outline, Midnight number label. User location: Cerulean dot with white ring and a soft halo. Dropped pin: small Midnight dot with white ring.
- Map cards (preset, dropped pin, no coverage) use the white panel style with a pointer. Coordinates in mono.

### Ride

```text
+--------------------------------------------------------------+
| header                                                       |
+------------------+-------------------------------------------+
| +--stats-------+ |                                           |
| | Distance     | |                                           |
| | 1.23 km      | |          Street View panorama             |
| | Time  4:05   | |                                           |
| +--------------+ |   [No road ahead. Turn to find one.]      |
|                  |                                           |
|   map + rider    |                                           |
|                  |         +--controls--------------+        |
|                  |         |  [ < ]  [ Forward ]  [ > ] |     |
|                  |         +------------------------+        |
+------------------+-------------------------------------------+
```

- Controls: 56 px tall, Forward is primary, Left and Right are secondary. `aria-label`s: "Turn left", "Forward", "Turn right".
- Stats numbers in JetBrains Mono, labels in Instrument Sans.
- Dead-end notice: Raspberry-ink fill, white text, centred top of the panorama, `role="status"`.

### Copy

Plain English, short, no exclamation marks.

#### Home

- Tagline (Instrument Serif): "Ride anywhere from home."
- h1: "Pedal your home trainer and roll through Street View, anywhere in the world."
- Hero card: **Your last ride**, then the coordinates and "heading 72°" style text.
- Step 1, **Set up your trainer**: "Connect the sensor board to your trainer and set it to the address below. Keep this computer and the board on the same Wi-Fi."
- Step 2, **Pick a start**: "Choose one of the suggested places, or click any road on the map."
- Step 3, **Ride**: "Pedal to move forward. Use the arrow keys or drag the view to turn."
- Device address panel title: **Address for your sensor board**. Under it: "Set this in the board's code, then restart the board." Above the command: "Test without the board".
- No-key notice: "No Google Maps key is set, so maps show a 'for development purposes only' watermark."
- Troubleshooting:
  - "Pedalling does nothing: check the board and this computer are on the same Wi-Fi, and allow incoming connections if your computer asks."
  - "The address changed: your router gave this computer a new address. Update the board, or reserve the address in your router settings."
  - "The view doesn't move on a road: there may be no Street View there. Turn, or pick another start."
- Links: Get a Google Maps API key; Sensor board code (`trailblazer-bike-esp8266`); Install Node.js.

#### Journey

- Sidebar: **Pick a start**, "Suggested places in Kagawa, Japan.", **Continue last ride** with a **Continue** button, "Or click any road on the map."
- Legend: "Suggested start", "You are here".
- Dropped pin with coverage: **Street View found**, coordinates, **Start ride here**. Without: "No Street View here. Try a road nearby." (R14).

## Testing

| Suite           | Command                 | Scope                                                                                                                                                                                                                                                   |
| --------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit and server | `npm test`              | `test.mjs`: Vitest, `node:assert`, `ws` client, with V8 coverage of `index.js` and `ride-logic.js` (fails under 70%). Starts the server on a free port.                                                                                                 |
| E2E, fake Maps  | `npm run test:e2e`      | Playwright with a fake Maps (`e2e/fake-maps.js`, `fixtures.js`) and `home`, `journey`, `ride` specs. Offline. Fixed port 3107, or `E2E_PORT`. Specs that send `POST /forward` start their own server, since one pedal event moves every open Ride page. |
| E2E, live       | `npm run test:e2e:live` | One smoke test (`e2e/live.spec.js`) against real Google Maps with no key. Needs internet.                                                                                                                                                               |

`npm test` cases:

| Area            | Cases                                                                                                                                                                                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes          | `GET /`, `/start` return 200 and HTML; `GET /bike` valid returns 200 with `data-lat`, `data-lng`.                                                                                                                                                                                                                                                  |
| Input checks    | `/bike` 400 for missing, empty, non-numeric, out-of-range `lat`/`long`; `heading` absent ok, 0 and 360 ok, -1, 361, `abc` 400.                                                                                                                                                                                                                     |
| Forward         | `POST /forward` returns 204; two WebSocket clients each receive `{"type":"forward"}`; works with no clients connected; a client sending garbage does not crash the server.                                                                                                                                                                         |
| No key          | With `MAP_API_KEY` unset, `/start` and `/bike` return 200.                                                                                                                                                                                                                                                                                         |
| `ride-logic.js` | `headingDelta` wrap-around (350 vs 10 = 20); `pickNextLink` picks closest and returns `null` for empty; `turn` wraps; `riderImageFor` at 0, 179, 180, 359; `formatElapsed` at 0, 59 s, 1 h; `parseLastPosition` rejects bad JSON, missing fields, out-of-range values; `rideUrl`; step queue drops the third event and releases after the timeout. |

### Checks

`npm run check` runs, in order, and fails on the first failure: `prettier --check`, `eslint`, `tsc`, `gitleaks` (git history, then the working tree), `npm test` and `npm run test:e2e`. `npm run check:quick` is the same without the e2e tests. `npm run format` rewrites formatting (Prettier, plus `eslint --fix` on the EJS templates, which Prettier does not format).

| Check    | Rules                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prettier | Print width 120, single quotes. Skips `public/vendor/`, `docs/mockups/`.                                                                                                                                                                                                                                                                                                                                                                                        |
| ESLint   | `@eslint/js` recommended and `complexity` 15 on all JS; `eslint-plugin-n` recommended on `index.js`, config files, `test.mjs` and `e2e/`; browser globals on `public/js/`; `@html-eslint` recommended plus its accessibility rules on `views/`, 2-space indent. In `e2e/` only: empty object patterns are allowed as parameters (Playwright fixtures need them) and `localStorage` and `navigator` are not flagged as Node built-ins (they run in the browser). |
| tsc      | `checkJs`, `strict`, types from JSDoc, `@types/node`, `@types/express`, `@types/ws`, `@types/google.maps`.                                                                                                                                                                                                                                                                                                                                                      |
| gitleaks | Default rules. Allows `.env` (git-ignored local secrets), `.git/`, `node_modules/`, `coverage/`, `test-results/`, `playwright-report/`.                                                                                                                                                                                                                                                                                                                         |
| Coverage | Lines, statements, functions and branches each at least 70%, over `index.js` and `public/js/ride-logic.js`. The DOM and Maps page modules are covered by the e2e suite.                                                                                                                                                                                                                                                                                         |

Hooks:

| Hook                     | When                                         | What                                                                                                                                                                                                            |
| ------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| lefthook `pre-commit`    | `git commit`                                 | Prettier on the staged files (and `eslint --fix` on staged EJS), re-staged; then `npm run lint`, `npm run typecheck`, `gitleaks git --pre-commit --staged`. No tests. Installed by `npm install` (`prepare`).   |
| Claude Code `Stop`       | the agent finishes a turn                    | `.claude/hooks/check-on-stop.sh` runs `npm run check:quick`; on failure it blocks the stop and sends the last 60 lines back. When `stop_hook_active` is set (it already blocked once) it lets the stop through. |
| Claude Code `PreToolUse` | `Edit`, `MultiEdit`, `Write`, `NotebookEdit` | `.claude/hooks/protect-env.sh` blocks any file named `.env`. Shell commands are not covered; the `Read(./.env)` deny rule also blocks file-tool writes.                                                         |

CI (`.github/workflows/ci.yml`): one job, `check`, runs on every push to any branch on `ubuntu-latest`. It installs gitleaks 8.30.1 and scans the full history and the working tree first, so a leaked secret fails the run before anything else is installed. It then sets up Node 22, runs `npm ci` and runs `npm run check` against the runner's Google Chrome (`PLAYWRIGHT_CHROME_CHANNEL=chrome`), so no Playwright browser download is needed. With `CI` set, Playwright also writes an HTML report to `playwright-report/`, which is uploaded as an artifact when the job fails. The workflow uses no secrets.

Manual checks in Chrome, per success criterion, are recorded in `docs/STATUS.md`.

## Acceptance

| SC                                          | Covered by             |
| ------------------------------------------- | ---------------------- |
| 1 Start with one command, land on Home      | R1 to R6, R10          |
| 2 Presets, own location, pick or drop a pin | R11 to R16             |
| 3 Forward and turn by buttons, keys, drag   | R18 to R20, R22, R27   |
| 4 Pedal event moves forward                 | R8, R19, R21, R26, R28 |
| 5 Rider icon follows position               | R23                    |
| 6 Distance and elapsed time                 | R24                    |
| 7 Resume after refresh or restart           | R9, R15, R25           |

## Open questions

- Pedal-to-movement latency target, if any. Measured on localhost: about 150 ms per step (`docs/STATUS.md`).
- Sign-in and user registration will need database and credential storage.
- Several people sharing ride data, and a record of places visited on a virtual tour.
