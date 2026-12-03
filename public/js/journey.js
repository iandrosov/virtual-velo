import { loadGoogleMaps } from './maps-loader.js';
import { PRESETS } from './presets.js';
import { describePosition, readLastPosition } from './last-position.js';
import { formatCoordinates, rideUrl } from './ride-logic.js';

const GEOLOCATION_TIMEOUT_MS = 5000;
const COVERAGE_RADIUS_METRES = 50;
const PRESET_ZOOM = 15;
const MIDNIGHT = '#073B4C';

/** @typedef {(typeof PRESETS)[number]} Preset */

/** @param {string} svg */
const svgUrl = (svg) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;

const PRESET_PIN = svgUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 34 44">' +
    '<path d="M17 43C17 43 2 26 2 16a15 15 0 0 1 30 0c0 10-15 27-15 27z" fill="#06D6A0" stroke="#fff" stroke-width="2.5"/></svg>',
);
const USER_DOT = svgUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<circle cx="20" cy="20" r="20" fill="#118AB2" fill-opacity="0.18"/>' +
    '<circle cx="20" cy="20" r="10" fill="#fff"/><circle cx="20" cy="20" r="6" fill="#118AB2"/></svg>',
);
const DROPPED_DOT = svgUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">' +
    '<circle cx="8" cy="8" r="8" fill="#fff"/><circle cx="8" cy="8" r="5" fill="#073B4C"/></svg>',
);

/**
 * @param {string} tag
 * @param {{ className?: string, text?: string } & Record<string, string>} [options]
 * @param {Node[]} [children]
 */
function element(tag, { className, text, ...attributes } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * @param {{ title?: string, message?: string, lat?: number, lng?: number, action?: { href: string, label: string } }} card
 */
function buildCard({ title, message, lat, lng, action }) {
  const card = element('div', { className: 'map-card' });
  if (title) card.append(element('h3', { text: title }));
  if (message) card.append(element('p', { text: message }));
  if (lat !== undefined && lng !== undefined)
    card.append(element('p', { className: 'mono soft', text: formatCoordinates(lat, lng) }));
  if (action) card.append(element('a', { role: 'button', href: action.href, text: action.label }));
  return card;
}

/** @returns {Promise<google.maps.LatLngLiteral | null>} */
function locateUser() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timer = setTimeout(() => resolve(null), GEOLOCATION_TIMEOUT_MS);
    /** @param {google.maps.LatLngLiteral | null} position */
    const finish = (position) => {
      clearTimeout(timer);
      resolve(position);
    };
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => finish({ lat: coords.latitude, lng: coords.longitude }),
      () => finish(null),
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  });
}

function showContinueCard() {
  const position = readLastPosition();
  if (!position) return;
  /** @type {HTMLElement} */ (document.getElementById('resume-position')).textContent = describePosition(position);
  /** @type {HTMLAnchorElement} */ (document.getElementById('resume-link')).href = rideUrl(position);
  /** @type {HTMLElement} */ (document.getElementById('resume')).hidden = false;
}

/** @param {typeof google.maps} maps */
function initJourney(maps) {
  const map = new maps.Map(/** @type {HTMLElement} */ (document.getElementById('map')), {
    center: PRESETS[0],
    zoom: 12,
    clickableIcons: false,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: false,
    zoomControl: true,
    zoomControlOptions: { position: maps.ControlPosition.RIGHT_BOTTOM },
  });
  const infoWindow = new maps.InfoWindow();
  const streetView = new maps.StreetViewService();
  const droppedPin = new maps.Marker({ icon: { url: DROPPED_DOT, anchor: new maps.Point(8, 8) }, zIndex: 1 });

  /**
   * @param {Parameters<typeof buildCard>[0]} cardOptions
   * @param {google.maps.Marker} anchor
   */
  function openCard(cardOptions, anchor) {
    infoWindow.setContent(buildCard(cardOptions));
    infoWindow.open({ map, anchor });
  }

  /**
   * @param {Preset} preset
   * @param {number} index
   */
  function addPreset(preset, index) {
    const number = String(index + 1);
    const marker = new maps.Marker({
      position: preset,
      map,
      title: `${number}. ${preset.name}`,
      label: {
        text: number,
        color: MIDNIGHT,
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: '600',
        fontSize: '14px',
      },
      icon: { url: PRESET_PIN, anchor: new maps.Point(17, 43), labelOrigin: new maps.Point(17, 16) },
      optimized: false,
    });
    const openPreset = () =>
      openCard(
        {
          title: `${number}. ${preset.name}`,
          lat: preset.lat,
          lng: preset.lng,
          action: { label: 'Start ride', href: rideUrl(preset) },
        },
        marker,
      );
    marker.addListener('click', openPreset);
    return { number, openPreset };
  }

  /**
   * @param {Preset} preset
   * @param {{ number: string, openPreset: () => void }} entry
   */
  function addPresetEntry(preset, { number, openPreset }) {
    const button = element('button', { type: 'button', className: 'preset' }, [
      element('span', { className: 'preset-number', text: number, 'aria-hidden': 'true' }),
      element('span', { className: 'preset-name', text: preset.name }),
      element('span', { className: 'mono soft', text: formatCoordinates(preset.lat, preset.lng) }),
    ]);
    button.addEventListener('click', () => {
      map.panTo(preset);
      map.setZoom(PRESET_ZOOM);
      openPreset();
    });
    /** @type {HTMLElement} */ (document.getElementById('presets')).append(element('li', {}, [button]));
  }

  /** @param {google.maps.LatLngLiteral[]} positions */
  function fitTo(positions) {
    const bounds = new maps.LatLngBounds();
    positions.forEach((position) => bounds.extend(position));
    map.fitBounds(bounds);
  }

  let latestCheck = 0;
  /** @param {google.maps.LatLng | null} latLng */
  async function checkStreetView(latLng) {
    const check = ++latestCheck;
    infoWindow.close();
    droppedPin.setPosition(latLng);
    droppedPin.setMap(map);
    const snapped = await findStreetView(latLng);
    if (check !== latestCheck) return;
    if (!snapped) {
      openCard({ message: 'No Street View here. Try a road nearby.' }, droppedPin);
      return;
    }
    const { lat, lng } = snapped.toJSON();
    droppedPin.setPosition(snapped);
    openCard(
      { title: 'Street View found', lat, lng, action: { label: 'Start ride here', href: rideUrl({ lat, lng }) } },
      droppedPin,
    );
  }

  /** @param {google.maps.LatLng | null} location */
  async function findStreetView(location) {
    try {
      const { data } = await streetView.getPanorama({
        location,
        radius: COVERAGE_RADIUS_METRES,
        source: maps.StreetViewSource.OUTDOOR,
      });
      return data.location?.latLng ?? null;
    } catch (error) {
      if (/** @type {google.maps.MapsRequestError} */ (error).code !== maps.StreetViewStatus.ZERO_RESULTS)
        console.error('Street View check failed', error);
      return null;
    }
  }

  PRESETS.forEach((preset, index) => addPresetEntry(preset, addPreset(preset, index)));
  map.addListener('click', (/** @type {google.maps.MapMouseEvent} */ event) => checkStreetView(event.latLng));
  fitTo(PRESETS);

  locateUser().then((userPosition) => {
    if (!userPosition) return;
    new maps.Marker({
      position: userPosition,
      map,
      title: 'You are here',
      icon: { url: USER_DOT, anchor: new maps.Point(20, 20) },
      zIndex: 2,
    });
    fitTo([...PRESETS, userPosition]);
  });
}

showContinueCard();
loadGoogleMaps(document.body.dataset.mapsKey).then(initJourney);
