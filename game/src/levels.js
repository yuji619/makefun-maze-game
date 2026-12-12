// Level definitions and the scoring rules for Lantern Labyrinth.
//
// Three mazes of growing size. Level 1 teaches the lantern: the exit is
// open. Levels 2 and 3 lock the exit behind a gold key hidden off the
// direct route. Lamp oil always drains, so wandering costs light; oil
// flasks and star-shards top it back up.

export const LEVELS = [
  {
    name: 'The Outer Court',
    cols: 15,
    rows: 11,
    loops: 5, // extra walls knocked through, so routes can loop
    locked: false,
    stars: 6,
    flasks: 3,
    oilSeconds: 150, // a full lamp lasts this long at walking pace
    parSeconds: 75,
  },
  {
    name: 'The Sunken Galleries',
    cols: 21,
    rows: 15,
    loops: 9,
    locked: true,
    stars: 9,
    flasks: 4,
    oilSeconds: 215,
    parSeconds: 130,
  },
  {
    name: 'The Heart of the Labyrinth',
    cols: 27,
    rows: 19,
    loops: 14,
    locked: true,
    stars: 12,
    flasks: 5,
    oilSeconds: 300,
    parSeconds: 190,
  },
];

export const POINTS = {
  star: 100,
  flask: 25,
  key: 150,
  levelClear: 400,
  oilBonusPerPoint: 4, // lamp oil left when you step out
  parBonusPerSecond: 6, // seconds under par when you step out
};

// Bonus awarded the moment a level is cleared.
export function clearBonus(level, seconds, oilLeft) {
  const par = Math.max(0, Math.round(level.parSeconds - seconds)) * POINTS.parBonusPerSecond;
  return POINTS.levelClear + par + Math.round(oilLeft) * POINTS.oilBonusPerPoint;
}

// Final grade from the whole run: score against a rough "perfect run"
// yardstick (every pickup, every clear bonus, healthy par bonuses).
export function gradeFor(totalScore, starsGot, starsTotal) {
  const perfect = 5200;
  const ratio = totalScore / perfect;
  if (ratio >= 0.82 && starsGot >= starsTotal * 0.6) return 'S';
  if (ratio >= 0.62) return 'A';
  if (ratio >= 0.42) return 'B';
  return 'C';
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
