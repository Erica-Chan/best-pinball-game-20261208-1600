// Lantern Bay Pinball — table size, physics constants, scoring values and tuning.
// Every number the game uses lives here so the table can be tuned in one place.
export const TABLE = {
  width: 620,
  height: 720,
  // Where the table sits on the 1280x720 canvas (side panels hold the HUD).
  offsetX: 330,
  offsetY: 0,
};

export const CANVAS = { width: 1280, height: 720 };

export const PHYSICS = {
  gravity: 1050,          // px / s^2, pulls the ball down the table
  ballRadius: 9,
  maxSpeed: 1500,
  wallRestitution: 0.38,  // bounce off rails and walls
  bumperKick: 640,        // speed a lantern bumper throws the ball away at
  bumperRestitution: 1.05,
  slingKick: 520,         // speed a slingshot kicks at
  flipperKick: 1150,      // extra speed a snapping flipper can add at its tip
  flipperRestAngle: 28,   // degrees below horizontal at rest
  flipperUpAngle: -32,    // degrees above horizontal when flipped
  flipperUpSpeed: 30,     // rad/s while snapping up
  flipperDownSpeed: 13,   // rad/s while falling back
  flipperLength: 74,
  flipperRadius: 12,
  plungerMinSpeed: 640,   // weakest launch
  plungerMaxSpeed: 1420,  // full-charge launch, reaches the top arc
  plungerChargeTime: 1.15, // seconds to reach full charge
  ballSaveSeconds: 5,     // drain inside this window after launch saves the ball
  tiltNudges: 3,          // nudges inside the tilt window trigger a tilt
  tiltWindowSeconds: 2.0,
  tiltDeadSeconds: 3.0,   // flippers dead this long after a tilt
  ballsPerGame: 3,
};

export const SCORE = {
  bumper: 100,
  slingshot: 50,
  target: 250,
  rollover: 150,
  ramp: 500,
  skillShot: 1000,
  jackpot: 5000,
  rampsForMultiball: 3,
  maxMultiplier: 5,
  word: 'LANTERN',
};

export const COLORS = {
  nightTop: '#0a1230',
  nightBottom: '#101d42',
  tableFace: '#16224e',
  tableFaceLight: '#1d2c60',
  wood: '#7a5230',
  woodDark: '#5a3a20',
  woodLight: '#9a6c40',
  rail: '#c8a06a',
  lanternRed: '#ff5a3c',
  lanternOrange: '#ffb03a',
  lanternGlow: '#ffcf7a',
  lighthouse: '#f4ead8',
  lighthouseRed: '#d84a3a',
  sea: '#1d4e6e',
  foam: '#9fd8e8',
  gold: '#ffd75e',
  text: '#f2ead8',
  textDim: '#9aa7c7',
  danger: '#ff4d4d',
};
