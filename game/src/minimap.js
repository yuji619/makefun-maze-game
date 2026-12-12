// The fog-of-war minimap: the map that fills as you go.
//
// Cells near the lantern become "explored" and stay drawn; everything else
// is dark parchment. Explored corridors are drawn as lit passages with
// their standing walls, the player is a warm dot, the exit a teal gate
// once seen (or once the key is held, when its pull is felt), and the gold
// key glints once its cell has been explored.

import { DIRS } from './maze.js';

export function makeExplored(maze) {
  return new Uint8Array(maze.cols * maze.rows);
}

// Reveal cells within the lantern's reach of a tile-space position.
export function revealAround(state, tx, ty, radiusCells = 1.9) {
  const { maze, explored } = state;
  const cx = tx / 2;
  const cy = ty / 2;
  const r = Math.ceil(radiusCells);
  for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
    for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= radiusCells * radiusCells) explored[y * maze.cols + x] = 1;
    }
  }
}

export function exploredFraction(state) {
  let n = 0;
  for (const v of state.explored) n += v;
  return n / state.explored.length;
}

// Geometry of the minimap inside its panel, shared by drawing and clicks.
export function minimapLayout(panel, maze) {
  const pad = 14;
  const titleH = 30;
  const availW = panel.w - pad * 2;
  const availH = panel.h - titleH - pad - 8;
  const cell = Math.min(availW / maze.cols, availH / maze.rows);
  const w = cell * maze.cols;
  const h = cell * maze.rows;
  return {
    x: panel.x + (panel.w - w) / 2,
    y: panel.y + titleH + (availH - h) / 2,
    cell,
    w,
    h,
  };
}

export function minimapCellAt(panel, maze, px, py) {
  const lay = minimapLayout(panel, maze);
  const cx = Math.floor((px - lay.x) / lay.cell);
  const cy = Math.floor((py - lay.y) / lay.cell);
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return null;
  return { x: cx, y: cy };
}

export function drawMinimap(ctx, state, panel, time) {
  const { maze, explored, items, player } = state;
  const lay = minimapLayout(panel, maze);

  ctx.save();
  // Panel body.
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 12);
  ctx.fillStyle = 'rgba(13, 18, 36, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 170, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#c9d6f2';
  ctx.font = '700 13px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('M A P', panel.x + 14, panel.y + 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa3cc';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(exploredFraction(state) * 100)}% explored`, panel.x + panel.w - 14, panel.y + 16);

  // Unexplored parchment.
  ctx.fillStyle = '#10162a';
  ctx.fillRect(lay.x - 3, lay.y - 3, lay.w + 6, lay.h + 6);
  ctx.strokeStyle = 'rgba(148, 170, 220, 0.25)';
  ctx.strokeRect(lay.x - 3.5, lay.y - 3.5, lay.w + 7, lay.h + 7);

  // Explored corridors.
  for (const cell of maze.cells) {
    if (!explored[cell.y * maze.cols + cell.x]) continue;
    const px = lay.x + cell.x * lay.cell;
    const py = lay.y + cell.y * lay.cell;
    ctx.fillStyle = '#3d4a73';
    ctx.fillRect(px, py, lay.cell, lay.cell);
    // Open passages bleed into the neighbouring cell so corridors read as
    // connected paths rather than a checkerboard.
    ctx.fillStyle = '#46557f';
    if (!cell.walls.e) ctx.fillRect(px + lay.cell - 1, py + lay.cell * 0.22, 2, lay.cell * 0.56);
    if (!cell.walls.s) ctx.fillRect(px + lay.cell * 0.22, py + lay.cell - 1, lay.cell * 0.56, 2);
  }
  // Standing walls of explored cells, drawn as pale stone edges.
  ctx.strokeStyle = 'rgba(190, 205, 240, 0.75)';
  ctx.lineWidth = Math.max(1, lay.cell * 0.14);
  ctx.beginPath();
  for (const cell of maze.cells) {
    if (!explored[cell.y * maze.cols + cell.x]) continue;
    const px = lay.x + cell.x * lay.cell;
    const py = lay.y + cell.y * lay.cell;
    const c = lay.cell;
    if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + c, py); }
    if (cell.walls.s) { ctx.moveTo(px, py + c); ctx.lineTo(px + c, py + c); }
    if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + c); }
    if (cell.walls.e) { ctx.moveTo(px + c, py); ctx.lineTo(px + c, py + c); }
  }
  ctx.stroke();

  const marker = (cx, cy) => ({ x: lay.x + (cx + 0.5) * lay.cell, y: lay.y + (cy + 0.5) * lay.cell });

  // Waypoint flag.
  if (player.waypointPath && player.waypointPath.length > 0) {
    const last = player.waypointPath[player.waypointPath.length - 1];
    const p = marker(Math.floor(last.x / 2), Math.floor(last.y / 2));
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 4);
    ctx.lineTo(p.x, p.y - 5);
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 5);
    ctx.lineTo(p.x + 6, p.y - 2.5);
    ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fill();
  }

  // Gold key, once its cell has been explored.
  if (items.key && !items.key.taken && explored[items.key.y * maze.cols + items.key.x]) {
    const p = marker(items.key.x, items.key.y);
    const pulse = 2.6 + Math.sin(time * 5) * 0.7;
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 207, 77, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Exit gate: shown once explored, or always once the key is in hand.
  const exitSeen = explored[items.exit.y * maze.cols + items.exit.x] || state.hasKey || !state.level.locked;
  if (exitSeen) {
    const p = marker(items.exit.x, items.exit.y);
    const s = Math.max(5, lay.cell * 0.62);
    ctx.fillStyle = state.hasKey || !state.level.locked ? '#2ee6b8' : '#1d9e82';
    ctx.beginPath();
    ctx.moveTo(p.x - s / 2, p.y + s / 2);
    ctx.lineTo(p.x - s / 2, p.y - s / 4);
    ctx.quadraticCurveTo(p.x, p.y - s * 0.85, p.x + s / 2, p.y - s / 4);
    ctx.lineTo(p.x + s / 2, p.y + s / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#06382c';
    ctx.font = `800 ${Math.max(7, lay.cell * 0.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('E', p.x, p.y + 1);
  }

  // Player dot with a soft halo.
  const pp = { x: lay.x + (player.x / 2) * lay.cell, y: lay.y + (player.y / 2) * lay.cell };
  const halo = ctx.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, 11);
  halo.addColorStop(0, 'rgba(255, 196, 86, 0.55)');
  halo.addColorStop(1, 'rgba(255, 196, 86, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.strokeStyle = '#b97a1e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
