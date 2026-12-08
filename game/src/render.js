// All drawing for Lantern Bay Pinball: the night-harbour table, lantern bumpers,
// fishing-boat targets, the lighthouse ramp, flippers, ball, particles, HUD side
// panels and the title / pause / game-over overlays. Everything is drawn on one
// 1280x720 canvas; the table itself is 620x720 at offset (330, 0) with the HUD
// living in the side panels so the table fills the frame.
import { TABLE, CANVAS, COLORS, SCORE, PHYSICS } from './config.js';
import { BUMPERS, TARGETS, ROLLOVERS, RAMP, WALLS, SLINGSHOTS, rampPointAt } from './table.js';
import { flipperTip } from './flippers.js';
import { makeRng } from './random.js';

// Fixed star field for the night sky (seeded once, so it never changes).
const STARS = (() => {
  const rng = makeRng(20261209);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({ x: rng() * CANVAS.width, y: rng() * CANVAS.height, r: 0.5 + rng() * 1.4, tw: rng() * 6.28 });
  }
  return stars;
})();

function tx(x) {
  return TABLE.offsetX + x;
}
function ty(y) {
  return TABLE.offsetY + y;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, game) {
  drawBackground(ctx, game);
  ctx.save();
  drawTableFace(ctx, game);
  drawRampRail(ctx, game);
  drawWalls(ctx);
  drawRollovers(ctx, game);
  drawTargets(ctx, game);
  drawBumpers(ctx, game);
  drawSlingshots(ctx, game);
  drawLighthouse(ctx, game);
  drawPlunger(ctx, game);
  drawFlippers(ctx, game);
  drawBalls(ctx, game);
  drawParticles(ctx, game);
  drawPopups(ctx, game);
  drawBanner(ctx, game);
  ctx.restore();
  drawSidePanels(ctx, game);
  drawOverlays(ctx, game);
}

