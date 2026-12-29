// The opposing skip. It reads the house, builds candidate shots the way a
// curler would call them (draws, guards, freezes, takeouts, peels), plays
// each one out in the real physics, and keeps the shot whose resulting
// position is worth most. Difficulty is execution error and search width,
// never cheating physics.

import { SHEET, weightSpeed } from './config.js';
import { simulateShot } from './physics.js';
import { distToButton, inHouse, inFreeGuardZone, scoreEnd, removeOutOfPlay, freeGuardViolation } from './rules.js';

// What a position is worth to `team`, in rough expected points. Shot rock
// and counting stones dominate; guards in front of your own counters and
// stones buried behind cover are worth a fraction; an opponent's open
// counter is a liability the next shot has to fix.
export function evaluatePosition(stones, team, stonesLeftMine, stonesLeftOpp) {
  const live = stones.filter((s) => !s.removed);
  const { team: scoringTeam, points } = scoreEnd(live);
  let value = 0;
  if (scoringTeam === team) value += points * 1.0;
  else if (scoringTeam !== -1) value -= points * 1.0;

  for (const s of live) {
    const d = distToButton(s);
    const mine = s.team === team;
    const sign = mine ? 1 : -1;
    if (inHouse(s)) {
      // Closer is safer: a stone on the button is hard to shift.
      value += sign * 0.34 * Math.exp(-d * 1.15);
      // Buried behind a guard on the centre line: harder to take out.
      const buried = live.some((g) => g !== s && g.team === s.team
        && inFreeGuardZone(g) && Math.abs(g.y - s.y) < 0.42 && g.x < s.x);
      if (buried) value += sign * 0.16;
    } else if (inFreeGuardZone(s)) {
      // A guard only matters if it covers something or the end is young.
      const covers = live.some((c) => c.team === s.team && inHouse(c)
        && Math.abs(c.y - s.y) < 0.5 && c.x > s.x);
      value += sign * (covers ? 0.3 : 0.1);
      if (Math.abs(s.y) < 0.3) value += sign * 0.13; // centre guard
    }
  }
  // Last-stone advantage still to come is worth real points.
  value += (stonesLeftMine - stonesLeftOpp) * 0.14;
  return value;
}

function angleTo(x, y) {
  return Math.atan2(y - 0, x - SHEET.hackX);
}

// Candidate shots, named as a skip would call them. Each carries the aim
// point and weight; the curl is chosen so the stone bends towards the
// target from the side the broom is held.
export function candidateShots(stones, team, stonesThrown) {
  const live = stones.filter((s) => !s.removed);
  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team);
  const shots = [];
  const add = (name, aimX, aimY, speed, spin) => shots.push({ name, team, angle: angleTo(aimX, aimY), speed, spin, aimX, aimY });

  // Draws: to the button, to the four-foot, and around guards both ways.
  for (const spin of [1, -1]) {
    add('Draw to the button', SHEET.teeX, -spin * 0.55, weightSpeed(SHEET.teeX), spin);
    add('Draw top four', SHEET.teeX - 0.55, -spin * 0.5, weightSpeed(SHEET.teeX - 0.55), spin);
    add('Draw back of the house', SHEET.teeX + 0.8, -spin * 0.55, weightSpeed(SHEET.teeX + 0.8), spin);
    add('Corner guard', SHEET.hogX + 2.1, spin * 1.05, weightSpeed(SHEET.hogX + 2.1), spin);
    add('Centre guard', SHEET.hogX + 2.4, -spin * 0.45, weightSpeed(SHEET.hogX + 2.4), spin);
    add('Long guard', SHEET.teeX - 2.3, -spin * 0.4, weightSpeed(SHEET.teeX - 2.3), spin);
  }
  // Freezes and taps onto friendly stones.
  for (const s of mine.filter(inHouse).slice(0, 4)) {
    add('Freeze', s.x - SHEET.stoneR * 2 - 0.06, s.y, weightSpeed(s.x - 0.4), s.y > 0 ? -1 : 1);
    add('Tap back', s.x, s.y, weightSpeed(SHEET.backX + 1.6), s.y > 0 ? -1 : 1);
  }
  // Takeouts on every opposing stone that matters, hit and roll both ways.
  const targets = theirs
    .filter((s) => inHouse(s) || (stonesThrown > 5 && inFreeGuardZone(s)))
    .sort((a, b) => distToButton(a) - distToButton(b))
    .slice(0, 6);
  for (const t of targets) {
    for (const spin of [1, -1]) {
      add('Takeout', t.x, t.y - spin * 0.28, weightSpeed(SHEET.backX + 6.5), spin);
      add('Hit and roll', t.x, t.y - spin * 0.16, weightSpeed(SHEET.backX + 2.6), spin);
      add('Peel', t.x, t.y - spin * 0.3, weightSpeed(SHEET.backX + 12), spin);
    }
  }
  // Raise a guard into the house when one is sitting there.
  for (const g of mine.filter(inFreeGuardZone).slice(0, 3)) {
    add('Raise the guard', g.x, g.y, weightSpeed(SHEET.backX + 2.2), g.y > 0 ? -1 : 1);
  }
  // Blank-the-end peel through the house, only late when it can be right.
  if (stonesThrown >= 10) {
    add('Through the house', SHEET.teeX, 0.9, weightSpeed(SHEET.backX + 9), 1);
    add('Through the house', SHEET.teeX, -0.9, weightSpeed(SHEET.backX + 9), -1);
  }
  return shots;
}

// Pick the AI's shot: simulate the candidates (with small variations),
// score the positions they leave, then add the execution error that
// separates Club Night from a World Final.
export function chooseAiShot(stones, team, context, difficulty, rng = Math.random) {
  const { stonesThrown, stonesLeftMine, stonesLeftOpp } = context;
  const candidates = candidateShots(stones, team, stonesThrown);
  const variations = [];
  for (const c of candidates) {
    variations.push(c);
    variations.push({ ...c, angle: c.angle + 0.004, speed: c.speed * 1.012 });
    variations.push({ ...c, angle: c.angle - 0.004, speed: c.speed * 0.988 });
  }
  const pool = variations.slice(0, Math.max(difficulty.candidates, candidates.length));
  let best = null;
  for (const shot of pool) {
    const { stones: after, delivered } = simulateShot(stones, shot);
    const touched = after.some((s) => s.id !== delivered.id && !s.removed
      && Math.hypot(s.x - (stones.find((o) => o.id === s.id)?.x ?? s.x), s.y - (stones.find((o) => o.id === s.id)?.y ?? s.y)) > 0.01);
    removeOutOfPlay(after, delivered, touched);
    if (freeGuardViolation(stones, after, delivered, stonesThrown + 1)) continue;
    const value = evaluatePosition(after, team, stonesLeftMine - 1, stonesLeftOpp)
      + (rng() - 0.5) * 0.02;
    if (!best || value > best.value) best = { ...shot, value };
  }
  if (!best) best = { name: 'Draw to the button', team, angle: angleTo(SHEET.teeX, 0), speed: weightSpeed(SHEET.teeX), spin: 1, aimX: SHEET.teeX, aimY: 0 };
  // Execution: the skip calls it, the thrower misses by a little.
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  best.angle += gauss() * difficulty.aimError * 0.045;
  best.speed *= 1 + gauss() * difficulty.weightError;
  best.spin *= 0.85 + rng() * 0.3;
  return best;
}
