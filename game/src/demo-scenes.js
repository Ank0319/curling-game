// Seeded positions for screenshots and for trying the rink out: each scene
// is a real game state the renderer draws exactly as it draws live play,
// reached with ?shot=cover|aim|scoring|menu in the page address.

import { SHEET } from './config.js';
import { makeStone } from './physics.js';

function place(game, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.angle = angle;
  game.stones.push(s);
  return s;
}

function trailTo(stone, fromX, bend = 0.35) {
  stone.trail = [];
  for (let x = fromX; x <= stone.x; x += 0.28) {
    const t = (x - fromX) / Math.max(0.01, stone.x - fromX);
    stone.trail.push({ x, y: stone.y - bend * (1 - t) * (1 - t) + Math.sin(t * 9) * 0.02 });
  }
}

export function setupDemoScene(game, name) {
  game.stones = [];
  game.scores = [[1, 0], [0, 2], [2, 0], [0, 1]];
  game.totals = [3, 3];
  game.end = 5;
  game.endsTotal = 6;
  game.hammer = 1;
  game.names = ['Crimson', 'Gold'];
  game.modeLabel = 'You vs the Skip · Provincial';

  if (name === 'menu') {
    game.phase = 'menu';
    place(game, 0, SHEET.teeX - 0.25, 0.18, 0.5);
    place(game, 1, SHEET.teeX + 0.55, -0.4, 2.1);
    place(game, 0, SHEET.teeX - 2.6, 0.12, 1.2);
    place(game, 1, SHEET.teeX - 3.4, -0.85, 2.8);
    game.thrown = [2, 2];
    game.turnTeam = 0;
    game.callText = 'Draw to the button';
    game.message = 'Crimson sits shot rock behind a centre guard.';
    return;
  }

  if (name === 'aim') {
    game.phase = 'aim';
    place(game, 1, SHEET.teeX - 0.12, 0.1, 2.4);          // Gold shot rock
    place(game, 0, SHEET.teeX + 0.72, -0.55, 0.9);
    place(game, 1, SHEET.teeX + 0.35, 0.85, 1.7);
    place(game, 0, SHEET.teeX - 2.75, 0.05, 0.2);         // centre guard
    place(game, 1, SHEET.teeX - 3.6, -1.15, 2.9);         // corner guard
    place(game, 0, SHEET.teeX - 1.15, 1.25, 1.1);
    game.thrown = [3, 3];
    game.turnTeam = 0;
    game.aim = { x: SHEET.teeX - 0.05, y: -0.8 };
    game.spin = 1;
    game.power = 0.42;
    game.callText = 'Draw around the guard';
    game.message = 'In-turn, tee weight. The line bends late — sweep to hold it straight.';
    game.turnLabel = 'Crimson to throw · stone 4 of 8';
    return;
  }

  if (name === 'scoring') {
    game.phase = 'endScore';
    place(game, 0, SHEET.teeX - 0.08, 0.06, 0.7);
    place(game, 0, SHEET.teeX + 0.48, -0.42, 1.9);
    place(game, 0, SHEET.teeX - 0.85, 0.72, 2.6);
    place(game, 1, SHEET.teeX + 1.05, 0.55, 0.3);
    place(game, 1, SHEET.teeX - 1.35, -0.95, 1.4);
    place(game, 1, SHEET.teeX - 2.9, 0.3, 2.2);
    place(game, 0, SHEET.teeX - 3.8, -0.7, 1.0);
    game.thrown = [8, 8];
    game.turnTeam = 1;
    game.scores = [[1, 0], [0, 2], [2, 0], [0, 1], [3, 0]];
    game.totals = [6, 3];
    game.end = 5;
    game.callText = 'Three for Crimson';
    game.message = 'A steal of three. Gold takes the hammer into the last end.';
    game.banner = { title: 'CRIMSON +3', sub: 'End 5 · Crimson 6 — 3 Gold · hammer to Gold', since: -10, until: 1000000000 };
    return;
  }

  // Cover: mid-delivery, sweepers working a draw towards a busy house.
  game.phase = 'slide';
  place(game, 1, SHEET.teeX - 0.18, 0.14, 2.4);           // Gold shot rock
  place(game, 0, SHEET.teeX + 0.62, -0.5, 0.8);
  place(game, 1, SHEET.teeX + 0.3, 0.88, 1.6);
  place(game, 0, SHEET.teeX - 0.95, 1.05, 2.9);
  place(game, 0, SHEET.teeX - 2.7, 0.08, 0.25);           // centre guard
  place(game, 1, SHEET.teeX - 3.55, -1.2, 2.1);           // corner guard
  place(game, 1, SHEET.teeX - 4.6, 0.95, 1.2);
  const delivered = place(game, 0, SHEET.hogX + 2.35, -0.42, -0.7);
  delivered.vx = 3.1; delivered.vy = 0.12; delivered.spin = 1;
  trailTo(delivered, SHEET.hackX + 0.4, 0.5);
  game.deliveredId = delivered.id;
  game.sweep = 0.92;
  game.power = 0;
  game.thrown = [4, 3];
  game.turnTeam = 0;
  game.callText = 'Draw to the button';
  game.message = 'Sweep! Hold the line past the guard — tee weight, in-turn.';
  game.turnLabel = 'Crimson stone sliding · sweeping hard';
}
