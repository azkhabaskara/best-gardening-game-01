// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the weather and pest pattern. ?shot=cover|harvest|shop|rain (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HARVEST, EVENT_OVER, EVENT_PEST, EVENT_PLANT, EVENT_WATER } from './world.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_PAUSE, ACTION_SEED_1, ACTION_SEED_2, ACTION_SEED_3, ACTION_SEED_4, ACTION_SHOP, ACTION_SHOP_5, ACTION_SHOP_6, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { playSound, SOUND_COIN, SOUND_DAY, SOUND_HARVEST, SOUND_PEST, SOUND_PLANT, SOUND_WATER, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A debug handle for play-testing (read-only state inspection from the console).
window.__harvest = { world, screen: SCREEN_TITLE };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__harvest.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function setScreen(next) {
    screen = next;
    window.__harvest.screen = next;
  }

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    setScreen(SCREEN_PLAY);
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }

  function endGame() {
    setScreen(SCREEN_OVER);
    const days = world.state.day + 1;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce('Bankrupt. Survived ' + days + ' days. Best ' + best + ' days.');
  }

  /** Build this frame's action for the world from the input state. */
  function buildAct() {
    const dir = input.direction();
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    let click = null;
    if (clicks.length > 0) {
      // Clicks arrive in canvas CSS pixels; the field is 1280x720 logical.
      const rect = canvas.getBoundingClientRect();
      const scale = FIELD.width / rect.width;
      click = { x: clicks[0].x * scale, y: clicks[0].y * scale };
    }
    const act = { dx: dir.x, dy: dir.y, interact: !!(actions & ACTION_INTERACT), click, actions: 0 };
    if (world.state.shopOpen) {
      if (actions & ACTION_SEED_1) act.buy = 0;
      else if (actions & ACTION_SEED_2) act.buy = 1;
      else if (actions & ACTION_SEED_3) act.buy = 2;
      else if (actions & ACTION_SEED_4) act.buy = 3;
      else if (actions & ACTION_SHOP_5) act.buy = 4;
      else if (actions & ACTION_SHOP_6) act.buy = 5;
    } else {
      if (actions & ACTION_SEED_1) act.select = 0;
      else if (actions & ACTION_SEED_2) act.select = 1;
      else if (actions & ACTION_SEED_3) act.select = 2;
      else if (actions & ACTION_SEED_4) act.select = 3;
    }
    act.confirm = !!(actions & ACTION_CONFIRM);
    act.pause = !!(actions & ACTION_PAUSE);
    act.shop = !!(actions & ACTION_SHOP);
    return act;
  }

  function playSounds(events) {
    if (events & EVENT_PLANT) playSound(SOUND_PLANT);
    if (events & EVENT_WATER) playSound(SOUND_WATER);
    if (events & EVENT_HARVEST) {
      playSound(SOUND_HARVEST);
      playSound(SOUND_COIN);
    }
    if (events & EVENT_PEST) playSound(SOUND_PEST);
    if (events & EVENT_DAY) playSound(SOUND_DAY);
  }

  function step(act) {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP, act);
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DAY) announce('Day ' + (world.state.day + 1) + '.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const act = buildAct();
    if (act.confirm) {
      unlockAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) setScreen(SCREEN_PLAY);
    }
    if (act.pause && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    } else if (act.pause && screen === SCREEN_PAUSED) {
      setScreen(SCREEN_PLAY);
      announce('Playing.');
    }
    if (act.shop && screen === SCREEN_PLAY) {
      world.state.shopOpen = !world.state.shopOpen;
      announce(world.state.shopOpen ? 'Shop open.' : 'Shop closed.');
    }
    // A click on the title or game-over screen starts the game.
    if (act.click && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      unlockAudio();
      startGame();
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(act);
        accumulator -= STEP;
        // The same frame's act must not repeat a one-shot action.
        act.interact = false;
        act.click = null;
        act.buy = undefined;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the day run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    }
  });

  announce('Harvest Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
