import assert from 'node:assert';
import { once } from 'node:events';
import { afterAll, afterEach, beforeAll, describe, test, vi } from 'vitest';
import WebSocket from 'ws';
import { start } from './index.js';
import * as logic from './public/js/ride-logic.js';

delete process.env.MAP_API_KEY;

/** @type {Record<string, string>} */
const ENTITIES = { '&#34;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };

/**
 * @param {string} html
 * @param {string} name
 */
function dataAttribute(html, name) {
  const match = html.match(new RegExp(`data-${name}="([^"]*)"`));
  if (!match) return undefined;
  return match[1].replace(/&#34;|&#39;|&lt;|&gt;|&amp;/g, (entity) => ENTITIES[entity]);
}

describe('server', () => {
  /** @type {import('./index.js').RideServer} */
  let server;
  /** @type {number} */
  let port;
  /** @type {string} */
  let baseUrl;
  /** @type {string} */
  let wsUrl;

  beforeAll(async () => {
    server = await start(0);
    port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
    baseUrl = `http://127.0.0.1:${port}`;
    wsUrl = `ws://127.0.0.1:${port}`;
  });

  afterAll(() => server.closeAll());

  /** @param {string} path */
  async function get(path) {
    const response = await fetch(baseUrl + path);
    return { status: response.status, type: response.headers.get('content-type') ?? '', body: await response.text() };
  }

  async function connectClient() {
    const client = new WebSocket(wsUrl);
    await once(client, 'open');
    return client;
  }

  /** @param {WebSocket} client */
  function nextMessage(client) {
    return once(client, 'message').then(([data]) => JSON.parse(data.toString()));
  }

  const postForward = () => fetch(`${baseUrl}/forward`, { method: 'POST', body: 'forward' });

  test('U1: GET / lists LAN /forward URLs and whether a key is set', async () => {
    const { status, type, body } = await get('/');
    assert.strictEqual(status, 200);
    assert.match(type, /text\/html/);
    const urls = JSON.parse(String(dataAttribute(body, 'lan-urls')));
    assert.ok(Array.isArray(urls));
    for (const url of urls) assert.match(url, new RegExp(`^http://\\d+\\.\\d+\\.\\d+\\.\\d+:${port}/forward$`));
    assert.notStrictEqual(dataAttribute(body, 'has-key'), undefined);
  });

  test('U2: GET /start renders the journey page with the maps key attribute', async () => {
    const { status, type, body } = await get('/start');
    assert.strictEqual(status, 200);
    assert.match(type, /text\/html/);
    assert.strictEqual(dataAttribute(body, 'maps-key'), '');
  });

  test('U3: GET /bike renders the start position with an empty heading', async () => {
    const { status, body } = await get('/bike?lat=34.32&long=134.17');
    assert.strictEqual(status, 200);
    assert.strictEqual(dataAttribute(body, 'lat'), '34.32');
    assert.strictEqual(dataAttribute(body, 'lng'), '134.17');
    assert.strictEqual(dataAttribute(body, 'heading'), '');
  });

  test('U4: GET /bike accepts heading 0, 72 and 360', async () => {
    for (const heading of ['0', '72', '360']) {
      const { status, body } = await get(`/bike?lat=34.32&long=134.17&heading=${heading}`);
      assert.strictEqual(status, 200, `heading ${heading}`);
      assert.strictEqual(dataAttribute(body, 'heading'), heading);
    }
  });

  test('U5: GET /bike rejects missing, empty, non-numeric and out-of-range coordinates', async () => {
    const queries = [
      '',
      '?long=134',
      '?lat=34',
      '?lat=&long=134',
      '?lat=34&long=',
      '?lat=abc&long=134',
      '?lat=34&long=abc',
      '?lat=-91&long=134',
      '?lat=91&long=134',
      '?lat=34&long=-181',
      '?lat=34&long=181',
    ];
    for (const query of queries) {
      const { status } = await get(`/bike${query}`);
      assert.strictEqual(status, 400, `query "${query}"`);
    }
  });

  test('U6: GET /bike rejects heading -1, 361 and abc', async () => {
    for (const heading of ['-1', '361', 'abc']) {
      const { status } = await get(`/bike?lat=34.32&long=134.17&heading=${heading}`);
      assert.strictEqual(status, 400, `heading ${heading}`);
    }
  });

  test('U7: POST /forward answers 204', async () => {
    const response = await postForward();
    assert.strictEqual(response.status, 204);
  });

  test('U8: POST /forward sends a forward message to every client', async () => {
    const clients = [await connectClient(), await connectClient()];
    const messages = clients.map(nextMessage);
    await postForward();
    assert.deepStrictEqual(await Promise.all(messages), [{ type: 'forward' }, { type: 'forward' }]);
    clients.forEach((client) => client.close());
  });

  test('U9: POST /forward with no clients connected answers 204', async () => {
    const response = await postForward();
    assert.strictEqual(response.status, 204);
  });

  test('U10: a client sending garbage does not stop forward events reaching others', async () => {
    const noisy = await connectClient();
    const listener = await connectClient();
    noisy.send('not json');
    noisy.send(Buffer.from([0, 1, 2, 255]));
    // A frame with reserved bits set is a protocol error on the server side.
    /** @type {WebSocket & { _socket: import('node:net').Socket }} */ (noisy)._socket.write(
      Buffer.from([0xff, 0x80, 0, 0, 0, 0]),
    );
    await once(noisy, 'close');

    const message = nextMessage(listener);
    assert.strictEqual((await postForward()).status, 204);
    assert.deepStrictEqual(await message, { type: 'forward' });
    listener.close();
  });

  test('U11: without MAP_API_KEY the pages render and has-key is false', async () => {
    for (const path of ['/', '/start', '/bike?lat=1&long=1']) {
      assert.strictEqual((await get(path)).status, 200, path);
    }
    assert.strictEqual(dataAttribute((await get('/')).body, 'has-key'), 'false');
  });

  test('U12: GET /locator no longer exists', async () => {
    assert.strictEqual((await get('/locator?lat=1&long=2')).status, 404);
  });
});

describe('ride logic', () => {
  afterEach(() => vi.useRealTimers());

  test('U13: headingDelta is the smallest angle and symmetric', () => {
    assert.strictEqual(logic.headingDelta(350, 10), 20);
    assert.strictEqual(logic.headingDelta(10, 350), 20);
    assert.strictEqual(logic.headingDelta(0, 180), 180);
    assert.strictEqual(logic.headingDelta(180, 0), 180);
    assert.strictEqual(logic.headingDelta(90, 90), 0);
  });

  test('U14: normalizeHeading wraps into [0, 360)', () => {
    assert.strictEqual(logic.normalizeHeading(-15), 345);
    assert.strictEqual(logic.normalizeHeading(360), 0);
    assert.strictEqual(logic.normalizeHeading(725), 5);
    assert.strictEqual(logic.normalizeHeading(72), 72);
  });

  test('U15: turn wraps around north', () => {
    assert.strictEqual(logic.turn(350, 15), 5);
    assert.strictEqual(logic.turn(5, -15), 350);
  });

  test('U16: pickNextLink picks the link closest to the heading', () => {
    const links = [
      { pano: 'a', heading: 90 },
      { pano: 'b', heading: 350 },
      { pano: 'c', heading: 200 },
    ];
    assert.strictEqual(logic.pickNextLink(links, 80)?.pano, 'a');
    assert.strictEqual(logic.pickNextLink(links, 10)?.pano, 'b');
    assert.strictEqual(logic.pickNextLink(links, 190)?.pano, 'c');
    assert.strictEqual(logic.pickNextLink([null, { pano: 'd', heading: 0 }], 180)?.pano, 'd');
    assert.strictEqual(logic.pickNextLink([], 0), null);
    assert.strictEqual(logic.pickNextLink(null, 0), null);
    assert.strictEqual(logic.pickNextLink(undefined, 0), null);
  });

  test('U17: riderImageFor faces right below 180 and left from 180', () => {
    assert.match(logic.riderImageFor(0), /right/);
    assert.match(logic.riderImageFor(179), /right/);
    assert.match(logic.riderImageFor(180), /left/);
    assert.match(logic.riderImageFor(359), /left/);
  });

  test('U18: formatDistance shows kilometres with 2 decimals', () => {
    assert.strictEqual(logic.formatDistance(0), '0.00 km');
    assert.strictEqual(logic.formatDistance(1234), '1.23 km');
  });

  test('U19: formatElapsed shows m:ss, then h:mm:ss past an hour', () => {
    assert.strictEqual(logic.formatElapsed(0), '0:00');
    assert.strictEqual(logic.formatElapsed(59_000), '0:59');
    assert.strictEqual(logic.formatElapsed(65_000), '1:05');
    assert.strictEqual(logic.formatElapsed(3_600_000), '1:00:00');
    assert.strictEqual(logic.formatElapsed((3600 + 4 * 60 + 5) * 1000), '1:04:05');
  });

  test('U20: parseLastPosition accepts only a complete, in-range position', () => {
    assert.deepStrictEqual(logic.parseLastPosition('{"lat":34.3,"lng":134.1,"heading":72}'), {
      lat: 34.3,
      lng: 134.1,
      heading: 72,
    });
    const invalid = [
      'not json',
      null,
      'null',
      '42',
      '{}',
      '{"lat":34.3,"lng":134.1}',
      '{"lat":"34","lng":134.1,"heading":72}',
      '{"lat":91,"lng":134.1,"heading":72}',
      '{"lat":34.3,"lng":-181,"heading":72}',
      '{"lat":34.3,"lng":134.1,"heading":361}',
      '{"lat":34.3,"lng":134.1,"heading":-1}',
    ];
    for (const json of invalid) assert.strictEqual(logic.parseLastPosition(json), null, String(json));
  });

  test('rideUrl builds a /bike link with the heading when there is one', () => {
    assert.strictEqual(logic.rideUrl({ lat: 34.3, lng: 134.1, heading: 72 }), '/bike?lat=34.3&long=134.1&heading=72');
    assert.strictEqual(logic.rideUrl({ lat: 34.3, lng: 134.1 }), '/bike?lat=34.3&long=134.1');
  });

  function deferredStep() {
    /** @type {((value?: unknown) => void)[]} */
    const calls = [];
    const step = () => new Promise((resolve) => calls.push(resolve));
    return { step, calls, finishCurrent: () => calls[calls.length - 1]() };
  }

  const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

  test('U21: step queue runs one step, queues one and drops the rest', async () => {
    const { step, calls, finishCurrent } = deferredStep();
    const queue = logic.createStepQueue(step, 3000);

    assert.strictEqual(queue.request(), true);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(queue.request(), true);
    assert.strictEqual(queue.request(), false);
    assert.strictEqual(calls.length, 1);

    finishCurrent();
    await flushPromises();
    assert.strictEqual(calls.length, 2);

    finishCurrent();
    await flushPromises();
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(queue.request(), true);
    assert.strictEqual(calls.length, 3);
    finishCurrent();
  });

  test('U22: step queue releases a step that never finishes after the timeout', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const { step, calls } = deferredStep();
    const queue = logic.createStepQueue(step, 3000);

    queue.request();
    queue.request();
    vi.advanceTimersByTime(2999);
    await flushPromises();
    assert.strictEqual(calls.length, 1);

    vi.advanceTimersByTime(1);
    await flushPromises();
    assert.strictEqual(calls.length, 2);
  });
});
