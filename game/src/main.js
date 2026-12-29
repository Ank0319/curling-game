// Button & Broom: match flow, input and the frame loop. The physics,
// rules, AI and rendering live in their own files; this one referees.

import { SHEET, TEAMS, DIFFICULTIES, WEIGHT_CALLS, weightSpeed, STONES_PER_END } from './config.js';
import { makeStone, stepStones, simulateShot, anyMoving, cloneStones, stoneSpeed } from './physics.js';
import { removeOutOfPlay, freeGuardViolation, restoreSnapshot, scoreEnd, shotRock, inHouse, inFreeGuardZone, distToButton } from './rules.js';
import { chooseAiShot } from './ai.js';
import { paintRink, drawScene, screenToWorld, VIEW } from './render.js';
import { RinkAudio } from './audio.js';
import { setupDemoScene } from './demo-scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const rink = paintRink();
const audio = new RinkAudio();
const $ = (id) => document.getElementById(id);

const game = {
  phase: 'menu',
  stones: [],
  end: 1, endsTotal: 6, scores: [], totals: [0, 0],
  hammer: 0, turnTeam: 0, thrown: [0, 0],
  names: ['Crimson', 'Gold'],
  mode: 'ai', difficulty: 'provincial', modeLabel: 'You vs the Skip · Provincial',
  aim: { x: SHEET.teeX, y: -0.55 }, spin: 1, power: 0.52, shotType: 'draw',
  previewPath: null, showLine: true,
  deliveredId: -1, sweep: 0, aiSweeping: false,
  callText: 'Draw to the button',
  message: 'Eight stones a side. Closest to the button scores.',
  turnLabel: '', banner: null, speedFactor: 1,
};

let snapshotBefore = null;
let touchedStone = false;
let phaseTimer = 0;
let chargeStart = 0;
let holding = false;
let wiggle = 0;
let lastMouse = { x: 0, y: 0, t: 0 };
let aiShot = null;
const shotMode = new URLSearchParams(location.search).get('shot');

// ---- power and weight ------------------------------------------------------

const MIN_SPEED = 3.1, MAX_SPEED = 12.6;
const powerToSpeed = (p) => MIN_SPEED + Math.pow(p, 1.18) * (MAX_SPEED - MIN_SPEED);
const speedToPower = (v) => Math.pow((v - MIN_SPEED) / (MAX_SPEED - MIN_SPEED), 1 / 1.18);

function weightName(speed) {
  let best = WEIGHT_CALLS[0], bestDiff = Infinity;
  for (const wc of WEIGHT_CALLS.filter((w) => ['Guard', 'Tee', 'Takeout'].includes(w.name))) {
    const diff = Math.abs(weightSpeed(wc.stopX) - speed);
    if (diff < bestDiff) { bestDiff = diff; best = wc; }
  }
  return `${best.name} weight`;
}

function refreshPowerUi() {
  $('powerFill').style.width = `${Math.round(game.power * 100)}%`;
  $('powerName').textContent = game.phase === 'charge' || game.phase === 'aim'
    ? weightName(powerToSpeed(game.power)) : 'hold mouse to charge';
}

function buildPowerTicks() {
  const track = $('powerTrack');
  for (const wc of WEIGHT_CALLS.filter((w) => ['Guard', 'Tee', 'Takeout'].includes(w.name))) {
    const p = speedToPower(weightSpeed(wc.stopX));
    if (p < 0.02 || p > 0.99) continue;
    const tick = document.createElement('div');
    tick.className = 'tick';
    tick.style.left = `${p * 100}%`;
    tick.innerHTML = `<span>${wc.name}</span>`;
    track.appendChild(tick);
  }
}

// ---- match flow --------------------------------------------------------------

function isHumanTurn() {
  return game.mode === '2p' || game.turnTeam === 0;
}

function startMatch() {
  game.scores = [];
  game.totals = [0, 0];
  game.end = 1;
  game.hammer = Math.random() < 0.5 ? 0 : 1;
  game.modeLabel = game.mode === '2p'
    ? 'Two players, one rink'
    : `You vs the Skip · ${DIFFICULTIES[game.difficulty].label}`;
  $('overlay').classList.add('hidden');
  showBanner('END 1', `${TEAMS[game.hammer].name} holds the hammer — last stone`);
  startEnd();
}

