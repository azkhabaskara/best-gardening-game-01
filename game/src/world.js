// Harvest Hollow's state: plots, crops, water, pests, weather, seasons, shop and coins.
// One fixed step advances growth, water and the day; actions plant, water, harvest, shoo.

import { BEDS, CROPS, DAY_SECONDS, FIELD, PLOT, PLAYER, SEASONS, SEASON_DAYS, SHOP, STEP, WEATHER } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_PEST = 16;
export const EVENT_OVER = 32;

/** Plot centres, bed by bed: bed b holds plots b*4 .. b*4+3. */
export function plotRect(index) {
  const bed = Math.floor(index / 4);
  const slot = index % 4;
  return {
    x: BEDS.x + slot * (PLOT.width + PLOT.gapX),
    y: BEDS.y + bed * (BEDS.bedHeight + BEDS.gapY) + (BEDS.bedHeight - PLOT.height) / 2,
    width: PLOT.width,
    height: PLOT.height,
    cx: BEDS.x + slot * (PLOT.width + PLOT.gapX) + PLOT.width / 2,
    cy: BEDS.y + bed * (BEDS.bedHeight + BEDS.gapY) + BEDS.bedHeight / 2,
  };
}

export function createWorld(random) {
  const state = {
    day: 0,
    timeOfDay: 0,
    weather: 'sun',
    coins: SHOP.startCoins,
    seeds: [...SHOP.startSeeds],
    harvest: [0, 0, 0, 0],
    totalHarvest: 0,
    plots: [],
    player: { x: FIELD.width / 2, y: 660, facing: 1 },
    selectedSeed: 0,
    shopOpen: false,
    shopSel: 0,
    floats: [],
    rain: [],
    over: false,
  };

  function reset() {
    state.day = 0;
    state.timeOfDay = 0;
    state.weather = 'sun';
    state.coins = SHOP.startCoins;
    state.seeds = [...SHOP.startSeeds];
    state.harvest = [0, 0, 0, 0];
    state.totalHarvest = 0;
    state.plots = [];
    for (let i = 0; i < 16; i += 1) state.plots.push({ crop: -1, growth: 0, water: 40, pest: false, pestAge: 0, compost: false, sprinkler: false });
    state.player = { x: FIELD.width / 2, y: 660, facing: 1 };
    state.selectedSeed = 0;
    state.shopOpen = false;
    state.shopSel = 0;
    state.floats = [];
    state.rain = [];
    state.over = false;
  }

  function seasonIndex() {
    return Math.floor(state.day / SEASON_DAYS) % 4;
  }

  function dayInSeason() {
    return (state.day % SEASON_DAYS) + 1;
  }

  /** The plot nearest to a point, or -1 when none is within `reach` pixels. */
  function nearestPlot(x, y, reach) {
    let best = -1;
    let bestD = reach;
    for (let i = 0; i < 16; i += 1) {
      const r = plotRect(i);
      const d = Math.hypot(r.cx - x, r.cy - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function float(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, life: 1.2 });
  }

  function plant(index) {
    const plot = state.plots[index];
    const crop = state.selectedSeed;
    if (plot.crop !== -1 || state.seeds[crop] <= 0) return 0;
    plot.crop = crop;
    plot.growth = 0;
    plot.water = Math.max(plot.water, 30);
    plot.pest = false;
    state.seeds[crop] -= 1;
    const r = plotRect(index);
    float(r.cx, r.cy - 20, CROPS[crop].name + ' ditanam', '#ffffff');
    return EVENT_PLANT;
  }

  function water(index) {
    const plot = state.plots[index];
    if (plot.crop === -1 || plot.water >= 100) return 0;
    plot.water = Math.min(100, plot.water + 60);
    return EVENT_WATER;
  }

  function harvest(index) {
    const plot = state.plots[index];
    if (plot.crop === -1 || plot.growth < 3) return 0;
    const crop = CROPS[plot.crop];
    state.coins += crop.price;
    state.harvest[plot.crop] += 1;
    state.totalHarvest += 1;
    const r = plotRect(index);
    float(r.cx, r.cy - 20, '+' + crop.price + ' koin', '#f2c230');
    plot.crop = -1;
    plot.growth = 0;
    plot.compost = false;
    return EVENT_HARVEST;
  }

  function shooPest(index) {
    const plot = state.plots[index];
    if (!plot.pest) return 0;
    plot.pest = false;
    plot.pestAge = 0;
    const r = plotRect(index);
    float(r.cx, r.cy - 20, 'Hama diusir!', '#ffffff');
    return EVENT_PEST;
  }

  /** One interaction on the plot nearest the player (or the clicked plot). */
  function interact(index) {
    if (index < 0) return 0;
    const plot = state.plots[index];
    if (plot.pest) return shooPest(index);
    if (plot.crop !== -1 && plot.growth >= 3) return harvest(index);
    if (plot.crop !== -1) return water(index);
    return plant(index);
  }

  function buySeed(crop) {
    const cost = CROPS[crop].seed;
    if (state.coins < cost) return false;
    state.coins -= cost;
    state.seeds[crop] += 1;
    return true;
  }

  function buyCompost() {
    const index = nearestPlot(state.player.x, state.player.y, 120);
    if (index < 0 || state.coins < SHOP.compostCost) return false;
    const plot = state.plots[index];
    if (plot.crop === -1 || plot.compost) return false;
    state.coins -= SHOP.compostCost;
    plot.compost = true;
    return true;
  }

  function buySprinkler() {
    const index = nearestPlot(state.player.x, state.player.y, 120);
    if (index < 0 || state.coins < SHOP.sprinklerCost) return false;
    const plot = state.plots[index];
    if (plot.sprinkler) return false;
    state.coins -= SHOP.sprinklerCost;
    plot.sprinkler = true;
    return true;
  }

  function rollWeather() {
    const roll = random.next();
    state.weather = roll < 0.5 ? 'sun' : roll < 0.8 ? 'cloud' : 'rain';
    if (state.weather === 'rain') {
      for (const plot of state.plots) plot.water = Math.min(100, plot.water + 40);
    }
  }

  function newDay() {
    state.day += 1;
    state.timeOfDay = 0;
    rollWeather();
    // Sprinklers water their own plot each morning; pests left a full day wither the crop.
    for (const plot of state.plots) {
      if (plot.sprinkler && plot.crop !== -1) plot.water = Math.min(100, plot.water + 40);
      if (plot.pest) {
        plot.pestAge += 1;
        if (plot.pestAge >= 2) {
          plot.crop = -1;
          plot.growth = 0;
          plot.pest = false;
          plot.pestAge = 0;
          plot.compost = false;
        }
      }
    }
    // Fresh pests on growing crops.
    for (const plot of state.plots) {
      if (plot.crop !== -1 && plot.growth >= 1 && plot.growth < 3 && !plot.pest && random.next() < 0.3) {
        plot.pest = true;
        plot.pestAge = 0;
      }
    }
  }

  /**
   * Advance the world one fixed step. `act` carries the player's movement, an interact
   * request, a click point (in field coordinates) and shop actions. Returns event bits.
   */
  function step(dt, act) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    // Movement.
    const dx = act.dx || 0;
    const dy = act.dy || 0;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      p.x = Math.max(20, Math.min(FIELD.width - 20, p.x + (dx / len) * PLAYER.speed * dt));
      p.y = Math.max(90, Math.min(FIELD.height - 20, p.y + (dy / len) * PLAYER.speed * dt));
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
    }
    // Shop keys (1-4 buy that seed, 5 compost, 6 sprinkler) while the shop is open.
    if (state.shopOpen && act.buy !== undefined) {
      if (act.buy >= 0 && act.buy <= 3) buySeed(act.buy);
      else if (act.buy === 4) buyCompost();
      else if (act.buy === 5) buySprinkler();
    }
    if (act.select !== undefined) state.selectedSeed = act.select;
    // Clicks: a pest first, else the clicked plot; E interacts with the nearest plot.
    if (act.click) {
      let done = false;
      for (let i = 0; i < 16; i += 1) {
        const plot = state.plots[i];
        if (!plot.pest) continue;
        const r = plotRect(i);
        if (Math.hypot(r.cx - act.click.x, r.cy - 30 - act.click.y) < 30) {
          events |= shooPest(i);
          done = true;
          break;
        }
      }
      if (!done) {
        const index = nearestPlot(act.click.x, act.click.y, 140);
        if (index >= 0) events |= interact(index);
      }
    } else if (act.interact) {
      events |= interact(nearestPlot(p.x, p.y, 130));
    }
    // Growth + water + rain, per plot.
    const weather = WEATHER[state.weather];
    const season = seasonIndex();
    for (const plot of state.plots) {
      if (plot.crop === -1) continue;
      const crop = CROPS[plot.crop];
      const seasonFactor = crop.season === season ? 1 : 0.5;
      const waterFactor = plot.water <= 0 ? 0 : 0.3 + 0.7 * (plot.water / 100);
      const compostFactor = plot.compost ? 1.5 : 1;
      if (!plot.pest && plot.growth < 3) {
        plot.growth = Math.min(3, plot.growth + (3 / (crop.days * DAY_SECONDS)) * seasonFactor * waterFactor * weather.grow * compostFactor * dt);
      }
      plot.water = Math.max(0, plot.water - (100 / (2 * DAY_SECONDS)) * dt);
      if (weather.rain) plot.water = Math.min(100, plot.water + (40 / DAY_SECONDS) * dt);
    }
    // Rain drops for the renderer.
    if (weather.rain && state.rain.length < 120 && random.next() < 0.9) {
      state.rain.push({ x: random.next() * FIELD.width, y: -10, speed: 420 + random.next() * 160 });
    }
    for (const drop of state.rain) drop.y += drop.speed * dt;
    state.rain = state.rain.filter((d) => d.y < FIELD.height + 10);
    // Floating texts fade.
    for (const f of state.floats) {
      f.life -= dt;
      f.y -= 24 * dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    // The day rolls over.
    state.timeOfDay += dt;
    if (state.timeOfDay >= DAY_SECONDS) {
      newDay();
      events |= EVENT_DAY;
    }
    // Bankruptcy: no coins, no seeds, nothing growing.
    const growing = state.plots.some((plot) => plot.crop !== -1);
    const seedsLeft = state.seeds.some((n) => n > 0);
    if (!growing && !seedsLeft && state.coins < Math.min(...CROPS.map((c) => c.seed))) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    seasonIndex,
    dayInSeason,
    interact,
    nearestPlot,
    buySeed,
    buyCompost,
    buySprinkler,
  };
}
