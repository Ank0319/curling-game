// Rendering: a televised rink seen from above. The full sheet runs
// left-to-right, a broadcast scoreboard sits top-left, and a magnified
// house inset top-right keeps the counting stones readable at a glance.

import { SHEET, TEAMS } from './config.js';
import { distToButton, shotRock } from './rules.js';

export const VIEW = {
  w: 1280, h: 720,
  sheetX: 54, sheetY: 392, // screen position of world (0, 0)
  scale: 47.6,             // pixels per metre
};

export function worldToScreen(x, y) {
  return { x: VIEW.sheetX + x * VIEW.scale, y: VIEW.sheetY + y * VIEW.scale };
}
export function screenToWorld(px, py) {
  return { x: (px - VIEW.sheetX) / VIEW.scale, y: (py - VIEW.sheetY) / VIEW.scale };
}

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function seededRand(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

// ---- static rink, painted once -------------------------------------------

export function paintRink() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const g = c.getContext('2d');

  // Arena darkness with a soft pool of light over the sheet.
  const bg = g.createRadialGradient(640, 380, 120, 640, 380, 900);
  bg.addColorStop(0, '#1b2a44');
  bg.addColorStop(0.55, '#101a2c');
  bg.addColorStop(1, '#070d18');
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW.w, VIEW.h);

  // Crowd banks top and bottom: rows of dim heads in team colours.
  const rand = seededRand(7);
  for (const [y0, rows] of [[566, 5], [0, 0]]) {
    for (let r = 0; r < rows; r++) {
      for (let x = 14; x < VIEW.w - 10; x += 17) {
        const jx = x + rand() * 7, jy = y0 + r * 15 + rand() * 5;
        const hue = [212, 350, 45, 200, 160][Math.floor(rand() * 5)];
        g.fillStyle = `hsla(${hue}, 30%, ${12 + rand() * 14}%, 0.85)`;
        g.beginPath(); g.arc(jx, jy, 5.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = `hsla(28, 34%, ${30 + rand() * 20}%, 0.9)`;
        g.beginPath(); g.arc(jx, jy - 2.4, 3.1, 0, Math.PI * 2); g.fill();
      }
    }
  }

  const tl = worldToScreen(0, -SHEET.width / 2);
  const br = worldToScreen(SHEET.length, SHEET.width / 2);
  const sheetW = br.x - tl.x, sheetH = br.y - tl.y;

  // Sponsor boards framing the sheet.
  const sponsors = ['NORTHPEAK ICE', 'BUTTON & BROOM', 'GRANITE CO.', 'PEBBLE & CO', 'THE HACK BAR', 'SWEEP STAKES'];
  for (const by of [tl.y - 30, br.y + 6]) {
    g.fillStyle = '#0d1626';
    g.fillRect(tl.x - 26, by, sheetW + 52, 24);
    g.strokeStyle = 'rgba(140,180,230,0.35)';
    g.strokeRect(tl.x - 26, by, sheetW + 52, 24);
    g.font = `700 13px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    sponsors.forEach((name, i) => {
      const x = tl.x + (i + 0.5) * (sheetW / sponsors.length);
      g.fillStyle = i % 2 ? '#e8b93c' : '#9fc6ee';
      g.fillText(name, x, by + 13);
    });
  }

  // Ice: pale blue-white with a lengthwise sheen and pebbled texture.
  const ice = g.createLinearGradient(tl.x, tl.y, tl.x, br.y);
  ice.addColorStop(0, '#dcecf7');
  ice.addColorStop(0.5, '#f2f8fd');
  ice.addColorStop(1, '#d4e6f4');
  g.fillStyle = ice;
  roundRect(g, tl.x - 18, tl.y - 4, sheetW + 36, sheetH + 8, 10);
  g.fill();
  const pebble = seededRand(42);
  for (let i = 0; i < 5200; i++) {
    const x = tl.x - 14 + pebble() * (sheetW + 28);
    const y = tl.y + pebble() * sheetH;
    g.fillStyle = pebble() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,185,215,0.35)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  // Faint skate scuffs and old brush lanes.
  g.strokeStyle = 'rgba(170,200,228,0.35)';
  for (let i = 0; i < 26; i++) {
    const y = tl.y + pebble() * sheetH;
    g.lineWidth = 1 + pebble() * 2;
    g.beginPath();
    g.moveTo(tl.x + pebble() * 300, y);
    g.bezierCurveTo(tl.x + 420, y + (pebble() - 0.5) * 36, tl.x + 780, y + (pebble() - 0.5) * 36, br.x - pebble() * 200, y);
    g.stroke();
  }

  const line = (x, colour, width = 2.5) => {
    const p = worldToScreen(x, 0);
    g.strokeStyle = colour; g.lineWidth = width;
    g.beginPath(); g.moveTo(p.x, tl.y); g.lineTo(p.x, br.y); g.stroke();
  };
  // Centre line and tee line.
  g.strokeStyle = 'rgba(90,130,175,0.55)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(tl.x, VIEW.sheetY); g.lineTo(br.x, VIEW.sheetY); g.stroke();
  line(SHEET.teeX, 'rgba(90,130,175,0.55)', 2);
  // Hog lines are the thick red ones; back line behind the house.
  line(SHEET.hogX, '#c62f3b', 7);
  line(4.4, '#c62f3b', 7);
  line(SHEET.backX, 'rgba(60,90,130,0.8)', 3);
  // Free-guard-zone tint between hog and tee.
  const fgz = worldToScreen(SHEET.hogX, -SHEET.width / 2);
  const fgz2 = worldToScreen(SHEET.teeX, SHEET.width / 2);
  g.fillStyle = 'rgba(242,183,5,0.07)';
  g.fillRect(fgz.x, fgz.y, fgz2.x - fgz.x, fgz2.y - fgz.y);
  g.fillStyle = 'rgba(120,90,10,0.75)';
  g.font = `700 11px ${FONT}`; g.textAlign = 'left';
  g.fillText('FREE GUARD ZONE', fgz.x + 8, tl.y + 15);

  // The house: blue twelve-foot, white eight, red four, white button.
  const tee = worldToScreen(SHEET.teeX, 0);
  const ring = (r, colour) => {
    g.fillStyle = colour;
    g.beginPath(); g.arc(tee.x, tee.y, r * VIEW.scale, 0, Math.PI * 2); g.fill();
  };
  ring(SHEET.houseR, '#1d5fa8');
  ring(SHEET.ring8R, '#f4f9fd');
  ring(SHEET.ring4R, '#c62f3b');
  ring(SHEET.buttonR, '#f4f9fd');
  g.strokeStyle = 'rgba(20,50,90,0.35)'; g.lineWidth = 1.5;
  for (const r of [SHEET.houseR, SHEET.ring8R, SHEET.ring4R]) {
    g.beginPath(); g.arc(tee.x, tee.y, r * VIEW.scale, 0, Math.PI * 2); g.stroke();
  }
  g.fillStyle = '#123a63';
  g.beginPath(); g.arc(tee.x, tee.y, 3, 0, Math.PI * 2); g.fill();

  // Painted centre-ice crest, under the pebble.
  g.save();
  g.translate(worldToScreen(9.4, 0).x, VIEW.sheetY);
  g.fillStyle = 'rgba(29,95,168,0.16)';
  g.beginPath(); g.arc(0, 0, 74, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(29,95,168,0.30)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 74, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(18,58,99,0.42)';
  g.font = `800 19px ${FONT}`; g.textAlign = 'center';
  g.fillText('BUTTON', 0, -8);
  g.fillText('& BROOM', 0, 16);
  g.font = `700 10px ${FONT}`;
  g.fillText('EST. 2026', 0, 36);
  g.restore();

  // Hacks at the delivery end.
  for (const dy of [-0.16, 0.16]) {
    const p = worldToScreen(SHEET.hackX - 0.32, dy);
    g.fillStyle = '#24344d';
    roundRect(g, p.x - 16, p.y - 5, 26, 10, 4); g.fill();
    g.fillStyle = '#42597c';
    roundRect(g, p.x - 16, p.y - 5, 7, 10, 3); g.fill();
  }
  g.fillStyle = 'rgba(70,105,145,0.9)';
  g.font = `700 11px ${FONT}`; g.textAlign = 'center';
  g.fillText('HACK', worldToScreen(SHEET.hackX - 0.32, 0).x, tl.y + 15);
  g.fillText('HOG LINE', worldToScreen(SHEET.hogX, 0).x, br.y - 12);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---- stones and people ----------------------------------------------------

export function drawStone(g, s, scale = VIEW.scale, cx = null, cy = null) {
  const p = cx === null ? worldToScreen(s.x, s.y) : { x: cx, y: cy };
  const r = SHEET.stoneR * scale;
  const team = TEAMS[s.team];
  // Contact shadow.
  g.fillStyle = 'rgba(25,50,85,0.30)';
  g.beginPath(); g.ellipse(p.x + r * 0.16, p.y + r * 0.34, r * 1.02, r * 0.82, 0, 0, Math.PI * 2); g.fill();
  // Granite body.
  const body = g.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  body.addColorStop(0, '#8d97a3');
  body.addColorStop(0.55, '#5d6773');
  body.addColorStop(1, '#39424d');
  g.fillStyle = body;
  g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
  // Speckle, fixed per stone so it rotates with the handle.
  const rand = seededRand(s.id * 131 + 17);
  g.save();
  g.beginPath(); g.arc(p.x, p.y, r * 0.97, 0, Math.PI * 2); g.clip();
  g.translate(p.x, p.y); g.rotate(s.angle);
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.92;
    g.fillStyle = rand() > 0.5 ? 'rgba(230,238,245,0.5)' : 'rgba(20,28,38,0.45)';
    g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.055, 0, Math.PI * 2); g.fill();
  }
  // Running band sheen.
  g.strokeStyle = 'rgba(240,248,255,0.5)'; g.lineWidth = r * 0.1;
  g.beginPath(); g.arc(0, 0, r * 0.9, -2.4, -1.2); g.stroke();
  g.restore();
  // Handle: coloured grip on two posts, turning with the stone.
  g.save();
  g.translate(p.x, p.y); g.rotate(s.angle);
  g.fillStyle = 'rgba(15,25,40,0.35)';
  roundRect(g, -r * 0.72, -r * 0.1 + r * 0.12, r * 1.44, r * 0.34, r * 0.17); g.fill();
  const grip = g.createLinearGradient(0, -r * 0.2, 0, r * 0.2);
  grip.addColorStop(0, team.handle);
  grip.addColorStop(1, team.handleDark);
  g.fillStyle = grip;
  roundRect(g, -r * 0.72, -r * 0.17, r * 1.44, r * 0.34, r * 0.17); g.fill();
  g.fillStyle = '#d7dee6';
  g.beginPath(); g.arc(0, 0, r * 0.17, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a6673';
  g.beginPath(); g.arc(0, 0, r * 0.08, 0, Math.PI * 2); g.fill();
  g.restore();
}

// A top-down curler: cap, shoulders, slider leg, and a broom.
function drawCurler(g, x, y, facing, team, pose = 'stand', sweepPhase = 0) {
  const p = worldToScreen(x, y);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(facing);
  g.fillStyle = 'rgba(25,50,85,0.28)';
  g.beginPath(); g.ellipse(3, 9, 17, 9, 0, 0, Math.PI * 2); g.fill();
  // Legs.
  g.strokeStyle = '#1c2739'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath();
  if (pose === 'slide') { g.moveTo(-4, 0); g.lineTo(-30, 3); g.moveTo(-4, 0); g.lineTo(-16, -12); }
  else { g.moveTo(-2, -3); g.lineTo(-11, -8); g.moveTo(-2, 3); g.lineTo(-11, 9); }
  g.stroke();
  // Torso in team colours with a white chest band.
  const torso = g.createLinearGradient(-12, 0, 12, 0);
  torso.addColorStop(0, TEAMS[team].handleDark);
  torso.addColorStop(1, TEAMS[team].handle);
  g.fillStyle = torso;
  g.beginPath(); g.ellipse(0, 0, 13, 9.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.ellipse(2, 0, 4.5, 8.6, 0, 0, Math.PI * 2); g.fill();
  // Head and cap.
  g.fillStyle = '#e8b98d';
  g.beginPath(); g.arc(9, 0, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = TEAMS[team].handleDark;
  g.beginPath(); g.arc(8, 0, 6, Math.PI * 0.55, Math.PI * 1.75); g.fill();
  g.fillRect(11, -5, 6, 3);
  // Broom, angled across the body; sweeping poses swing it side to side.
  const swing = pose === 'sweep' ? Math.sin(sweepPhase) * 0.55 : 0.25;
  g.save();
  g.rotate(swing);
  g.strokeStyle = '#7a5a34'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(6, 6); g.lineTo(30, 16); g.stroke();
  g.fillStyle = '#2e6da8';
  roundRect(g, 26, 12, 15, 8, 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i++) g.fillRect(28 + i * 3.4, 19, 1.6, 3);
  g.restore();
  g.restore();
}

// ---- dynamic scene ---------------------------------------------------------

export function drawScene(g, rink, game, time) {
  g.clearRect(0, 0, VIEW.w, VIEW.h);
  g.drawImage(rink, 0, 0);

  // Brush trails: the polished lane each moving stone leaves behind.
  for (const s of game.stones) {
    if (s.removed || !s.trail || s.trail.length < 2) continue;
    const swept = s.id === game.deliveredId && game.sweep > 0.05;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 1; i < s.trail.length; i++) {
      const a = worldToScreen(s.trail[i - 1].x, s.trail[i - 1].y);
      const b = worldToScreen(s.trail[i].x, s.trail[i].y);
      const fade = i / s.trail.length;
      g.strokeStyle = `rgba(255,255,255,${(swept ? 0.28 + fade * 0.5 : 0.08 + fade * 0.26).toFixed(3)})`;
      g.lineWidth = (swept ? 9 + fade * 8 : 6 + fade * 5);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  }

  // Aim line, predicted curl path and the skip's broom.
  if (game.phase === 'aim' || game.phase === 'charge') {
    const hack = worldToScreen(SHEET.hackX, 0);
    const broom = worldToScreen(game.aim.x, game.aim.y);
    g.strokeStyle = 'rgba(20,60,110,0.45)';
    g.lineWidth = 2; g.setLineDash([7, 7]);
    g.beginPath(); g.moveTo(hack.x, hack.y); g.lineTo(broom.x, broom.y); g.stroke();
    g.setLineDash([]);
    if (game.previewPath && game.previewPath.length > 1) {
      g.strokeStyle = TEAMS[game.turnTeam].glow;
      g.lineWidth = 3.5; g.lineCap = 'round';
      g.beginPath();
      game.previewPath.forEach((pt, i) => {
        const p = worldToScreen(pt.x, pt.y);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      });
      g.stroke();
      const end = game.previewPath[game.previewPath.length - 1];
      const ep = worldToScreen(end.x, end.y);
      g.strokeStyle = TEAMS[game.turnTeam].handle; g.lineWidth = 2.5;
      g.beginPath(); g.arc(ep.x, ep.y, SHEET.stoneR * VIEW.scale, 0, Math.PI * 2); g.stroke();
    }
    // Skip holding the broom on the ice at the aim point.
    drawCurler(g, game.aim.x + 0.55, game.aim.y + (game.aim.y > 0 ? 0.75 : -0.75),
      Math.atan2(game.aim.y - (game.aim.y + (game.aim.y > 0 ? 0.75 : -0.75)), -0.55), game.turnTeam, 'stand');
    g.strokeStyle = '#c62f3b'; g.lineWidth = 3;
    g.beginPath();
    g.moveTo(broom.x - 9, broom.y); g.lineTo(broom.x + 9, broom.y);
    g.moveTo(broom.x, broom.y - 9); g.lineTo(broom.x, broom.y + 9);
    g.stroke();
    // Stone waiting in the hack, handle set for the chosen turn.
    drawStone(g, { id: 999, team: game.turnTeam, x: SHEET.hackX, y: 0, angle: game.spin > 0 ? -0.6 : 0.6 });
  }

  // Stones, shot rock ringed.
  const shot = shotRock(game.stones);
  for (const s of game.stones) {
    if (s.removed) continue;
    if (shot && shot.stone.id === s.id && game.phase !== 'menu') {
      const p = worldToScreen(s.x, s.y);
      const pulse = 1 + Math.sin(time * 3.2) * 0.07;
      g.strokeStyle = 'rgba(255,215,64,0.95)'; g.lineWidth = 2.6;
      g.beginPath(); g.arc(p.x, p.y, SHEET.stoneR * VIEW.scale * 1.45 * pulse, 0, Math.PI * 2); g.stroke();
    }
    drawStone(g, s);
  }

  // People: deliverer sliding out, sweepers working the stone.
  const delivered = game.stones.find((s) => s.id === game.deliveredId && !s.removed);
  if (game.phase === 'slide' && delivered) {
    if (delivered.x < SHEET.hackX + 3.4) {
      drawCurler(g, delivered.x - 0.62, delivered.y + 0.12, 0, delivered.team, 'slide');
    }
    if (game.sweep > 0.04 || game.aiSweeping) {
      const ph = time * 13;
      drawCurler(g, delivered.x + 0.34, delivered.y - 0.74, 0.35, delivered.team, 'sweep', ph);
      drawCurler(g, delivered.x + 0.34, delivered.y + 0.74, -0.35, delivered.team, 'sweep', ph + Math.PI);
      // Ice spray off the brushes.
      const rand = seededRand(Math.floor(time * 24));
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 26; i++) {
        const px = delivered.x + 0.55 + rand() * 0.5;
        const py = delivered.y + (rand() - 0.5) * 1.15;
        const p = worldToScreen(px, py);
        g.fillRect(p.x, p.y, 2.2, 2.2);
      }
    }
  }

  drawScoreboard(g, game);
  drawHouseInset(g, game, time);
  drawCallPanel(g, game);
  if (game.banner) drawBanner(g, game.banner, time);
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(9,17,31,0.92)';
  roundRect(g, x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(140,180,230,0.4)'; g.lineWidth = 1.5;
  roundRect(g, x, y, w, h, 12); g.stroke();
}

function drawScoreboard(g, game) {
  const x = 24, y = 18, w = 618, h = 196;
  panel(g, x, y, w, h);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = '#f4f8fd';
  g.font = `800 25px ${FONT}`;
  g.fillText('BUTTON & BROOM', x + 20, y + 30);
  g.fillStyle = '#e8b93c';
  g.font = `700 13px ${FONT}`;
  g.fillText('CHAMPIONSHIP CURLING', x + 20, y + 55);
  g.textAlign = 'right';
  g.fillStyle = '#f4f8fd';
  g.font = `800 21px ${FONT}`;
  g.fillText(`END ${Math.min(game.end, game.endsTotal)} / ${game.endsTotal}`, x + w - 20, y + 30);
  g.fillStyle = '#9fc6ee';
  g.font = `600 12.5px ${FONT}`;
  g.fillText(game.modeLabel, x + w - 20, y + 55);

  // Ends table.
  const tableX = x + 20, tableY = y + 78;
  const colW = Math.min(38, (w - 190) / game.endsTotal);
  g.font = `700 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = '#7e97b5';
  for (let e = 1; e <= game.endsTotal; e++) {
    g.fillText(String(e), tableX + 118 + (e - 0.5) * colW, tableY);
  }
  g.fillText('TOT', tableX + 128 + game.endsTotal * colW, tableY);
  TEAMS.forEach((team, ti) => {
    const ry = tableY + 30 + ti * 36;
    // Team chip and name.
    g.fillStyle = team.handle;
    roundRect(g, tableX, ry - 11, 22, 22, 6); g.fill();
    g.fillStyle = '#f4f8fd';
    g.font = `800 16px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(game.names[ti], tableX + 30, ry);
    if (game.hammer === ti) {
      g.fillStyle = '#e8b93c';
      g.font = `800 10.5px ${FONT}`;
      g.fillText('HAMMER', tableX + 30, ry + 15);
      drawHammer(g, tableX + 86, ry + 14);
    }
    g.textAlign = 'center';
    g.font = `700 16px ${FONT}`;
    for (let e = 1; e <= game.endsTotal; e++) {
      const v = game.scores[e - 1]?.[ti];
      const isCurrent = e === game.end && game.phase !== 'gameOver';
      if (isCurrent) {
        g.fillStyle = 'rgba(232,185,60,0.18)';
        roundRect(g, tableX + 118 + (e - 1) * colW + 2, ry - 13, colW - 4, 26, 5); g.fill();
      }
      g.fillStyle = v === undefined ? '#43597a' : '#f4f8fd';
      g.fillText(v === undefined ? '·' : String(v), tableX + 118 + (e - 0.5) * colW, ry);
    }
    g.fillStyle = '#e8b93c';
    g.font = `800 20px ${FONT}`;
    g.fillText(String(game.totals[ti]), tableX + 128 + game.endsTotal * colW, ry);
    // Stones still to throw this end.
    const left = 8 - game.thrown[ti];
    for (let i = 0; i < 8; i++) {
      const px = x + w - 20 - (7 - i) * 17;
      g.beginPath(); g.arc(px, ry, 6.4, 0, Math.PI * 2);
      if (i < left) {
        g.fillStyle = team.handle; g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.4; g.stroke();
      } else {
        g.strokeStyle = 'rgba(126,151,181,0.5)'; g.lineWidth = 1.4; g.stroke();
      }
    }
  });
  // Whose stone it is.
  if (game.phase === 'aim' || game.phase === 'charge' || game.phase === 'slide') {
    const team = TEAMS[game.turnTeam];
    g.textAlign = 'left';
    g.fillStyle = team.handle;
    g.beginPath(); g.arc(x + 28, y + h - 18, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#dbe8f6';
    g.font = `600 13.5px ${FONT}`;
    g.fillText(game.turnLabel, x + 42, y + h - 18);
  }
}

function drawHammer(g, x, y) {
  g.save();
  g.translate(x, y); g.rotate(-0.6);
  g.fillStyle = '#c98d4b';
  g.fillRect(-1.6, -2, 3.2, 13);
  g.fillStyle = '#aeb9c6';
  roundRect(g, -7, -8, 14, 7, 2); g.fill();
  g.restore();
}

// Magnified house, broadcast style.
function drawHouseInset(g, game, time) {
  const cx = 1078, cy = 118, R = 82;
  const scale = R / (SHEET.houseR + 0.55);
  panel(g, cx - R - 14, 18, (R + 14) * 2, 196);
  g.save();
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  const ice = g.createRadialGradient(cx, cy, 10, cx, cy, R);
  ice.addColorStop(0, '#f2f8fd'); ice.addColorStop(1, '#cfE2f2');
  g.fillStyle = ice;
  g.fillRect(cx - R, cy - R, R * 2, R * 2);
  const ring = (r, colour) => {
    g.fillStyle = colour;
    g.beginPath(); g.arc(cx, cy, r * scale, 0, Math.PI * 2); g.fill();
  };
  ring(SHEET.houseR, '#1d5fa8');
  ring(SHEET.ring8R, '#f4f9fd');
  ring(SHEET.ring4R, '#c62f3b');
  ring(SHEET.buttonR, '#f4f9fd');
  g.strokeStyle = 'rgba(90,130,175,0.6)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
  const shot = shotRock(game.stones);
  for (const s of game.stones) {
    if (s.removed) continue;
    const px = cx + (s.x - SHEET.teeX) * scale;
    const py = cy + s.y * scale;
    if (Math.hypot(px - cx, py - cy) > R + 14) continue;
    if (shot && shot.stone.id === s.id) {
      g.strokeStyle = 'rgba(255,215,64,0.95)'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(px, py, SHEET.stoneR * scale * 1.4, 0, Math.PI * 2); g.stroke();
    }
    drawStone(g, s, scale, px, py);
  }
  g.restore();
  g.strokeStyle = 'rgba(140,180,230,0.5)'; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#9fc6ee';
  g.font = `700 11px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('HOUSE CAM', cx, 29);
  const counting = shotRock(game.stones);
  g.fillStyle = '#f4f8fd';
  g.font = `700 13px ${FONT}`;
  if (counting) {
    g.fillText(`${TEAMS[counting.team].name} counting ${counting.counting}`, cx, 204);
  } else {
    g.fillText('House is empty', cx, 204);
  }
}

// The skip's call and the state of the end.
function drawCallPanel(g, game) {
  const x = 662, y = 18, w = 282, h = 196;
  panel(g, x, y, w, h);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#7e97b5';
  g.font = `700 11.5px ${FONT}`;
  g.fillText('THE CALL', x + 18, y + 26);
  g.fillStyle = '#f4f8fd';
  g.font = `800 20px ${FONT}`;
  wrapText(g, game.callText || '—', x + 18, y + 56, w - 36, 25, 2);
  g.fillStyle = '#c9dcf0';
  g.font = `500 14px ${FONT}`;
  wrapText(g, game.message || '', x + 18, y + 112, w - 36, 20, 3);
  const thrownTotal = game.thrown[0] + game.thrown[1];
  g.fillStyle = '#7e97b5';
  g.font = `700 11px ${FONT}`;
  g.fillText('FREE GUARD ZONE', x + 18, y + h - 34);
  g.fillStyle = thrownTotal < 5 ? '#e8b93c' : '#c9dcf0';
  g.font = `700 13px ${FONT}`;
  g.fillText(thrownTotal < 5
    ? `Guards protected · stone ${thrownTotal + 1} of the end`
    : 'Open — guards can be peeled', x + 18, y + h - 15);
}

function wrapText(g, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(/\s+/);
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y + lines * lineH);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) g.fillText(line, x, y + lines * lineH);
}

function drawBanner(g, banner, time) {
  const age = time - banner.since;
  const alpha = age < 0.25 ? age / 0.25 : age > banner.until - 0.5 ? Math.max(0, (banner.until - age) / 0.5) : 1;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(7,13,24,0.82)';
  const w = 560, h = 104, x = (VIEW.w - w) / 2, y = 300;
  roundRect(g, x, y, w, h, 16); g.fill();
  g.strokeStyle = 'rgba(232,185,60,0.8)'; g.lineWidth = 2;
  roundRect(g, x, y, w, h, 16); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f8fd';
  g.font = `800 34px ${FONT}`;
  g.fillText(banner.title, VIEW.w / 2, y + 38);
  g.fillStyle = '#c9dcf0';
  g.font = `500 16px ${FONT}`;
  g.fillText(banner.sub || '', VIEW.w / 2, y + 72);
  g.restore();
}
