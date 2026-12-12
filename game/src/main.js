// Lantern Labyrinth — boot, game state and the main loop.
//
// You carry a lantern through three stone mazes. The light only reaches
// so far, the map fills in as you explore, levels 2–3 lock the exit
// behind a gold key, and the lamp oil always drains: wrong turns cost
// light. Star-shards and oil flasks keep you going; clear all three
// mazes for a final grade.

import { LEVELS, POINTS, clearBonus, gradeFor } from './levels.js';
import { cellCenter, cellOfTile, findPath, generateMaze, placeItems, wallTiles } from './maze.js';
import { makeExplored, revealAround, drawMinimap, minimapCellAt } from './minimap.js';
import { makePlayer, movePlayer, stepCount } from './player.js';
import { drawWorld, cameraFor, screenToWorld } from './render.js';
import { drawBanner, drawClear, drawFail, drawHud, drawPause, drawSidePanel, drawTitle, drawWin } from './hud.js';
import { attachInput } from './input.js';
import { ensureAudio, setMuted, isMuted, sfx } from './sound.js';
import { makeRng, clamp } from './rng.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '', 10);

const state = {
  mode: 'title', // title | play | pause | clear | fail | win
  seed: Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1e9),
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  tiles: null,
  items: null,
  explored: null,
  player: null,
  hasKey: false,
  oil: 100,
  time: 0,
  score: 0,
  starsGot: 0,
  scoreAtLevelStart: 0,
  totals: { time: 0, steps: 0, stars: 0, starsTotal: 0, grade: 'C' },
  lastResult: null,
  banner: null,
  bannerUntil: 0,
  lowOilWarned: false,
  lockedCooldown: 0,
  buttons: [],
  hoverButton: null,
  muted: false,
  animTime: 0,
};

function loadLevel(index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  const rng = makeRng(state.seed * 7919 + index * 104729 + 13);
  state.maze = generateMaze(state.level.cols, state.level.rows, state.level.loops, rng);
  state.tiles = wallTiles(state.maze);
  state.items = placeItems(state.maze, state.level, rng);
  state.explored = makeExplored(state.maze);
  state.player = makePlayer({ x: 0, y: 0 });
  state.hasKey = false;
  state.oil = 100;
  state.time = 0;
  state.starsGot = 0;
  state.scoreAtLevelStart = state.score;
  state.banner = null;
  state.lowOilWarned = false;
  state.lockedCooldown = 0;
  revealAround(state, state.player.x, state.player.y, 2);
  announce(`Level ${index + 1}: ${state.level.name}. ${state.level.locked ? 'Find the gold key, then reach the exit.' : 'Reach the glowing exit.'}`);
}

function newRun(seed) {
  if (seed !== undefined) state.seed = seed;
  state.score = 0;
  state.totals = { time: 0, steps: 0, stars: 0, starsTotal: 0, grade: 'C' };
  state.lastResult = null;
  loadLevel(0);
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function showBanner(text, kind = 'info', seconds = 2.6) {
  state.banner = { text, kind };
  state.bannerUntil = state.animTime + seconds;
}

function startGame() {
  ensureAudio();
  sfx.click();
  newRun(shotKind ? state.seed : Math.floor(Math.random() * 1e9));
  state.mode = 'play';
}

function restartLevel() {
  state.score = state.scoreAtLevelStart;
  const index = state.levelIndex;
  loadLevel(index);
  state.mode = 'play';
  sfx.click();
}

function clearLevel() {
  const bonus = clearBonus(state.level, state.time, state.oil);
  state.score += bonus;
  state.lastResult = {
    time: state.time,
    steps: stepCount(state.player),
    stars: state.starsGot,
    starsTotal: state.items.stars.length,
    oilLeft: state.oil,
    bonus,
  };
  state.totals.time += state.time;
  state.totals.steps += stepCount(state.player);
  state.totals.stars += state.starsGot;
  state.totals.starsTotal += state.items.stars.length;
  if (state.levelIndex >= LEVELS.length - 1) {
    state.totals.grade = gradeFor(state.score, state.totals.stars, state.totals.starsTotal);
    state.mode = 'win';
    sfx.win();
    announce(`Labyrinth conquered. Final grade ${state.totals.grade}, score ${state.score}.`);
  } else {
    state.mode = 'clear';
    sfx.clear();
    announce(`Level cleared in ${Math.round(state.time)} seconds.`);
  }
}

function failLevel() {
  state.oil = 0;
  state.mode = 'fail';
  sfx.fail();
  announce('The lamp went out. Press Enter to retry the level.');
}

function setWaypointToCell(cell) {
  const from = cellOfTile(state.player.x, state.player.y);
  const path = findPath(state.maze, from.x, from.y, cell.x, cell.y);
  if (!path || path.length < 2) return false;
  state.player.waypointPath = path.slice(1).map((c) => cellCenter(c.x, c.y));
  sfx.waypoint();
  return true;
}

// ---- layout -------------------------------------------------------------
function computeLayout() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const hud = { x: 0, y: 0, w, h: 64 };
  const sideW = w < 940 ? 224 : 272;
  const view = { x: 12, y: 76, w: w - sideW - 36, h: h - 88 };
  const side = { x: w - sideW - 12, y: 76, w: sideW, h: h - 88 };
  const mapH = Math.min(side.h * 0.52, 46 + (sideW - 28) * (state.maze.rows / state.maze.cols));
  const minimap = { x: side.x, y: side.y, w: sideW, h: mapH };
  return { width: w, height: h, hud, view, side, minimap };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);

