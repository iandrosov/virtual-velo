/** @import { Page } from '@playwright/test' */
const { test, expect } = require('@playwright/test');

const SHIDO_JR = { lat: 34.322007, lng: 134.17311 };

const positionInUrl = (/** @type {Page} */ page) => {
  const params = new URL(page.url()).searchParams;
  return { lat: Number(params.get('lat')), lng: Number(params.get('long')) };
};

test('L1: Forward on real Street View moves the panorama and the rider and adds distance', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`/bike?lat=${SHIDO_JR.lat}&long=${SHIDO_JR.lng}`);

  // With no heading in the URL the ride turns to the first link once links load,
  // and saves that heading to the URL, so the panorama is ready to step.
  await expect(page).toHaveURL(/heading=/, { timeout: 30_000 });
  const before = positionInUrl(page);

  await page.evaluate(() => {
    window.__riderPositions = [];
    const { setPosition } = google.maps.Marker.prototype;
    google.maps.Marker.prototype.setPosition = function recordRider(
      /** @type {google.maps.LatLng | google.maps.LatLngLiteral} */ position,
    ) {
      if (this.getTitle() === 'You') window.__riderPositions.push(new google.maps.LatLng(position).toJSON());
      return setPosition.call(this, position);
    };
  });

  await page.getByRole('button', { name: 'Forward' }).click();

  await expect.poll(() => positionInUrl(page), { timeout: 15_000 }).not.toEqual(before);
  const after = positionInUrl(page);
  const riderPositions = await page.evaluate(() => window.__riderPositions);
  const lastRiderPosition = riderPositions[riderPositions.length - 1];
  expect(lastRiderPosition.lat).toBeCloseTo(after.lat, 6);
  expect(lastRiderPosition.lng).toBeCloseTo(after.lng, 6);
  await expect(page.locator('#distance')).not.toHaveText('0.00 km');
});
