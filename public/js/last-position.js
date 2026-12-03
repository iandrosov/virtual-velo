import { formatCoordinates, parseLastPosition } from './ride-logic.js';

const STORAGE_KEY = 'virtualVelo.lastPosition';

export function readLastPosition() {
  return parseLastPosition(localStorage.getItem(STORAGE_KEY));
}

/** @param {import('./ride-logic.js').Position} position */
export function saveLastPosition({ lat, lng, heading }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat, lng, heading }));
}

/** @param {import('./ride-logic.js').Position} position */
export function describePosition({ lat, lng, heading }) {
  return `${formatCoordinates(lat, lng)} · heading ${Math.round(heading)}°`;
}
