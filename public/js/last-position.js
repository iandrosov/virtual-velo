import { formatCoordinates, parseLastPosition, rideUrl } from './ride-logic.js';

const STORAGE_KEY = 'virtualVelo.lastPosition';

export function readLastPosition() {
  return parseLastPosition(localStorage.getItem(STORAGE_KEY));
}

export function saveLastPosition({ lat, lng, heading }) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat, lng, heading }));
}

export function continueUrl() {
  const position = readLastPosition();
  return position && rideUrl(position);
}

export function describePosition({ lat, lng, heading }) {
  return `${formatCoordinates(lat, lng)} · heading ${Math.round(heading)}°`;
}
