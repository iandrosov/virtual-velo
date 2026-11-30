import { loadGoogleMaps } from './maps-loader.js';
import { saveLastPosition } from './last-position.js';
import {
  createStepQueue, formatDistance, formatElapsed, normalizeHeading, pickNextLink, rideUrl, riderImageFor, turn,
} from './ride-logic.js';

const STEP_TIMEOUT_MS = 3000;
const TURN_DEGREES = 15;
const SAVE_DEBOUNCE_MS = 500;
const CLOCK_TICK_MS = 1000;
const RECONNECT_FIRST_MS = 1000;
const RECONNECT_MAX_MS = 10000;

function readStart() {
  const { lat, lng, heading } = document.body.dataset;
  return {
    position: { lat: Number(lat), lng: Number(lng) },
    heading: heading === '' ? null : Number(heading),
  };
}

function debounce(action, waitMs) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(action, waitMs);
  };
}

function createStats() {
  const distance = document.getElementById('distance');
  const elapsed = document.getElementById('elapsed');
  let metres = 0;
  let startedAt = null;

  return {
    addDistance(stepMetres) {
      metres += stepMetres;
      distance.textContent = formatDistance(metres);
    },
    startClock() {
      if (startedAt !== null) return;
      startedAt = Date.now();
      setInterval(() => { elapsed.textContent = formatElapsed(Date.now() - startedAt); }, CLOCK_TICK_MS);
    },
  };
}

// getLinks() is only valid once links_changed has fired for the current pano.
function createLinksTracker(panorama) {
  let loadedForPano = null;
  let waiting = [];

  panorama.addListener('links_changed', () => {
    loadedForPano = panorama.getPano();
    waiting.forEach((resolve) => resolve(panorama.getLinks()));
    waiting = [];
  });

  return {
    current() {
      if (loadedForPano !== null && loadedForPano === panorama.getPano()) {
        return Promise.resolve(panorama.getLinks());
      }
      return new Promise((resolve) => waiting.push(resolve));
    },
  };
}

function connectForwardEvents(onForward) {
  let delay = RECONNECT_FIRST_MS;
  const open = () => {
    const socket = new WebSocket(location.origin.replace(/^http/, 'ws'));
    socket.addEventListener('open', () => { delay = RECONNECT_FIRST_MS; });
    socket.addEventListener('message', (event) => {
      if (JSON.parse(event.data).type === 'forward') onForward();
    });
    socket.addEventListener('close', () => {
      setTimeout(open, delay);
      delay = Math.min(delay * 2, RECONNECT_MAX_MS);
    });
  };
  open();
}

function isTextEntry(target) {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

function bindControls({ forward, turnBy }) {
  document.getElementById('forward').addEventListener('click', forward);
  document.getElementById('turn-left').addEventListener('click', () => turnBy(-TURN_DEGREES));
  document.getElementById('turn-right').addEventListener('click', () => turnBy(TURN_DEGREES));

  document.addEventListener('keydown', (event) => {
    if (isTextEntry(event.target)) return;
    const actions = {
      ArrowUp: () => { if (!event.repeat) forward(); },
      ArrowLeft: () => turnBy(-TURN_DEGREES),
      ArrowRight: () => turnBy(TURN_DEGREES),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });
}

function startRide(maps) {
  const start = readStart();
  const panorama = new maps.StreetViewPanorama(document.getElementById('panorama'), {
    position: start.position,
    pov: { heading: start.heading ?? 0, pitch: 0 },
    zoom: 1,
    keyboardShortcuts: false,
    clickToGo: false,
    linksControl: false,
    addressControl: true,
    motionTracking: false,
    fullscreenControl: false,
  });
  const map = new maps.Map(document.getElementById('map'), {
    center: start.position,
    zoom: 16,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: false,
    zoomControl: true,
    zoomControlOptions: { position: maps.ControlPosition.RIGHT_CENTER },
  });
  const rider = new maps.Marker({
    position: start.position,
    map,
    title: 'You',
    icon: riderImageFor(start.heading ?? 0),
    optimized: false,
  });
  const stats = createStats();
  const links = createLinksTracker(panorama);
  const deadEnd = document.getElementById('dead-end');
  let finishStep = null;
  let previousPosition = null;

  const currentHeading = () => normalizeHeading(panorama.getPov().heading);

  function savePosition() {
    const position = panorama.getPosition();
    if (!position) return;
    const saved = { lat: position.lat(), lng: position.lng(), heading: Math.round(currentHeading() * 100) / 100 };
    saveLastPosition(saved);
    history.replaceState(null, '', rideUrl(saved));
  }
  const saveSoon = debounce(savePosition, SAVE_DEBOUNCE_MS);

  async function stepForward() {
    const next = pickNextLink(await links.current(), currentHeading());
    if (!next) {
      deadEnd.hidden = false;
      return;
    }
    await new Promise((resolve) => {
      finishStep = resolve;
      panorama.setPano(next.pano);
      panorama.setPov({ heading: next.heading, pitch: 0 });
    });
  }

  function completeStep(position) {
    if (previousPosition) stats.addDistance(maps.geometry.spherical.computeDistanceBetween(previousPosition, position));
    stats.startClock();
    deadEnd.hidden = true;
    savePosition();
    const done = finishStep;
    finishStep = null;
    done();
  }

  panorama.addListener('position_changed', () => {
    const position = panorama.getPosition();
    rider.setPosition(position);
    map.panTo(position);
    if (finishStep) completeStep(position);
    previousPosition = position;
  });

  panorama.addListener('pov_changed', () => {
    const image = riderImageFor(currentHeading());
    if (rider.getIcon() !== image) rider.setIcon(image);
    saveSoon();
  });

  if (start.heading === null) {
    links.current().then((initialLinks) => {
      const first = initialLinks?.find(Boolean);
      if (first) panorama.setPov({ heading: first.heading, pitch: 0 });
    });
  }

  const queue = createStepQueue(stepForward, STEP_TIMEOUT_MS);
  const forward = () => queue.request();
  const turnBy = (degrees) => {
    const pov = panorama.getPov();
    panorama.setPov({ heading: turn(pov.heading, degrees), pitch: pov.pitch });
  };

  bindControls({ forward, turnBy });
  connectForwardEvents(forward);
}

loadGoogleMaps(document.body.dataset.mapsKey).then(startRide);