// ---- update -------------------------------------------------------------
function update(dt) {
  if (state.mode !== 'play') return;
  state.time += dt;
  state.lockedCooldown = Math.max(0, state.lockedCooldown - dt);
  if (state.banner && state.animTime > state.bannerUntil) state.banner = null;

  const events = movePlayer(state.player, state.tiles, input.intent(), input.sprinting(), dt);
  if (state.player.moving) sfx.step(state.player.sprinting);
  if (events.bumped) sfx.bump();

  // Lamp oil drains; sprinting burns it faster. The light — and with it
  // how much of the map you reveal — shrinks as the oil runs low.
  const drain = (100 / state.level.oilSeconds) * (state.player.sprinting ? 2.1 : 1);
  state.oil -= drain * dt;
  if (state.oil <= 25 && !state.lowOilWarned) {
    state.lowOilWarned = true;
    showBanner('Lamp oil low — find an oil flask!', 'warn', 3);
  }
  if (state.oil <= 0) {
    failLevel();
    return;
  }
  revealAround(state, state.player.x, state.player.y, 1.2 + (state.oil / 100) * 0.7);

  const near = (cell, radius) => {
    const c = cellCenter(cell.x, cell.y);
    return Math.hypot(state.player.x - c.x, state.player.y - c.y) < radius;
  };

  for (const star of state.items.stars) {
    if (!star.taken && near(star, 0.78)) {
      star.taken = true;
      state.starsGot++;
      state.score += POINTS.star;
      state.oil = clamp(state.oil + 5, 0, 100);
      sfx.star();
      showBanner(`Star-shard +${POINTS.star}`, 'info', 1.4);
    }
  }
  for (const flask of state.items.flasks) {
    if (!flask.taken && near(flask, 0.78)) {
      flask.taken = true;
      state.score += POINTS.flask;
      state.oil = clamp(state.oil + 38, 0, 100);
      state.lowOilWarned = state.oil <= 25;
      sfx.flask();
      showBanner('Oil flask — lamp refilled!', 'info', 1.8);
    }
  }
  if (state.items.key && !state.items.key.taken && near(state.items.key, 0.95)) {
    state.items.key.taken = true;
    state.hasKey = true;
    state.score += POINTS.key;
    sfx.key();
    showBanner('GOLD KEY! The EXIT is unlocked — follow the arrow', 'key', 3.4);
    announce('Gold key found. The exit is unlocked; follow the teal arrow.');
  }

  if (near(state.items.exit, 1.1)) {
    if (state.level.locked && !state.hasKey) {
      if (state.lockedCooldown <= 0) {
        state.lockedCooldown = 1.6;
        sfx.locked();
        showBanner('Locked! You need the gold key.', 'warn', 2.4);
        // Step back from the bars so the message can be read.
        const c = cellCenter(state.items.exit.x, state.items.exit.y);
        const dx = state.player.x - c.x;
        const dy = state.player.y - c.y;
        const len = Math.hypot(dx, dy) || 1;
        state.player.x += (dx / len) * 0.35;
        state.player.y += (dy / len) * 0.35;
        state.player.waypointPath = null;
      }
    } else {
      if (state.level.locked) sfx.unlock();
      clearLevel();
    }
  }
}

