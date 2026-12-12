// Heads-up display and full-screen panels: title, pause, level-clear,
// lamp-out and the final settlement. Everything is drawn on the same
// canvas; buttons register their rectangles on the state each frame so
// the input module can hit-test mouse clicks against them.

import { LEVELS, formatTime } from './levels.js';
import { stepCount } from './player.js';
import { roundRect } from './minimap.js';
import { drawKeyShape, drawStar } from './render.js';
import { clamp } from './rng.js';

const INK = '#e8eefc';
const DIM = '#93a6cf';
const GOLD = '#ffd98a';
const TEAL = '#2ee6b8';

function panel(ctx, x, y, w, h, fill = 'rgba(13, 18, 36, 0.94)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 170, 220, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function label(ctx, text, x, y, { size = 12, colour = DIM, align = 'left', weight = 700, font = 'system-ui, sans-serif' } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function button(ctx, state, id, x, y, w, h, text, { primary = true } = {}) {
  const hover = state.hoverButton === id;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = primary ? (hover ? '#f0b84a' : '#e8a93c') : hover ? 'rgba(70, 88, 140, 0.9)' : 'rgba(46, 58, 96, 0.9)';
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe1a0' : 'rgba(170, 190, 235, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, { size: 16, colour: primary ? '#3a2403' : INK, align: 'center', weight: 800 });
  state.buttons.push({ id, x, y, w, h });
}

// Top bar: level, timer, steps, stars, key, lamp oil and score.
export function drawHud(ctx, state, layout) {
  const { hud } = layout;
  ctx.fillStyle = 'rgba(10, 14, 30, 0.96)';
  ctx.fillRect(hud.x, hud.y, hud.w, hud.h);
  ctx.fillStyle = 'rgba(232, 169, 60, 0.55)';
  ctx.fillRect(hud.x, hud.y + hud.h - 2, hud.w, 2);

  const midY = hud.y + hud.h / 2;
  let x = hud.x + 18;
  label(ctx, 'LANTERN LABYRINTH', x, midY - 11, { size: 15, colour: GOLD, weight: 800, font: 'Georgia, serif' });
  label(ctx, `LEVEL ${state.levelIndex + 1} / ${LEVELS.length} · ${state.level.name}`, x, midY + 13, { size: 11.5 });
  x += 252;

  const stat = (title, value, colour = INK) => {
    label(ctx, title, x, midY - 12, { size: 10.5, colour: DIM, weight: 800 });
    label(ctx, value, x, midY + 12, { size: 20, colour, weight: 800 });
    x += ctx.measureText(value).width + 44;
  };
  stat('TIME', formatTime(state.time));
  stat('STEPS', String(stepCount(state.player)));
  stat('SCORE', String(state.score), GOLD);

  // Stars collected.
  drawStar(ctx, x + 9, midY - 11, 8, 0);
  ctx.fillStyle = '#ffe27a';
  ctx.fill();
  ctx.strokeStyle = '#c9931a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  label(ctx, `${state.starsGot} / ${state.items.stars.length}`, x + 24, midY - 11, { size: 14, colour: INK, weight: 800 });
  label(ctx, 'STARS', x, midY + 13, { size: 10.5, weight: 800 });
  x += 92;

  // Key indicator.
  if (state.level.locked) {
    ctx.save();
    ctx.globalAlpha = state.hasKey ? 1 : 0.32;
    drawKeyShape(ctx, x + 16, midY - 11, 0.95, -0.4);
    ctx.restore();
    label(ctx, state.hasKey ? 'KEY HELD' : 'NO KEY', x, midY + 13, { size: 10.5, colour: state.hasKey ? '#ffcf4d' : DIM, weight: 800 });
  } else {
    label(ctx, 'EXIT OPEN', x, midY - 11, { size: 14, colour: TEAL, weight: 800 });
    label(ctx, 'NO KEY NEEDED', x, midY + 13, { size: 10.5, weight: 800 });
  }
  x += 96;

  // Lamp oil bar.
  const barW = Math.max(110, hud.x + hud.w - x - 150);
  label(ctx, 'LAMP OIL', x, midY - 13, { size: 10.5, weight: 800 });
  label(ctx, `${Math.ceil(state.oil)}%`, x + barW, midY - 13, { size: 11, colour: state.oil < 25 ? '#ff8a7a' : GOLD, align: 'right', weight: 800 });
  roundRect(ctx, x, midY + 1, barW, 13, 6);
  ctx.fillStyle = 'rgba(30, 38, 68, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 170, 220, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const oilFrac = clamp(state.oil / 100, 0, 1);
  if (oilFrac > 0.01) {
    const grad = ctx.createLinearGradient(x, 0, x + barW, 0);
    grad.addColorStop(0, state.oil < 25 ? '#e05a3c' : '#e8a93c');
    grad.addColorStop(1, state.oil < 25 ? '#f08a5c' : '#ffd98a');
    roundRect(ctx, x + 2, midY + 3, (barW - 4) * oilFrac, 9, 4);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  x += barW + 18;
  label(ctx, state.muted ? 'M · SOUND OFF' : 'M · SOUND ON', x, midY - 11, { size: 11, weight: 700 });
  label(ctx, 'P · PAUSE', x, midY + 12, { size: 11, weight: 700 });
}

// Side panel under the minimap: current objective, legend and controls.
export function drawSidePanel(ctx, state, layout) {
  const { side } = layout;
  const x = side.x;
  const w = side.w;
  let y = layout.minimap.y + layout.minimap.h + 14;
  const h = side.y + side.h - y;
  if (h < 90) return;
  panel(ctx, x, y, w, h);

  const objective = !state.level.locked
    ? 'Reach the glowing EXIT gate.'
    : state.hasKey
      ? 'Key in hand — follow the teal arrow to the EXIT!'
      : 'The EXIT is locked. Find the gold key.';
  label(ctx, 'OBJECTIVE', x + 14, y + 18, { size: 10.5, colour: GOLD, weight: 800 });
  wrapText(ctx, objective, x + 14, y + 38, w - 28, 17, { size: 13.5, colour: INK, weight: 600 });
  y += 86;

  const legend = [
    ['#ffe9b8', 'You and your lantern'],
    ['#2ee6b8', 'Exit gate'],
    ['#ffcf4d', 'Gold key (once seen)'],
    ['#ffe27a', 'Star-shard · +100, a sip of oil'],
    ['#e08a4c', 'Oil flask · refills the lamp'],
  ];
  label(ctx, 'LEGEND', x + 14, y, { size: 10.5, colour: GOLD, weight: 800 });
  y += 18;
  for (const [colour, text] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 20, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, text, x + 34, y + 0.5, { size: 12, colour: '#c9d6f2', weight: 500 });
    y += 19;
  }
  y += 8;
  label(ctx, 'CONTROLS', x + 14, y, { size: 10.5, colour: GOLD, weight: 800 });
  y += 18;
  const controls = [
    'WASD / Arrows — walk',
    'Shift — sprint (burns oil)',
    'Click — walk there (map too)',
    'P pause · R restart · M mute',
  ];
  for (const line of controls) {
    label(ctx, line, x + 14, y, { size: 12, colour: '#c9d6f2', weight: 500 });
    y += 19;
  }
}

