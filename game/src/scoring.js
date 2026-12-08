// Scoring, modes and rules for Lantern Bay Pinball.
// Points, the LANTERN word, the multiplier, ramp streaks and multiball, ball
// save, tilt and the high-score table. Everything here is pure state — the game
// loop calls these when events happen (bumper hit, target hit, drain...).
import { SCORE } from './config.js';

export function makeScoring() {
  return {
    score: 0,
    multiplier: 1,
    letters: new Array(SCORE.word.length).fill(false), // L A N T E R N
    bonus: 0, // rollover bonus banked for the end of the ball
    rampStreak: 0,
    multiball: false,
    jackpotLit: false,
    ballsLeft: 3,
    ballNumber: 1,
    bestCombo: 0,
    combo: 0,
    comboTimer: 0,
    tiltLevel: 0,
    tiltUntil: 0,
    ballSaveUntil: 0,
    skillLane: 0, // which rollover is the lit skill-shot lane this launch
    launchCount: 0,
    highScores: loadHighScores(),
  };
}

const DEFAULT_SCORES = [
  { name: 'HARBOUR', score: 45200 },
  { name: 'LIGHT', score: 31800 },
  { name: 'LANTERN', score: 21400 },
  { name: 'PIER', score: 12900 },
  { name: 'GULL', score: 6400 },
];

function loadHighScores() {
  try {
    const raw = window.localStorage.getItem('lantern-bay-scores');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 5);
    }
  } catch {
    // Storage unavailable (private mode, hosted sandbox) — in-memory only.
  }
  return DEFAULT_SCORES.map((s) => ({ ...s }));
}

export function saveHighScore(scoring, name) {
  scoring.highScores.push({ name: (name || 'YOU').toUpperCase().slice(0, 8), score: scoring.score });
  scoring.highScores.sort((a, b) => b.score - a.score);
  scoring.highScores = scoring.highScores.slice(0, 5);
  try {
    window.localStorage.setItem('lantern-bay-scores', JSON.stringify(scoring.highScores));
  } catch {
    // Ignore — the table still shows in memory.
  }
  return scoring.highScores.findIndex((s) => s.score === scoring.score) + 1;
}

// Add points, multiplied. Returns the points actually added.
export function addPoints(scoring, base, label) {
  const pts = base * scoring.multiplier;
  scoring.score += pts;
  scoring.combo += 1;
  scoring.comboTimer = 1.5;
  if (scoring.combo > scoring.bestCombo) scoring.bestCombo = scoring.combo;
  return { points: pts, label: label || `+${pts.toLocaleString('en-US')}` };
}

// Light the next unlit LANTERN letter. Completing the word raises the
// multiplier and lights the lighthouse ramp.
export function lightNextLetter(scoring) {
  const idx = scoring.letters.findIndex((lit) => !lit);
  if (idx === -1) return 'word-complete';
  scoring.letters[idx] = true;
  if (scoring.letters.every(Boolean)) {
    scoring.multiplier = Math.min(SCORE.maxMultiplier, scoring.multiplier + 1);
    return 'word-complete';
  }
  return 'letter';
}

// Reset the word and the multiplier for a fresh ball (multiplier keeps at 1x
// until the word is completed again; the ramp streak also resets).
export function resetBallModes(scoring) {
  scoring.letters = new Array(SCORE.word.length).fill(false);
  scoring.multiplier = 1;
  scoring.rampStreak = 0;
  scoring.combo = 0;
  scoring.comboTimer = 0;
}

// Called every frame: combo decays when the timer runs out.
export function tickScoring(scoring, dt) {
  if (scoring.comboTimer > 0) {
    scoring.comboTimer -= dt;
    if (scoring.comboTimer <= 0) scoring.combo = 0;
  }
}

// Bank the rollover bonus into the score at the end of a ball.
export function collectBonus(scoring) {
  const pts = scoring.bonus * scoring.multiplier;
  scoring.score += pts;
  scoring.bonus = 0;
  return pts;
}

// Is the ball-save window still open (now is seconds since the game started)?
export function ballSaveActive(scoring, now) {
  return now < scoring.ballSaveUntil;
}