function drawBackground(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  g.addColorStop(0, COLORS.nightTop);
  g.addColorStop(1, COLORS.nightBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Stars, twinkling slowly (frozen in shot mode because game.time is fixed).
  for (const s of STARS) {
    const a = 0.35 + 0.35 * Math.sin(game.time * 0.7 + s.tw);
    ctx.globalAlpha = Math.max(0.1, a);
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A low moon over the bay, kept clear of the HUD panels.
  ctx.fillStyle = '#f4ead8';
  ctx.beginPath();
  ctx.arc(1196, 652, 30, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = COLORS.nightTop;
  ctx.beginPath();
  ctx.arc(1207, 645, 26, 0, 6.283);
  ctx.fill();
}

function drawTableFace(ctx, game) {
  const x0 = tx(0);
  const y0 = ty(0);
  // Wooden pier frame around the playfield.
  ctx.fillStyle = COLORS.woodDark;
  roundRect(ctx, x0 - 8, y0 - 8, TABLE.width + 16, TABLE.height + 16, 18);
  ctx.fill();
  ctx.fillStyle = COLORS.wood;
  roundRect(ctx, x0 - 4, y0 - 4, TABLE.width + 8, TABLE.height + 8, 14);
  ctx.fill();
  // Playfield face.
  const g = ctx.createLinearGradient(0, y0, 0, y0 + TABLE.height);
  g.addColorStop(0, COLORS.tableFaceLight);
  g.addColorStop(0.55, COLORS.tableFace);
  g.addColorStop(1, '#101a3e');
  ctx.fillStyle = g;
  roundRect(ctx, x0, y0, TABLE.width, TABLE.height, 10);
  ctx.fill();
  // Painted waves along the bottom of the bay.
  ctx.strokeStyle = COLORS.sea;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let x = 0; x <= TABLE.width; x += 8) {
      const y = y0 + TABLE.height - 34 - row * 14 + Math.sin(x * 0.03 + game.time * 1.2 + row * 2) * 4;
      if (x === 0) ctx.moveTo(tx(x), y);
      else ctx.lineTo(tx(x), y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Faint plank lines across the face.
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let y = 60; y < TABLE.height; y += 72) {
    ctx.beginPath();
    ctx.moveTo(x0 + 4, ty(y));
    ctx.lineTo(x0 + TABLE.width - 4, ty(y));
    ctx.stroke();
  }
  // "LANTERN BAY" painted on the playfield, above the flippers.
  ctx.fillStyle = 'rgba(242,234,216,0.16)';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('L A N T E R N   B A Y', tx(310), ty(560));
}

function drawWalls(ctx) {
  ctx.strokeStyle = COLORS.rail;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const w of WALLS) {
    ctx.moveTo(tx(w.x1), ty(w.y1));
    ctx.lineTo(tx(w.x2), ty(w.y2));
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.woodLight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const w of WALLS) {
    ctx.moveTo(tx(w.x1), ty(w.y1));
    ctx.lineTo(tx(w.x2), ty(w.y2));
  }
  ctx.stroke();
}

function drawRampRail(ctx, game) {
  // The lighthouse ramp rail: two glowing lines following the rail curve.
  const lit = RAMP.lit || RAMP.flash > 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = lit ? COLORS.gold : 'rgba(200,160,106,0.75)';
  if (RAMP.flash > 0) {
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 18 * RAMP.flash;
  }
  for (const off of [-7, 7]) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = rampPointAt(i / 40);
      // Offset perpendicular to the path is approximated by a vertical shift
      // on the flat top and a horizontal shift on the sides — good enough for
      // a glowing rail that reads as a ramp.
      const px = tx(p.x) + (p.y < 60 ? 0 : off * 0.4);
      const py = ty(p.y) + off;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // Ramp entrance ring.
  ctx.beginPath();
  ctx.arc(tx(RAMP.entrance.x), ty(RAMP.entrance.y), RAMP.entrance.r, 0, 6.283);
  ctx.strokeStyle = lit ? COLORS.gold : 'rgba(255,215,94,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = lit ? COLORS.gold : 'rgba(255,215,94,0.5)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIGHTHOUSE RAMP', tx(RAMP.entrance.x), ty(RAMP.entrance.y + 48));
}

function drawLighthouse(ctx, game) {
  // Small lighthouse standing by the ramp entrance, its beam sweeping the bay.
  const bx = tx(548);
  const by = ty(96);
  const beamAngle = game.shotMode ? 0.5 : game.time * 0.5;
  ctx.save();
  ctx.translate(bx, by);
  // Beam.
  ctx.rotate(beamAngle);
  const beam = ctx.createLinearGradient(0, 0, 120, 0);
  beam.addColorStop(0, 'rgba(255,240,180,0.5)');
  beam.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(120, -22);
  ctx.lineTo(120, 22);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Tower: striped red and cream.
  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = COLORS.lighthouse;
  ctx.beginPath();
  ctx.moveTo(-9, 26);
  ctx.lineTo(-6, -18);
  ctx.lineTo(6, -18);
  ctx.lineTo(9, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.lighthouseRed;
  ctx.fillRect(-7.5, -8, 15, 9);
  ctx.fillRect(-8.5, 12, 17, 8);
  // Lamp room, glowing.
  ctx.fillStyle = COLORS.lighthouseRed;
  ctx.fillRect(-8, -26, 16, 9);
  ctx.fillStyle = COLORS.lanternGlow;
  ctx.shadowColor = COLORS.lanternGlow;
  ctx.shadowBlur = 14;
  ctx.fillRect(-5, -24, 10, 5);
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawBumpers(ctx, game) {
  for (const b of BUMPERS) {
    const x = tx(b.x);
    const y = ty(b.y);
    const glow = b.flash > 0 ? b.flash : 0;
    // Glow halo.
    if (glow > 0) {
      const halo = ctx.createRadialGradient(x, y, 4, x, y, 58);
      halo.addColorStop(0, `rgba(255,176,58,${0.55 * glow})`);
      halo.addColorStop(1, 'rgba(255,176,58,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, 58, 0, 6.283);
      ctx.fill();
    }
    // Paper lantern: round body with ribs, caps top and bottom.
    const body = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, b.r + 4);
    body.addColorStop(0, glow > 0 ? '#fff3cf' : '#ffd27a');
    body.addColorStop(0.6, COLORS.lanternOrange);
    body.addColorStop(1, COLORS.lanternRed);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,30,10,0.55)';
    ctx.lineWidth = 1.5;
    for (const off of [-14, -5, 5, 14]) {
      ctx.beginPath();
      ctx.ellipse(x, y, b.r - 3, Math.abs(off) < 6 ? b.r - 2 : b.r - 8, 0, 0, 6.283);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a2a12';
    ctx.fillRect(x - 8, y - b.r - 4, 16, 6);
    ctx.fillRect(x - 8, y + b.r - 2, 16, 6);
    // Ring the bumper reads as a target.
    ctx.strokeStyle = 'rgba(255,240,200,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, b.r + 5, 0, 6.283);
    ctx.stroke();
  }
}

function drawTargets(ctx, game) {
  for (const t of TARGETS) {
    const x = tx(t.x);
    const y = ty(t.y);
    const glow = t.flash > 0 ? t.flash : 0;
    if (glow > 0) {
      ctx.fillStyle = `rgba(255,215,94,${0.5 * glow})`;
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, 6.283);
      ctx.fill();
    }
    // Little fishing boat: hull + sail + mast.
    ctx.fillStyle = t.lit ? COLORS.gold : '#b98a4a';
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 2);
    ctx.lineTo(x + 13, y + 2);
    ctx.lineTo(x + 8, y + 11);
    ctx.lineTo(x - 8, y + 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x, y - 13);
    ctx.stroke();
    ctx.fillStyle = t.lit ? '#fff3cf' : '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 12);
    ctx.lineTo(x + 1, y + 1);
    ctx.lineTo(x + 11, y + 1);
    ctx.closePath();
    ctx.fill();
    // Ring so it reads as a target.
    ctx.strokeStyle = t.lit ? COLORS.gold : 'rgba(242,234,216,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, t.r + 4, 0, 6.283);
    ctx.stroke();
  }
}

function drawRollovers(ctx, game) {
  for (const r of ROLLOVERS) {
    const x = tx(r.x);
    const y = ty(r.y);
    const lit = r.lit || r.flash > 0;
    ctx.beginPath();
    ctx.arc(x, y, r.r, 0, 6.283);
    ctx.fillStyle = lit ? 'rgba(255,215,94,0.85)' : 'rgba(255,215,94,0.18)';
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.gold : 'rgba(255,215,94,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (game.scoring.skillLane === ROLLOVERS.indexOf(r) && game.state === 'plunger') {
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('SKILL', x, y - r.r - 5);
    }
  }
}

function drawSlingshots(ctx, game) {
  for (const s of SLINGSHOTS) {
    const f = s.face;
    const glow = s.flash > 0 ? s.flash : 0;
    ctx.beginPath();
    ctx.moveTo(tx(f.x1), ty(f.y1));
    ctx.lineTo(tx(f.x2), ty(f.y2));
    // Bottom and back close the triangle.
    if (s.id === 'left') {
      ctx.lineTo(tx(165), ty(612));
      ctx.lineTo(tx(165), ty(548));
    } else {
      ctx.lineTo(tx(455), ty(612));
      ctx.lineTo(tx(455), ty(548));
    }
    ctx.closePath();
    ctx.fillStyle = glow > 0 ? '#c98a4a' : COLORS.wood;
    ctx.fill();
    ctx.strokeStyle = COLORS.rail;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Lantern dot on the sling face.
    const mx = tx((f.x1 + f.x2) / 2);
    const my = ty((f.y1 + f.y2) / 2);
    ctx.fillStyle = glow > 0 ? '#fff3cf' : COLORS.lanternOrange;
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, 6.283);
    ctx.fill();
  }
}

