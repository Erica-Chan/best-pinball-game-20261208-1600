// Lantern Bay Pinball — game loop and state machine.
// States: title → plunger (charge and launch) → play → (drain) → plunger …
// → gameover after 3 balls. Physics runs on a fixed 1/120 s step so the same
// launch and inputs always give the same path. Shot mode (?shot=…) freezes the
// loop and stages a fixed scene for screenshots.
import { TABLE, PHYSICS, SCORE } from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeBall, stepBall, collideSegment, collideCircle } from './physics.js';
import {
  WALLS,
  BUMPERS,
  TARGETS,
  ROLLOVERS,
  RAMP,
  SLINGSHOTS,
  FLIPPERS,
  PLUNGER,
  DRAIN_Y,
  rampPointAt,
  rampLength,
} from './table.js';
import { makeFlipper, updateFlipper, collideFlipper } from './flippers.js';
import {
  makeScoring,
  addPoints,
  lightNextLetter,
  resetBallModes,
  tickScoring,
  collectBonus,
  ballSaveActive,
  saveHighScore,
} from './scoring.js';
import { drawGame } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const rng = makeRng(seedFromUrl());
const audio = createAudio();
const RAMP_LEN = rampLength();

const game = {
  state: 'title',
  paused: false,
  time: 0,
  balls: [makeBall(PLUNGER.x, PLUNGER.restY)],
  flippers: {
    left: makeFlipper(FLIPPERS.left),
    right: makeFlipper(FLIPPERS.right),
  },
  scoring: makeScoring(),
  particles: [],
  popups: [],
  banner: null,
  plungerCharge: 0,
  charging: false,
  mouseCharging: false,
  tiltLevel: 0,
  lastNudgeAt: -10,
  shakeT: 0,
  savedThisBall: false,
  skillPending: false,
  launchTime: 0,
  rng,
  shotMode: null,
  audioMuted: false,
  // Table geometry is shared module state; expose it so render can read flashes.
  bumpers: BUMPERS,
  targets: TARGETS,
  rollovers: ROLLOVERS,
  slingshots: SLINGSHOTS,
};

// ---- helpers ----

function showBanner(text, sub, seconds = 2.2) {
  game.banner = { text, sub: sub || '', until: game.time + seconds };
}

function spawnParticles(x, y, color, count, speed = 200) {
  for (let i = 0; i < count; i++) {
    const a = rng() * 6.283;
    const sp = speed * (0.4 + rng() * 0.8);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.5 + rng() * 0.5,
      maxLife: 1,
      color,
      size: 2 + rng() * 2.5,
    });
  }
  if (game.particles.length > 300) game.particles.splice(0, game.particles.length - 300);
}

function addPopup(x, y, text, color, big = false) {
  game.popups.push({ x, y, text, life: 0.9, maxLife: 0.9, color: color || '#ffd75e', big });
  if (game.popups.length > 12) game.popups.shift();
}

function scorePopup(base, x, y) {
  const res = addPoints(game.scoring, base);
  const label = game.scoring.combo >= 3 ? `${res.label}  x${game.scoring.combo}` : res.label;
  addPopup(x, y, label);
  return res.points;
}

function startGame() {
  game.scoring = makeScoring(); // reloads the saved high-score table too
  game.particles = [];
  game.popups = [];
  game.banner = null;
  game.tiltLevel = 0;
  game.savedThisBall = false;
  game.skillPending = false;
  game.plungerCharge = 0;
  game.charging = false;
  game.mouseCharging = false;
  game.paused = false;
  game.balls = [makeBall(PLUNGER.x, PLUNGER.restY)];
  RAMP.lit = false;
  for (const b of BUMPERS) b.flash = 0;
  for (const t of TARGETS) {
    t.flash = 0;
    t.lit = false;
  }
  for (const r of ROLLOVERS) {
    r.flash = 0;
    r.lit = false;
  }
  game.state = 'plunger';
}

function launchBall() {
  const ball = game.balls[0];
  if (!ball) return;
  const power = PHYSICS.plungerMinSpeed + game.plungerCharge * (PHYSICS.plungerMaxSpeed - PHYSICS.plungerMinSpeed);
  ball.vx = 0;
  ball.vy = -power;
  ball.x = PLUNGER.x;
  game.state = 'play';
  game.launchTime = game.time;
  game.scoring.ballSaveUntil = game.time + PHYSICS.ballSaveSeconds;
  game.scoring.skillLane = game.scoring.launchCount % ROLLOVERS.length;
  game.scoring.launchCount += 1;
  game.savedThisBall = false;
  game.skillPending = true;
  game.plungerCharge = 0;
  game.charging = false;
  game.mouseCharging = false;
  audio.launch();
}

