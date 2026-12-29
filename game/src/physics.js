// Stone physics: sliding friction, curl from the turn put on the stone,
// sweeping that cuts both drag and curl, and elastic stone-on-stone hits.
// Pure functions over plain stone objects so the AI can clone a position
// and simulate candidate shots with exactly the physics the player sees.

import { SHEET, PHYSICS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team, x, y,
    vx: 0, vy: 0,
    spin: 0,          // -1..1, sign is the turn direction, size the handle
    angle: Math.random() * Math.PI * 2, // handle orientation, for drawing
    moving: false,
    removed: false,
    delivered: false,
    trail: [],        // recent positions, drawn as the brush sheen
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && stoneSpeed(s) > PHYSICS.stopSpeed);
}

// Advance every stone by dt seconds. `sweep` is 0..1 for the delivered
// stone only (the one the sweepers are working on); it lowers that stone's
// friction and straightens its curl, which is the whole point of sweeping.
// Returns a list of collision events {a, b, impact} for sound and sparks.
export function stepStones(stones, dt, sweep = 0, deliveredId = -1) {
  const events = [];
  const live = stones.filter((s) => !s.removed);

  for (const s of live) {
    const speed = stoneSpeed(s);
    if (speed <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    s.moving = true;
    const ux = s.vx / speed, uy = s.vy / speed;
    const swept = s.id === deliveredId ? sweep : 0;
    const drag = PHYSICS.friction + (PHYSICS.sweptFriction - PHYSICS.friction) * swept;
    // Curl grows as the stone slows: the turn bites late, which is why a
    // draw hooks in the last few metres. Sweeping mostly kills the hook.
    const curlScale = PHYSICS.curl * (1 - (1 - PHYSICS.sweptCurl) * swept);
    const curlAccel = s.spin * curlScale * Math.min(2.6, 3.4 / Math.max(speed, 0.55));
    // Lateral direction: perpendicular to travel. Positive spin curls the
    // stone to its left as it slides (an in-turn for a right-hander).
    const px = -uy, py = ux;
    let nvx = s.vx + (px * curlAccel - ux * drag) * dt;
    let nvy = s.vy + (py * curlAccel - uy * drag) * dt;
    // Friction alone must never reverse the stone.
    if (nvx * ux + nvy * uy < 0 && Math.abs(curlAccel) < drag) { nvx = 0; nvy = 0; }
    s.vx = nvx; s.vy = nvy;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.9;
    // The turn bleeds off slowly; a struck stone keeps some of it.
    s.spin *= Math.pow(0.94, dt);
  }

  // Stone-on-stone: equal masses, exchange the velocity component along
  // the line of centres, scaled by restitution. Positional separation
  // first so stones never overlap or jitter inside each other.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const minDist = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (minDist - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + PHYSICS.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit spins the struck stone and checks the shooter's turn.
      const tangent = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx;
      b.spin += Math.max(-1, Math.min(1, tangent * PHYSICS.spinTransfer));
      a.spin *= 0.55;
      events.push({ a, b, impact: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
  return events;
}

// Simulate one delivered stone to rest on a cloned position. The AI and
// the aim-preview both use this, so what they predict is what happens
// (sweeping aside). Returns the final stones and the delivered path.
export function simulateShot(stones, shot, { recordPath = false, sweepPlan = null } = {}) {
  const sim = cloneStones(stones.filter((s) => !s.removed));
  const stone = makeStone(shot.team, SHEET.hackX, 0);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.delivered = true;
  sim.push(stone);
  const path = recordPath ? [{ x: stone.x, y: stone.y }] : null;
  const dt = 1 / 120;
  let t = 0;
  while (anyMoving(sim) && t < 30) {
    const sweep = sweepPlan ? sweepPlan(stone, t) : 0;
    stepStones(sim, dt, sweep, stone.id);
    t += dt;
    if (path && (path.length === 0 || Math.hypot(stone.x - path[path.length - 1].x, stone.y - path[path.length - 1].y) > 0.22)) {
      path.push({ x: stone.x, y: stone.y });
    }
    if (stone.x > SHEET.length + 1.5 || Math.abs(stone.y) > SHEET.width / 2 + 1.5) break;
  }
  return { stones: sim, delivered: stone, path, time: t };
}