function startEnd() {
  game.stones = [];
  game.thrown = [0, 0];
  game.turnTeam = game.hammer ^ 1; // hammer throws last, so the other side leads
  beginTurn();
}

function beginTurn() {
  game.deliveredId = -1;
  game.sweep = 0;
  game.aiSweeping = false;
  for (const s of game.stones) s.trail = [];
  const team = TEAMS[game.turnTeam];
  game.turnLabel = `${team.name} to throw · stone ${game.thrown[game.turnTeam] + 1} of ${STONES_PER_END}`
    + (game.hammer === game.turnTeam && game.thrown[game.turnTeam] === STONES_PER_END - 1 ? ' · HAMMER' : '');
  describePosition();
  if (isHumanTurn()) {
    game.phase = 'aim';
    suggestShot(game.shotType, false);
    updatePreview();
    $('hint').textContent = 'Aim with the mouse. Hold & release to deliver.';
  } else {
    game.phase = 'aiAim';
    phaseTimer = 1.25;
    const context = {
      stonesThrown: game.thrown[0] + game.thrown[1],
      stonesLeftMine: STONES_PER_END - game.thrown[game.turnTeam],
      stonesLeftOpp: STONES_PER_END - game.thrown[game.turnTeam ^ 1],
    };
    aiShot = chooseAiShot(game.stones, game.turnTeam, context, DIFFICULTIES[game.difficulty]);
    game.aim = { x: aiShot.aimX, y: aiShot.aimY };
    game.spin = aiShot.spin >= 0 ? 1 : -1;
    game.power = Math.max(0, Math.min(1, speedToPower(aiShot.speed)));
    game.callText = aiShot.name;
    game.message = `The Skip calls: ${aiShot.name.toLowerCase()}, ${weightName(aiShot.speed).toLowerCase()}.`;
    updatePreview();
    $('hint').textContent = 'The Skip is reading the ice…';
  }
  refreshPowerUi();
  $('status').textContent = game.turnLabel;
}

function describePosition() {
  const shot = shotRock(game.stones);
  const thrownTotal = game.thrown[0] + game.thrown[1];
  if (!shot) {
    game.message = thrownTotal < 5
      ? 'House is empty. Guards thrown now are protected by the five-rock rule.'
      : 'House is empty. First one in sets the terms.';
  } else {
    const counting = scoreEnd(game.stones);
    game.message = `${TEAMS[shot.team].name} counting ${counting.points}`
      + (shot.margin === Infinity ? ', nothing else in the house.'
        : `, shot rock by ${(shot.margin * 100).toFixed(0)} cm.`);
  }
}

function suggestShot(type, moveAim = true) {
  game.shotType = type;
  document.querySelectorAll('#shotGroup button').forEach((b) =>
    b.classList.toggle('on', b.dataset.shot === type));
  if (type === 'draw') {
    if (moveAim) game.aim = { x: SHEET.teeX, y: -game.spin * 0.55 };
    game.power = speedToPower(weightSpeed(SHEET.teeX));
    game.callText = 'Draw to the button';
  } else if (type === 'guard') {
    if (moveAim) game.aim = { x: SHEET.hogX + 2.3, y: -game.spin * 0.4 };
    game.power = speedToPower(weightSpeed(SHEET.hogX + 2.3));
    game.callText = 'Centre guard';
  } else {
    const target = game.stones
      .filter((s) => !s.removed && s.team !== game.turnTeam && inHouse(s))
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    if (target && moveAim) game.aim = { x: target.x, y: target.y - game.spin * 0.28 };
    game.power = speedToPower(weightSpeed(SHEET.backX + 6.5));
    game.callText = target ? 'Takeout' : 'Peel the guard';
  }
  updatePreview();
  refreshPowerUi();
}

function aimAngle() {
  return Math.atan2(game.aim.y, game.aim.x - SHEET.hackX);
}

function updatePreview() {
  if (!game.showLine || (game.phase !== 'aim' && game.phase !== 'charge' && game.phase !== 'aiAim')) {
    game.previewPath = null;
    return;
  }
  const shot = { team: game.turnTeam, angle: aimAngle(), speed: powerToSpeed(game.power), spin: game.spin };
  game.previewPath = simulateShot(game.stones, shot, { recordPath: true }).path;
}