function nextBallOrGameOver() {
  const s = game.scoring;
  const bonusPts = collectBonus(s);
  if (bonusPts > 0) addPopup(310, 600, `BONUS +${bonusPts.toLocaleString('en-US')}`, '#9fd8e8');
  s.ballsLeft -= 1;
  if (s.ballsLeft > 0) {
    s.ballNumber += 1;
    resetBallModes(s);
    RAMP.lit = false;
    game.tiltLevel = 0;
    game.balls = [makeBall(PLUNGER.x, PLUNGER.restY)];
    game.state = 'plunger';
    audio.drain();
  } else {
    saveHighScore(s, 'YOU');
    game.balls = [];
    game.state = 'gameover';
    audio.drain();
  }
}

function handleDrain(ball, force = false) {
  const idx = game.balls.indexOf(ball);
  if (idx !== -1) game.balls.splice(idx, 1);
  const s = game.scoring;
  // Ball save: first drain inside the window after launch returns the ball.
  if (!force && ballSaveActive(s, game.time) && !game.savedThisBall) {
    game.savedThisBall = true;
    game.balls = [makeBall(PLUNGER.x, PLUNGER.restY)];
    game.state = 'plunger';
    showBanner('BALL SAVED', 'the harbour gives it back');
    audio.ballSave();
    return;
  }
  if (s.multiball) {
    if (game.balls.length === 1) {
      // Last extra ball gone — multiball ends, back to one ball.
      s.multiball = false;
      s.jackpotLit = false;
      s.rampStreak = 0;
    }
    if (game.balls.length === 0) nextBallOrGameOver();
    return;
  }
  if (game.balls.length === 0) nextBallOrGameOver();
}

function startMultiball() {
  const s = game.scoring;
  s.multiball = true;
  s.jackpotLit = true;
  s.rampStreak = SCORE.rampsForMultiball;
  game.balls.push(makeBall(150, 120, 60, 120));
  game.balls.push(makeBall(210, 100, -50, 140));
  showBanner('MULTIBALL!', 'jackpot 5,000 on the lighthouse ramp');
  spawnParticles(310, 200, '#ffd75e', 30, 320);
  audio.multiball();
}

function triggerTilt() {
  game.scoring.tiltUntil = game.time + PHYSICS.tiltDeadSeconds;
  game.tiltLevel = 0;
  showBanner('TILT!', 'too much nudging — flippers dead');
  audio.tilt();
  // Tilt ends the ball: drain it with no ball save.
  if (game.balls.length > 0) handleDrain(game.balls[0], true);
}

function nudge() {
  if (game.state !== 'play' || game.paused) return;
  for (const ball of game.balls) {
    ball.vx += (rng() - 0.5) * 360;
    ball.vy -= 140;
  }
  game.shakeT = 0.3;
  if (game.time - game.lastNudgeAt < PHYSICS.tiltWindowSeconds) game.tiltLevel += 1;
  else game.tiltLevel = 1;
  game.lastNudgeAt = game.time;
  if (game.tiltLevel >= PHYSICS.tiltNudges) triggerTilt();
}

// ---- per-ball physics + contacts ----