function drawPlunger(ctx, game) {
  const laneX = tx(583);
  const top = ty(640);
  const bottom = ty(700);
  // Lane rails are already walls; draw the spring and handle.
  const charge = game.plungerCharge || 0;
  const springTop = bottom - 6 - charge * 26;
  ctx.strokeStyle = '#d8d2c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let y = springTop; y < bottom; y += 6) {
    ctx.moveTo(laneX - 8, y);
    ctx.lineTo(laneX + 8, y + 3);
  }
  ctx.stroke();
  ctx.fillStyle = COLORS.lanternRed;
  ctx.beginPath();
  ctx.arc(laneX, springTop, 7, 0, 6.283);
  ctx.fill();
  // Charge meter beside the lane.
  if (game.state === 'plunger' && game.charging) {
    const mh = 120 * charge;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(laneX + 18, top, 10, 120);
    const grad = ctx.createLinearGradient(0, top + 120, 0, top);
    grad.addColorStop(0, COLORS.lanternOrange);
    grad.addColorStop(1, COLORS.lanternRed);
    ctx.fillStyle = grad;
    ctx.fillRect(laneX + 18, top + 120 - mh, 10, mh);
  }
  // Skill-shot hint while the ball waits.
  if (game.state === 'plunger') {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', tx(310), ty(330));
    ctx.fillStyle = COLORS.gold;
    ctx.font = '13px Georgia, serif';
    ctx.fillText('Hit the lit SKILL lane for 1,000', tx(310), ty(352));
  }
}

