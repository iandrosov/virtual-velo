const RIDER_RIGHT = '/okoy-ride-right.png';
const RIDER_LEFT = '/okoy-ride-left.png';

/** @typedef {{ lat: number, lng: number, heading: number }} Position */
/** @typedef {{ heading: number }} Link */

/** @param {number} heading */
export function normalizeHeading(heading) {
  const wrapped = ((heading % 360) + 360) % 360;
  return wrapped === 0 ? 0 : wrapped;
}

/**
 * @param {number} a
 * @param {number} b
 */
export function headingDelta(a, b) {
  const delta = normalizeHeading(a - b);
  return delta > 180 ? 360 - delta : delta;
}

/**
 * @param {number} heading
 * @param {number} degrees
 */
export function turn(heading, degrees) {
  return normalizeHeading(heading + degrees);
}

/**
 * @template {Link} T
 * @param {(T | null | undefined)[] | null | undefined} links
 * @param {number} heading
 * @returns {T | null}
 */
export function pickNextLink(links, heading) {
  const candidates = (links ?? []).filter((link) => link !== null && link !== undefined);
  if (candidates.length === 0) return null;
  return candidates.reduce((best, link) =>
    headingDelta(heading, link.heading) < headingDelta(heading, best.heading) ? link : best,
  );
}

/** @param {number} heading */
export function riderImageFor(heading) {
  return normalizeHeading(heading) < 180 ? RIDER_RIGHT : RIDER_LEFT;
}

/** @param {number} metres */
export function formatDistance(metres) {
  return `${(metres / 1000).toFixed(2)} km`;
}

/** @param {number} ms */
export function formatElapsed(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  if (hours === 0) return `${minutes}:${seconds}`;
  return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
}

/**
 * @param {number} lat
 * @param {number} lng
 */
export function formatCoordinates(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @returns {value is number}
 */
function isNumberInRange(value, min, max) {
  return typeof value === 'number' && value >= min && value <= max;
}

/**
 * @param {string | null} json
 * @returns {Position | null}
 */
export function parseLastPosition(json) {
  let value;
  try {
    value = JSON.parse(String(json));
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { lat, lng, heading } = value;
  const valid = isNumberInRange(lat, -90, 90) && isNumberInRange(lng, -180, 180) && isNumberInRange(heading, 0, 360);
  return valid ? { lat, lng, heading } : null;
}

/** @param {{ lat: number, lng: number, heading?: number | null }} position */
export function rideUrl({ lat, lng, heading }) {
  const params = new URLSearchParams({ lat: String(lat), long: String(lng) });
  if (heading !== undefined && heading !== null) params.set('heading', String(heading));
  return `/bike?${params}`;
}

// One step in flight and at most one queued, so pedal events faster than
// panoramas load are dropped instead of piling up (spec C9).
/**
 * @param {() => unknown} step
 * @param {number} timeoutMs
 */
export function createStepQueue(step, timeoutMs) {
  let inFlight = false;
  let queued = false;

  function run() {
    inFlight = true;
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    });
    const stepDone = new Promise((resolve) => resolve(step()));
    Promise.race([stepDone, timeout])
      .catch((error) => console.error('Step failed', error))
      .finally(() => {
        clearTimeout(timer);
        finish();
      });
  }

  function finish() {
    if (queued) {
      queued = false;
      run();
    } else {
      inFlight = false;
    }
  }

  return {
    request() {
      if (!inFlight) {
        run();
        return true;
      }
      if (!queued) {
        queued = true;
        return true;
      }
      return false;
    },
  };
}
