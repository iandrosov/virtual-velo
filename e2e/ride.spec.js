/** @import { AddressInfo } from 'node:net' */
/** @import { APIRequestContext, Fixtures, Page, ViewportSize } from '@playwright/test' */
const { test: base, expect } = require('./fixtures');
const { start } = require('../index.js');

// POST /forward reaches every open Ride page, so tests that pedal get their
// own server instead of moving rides in other workers.
/** @type {Fixtures<{ ownServer: string }>} */
const ownServerFixture = {
  ownServer: async ({}, use) => {
    const server = await start(0);
    await use(`http://127.0.0.1:${/** @type {AddressInfo} */ (server.address()).port}`);
    await server.closeAll();
  },
};
const test = base.extend(ownServerFixture);

const START = { lat: 34.322007, lng: 134.17311 };
const RIDE_URL = `/bike?lat=${START.lat}&long=${START.lng}`;
const STORAGE_KEY = 'virtualVelo.lastPosition';

const panorama = (/** @type {Page} */ page) => page.locator('.fake-panorama');
const rider = (/** @type {Page} */ page) => page.locator('.fake-marker[data-title="You"]');
const heading = async (/** @type {Page} */ page) => Number(await panorama(page).getAttribute('data-heading'));
const pano = (/** @type {Page} */ page, /** @type {string} */ id) =>
  page.evaluate((panoId) => window.__fakeMaps.graph[panoId], id);
const savedPosition = (/** @type {Page} */ page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORAGE_KEY);

/**
 * @param {Page} page
 * @param {string} [url]
 */
async function openRide(page, url = `${RIDE_URL}&heading=90`) {
  await page.goto(url);
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p0');
}

// The socket opens after Maps loads; a pedal event before that is lost, so keep
// pedalling until one arrives.
/**
 * @param {Page} page
 * @param {APIRequestContext} request
 */
async function pedalUntilConnected(page, request, baseURL = '') {
  const startPano = /** @type {string} */ (await panorama(page).getAttribute('data-pano'));
  await expect(async () => {
    await request.post(`${baseURL}/forward`, { data: 'forward' });
    await expect(panorama(page)).not.toHaveAttribute('data-pano', startPano, { timeout: 300 });
  }).toPass({ timeout: 15_000 });
}

/**
 * @param {Page} page
 * @param {string} selector
 */
async function boundingBox(page, selector) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return box;
}

test('E12: split view with the map on the left third and the panorama on the right two thirds', async ({ page }) => {
  await openRide(page);
  const map = await boundingBox(page, '.ride-map');
  const view = await boundingBox(page, '.ride-view');
  const viewport = /** @type {ViewportSize} */ (page.viewportSize());
  expect(map.x).toBe(0);
  expect(view.x).toBeCloseTo(map.width, 0);
  expect(map.width / viewport.width).toBeCloseTo(1 / 3, 2);
  expect(view.width / viewport.width).toBeCloseTo(2 / 3, 2);
  expect(view.y + view.height).toBe(viewport.height);
});

test('E13: with no heading in the URL the view faces the first link', async ({ page }) => {
  await openRide(page, RIDE_URL);
  const firstLink = (await pano(page, 'p0')).links[0];
  await expect.poll(() => heading(page)).toBe(firstLink.heading);
});

test('E14: Forward button and Up arrow move to the closest link and face along it', async ({ page }) => {
  await openRide(page, `${RIDE_URL}&heading=80`);
  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p1');
  expect(await heading(page)).toBe(90);

  await page.keyboard.press('ArrowUp');
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p2');
});

test('E14: Forward picks the side road when the view faces it', async ({ page }) => {
  await openRide(page, `${RIDE_URL}&heading=10`);
  await page.keyboard.press('ArrowUp');
  await expect(panorama(page)).toHaveAttribute('data-pano', 'n1');
  expect(await heading(page)).toBe(0);
});

test('E15: Left and Right turn 15 degrees; Street View keyboard and click-to-go are off', async ({ page }) => {
  await openRide(page);
  await page.getByRole('button', { name: 'Turn left' }).click();
  await expect.poll(() => heading(page)).toBe(75);
  await page.getByRole('button', { name: 'Turn right' }).click();
  await page.getByRole('button', { name: 'Turn right' }).click();
  await expect.poll(() => heading(page)).toBe(105);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => heading(page)).toBe(90);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => heading(page)).toBe(105);

  const options = await page.evaluate(() => window.__fakeMaps.panoramas[0].options);
  expect(options).toMatchObject({ keyboardShortcuts: false, clickToGo: false, linksControl: false });
});

test('E16: POST /forward moves the panorama like the button', async ({ page, request, ownServer }) => {
  await openRide(page, `${ownServer}${RIDE_URL}&heading=90`);
  await pedalUntilConnected(page, request, ownServer);
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p1');
});

test.describe('E17: slow panorama', () => {
  test.use({ fakeMapsConfig: { stepDelayMs: 800 } });

  test('five pedal events in a burst make exactly two steps', async ({ page, request, ownServer }) => {
    await openRide(page, `${ownServer}${RIDE_URL}&heading=90`);
    await pedalUntilConnected(page, request, ownServer);
    await expect(panorama(page)).toHaveAttribute('data-pano', 'p1');
    await expect(rider(page)).toHaveAttribute('data-lng', String((await pano(page, 'p1')).lng));
    const stepsBefore = await page.evaluate(() => window.__fakeMaps.panoramas[0].setPanoCalls.length);

    await Promise.all(Array.from({ length: 5 }, () => request.post(`${ownServer}/forward`, { data: 'forward' })));
    await expect(panorama(page)).toHaveAttribute('data-pano', 'p3', { timeout: 5000 });
    await page.waitForTimeout(2000);
    const steps = await page.evaluate(() => window.__fakeMaps.panoramas[0].setPanoCalls.length);
    expect(steps - stepsBefore).toBe(2);
  });
});