function wrapText(ctx, text, x, y, maxW, lineH, opts) {
  ctx.font = `${opts.weight} ${opts.size}px system-ui, sans-serif`;
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      label(ctx, line, x, cy, opts);
      line = word;
      cy += lineH;
    } else line = trial;
  }
  if (line) label(ctx, line, x, cy, opts);
  return cy;
}

// Transient announcement banner (key found, locked door, low oil...).
export function drawBanner(ctx, state, layout) {
  if (!state.banner) return;
  const { view } = layout;
  const b = state.banner;
  const cx = view.x + view.w / 2;
  const y = view.y + 46;
  ctx.font = '800 19px system-ui, sans-serif';
  const tw = ctx.measureText(b.text).width;
  const w = tw + (b.kind === 'key' ? 96 : 56);
  const h = 48;
  panel(ctx, cx - w / 2, y - h / 2, w, h, b.kind === 'warn' ? 'rgba(52, 22, 18, 0.94)' : 'rgba(16, 26, 52, 0.94)');
  ctx.strokeStyle = b.kind === 'key' ? '#ffcf4d' : b.kind === 'warn' ? '#e05a3c' : TEAL;
  ctx.lineWidth = 1.8;
  roundRect(ctx, cx - w / 2, y - h / 2, w, h, 14);
  ctx.stroke();
  if (b.kind === 'key') drawKeyShape(ctx, cx - tw / 2 - 26, y, 1.05, -0.45);
  label(ctx, b.text, cx + (b.kind === 'key' ? 14 : 0), y + 1, {
    size: 19,
    colour: b.kind === 'key' ? '#ffe9b8' : b.kind === 'warn' ? '#ffc4b8' : '#c8fff0',
    align: 'center',
    weight: 800,
  });
}

function dim(ctx, layout, alpha = 0.55) {
  ctx.fillStyle = `rgba(4, 7, 18, ${alpha})`;
  ctx.fillRect(0, 0, layout.width, layout.height);
}

