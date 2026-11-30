import { continueUrl, describePosition, readLastPosition } from './last-position.js';

const COPIED_RESET_MS = 1500;

function showLastRide() {
  const position = readLastPosition();
  if (!position) return;
  document.getElementById('continue-ride').href = continueUrl();
  document.getElementById('last-ride-position').textContent = describePosition(position);
  document.getElementById('last-ride').hidden = false;
}

async function copyAddress(button) {
  await navigator.clipboard.writeText(button.dataset.copy);
  button.textContent = 'Copied';
  setTimeout(() => { button.textContent = 'Copy'; }, COPIED_RESET_MS);
}

showLastRide();
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', () => copyAddress(button));
}