test('E18: the rider marker follows each step and flips when the heading crosses 180', async ({ page }) => {
  await openRide(page);
  await expect(rider(page)).toHaveAttribute('data-icon', /okoy-ride-right/);

  await page.keyboard.press('ArrowUp');
  const p1 = await pano(page, 'p1');
  await expect(rider(page)).toHaveAttribute('data-lng', String(p1.lng));
  await expect(rider(page)).toHaveAttribute('data-lat', String(p1.lat));

  for (let i = 0; i < 12; i += 1) await page.keyboard.press('ArrowRight');
  await expect.poll(() => heading(page)).toBe(270);
  await expect(rider(page)).toHaveAttribute('data-icon', /okoy-ride-left/);

  await page.keyboard.press('ArrowUp');
  await expect(rider(page)).toHaveAttribute('data-lng', String(START.lng));
  await expect(rider(page)).toHaveAttribute('data-icon', /okoy-ride-left/);
});

test('E19: distance grows by the step length and the timer starts at the first step', async ({ page }) => {
  await page.clock.install();
  await openRide(page);
  const distance = page.locator('#distance');
  const elapsed = page.locator('#elapsed');
  await expect(distance).toHaveText('0.00 km');

  await page.clock.fastForward(30_000);
  await expect(elapsed).toHaveText('0:00');

  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p1');
  const stepMetres = await page.evaluate(() => {
    const { graph } = window.__fakeMaps;
    return google.maps.geometry.spherical.computeDistanceBetween(graph.p0, graph.p1);
  });
  await expect(distance).toHaveText(`${(stepMetres / 1000).toFixed(2)} km`);

  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p2');
  await expect(distance).toHaveText(`${((2 * stepMetres) / 1000).toFixed(2)} km`);

  await page.clock.fastForward(65_000);
  await expect(elapsed).toHaveText('1:05');
});

test('E20: a dead end shows a notice that hides after the next step', async ({ page }) => {
  await openRide(page);
  const notice = page.getByText('No road ahead. Turn to find one.');
  await expect(notice).toBeHidden();

  const links = await page.evaluate(() => {
    const { p0 } = window.__fakeMaps.graph;
    const saved = p0.links;
    p0.links = [];
    return saved;
  });
  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(notice).toBeVisible();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p0');

  await page.evaluate((saved) => {
    window.__fakeMaps.graph.p0.links = saved;
  }, links);
  await page.getByRole('button', { name: 'Forward' }).click();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p1');
  await expect(notice).toBeHidden();
});

test('E21: each step and turn is saved to the URL and localStorage', async ({ page }) => {
  await openRide(page);
  await page.getByRole('button', { name: 'Forward' }).click();
  const p1 = await pano(page, 'p1');
  await expect(page).toHaveURL(`/bike?lat=${p1.lat}&long=${p1.lng}&heading=90`);
  expect(await savedPosition(page)).toEqual({ lat: p1.lat, lng: p1.lng, heading: 90 });

  await page.getByRole('button', { name: 'Turn right' }).click();
  expect((await savedPosition(page)).heading).toBe(90);
  await expect.poll(() => savedPosition(page)).toEqual({ lat: p1.lat, lng: p1.lng, heading: 105 });
  await expect(page).toHaveURL(`/bike?lat=${p1.lat}&long=${p1.lng}&heading=105`);
});

test('E22: reload resumes at the last position with distance and time reset', async ({ page }) => {
  await openRide(page);
  await page.getByRole('button', { name: 'Forward' }).click();
  await page.getByRole('button', { name: 'Forward' }).click();
  const p2 = await pano(page, 'p2');
  await expect(page).toHaveURL(`/bike?lat=${p2.lat}&long=${p2.lng}&heading=90`);
  await expect(page.locator('#distance')).not.toHaveText('0.00 km');

  await page.reload();
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p2');
  await expect(page.locator('#distance')).toHaveText('0.00 km');
  await expect(page.locator('#elapsed')).toHaveText('0:00');
});

test('E23: a new start from Journey is not overridden by the saved position', async ({ page }) => {
  await page.goto('/');
  const elsewhere = { lat: 34.322007, lng: 134.17811, heading: 270 };
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    /** @type {[string, typeof elsewhere]} */ ([STORAGE_KEY, elsewhere]),
  );

  await page.goto(RIDE_URL);
  await expect(panorama(page)).toHaveAttribute('data-pano', 'p0');
  await expect(rider(page)).toHaveAttribute('data-lng', String(START.lng));
});

test('E24: controls work while the server is down and pedalling works again after it restarts', async ({
  page,
  request,
}) => {
  let server = await start(0);
  const { port } = /** @type {AddressInfo} */ (server.address());
  const baseURL = `http://127.0.0.1:${port}`;
  try {
    await page.goto(`${baseURL}${RIDE_URL}&heading=90`);
    await expect(panorama(page)).toHaveAttribute('data-pano', 'p0');
    await pedalUntilConnected(page, request, baseURL);

    await server.closeAll();
    await page.getByRole('button', { name: 'Forward' }).click();
    await expect(panorama(page)).toHaveAttribute('data-pano', 'p2');

    server = await start(port);
    await pedalUntilConnected(page, request, baseURL);
    await expect(panorama(page)).toHaveAttribute('data-pano', /p[3-9]/);
  } finally {
    await server.closeAll();
  }
});

test('E25: invalid coordinates get a 400 response', async ({ page }) => {
  const response = await page.goto('/bike?lat=abc&long=1');
  expect(response?.status()).toBe(400);
});
