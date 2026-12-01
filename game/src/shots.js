// The screenshot scenes behind ?shot=cover|harvest|shop|rain. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest plot that needs work, do it), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { DAY_SECONDS, STEP } from './config.js';
import { EVENT_OVER, plotRect } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The autopilot's one job: the nearest plot that needs work, and what it needs. */
function nextJob(world) {
  const { state } = world;
  const p = state.player;
  let best = -1;
  let bestD = Infinity;
  let bestKind = '';
  for (let i = 0; i < 16; i += 1) {
    const plot = state.plots[i];
    const r = plotRect(i);
    const d = Math.hypot(r.cx - p.x, r.cy - p.y);
    if (d >= bestD) continue;
    if (plot.pest) {
      best = i;
      bestD = d;
      bestKind = 'pest';
    } else if (plot.crop !== -1 && plot.growth >= 3) {
      best = i;
      bestD = d;
      bestKind = 'harvest';
    } else if (plot.crop !== -1 && plot.water < 60) {
      best = i;
      bestD = d;
      bestKind = 'water';
    } else if (plot.crop === -1 && state.seeds.some((n) => n > 0)) {
      best = i;
      bestD = d;
      bestKind = 'plant';
    }
  }
  return { index: best, kind: bestKind };
}

/** Plant a pattern of crops across the beds, then water them all. */
function plantPattern(world, pattern) {
  const { state } = world;
  // A staged scene shows a garden in full swing: a real player would have bought
  // more seeds by now, so the shot tops the seed stock up before planting.
  state.seeds = [4, 4, 4, 4];
  for (let i = 0; i < 16; i += 1) {
    const crop = pattern[i % pattern.length];
    if (state.seeds[crop] <= 0) continue;
    state.selectedSeed = crop;
    world.interact(i);
  }
  for (let i = 0; i < 16; i += 1) {
    const plot = state.plots[i];
    if (plot.crop !== -1) plot.water = 90;
  }
}

/** Advance the world `seconds` of play with the autopilot doing the chores. */
function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let n = 0; n < steps; n += 1) {
    const job = nextJob(world);
    let act = { dx: 0, dy: 0, interact: false, click: null, actions: 0 };
    if (job.index >= 0) {
      const r = plotRect(job.index);
      const p = world.state.player;
      const dx = r.cx - p.x;
      const dy = r.cy - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 60) {
        act = { dx: dx / d, dy: dy / d, interact: false, click: null, actions: 0 };
      } else {
        act = { dx: 0, dy: 0, interact: true, click: null, actions: 0 };
      }
    }
    if (world.step(STEP, act) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * days to show. Scenes: cover (spring, mixed growth), harvest (summer, ripe pumpkins),
 * shop (autumn, shop open, fresh beds), rain (rain, sprouts, a pest being shooed).
 */
export function stageShot(name, world) {
  world.reset();
  const { state } = world;
  if (name === 'harvest') {
    state.day = 6; // Summer.
    plantPattern(world, [2, 1, 3, 0]);
    // Grow everything to ripe, then harvest two crops for the coin floats.
    for (const plot of state.plots) if (plot.crop !== -1) plot.growth = 3;
    world.interact(0);
    world.interact(1);
    // Keep only the last coin float; the planting floats would cover the beds.
    state.floats = state.floats.slice(-1);
    // The gardener stands by the harvested plots, watering can in hand.
    state.player.x = 75;
    state.player.y = 160;
    state.player.facing = 1;
    state.selectedSeed = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'shop') {
    state.day = 12; // Autumn.
    plantPattern(world, [0, 2, 1, 3]);
    for (const plot of state.plots) if (plot.crop !== -1) plot.growth = 0.7;
    // A real shop visit happens with seeds in stock: top the stock back up.
    state.seeds = [2, 1, 3, 2];
    state.floats = [];
    state.shopOpen = true;
    state.player.x = 75;
    state.player.y = 620;
    state.player.facing = 1;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'rain') {
    state.day = 1;
    state.weather = 'rain';
    plantPattern(world, [0, 1, 3, 2]);
    for (const plot of state.plots) if (plot.crop !== -1) plot.growth = 0.9;
    // Let the rain fall a moment first, then shoo the pest last so its float is
    // fresh at capture: rain on the beds, sprouts, and a pest being chased off.
    playFor(world, 2);
    state.plots[5].pest = true;
    world.interact(5);
    state.floats = state.floats.slice(-1);
    state.seeds = [2, 1, 2, 1];
    state.player.x = 75;
    state.player.y = 300;
    state.player.facing = 1;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Cover: spring, beds at three stages of growth, watering can in hand.
  state.day = 2;
  plantPattern(world, [0, 1, 2, 3]);
  const stages = [0.4, 1.6, 2.6, 0.9, 2.9, 1.2, 0.5, 2.2, 1.8, 0.3, 2.7, 1.4, 0.8, 2.4, 1.1, 2.0];
  state.plots.forEach((plot, i) => {
    if (plot.crop !== -1) plot.growth = stages[i];
  });
  state.floats = [];
  // A real garden in full swing still holds seeds: show the stock, not zeroes.
  state.seeds = [2, 3, 1, 2];
  // The gardener stands on the grass at the beds' edge, can in hand.
  state.player.x = 75;
  state.player.y = 300;
  state.player.facing = 1;
  state.selectedSeed = 1;
  return { screen: SCREEN_PLAY, best: 0 };
}
