// Deterministic screenshot scenes for Lantern Bay Pinball.
// Each ?shot= name stages a fixed, attractive scene with a seeded RNG and a
// frozen clock, so the screenshots are reproducible: title, mid-play, ramp ride,
// multiball jackpot, and game over. The game loop never steps physics in shot
// mode — every ball, particle and light sits exactly where it was placed.
import { makeBall } from './physics.js';
import { makeRng } from './random.js';
import { PLUNGER, RAMP, rampPointAt } from './table.js';
import { SCORE } from './config.js';

function baseGame(game) {
  game.state = 'play';
  game.paused = false;
  game.balls = [];
  game.particles = [];
  game.popups = [];
  game.banner = null;
  game.plungerCharge = 0;
  game.charging = false;
  game.scoring.score = 0;
  game.scoring.multiplier = 1;
  game.scoring.letters = new Array(SCORE.word.length).fill(false);
  game.scoring.bonus = 0;
  game.scoring.rampStreak = 0;
  game.scoring.multiball = false;
  game.scoring.jackpotLit = false;
  game.scoring.ballsLeft = 3;
  game.scoring.ballNumber = 1;
  game.scoring.bestCombo = 0;
  game.tiltLevel = 0;
  RAMP.lit = false;
  RAMP.flash = 0;
  for (const b of game.bumpers) b.flash = 0;
  for (const t of game.targets) {
    t.flash = 0;
    t.lit = false;
  }
  for (const r of game.rollovers) {
    r.flash = 0;
    r.lit = false;
  }
  for (const s of game.slingshots) s.flash = 0;
  game.flippers.left.pressed = false;
  game.flippers.right.pressed = false;
}

function sparkBurst(game, x, y, color, count, rng) {
  for (let i = 0; i < count; i++) {
    const a = rng() * 6.283;
    const sp = 40 + rng() * 160;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.4 + rng() * 0.5,
      maxLife: 0.9,
      color,
      size: 2 + rng() * 2.5,
    });
  }
}

export function setupShot(game, name, seed) {
  const rng = makeRng(seed);
  baseGame(game);
  game.shotMode = name;

  if (name === 'start') {
    game.state = 'title';
    game.time = 12.5;
    game.balls = [makeBall(PLUNGER.x, PLUNGER.restY)];
    game.scoring.letters = [true, true, false, false, false, false, false];
    game.rollovers[1].lit = true;
    return;
  }

  if (name === 'play') {
    game.time = 42.0;
    game.scoring.score = 12450;
    game.scoring.letters = [true, true, false, false, false, false, false];
    game.scoring.bonus = 450;
    game.scoring.ballNumber = 1;
    game.scoring.ballsLeft = 3;
    // Ball cradled on the raised left flipper, about to be shot.
    game.flippers.left.pressed = true;
    game.flippers.left.angle = game.flippers.left.upAngle;
    game.balls = [makeBall(282, 584, 180, -320)];
    game.bumpers[0].flash = 0.9;
    game.bumpers[1].flash = 0.5;
    game.rollovers[0].lit = true;
    game.targets[0].lit = true;
    game.targets[0].flash = 0.7;
    sparkBurst(game, 250, 175, '#ffb03a', 14, rng);
    sparkBurst(game, 118, 330, '#ffd75e', 8, rng);
    game.popups.push({ x: 250, y: 140, text: '+100', life: 0.7, maxLife: 0.9, color: '#ffd75e', big: false });
    return;
  }

  if (name === 'ramp') {
    game.time = 58.3;
    game.scoring.score = 28300;
    game.scoring.multiplier = 2;
    game.scoring.letters = [true, true, true, true, false, false, false];
    game.scoring.rampStreak = 2;
    game.scoring.bonus = 900;
    game.scoring.ballNumber = 2;
    game.scoring.ballsLeft = 2;
    RAMP.lit = true;
    RAMP.flash = 0.9;
    const p = rampPointAt(0.55);
    const ball = makeBall(p.x, p.y, 0, 0);
    ball.onRamp = true;
    ball.rampT = 0.55;
    game.balls = [ball];
    game.rollovers[1].lit = true;
    game.rollovers[2].lit = true;
    sparkBurst(game, p.x, p.y, '#ffd75e', 18, rng);
    game.popups.push({ x: 310, y: 120, text: 'RAMP +500', life: 0.8, maxLife: 1, color: '#ffd75e', big: true });
    return;
  }

  if (name === 'multiball') {
    game.time = 71.7;
    game.scoring.score = 61200;
    game.scoring.multiplier = 3;
    game.scoring.letters = [true, true, true, true, true, true, true];
    game.scoring.rampStreak = 3;
    game.scoring.multiball = true;
    game.scoring.jackpotLit = true;
    game.scoring.ballNumber = 3;
    game.scoring.ballsLeft = 1;
    game.scoring.bestCombo = 9;
    RAMP.lit = true;
    RAMP.flash = 1;
    game.flippers.left.pressed = true;
    game.flippers.left.angle = game.flippers.left.upAngle;
    game.balls = [
      makeBall(282, 584, 150, -300),
      makeBall(420, 300, -120, 260),
      makeBall(350, 205, 90, -180),
    ];
    game.bumpers[0].flash = 1;
    game.bumpers[1].flash = 0.8;
    game.bumpers[2].flash = 0.9;
    sparkBurst(game, 310, 200, '#ffb03a', 22, rng);
    sparkBurst(game, 420, 300, '#ffd75e', 14, rng);
    sparkBurst(game, 250, 500, '#9fd8e8', 12, rng);
    game.banner = { text: 'JACKPOT!', sub: '5,000 on the lighthouse ramp', until: game.time + 100 };
    game.popups.push({ x: 460, y: 420, text: '+5,000', life: 0.8, maxLife: 1, color: '#ffd75e', big: true });
    return;
  }

  if (name === 'end') {
    game.time = 95.2;
    game.state = 'gameover';
    game.scoring.score = 87400;
    game.scoring.bestCombo = 14;
    game.scoring.ballNumber = 3;
    game.scoring.ballsLeft = 0;
    game.scoring.highScores = [
      { name: 'YOU', score: 87400 },
      { name: 'HARBOUR', score: 45200 },
      { name: 'LIGHT', score: 31800 },
      { name: 'LANTERN', score: 21400 },
      { name: 'PIER', score: 12900 },
    ];
    game.balls = [];
    return;
  }

  // Unknown shot name: fall back to the title scene.
  game.shotMode = 'start';
  game.state = 'title';
  game.time = 12.5;
  game.balls = [makeBall(PLUNGER.x, PLUNGER.restY)];
}
