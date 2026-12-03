'use strict';

const express = require('express');
const os = require('node:os');
const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');

const DEFAULT_PORT = 3000;

/** @typedef {import('node:http').Server & { closeAll: () => Promise<void> }} RideServer */

/** @param {import('node:http').Server} server */
function portOf(server) {
  return /** @type {import('node:net').AddressInfo} */ (server.address()).port;
}

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 */
function parseNumberInRange(value, min, max) {
  if (typeof value !== 'string' || value.trim() === '') return NaN;
  const number = Number(value);
  return number >= min && number <= max ? number : NaN;
}

/** @param {number} port */
function lanForwardUrls(port) {
  return Object.values(os.networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => `http://${address.address}:${port}/forward`);
}

/** @param {import('express').Request['query']} query */
function parseRideQuery(query) {
  const lat = parseNumberInRange(query.lat, -90, 90);
  const lng = parseNumberInRange(query.long, -180, 180);
  const heading = query.heading === undefined ? null : parseNumberInRange(query.heading, 0, 360);
  if ([lat, lng, heading].some(Number.isNaN)) return null;
  return { lat, lng, heading };
}

/**
 * @param {{ mapsKey: string, getPort: () => number, broadcastForward: () => void }} options
 */
function createApp({ mapsKey, getPort, broadcastForward }) {
  const app = express();
  app.set('views', path.join(__dirname, 'views'));
  app.set('view engine', 'ejs');
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/', (req, res) => {
    const port = getPort();
    res.render('pages/home', {
      lanUrls: lanForwardUrls(port),
      localForwardUrl: `http://localhost:${port}/forward`,
      hasKey: Boolean(mapsKey),
    });
  });

  app.get('/start', (req, res) => res.render('pages/journey', { mapsKey }));

  app.get('/bike', (req, res) => {
    const ride = parseRideQuery(req.query);
    if (!ride) return res.status(400).send('Invalid lat, long or heading');
    res.render('pages/ride', { mapsKey, ...ride });
  });

  app.post('/forward', (req, res) => {
    broadcastForward();
    res.sendStatus(204);
  });

  return app;
}

/**
 * @param {number} [port]
 * @returns {Promise<RideServer>}
 */
function start(port = DEFAULT_PORT) {
  const mapsKey = process.env.MAP_API_KEY || '';
  /** @type {WebSocketServer} */
  let wss;
  const broadcastForward = () => {
    const message = JSON.stringify({ type: 'forward' });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(message);
    }
  };

  /** @type {RideServer} */
  let server;
  const getPort = () => portOf(server);
  const app = createApp({ mapsKey, getPort, broadcastForward });

  return new Promise((resolve, reject) => {
    server = /** @type {RideServer} */ (app.listen(port));
    server.once('error', reject);
    server.once('listening', () => {
      wss = new WebSocketServer({ server });
      wss.on('connection', (socket) => {
        socket.on('error', (error) => console.log(`WebSocket client error: ${error.message}`));
      });
      server.closeAll = () =>
        new Promise((done) => {
          for (const client of wss.clients) client.terminate();
          wss.close();
          server.close(() => done());
          server.closeAllConnections();
        });
      resolve(server);
    });
  });
}

/** @param {number} port */
function startupLine(port) {
  const urls = lanForwardUrls(port);
  const device = urls.length ? urls.join(', ') : 'no LAN address found';
  return `Virtual-Velo running at http://localhost:${port} - sensor board address: ${device}`;
}

if (require.main === module) {
  start(Number(process.env.PORT) || DEFAULT_PORT).then((server) => {
    console.log(startupLine(portOf(server)));
  });
}

module.exports = { start, parseNumberInRange };
