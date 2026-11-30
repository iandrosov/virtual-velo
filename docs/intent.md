# Intent: the Virtual-Velo MVP

## Problem

Bicycle touring is a popular way to travel and explore the world. However, it is mainly available to younger and fit individuals who can manage difficult trails and changing weather. The COVID-19 pandemic restricted travel within and across borders. With an aging population and conditions that limit mobility and physical strength, such travel is not possible for many people.

## Proposed Outcome

Virtual-Velo is a virtual physical-wellness platform that enables anyone to virtually visit places anywhere in the world while biking. Anyone can ride around the globe with this simple app, visit places, have fun and get movement for health and wellness while at it.
Using Google Maps Street View and a simple stationary bike-trainer connected to a computer, one can pedal to move through routes and explore the views as if riding on real roads.

## Users

The MVP targets a general home-trainer user: someone with a stationary bike-trainer at home who wants a scenic ride. Standard desktop UI density is fine; no special accessibility tuning beyond sensible defaults.

The MVP is single-user and runs on the rider's own computer.

### Sections

- **Home**, the landing page: where users start. Simple design with basic information about the app, instructions for setting up the bike-trainer device and starting a ride, and useful links and help on setup and troubleshooting. Registration and login are not in the MVP.
- **Journey**, starting a journey: a map showing 3-5 preset start markers. The presets are the locations already selected in the `trailblazer-bike-web` POC and migrated with its code. On open, the map fits all preset markers plus the user's location if the browser grants geolocation; if geolocation is denied or unavailable, it fits the preset markers only. The user can pick a preset or move around the map and drop a pin on any visible road to start a ride.
- **Ride**, once a ride starts: a split page with a navigation map on the left and a larger Street View panorama on the right. The navigation map shows a rider icon at the current position and moves it as the panorama moves. The ride view shows distance and elapsed time for the current ride.

### Riding and steering

- Each forward event (an on-screen button, keyboard arrow, or a pedal stroke from the device) steps the panorama to the next Street View link closest to the current heading.
- The rider steers by dragging the panorama, or with on-screen left/right/forward buttons and keyboard arrow keys.
- The device sends `POST /forward` to the app over the local network. No authentication in the MVP; any client on the LAN can send events. There is no device connection indicator; the movement itself is the feedback.

### Look and feel

The look follows Virtual-Velo's brand guidelines in `docs/BRAND.md`, which take priority over any general design guidance. The logo is `public/v-velo-logo.png`; the other PNGs in `public/` are brand imagery. The MVP is light mode, designed for a laptop or desktop screen.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs an internet connection to use maps.
- Supported browser: latest Chrome desktop. Safari and Firefox come later.
- Runs locally only.
- The app requires a Google Maps API key to fully function. Without `MAP_API_KEY` the app still runs and loads Google Maps in development mode, showing Google's "for development purposes only" watermark.
- Persistence is limited to the last ride position (lat, long, heading), stored in the browser's `localStorage`, so a ride resumes after a browser refresh or app restart. Distance and elapsed time are not persisted.
- Not in the MVP: sign-in, user accounts or several users; saving rides; saving and displaying past route maps; group rides; importing or exporting data; device authentication or pairing.

## Success criteria

1. Someone non-technical can start Virtual-Velo with the one documented command, open it in a browser and land on the Home view, with a basic explanation and navigation to start a ride.
2. On the Journey map the user sees the preset markers (and their own location, if granted) and can intuitively pick a preset or drop a pin on a road to start a ride.
3. Once a start location is selected, the user can move forward and turn in Street View using on-screen buttons, keyboard arrows and panorama drag.
4. With the IoT device connected to the bike-trainer and configured with the laptop's address, each pedal event (`POST /forward`) moves the panorama forward, the same as the forward button.
5. When the rider moves, by button or by bike-trainer, the left-side map moves the rider icon to the current position on the trail.
6. The ride view shows distance and elapsed time for the current ride.
7. After a browser refresh or app restart, the ride resumes at the last saved position.

## Open questions

- Pedal-to-movement latency target, if any.
- Sign-in and user registration will need database and credential storage.
- Several people sharing ride data, and a record of places visited on a virtual tour, are for a later intent.
