// FARLIGHT — every tuning number, colour and place in one file.
// The playfield is a fixed 1280x720 logical area: the left 896 pixels are the
// space view, the right 384 are the ship's console (map, resources, log).
// The world itself is 3600x2600 and the camera follows the ship through it.

export const FIELD = { width: 1280, height: 720 };
export const VIEW = { x: 0, y: 0, width: 896, height: 720 };
export const PANEL = { x: 896, width: 384 };
export const WORLD = { width: 3600, height: 2600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 210,
  maxSpeed: 300,
  turnRate: 3.6,
  brake: 280,
  fuelBurn: 1.5,
  fuelMax: 100,
  hullMax: 100,
};

export const SCAN = { range: 330, seconds: 2.2, points: 25 };
export const MINE = { range: 90, speedMax: 90, rate: 14 };
export const DOCK = { range: 110, speedMax: 50 };

/** Prices at Haven Station. Credits buy fuel and hull; cargo sells for credits. */
export const PRICE = {
  fuelPerCredit: 3,
  hullPerCredit: 2,
  refineFuelPerHe3: 5,
  rescueCost: 40,
  rescueFuel: 35,
  sell: { ti: 1, he3: 2, xeno: 5, art: 8 },
};

export const PAR_SECONDS = 360;
export const START_CREDITS = 60;

/** A place worth reaching. deposits are what mining takes from it; scanned is set by play. */
export const BODIES = [
  {
    id: 'haven', name: 'HAVEN STATION', kind: 'station', x: 1150, y: 900, radius: 40,
    palette: { base: '#8b98a8', mid: '#5d6b7d', light: '#d7e0ea', dark: '#39434f', glow: '#ffd23b' },
    deposits: {}, blurb: 'Home. Refuel, refine He-3, sell cargo, repair the hull.',
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'lava', x: 2350, y: 950, radius: 62,
    palette: { base: '#7a2a12', mid: '#c65a1e', light: '#ff8c3b', dark: '#2a0f08', glow: '#ff5a1e' },
    deposits: { ti: 260 }, blurb: 'Lava world. Titanium flows in the cooling crust.',
  },
  {
    id: 'thessa', name: 'THESSA', kind: 'ocean', x: 2700, y: 1550, radius: 74,
    palette: { base: '#0b3d66', mid: '#1470a8', light: '#37b6d9', dark: '#062a44', glow: '#37b6d9' },
    deposits: { he3: 240 }, blurb: 'Ocean world. Helium-3 skimmed from the upper air.',
  },
  {
    id: 'kryos', name: 'KRYOS', kind: 'ice', x: 950, y: 1800, radius: 58,
    palette: { base: '#bfe3ea', mid: '#7fb8cc', light: '#e8f6fa', dark: '#4d8aa3', glow: '#9fdcf0' },
    deposits: { xeno: 170 }, blurb: 'Ice world. Xenocrystals grow in the deep rifts.',
  },
  {
    id: 'pyre', name: 'PYRE', kind: 'desert', x: 2950, y: 2150, radius: 66,
    palette: { base: '#a8763a', mid: '#c99a52', light: '#e8c07a', dark: '#6b4a22', glow: '#e8a34c' },
    deposits: { art: 130 }, blurb: 'Desert world. Precursor artifacts half-buried in the dunes.',
  },
  {
    id: 'nadir', name: 'NADIR', kind: 'rogue', x: 420, y: 420, radius: 80,
    palette: { base: '#241a3a', mid: '#4a3670', light: '#7a5ea8', dark: '#120d1f', glow: '#9a7fe0' },
    deposits: { ti: 120, he3: 120, xeno: 60 }, blurb: 'Rogue planet, far from the sun. Rich in everything. Cold, dark, worth it.',
  },
  {
    id: 'aurel', name: 'AUREL', kind: 'star', x: 1800, y: 1300, radius: 150,
    palette: { base: '#ffdf6b', mid: '#ff9d2e', light: '#fff3b0', dark: '#ff6a00', glow: '#ff9d2e' },
    deposits: {}, blurb: 'The sun. Too hot to approach, too bright to ignore.',
  },
  {
    id: 'meridian', name: 'SS MERIDIAN', kind: 'derelict', x: 2050, y: 2080, radius: 26,
    palette: { base: '#7d838d', mid: '#565d68', light: '#c3cad4', dark: '#33383f', glow: '#ffd23b' },
    deposits: {}, salvage: 120, blurb: 'Derelict freighter, dark for forty years. Her hold may still pay.',
  },
  {
    id: 'shimmer', name: 'THE SHIMMER', kind: 'anomaly', x: 3250, y: 700, radius: 30,
    palette: { base: '#3a2a6b', mid: '#7a4fd0', light: '#c9a8ff', dark: '#1a1030', glow: '#b78cff' },
    deposits: {}, anomalyPoints: 150, blurb: 'Something bends the light here. The survey wants it catalogued.',
  },
];

/** The six worlds the survey must scan to complete the mission. */
export const SURVEY_IDS = ['cinder', 'thessa', 'kryos', 'pyre', 'nadir', 'meridian'];

export const BELTS = [
  { x: 1500, y: 1950, radius: 260, count: 14 },
  { x: 3150, y: 1150, radius: 220, count: 10 },
];

export const RESOURCE_NAMES = { ti: 'TITANIUM', he3: 'HELIUM-3', xeno: 'XENOCRYSTAL', art: 'ARTIFACT' };
export const RESOURCE_COLORS = { ti: '#c9d4de', he3: '#37e0a0', xeno: '#b78cff', art: '#ffd23b' };

export const PALETTE = {
  backdrop: '#04060d',
  spaceTop: '#070b1a',
  spaceBottom: '#03040a',
  nebulaA: 'rgba(88, 60, 160, 0.20)',
  nebulaB: 'rgba(20, 110, 130, 0.18)',
  ship: '#eef4fa',
  shipTrim: '#37c8e8',
  flame: '#ffb347',
  panel: '#0b101d',
  panelEdge: '#1d2942',
  panelLine: '#16203a',
  text: '#e8eef7',
  muted: '#8b96ab',
  dim: '#5a6478',
  accent: '#ffd23b',
  good: '#37e0a0',
  warn: '#ff9d2e',
  bad: '#ff5a4e',
  logTime: '#6f87a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'farlight.best';