function stepBallPhysics(ball, dt) {
  if (ball.onRamp) {
    // Riding the lighthouse rail: advance along the curve, slowing slightly.
    const speed = Math.max(280, Math.hypot(ball.vx, ball.vy) * (1 - 0.25 * dt));
    ball.rampT += (speed / RAMP_LEN) * dt;
    const p = rampPointAt(Math.min(1, ball.rampT));
    ball.x = p.x;
    ball.y = p.y;
    if (ball.rampT >= 1) {
      ball.onRamp = false;
      ball.x = RAMP.exit.x;
      ball.y = RAMP.exit.y;
      ball.vx = RAMP.exit.vx;
      ball.vy = RAMP.exit.vy;
      onRampExit(ball);
    }
    return;
  }

  stepBall(ball, dt);

  // Walls.
  for (const w of WALLS) collideSegment(ball, w);
  // Lantern bumpers.
  for (const b of BUMPERS) {
    if (collideCircle(ball, b.x, b.y, b.r, PHYSICS.bumperRestitution, PHYSICS.bumperKick)) {
      if (game.time - (b.lastHit || -10) > 0.15) {
        b.lastHit = game.time;
        b.flash = 1;
        game.skillPending = false;
        scorePopup(SCORE.bumper, b.x, b.y - 34);
        spawnParticles(b.x, b.y, '#ffb03a', 8);
        audio.bumper();
      }
    }
  }
  // Fishing-boat targets.
  for (const t of TARGETS) {
    if (collideCircle(ball, t.x, t.y, t.r, 0.6, 0)) {
      if (game.time - (t.lastHit || -10) > 0.3) {
        t.lastHit = game.time;
        t.flash = 1;
        game.skillPending = false;
        scorePopup(SCORE.target, t.x + 30, t.y);
        spawnParticles(t.x, t.y, '#ffd75e', 10);
        audio.target();
        const res = lightNextLetter(game.scoring);
        if (res === 'word-complete') {
          RAMP.lit = true;
          showBanner('LANTERN LIT!', `${game.scoring.multiplier}x multiplier — ramp glows`);
          spawnParticles(310, 200, '#ffd75e', 24, 300);
        }
      }
    }
  }
  // Slingshots.
  for (const s of SLINGSHOTS) {
    if (collideSegment(ball, s.face, 0.9)) {
      if (game.time - (s.lastHit || -10) > 0.2) {
        s.lastHit = game.time;
        s.flash = 1;
        game.skillPending = false;
        ball.vx += s.kx * PHYSICS.slingKick;
        ball.vy += s.ky * PHYSICS.slingKick;
        scorePopup(SCORE.slingshot, (s.face.x1 + s.face.x2) / 2, (s.face.y1 + s.face.y2) / 2 - 20);
        audio.sling();
      }
    }
  }
  // Flippers.
  collideFlipper(ball, game.flippers.left);
  collideFlipper(ball, game.flippers.right);

  // Rollover lanes (sensors).
  for (let i = 0; i < ROLLOVERS.length; i++) {
    const r = ROLLOVERS[i];
    const d = Math.hypot(ball.x - r.x, ball.y - r.y);
    if (d < r.r + ball.r && game.time - (r.lastHit || -10) > 0.6) {
      r.lastHit = game.time;
      r.flash = 1;
      r.lit = true;
      game.scoring.bonus += SCORE.rollover;
      if (game.skillPending && i === game.scoring.skillLane) {
        game.skillPending = false;
        addPoints(game.scoring, SCORE.skillShot);
        showBanner('SKILL SHOT!', '+1,000 — straight through the lit lane');
        spawnParticles(r.x, r.y, '#ffd75e', 20, 300);
        audio.skillShot();
      } else {
        scorePopup(SCORE.rollover, r.x, r.y + 30);
        audio.rollover();
      }
    }
  }
  // Lighthouse ramp entrance: only a fast ball climbing up the right side
  // catches the rail (a ball falling off the top arc moves left, not right).
  const re = RAMP.entrance;
  if (
    !ball.onRamp &&
    Math.hypot(ball.x - re.x, ball.y - re.y) < re.r &&
    ball.vy < -RAMP.minEntrySpeed &&
    ball.vx > 80
  ) {
    ball.onRamp = true;
    ball.rampT = 0;
    audio.ramp();
  }
  // Skill-shot window expires once the ball has been in play a while.
  if (game.skillPending && game.time - game.launchTime > 4) game.skillPending = false;
}

function onRampExit(ball) {
  const s = game.scoring;
  RAMP.flash = 1;
  if (s.multiball && s.jackpotLit) {
    addPoints(s, SCORE.jackpot);
    showBanner('JACKPOT!', '5,000 — the lighthouse pays out');
    spawnParticles(RAMP.exit.x, RAMP.exit.y, '#ffd75e', 30, 340);
    audio.jackpot();
  } else {
    scorePopup(SCORE.ramp, 310, 110);
    s.rampStreak += 1;
    spawnParticles(RAMP.exit.x, RAMP.exit.y, '#ffd75e', 14);
    if (s.rampStreak >= SCORE.rampsForMultiball) startMultiball();
  }
}