export function drawTitle(ctx, state, layout, time) {
  dim(ctx, layout, 0.48);
  const w = Math.min(600, layout.view.w - 40);
  const h = 512;
  const x = layout.view.x + (layout.view.w - w) / 2;
  const y = layout.view.y + Math.max(16, (layout.view.h - h) / 2);
  panel(ctx, x, y, w, h, 'rgba(11, 16, 34, 0.96)');
  ctx.strokeStyle = 'rgba(232, 169, 60, 0.65)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();

  const cx = x + w / 2;
  // Little lantern emblem.
  const glow = ctx.createRadialGradient(cx, y + 58, 0, cx, y + 58, 44);
  glow.addColorStop(0, 'rgba(255, 205, 110, 0.75)');
  glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, y + 58, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(cx - 9, y + 40, 18, 5);
  ctx.fillRect(cx - 9, y + 68, 18, 5);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(cx - 7.5, y + 45, 15, 23);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.ellipse(cx, y + 58, 4, 7.5 + Math.sin(time * 9) * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, y + 38, 7, Math.PI, 0);
  ctx.stroke();

  label(ctx, 'LANTERN LABYRINTH', cx, y + 104, { size: 38, colour: GOLD, align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, 'Three stone mazes. One lamp. Find the key, mind the oil, reach the light.', cx, y + 134, { size: 14, colour: '#c9d6f2', align: 'center', weight: 500 });

  const rows = [
    ['WASD / Arrow keys', 'Walk (slide along walls)'],
    ['Shift', 'Sprint — faster, but burns lamp oil'],
    ['Mouse click', 'Walk to a spot — maze or minimap'],
    ['P · R · M', 'Pause · restart level · mute'],
    ['Gold key', 'Levels 2–3 lock the EXIT until you hold it'],
    ['Lamp oil', 'Light shrinks as it drains. Flasks refill it'],
  ];
  let ry = y + 172;
  for (const [k, v] of rows) {
    label(ctx, k, x + 44, ry, { size: 13.5, colour: GOLD, weight: 800 });
    label(ctx, v, x + 218, ry, { size: 13.5, colour: INK, weight: 500 });
    ry += 27;
  }
  ry += 6;
  label(ctx, LEVELS.map((l, i) => `${i + 1} ${l.name} ${l.cols}×${l.rows}`).join('   ·   '), cx, ry, { size: 12, colour: DIM, align: 'center', weight: 600 });
  button(ctx, state, 'start', cx - 130, y + h - 78, 260, 52, '▶  LIGHT THE LAMP');
  label(ctx, 'or press Enter', cx, y + h - 14, { size: 11.5, colour: DIM, align: 'center', weight: 500 });
}

export function drawPause(ctx, state, layout) {
  dim(ctx, layout, 0.6);
  const w = 380;
  const h = 300;
  const x = layout.view.x + (layout.view.w - w) / 2;
  const y = layout.view.y + (layout.view.h - h) / 2;
  panel(ctx, x, y, w, h);
  const cx = x + w / 2;
  label(ctx, 'PAUSED', cx, y + 52, { size: 32, colour: GOLD, align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, 'The lantern waits, patiently.', cx, y + 88, { size: 13.5, colour: DIM, align: 'center', weight: 500 });
  button(ctx, state, 'resume', cx - 110, y + 122, 220, 48, 'RESUME  (P)');
  button(ctx, state, 'restart', cx - 110, y + 184, 220, 48, 'RESTART LEVEL  (R)', { primary: false });
  button(ctx, state, 'title', cx - 110, y + 246 - 14, 220, 40, 'TITLE SCREEN', { primary: false });
}

function statRows(ctx, rows, x, y, w) {
  let cy = y;
  for (const [k, v, colour] of rows) {
    label(ctx, k, x, cy, { size: 14.5, colour: DIM, weight: 600 });
    label(ctx, v, x + w, cy, { size: 15.5, colour: colour || INK, align: 'right', weight: 800 });
    cy += 30;
  }
  return cy;
}

export function drawClear(ctx, state, layout) {
  dim(ctx, layout, 0.5);
  const w = 460;
  const h = 430;
  const x = layout.view.x + (layout.view.w - w) / 2;
  const y = layout.view.y + (layout.view.h - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = 'rgba(46, 230, 184, 0.6)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  const cx = x + w / 2;
  const r = state.lastResult;
  label(ctx, 'YOU FOUND THE WAY OUT!', cx, y + 48, { size: 27, colour: TEAL, align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, `${state.level.name} — cleared`, cx, y + 80, { size: 14, colour: DIM, align: 'center', weight: 500 });
  const endY = statRows(ctx, [
    ['Time', formatTime(r.time)],
    ['Steps', String(r.steps)],
    ['Stars', `${r.stars} / ${r.starsTotal}`, '#ffe27a'],
    ['Lamp oil left', `${Math.ceil(r.oilLeft)}%`, GOLD],
    ['Clear bonus', `+${r.bonus}`, TEAL],
    ['Total score', String(state.score), GOLD],
  ], x + 56, y + 124, w - 112);
  const next = LEVELS[state.levelIndex + 1];
  button(ctx, state, 'next', cx - 140, endY + 14, 280, 52, next ? `▶  LEVEL ${state.levelIndex + 2}: ${next.name.toUpperCase()}` : '▶  CONTINUE');
  label(ctx, 'or press Enter', cx, endY + 82, { size: 11.5, colour: DIM, align: 'center', weight: 500 });
}

export function drawFail(ctx, state, layout) {
  dim(ctx, layout, 0.72);
  const w = 460;
  const h = 360;
  const x = layout.view.x + (layout.view.w - w) / 2;
  const y = layout.view.y + (layout.view.h - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = 'rgba(224, 90, 60, 0.6)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  const cx = x + w / 2;
  label(ctx, 'THE LAMP WENT OUT', cx, y + 54, { size: 29, colour: '#ff9a86', align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, 'Darkness takes this maze — this time.', cx, y + 90, { size: 14, colour: DIM, align: 'center', weight: 500 });
  label(ctx, 'Tip: flasks refill the lamp, stars give a sip,', cx, y + 122, { size: 13, colour: '#c9d6f2', align: 'center', weight: 500 });
  label(ctx, 'and sprinting burns oil twice as fast.', cx, y + 143, { size: 13, colour: '#c9d6f2', align: 'center', weight: 500 });
  const endY = statRows(ctx, [
    ['Time survived', formatTime(state.time)],
    ['Steps', String(stepCount(state.player))],
    ['Score', String(state.score), GOLD],
  ], x + 70, y + 186, w - 140);
  button(ctx, state, 'retry', cx - 130, endY + 12, 260, 52, '↻  RELIGHT & RETRY');
  label(ctx, 'or press Enter / R', cx, endY + 80, { size: 11.5, colour: DIM, align: 'center', weight: 500 });
}

export function drawWin(ctx, state, layout, time) {
  dim(ctx, layout, 0.52);
  const w = 520;
  const h = 520;
  const x = layout.view.x + (layout.view.w - w) / 2;
  const y = layout.view.y + Math.max(12, (layout.view.h - h) / 2);
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.7)';
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  const cx = x + w / 2;
  const t = state.totals;
  label(ctx, 'LABYRINTH CONQUERED!', cx, y + 46, { size: 30, colour: GOLD, align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, 'All three mazes, one brave little lamp.', cx, y + 78, { size: 14, colour: DIM, align: 'center', weight: 500 });

  // Grade medallion.
  const gy = y + 148;
  const glow = ctx.createRadialGradient(cx, gy, 0, cx, gy, 62);
  glow.addColorStop(0, 'rgba(255, 205, 110, 0.55)');
  glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, gy, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1e08';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, gy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  label(ctx, t.grade, cx, gy + 3, { size: 52, colour: GOLD, align: 'center', weight: 800, font: 'Georgia, serif' });
  label(ctx, 'FINAL GRADE', cx, gy + 62, { size: 10.5, colour: DIM, align: 'center', weight: 800 });

  const endY = statRows(ctx, [
    ['Total time', formatTime(t.time)],
    ['Total steps', String(t.steps)],
    ['Stars gathered', `${t.stars} / ${t.starsTotal}`, '#ffe27a'],
    ['Final score', String(state.score), GOLD],
  ], x + 72, y + 252, w - 144);
  button(ctx, state, 'again', cx - 140, endY + 16, 280, 52, '▶  PLAY AGAIN');
  label(ctx, 'Fresh mazes every run · or press Enter', cx, endY + 84, { size: 11.5, colour: DIM, align: 'center', weight: 500 });
  // Confetti stars drifting over the panel.
  for (let i = 0; i < 18; i++) {
    const sx = x + 24 + ((i * 67) % (w - 48));
    const sy = y + 20 + ((time * 26 + i * 53) % (h - 40));
    drawStar(ctx, sx, sy, 4.5, time + i);
    ctx.fillStyle = 'rgba(255, 226, 122, 0.75)';
    ctx.fill();
  }
}
