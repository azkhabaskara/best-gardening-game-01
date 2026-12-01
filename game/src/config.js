// Harvest Hollow — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of play in one in-game day; a season is SEASON_DAYS days. */
export const DAY_SECONDS = 40;
export const SEASON_DAYS = 6;

export const PLAYER = { width: 30, height: 38, speed: 260 };

/** Four beds (rows) of four plots. Each bed is one long soil strip. */
export const BEDS = { x: 90, y: 108, bedWidth: 1100, bedHeight: 104, gapY: 22, plots: 4 };
export const PLOT = { width: 252, height: 84, gapX: 30 };

/** Crops: days to grow, seed cost, sale price, favourite season, colour, mature height. */
export const CROPS = [
  { id: 'carrot', name: 'Wortel', days: 2, seed: 5, price: 12, season: 0, colour: '#e8862e', leaf: '#3f9e4d' },
  { id: 'tomato', name: 'Tomat', days: 3, seed: 8, price: 20, season: 1, colour: '#d9382b', leaf: '#2e8b3a' },
  { id: 'pumpkin', name: 'Labu', days: 4, seed: 12, price: 34, season: 2, colour: '#e07b1f', leaf: '#2f7d32' },
  { id: 'sunflower', name: 'Bunga Matahari', days: 3, seed: 9, price: 24, season: 1, colour: '#f2c230', leaf: '#3a8f3f' },
];

/** Seasons: name, palette accent, best crop of the season. */
export const SEASONS = [
  { name: 'Semi', sky: '#bfe3a8', accent: '#7ec850' },
  { name: 'Panas', sky: '#ffe9a8', accent: '#f2a93b' },
  { name: 'Gugur', sky: '#f2c48d', accent: '#c97b2d' },
  { name: 'Dingin', sky: '#cfe4f2', accent: '#7fb3d5' },
];

export const WEATHER = {
  sun: { name: 'Cerah', grow: 1.15, rain: false },
  cloud: { name: 'Berawan', grow: 1.0, rain: false },
  rain: { name: 'Hujan', grow: 1.1, rain: true },
};

/** Shop wares: seeds by crop, compost (one plot grows 50% faster), sprinkler (auto-waters). */
export const SHOP = {
  compostCost: 15,
  sprinklerCost: 60,
  startCoins: 40,
  startSeeds: [3, 2, 1, 2],
};

export const PALETTE = {
  grass: '#79c25a',
  grassDark: '#6ab04e',
  soil: '#8b5a2b',
  soilWet: '#6b4420',
  soilDry: '#a97a45',
  bedEdge: '#5d3a17',
  hud: '#fff8e1',
  hudEdge: '#d9c48a',
  text: '#2b2118',
  muted: '#7a6a55',
  player: '#3b6fd4',
  hat: '#f2c230',
  can: '#9aa5b1',
  water: '#4fc3f7',
  pest: '#2b2118',
  coin: '#f2c230',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'harvest-hollow.best';