function deliver(shot) {
  snapshotBefore = cloneStones(game.stones);
  touchedStone = false;
  const stone = makeStone(shot.team, SHEET.hackX, 0);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.delivered = true;
  stone.angle = shot.spin > 0 ? -0.6 : 0.6;
  game.stones.push(stone);
  game.deliveredId = stone.id;
  game.thrown[shot.team]++;
  game.phase = 'slide';
  game.sweep = 0;
  game.previewPath = null;
  game.turnLabel = `${TEAMS[shot.team].name} stone sliding`;
  $('hint').textContent = isHumanTurn() || game.mode === '2p'
    ? 'Hold mouse / Space to sweep — wiggle for more!' : 'Watch the line…';
  refreshPowerUi();
}

function settleShot() {
  const delivered = game.stones.find((s) => s.id === game.deliveredId);
  const thrownTotal = game.thrown[0] + game.thrown[1];
  if (delivered && freeGuardViolation(snapshotBefore, game.stones, delivered, thrownTotal)) {
    restoreSnapshot(game.stones, snapshotBefore);
    delivered.removed = true;
    showBanner('FREE GUARD ZONE', 'Protected guard removed — stone taken off, position restored');
    game.message = 'Five-rock rule: that guard could not be removed yet.';
  } else {
    const removed = delivered ? removeOutOfPlay(game.stones, delivered, touchedStone) : [];
    if (delivered && removed.includes(delivered)) {
      game.message = delivered.x + SHEET.stoneR <= SHEET.hogX && !touchedStone
        ? 'Hogged! Short of the hog line, stone comes off.'
        : 'Through the house and out the back.';
    } else {
      describePosition();
    }
  }
  game.sweep = 0;
  game.aiSweeping = false;
  audio.setLevels(0, 0);
  game.phase = 'settle';
  phaseTimer = 1.0;
}

function nextTurn() {
  if (game.thrown[0] >= STONES_PER_END && game.thrown[1] >= STONES_PER_END) {
    finishEnd();
    return;
  }
  game.turnTeam ^= 1;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  const row = [0, 0];
  if (result.team !== -1) {
    row[result.team] = result.points;
    game.totals[result.team] += result.points;
  }
  game.scores[game.end - 1] = row;
  const hammerTeam = game.hammer;
  if (result.team === -1) {
    showBanner('BLANK END', `No score — ${TEAMS[hammerTeam].name} keeps the hammer`);
    game.callText = 'Blank end';
  } else {
    const steal = result.team !== hammerTeam;
    showBanner(`${TEAMS[result.team].name.toUpperCase()} +${result.points}`,
      `End ${game.end} · Crimson ${game.totals[0]} — ${game.totals[1]} Gold${steal ? ' · a steal!' : ''}`);
    game.callText = `${result.points} for ${TEAMS[result.team].name}${steal ? ' — stolen' : ''}`;
    game.hammer = result.team ^ 1;
    if (result.points >= 3) audio.cheer(true);
  }
  describePosition();
  game.phase = 'endScore';
  phaseTimer = 3.4;
}

function afterEnd() {
  if (game.end >= game.endsTotal) {
    if (game.totals[0] === game.totals[1]) {
      game.endsTotal++;
      game.end++;
      showBanner('EXTRA END', 'Level scores — one more end decides it');
      startEnd();
      return;
    }
    game.phase = 'gameOver';
    const winner = game.totals[0] > game.totals[1] ? 0 : 1;
    $('overlayText').textContent =
      `${TEAMS[winner].name} takes it ${game.totals[winner]}–${game.totals[winner ^ 1]}. `
      + (game.mode === 'ai'
        ? (winner === 0 ? 'The Skip nods across the ice. Well played.' : 'The Skip keeps the trophy this time. Run it back?')
        : 'Shake hands at the hog line.');
    document.querySelector('#overlay h1').innerHTML =
      `${TEAMS[winner].name.toUpperCase()} <span class="amp">WINS</span>`;
    $('startBtn').textContent = 'Play again';
    $('overlay').classList.remove('hidden');
    audio.cheer(true);
    return;
  }
  game.end++;
  showBanner(`END ${game.end}`, `${TEAMS[game.hammer].name} holds the hammer`);
  startEnd();
}

