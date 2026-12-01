// All drawing: the garden, the plants at every stage, the gardener with the watering can,
// the HUD (coins, season calendar, seed and harvest inventory), the shop and the screens.

import { BEDS, CROPS, DAY_SECONDS, FIELD, FONT, PALETTE, PLOT, SEASONS, SEASON_DAYS, SHOP, WEATHER } from './config.js';
import { plotRect } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CROP_LABEL = ['1', '2', '3', '4'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLeaf(ctx, x, y, size, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One plant, drawn by crop and growth stage (growth 0..3, stage = floor). */
function drawPlant(ctx, crop, growth, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.35, 1.35);
  const stage = Math.min(3, Math.floor(growth));
  const leaf = crop.leaf;
  if (stage === 0) {
    // A seedling: two tiny leaves poking out of the soil.
    drawLeaf(ctx, 0 - 4, 0, 12, -0.5, leaf);
    drawLeaf(ctx, 0 + 4, 0, 12, 0.5, leaf);
    ctx.restore();
    return;
  }
  if (stage === 1) {
    // A sprout: a short stem with four leaves.
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 0 - 16);
    ctx.stroke();
    drawLeaf(ctx, 0, 0 - 14, 14, -0.7, leaf);
    drawLeaf(ctx, 0, 0 - 14, 14, 0.7, leaf);
    drawLeaf(ctx, 0, 0 - 8, 12, -1.2, leaf);
    drawLeaf(ctx, 0, 0 - 8, 12, 1.2, leaf);
    ctx.restore();
    return;
  }
  if (stage === 2) {
    // Growing: a bushy plant, still no fruit.
    for (let i = 0; i < 5; i += 1) {
      const a = -1.1 + i * 0.55;
      drawLeaf(ctx, 0, 0 - 6, 22, a, leaf);
    }
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(0, 0 - 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Mature: the crop itself, recognisable at a glance.
  for (let i = 0; i < 5; i += 1) {
    const a = -1.1 + i * 0.55;
    drawLeaf(ctx, 0, 0 - 4, 24, a, leaf);
  }
  ctx.fillStyle = crop.colour;
  if (crop.id === 'carrot') {
    ctx.beginPath();
    ctx.moveTo(0 - 9, 0 - 6);
    ctx.lineTo(0 + 9, 0 - 6);
    ctx.lineTo(0, 0 + 12);
    ctx.closePath();
    ctx.fill();
  } else if (crop.id === 'tomato') {
    for (const [ox, oy] of [[-10, 2], [8, 6], [0, 10]]) {
      ctx.beginPath();
      ctx.arc(0 + ox, 0 + oy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(0, 0 + 6, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b25a10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0 - 6);
    ctx.quadraticCurveTo(0 + 4, 0 + 2, 0, 0 + 16);
    ctx.stroke();
  } else {
    // Sunflower: a tall stem, yellow petals, brown heart.
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 0 - 34);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = crop.colour;
      ctx.beginPath();
      ctx.ellipse(0 + Math.cos(a) * 13, 0 - 38 + Math.sin(a) * 13, 8, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4420';
    ctx.beginPath();
    ctx.arc(0, 0 - 38, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The gardener: straw hat, blue overalls, and the watering can in the facing hand. */
function drawPlayer(ctx, player) {
  const { x, y } = player;
  const f = player.facing;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = PALETTE.player;
  roundRect(ctx, x - 11, y - 8, 22, 24, 7);
  ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.hat;
  ctx.beginPath();
  ctx.ellipse(x, y - 20, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 9, y - 28, 18, 8);
  // The watering can, held out to the facing side.
  const canX = x + f * 16;
  ctx.fillStyle = PALETTE.can;
  roundRect(ctx, canX - 8, y - 2, 16, 12, 3);
  ctx.fill();
  ctx.strokeStyle = PALETTE.can;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(canX + f * 8, y + 2);
  ctx.lineTo(canX + f * 16, y + 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.arc(canX + f * 17, y + 10, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPest(ctx, x, y, t) {
  // A little aphid, wobbling on the plant.
  const wob = Math.sin(t * 6 + x) * 2;
  ctx.fillStyle = PALETTE.pest;
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.pest;
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + wob - 4, y - 3 + i * 3);
    ctx.lineTo(x + wob - 10, y - 5 + i * 3);
    ctx.moveTo(x + wob + 4, y - 3 + i * 3);
    ctx.lineTo(x + wob + 10, y - 5 + i * 3);
    ctx.stroke();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawHud(state, season) {
    // Top bar: coins, the season calendar, harvest total.
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, 64, FIELD.width, 3);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🪙 ' + state.coins, 24, 32);
    // Season calendar: name, day, weather, season progress.
    const seasonName = SEASONS[season].name;
    const dayIn = (state.day % SEASON_DAYS) + 1;
    const weather = WEATHER[state.weather];
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Musim ' + seasonName + ' · Hari ' + dayIn + '/' + SEASON_DAYS + ' · ' + weather.name, FIELD.width / 2, 24);
    ctx.fillStyle = '#c9b98a';
    ctx.fillRect(FIELD.width / 2 - 120, 44, 240, 8);
    ctx.fillStyle = SEASONS[season].accent;
    ctx.fillRect(FIELD.width / 2 - 120, 44, 240 * (dayIn / SEASON_DAYS), 8);
    // Harvest total, right side.
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('🌾 Panen: ' + state.totalHarvest, FIELD.width - 24, 32);
    // Bottom bar: seed inventory (keys 1-4) + harvest counts.
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, FIELD.height - 58, FIELD.width, 58);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, FIELD.height - 58, FIELD.width, 3);
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px ' + FONT;
    let x = 24;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Benih:', x, FIELD.height - 29);
    x += 90;
    for (let i = 0; i < 4; i += 1) {
      const crop = CROPS[i];
      if (state.selectedSeed === i) {
        ctx.fillStyle = '#ffe9a8';
        roundRect(ctx, x - 8, FIELD.height - 50, 152, 42, 8);
        ctx.fill();
      }
      ctx.fillStyle = crop.colour;
      ctx.beginPath();
      ctx.arc(x + 8, FIELD.height - 29, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(CROP_LABEL[i] + ' ' + crop.name + ' ×' + state.seeds[i], x + 22, FIELD.height - 29);
      x += 160;
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('E/klik: tanam · siram · panen   |   C: toko   |   P: jeda', FIELD.width - 24, FIELD.height - 29);
  }

  function drawShop(state) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const h = 420;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.hud;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 28px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Toko Benih', FIELD.width / 2, y + 40);
    ctx.font = '20px ' + FONT;
    ctx.fillText('Koin: ' + state.coins + '  ·  tekan 1-6 untuk membeli, C untuk tutup', FIELD.width / 2, y + 72);
    const rows = [
      ...CROPS.map((c, i) => ({ key: CROP_LABEL[i], label: 'Benih ' + c.name, price: c.seed + ' koin', have: 'punya ×' + state.seeds[i] })),
      { key: '5', label: 'Kompos (tumbuh 50% lebih cepat)', price: SHOP.compostCost + ' koin', have: '' },
      { key: '6', label: 'Sprinkler (siram otomatis tiap pagi)', price: SHOP.sprinklerCost + ' koin', have: '' },
    ];
    ctx.textAlign = 'left';
    rows.forEach((row, i) => {
      const ry = y + 108 + i * 48;
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText('[' + row.key + ']  ' + row.label, x + 28, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '18px ' + FONT;
      ctx.fillText(row.price + (row.have ? '  ·  ' + row.have : ''), x + w - 28, ry);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Kompos & sprinkler dipakai di petak terdekat dari pemain.', FIELD.width / 2, y + h - 24);
  }

  function drawScreen(state, screen, best, time) {
    // Grass, with a soft checker of two greens.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grassDark;
    for (let gx = 0; gx < 16; gx += 1) {
      for (let gy = 0; gy < 9; gy += 1) {
        if ((gx + gy) % 2 === 0) ctx.fillRect(gx * 80, gy * 80, 80, 80);
      }
    }
    // The four beds.
    for (let b = 0; b < 4; b += 1) {
      const by = BEDS.y + b * (BEDS.bedHeight + BEDS.gapY);
      ctx.fillStyle = PALETTE.bedEdge;
      roundRect(ctx, BEDS.x - 8, by - 6, BEDS.bedWidth + 16, BEDS.bedHeight + 12, 10);
      ctx.fill();
      for (let s = 0; s < 4; s += 1) {
        const index = b * 4 + s;
        const plot = state.plots[index];
        const r = plotRect(index);
        // Soil darkness follows moisture: dry is pale, wet is dark.
        const wet = plot.water / 100;
        ctx.fillStyle = wet > 0.6 ? PALETTE.soilWet : wet > 0.25 ? PALETTE.soil : PALETTE.soilDry;
        roundRect(ctx, r.x, r.y, r.width, r.height, 8);
        ctx.fill();
        // Tilled rows.
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 2;
        for (let row = 1; row < 4; row += 1) {
          ctx.beginPath();
          ctx.moveTo(r.x + 10, r.y + (row * r.height) / 4);
          ctx.lineTo(r.x + r.width - 10, r.y + (row * r.height) / 4);
          ctx.stroke();
        }
        // Sprinkler / compost markers.
        if (plot.sprinkler) {
          ctx.fillStyle = PALETTE.water;
          ctx.font = 'bold 18px ' + FONT;
          ctx.textAlign = 'left';
          ctx.fillText('💧', r.x + 6, r.y + 20);
        }
        if (plot.compost) {
          ctx.fillStyle = '#5a3d1e';
          ctx.font = 'bold 18px ' + FONT;
          ctx.textAlign = 'right';
          ctx.fillText('♻', r.x + r.width - 6, r.y + 20);
        }
        if (plot.crop !== -1) {
          drawPlant(ctx, CROPS[plot.crop], plot.growth, r.cx, r.cy + 14);
          if (plot.pest) drawPest(ctx, r.cx + 30, r.cy - 6, time);
          if (plot.growth >= 3) {
            // A ripe crop sparkles so the player sees it is ready.
            ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(time * 5)) + ')';
            ctx.font = 'bold 20px ' + FONT;
            ctx.textAlign = 'center';
            ctx.fillText('✦', r.cx - 34, r.cy - 22);
          }
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.font = '16px ' + FONT;
          ctx.textAlign = 'center';
          ctx.fillText('kosong', r.cx, r.cy + 6);
        }
      }
    }
    // Rain.
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(120,180,255,0.75)';
      ctx.lineWidth = 2;
      for (const drop of state.rain) {
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 5, drop.y + 22);
        ctx.stroke();
      }
    }
    // Floating texts.
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px ' + FONT;
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // The gardener, and the selected seed's name above them.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawPlayer(ctx, state.player);
      ctx.fillStyle = 'rgba(255,248,225,0.9)';
      roundRect(ctx, state.player.x - 52, state.player.y - 56, 104, 22, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 14px ' + FONT;
      ctx.fillText(CROPS[state.selectedSeed].name, state.player.x, state.player.y - 45);
    }
    drawHud(state, Math.floor(state.day / SEASON_DAYS) % 4);
    if (state.shopOpen && screen === SCREEN_PLAY) drawShop(state);
    // Screens.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(30,40,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff8e1';
      ctx.font = 'bold 72px ' + FONT;
      ctx.fillText('🌻 Harvest Hollow', FIELD.width / 2, 250);
      ctx.font = '26px ' + FONT;
      ctx.fillText('Tanam benih, siram, panen — dan jangan biarkan hama memakan kebunmu!', FIELD.width / 2, 310);
      ctx.font = '22px ' + FONT;
      ctx.fillText('WASD / panah: gerak   ·   E / klik: tanam, siram, panen   ·   1-4: pilih benih', FIELD.width / 2, 360);
      ctx.fillText('C: toko   ·   P: jeda   ·   Bertahanlah selama mungkin, musim demi musim', FIELD.width / 2, 394);
      ctx.font = 'bold 28px ' + FONT;
      ctx.fillText('Tekan Space atau klik untuk mulai', FIELD.width / 2, 470);
      if (best > 0) {
        ctx.font = '22px ' + FONT;
        ctx.fillText('Rekor: ' + best + ' hari', FIELD.width / 2, 516);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(30,40,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff8e1';
      ctx.font = 'bold 56px ' + FONT;
      ctx.fillText('Jeda', FIELD.width / 2, 330);
      ctx.font = '24px ' + FONT;
      ctx.fillText('Tekan P atau Space untuk lanjut', FIELD.width / 2, 380);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(30,20,10,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff8e1';
      ctx.font = 'bold 56px ' + FONT;
      ctx.fillText('Kebun Bangkrut!', FIELD.width / 2, 280);
      ctx.font = '26px ' + FONT;
      ctx.fillText('Bertahan ' + (state.day + 1) + ' hari · total panen ' + state.totalHarvest + ' · rekor ' + best + ' hari', FIELD.width / 2, 340);
      ctx.font = 'bold 26px ' + FONT;
      ctx.fillText('Tekan Space untuk berkebun lagi', FIELD.width / 2, 420);
    }
  }

  return { draw: drawScreen };
}
