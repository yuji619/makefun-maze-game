// Drawing the labyrinth itself: stonework, lantern light and darkness.
//
// The main view is a camera following the player over the wall-tile grid.
// Walls are blue-grey ashlar blocks with brick courses and a lit top edge;
// floors are worn slate slabs. After the world is drawn, a radial darkness
// gradient centred on the lantern swallows everything beyond its reach —
// except the teal beacon of the exit gate, which always shines through.

import { cellCenter } from './maze.js';
import { clamp, hash2, lerp } from './rng.js';

export const TILE = 42; // pixels per wall tile at design size

export function cameraFor(state, view) {
  const worldW = state.tiles.w * TILE;
  const worldH = state.tiles.h * TILE;
  const px = state.player.x * TILE;
  const py = state.player.y * TILE;
  const camX = worldW <= view.w ? (worldW - view.w) / 2 : clamp(px - view.w / 2, 0, worldW - view.w);
  const camY = worldH <= view.h ? (worldH - view.h) / 2 : clamp(py - view.h / 2, 0, worldH - view.h);
  return { x: camX, y: camY };
}

export function worldToScreen(cam, view, tx, ty) {
  return { x: view.x + tx * TILE - cam.x, y: view.y + ty * TILE - cam.y };
}

export function screenToWorld(cam, view, sx, sy) {
  return { x: (sx - view.x + cam.x) / TILE, y: (sy - view.y + cam.y) / TILE };
}

// Lantern reach in pixels: a full lamp throws a generous pool of light,
// a dying one barely covers the player's feet. A gentle flicker rides on top.
export function lightRadius(state, time) {
  const base = lerp(215, 485, clamp(state.oil / 100, 0, 1));
  const flicker = Math.sin(time * 11) * 3 + Math.sin(time * 23 + 1.7) * 2;
  return base + flicker;
}