let bannerClock = 0;
function showBanner(title, sub) {
  game.banner = { title, sub, since: bannerClock, until: bannerClock + 2.6 };
}

// ---- per-frame update --------------------------------------------------------

function update(dt) {
  bannerClock += dt;
  if (game.banner && bannerClock > game.banner.until) game.banner = null;

  if (game.phase === 'charge') {
    const held = (performance.now() - chargeStart) / 1500;
    game.power = Math.min(1, held);
    updatePreview();
    refreshPowerUi();
    return;
  }
  if (game.phase === 'aiAim' || game.phase === 'settle' || game.phase === 'endScore') {
    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      if (game.phase === 'aiAim') deliver(aiShot);
      else if (game.phase === 'settle') nextTurn();
      else afterEnd();
    }
    return;
  }
  if (game.phase !== 'slide') return;

  const delivered = game.stones.find((s) => s.id === game.deliveredId);
  // Sweeping: the player holds and wiggles; the AI sweeps its draws when
  // they look light, as well as its difficulty allows.
  let sweepTarget = 0;
  if (delivered && !delivered.removed) {
    if (isHumanTurn()) {
      sweepTarget = holding ? Math.min(1, 0.55 + wiggle) : 0;
    } else if (aiShot && /Draw|Guard|Freeze/.test(aiShot.name)) {
      const skill = DIFFICULTIES[game.difficulty].sweepSkill;
      const light = delivered.x > SHEET.hogX - 3 && stoneSpeed(delivered) < 2.4 && delivered.x < aiShot.aimX - 0.4;
      sweepTarget = light ? skill : 0;
    }
  }
  game.aiSweeping = !isHumanTurn() && sweepTarget > 0.05;
  game.sweep += (sweepTarget - game.sweep) * Math.min(1, dt * 7);
  wiggle *= Math.pow(0.02, dt);

  const steps = Math.max(1, Math.round(dt * game.speedFactor * 240));
  const subDt = (dt * game.speedFactor) / steps;
  for (let i = 0; i < steps; i++) {
    const events = stepStones(game.stones, subDt, game.sweep, game.deliveredId);
    for (const ev of events) {
      touchedStone = true;
      audio.clack(ev.impact);
      if (ev.impact > 3.4) showBanner('TAKEOUT!', 'Granite on granite — that one is gone');
    }
  }
  for (const s of game.stones) {
    if (s.removed || stoneSpeed(s) <= 0.05) continue;
    const last = s.trail[s.trail.length - 1];
    if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 0.14) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 220) s.trail.shift();
    }
  }
  if (delivered) audio.setLevels(stoneSpeed(delivered), game.sweep);
  if (!anyMoving(game.stones)) settleShot();
}

// ---- input -------------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  const now = performance.now();
  const moved = Math.hypot(p.x - lastMouse.x, p.y - lastMouse.y);
  if (now - lastMouse.t > 0) wiggle = Math.min(0.6, wiggle + moved / Math.max(8, now - lastMouse.t) * 0.55);
  lastMouse = { x: p.x, y: p.y, t: now };
  if (game.phase === 'aim' && isHumanTurn()) {
    const w = screenToWorld(p.x, p.y);
    game.aim = {
      x: Math.max(SHEET.hogX - 1, Math.min(SHEET.backX + 0.6, w.x)),
      y: Math.max(-2.65, Math.min(2.65, w.y)),
    };
    updatePreview();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  if (shotMode) return;
  holding = true;
  if (game.phase === 'aim' && isHumanTurn()) {
    game.phase = 'charge';
    chargeStart = performance.now();
    game.power = 0;
    $('hint').textContent = 'Release to deliver…';
  }
});

window.addEventListener('pointerup', () => {
  const wasHolding = holding;
  holding = false;
  if (shotMode || !wasHolding) return;
  if (game.phase === 'charge' && isHumanTurn()) {
    deliver({
      team: game.turnTeam,
      angle: aimAngle(),
      speed: powerToSpeed(Math.max(0.06, game.power)),
      spin: game.spin,
      name: game.callText,
    });
  }
});

