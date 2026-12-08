// Ball movement and collision for Lantern Bay Pinball.
// The ball is a circle with position, velocity and a little spin (spin is visual
// flavour plus a small Magnus nudge so the ball never feels dead). Walls are line
// segments, bumpers are circles, flippers are rotating segments — every contact is
// resolved by pushing the ball out along the contact normal and reflecting the
// velocity component along that normal, so the same launch and inputs always give
// the same path (deterministic physics, no Math.random anywhere here).
import { PHYSICS } from './config.js';

export function makeBall(x, y, vx = 0, vy = 0) {
  return { x, y, vx, vy, r: PHYSICS.ballRadius, spin: 0, onRamp: false, rampT: 0 };
}

// Closest point on segment (ax,ay)-(bx,by) to point (px,py).
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

// Bounce the ball off a static segment. Returns true when a contact happened.
export function collideSegment(ball, seg, restitution = PHYSICS.wallRestitution) {
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const dist2 = dx * dx + dy * dy;
  if (dist2 >= ball.r * ball.r || dist2 === 0) return false;
  const dist = Math.sqrt(dist2);
  const nx = dx / dist;
  const ny = dy / dist;
  // Push the ball out of the wall.
  ball.x = c.x + nx * ball.r;
  ball.y = c.y + ny * ball.r;
  // Reflect the velocity component along the normal when moving into the wall.
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    ball.spin = (ball.vx * ny - ball.vy * nx) * 0.02;
  }
  return true;
}

// Bounce the ball off a circular bumper. Returns true on contact.
// `kick` is the speed the bumper throws the ball away at (0 = plain bounce).
export function collideCircle(ball, cx, cy, radius, restitution, kick = 0) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minDist = ball.r + radius;
  const dist2 = dx * dx + dy * dy;
  if (dist2 >= minDist * minDist || dist2 === 0) return false;
  const dist = Math.sqrt(dist2);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  if (kick > 0) {
    // Add the bumper's own throw along the normal, on top of the bounce.
    ball.vx += nx * kick * 0.55;
    ball.vy += ny * kick * 0.55;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > PHYSICS.maxSpeed) {
      ball.vx = (ball.vx / speed) * PHYSICS.maxSpeed;
      ball.vy = (ball.vy / speed) * PHYSICS.maxSpeed;
    }
  }
  return true;
}

// Advance one ball one fixed step: gravity, spin drag, speed clamp, integrate.
export function stepBall(ball, dt) {
  ball.vy += PHYSICS.gravity * dt;
  // Spin drags the ball sideways a touch, like english on a real table.
  ball.vx += ball.spin * 30 * dt;
  ball.spin *= 1 - 2.2 * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.maxSpeed) {
    ball.vx = (ball.vx / speed) * PHYSICS.maxSpeed;
    ball.vy = (ball.vy / speed) * PHYSICS.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

// Distance from a point to a segment — used for sensor (rollover/ramp) checks.
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const c = closestOnSegment(px, py, ax, ay, bx, by);
  return Math.hypot(px - c.x, py - c.y);
}