function drawFlippers(ctx, game) {
  for (const key of ['left', 'right']) {
    const f = game.flippers[key];
    const tip = flipperTip(f);
    ctx.save();
    ctx.translate(tx(f.pivotX), ty(f.pivotY));
    ctx.rotate(f.angle);
    // Capsule body, wood with a bright tip.
    ctx.fillStyle = COLORS.woodLight;
    ctx.beginPath();
    ctx.arc(0, 0, PHYSICS.flipperRadius, 0, 6.283);
    ctx.fill();
    ctx.fillRect(0, -PHYSICS.flipperRadius, PHYSICS.flipperLength - 8, PHYSICS.flipperRadius * 2);
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.arc(PHYSICS.flipperLength - 8, 0, PHYSICS.flipperRadius, -1.5708, 1.5708);
    ctx.fill();
    ctx.fillRect(PHYSICS.flipperLength - 8, -PHYSICS.flipperRadius, 8, PHYSICS.flipperRadius * 2);
    ctx.fillStyle = COLORS.lanternRed;
    ctx.beginPath();
    ctx.arc(PHYSICS.flipperLength - 4, 0, 5, 0, 6.283);
    ctx.fill();
    ctx.restore();
    // Pivot pin.
    ctx.fillStyle = '#d8d2c0';
    ctx.beginPath();
    ctx.arc(tx(f.pivotX), ty(f.pivotY), 6, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#5a3a20';
    ctx.beginPath();
    ctx.arc(tx(f.pivotX), ty(f.pivotY), 3, 0, 6.283);
    ctx.fill();
  }
  // The drain gap between the flipper tips.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(tx(292), ty(668), 36, 10);
}

function drawBalls(ctx, game) {
  for (const ball of game.balls) {
    const x = tx(ball.x);
    const y = ty(ball.y);
    // Soft shadow on the table.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 4, ball.r, ball.r * 0.7, 0, 0, 6.283);
    ctx.fill();
    // Steel ball with a harbour-lantern glint.
    const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, ball.r + 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#e8ecf4');
    g.addColorStop(1, '#7a86a0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, ball.r, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(tx(p.x), ty(p.y), p.size * a + 0.5, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, game) {
  ctx.textAlign = 'center';
  for (const p of game.popups) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.font = `bold ${p.big ? 26 : 16}px Georgia, serif`;
    ctx.fillStyle = p.color || COLORS.gold;
    ctx.fillText(p.text, tx(p.x), ty(p.y - (1 - a) * 30));
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b || game.time > b.until) return;
  const cx = tx(310);
  const cy = ty(300);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(b.text, cx, cy);
  if (b.sub) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(b.sub, cx, cy + 32);
  }
  ctx.restore();
}

function drawSidePanels(ctx, game) {
  const s = game.scoring;
  // ---- Left panel: score, balls, high scores ----
  let y = 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('LANTERN BAY', 24, y);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('a harbour-lantern pinball', 24, y + 22);
  y += 64;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('SCORE', 24, y);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(s.score.toLocaleString('en-US'), 24, y + 42);
  y += 78;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('HI-SCORE', 24, y);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(Math.max(s.score, s.highScores[0]?.score || 0).toLocaleString('en-US'), 24, y + 26);
  y += 62;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('BALL', 24, y);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(40 + i * 30, y + 18, 9, 0, 6.283);
    ctx.fillStyle = i < s.ballsLeft ? '#e8ecf4' : 'rgba(255,255,255,0.15)';
    ctx.fill();
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`${s.ballNumber} / 3`, 140, y + 24);
  y += 56;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('MULTIPLIER', 24, y);
  ctx.fillStyle = s.multiplier > 1 ? COLORS.gold : COLORS.text;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`${s.multiplier}x`, 24, y + 30);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`bonus bank ${s.bonus.toLocaleString('en-US')}`, 90, y + 26);
  y += 58;
  // High-score table.
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('HIGH SCORES', 24, y);
  y += 8;
  s.highScores.forEach((h, i) => {
    y += 24;
    ctx.fillStyle = i === 0 ? COLORS.gold : COLORS.text;
    ctx.font = '15px Georgia, serif';
    ctx.fillText(`${i + 1}. ${h.name}`, 24, y);
    ctx.textAlign = 'right';
    ctx.fillText(h.score.toLocaleString('en-US'), 300, y);
    ctx.textAlign = 'left';
  });
  // Ball-save indicator.
  if (game.state === 'play' && game.time < s.ballSaveUntil) {
    y += 44;
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('BALL SAVE ACTIVE', 24, y);
  }

  // ---- Right panel: word, ramp, tilt, controls ----
  let ry = 30;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('LIGHT THE WORD', 968, ry);
  ry += 40;
  const letters = SCORE.word.split('');
  letters.forEach((ch, i) => {
    const lit = s.letters[i];
    const lx = 968 + i * 42;
    ctx.beginPath();
    ctx.arc(lx + 16, ry, 17, 0, 6.283);
    ctx.fillStyle = lit ? COLORS.gold : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.gold : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = lit ? '#241a05' : COLORS.textDim;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(ch, lx + 16, ry + 6);
  });
  ctx.textAlign = 'left';
  ry += 44;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Boat targets light letters. Complete', 968, ry);
  ctx.fillText('the word for +1x multiplier.', 968, ry + 18);
  ry += 52;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('LIGHTHOUSE RAMP', 968, ry);
  ry += 10;
  for (let i = 0; i < SCORE.rampsForMultiball; i++) {
    ctx.beginPath();
    ctx.arc(984 + i * 30, ry + 14, 9, 0, 6.283);
    ctx.fillStyle = i < s.rampStreak ? COLORS.gold : 'rgba(255,255,255,0.12)';
    ctx.fill();
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`${s.rampStreak} / ${SCORE.rampsForMultiball} shots`, 1080, ry + 19);
  ry += 40;
  ctx.fillStyle = s.multiball ? COLORS.gold : COLORS.textDim;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(s.multiball ? 'MULTIBALL — JACKPOT 5,000' : '3 ramp shots in a row = MULTIBALL', 968, ry);
  ry += 34;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('TILT', 968, ry);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < game.tiltLevel ? COLORS.danger : 'rgba(255,255,255,0.12)';
    ctx.fillRect(1020 + i * 26, ry - 11, 20, 12);
  }
  ry += 44;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('CONTROLS', 968, ry);
  ry += 8;
  const controls = [
    ['Left flipper', 'Left / Z'],
    ['Right flipper', 'Right / M'],
    ['Launch', 'Hold Space'],
    ['Nudge', 'N'],
    ['Pause', 'P'],
    ['Restart', 'R'],
    ['Mute', 'M'],
  ];
  ctx.font = '14px Georgia, serif';
  for (const [label, key] of controls) {
    ry += 22;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(label, 968, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(key, 1272, ry);
    ctx.textAlign = 'left';
  }
  if (game.audioMuted) {
    ry += 30;
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText('Sound muted (M)', 968, ry);
  }
}

