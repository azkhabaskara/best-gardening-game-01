// Harvest Hollow — dev-only capture + play-test driver (not part of the entry).
// Usage: node capture.mjs [--shots-only|--playtest-only]
// Loads game/ straight from disk (file://) in headless Chrome.
import puppeteer from '/home/hatch/workspace/pocong-video/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { statSync } from 'node:fs';

const CHROME = '/opt/meta-chromium/chrome';
const BASE = 'file:///home/hatch/workspace/makefun/best-gardening-game-01';
const SHOTS = [
  ['cover', 'screenshots/1-cover.jpg'],
  ['harvest', 'screenshots/2-panen.jpg'],
  ['shop', 'screenshots/3-toko.jpg'],
  ['rain', 'screenshots/4-hujan.jpg'],
];
const mode = (process.argv[2] || 'all').replace(/^--/, '');

async function launch() {
  return puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--allow-file-access-from-files',
      '--disable-features=LocalNetworkAccessChecks',
      '--window-size=1280,720',
      '--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt',
      '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6',
    ],
    defaultViewport: { width: 1280, height: 720 },
  });
}

async function playtest(browser) {
  const page = await browser.newPage();
  const errors = [];
  const failedReqs = [];
  const externalReqs = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE)) externalReqs.push(r.url());
  });
  page.on('requestfailed', (r) => failedReqs.push(r.url()));

  await page.goto(`${BASE}/game/index.html`, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 800));
  const title = await page.evaluate(() => window.__harvest.screen);
  console.log('playtest: title screen =', title, '(0 = title)');

  // Start the game.
  await page.keyboard.press('Space');
  await new Promise((r) => setTimeout(r, 500));
  const started = await page.evaluate(() => window.__harvest.screen);
  console.log('playtest: after Space screen =', started, '(1 = play)');

  // Move around and confirm the player actually moves.
  const before = await page.evaluate(() => {
    const w = window.__harvest.world.state;
    return { x: w.player.x, y: w.player.y, day: w.day, time: w.timeOfDay };
  });
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyD');
  await new Promise((r) => setTimeout(r, 2000));
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyD');
  const after = await page.evaluate(() => {
    const w = window.__harvest.world.state;
    return { x: w.player.x, y: w.player.y, day: w.day, time: w.timeOfDay };
  });
  console.log('playtest: moved =', before.x !== after.x || before.y !== after.y, before, '->', after);

  // Teleport next to plot 0 and plant a carrot (seed 1 is selected by default).
  const planted = await page.evaluate(() => {
    const w = window.__harvest.world;
    const s = w.state;
    s.player.x = 300;
    s.player.y = 200;
    return { seedsBefore: s.seeds[0], plotCrop: s.plots[0].crop };
  });
  await page.keyboard.press('KeyE');
  await new Promise((r) => setTimeout(r, 400));
  const plantedAfter = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    return { seeds: s.seeds[0], crop: s.plots[0].crop, water: Math.round(s.plots[0].water) };
  });
  console.log('playtest: plant carrot =', plantedAfter.crop === 0 && plantedAfter.seeds === planted.seedsBefore - 1, plantedAfter);

  // Water it: dry the plot first, then E again.
  await page.evaluate(() => {
    const s = window.__harvest.world.state;
    s.plots[0].water = 10;
  });
  await page.keyboard.press('KeyE');
  await new Promise((r) => setTimeout(r, 400));
  const watered = await page.evaluate(() => Math.round(window.__harvest.world.state.plots[0].water));
  console.log('playtest: water plot =', watered > 10, 'water now', watered);

  // Growth over time: advance and check the crop grows.
  const g0 = await page.evaluate(() => window.__harvest.world.state.plots[0].growth);
  await new Promise((r) => setTimeout(r, 3000));
  const g1 = await page.evaluate(() => window.__harvest.world.state.plots[0].growth);
  console.log('playtest: crop grows =', g1 > g0, g0.toFixed(3), '->', g1.toFixed(3));

  // Harvest: force plot 0 ripe, then E.
  const coinsBefore = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    s.plots[0].growth = 3;
    return s.coins;
  });
  await page.keyboard.press('KeyE');
  await new Promise((r) => setTimeout(r, 400));
  const harvestAfter = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    return { coins: s.coins, crop: s.plots[0].crop, total: s.totalHarvest };
  });
  console.log('playtest: harvest =', harvestAfter.coins > coinsBefore && harvestAfter.crop === -1, harvestAfter);

  // Shop opens and a seed can be bought.
  await page.keyboard.press('KeyC');
  await new Promise((r) => setTimeout(r, 300));
  const shopOpen = await page.evaluate(() => window.__harvest.world.state.shopOpen);
  const bought = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    return { coins: s.coins, tomato: s.seeds[1] };
  });
  await page.keyboard.press('Digit2');
  await new Promise((r) => setTimeout(r, 300));
  const boughtAfter = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    return { coins: s.coins, tomato: s.seeds[1] };
  });
  console.log('playtest: shop open =', shopOpen, '| buy tomato seed =', boughtAfter.tomato === bought.tomato + 1, boughtAfter);
  await page.keyboard.press('KeyC');

  // Pause and resume.
  await page.keyboard.press('KeyP');
  await new Promise((r) => setTimeout(r, 200));
  const paused = await page.evaluate(() => window.__harvest.screen);
  await page.keyboard.press('KeyP');
  await new Promise((r) => setTimeout(r, 200));
  const resumed = await page.evaluate(() => window.__harvest.screen);
  console.log('playtest: pause =', paused, '(2) | resume =', resumed, '(1)');

  // Day rollover: jump the clock to just before midnight and watch the day advance.
  const dayBefore = await page.evaluate(() => {
    const s = window.__harvest.world.state;
    s.timeOfDay = 39.5;
    return s.day;
  });
  await new Promise((r) => setTimeout(r, 1200));
  const dayAfter = await page.evaluate(() => window.__harvest.world.state.day);
  console.log('playtest: day advances =', dayAfter === dayBefore + 1, dayBefore, '->', dayAfter);

  // Force bankruptcy, then restart.
  await page.evaluate(() => {
    const s = window.__harvest.world.state;
    s.coins = 0;
    s.seeds = [0, 0, 0, 0];
    for (const p of s.plots) { p.crop = -1; p.growth = 0; }
  });
  await new Promise((r) => setTimeout(r, 1500));
  const over = await page.evaluate(() => window.__harvest.screen);
  console.log('playtest: game over on bankruptcy =', over, '(3)');
  await page.keyboard.press('Space');
  await new Promise((r) => setTimeout(r, 400));
  const restarted = await page.evaluate(() => window.__harvest.screen);
  console.log('playtest: restart after over =', restarted, '(1)');

  console.log('playtest: console errors =', errors.length, errors.slice(0, 5));
  console.log('playtest: failed requests =', failedReqs.length, failedReqs.slice(0, 5));
  console.log('playtest: external (non-file) requests =', externalReqs.length, externalReqs.slice(0, 5));
  await page.close();
}