function drawFloorTile(ctx, sx, sy, tx, ty) {
  const v = hash2(tx, ty, 11);
  const base = 40 + Math.floor(v * 12);
  ctx.fillStyle = `rgb(${base}, ${base + 8}, ${base + 26})`;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Slab joints.
  ctx.strokeStyle = 'rgba(8, 11, 24, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
  if (hash2(tx, ty, 12) > 0.5) {
    ctx.beginPath();
    ctx.moveTo(sx + TILE / 2, sy + 3);
    ctx.lineTo(sx + TILE / 2, sy + TILE - 3);
    ctx.strokeStyle = 'rgba(8, 11, 24, 0.3)';
    ctx.stroke();
  }
  // Worn speckles and the odd crack.
  ctx.fillStyle = 'rgba(190, 205, 240, 0.10)';
  for (let i = 0; i < 3; i++) {
    const hx = hash2(tx * 3 + i, ty, 13);
    const hy = hash2(tx, ty * 3 + i, 14);
    ctx.fillRect(sx + 4 + hx * (TILE - 8), sy + 4 + hy * (TILE - 8), 2, 2);
  }
  if (hash2(tx, ty, 15) > 0.86) {
    ctx.strokeStyle = 'rgba(5, 8, 18, 0.5)';
    ctx.beginPath();
    let cx = sx + 6 + hash2(tx, ty, 16) * 12;
    let cy = sy + 5;
    ctx.moveTo(cx, cy);
    for (let i = 0; i < 3; i++) {
      cx += (hash2(tx + i, ty, 17) - 0.4) * 12;
      cy += TILE / 3.4;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
}

function drawWallTile(ctx, sx, sy, tx, ty, southOpen) {
  const v = hash2(tx, ty, 21);
  // Top face of the block.
  const top = 88 + Math.floor(v * 18);
  ctx.fillStyle = `rgb(${top - 18}, ${top - 4}, ${top + 34})`;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Brick courses on the top face.
  ctx.strokeStyle = 'rgba(10, 14, 30, 0.45)';
  ctx.lineWidth = 1;
  const rows = 2;
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(sx, sy + (TILE / rows) * r);
    ctx.lineTo(sx + TILE, sy + (TILE / rows) * r);
    ctx.stroke();
  }
  const joint = (hash2(tx, ty, 22) > 0.5 ? 0.5 : 0.25) * TILE;
  ctx.beginPath();
  ctx.moveTo(sx + joint, sy);
  ctx.lineTo(sx + joint, sy + TILE / 2);
  ctx.moveTo(sx + TILE - joint, sy + TILE / 2);
  ctx.lineTo(sx + TILE - joint, sy + TILE);
  ctx.stroke();
  // Moss creeping over some blocks.
  if (hash2(tx, ty, 23) > 0.72) {
    ctx.fillStyle = 'rgba(64, 140, 96, 0.35)';
    for (let i = 0; i < 4; i++) {
      const mx = sx + 5 + hash2(tx * 5 + i, ty, 24) * (TILE - 12);
      const my = sy + 4 + hash2(tx, ty * 5 + i, 25) * (TILE - 10);
      ctx.beginPath();
      ctx.arc(mx, my, 2.5 + hash2(tx + i, ty, 26) * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Lit top edge, then the darker front face where the wall meets a corridor.
  ctx.fillStyle = 'rgba(214, 226, 255, 0.28)';
  ctx.fillRect(sx, sy, TILE, 2);
  ctx.fillStyle = 'rgba(6, 9, 20, 0.35)';
  ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
  if (southOpen) {
    const faceH = 13;
    const grad = ctx.createLinearGradient(0, sy + TILE - faceH, 0, sy + TILE);
    grad.addColorStop(0, 'rgba(16, 22, 44, 0.25)');
    grad.addColorStop(1, 'rgba(10, 14, 30, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy + TILE - faceH, TILE, faceH);
    ctx.fillStyle = 'rgba(255, 214, 150, 0.16)';
    ctx.fillRect(sx, sy + TILE - faceH, TILE, 1.5);
  }
}

function drawStar(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawKeyShape(ctx, x, y, s, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#ffcf4d';
  ctx.fillStyle = '#ffcf4d';
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-9 * s, 0, 6.5 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3 * s, 0);
  ctx.lineTo(14 * s, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(9 * s, 0);
  ctx.lineTo(9 * s, 6 * s);
  ctx.moveTo(14 * s, 0);
  ctx.lineTo(14 * s, 7.5 * s);
  ctx.stroke();
  ctx.restore();
}

function drawExitGate(ctx, state, x, y, time, throughDark) {
  const locked = state.level.locked && !state.hasKey;
  const w = TILE * 1.7;
  const h = TILE * 2.05;
  const baseY = y + TILE * 0.62;

  if (!throughDark) {
    // Stone arch frame.
    ctx.fillStyle = '#4a587f';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, baseY);
    ctx.lineTo(x - w / 2, baseY - h * 0.62);
    ctx.quadraticCurveTo(x, baseY - h * 1.12, x + w / 2, baseY - h * 0.62);
    ctx.lineTo(x + w / 2, baseY);
    ctx.lineTo(x + w / 2 - 9, baseY);
    ctx.lineTo(x + w / 2 - 9, baseY - h * 0.58);
    ctx.quadraticCurveTo(x, baseY - h * 0.98, x - w / 2 + 9, baseY - h * 0.58);
    ctx.lineTo(x - w / 2 + 9, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 232, 255, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // The doorway itself: teal light spilling out, or barred darkness.
    const doorGrad = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    if (locked) {
      doorGrad.addColorStop(0, '#12242e');
      doorGrad.addColorStop(1, '#0a161d');
    } else {
      doorGrad.addColorStop(0, '#b8fff0');
      doorGrad.addColorStop(0.55, '#2ee6b8');
      doorGrad.addColorStop(1, '#0d8a6d');
    }
    ctx.fillStyle = doorGrad;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 9, baseY);
    ctx.lineTo(x - w / 2 + 9, baseY - h * 0.58);
    ctx.quadraticCurveTo(x, baseY - h * 0.98, x + w / 2 - 9, baseY - h * 0.58);
    ctx.lineTo(x + w / 2 - 9, baseY);
    ctx.closePath();
    ctx.fill();
    if (locked) {
      // Iron bars and a padlock.
      ctx.strokeStyle = 'rgba(160, 175, 205, 0.85)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 13, baseY - h * 0.8);
        ctx.lineTo(x + i * 13, baseY);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffcf4d';
      ctx.fillRect(x - 8, baseY - h * 0.42, 16, 14);
      ctx.strokeStyle = '#ffcf4d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, baseY - h * 0.42, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5c4300';
      ctx.beginPath();
      ctx.arc(x, baseY - h * 0.42 + 6, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Light pooling on the floor in front of the gate.
    const pool = ctx.createRadialGradient(x, baseY + 6, 2, x, baseY + 6, TILE * 1.5);
    pool.addColorStop(0, locked ? 'rgba(46, 230, 184, 0.10)' : 'rgba(46, 230, 184, 0.34)');
    pool.addColorStop(1, 'rgba(46, 230, 184, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(x, baseY + 6, TILE * 1.5, TILE * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beacon: a pillar of teal light and rising motes, drawn after the
  // darkness pass so the way out is never fully hidden.
  if (throughDark) {
    const pillarW = TILE * 1.15;
    const pillarH = TILE * 4.6;
    const grad = ctx.createLinearGradient(0, baseY - pillarH, 0, baseY);
    grad.addColorStop(0, 'rgba(46, 230, 184, 0)');
    grad.addColorStop(1, locked ? 'rgba(46, 230, 184, 0.13)' : 'rgba(46, 230, 184, 0.30)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - pillarW / 2, baseY - pillarH, pillarW, pillarH);
    for (let i = 0; i < 14; i++) {
      const seed = hash2(i, 77, 31);
      const rise = (time * (0.12 + seed * 0.15) + seed) % 1;
      const mx = x + (hash2(i, 78, 32) - 0.5) * pillarW * 0.9 + Math.sin(time * 2 + i) * 3;
      const my = baseY - rise * pillarH * 0.92;
      ctx.fillStyle = `rgba(150, 255, 226, ${(1 - rise) * (locked ? 0.35 : 0.8)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.6 + seed * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // EXIT sign above the arch.
    const signY = baseY - h - 16 + Math.sin(time * 2.2) * 2;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText('EXIT').width + 22;
    ctx.fillStyle = 'rgba(4, 40, 32, 0.88)';
    ctx.strokeStyle = '#2ee6b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, signY - 13, tw, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a9ffe9';
    ctx.fillText('EXIT', x, signY + 1);
    if (locked) {
      ctx.fillStyle = '#ffcf4d';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillText('LOCKED', x, signY + 21);
    }
  }
}

function drawPlayer(ctx, state, x, y, time) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(time * 2) * 0.8;
  const swing = Math.sin(p.walkPhase * 1.0 + (p.moving ? 0 : time * 1.6)) * (p.moving ? 0.5 : 0.18);
  const f = p.facing;

  // Shadow.
  ctx.fillStyle = 'rgba(3, 5, 12, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(f, 1);

  // Cloak.
  const cloak = ctx.createLinearGradient(0, -18, 0, 16);
  cloak.addColorStop(0, '#7a4a8f');
  cloak.addColorStop(1, '#4a2a63');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.quadraticCurveTo(11, -14, 10, 2);
  ctx.quadraticCurveTo(12, 12, 8, 15);
  ctx.lineTo(-9, 15);
  ctx.quadraticCurveTo(-12, 10, -10, 0);
  ctx.quadraticCurveTo(-10, -15, 0, -19);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 220, 255, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.ellipse(1, -11, 7.5, 3.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#5d3875';
  ctx.beginPath();
  ctx.arc(0, -17, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(2.5, -16, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1c33';
  ctx.beginPath();
  ctx.arc(5.4, -17, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 140, 120, 0.55)';
  ctx.beginPath();
  ctx.arc(4.6, -13.4, 2, 0, Math.PI * 2);
  ctx.fill();
  // Boots stepping.
  const stepA = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
  ctx.fillStyle = '#33241f';
  ctx.beginPath();
  ctx.ellipse(-3 + stepA, 15.5, 4.6, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(4 - stepA, 15.5, 4.6, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arm reaching to the lantern.
  const handX = 13 + Math.sin(swing) * 3;
  const handY = -4 + Math.cos(swing) * 2;
  ctx.strokeStyle = '#5d3875';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -7);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // The lantern itself, swinging from the hand.
  const lx = handX + Math.sin(swing) * 7;
  const ly = handY + 11 + Math.abs(Math.cos(swing)) * 2;
  ctx.strokeStyle = '#8a6a33';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lx, ly - 8);
  ctx.stroke();
  const flame = 0.85 + Math.sin(time * 13) * 0.15;
  const lampGlow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26 * flame);
  lampGlow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  lampGlow.addColorStop(0.4, 'rgba(255, 170, 70, 0.35)');
  lampGlow.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lx, ly, 26 * flame, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(lx - 5, ly - 9, 10, 3);
  ctx.fillRect(lx - 5, ly + 6, 10, 3);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(lx - 4, ly - 6, 8, 12);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 1, 2.4 * flame, 4 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 44, 28, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(lx - 4.5, ly - 6.5, 9, 13);

  ctx.restore();
  return { lanternX: x + f * (13 + Math.sin(swing) * 10), lanternY: y - bob + 7 };
}

// Draw the whole play view. `view` is the rectangle the maze occupies.
export function drawWorld(ctx, state, view, time) {
  const cam = cameraFor(state, view);
  const { tiles, items, player } = state;

  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();
  ctx.fillStyle = '#0a0f22';
  ctx.fillRect(view.x, view.y, view.w, view.h);

  const tx0 = Math.max(0, Math.floor(cam.x / TILE));
  const ty0 = Math.max(0, Math.floor(cam.y / TILE));
  const tx1 = Math.min(tiles.w - 1, Math.ceil((cam.x + view.w) / TILE));
  const ty1 = Math.min(tiles.h - 1, Math.ceil((cam.y + view.h) / TILE));
  const solidAt = (tx, ty) => tx < 0 || ty < 0 || tx >= tiles.w || ty >= tiles.h || tiles.solid[ty * tiles.w + tx] === 1;

  // Floors first, then wall shadows, then the walls themselves.
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (solidAt(tx, ty)) continue;
      const s = worldToScreen(cam, view, tx, ty);
      drawFloorTile(ctx, s.x, s.y, tx, ty);
    }
  }
  ctx.fillStyle = 'rgba(2, 4, 10, 0.42)';
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!solidAt(tx, ty) || solidAt(tx, ty + 1)) continue;
      const s = worldToScreen(cam, view, tx, ty + 1);
      ctx.fillRect(s.x, s.y, TILE, 10);
    }
  }
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!solidAt(tx, ty)) continue;
      const s = worldToScreen(cam, view, tx, ty);
      drawWallTile(ctx, s.x, s.y, tx, ty, !solidAt(tx, ty + 1));
    }
  }

  // Entrance marker: a worn rug where the run began.
  const startC = cellCenter(0, 0);
  const startS = worldToScreen(cam, view, startC.x, startC.y);
  ctx.fillStyle = 'rgba(122, 74, 143, 0.5)';
  ctx.beginPath();
  ctx.ellipse(startS.x, startS.y + 8, TILE * 0.72, TILE * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 182, 76, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 233, 184, 0.85)';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', startS.x, startS.y + 8);

  // Pickups.
  for (const star of items.stars) {
    if (star.taken) continue;
    const c = cellCenter(star.x, star.y);
    const s = worldToScreen(cam, view, c.x, c.y);
    const pulse = 1 + Math.sin(time * 4 + star.x * 1.3 + star.y) * 0.14;
    const bobY = Math.sin(time * 2.6 + star.x + star.y * 2) * 3;
    const glow = ctx.createRadialGradient(s.x, s.y + bobY, 0, s.x, s.y + bobY, 24);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.5)');
    glow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bobY, 24, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, s.x, s.y + bobY, 11 * pulse, Math.sin(time * 1.8 + star.x) * 0.25);
    ctx.fillStyle = '#ffe27a';
    ctx.fill();
    ctx.strokeStyle = '#c9931a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const flask of items.flasks) {
    if (flask.taken) continue;
    const c = cellCenter(flask.x, flask.y);
    const s = worldToScreen(cam, view, c.x, c.y);
    const bobY = Math.sin(time * 2.2 + flask.x * 2 + flask.y) * 2.4;
    const glow = ctx.createRadialGradient(s.x, s.y + bobY, 0, s.x, s.y + bobY, 22);
    glow.addColorStop(0, 'rgba(255, 170, 80, 0.45)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bobY, 22, 0, Math.PI * 2);
    ctx.fill();
    // Little oil flask: round body, neck, cork, flame label.
    ctx.fillStyle = '#8a4b1d';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4 + bobY, 8.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a85f27';
    ctx.fillRect(s.x - 3, s.y - 9 + bobY, 6, 7);
    ctx.fillStyle = '#d9b380';
    ctx.fillRect(s.x - 3.6, s.y - 13 + bobY, 7.2, 4.5);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4 + bobY, 3, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 22, 8, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4 + bobY, 8.5, 9.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The gold key, hovering and turning slowly.
  if (items.key && !items.key.taken) {
    const c = cellCenter(items.key.x, items.key.y);
    const s = worldToScreen(cam, view, c.x, c.y);
    const bobY = Math.sin(time * 3) * 3.5;
    const glow = ctx.createRadialGradient(s.x, s.y + bobY, 0, s.x, s.y + bobY, 34);
    glow.addColorStop(0, 'rgba(255, 207, 77, 0.55)');
    glow.addColorStop(1, 'rgba(255, 207, 77, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y + bobY, 34, 0, Math.PI * 2);
    ctx.fill();
    drawKeyShape(ctx, s.x, s.y + bobY, 1.15, -0.5 + Math.sin(time * 1.7) * 0.22);
  }

  // Exit gate (stonework pass) and the waypoint flag.
  const exitC = cellCenter(items.exit.x, items.exit.y);
  const exitS = worldToScreen(cam, view, exitC.x, exitC.y);
  drawExitGate(ctx, state, exitS.x, exitS.y, time, false);

  if (player.waypointPath && player.waypointPath.length > 0) {
    const last = player.waypointPath[player.waypointPath.length - 1];
    const s = worldToScreen(cam, view, last.x, last.y);
    const ring = 9 + Math.sin(time * 6) * 2.5;
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // The player, then darkness with a lantern-shaped hole in it.
  const playerS = worldToScreen(cam, view, player.x, player.y);
  const lantern = drawPlayer(ctx, state, playerS.x, playerS.y, time);

  const radius = lightRadius(state, time);
  const dark = ctx.createRadialGradient(lantern.lanternX, lantern.lanternY, radius * 0.18, lantern.lanternX, lantern.lanternY, radius);
  dark.addColorStop(0, 'rgba(4, 6, 18, 0)');
  dark.addColorStop(0.5, 'rgba(4, 6, 18, 0.04)');
  dark.addColorStop(0.78, 'rgba(4, 6, 18, 0.36)');
  dark.addColorStop(1, 'rgba(3, 5, 15, 0.84)');
  ctx.fillStyle = dark;
  ctx.fillRect(view.x, view.y, view.w, view.h);

  // Warm light pooling around the lantern.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(lantern.lanternX, lantern.lanternY, 0, lantern.lanternX, lantern.lanternY, radius * 0.82);
  warm.addColorStop(0, 'rgba(255, 186, 92, 0.30)');
  warm.addColorStop(0.6, 'rgba(255, 160, 70, 0.10)');
  warm.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  ctx.restore();

  // Exit beacon and sign shine through the dark; nearby pickups glint.
  drawExitGate(ctx, state, exitS.x, exitS.y, time, true);
  const glint = (sx, sy, colour) => {
    const d = Math.hypot(sx - lantern.lanternX, sy - lantern.lanternY);
    if (d > radius * 1.5) return;
    const a = 0.5 * (1 - d / (radius * 1.5));
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16);
    g.addColorStop(0, colour.replace('A', String(a)));
    g.addColorStop(1, colour.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const star of items.stars) {
    if (star.taken) continue;
    const c = cellCenter(star.x, star.y);
    const s = worldToScreen(cam, view, c.x, c.y);
    glint(s.x, s.y, 'rgba(255, 226, 122, A)');
  }
  if (items.key && !items.key.taken) {
    const c = cellCenter(items.key.x, items.key.y);
    const s = worldToScreen(cam, view, c.x, c.y);
    glint(s.x, s.y, 'rgba(255, 207, 77, A)');
  }

  // Direction arrow to the exit once the key is held (or on open levels
  // after the exit has been seen): an edge arrow when it is off-screen,
  // a bouncing chevron above the gate when it is in view.
  const showArrow = state.hasKey || state.banner?.kind === 'key';
  if (showArrow && state.mode === 'play') {
    const inView = exitS.x > view.x + 30 && exitS.x < view.x + view.w - 30 && exitS.y > view.y + 50 && exitS.y < view.y + view.h - 20;
    if (inView) {
      const bobY = Math.sin(time * 5) * 4;
      ctx.fillStyle = '#2ee6b8';
      ctx.beginPath();
      ctx.moveTo(exitS.x, exitS.y - TILE * 1.95 + bobY);
      ctx.lineTo(exitS.x - 10, exitS.y - TILE * 2.2 + bobY);
      ctx.lineTo(exitS.x + 10, exitS.y - TILE * 2.2 + bobY);
      ctx.closePath();
      ctx.fill();
    } else {
      const cx = view.x + view.w / 2;
      const cy = view.y + view.h / 2;
      const angle = Math.atan2(exitS.y - cy, exitS.x - cx);
      const ex = clamp(exitS.x, view.x + 44, view.x + view.w - 44);
      const ey = clamp(exitS.y, view.y + 52, view.y + view.h - 44);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      const pulse = 1 + Math.sin(time * 6) * 0.12;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(4, 40, 32, 0.9)';
      ctx.strokeStyle = '#2ee6b8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2ee6b8';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-4, -8);
      ctx.lineTo(-4, -3);
      ctx.lineTo(-11, -3);
      ctx.lineTo(-11, 3);
      ctx.lineTo(-4, 3);
      ctx.lineTo(-4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#a9ffe9';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', ex, ey + 32);
    }
  }

  ctx.restore();
  return cam;
}

export { drawKeyShape, drawStar };
