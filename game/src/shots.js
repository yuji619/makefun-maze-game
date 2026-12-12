// Deterministic screenshot states (?shot=start|play|key|end&seed=1).
//
// Each state is a genuine snapshot of play, not a mock-up: the real maze
// is generated from the seed, a real shortest path is walked cell by cell
// (revealing the minimap and collecting whatever pickups lie on it), and
// the clock, step count, oil and score are set to values that walk would
// plausibly have produced. Animation time is frozen by the main loop in
// shot mode so the same URL always renders the same frame.

import { cellCenter, findPath } from './maze.js';
import { revealAround } from './minimap.js';
import { POINTS, gradeFor } from './levels.js';

// Walk the player along a list of cells: reveal the map around the route,
// collect pickups on it, and leave the player standing on the last cell.
function walkRoute(state, cells) {
  const onRoute = new Set(cells.map((c) => c.y * state.maze.cols + c.x));
  let prev = null;
  for (const cell of cells) {
    const centre = cellCenter(cell.x, cell.y);
    revealAround(state, centre.x, centre.y, 1.35);
    if (prev) state.player.distance += Math.hypot(centre.x - prev.x, centre.y - prev.y);
    prev = centre;
  }
  for (const star of state.items.stars) {
    if (!star.taken && onRoute.has(star.y * state.maze.cols + star.x)) {
      star.taken = true;
      state.starsGot++;
      state.score += POINTS.star;
    }
  }
  for (const flask of state.items.flasks) {
    if (!flask.taken && onRoute.has(flask.y * state.maze.cols + flask.x)) {
      flask.taken = true;
      state.score += POINTS.flask;
    }
  }
  const last = cells[cells.length - 1];
  const centre = cellCenter(last.x, last.y);
  state.player.x = centre.x;
  state.player.y = centre.y;
  state.player.facing = 1;
}

function routeViaKey(state) {
  const { maze, items } = state;
  const toKey = findPath(maze, 0, 0, items.key.x, items.key.y);
  const toExit = findPath(maze, items.key.x, items.key.y, items.exit.x, items.exit.y);
  return { toKey, toExit };
}

export function setupShot(state, api, kind) {
  if (kind === 'start') {
    api.loadLevel(0);
    state.mode = 'title';
    const c = cellCenter(0, 0);
    revealAround(state, c.x, c.y, 2.4);
    return;
  }

  if (kind === 'play') {
    // Level 2, deep in the run: key already found, exit gate in sight,
    // about half the map explored, clock and steps well under way.
    api.loadLevel(1);
    const { toKey, toExit } = routeViaKey(state);
    walkRoute(state, toKey);
    state.hasKey = true;
    state.items.key.taken = true;
    state.score += POINTS.key + 400; // key, plus level 1's clear bonus carried over
    const approach = toExit.slice(0, Math.max(2, Math.floor(toExit.length * 0.55)));
    walkRoute(state, approach);
    state.time = 118.4;
    state.oil = 64;
    state.mode = 'play';
    state.banner = null;
    return;
  }

  if (kind === 'key') {
    // The moment the gold key is picked up on level 2.
    api.loadLevel(1);
    const { toKey } = routeViaKey(state);
    walkRoute(state, toKey);
    state.hasKey = true;
    state.items.key.taken = true;
    state.score += POINTS.key + 400;
    state.time = 74.2;
    state.oil = 79;
    state.mode = 'play';
    state.banner = { text: 'GOLD KEY! The EXIT is unlocked — follow the arrow', kind: 'key' };
    state.bannerUntil = Infinity;
    return;
  }

  if (kind === 'end') {
    // Final settlement after clearing all three mazes.
    api.loadLevel(2);
    const { toKey, toExit } = routeViaKey(state);
    walkRoute(state, toKey);
    state.hasKey = true;
    state.items.key.taken = true;
    walkRoute(state, toExit);
    state.explored.fill(1);
    state.time = 176.8;
    state.oil = 57;
    state.score = 4630;
    state.totals = {
      time: 402.6,
      steps: 612,
      stars: 21,
      starsTotal: 27,
      grade: gradeFor(4630, 21, 27),
    };
    state.mode = 'win';
    state.banner = null;
  }
}
