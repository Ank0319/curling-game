// Sheet geometry and tuning for Button & Broom.
// World units are metres on a slightly compressed sheet: the hack sits at
// x = HACK_X, stones travel towards +x, and the house is centred on the tee.
// The sheet is drawn left-to-right so the whole playing length fits a
// desktop screen at a readable stone size.

export const SHEET = {
  length: 24.6,          // hack end to back boards
  width: 5.7,            // exaggerated a touch so stones read on screen
  hackX: 1.15,
  hogX: 14.35,           // far hog line: a stone must fully cross it
  teeX: 20.75,
  backX: 22.58,          // back line, tangent to the house
  houseR: 1.83,          // 12-foot ring
  ring8R: 1.22,
  ring4R: 0.61,
  buttonR: 0.152,
  stoneR: 0.185,
  centreY: 0,            // centre line is y = 0, sheet spans +/- width/2
};

export const PHYSICS = {
  friction: 1.12,        // m/s^2 of sliding deceleration on unswept ice
  sweptFriction: 0.52,   // sweeping polishes the pebble: far less drag
  curl: 0.085,           // lateral acceleration scale from the stone's turn
  sweptCurl: 0.34,       // fraction of curl left while sweeping hard
  restitution: 0.94,     // stone-on-stone bounciness (granite is lively)
  spinTransfer: 0.22,    // how much turn a struck stone picks up
  stopSpeed: 0.035,      // below this a stone is at rest
  maxSpeed: 12.6,        // peel weight
};

export const TEAMS = [
  { id: 0, name: 'Crimson', short: 'CRI', handle: '#d92b3a', handleDark: '#8f1420', glow: 'rgba(217,43,58,0.55)' },
  { id: 1, name: 'Gold', short: 'GLD', handle: '#f2b705', handleDark: '#9a7403', glow: 'rgba(242,183,5,0.55)' },
];

export const DIFFICULTIES = {
  club:       { label: 'Club Night',   aimError: 0.055, weightError: 0.045, candidates: 90,  sweepSkill: 0.45 },
  provincial: { label: 'Provincial',   aimError: 0.028, weightError: 0.024, candidates: 220, sweepSkill: 0.75 },
  world:      { label: 'World Final',  aimError: 0.013, weightError: 0.011, candidates: 420, sweepSkill: 0.95 },
};

// Named weights, as a skip would call them: the speed that stops a stone
// (unswept, no collisions) at a familiar place on the sheet.
export function weightSpeed(stopX) {
  const d = Math.max(0.5, stopX - SHEET.hackX);
  return Math.sqrt(2 * PHYSICS.friction * d);
}

export const WEIGHT_CALLS = [
  { name: 'Guard',   stopX: SHEET.hogX + 1.7 },
  { name: 'Tee',     stopX: SHEET.teeX },
  { name: 'Hack',    stopX: SHEET.backX + 0.4 },
  { name: 'Control', stopX: SHEET.backX + 3.2 },
  { name: 'Takeout', stopX: SHEET.backX + 7.5 },
  { name: 'Peel',    stopX: SHEET.backX + 13.5 },
];

export const STONES_PER_END = 8;   // per team
export const FREE_GUARD_STONES = 5; // five-rock rule
