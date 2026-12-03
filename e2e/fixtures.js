/** @import { Fixtures, Page, PlaywrightTestArgs } from '@playwright/test' */
/** @typedef {{ fakeMapsConfig: FakeMapsConfig; pageErrors: Error[] }} FakeMapsFixtures */

const fs = require('node:fs');
const path = require('node:path');
const base = require('@playwright/test');

const FAKE_MAPS_SCRIPT = fs.readFileSync(path.join(__dirname, 'fake-maps.js'), 'utf8');
const MAPS_SCRIPT_URL = /^https:\/\/maps\.googleapis\.com\/maps\/api\/js/;

/** @type {Fixtures<FakeMapsFixtures, {}, PlaywrightTestArgs>} */
const fakeMapsFixtures = {
  fakeMapsConfig: [{}, { option: true }],
  pageErrors: async ({}, use) => use([]),

  page: async ({ page, fakeMapsConfig, pageErrors }, use) => {
    page.on('pageerror', (error) => pageErrors.push(error));
    await page.addInitScript((config) => {
      window.__fakeMapsConfig = config;
    }, fakeMapsConfig);
    await page.route(MAPS_SCRIPT_URL, (route) =>
      route.fulfill({ contentType: 'text/javascript', body: FAKE_MAPS_SCRIPT }),
    );
    await use(page);
    base.expect(pageErrors, 'uncaught errors in the page').toEqual([]);
  },
};

const test = base.test.extend(fakeMapsFixtures);

/**
 * @param {Page} page
 * @param {{ lat: number; lng: number; heading: number }} position
 */
async function saveLastPosition(page, position) {
  await page.addInitScript((value) => {
    localStorage.setItem('virtualVelo.lastPosition', JSON.stringify(value));
  }, position);
}

module.exports = { test, expect: base.expect, saveLastPosition };
