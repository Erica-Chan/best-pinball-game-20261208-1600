// Flipper physics for Lantern Bay Pinball.
// A flipper is a capsule pivoted at one end. At rest it hangs below horizontal;
// when its button is held it snaps up fast, and the ball touching it gets a kick
// from the flipper's angular velocity at the contact point — that is what makes a
// flipper feel like it throws the ball instead of just blocking it.
import { PHYSICS } from './config.js';
import { closestOnSegment } from './physics.js';

const REST = (PHYSICS.flipperRestAngle * Math.PI) / 180;
const UP = (PHYSICS.flipperUpAngle * Math.PI) / 180;

export function makeFlipper(def) {
  // side -1 = left flipper (pivot on the left, tip points right),
  // side +1 = right flipper (pivot on the right, tip points left).
  const rest = def.side === -1 ? REST : Math.PI - REST;
  const up = def.side === -1 ? UP : Math.PI - UP;
  return {
    pivotX: def.pivotX,
    pivotY: def.pivotY,
    side: def.side,
    angle: rest,
    restAngle: rest,
    upAngle: up,
    angularVel: 0,
    pressed: false,
    wasPressed: false,
  };
}

// Tip of the flipper capsule, for drawing and collision.
export function flipperTip(f) {
  return {
    x: f.pivotX + Math.cos(f.angle) * PHYSICS.flipperLength,
    y: f.pivotY + Math.sin(f.angle) * PHYSICS.flipperLength,
  };
}

export function updateFlipper(f, dt, enabled) {
  const wantUp = f.pressed && enabled;
  const target = wantUp ? f.upAngle : f.restAngle;
  // Snap up fast, fall back slower — the asymmetry is what makes it feel snappy.
  const speed = wantUp ? PHYSICS.flipperUpSpeed : PHYSICS.flipperDownSpeed;
  const diff = target - f.angle;
  const step = speed * dt;
  if (Math.abs(diff) <= step) {
    f.angularVel = diff / dt;
    f.angle = target;
  } else {
    f.angularVel = Math.sign(diff) * speed;
    f.angle += Math.sign(diff) * step;
  }
}

// Collide a ball with the flipper capsule. Returns true on contact.
// The contact point's surface velocity (from the flipper's rotation) is added
// to the ball, so a snapping flipper launches the ball up the table.
export function collideFlipper(ball, f) {
  const tip = flipperTip(f);
  const c = closestOnSegment(ball.x, ball.y, f.pivotX, f.pivotY, tip.x, tip.y);
  const rr = ball.r + PHYSICS.flipperRadius;
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const dist2 = dx * dx + dy * dy;
  if (dist2 >= rr * rr || dist2 === 0) return false;
  const dist = Math.sqrt(dist2);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = c.x + nx * rr;
  ball.y = c.y + ny * rr;
  // Surface velocity at the contact point from rotation: v = omega x r.
  const rx = c.x - f.pivotX;
  const ry = c.y - f.pivotY;
  const svx = -f.angularVel * ry;
  const svy = f.angularVel * rx;
  const relVx = ball.vx - svx;
  const relVy = ball.vy - svy;
  const vn = relVx * nx + relVy * ny;
  if (vn < 0) {
    const rest = 0.25;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  // A snapping flipper adds a kick along its surface motion, strongest at
  // the tip and only while it is actually swinging up.
  if (f.angularVel !== 0) {
    const reach = Math.hypot(rx, ry) / PHYSICS.flipperLength;
    const kick = Math.abs(f.angularVel) * PHYSICS.flipperLength * reach * 0.55;
    const speed = Math.hypot(svx, svy);
    if (speed > 1 && kick > 0) {
      ball.vx += (svx / speed) * kick;
      ball.vy += (svy / speed) * kick;
      const total = Math.hypot(ball.vx, ball.vy);
      if (total > PHYSICS.maxSpeed) {
        ball.vx = (ball.vx / total) * PHYSICS.maxSpeed;
        ball.vy = (ball.vy / total) * PHYSICS.maxSpeed;
      }
    }
  }
  return true;
}
