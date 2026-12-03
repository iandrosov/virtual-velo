import { describePosition, readLastPosition } from './last-position.js';
import { rideUrl } from './ride-logic.js';

const COPIED_RESET_MS = 1500;

function showLastRide() {
  const position = readLastPosition();
  if (!position) return;
  /** @type {HTMLAnchorElement} */ (document.getElementById('continue-ride')).href = rideUrl(position);
  /** @type {HTMLElement} */ (document.getElementById('last-ride-position')).textContent = describePosition(position);
  /** @type {HTMLElement} */ (document.getElementById('last-ride')).hidden = false;
}

/** @param {HTMLElement} button */
async function copyAddress(button) {
  await navigator.clipboard.writeText(button.dataset.copy ?? '');
  button.textContent = 'Copied';
  setTimeout(() => {
    button.textContent = 'Copy';
  }, COPIED_RESET_MS);
}

showLastRide();
for (const button of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-copy]'))) {
  button.addEventListener('click', () => copyAddress(button));
}
