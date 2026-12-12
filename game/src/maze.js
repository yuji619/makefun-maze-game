// Maze generation and pathfinding.
//
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is an iterative recursive-backtracker (depth-first carving),
// then a few extra walls are knocked through so the maze has loops and a
// wrong turn is a detour rather than a dead end every time. The same cell
// graph drives collision (via an expanded wall-tile grid), the minimap,
// mouse waypoints and the placement of the key and pickups.

import { shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, loops, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Depth-first carving from the entrance cell.
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }

  // Knock through a few standing interior walls to create loops.
  let knocked = 0;
  let guard = 0;
  while (knocked < loops && guard++ < loops * 60) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const next = at(cell.x + d.dx, cell.y + d.dy);
    if (next && cell.walls[d.wall]) {
      cell.walls[d.wall] = false;
      next.walls[d.opposite] = false;
      knocked++;
    }
  }

  return { cols, rows, cells, at };
}

// Breadth-first distances (in cells) from a start cell, following open walls.
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [maze.at(sx, sy)];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist[cur.y * maze.cols + cur.x];
    for (const d of DIRS) {
      if (cur.walls[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (next && dist[next.y * maze.cols + next.x] === -1) {
        dist[next.y * maze.cols + next.x] = d0 + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

// Shortest cell path from (sx, sy) to (tx, ty), inclusive of both ends.
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [maze.at(sx, sy)];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      if (cur.walls[d.wall]) continue;
      const next = maze.at(cur.x + d.dx, cur.y + d.dy);
      if (!next || prev[next.y * maze.cols + next.x] !== -2) continue;
      prev[next.y * maze.cols + next.x] = cur.y * maze.cols + cur.x;
      if (next.x === tx && next.y === ty) {
        const path = [];
        let i = ty * maze.cols + tx;
        while (i !== -1) {
          path.push({ x: i % maze.cols, y: Math.floor(i / maze.cols) });
          i = prev[i];
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

// Expanded wall-tile grid: (2*cols+1) x (2*rows+1). Cell centres sit on odd
// coordinates, walls on the tiles between them. Movement, collision and the
// main view all work in these tile units; one cell is two tiles across.
export function wallTiles(maze) {
  const w = maze.cols * 2 + 1;
  const h = maze.rows * 2 + 1;
  const solid = new Uint8Array(w * h).fill(1);
  for (const cell of maze.cells) {
    const tx = cell.x * 2 + 1;
    const ty = cell.y * 2 + 1;
    solid[ty * w + tx] = 0;
    if (!cell.walls.e) solid[ty * w + tx + 1] = 0;
    if (!cell.walls.s) solid[(ty + 1) * w + tx] = 0;
  }
  return { w, h, solid };
}

export function cellCenter(cx, cy) {
  return { x: cx * 2 + 1.5, y: cy * 2 + 1.5 };
}

export function cellOfTile(tx, ty) {
  return { x: Math.floor(tx / 2), y: Math.floor(ty / 2) };
}

// Choose where the key, stars and oil flasks go: the key hides in a far
// dead end off the entrance-to-exit route; pickups scatter over cells that
// are a fair walk from the entrance so they reward exploring.
export function placeItems(maze, level, rng) {
  const exit = { x: maze.cols - 1, y: maze.rows - 1 };
  const fromStart = distancesFrom(maze, 0, 0);
  const distAt = (c) => fromStart[c.y * maze.cols + c.x];
  const route = new Set(findPath(maze, 0, 0, exit.x, exit.y).map((c) => c.y * maze.cols + c.x));

  let key = null;
  if (level.locked) {
    const fromExit = distancesFrom(maze, exit.x, exit.y);
    const exitDistAt = (c) => fromExit[c.y * maze.cols + c.x];
    const deadEnds = maze.cells.filter((c) => {
      const open = DIRS.filter((d) => !c.walls[d.wall]).length;
      return open === 1 && !(c.x === 0 && c.y === 0) && !(c.x === exit.x && c.y === exit.y);
    });
    const pool = (deadEnds.length > 0 ? deadEnds : maze.cells).slice();
    // A good hiding place is a long walk from the entrance AND a long walk
    // onward to the exit, preferably off the direct route: score by the
    // shorter of the two legs first so the key never hugs either end.
    const keyScore = (c) => Math.min(distAt(c), exitDistAt(c)) * 2 + distAt(c) + exitDistAt(c)
      + (route.has(c.y * maze.cols + c.x) ? 0 : 24);
    pool.sort((a, b) => keyScore(b) - keyScore(a));
    // Pick among the best few so the hiding place varies with the seed.
    const best = pool.slice(0, Math.min(4, pool.length));
    const chosen = best[Math.floor(rng() * best.length)];
    key = { x: chosen.x, y: chosen.y, taken: false };
  }

  const taken = new Set([0, exit.y * maze.cols + exit.x]);
  if (key) taken.add(key.y * maze.cols + key.x);
  const far = shuffle(rng, maze.cells.filter((c) => distAt(c) >= 4 && !taken.has(c.y * maze.cols + c.x)));
  const stars = [];
  const flasks = [];
  for (const cell of far) {
    const idx = cell.y * maze.cols + cell.x;
    const spaced = (list) => list.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= 3);
    if (stars.length < level.stars && spaced(stars)) {
      stars.push({ x: cell.x, y: cell.y, taken: false });
      taken.add(idx);
    } else if (flasks.length < level.flasks && spaced(flasks)) {
      flasks.push({ x: cell.x, y: cell.y, taken: false });
      taken.add(idx);
    }
    if (stars.length >= level.stars && flasks.length >= level.flasks) break;
  }
  // Top up without the spacing rule if the maze was too small to satisfy it.
  for (const cell of far) {
    if (stars.length >= level.stars && flasks.length >= level.flasks) break;
    if (taken.has(cell.y * maze.cols + cell.x)) continue;
    if (stars.length < level.stars) stars.push({ x: cell.x, y: cell.y, taken: false });
    else flasks.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cell.y * maze.cols + cell.x);
  }

  return { exit, key, stars, flasks };
}