function step(dt) {
  game.time += dt;
  // Flash decay.
  const decay = dt * 2;
  for (const b of BUMPERS) b.flash = Math.max(0, b.flash - decay);
  for (const t of TARGETS) t.flash = Math.max(0, t.flash - decay);
  for (const r of ROLLOVERS) r.flash = Math.max(0, r.flash - decay);
  for (const s of SLINGSHOTS) s.flash = Math.max(0, s.flash - decay);
  RAMP.flash = Math.max(0, RAMP.flash - decay);
  if (game.shakeT > 0) game.shakeT -= dt;
  tickScoring(game.scoring, dt);

  // Particles and popups always animate (except while paused).
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const p of game.popups) p.life -= dt;
  game.popups = game.popups.filter((p) => p.life > 0);

  // Flipper input.
  const flippersOn = game.state === 'play' || game.state === 'plunger';
  const tiltDead = game.time < game.scoring.tiltUntil;
  game.flippers.left.pressed = flippersOn && input.leftFlipper;
  game.flippers.right.pressed = flippersOn && input.rightFlipper;
  updateFlipper(game.flippers.left, dt, !tiltDead);
  updateFlipper(game.flippers.right, dt, !tiltDead);
  // Flipper snap sound on the press edge.
  for (const key of ['left', 'right']) {
    const f = game.flippers[key];
    if (f.pressed && !f.wasPressed) audio.flip();
    f.wasPressed = f.pressed;
  }

  if (game.state === 'plunger') {
    const ball = game.balls[0];
    if (ball) {
      // Charge while Space (or the mouse, on the lane) is held; release
      // launches. Charging must stop the moment the hold ends, or the
      // release branch below would never run.
      if (input.plungerHeld || game.mouseCharging) {
        game.charging = true;
        game.plungerCharge = Math.min(1, game.plungerCharge + dt / PHYSICS.plungerChargeTime);
        ball.y = PLUNGER.restY + game.plungerCharge * (PLUNGER.minY - PLUNGER.restY);
        ball.x = PLUNGER.x;
      } else if (game.charging) {
        launchBall();
      }
    }
  } else if (game.state === 'play') {
    for (const ball of [...game.balls]) {
      stepBallPhysics(ball, dt);
      // A weak launch falls back into the lane and rests on the plunger.
      if (
        ball.y > 686 &&
        ball.y < 700 &&
        ball.x > 556 &&
        Math.abs(ball.vx) < 25 &&
        Math.abs(ball.vy) < 80 &&
        !ball.onRamp
      ) {
        ball.x = PLUNGER.x;
        ball.y = PLUNGER.restY;
        ball.vx = 0;
        ball.vy = 0;
        game.state = 'plunger';
        game.plungerCharge = 0;
        game.charging = false;
        continue;
      }
      if (ball.y > DRAIN_Y) handleDrain(ball);
    }
  }
}

// ---- input hooks ----

const input = createInput(canvas, {
  onNudge: () => nudge(),
  onPause: () => {
    if (game.state === 'play' || game.state === 'plunger') game.paused = !game.paused;
  },
  onRestart: () => {
    if (game.state !== 'title') startGame();
  },
  onMute: () => {
    game.audioMuted = audio.toggleMute();
  },
  onPointerDown: (p) => {
    audio.unlock();
    if (game.state === 'title') {
      startGame();
      return true;
    }
    if (game.state === 'gameover') {
      startGame();
      return true;
    }
    // Clicking the plunger lane charges the plunger.
    if (game.state === 'plunger' && p.x > TABLE.offsetX + 550 && p.y > 560) {
      game.charging = true;
      game.mouseCharging = true;
      return true;
    }
    return false;
  },
  onPointerUp: () => {
    if (game.mouseCharging && game.state === 'plunger') {
      game.mouseCharging = false;
      launchBall();
    }
  },
});

// Title-screen start via keyboard (Space / Enter / arrows all count).
function checkTitleStart() {
  if (game.state === 'title' && input.anyStart) {
    audio.unlock();
    input.consumePressed();
    startGame();
  } else if (game.state === 'gameover' && input.wasPressed('r')) {
    startGame();
  }
}

// ---- main loop ----

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.paused) {
    checkTitleStart();
    if (!game.shotMode) {
      // Fixed-step accumulator: 1/120 s per step.
      let acc = rawDt;
      let steps = 0;
      while (acc > 0 && steps < 8) {
        const dt = Math.min(acc, 1 / 120);
        step(dt);
        acc -= dt;
        steps += 1;
      }
    }
  }
  // Table shake on nudge.
  ctx.save();
  if (game.shakeT > 0) {
    const mag = 5 * (game.shakeT / 0.3);
    ctx.translate(Math.sin(game.time * 61) * mag, Math.cos(game.time * 53) * mag);
  }
  drawGame(ctx, game);
  ctx.restore();
}

// ---- boot ----

if (shotName) {
  setupShot(game, shotName, seedFromUrl());
} else {
  game.state = 'title';
}
requestAnimationFrame(frame);

// Test hooks for the local playtest (window-only, no network).
window.__pinball = {
  game,
  state: () => game.state,
  score: () => game.scoring.score,
  balls: () => game.balls.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) })),
  launch: (charge = 1) => {
    if (game.state === 'plunger') {
      game.plungerCharge = charge;
      game.charging = true;
      launchBall();
    }
  },
  placeBall: (x, y, vx = 0, vy = 0) => {
    if (game.state !== 'play') game.state = 'play';
    const ball = game.balls[0] || makeBall(x, y, vx, vy);
    ball.x = x;
    ball.y = y;
    ball.vx = vx;
    ball.vy = vy;
    ball.onRamp = false;
    if (!game.balls.includes(ball)) game.balls = [ball];
    return ball;
  },
  start: () => startGame(),
};
