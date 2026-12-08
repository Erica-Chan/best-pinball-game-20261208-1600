// Table geometry for Lantern Bay Pinball — every wall, bumper, target, lane and
// the lighthouse ramp, in table coordinates (620 x 720, origin top-left).
// The playfield is a harbour bay at night: lantern bumpers up top, fishing-boat
// standup targets on a pier post at the left, rollover lanes under the top arc,
// slingshots above the flippers, and the plunger lane down the right side.
import { TABLE } from './config.js';

// ---- Walls (line segments the ball bounces off) ----
function seg(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 };
}

export const WALLS = [
  // Top arc, left to right.
  seg(10, 150, 28, 72),
  seg(28, 72, 88, 26),
  seg(88, 26, 200, 8),
  seg(200, 8, 420, 8),
  seg(420, 8, 532, 26),
  seg(532, 26, 582, 72),
  seg(582, 72, 610, 150),
  // Right wall runs straight down to the lane floor so a launch up the
  // plunger lane never meets a slant.
  seg(610, 150, 610, 700),
  // Left wall and lower slant down to the left flipper guide.
  seg(10, 150, 10, 600),
  seg(10, 600, 60, 658),
  // Plunger lane divider — runs down to meet the right inlane guide so no
  // ball can slip under its tip and strand itself on the lane floor.
  seg(556, 140, 556, 683),
  // Plunger lane floor (the ball rests here before launch).
  seg(556, 700, 610, 700),
  // Inlane guides: slanted rails that feed the ball onto the flippers.
  seg(60, 658, 225, 635),
  seg(610, 700, 395, 635),
  // Pier post the fishing-boat targets sit on.
  seg(100, 300, 100, 490),
  // Left slingshot triangle (face, bottom, back).
  seg(165, 548, 222, 612),
  seg(222, 612, 165, 612),
  seg(165, 612, 165, 548),
  // Right slingshot triangle (face, bottom, back).
  seg(455, 548, 398, 612),
  seg(398, 612, 455, 612),
  seg(455, 612, 455, 548),
];

// Slingshot faces (the segments that kick) with their kick directions.
export const SLINGSHOTS = [
  {
    id: 'left',
    face: WALLS[16],
    // Kick down-right, onto the left flipper.
    kx: 0.91,
    ky: 0.41,
    flash: 0,
  },
  {
    id: 'right',
    face: WALLS[19],
    // Kick down-left, onto the right flipper.
    kx: -0.91,
    ky: 0.41,
    flash: 0,
  },
];

// ---- Lantern bumpers (circles that throw the ball) ----
export const BUMPERS = [
  { id: 'lantern-a', x: 250, y: 175, r: 27, flash: 0 },
  { id: 'lantern-b', x: 370, y: 175, r: 27, flash: 0 },
  { id: 'lantern-c', x: 310, y: 255, r: 27, flash: 0 },
];

// ---- Fishing-boat standup targets (circles on the pier post) ----
export const TARGETS = [
  { id: 'boat-1', x: 118, y: 330, r: 13, lit: false, flash: 0 },
  { id: 'boat-2', x: 118, y: 395, r: 13, lit: false, flash: 0 },
  { id: 'boat-3', x: 118, y: 460, r: 13, lit: false, flash: 0 },
];

// ---- Rollover lanes under the top arc (sensors, not walls) ----
export const ROLLOVERS = [
  { id: 'lane-left', x: 200, y: 62, r: 16, lit: false, flash: 0 },
  { id: 'lane-mid', x: 310, y: 58, r: 16, lit: false, flash: 0 },
  { id: 'lane-right', x: 420, y: 62, r: 16, lit: false, flash: 0 },
];

// ---- The lighthouse ramp ----
// A ball flying up fast through the entrance ring is captured onto the rail:
// it rides the waypoints over the top of the table and drops out at the left.
export const RAMP = {
  entrance: { x: 520, y: 135, r: 32 },
  minEntrySpeed: 250, // ball must be moving up this fast to catch the ramp
  path: [
    { x: 520, y: 135 },
    { x: 505, y: 78 },
    { x: 450, y: 38 },
    { x: 350, y: 24 },
    { x: 250, y: 28 },
    { x: 165, y: 55 },
    { x: 118, y: 110 },
    { x: 112, y: 165 },
  ],
  exit: { x: 112, y: 170, vx: 50, vy: 260 },
  lit: false,
  flash: 0,
};

// ---- Flippers ----
export const FLIPPERS = {
  left: { pivotX: 225, pivotY: 635, side: -1 },
  right: { pivotX: 395, pivotY: 635, side: 1 },
};

// ---- Plunger lane ----
export const PLUNGER = {
  x: 583,
  restY: 691, // ball centre when resting on the lane floor
  minY: 696, // ball centre at full charge (spring fully compressed)
  floorY: 700,
};

// The drain line: a ball whose centre passes this y is lost.
export const DRAIN_Y = TABLE.height - 8;

// Point on the ramp rail at parameter t (0..1) — smooth Catmull-Rom through
// the waypoints so the ride looks curved, not cornered.
export function rampPointAt(t) {
  const pts = RAMP.path;
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(0.999999, t)) * n;
  const i = Math.floor(f);
  const u = f - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[Math.min(n, i + 1)];
  const p3 = pts[Math.min(n, i + 2)];
  const u2 = u * u;
  const u3 = u2 * u;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * u +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * u +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
  };
}

// Approximate the ramp rail's total length, for pacing the ride.
export function rampLength() {
  let len = 0;
  let prev = rampPointAt(0);
  for (let i = 1; i <= 60; i++) {
    const p = rampPointAt(i / 60);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}
