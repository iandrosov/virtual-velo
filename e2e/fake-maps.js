// Test double for the parts of the Google Maps JS API the app uses. Served in
// place of https://maps.googleapis.com/maps/api/js by e2e/fixtures.js.
// Markers, info windows and the panorama render as plain DOM so tests can
// observe and click them. Tests reach internals through window.__fakeMaps.
(() => {
  /** @typedef {google.maps.LatLngLiteral | LatLng} LatLngLike */
  /** @typedef {(...args: unknown[]) => void} Handler */

  const EARTH_RADIUS_METRES = 6378137;
  const config = window.__fakeMapsConfig ?? {};
  const graph = config.graph ?? defaultGraph();
  const stepDelayMs = config.stepDelayMs ?? 20;

  // A road of ten panoramas running east from the first preset, 0.001 deg
  // (about 92 m) apart, with one side road going north from the start.
  /** @returns {FakeMapsGraph} */
  function defaultGraph() {
    const start = { lat: 34.483568, lng: 134.199027 };
    /** @type {FakeMapsGraph} */
    const road = {};
    for (let i = 0; i < 10; i += 1) {
      const links = [];
      if (i < 9) links.push({ heading: 90, pano: `p${i + 1}` });
      if (i > 0) links.push({ heading: 270, pano: `p${i - 1}` });
      road[`p${i}`] = { lat: start.lat, lng: start.lng + i * 0.001, links };
    }
    road.p0.links.push({ heading: 0, pano: 'n1' });
    road.n1 = { lat: start.lat + 0.001, lng: start.lng, links: [{ heading: 180, pano: 'p0' }] };
    return road;
  }

  class LatLng {
    /**
     * @param {number | LatLngLike} latOrLiteral
     * @param {number} [lng]
     */
    constructor(latOrLiteral, lng) {
      /** @type {LatLngLike} */
      const literal =
        typeof latOrLiteral === 'object' ? latOrLiteral : { lat: latOrLiteral, lng: /** @type {number} */ (lng) };
      /** @type {number} */
      this._lat = typeof literal.lat === 'function' ? literal.lat() : literal.lat;
      /** @type {number} */
      this._lng = typeof literal.lng === 'function' ? literal.lng() : literal.lng;
    }
    lat() {
      return this._lat;
    }
    lng() {
      return this._lng;
    }
    /** @param {LatLng | null} other */
    equals(other) {
      return other && this._lat === other.lat() && this._lng === other.lng();
    }
    toJSON() {
      return { lat: this._lat, lng: this._lng };
    }
  }

  /** @param {LatLngLike} value */
  const toLatLng = (value) => (value instanceof LatLng ? value : new LatLng(value));

  /**
   * @param {LatLngLike} a
   * @param {LatLngLike} b
   */
  function distanceBetween(a, b) {
    const from = toLatLng(a);
    const to = toLatLng(b);
    const rad = (/** @type {number} */ degrees) => (degrees * Math.PI) / 180;
    const dLat = rad(to.lat() - from.lat());
    const dLng = rad(to.lng() - from.lng());
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat())) * Math.cos(rad(to.lat())) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(h));
  }

  /**
   * @param {LatLngLike} location
   * @param {number} radiusMetres
   */
  function nearestPano(location, radiusMetres) {
    let best = null;
    for (const [id, pano] of Object.entries(graph)) {
      const distance = distanceBetween(location, pano);
      if (distance <= radiusMetres && (!best || distance < best.distance)) best = { id, distance };
    }
    return best?.id ?? null;
  }

  class LatLngBounds {
    constructor() {
      /** @type {{ south: number; north: number; west: number; east: number } | null} */
      this.box = null;
    }
    /** @param {LatLngLike} value */
    extend(value) {
      const point = toLatLng(value);
      const [lat, lng] = [point.lat(), point.lng()];
      this.box = this.box
        ? {
            south: Math.min(this.box.south, lat),
            north: Math.max(this.box.north, lat),
            west: Math.min(this.box.west, lng),
            east: Math.max(this.box.east, lng),
          }
        : { south: lat, north: lat, west: lng, east: lng };
      return this;
    }
    /** @param {LatLngLike} value */
    contains(value) {
      const point = toLatLng(value);
      return (
        this.box !== null &&
        point.lat() >= this.box.south &&
        point.lat() <= this.box.north &&
        point.lng() >= this.box.west &&
        point.lng() <= this.box.east
      );
    }
    toJSON() {
      return this.box;
    }
  }

  class EventTarget {
    constructor() {
      /** @type {Record<string, Handler[]>} */
      this.listeners = {};
    }
    /**
     * @param {string} name
     * @param {Handler} handler
     */
    addListener(name, handler) {
      (this.listeners[name] ??= []).push(handler);
      return {
        remove: () => {
          this.listeners[name] = this.listeners[name].filter((h) => h !== handler);
        },
      };
    }
    /**
     * @param {string} name
     * @param {unknown[]} args
     */
    trigger(name, ...args) {
      (this.listeners[name] ?? []).slice().forEach((handler) => handler(...args));
    }
  }

  const fake = {
    graph,
    /** @type {Map[]} */
    maps: [],
    /** @type {Marker[]} */
    markers: [],
    /** @type {StreetViewPanorama[]} */
    panoramas: [],
    loadUrl: '',
    /**
     * @param {number} lat
     * @param {number} lng
     */
    clickMap(lat, lng, mapIndex = 0) {
      fake.maps[mapIndex].trigger('click', { latLng: new LatLng(lat, lng) });
    },
    /** @param {number} degrees */
    dragPanorama(degrees, index = 0) {
      const panorama = fake.panoramas[index];
      panorama.setPov({ heading: panorama.pov.heading + degrees, pitch: panorama.pov.pitch });
    },
  };

  class Map extends EventTarget {
    /**
     * @param {HTMLElement} element
     * @param {{ center?: LatLngLike; zoom?: number }} [options]
     */
    constructor(element, options = {}) {
      super();
      this.element = element;
      this.options = options;
      this.center = options.center ? toLatLng(options.center) : null;
      this.zoom = options.zoom;
      /** @type {unknown} */
      this.fittedBounds = null;
      element.dataset.fakeMap = '';
      fake.maps.push(this);
    }
    /** @param {LatLngLike} value */
    setCenter(value) {
      this.center = toLatLng(value);
      this.element.dataset.center = JSON.stringify(this.center);
    }
    /** @param {LatLngLike} value */
    panTo(value) {
      this.setCenter(value);
    }
    getCenter() {
      return this.center;
    }
    /** @param {number} zoom */
    setZoom(zoom) {
      this.zoom = zoom;
    }
    getZoom() {
      return this.zoom;
    }
    /** @param {LatLngBounds} bounds */
    fitBounds(bounds) {
      this.fittedBounds = bounds.toJSON();
    }
  }

  /** @typedef {string | { url: string }} MarkerIcon */

  class Marker extends EventTarget {
    /**
     * @param {{ position?: LatLngLike; icon?: MarkerIcon; map?: Map; label?: string | { text: string }; title?: string }} [options]
     */
    constructor(options = {}) {
      super();
      this.options = options;
      this.position = options.position ? toLatLng(options.position) : null;
      /** @type {MarkerIcon | undefined} */
      this.icon = options.icon;
      /** @type {Map | null | undefined} */
      this.map = undefined;
      this.node = document.createElement('button');
      this.node.type = 'button';
      this.node.className = 'fake-marker';
      this.node.addEventListener('click', () => this.trigger('click'));
      fake.markers.push(this);
      this.render();
      if (options.map) this.setMap(options.map);
    }
    render() {
      const label = this.options.label;
      Object.assign(this.node.dataset, {
        title: this.options.title ?? '',
        label: typeof label === 'object' ? label.text : (label ?? ''),
        icon: typeof this.icon === 'object' ? this.icon.url : (this.icon ?? ''),
        lat: this.position?.lat() ?? '',
        lng: this.position?.lng() ?? '',
      });
    }
    /** @param {Map | null} map */
    setMap(map) {
      this.map = map;
      if (map) map.element.append(this.node);
      else this.node.remove();
    }
    getMap() {
      return this.map;
    }
    /** @param {LatLngLike} value */
    setPosition(value) {
      this.position = toLatLng(value);
      this.render();
    }
    getPosition() {
      return this.position;
    }
    /** @param {MarkerIcon} icon */
    setIcon(icon) {
      this.icon = icon;
      this.render();
    }
    getIcon() {
      return this.icon;
    }
    getTitle() {
      return this.options.title;
    }
  }

  class InfoWindow extends EventTarget {
    /** @param {{ content?: string | Node }} [options] */
    constructor(options = {}) {
      super();
      this.content = options.content ?? '';
      this.node = document.createElement('div');
      this.node.className = 'fake-info-window';
    }
    /** @param {string | Node} content */
    setContent(content) {
      this.content = content;
    }
    getContent() {
      return this.content;
    }
    /**
     * @param {Map | { map: Map; anchor?: Marker }} mapOrOptions
     * @param {Marker} [anchorArgument]
     */
    open(mapOrOptions, anchorArgument) {
      const { map, anchor } =
        mapOrOptions instanceof Map ? { map: mapOrOptions, anchor: anchorArgument } : mapOrOptions;
      this.node.replaceChildren(this.content);
      const position = anchor?.getPosition();
      this.node.dataset.lat = String(position?.lat() ?? '');
      this.node.dataset.lng = String(position?.lng() ?? '');
      map.element.append(this.node);
    }
    close() {
      this.node.remove();
    }
  }

  class StreetViewPanorama extends EventTarget {
    /**
     * @param {HTMLElement} element
     * @param {{ pov?: { heading: number; pitch: number }; position?: LatLngLike }} [options]
     */
    constructor(element, options = {}) {
      super();
      this.options = options;
      this.pov = { heading: 0, pitch: 0, ...options.pov };
      /** @type {string | null} */
      this.pano = null;
      /** @type {LatLng | null} */
      this.position = null;
      /** @type {string[]} */
      this.setPanoCalls = [];
      this.node = document.createElement('div');
      this.node.className = 'fake-panorama';
      element.append(this.node);
      fake.panoramas.push(this);
      this.render();
      if (options.position) {
        const id = nearestPano(options.position, 50);
        if (id) setTimeout(() => this.arrive(id), stepDelayMs);
      }
    }
    render() {
      Object.assign(this.node.dataset, {
        pano: this.pano ?? '',
        heading: this.pov.heading,
        lat: this.position?.lat() ?? '',
        lng: this.position?.lng() ?? '',
      });
    }
    /** @param {string} id */
    arrive(id) {
      this.pano = id;
      this.position = new LatLng(graph[id]);
      this.render();
      this.trigger('pano_changed');
      this.trigger('position_changed');
      this.trigger('links_changed');
    }
    /** @param {string} id */
    setPano(id) {
      this.setPanoCalls.push(id);
      this.pano = id;
      this.render();
      setTimeout(() => this.arrive(id), stepDelayMs);
    }
    getPano() {
      return this.pano;
    }
    getPosition() {
      return this.position;
    }
    getLinks() {
      if (!this.pano) return [];
      return graph[this.pano].links.map((link) => ({ ...link, description: '' }));
    }
    getPov() {
      return { ...this.pov };
    }
    /** @param {{ heading: number; pitch: number }} pov */
    setPov(pov) {
      this.pov = { ...pov };
      this.render();
      this.trigger('pov_changed');
    }
    /** @param {object} options */
    setOptions(options) {
      Object.assign(this.options, options);
    }
  }

  class StreetViewService {
    /** @param {{ location: LatLngLike; radius?: number }} request */
    getPanorama({ location, radius = 50 }) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const id = nearestPano(location, radius);
          if (!id) {
            reject(Object.assign(new Error('ZERO_RESULTS'), { code: 'ZERO_RESULTS' }));
            return;
          }
          resolve({ data: { location: { pano: id, latLng: new LatLng(graph[id]), description: '' } } });
        }, 0);
      });
    }
  }

  class Point {
    /**
     * @param {number} x
     * @param {number} y
     */
    constructor(x, y) {
      this.x = x;
      this.y = y;
    }
  }
  class Size {
    /**
     * @param {number} width
     * @param {number} height
     */
    constructor(width, height) {
      this.width = width;
      this.height = height;
    }
  }

  const event = {
    addListener: (/** @type {EventTarget} */ target, /** @type {string} */ name, /** @type {Handler} */ handler) =>
      target.addListener(name, handler),
    trigger: (/** @type {EventTarget} */ target, /** @type {string} */ name, /** @type {unknown[]} */ ...args) =>
      target.trigger(name, ...args),
  };

  window.google = /** @type {typeof google} */ (
    /** @type {unknown} */ ({
      maps: {
        LatLng,
        LatLngBounds,
        Map,
        Marker,
        InfoWindow,
        StreetViewPanorama,
        StreetViewService,
        Point,
        Size,
        event,
        ControlPosition: { RIGHT_CENTER: 'RIGHT_CENTER', RIGHT_BOTTOM: 'RIGHT_BOTTOM', RIGHT_TOP: 'RIGHT_TOP' },
        StreetViewSource: { DEFAULT: 'default', OUTDOOR: 'outdoor', GOOGLE: 'google' },
        StreetViewStatus: { OK: 'OK', ZERO_RESULTS: 'ZERO_RESULTS', UNKNOWN_ERROR: 'UNKNOWN_ERROR' },
        geometry: { spherical: { computeDistanceBetween: distanceBetween } },
      },
    })
  );
  window.__fakeMaps = fake;

  const script = /** @type {HTMLScriptElement} */ (document.currentScript);
  const callback = /** @type {string} */ (new URL(script.src).searchParams.get('callback'));
  fake.loadUrl = script.src;
  Reflect.get(window, callback)();
})();
