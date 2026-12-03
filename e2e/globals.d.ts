interface FakeMapsLink {
  heading: number;
  pano: string;
}

interface FakeMapsPano {
  lat: number;
  lng: number;
  links: FakeMapsLink[];
}

type FakeMapsGraph = Record<string, FakeMapsPano>;

interface FakeMapsConfig {
  graph?: FakeMapsGraph;
  stepDelayMs?: number;
}

interface FakeMapsState {
  graph: FakeMapsGraph;
  maps: { fittedBounds: unknown; getCenter(): { toJSON(): google.maps.LatLngLiteral } | null }[];
  panoramas: { options: object; setPanoCalls: string[] }[];
  clickMap(lat: number, lng: number, mapIndex?: number): void;
  dragPanorama(degrees: number, index?: number): void;
}

interface Window {
  __fakeMapsConfig?: FakeMapsConfig;
  __fakeMaps: FakeMapsState;
  __riderPositions: google.maps.LatLngLiteral[];
}
