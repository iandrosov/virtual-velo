/** @import { Page } from '@playwright/test' */
const { test, expect, saveLastPosition } = require('./fixtures');

const PRESETS = [
  { name: 'Shodoshime Tonosho', lat: 34.483568, lng: 134.199027 },
  { name: 'Nakayama Terrace', lat: 34.502892, lng: 134.238773 },
  { name: 'Shodo Furusatomura', lat: 34.469356, lng: 134.238321 },
];
const USER_LOCATION = { latitude: 34.2, longitude: 134.0 };

const presetMarkers = (/** @type {Page} */ page) => page.locator('.fake-marker[data-label]:not([data-label=""])');
const fittedBounds = (/** @type {Page} */ page) => page.evaluate(() => window.__fakeMaps.maps[0].fittedBounds);
const infoWindow = (/** @type {Page} */ page) => page.locator('.fake-info-window');

/** @param {{ lat: number; lng: number }[]} points */
function boundsOf(points) {
  return {
    south: Math.min(...points.map((p) => p.lat)),
    north: Math.max(...points.map((p) => p.lat)),
    west: Math.min(...points.map((p) => p.lng)),
    east: Math.max(...points.map((p) => p.lng)),
  };
}

test('E6: three numbered preset markers and three sidebar entries', async ({ page }) => {
  await page.goto('/start');
  await expect(presetMarkers(page)).toHaveCount(3);
  await expect(
    presetMarkers(page).evaluateAll((/** @type {HTMLElement[]} */ markers) => markers.map((m) => m.dataset.label)),
  ).resolves.toEqual(['1', '2', '3']);
  await expect(page.locator('.preset-name')).toHaveText(PRESETS.map((preset) => preset.name));
});

test.describe('E7: fit bounds', () => {
  test.describe('with geolocation granted', () => {
    test.use({ geolocation: USER_LOCATION, permissions: ['geolocation'] });

    test('bounds include the user marker', async ({ page }) => {
      await page.goto('/start');
      await expect(page.locator('.fake-marker[data-title="You are here"]')).toHaveAttribute('data-lat', '34.2');
      await expect
        .poll(() => fittedBounds(page))
        .toEqual(boundsOf([...PRESETS, { lat: USER_LOCATION.latitude, lng: USER_LOCATION.longitude }]));
    });
  });

  test('denied: bounds fit the presets only', async ({ page, context }) => {
    await context.clearPermissions();
    await page.goto('/start');
    await expect.poll(() => fittedBounds(page)).toEqual(boundsOf(PRESETS));
    await expect(page.locator('.fake-marker[data-title="You are here"]')).toHaveCount(0);
  });
});

test('E8: a sidebar entry pans to the preset and its card starts a ride there', async ({ page }) => {
  await page.goto('/start');
  await page.getByRole('button', { name: /Nakayama Terrace/ }).click();
  await expect
    .poll(() => page.evaluate(() => window.__fakeMaps.maps[0].getCenter()?.toJSON()))
    .toEqual({ lat: PRESETS[1].lat, lng: PRESETS[1].lng });
  await expect(infoWindow(page).getByRole('heading')).toHaveText('2. Nakayama Terrace');
  await infoWindow(page).getByRole('button', { name: 'Start ride' }).click();
  await expect(page).toHaveURL(/\/bike\?lat=34\.502892&long=134\.238773$/);
});

test('E9: clicking a road with coverage offers a ride from the snapped position', async ({ page }) => {
  await page.goto('/start');
  const snapped = await page.evaluate(() => window.__fakeMaps.graph.p3);
  await page.evaluate(({ lat, lng }) => window.__fakeMaps.clickMap(lat + 0.0002, lng), snapped);

  await expect(infoWindow(page).getByRole('heading')).toHaveText('Street View found');
  await expect(infoWindow(page)).toContainText(`${snapped.lat.toFixed(5)}, ${snapped.lng.toFixed(5)}`);
  await infoWindow(page).getByRole('button', { name: 'Start ride here' }).click();
  await expect(page).toHaveURL(`/bike?lat=${snapped.lat}&long=${snapped.lng}`);
});

test('E10: clicking where there is no coverage says so', async ({ page }) => {
  await page.goto('/start');
  await page.evaluate(() => window.__fakeMaps.clickMap(35.0, 135.0));
  await expect(infoWindow(page)).toHaveText('No Street View here. Try a road nearby.');
  await expect(infoWindow(page).getByRole('button')).toHaveCount(0);
});

test.describe('E11: Continue card', () => {
  test('is hidden without a saved position', async ({ page }) => {
    await page.goto('/start');
    await expect(presetMarkers(page)).toHaveCount(3);
    await expect(page.getByRole('heading', { name: 'Continue last ride' })).toBeHidden();
  });

  test('is shown with a saved position and continues the ride', async ({ page }) => {
    await saveLastPosition(page, { lat: 34.48357, lng: 134.19903, heading: 72 });
    await page.goto('/start');
    await expect(page.getByText('34.48357, 134.19903 · heading 72°')).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page).toHaveURL(/\/bike\?lat=34\.48357&long=134\.19903&heading=72$/);
  });
});