function setSpin(spin) {
  game.spin = spin;
  $('curlIn').classList.toggle('on', spin > 0);
  $('curlOut').classList.toggle('on', spin < 0);
  if (game.phase === 'aim') { suggestShot(game.shotType, false); }
}

window.addEventListener('keydown', (event) => {
  audio.ensure();
  const key = event.key.toLowerCase();
  if (key === 'q') setSpin(1);
  else if (key === 'e') setSpin(-1);
  else if (key === '1') suggestShot('draw');
  else if (key === '2') suggestShot('guard');
  else if (key === '3') suggestShot('takeout');
  else if (key === 'p') toggleLine();
  else if (key === 'm') toggleSound();
  else if (key === 'f') toggleSpeed();
  else if (key === ' ') { holding = true; event.preventDefault(); }
  else if (key === 'enter' && game.phase === 'aim' && isHumanTurn()) {
    deliver({ team: game.turnTeam, angle: aimAngle(), speed: powerToSpeed(game.power), spin: game.spin, name: game.callText });
  } else if (key.startsWith('arrow') && game.phase === 'aim' && isHumanTurn()) {
    const step = event.shiftKey ? 0.02 : 0.09;
    if (key === 'arrowleft') game.aim.x -= step;
    if (key === 'arrowright') game.aim.x += step;
    if (key === 'arrowup') game.aim.y -= step;
    if (key === 'arrowdown') game.aim.y += step;
    game.aim.x = Math.max(SHEET.hogX - 1, Math.min(SHEET.backX + 0.6, game.aim.x));
    game.aim.y = Math.max(-2.65, Math.min(2.65, game.aim.y));
    updatePreview();
    event.preventDefault();
  } else if (key === '[' || key === ']') {
    game.power = Math.max(0, Math.min(1, game.power + (key === ']' ? 0.02 : -0.02)));
    updatePreview(); refreshPowerUi();
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') holding = false;
});

function toggleLine() {
  game.showLine = !game.showLine;
  $('previewBtn').classList.toggle('on', game.showLine);
  updatePreview();
}
function toggleSound() {
  audio.ensure();
  audio.muted = !audio.muted;
  $('soundBtn').classList.toggle('on', !audio.muted);
  if (audio.muted) audio.setLevels(0, 0);
}
function toggleSpeed() {
  game.speedFactor = game.speedFactor === 1 ? 2 : game.speedFactor === 2 ? 3.5 : 1;
  $('speedBtn').textContent = `${game.speedFactor}×`;
  $('speedBtn').classList.toggle('on', game.speedFactor !== 1);
}

// ---- menu wiring ---------------------------------------------------------------

function wireChoice(rowId, attr, apply) {
  document.querySelectorAll(`#${rowId} button`).forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll(`#${rowId} button`).forEach((x) => x.classList.toggle('on', x === b));
      apply(b.dataset[attr]);
      audio.ensure(); audio.tick();
    });
  });
}
wireChoice('modeRow', 'mode', (v) => { game.mode = v; });
wireChoice('diffRow', 'diff', (v) => { game.difficulty = v; });
wireChoice('endsRow', 'ends', (v) => { game.endsTotal = Number(v); });
document.querySelectorAll('#shotGroup button').forEach((b) =>
  b.addEventListener('click', () => { if (game.phase === 'aim') suggestShot(b.dataset.shot); }));
$('curlIn').addEventListener('click', () => setSpin(1));
$('curlOut').addEventListener('click', () => setSpin(-1));
$('previewBtn').addEventListener('click', toggleLine);
$('soundBtn').addEventListener('click', toggleSound);
$('speedBtn').addEventListener('click', toggleSpeed);
$('startBtn').addEventListener('click', () => { audio.ensure(); startMatch(); });

function fitStage() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();
buildPowerTicks();

// Screenshot scenes and a handle for automated play-testing.
if (shotMode) {
  setupDemoScene(game, shotMode);
  if (shotMode !== 'menu') $('overlay').classList.add('hidden');
  if (game.phase === 'aim') updatePreview();
  refreshPowerUi();
} else {
  setupDemoScene(game, 'menu');
}
window.__curling = { game, startMatch, deliver, suggestShot };

// ---- frame loop ------------------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotMode) update(dt);
  else bannerClock += dt;
  drawScene(ctx, rink, game, bannerClock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
