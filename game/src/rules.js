// The laws of the game as this rink plays them: hog line, back line,
// side lines, the five-rock free guard zone, and scoring an end.

import { SHEET, FREE_GUARD_STONES } from './config.js';

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
}

export function inHouse(s) {
  return !s.removed && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}

// In the free guard zone: between the hog line and the tee, outside the
// house, between the side lines. Early in an end such a stone is protected.
export function inFreeGuardZone(s) {
  return !s.removed
    && s.x + SHEET.stoneR > SHEET.hogX
    && s.x - SHEET.stoneR < SHEET.teeX
    && Math.abs(s.y) < SHEET.width / 2
    && distToButton(s) > SHEET.houseR + SHEET.stoneR;
}

// After a shot comes to rest, take off stones that are out of play:
// past the back line, over a side line, or (for the delivered stone)
// short of the hog line without touching another stone.
export function removeOutOfPlay(stones, delivered, touchedStone) {
  const removed = [];
  for (const s of stones) {
    if (s.removed) continue;
    const pastBack = s.x - SHEET.stoneR > SHEET.backX;
    const offSide = Math.abs(s.y) - SHEET.stoneR > SHEET.width / 2;
    const shortOfHog = s === delivered && !touchedStone && s.x + SHEET.stoneR <= SHEET.hogX;
    if (pastBack || offSide || shortOfHog) {
      s.removed = true;
      s.vx = 0; s.vy = 0;
      removed.push(s);
    }
  }
  return removed;
}

// Five-rock rule check. `before` is a snapshot taken before the shot.
// If an opponent's protected guard was knocked out of play before the
// sixth stone of the end, the shot is void: restore the position and
// take the delivered stone off. Returns true when the rule was broken.
export function freeGuardViolation(before, after, delivered, stonesThrown) {
  if (stonesThrown > FREE_GUARD_STONES) return false;
  for (const snap of before) {
    if (snap.team === delivered.team || snap.removed) continue;
    if (!inFreeGuardZone(snap)) continue;
    const now = after.find((s) => s.id === snap.id);
    if (!now || now.removed || !inFreeGuardZone(now)) return true;
  }
  return false;
}

export function restoreSnapshot(stones, before) {
  for (const snap of before) {
    const s = stones.find((x) => x.id === snap.id);
    if (s) Object.assign(s, { x: snap.x, y: snap.y, vx: 0, vy: 0, spin: 0, removed: snap.removed });
  }
}

// Score a finished end: only the team with the stone closest to the
// button scores, one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones
    .filter(inHouse)
    .map((s) => ({ team: s.team, dist: distToButton(s), stone: s }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: -1, points: 0, counting };
  const best = counting[0].team;
  let points = 0;
  for (const c of counting) {
    if (c.team !== best) break;
    points++;
  }
  return { team: best, points, counting };
}

// Who holds shot rock right now, and by how much. For the HUD and the AI.
export function shotRock(stones) {
  const inPlay = stones.filter((s) => inHouse(s)).sort((a, b) => distToButton(a) - distToButton(b));
  if (inPlay.length === 0) return null;
  const best = inPlay[0];
  const oppBest = inPlay.find((s) => s.team !== best.team);
  return {
    team: best.team,
    stone: best,
    margin: oppBest ? distToButton(oppBest) - distToButton(best) : Infinity,
    counting: scoreEnd(stones).points,
  };
}
