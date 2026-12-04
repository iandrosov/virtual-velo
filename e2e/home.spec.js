/** @import { AddressInfo } from 'node:net' */
const { test, expect, saveLastPosition } = require('./fixtures');
const { start } = require('../index.js');

test('E1: Home shows the intro and three steps, and Start a ride opens Journey', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-header img[src="/v-velo-logo.png"]')).toBeVisible();
  await expect(page.getByText('Ride anywhere from home.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Pedal your home trainer and roll through Street View, anywhere in the world.',
  );
  const steps = page.getByRole('region', { name: 'How to start' }).getByRole('heading', { level: 3 });
  await expect(steps).toHaveText(['Set up your trainer', 'Pick a start', 'Ride']);

  await page.getByRole('button', { name: 'Start a ride' }).click();
  await expect(page).toHaveURL(/\/start$/);
});

test.describe('E2: no-key notice', () => {
  const notice = "No Google Maps key is set, so maps show a 'for development purposes only' watermark.";

  test('is shown without a key', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(notice)).toBeVisible();
  });

  test('is hidden with a key set', async ({ page }) => {
    process.env.MAP_API_KEY = 'test-key';
    const server = await start(0);
    delete process.env.MAP_API_KEY;
    try {
      await page.goto(`http://127.0.0.1:${/** @type {AddressInfo} */ (server.address()).port}/`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText(notice)).toHaveCount(0);
    } finally {
      await server.closeAll();
    }
  });
});

test('E3: the address panel lists each LAN /forward URL and Copy writes it to the clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const urls = JSON.parse((await page.locator('body').getAttribute('data-lan-urls')) ?? 'null');
  const panel = page.locator('#device-address');
  await expect(panel.locator('.address')).toHaveText(urls);
  await expect(panel.locator('pre')).toHaveText(/^curl -X POST http:\/\/localhost:\d+\/forward$/);
  test.skip(urls.length === 0, 'this machine has no LAN address');

  await panel.getByRole('button', { name: 'Copy' }).first().click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(urls[0]);
});

test.describe('E4: hero card', () => {
  test('shows the photo only when there is no saved position', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero-photo')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your last ride' })).toBeHidden();
  });

  test('Continue last ride opens the saved position', async ({ page }) => {
    await saveLastPosition(page, { lat: 34.48357, lng: 134.19903, heading: 72 });
    await page.goto('/');
    await expect(page.getByText('34.48357, 134.19903 · heading 72°')).toBeVisible();
    await page.getByRole('button', { name: 'Continue last ride' }).click();
    await expect(page).toHaveURL(/\/bike\?lat=34\.48357&long=134\.19903&heading=72$/);
  });
});

test('E5: troubleshooting opens the first item and expands the others on click', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('.troubleshooting details');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toHaveAttribute('open', '');
  await expect(items.nth(1)).not.toHaveAttribute('open');
  await expect(items.nth(2)).not.toHaveAttribute('open');

  await page.getByText('The address changed').click();
  await expect(items.nth(1)).toHaveAttribute('open', '');
  await expect(page.getByText('Your router gave this computer a new address.', { exact: false })).toBeVisible();
});