// ---- drawing ------------------------------------------------------------
function draw() {
  const layout = computeLayout();
  state.buttons = [];
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, layout.width, layout.height);
  drawWorld(ctx, state, layout.view, state.animTime);
  drawHud(ctx, state, layout);
  drawMinimap(ctx, state, layout.minimap, state.animTime);
  drawSidePanel(ctx, state, layout);
  if (state.mode === 'play' || state.mode === 'pause') drawBanner(ctx, state, layout);
  if (state.mode === 'title') drawTitle(ctx, state, layout, state.animTime);
  else if (state.mode === 'pause') drawPause(ctx, state, layout);
  else if (state.mode === 'clear') drawClear(ctx, state, layout);
  else if (state.mode === 'fail') drawFail(ctx, state, layout);
  else if (state.mode === 'win') drawWin(ctx, state, layout, state.animTime);
  return layout;
}

// ---- input wiring -------------------------------------------------------
function handleAction(action) {
  ensureAudio();
  if (action === 'mute') {
    setMuted(!isMuted());
    state.muted = isMuted();
    return;
  }
  if (action === 'pause') {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
    return;
  }
  if (action === 'restart') {
    if (state.mode === 'play' || state.mode === 'pause' || state.mode === 'fail') restartLevel();
    return;
  }
  if (action === 'confirm') {
    if (state.mode === 'title' || state.mode === 'win') startGame();
    else if (state.mode === 'clear') {
      sfx.click();
      loadLevel(state.levelIndex + 1);
      state.mode = 'play';
    } else if (state.mode === 'fail') restartLevel();
    else if (state.mode === 'pause') state.mode = 'play';
  }
}

function handleButton(id) {
  ensureAudio();
  if (id === 'start' || id === 'again') startGame();
  else if (id === 'resume') { sfx.click(); state.mode = 'play'; }
  else if (id === 'restart' || id === 'retry') restartLevel();
  else if (id === 'next') {
    sfx.click();
    loadLevel(state.levelIndex + 1);
    state.mode = 'play';
  } else if (id === 'title') {
    sfx.click();
    newRun(state.seed);
    state.mode = 'title';
  }
}

const input = attachInput(canvas, {
  onFirstGesture: ensureAudio,
  onAction: handleAction,
  onHover(x, y) {
    const hit = state.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    state.hoverButton = hit ? hit.id : null;
    canvas.style.cursor = hit ? 'pointer' : state.mode === 'play' ? 'crosshair' : 'default';
  },
  onClick(x, y) {
    const hit = state.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) {
      handleButton(hit.id);
      return;
    }
    if (state.mode !== 'play') return;
    const layout = computeLayout();
    // Clicking the minimap sends you to an explored cell.
    if (x >= layout.minimap.x && x <= layout.minimap.x + layout.minimap.w &&
        y >= layout.minimap.y && y <= layout.minimap.y + layout.minimap.h) {
      const cell = minimapCellAt(layout.minimap, state.maze, x, y);
      if (cell && state.explored[cell.y * state.maze.cols + cell.x]) setWaypointToCell(cell);
      else if (cell) showBanner('Unexplored — your lantern has not been there yet.', 'warn', 1.8);
      return;
    }
    // Clicking the maze walks toward that spot.
    if (x >= layout.view.x && x <= layout.view.x + layout.view.w &&
        y >= layout.view.y && y <= layout.view.y + layout.view.h) {
      const cam = cameraFor(state, layout.view);
      const world = screenToWorld(cam, layout.view, x, y);
      const cell = {
        x: clamp(Math.floor(world.x / 2), 0, state.maze.cols - 1),
        y: clamp(Math.floor(world.y / 2), 0, state.maze.rows - 1),
      };
      setWaypointToCell(cell);
    }
  },
});

// ---- boot ---------------------------------------------------------------
resize();
newRun(state.seed);
if (shotKind && ['start', 'play', 'key', 'end'].includes(shotKind)) {
  setupShot(state, { loadLevel }, shotKind);
  state.animTime = 2.35; // frozen frame: the same URL renders identically
}
state.mode = shotKind ? state.mode : 'title';

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotKind) {
    state.animTime += dt;
    update(dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing; harmless in normal play.
window.__game = {
  state,
  loadLevel,
  newRun,
  startGame,
  setWaypointToCell,
  layout: computeLayout,
  pathTo(cell) {
    const from = cellOfTile(state.player.x, state.player.y);
    return findPath(state.maze, from.x, from.y, cell.x, cell.y);
  },
};
