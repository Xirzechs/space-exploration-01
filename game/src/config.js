// VELA DRIFT — tuning, palette and world data in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  thrust: 260,
  maxSpeed: 300,
  drag: 0.35,
  fuelBurn: 5.5,
  fuelMax: 100,
  hullMax: 100,
  hitDamage: 12,
  invulnerable: 1.2,
};

export const ASTEROID = { count: 30, minR: 9, maxR: 26, maxSpeed: 20 };

export const FLARE = { x: 640, y: 430, r: 120, hullDrain: 5 };

export const PALETTE = {
  backdropTop: '#070b1a',
  backdropBottom: '#0d1530',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(16, 120, 130, 0.16)',
  star: '#dfe8ff',
  ship: '#7dd7ff',
  shipFlame: '#ffb347',
  gold: '#f2c94c',
  cyan: '#4fc3f7',
  green: '#57d977',
  red: '#e5534b',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: 'rgba(125, 215, 255, 0.35)',
  text: '#eef1f5',
  muted: '#9aa6bd',
  dim: '#6b7690',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition (most systems charted) is kept between visits (this browser only). */
export const BEST_KEY = 'vela-drift.best';

/**
 * The seven chartable systems of the Lost Reach. Each has a relic except the two
 * stations, which instead refuel the ship. `orbit` is the charting radius from centre.
 */
export const SYSTEMS = [
  {
    id: 'kethra', name: 'Kethra Prime', kind: 'ocean', x: 210, y: 170, r: 46,
    color: '#2f7fd0', accent: '#7fd4ff', ring: false,
    desc: 'Ocean world — tidal farms hum under a teal sea',
    credits: 120, relic: 'Tide Engine', depot: false,
  },
  {
    id: 'sorrel', name: 'Sorrel Dune', kind: 'desert', x: 470, y: 110, r: 38,
    color: '#c98a4b', accent: '#f2c94c', ring: false,
    desc: 'Desert world — glass dunes hide a buried archive',
    credits: 90, relic: null, depot: false,
  },
  {
    id: 'halcyon', name: 'Halcyon Ring', kind: 'gas', x: 890, y: 140, r: 62,
    color: '#d8a24a', accent: '#ffe1a1', ring: true,
    desc: 'Ringed gas giant — storms hide a shepherd moon',
    credits: 150, relic: 'Storm Loom', depot: false,
  },
  {
    id: 'glaciem', name: 'Glaciem', kind: 'ice', x: 915, y: 480, r: 40,
    color: '#a8d8e8', accent: '#ffffff', ring: false,
    desc: 'Ice world — frozen seas, warm vents below',
    credits: 100, relic: null, depot: false,
  },
  {
    id: 'pyraxis', name: 'Pyraxis', kind: 'volcanic', x: 820, y: 540, r: 42,
    color: '#b03a28', accent: '#ff8a5c', ring: false,
    desc: 'Volcanic world — lava rivers, ember glass',
    credits: 130, relic: 'Ember Lens', depot: false,
  },
  {
    id: 'verdant', name: 'Verdant Hollow', kind: 'jungle', x: 300, y: 560, r: 44,
    color: '#3f9e5f', accent: '#9fe870', ring: false,
    desc: 'Jungle world — canopy cities in the mist',
    credits: 110, relic: 'Seed Vault', depot: false,
  },
  {
    id: 'mournstar', name: 'Mournstar', kind: 'derelict', x: 640, y: 300, r: 34,
    color: '#8b93a3', accent: '#e5534b', ring: false,
    desc: 'Derelict ark — silent halls, one beacon alive',
    credits: 200, relic: 'Ark Core', depot: false,
  },
];

/** Refuel stations: not chartable, they restore fuel when the ship docks close. */
export const STATIONS = [
  { id: 'perch', name: 'Beacon Perch', x: 90, y: 430, r: 26 },
  { id: 'kite', name: 'Waystation Kite', x: 940, y: 300, r: 26 },
];

/** Mission-clock labels for the discovery log. */
export const LOG_INTRO = [
  'Expedition briefing: chart all 7 systems, recover 5 relics.',
  'SS Vela away from Beacon Perch. Fuel full, hull sound.',
];