async function captureShots(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  for (const [name, out] of SHOTS) {
    await page.goto(`${BASE}/game/index.html?shot=${name}&seed=7`, { waitUntil: 'load', timeout: 30000 });
    try {
      await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
    } catch (e) {
      console.log(`shot ${name}: __shotReady TIMEOUT`);
      continue;
    }
    await new Promise((r) => setTimeout(r, 200));
    let quality = 85;
    await page.screenshot({ path: out, type: 'jpeg', quality });
    let size = statSync(out).size;
    if (size > 262144) {
      quality = 70;
      await page.screenshot({ path: out, type: 'jpeg', quality });
      size = statSync(out).size;
    }
    const state = await page.evaluate(() => {
      const s = window.__harvest.world.state;
      return {
        screen: window.__harvest.screen, day: s.day, weather: s.weather,
        coins: s.coins, seeds: s.seeds, harvest: s.harvest,
        crops: s.plots.map((p) => (p.crop === -1 ? '.' : p.crop + ':' + p.growth.toFixed(1))).join(' '),
        shopOpen: s.shopOpen,
      };
    });
    console.log(`shot ${name}: ${out} ${size} bytes (<=256KiB: ${size <= 262144})`, JSON.stringify(state));
  }
  console.log('capture: page errors =', errors.length, errors.slice(0, 5));
  await page.close();
}

const browser = await launch();
try {
  if (mode === 'all' || mode === 'playtest-only') await playtest(browser);
  if (mode === 'all' || mode === 'shots-only') await captureShots(browser);
} finally {
  await browser.close();
}
console.log('capture.mjs done');
