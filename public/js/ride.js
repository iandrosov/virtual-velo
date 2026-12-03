import { loadGoogleMaps } from './maps-loader.js';
import { saveLastPosition } from './last-position.js';
import {
  createStepQueue,
  formatDistance,
  formatElapsed,
  normalizeHeading,
  pickNextLink,
  rideUrl,
  riderImageFor,
  turn,
} from './ride-logic.js';

const STEP_TIMEOUT_MS = 3000;
const TURN_DEGREES = 15;
const SAVE_DEBOUNCE_MS = 500;
const CLOCK_TICK_MS = 1000;
const RECONNECT_FIRST_MS = 1000;
const RECONNECT_MAX_MS = 10000;

/** @typedef {google.maps.StreetViewLink & { heading: number, pano: string }} RoadLink */
/** @typedef {(RoadLink | null)[] | null} RoadLinks */

function readStart() {
  const { lat, lng, heading } = document.body.dataset;
  return {
    position: { lat: Number(lat), lng: Number(lng) },
    heading: heading === '' ? null : Number(heading),
  };
}

/**
 * @param {() => void} action
 * @param {number} waitMs
 */
function debounce(action, waitMs) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(action, waitMs);
  };
}

function createStats() {
  const distance = /** @type {HTMLElement} */ (document.getElementById('distance'));
  const elapsed = /** @type {HTMLElement} */ (document.getElementById('elapsed'));
  let metres = 0;
  /** @type {number | null} */
  let startedAt = null;

  return {
    /** @param {number} stepMetres */
    addDistance(stepMetres) {
      metres += stepMetres;
      distance.textContent = formatDistance(metres);
    },
    startClock() {
      if (startedAt !== null) return;
      const clockStart = Date.now();
      startedAt = clockStart;
      setInterval(() => {
        elapsed.textContent = formatElapsed(Date.now() - clockStart);
      }, CLOCK_TICK_MS);
    },
  };
}

// getLinks() is only valid once links_changed has fired for the current pano.
/** @param {google.maps.StreetViewPanorama} panorama */
function createLinksTracker(panorama) {
  // Street View links always carry a heading and a pano id.
  const roadLinks = () => /** @type {RoadLinks} */ (panorama.getLinks());
  /** @type {string | null} */
  let loadedForPano = null;
  /** @type {((links: RoadLinks) => void)[]} */
  let waiting = [];

  panorama.addListener('links_changed', () => {
    loadedForPano = panorama.getPano();
    waiting.forEach((resolve) => resolve(roadLinks()));
    waiting = [];
  });

  return {
    /** @returns {Promise<RoadLinks>} */
    current() {
      if (loadedForPano !== null && loadedForPano === panorama.getPano()) {
        return Promise.resolve(roadLinks());
      }
      return new Promise((resolve) => waiting.push(resolve));
    },
  };
}

/** @param {() => void} onForward */
function connectForwardEvents(onForward) {
  let delay = RECONNECT_FIRST_MS;
  const open = () => {
    const socket = new WebSocket(location.origin.replace(/^http/, 'ws'));
    socket.addEventListener('open', () => {
      delay = RECONNECT_FIRST_MS;
    });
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

/** @param {EventTarget | null} target */
function isTextEntry(target) {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

/** @param {string} id */
const button = (id) => /** @type {HTMLButtonElement} */ (document.getElementById(id));

/** @param {{ forward: () => void, turnBy: (degrees: number) => void }} controls */
function bindControls({ forward, turnBy }) {
  button('forward').addEventListener('click', forward);
  button('turn-left').addEventListener('click', () => turnBy(-TURN_DEGREES));
  button('turn-right').addEventListener('click', () => turnBy(TURN_DEGREES));

  document.addEventListener('keydown', (event) => {
    if (isTextEntry(event.target)) return;
    /** @type {Record<string, () => void>} */
    const actions = {
      ArrowUp: () => {
        if (!event.repeat) forward();
      },
      ArrowLeft: () => turnBy(-TURN_DEGREES),
      ArrowRight: () => turnBy(TURN_DEGREES),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });
}

/** @param {typeof google.maps} maps */
function startRide(maps) {
  const start = readStart();
  // keyboardShortcuts works on the panorama (spec C8) but is missing from its typings.
  /** @type {google.maps.StreetViewPanoramaOptions & { keyboardShortcuts: boolean }} */
  const panoramaOptions = {
    position: start.position,
    pov: { heading: start.heading ?? 0, pitch: 0 },
    zoom: 1,
    keyboardShortcuts: false,
    clickToGo: false,
    linksControl: false,
    addressControl: true,
    motionTracking: false,
    fullscreenControl: false,
  };
  const panorama = new maps.StreetViewPanorama(
    /** @type {HTMLElement} */ (document.getElementById('panorama')),
    panoramaOptions,
  );
  const map = new maps.Map(/** @type {HTMLElement} */ (document.getElementById('map')), {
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
  const deadEnd = /** @type {HTMLElement} */ (document.getElementById('dead-end'));
  /** @type {(() => void) | null} */
  let finishStep = null;
  /** @type {google.maps.LatLng | null} */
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
      finishStep = () => resolve(undefined);
      panorama.setPano(next.pano);
      panorama.setPov({ heading: next.heading, pitch: 0 });
    });
  }

  /** @param {google.maps.LatLng} position */
  function completeStep(position) {
    if (previousPosition) stats.addDistance(maps.geometry.spherical.computeDistanceBetween(previousPosition, position));
    stats.startClock();
    deadEnd.hidden = true;
    savePosition();
    const done = finishStep;
    finishStep = null;
    done?.();
  }

  panorama.addListener('position_changed', () => {
    const position = /** @type {google.maps.LatLng} */ (panorama.getPosition());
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
  /** @param {number} degrees */
  const turnBy = (degrees) => {
    const pov = panorama.getPov();
    panorama.setPov({ heading: turn(pov.heading, degrees), pitch: pov.pitch });
  };

  bindControls({ forward, turnBy });
  connectForwardEvents(forward);
}

loadGoogleMaps(document.body.dataset.mapsKey).then(startRide);
