# Virtual-Velo

<img src="public/v-velo-logo.png" alt="Virtual-Velo logo" width="96">

Ride anywhere from home. Pedal your home trainer and roll through Google Street View, anywhere in the world.

## Overview

Bike touring is a great way to see the world, but many people can't do it because of age, health, weather or travel limits. Virtual-Velo lets anyone with a stationary bike-trainer ride real roads from home. You pick a start point on a map, then each pedal stroke moves you forward in Street View. You steer with the arrow keys or by dragging the view.

This project demonstrates the phases of the [AI-native SDLC Playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) by [Anthropic](https://www.anthropic.com/). Each phase (Plan, Design, Build, Test, Deploy, Maintain) is documented with intent, specs and status, tracking the MVP and future improvements.

The app runs on your own computer and opens in Chrome. A small sensor board on the trainer tells the app each time you pedal. Without the board, you can ride with the keyboard.

![Home and Journey design (mockup B)](docs/mockups/mockup-b-docked-photo.png)

_Home and Journey pages as designed (mockup B)._

## Quick start

You need:

- [Node.js](https://nodejs.org/) 22 or later (includes npm)
- The latest Chrome on a desktop or laptop
- An internet connection (for Google Maps)
- Optional: a [Google Maps API key](https://developers.google.com/maps/documentation/javascript/get-api-key)

Install and start:

```bash
git clone https://github.com/iandrosov/virtual-velo.git
cd virtual-velo
npm install
npm start
```

Open <http://localhost:3000>. The terminal shows one line with the local URL and the address for your sensor board.

To use a Maps API key or another port, set environment variables when you start. There is no `.env` file.

```bash
# macOS / Linux
MAP_API_KEY=your-key PORT=3000 npm start
```

```powershell
# Windows PowerShell
$env:MAP_API_KEY="your-key"; $env:PORT="3000"; npm start
```

Without a key, the app still works, but maps are darkened and show a "for development purposes only" watermark.

## Riding

1. **Home** (`/`): how to set up the trainer, the sensor board address, and help with problems.
2. **Journey** (`/start`): pick a suggested start in Kagawa, Japan, continue your last ride, or click any road on the map.
3. **Ride** (`/bike`): a map with your rider on the left and the Street View panorama on the right, with distance and time for this ride.

| Action        | How                                                                 |
| ------------- | ------------------------------------------------------------------- |
| Move forward  | Pedal, the Forward button, or the Up arrow                          |
| Turn          | Left and Right buttons, the Left and Right arrows, or drag the view |
| Resume a ride | Refresh or restart; the last position is kept in the browser        |

Your last position (latitude, longitude, heading) is saved in the browser's `localStorage`. Distance and time start again on each ride.

![Journey map from the prototype](docs/mockups/start-journey-map.png)

_Journey map with the suggested starts, from the `trailblazer-bike-web` prototype, without a Maps key._

![Ride view from the prototype](docs/mockups/split-view-map.png)

_Ride view: map on the left, Street View on the right. From the prototype, without a Google Maps API key, so the maps are darkened and watermarked._

![Ride view prototype test](docs/mockups/ride-view.png)

_Ride view: Street View with a Google Maps API key, showing the actual images._

![Complete setup view](docs/mockups/home-setup.png)

_Setup: A complete setup with bike-trainer during prototype testing._

![Simple fitness bike](docs/mockups/bike-fitness.png)

_Fitness bike: The simple bike can be used with this setup._

[Example: Comfortabike 4922 Model AFBX4922](https://alinco.co.jp/fitness/catalog/pdf/?category=fitnessbike)

## Bike-trainer device

The sensor board is an ESP8266 NodeMCU fitted to the trainer. On each pedal stroke it sends `POST /forward` to the app over your local network. The app then moves the Ride view forward, the same as the Forward button.

- Firmware and build: [trailblazer-bike-esp8266](https://github.com/iandrosov/trailblazer-bike-esp8266).
- Set the board to the address shown in the terminal and on Home, for example `http://192.168.1.20:3000/forward`.
- Keep the computer and the board on the same Wi-Fi.

Test without the board:

```bash
curl -X POST http://localhost:3000/forward
```

## Tech stack

| Part      | Choice                                                     |
| --------- | ---------------------------------------------------------- |
| Server    | Node.js 22, Express 4, `ws` 8 (WebSocket), `index.js`      |
| Pages     | EJS templates in `views/`, served by the server            |
| Front end | Plain JavaScript ES modules in `public/js/`, no build step |
| Styles    | Pico CSS and brand fonts, self-hosted in `public/vendor/`  |
| Maps      | Google Maps JavaScript API (map and Street View)           |
| Storage   | Browser `localStorage` only, no database                   |
| Tests     | Vitest (unit and server), Playwright (end-to-end)          |

Details: [docs/TECH_STACK.md](docs/TECH_STACK.md).

## Design and architecture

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

- The board sends `POST /forward`; the server answers 204 and sends `{"type":"forward"}` over the WebSocket to every open Ride page.
- The Ride page steps to the Street View link closest to your heading, moves the rider on the map, and saves the position.
- The server checks the `lat`, `long` and `heading` on `/bike` and answers 400 if they are out of range.

Full design: [docs/spec.md](docs/spec.md) (Design, Visual design). Look and feel: [docs/BRAND.md](docs/BRAND.md).

## Known issues and limits

- **No Maps key:** maps are darkened with a watermark, and the browser console shows `NoApiKeys`, `ApiProjectMapError` and a `google.maps.Marker` deprecation warning. This is expected.
- **Browsers:** latest Chrome desktop only. No Safari, Firefox or mobile layout.
- **No device security:** anyone on your network can send `POST /forward`. There is no pairing and no connection indicator.
- **One user, local only:** no sign-in, saved rides or route history.
- **No Street View:** on some roads the view can't move. Turn, or pick another start.
- **Not yet tested by hand:** Windows, and a real ESP8266 sending from another device on the network (see [docs/STATUS.md](docs/STATUS.md)).

## Development

[gitleaks](https://github.com/gitleaks/gitleaks) must be installed for the full check (for example `brew install gitleaks`). `npm install` also sets up a lefthook pre-commit hook. Run `npx playwright install chromium` once before the e2e tests.

| Command                 | What it does                                                              |
| ----------------------- | ------------------------------------------------------------------------- |
| `npm run check`         | Formatting, lint, types, secrets, unit tests (70% coverage) and e2e tests |
| `npm run check:quick`   | The same without the e2e tests                                            |
| `npm run format`        | Fix formatting                                                            |
| `npm test`              | Unit and server tests                                                     |
| `npm run test:e2e`      | End-to-end tests with a fake Google Maps                                  |
| `npm run test:e2e:live` | One smoke test against real Google Maps                                   |

Before you change anything, read [AGENTS.md](AGENTS.md).

## Docs

| File                                     | What's in it                                              |
| ---------------------------------------- | --------------------------------------------------------- |
| [docs/spec.md](docs/spec.md)             | What the product is and does today. Start here            |
| [docs/STATUS.md](docs/STATUS.md)         | What's done so far, with test results                     |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | The stack and commands                                    |
| [docs/BRAND.md](docs/BRAND.md)           | Fonts, colours and tone                                   |
| [docs/STANDARDS.md](docs/STANDARDS.md)   | Coding standards                                          |
| [docs/REVIEW.md](docs/REVIEW.md)         | What to check in review                                   |
| [docs/IMPROVE.md](docs/IMPROVE.md)       | How to improve the harness                                |
| [docs/changes/](docs/changes/)           | One folder per change, with its `intent.md` and `plan.md` |
| [docs/mockups/](docs/mockups/)           | Design mockups and prototype screenshots                  |
