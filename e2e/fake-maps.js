// Test double for the parts of the Google Maps JS API the app uses. Served in
// place of https://maps.googleapis.com/maps/api/js by e2e/fixtures.js.
// Markers, info windows and the panorama render as plain DOM so tests can
// observe and click them. Tests reach internals through window.__fakeMaps.
(() => {
  const EARTH_RADIUS_METRES = 6378137;
  const config = window.__fakeMapsConfig ?? {};
  const graph = config.graph ?? defaultGraph();
  const stepDelayMs = config.stepDelayMs ?? 20;

  // A road of ten panoramas running east from the first preset, 0.001 deg
  // (about 92 m) apart, with one side road going north from the start.
  function defaultGraph() {
    const start = { lat: 34.322007, lng: 134.17311 };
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
    constructor(latOrLiteral, lng) {
      const literal = typeof latOrLiteral === 'object' ? latOrLiteral : { lat: latOrLiteral, lng };
      this._lat = typeof literal.lat === 'function' ? literal.lat() : literal.lat;
      this._lng = typeof literal.lng === 'function' ? literal.lng() : literal.lng;
    }
    lat() { return this._lat; }
    lng() { return this._lng; }
    equals(other) { return other && this._lat === other.lat() && this._lng === other.lng(); }
    toJSON() { return { lat: this._lat, lng: this._lng }; }
  }

  const toLatLng = (value) => (value instanceof LatLng ? value : new LatLng(value));

  function distanceBetween(a, b) {
    const from = toLatLng(a);
    const to = toLatLng(b);
    const rad = (degrees) => (degrees * Math.PI) / 180;
    const dLat = rad(to.lat() - from.lat());
    const dLng = rad(to.lng() - from.lng());
    const h = Math.sin(dLat / 2) ** 2
      + Math.cos(rad(from.lat())) * Math.cos(rad(to.lat())) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(h));
  }

  function nearestPano(location, radiusMetres) {
    let best = null;
    for (const [id, pano] of Object.entries(graph)) {
      const distance = distanceBetween(location, pano);
      if (distance <= radiusMetres && (!best || distance < best.distance)) best = { id, distance };
    }
    return best?.id ?? null;
  }

  class LatLngBounds {
    constructor() { this.box = null; }
    extend(value) {
      const point = toLatLng(value);
      const [lat, lng] = [point.lat(), point.lng()];
      this.box = this.box
        ? {
          south: Math.min(this.box.south, lat), north: Math.max(this.box.north, lat),
          west: Math.min(this.box.west, lng), east: Math.max(this.box.east, lng),
        }
        : { south: lat, north: lat, west: lng, east: lng };
      return this;
    }
    contains(value) {
      const point = toLatLng(value);
      return Boolean(this.box) && point.lat() >= this.box.south && point.lat() <= this.box.north
        && point.lng() >= this.box.west && point.lng() <= this.box.east;
    }
    toJSON() { return this.box; }
  }

  class EventTarget {
    constructor() { this.listeners = {}; }
    addListener(name, handler) {
      (this.listeners[name] ??= []).push(handler);
      return { remove: () => { this.listeners[name] = this.listeners[name].filter((h) => h !== handler); } };
    }
    trigger(name, ...args) { (this.listeners[name] ?? []).slice().forEach((handler) => handler(...args)); }
  }

  const fake = {
    graph,
    maps: [],
    markers: [],
    panoramas: [],
    clickMap(lat, lng, mapIndex = 0) {
      fake.maps[mapIndex].trigger('click', { latLng: new LatLng(lat, lng) });
    },
    dragPanorama(degrees, index = 0) {
      const panorama = fake.panoramas[index];
      panorama.setPov({ heading: panorama.pov.heading + degrees, pitch: panorama.pov.pitch });
    },
  };

  class Map extends EventTarget {
    constructor(element, options = {}) {
      super();
      this.element = element;
      this.options = options;
      this.center = options.center ? toLatLng(options.center) : null;
      this.zoom = options.zoom;
      this.fittedBounds = null;
      element.dataset.fakeMap = '';
      fake.maps.push(this);
    }
    setCenter(value) { this.center = toLatLng(value); this.element.dataset.center = JSON.stringify(this.center); }
    panTo(value) { this.setCenter(value); }
    getCenter() { return this.center; }
    setZoom(zoom) { this.zoom = zoom; }
    getZoom() { return this.zoom; }
    fitBounds(bounds) { this.fittedBounds = bounds.toJSON(); }
  }

  class Marker extends EventTarget {
    constructor(options = {}) {
      super();
      this.options = options;
      this.position = options.position ? toLatLng(options.position) : null;
      this.icon = options.icon;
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
    setMap(map) {
      this.map = map;
      if (map) map.element.append(this.node);
      else this.node.remove();
    }
    getMap() { return this.map; }
    setPosition(value) { this.position = toLatLng(value); this.render(); }
    getPosition() { return this.position; }
    setIcon(icon) { this.icon = icon; this.render(); }
    getIcon() { return this.icon; }
    getTitle() { return this.options.title; }
  }

  class InfoWindow extends EventTarget {
    constructor(options = {}) {
      super();
      this.content = options.content ?? '';
      this.node = document.createElement('div');
      this.node.className = 'fake-info-window';
    }
    setContent(content) { this.content = content; }
    getContent() { return this.content; }
    open(mapOrOptions, anchorArgument) {
      const { map, anchor } = mapOrOptions instanceof Map
        ? { map: mapOrOptions, anchor: anchorArgument }
        : mapOrOptions;
      this.node.replaceChildren(this.content);
      const position = anchor?.getPosition();
      this.node.dataset.lat = position?.lat() ?? '';
      this.node.dataset.lng = position?.lng() ?? '';
      map.element.append(this.node);
    }
    close() { this.node.remove(); }
  }

  class StreetViewPanorama extends EventTarget {
    constructor(element, options = {}) {
      super();
      this.options = options;
      this.pov = { heading: 0, pitch: 0, ...options.pov };
      this.pano = null;
      this.position = null;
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
    arrive(id) {
      this.pano = id;
      this.position = new LatLng(graph[id]);
      this.render();
      this.trigger('pano_changed');
      this.trigger('position_changed');
      this.trigger('links_changed');
    }
    setPano(id) {
      this.setPanoCalls.push(id);
      this.pano = id;
      this.render();
      setTimeout(() => this.arrive(id), stepDelayMs);
    }
    getPano() { return this.pano; }
    getPosition() { return this.position; }
    getLinks() {
      if (!this.pano) return [];
      return graph[this.pano].links.map((link) => ({ ...link, description: '' }));
    }
    getPov() { return { ...this.pov }; }
    setPov(pov) {
      this.pov = { ...pov };
      this.render();
      this.trigger('pov_changed');
    }
    setOptions(options) { Object.assign(this.options, options); }
  }

  class StreetViewService {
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

  class Point { constructor(x, y) { this.x = x; this.y = y; } }
  class Size { constructor(width, height) { this.width = width; this.height = height; } }

  const event = {
    addListener: (target, name, handler) => target.addListener(name, handler),
    trigger: (target, name, ...args) => target.trigger(name, ...args),
  };

  window.google = {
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
  };
  window.__fakeMaps = fake;

  const callback = new URL(document.currentScript.src).searchParams.get('callback');
  fake.loadUrl = document.currentScript.src;
  window[callback]();
})();
