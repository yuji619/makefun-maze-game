// The lantern-bearer: smooth continuous movement with wall sliding.
//
// Position is in wall-tile units (one maze cell = two tiles). Movement is
// integrated per axis and each axis is cancelled separately when the
// player's circle would enter a solid tile, which gives natural sliding
// along walls instead of sticking. Mouse waypoints steer the same body
// along a shortest cell path; any manual key press takes back control.

import { cellCenter } from './maze.js';
import { clamp } from './rng.js';

export const WALK_SPEED = 5.4; // tiles per second
export const SPRINT_SPEED = 7.9;
export const PLAYER_RADIUS = 0.3; // tiles

export function makePlayer(startCell) {
  const c = cellCenter(startCell.x, startCell.y);
  return {
    x: c.x,
    y: c.y,
    vx: 0,
    vy: 0,
    facing: 1, // 1 = right, -1 = left
    moving: false,
    sprinting: false,
    walkPhase: 0, // drives bobbing, lantern swing and footstep timing
    distance: 0, // tiles travelled this level; steps derive from this
    waypointPath: null, // array of cell centres still to visit
    bumpCooldown: 0,
  };
}

function circleHitsWall(tiles, x, y, r) {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= tiles.w || ty >= tiles.h || tiles.solid[ty * tiles.w + tx]) {
        const nearX = clamp(x, tx, tx + 1);
        const nearY = clamp(y, ty, ty + 1);
        const dx = x - nearX;
        const dy = y - nearY;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
  }
  return false;
}

// Advance the player by dt seconds. `intent` is a desired direction
// ({x, y} each -1..1, not necessarily normalised) or null to follow the
// waypoint path. Returns events the caller may want to react to.
export function movePlayer(player, tiles, intent, sprint, dt) {
  const events = { bumped: false, arrived: false };
  let dirX = 0;
  let dirY = 0;

  if (intent && (intent.x !== 0 || intent.y !== 0)) {
    const len = Math.hypot(intent.x, intent.y);
    dirX = intent.x / len;
    dirY = intent.y / len;
    player.waypointPath = null;
  } else if (player.waypointPath && player.waypointPath.length > 0) {
    const target = player.waypointPath[0];
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.12) {
      player.waypointPath.shift();
      if (player.waypointPath.length === 0) {
        player.waypointPath = null;
        events.arrived = true;
      }
    } else {
      dirX = dx / dist;
      dirY = dy / dist;
    }
  }

  player.sprinting = sprint && (dirX !== 0 || dirY !== 0);
  const speed = player.sprinting ? SPRINT_SPEED : WALK_SPEED;
  const stepX = dirX * speed * dt;
  const stepY = dirY * speed * dt;
  const beforeX = player.x;
  const beforeY = player.y;

  if (stepX !== 0) {
    if (!circleHitsWall(tiles, player.x + stepX, player.y, PLAYER_RADIUS)) player.x += stepX;
    else if (Math.abs(stepX) > 0.02) events.bumped = true;
  }
  if (stepY !== 0) {
    if (!circleHitsWall(tiles, player.x, player.y + stepY, PLAYER_RADIUS)) player.y += stepY;
    else if (Math.abs(stepY) > 0.02) events.bumped = true;
  }

  const movedX = player.x - beforeX;
  const movedY = player.y - beforeY;
  const moved = Math.hypot(movedX, movedY);
  player.moving = moved > 0.0001;
  player.vx = dt > 0 ? movedX / dt : 0;
  player.vy = dt > 0 ? movedY / dt : 0;
  if (Math.abs(movedX) > 0.0001) player.facing = movedX > 0 ? 1 : -1;
  if (player.moving) {
    player.distance += moved;
    player.walkPhase += moved * 2.4;
  }
  player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
  if (events.bumped && player.bumpCooldown > 0) events.bumped = false;
  if (events.bumped) player.bumpCooldown = 0.35;
  return events;
}

// Steps as a person would count them: roughly one stride per tile.
export function stepCount(player) {
  return Math.floor(player.distance / 0.95);
}