function drawOverlays(ctx, game) {
  if (game.state === 'title') {
    ctx.fillStyle = 'rgba(6,10,28,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('LANTERN BAY', CANVAS.width / 2, 250);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('a harbour-lantern pinball', CANVAS.width / 2, 292);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('Keep the ball alive. Light LANTERN. Ride the lighthouse ramp.', CANVAS.width / 2, 340);
    ctx.fillText('Three ramp shots in a row wakes the multiball jackpot.', CANVAS.width / 2, 368);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('Left / Z — left flipper      Right / M — right flipper', CANVAS.width / 2, 428);
    ctx.fillText('Hold Space — charge the plunger, release to launch', CANVAS.width / 2, 456);
    ctx.fillText('N — nudge (careful, tilt!)      P — pause      R — restart', CANVAS.width / 2, 484);
    const pulse = 0.6 + 0.4 * Math.sin(game.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('PRESS SPACE OR CLICK TO START', CANVAS.width / 2, 552);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  } else if (game.state === 'gameover') {
    ctx.fillStyle = 'rgba(6,10,28,0.78)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('GAME OVER', CANVAS.width / 2, 210);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(`Final score  ${game.scoring.score.toLocaleString('en-US')}`, CANVAS.width / 2, 272);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`Best combo  ${game.scoring.bestCombo} hits in a row`, CANVAS.width / 2, 308);
    let y = 360;
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('HIGH SCORES', CANVAS.width / 2, y);
    y += 14;
    game.scoring.highScores.forEach((h, i) => {
      y += 30;
      ctx.font = '18px Georgia, serif';
      ctx.fillStyle = i === 0 ? COLORS.gold : COLORS.text;
      ctx.fillText(`${i + 1}.  ${h.name}    ${h.score.toLocaleString('en-US')}`, CANVAS.width / 2, y);
    });
    const pulse = 0.6 + 0.4 * Math.sin(game.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', CANVAS.width / 2, y + 64);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  } else if (game.paused) {
    ctx.fillStyle = 'rgba(6,10,28,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText('Press P to resume', CANVAS.width / 2, CANVAS.height / 2 + 40);
    ctx.textAlign = 'left';
  }
}
