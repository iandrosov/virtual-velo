# Intent: create README

## Problem

There is no README.md file for this project yet to give an overview of what this app is and instructions on how to use it.

## Proposed outcome

Create a project README.md file based on the existing documentation in the docs folder: `docs/spec.md`, `docs/TECH_STACK.md`, `docs/changes/mvp/intent.md`.
Add several sections: Overview, Tech Stack, Installation or Setup instructions, Design & Architecture, Known issues, and other sections as needed to explain this app.
Include the image `mockup-b-docked.png` and other .png files from the `docs/mockups` folder as needed to show the UI in the overview section and explanation. Include some technical details on how to start and run this app, and what dependencies must be installed. Provide a link to and mention the ESP8266 device and its code repo https://github.com/iandrosov/trailblazer-bike-esp8266.

## Decisions

- Images: `docs/mockups/mockup-b-docked.png` for the overview, plus `start-journey-map.png` (Journey) and `split-view-map.png` (Ride). The other mockups (a-classic, b-docked-photo, c-map-first) were not chosen and stay out of the README.
- Audience: riders first (quickstart: install, start, ride), then a short Development section covering `npm run check`, tests and links to `docs/spec.md`, `docs/STATUS.md`, `docs/STANDARDS.md` and `docs/changes/`.

## Constraints

- The README should be an easy quick start for anyone to start using the app.
- Clear and simple wording.
- The README should not be extremely long.
- Reference or point to existing .md documents like `plan.md`, `spec.md`, etc.

## Not in this change

- Details on setting up and building the ESP8266 device and its connectivity.

## Success criteria

1. A complete README.md file that gives a user a quick start.
