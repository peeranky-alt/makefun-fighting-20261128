// render.js — everything the eye sees: the ash arena, the two fighters, the HUD, the sparks.
// One file, one job: draw the current game state on the canvas, nothing else.

import { GROUND_Y, MAX_HP, MAX_METER, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';

// ---- helpers ---------------------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r, points, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- the stage ---------------------------------------------------------------

export function drawStage(ctx, frame) {
  // Dusk sky over a sleeping volcano.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#1e1230');
  sky.addColorStop(0.55, '#4c1d3f');
  sky.addColorStop(1, '#7c2d12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  // Volcano silhouette and its ember glow.
  ctx.fillStyle = '#2a1830';
  ctx.beginPath();
  ctx.moveTo(300, GROUND_Y);
  ctx.lineTo(430, 210);
  ctx.lineTo(470, 210);
  ctx.lineTo(600, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(430, 210);
  ctx.lineTo(470, 210);
  ctx.lineTo(458, 240);
  ctx.lineTo(442, 240);
  ctx.closePath();
  ctx.fill();
  // Rising ember motes.
  ctx.fillStyle = 'rgba(251, 146, 60, 0.8)';
  for (let i = 0; i < 14; i++) {
    const mx = (i * 173 + 60) % VIEW_W;
    const my = GROUND_Y - ((frame * 0.6 + i * 97) % 320);
    ctx.globalAlpha = 0.35 + 0.4 * Math.sin(frame * 0.05 + i);
    ctx.fillRect(mx, my, 3, 3);
  }
  ctx.globalAlpha = 1;

  // Far torches.
  for (const tx of [120, 904]) {
    ctx.fillStyle = '#3f2a1a';
    ctx.fillRect(tx - 4, GROUND_Y - 64, 8, 64);
    const flick = 8 + Math.sin(frame * 0.3 + tx) * 3;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(tx, GROUND_Y - 72, flick, flick * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The fighting floor: cracked basalt with a glowing seam.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, '#3b2f3f');
  floor.addColorStop(1, '#171019');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 2);
  ctx.lineTo(VIEW_W, GROUND_Y + 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (const cx of [180, 420, 700, 880]) {
    ctx.beginPath();
    ctx.moveTo(cx, GROUND_Y + 14);
    ctx.lineTo(cx + 26, GROUND_Y + 46);
    ctx.lineTo(cx + 12, GROUND_Y + 78);
    ctx.stroke();
  }
}

// ---- the fighters ------------------------------------------------------------

// A fighter is drawn from simple shapes posed by its state, so the two read
// differently at a glance: Ember is tall, lean, eared and tailed; Boulder is
// wide, horned and heavy.
export function drawFighter(ctx, f, frame) {
  const bob = f.state === 'idle' ? Math.sin(frame * 0.08 + f.x) * 2 : 0;
  const lean = f.state === 'hit' ? -0.22 * f.facing : f.state === 'attack' ? 0.14 * f.facing : 0;
  ctx.save();
  ctx.translate(f.x, f.y - bob);
  ctx.rotate(lean);

  if (f.state === 'ko') {
    drawKnockedOut(ctx, f);
    ctx.restore();
    return;
  }

  const s = f.facing; // mirror the pose to face the foe
  const d = f.def;
  const crouch = f.state === 'block' ? 14 : 0;
  const hipY = -f.height * 0.52 + crouch;
  const shoulderY = -f.height * 0.82 + crouch;

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, bob, f.width * 0.62, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.def.id === 'ember') {
    drawEmber(ctx, f, s, hipY, shoulderY, frame);
  } else {
    drawBoulder(ctx, f, s, hipY, shoulderY, frame);
  }

  // Block shimmer.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s * f.width * 0.45, shoulderY - 6, 34, -1.2, 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEmber(ctx, f, s, hipY, shoulderY, frame) {
  const d = f.def;
  const legSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 10 : 0;
  const airTuck = f.state === 'jump' ? 12 : 0;

  // Tail: a big flame plume that waves as she moves.
  const tailWave = Math.sin(frame * 0.12 + f.x * 0.01) * 8;
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.moveTo(-s * 12, hipY - 6);
  ctx.quadraticCurveTo(-s * 52, hipY - 34 + tailWave, -s * 44, hipY - 66 + tailWave);
  ctx.quadraticCurveTo(-s * 30, hipY - 44, -s * 8, hipY - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-s * 12, hipY - 6);
  ctx.quadraticCurveTo(-s * 40, hipY - 26 + tailWave, -s * 34, hipY - 50 + tailWave);
  ctx.quadraticCurveTo(-s * 24, hipY - 36, -s * 8, hipY - 22);
  ctx.closePath();
  ctx.fill();

  // Legs.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, hipY);
  ctx.lineTo(-8 + legSwing, -airTuck);
  ctx.moveTo(8, hipY);
  ctx.lineTo(10 - legSwing, -airTuck);
  ctx.stroke();

  // Body: lean, upright.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-13, hipY);
  ctx.quadraticCurveTo(-17, shoulderY + 8, -9, shoulderY);
  ctx.lineTo(9, shoulderY);
  ctx.quadraticCurveTo(17, shoulderY + 8, 13, hipY);
  ctx.closePath();
  ctx.fill();
  // Cream chest.
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(s * 4, shoulderY + 18, 7, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms: pose by state.
  ctx.strokeStyle = d.color;
  ctx.lineWidth = 8;
  if (f.state === 'attack' && f.move) {
    const reach = f.moveIsActive() ? f.move.range * 0.55 : 26;
    ctx.beginPath();
    ctx.moveTo(s * 8, shoulderY + 6);
    ctx.lineTo(s * (14 + reach), shoulderY + 2);
    ctx.stroke();
    // Claw spark at the fist.
    if (f.moveIsActive()) {
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(s * (16 + reach), shoulderY + 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-s * 8, shoulderY + 6);
    ctx.lineTo(-s * 16, shoulderY + 22);
    ctx.stroke();
  } else if (f.state === 'block') {
    ctx.beginPath();
    ctx.moveTo(s * 8, shoulderY + 6);
    ctx.lineTo(s * 20, shoulderY - 12);
    ctx.moveTo(-s * 8, shoulderY + 6);
    ctx.lineTo(-s * 18, shoulderY - 8);
    ctx.stroke();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.moveTo(s * 8, shoulderY + 6);
    ctx.lineTo(s * 16, shoulderY - 30);
    ctx.moveTo(-s * 8, shoulderY + 6);
    ctx.lineTo(-s * 18, shoulderY + 16);
    ctx.stroke();
  } else {
    const armSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 6 : Math.sin(frame * 0.08) * 2;
    ctx.beginPath();
    ctx.moveTo(s * 8, shoulderY + 6);
    ctx.lineTo(s * 16, shoulderY + 24 + armSwing);
    ctx.moveTo(-s * 8, shoulderY + 6);
    ctx.lineTo(-s * 16, shoulderY + 24 - armSwing);
    ctx.stroke();
  }

  // Head with pointed ears.
  const headY = shoulderY - 16;
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-s * 2, headY - 6);
  ctx.lineTo(-s * 14, headY - 30);
  ctx.lineTo(s * 6, headY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 12, headY - 8);
  ctx.lineTo(s * 22, headY - 30);
  ctx.lineTo(s * 24, headY - 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  // Snout and eye.
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(s * 12, headY + 4, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c0a00';
  ctx.beginPath();
  ctx.arc(s * 6, headY - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoulder(ctx, f, s, hipY, shoulderY, frame) {
  const d = f.def;
  const legSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 7 : 0;
  const airTuck = f.state === 'jump' ? 10 : 0;

  // Legs: thick pillars.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, hipY);
  ctx.lineTo(-14 + legSwing, -airTuck);
  ctx.moveTo(12, hipY);
  ctx.lineTo(14 - legSwing, -airTuck);
  ctx.stroke();

  // Body: broad and heavy, with a stone belly plate.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.moveTo(-24, hipY);
  ctx.quadraticCurveTo(-30, shoulderY + 10, -20, shoulderY);
  ctx.lineTo(20, shoulderY);
  ctx.quadraticCurveTo(30, shoulderY + 10, 24, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.light;
  ctx.beginPath();
  ctx.ellipse(s * 6, shoulderY + 26, 13, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shoulder plates.
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.arc(-18, shoulderY + 4, 10, 0, Math.PI * 2);
  ctx.arc(18, shoulderY + 4, 10, 0, Math.PI * 2);
  ctx.fill();

  // Arms: huge fists, pose by state.
  ctx.strokeStyle = d.color;
  ctx.lineWidth = 13;
  if (f.state === 'attack' && f.move) {
    const reach = f.moveIsActive() ? f.move.range * 0.5 : 22;
    ctx.beginPath();
    ctx.moveTo(s * 16, shoulderY + 8);
    ctx.lineTo(s * (22 + reach), shoulderY + 4);
    ctx.stroke();
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.arc(s * (26 + reach), shoulderY + 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 16, shoulderY + 8);
    ctx.lineTo(-s * 24, shoulderY + 26);
    ctx.stroke();
  } else if (f.state === 'block') {
    ctx.beginPath();
    ctx.moveTo(s * 16, shoulderY + 8);
    ctx.lineTo(s * 26, shoulderY - 14);
    ctx.moveTo(-s * 16, shoulderY + 8);
    ctx.lineTo(-s * 26, shoulderY - 10);
    ctx.stroke();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.moveTo(s * 16, shoulderY + 8);
    ctx.lineTo(s * 24, shoulderY - 34);
    ctx.moveTo(-s * 16, shoulderY + 8);
    ctx.lineTo(-s * 26, shoulderY + 20);
    ctx.stroke();
  } else {
    const armSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 4 : 0;
    ctx.beginPath();
    ctx.moveTo(s * 16, shoulderY + 8);
    ctx.lineTo(s * 24, shoulderY + 30 + armSwing);
    ctx.moveTo(-s * 16, shoulderY + 8);
    ctx.lineTo(-s * 24, shoulderY + 30 - armSwing);
    ctx.stroke();
  }

  // Head with horns.
  const headY = shoulderY - 18;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-s * 10, headY - 8);
  ctx.quadraticCurveTo(-s * 30, headY - 26, -s * 34, headY - 40);
  ctx.moveTo(s * 10, headY - 8);
  ctx.quadraticCurveTo(s * 30, headY - 26, s * 34, headY - 40);
  ctx.stroke();
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.arc(0, headY, 19, 0, Math.PI * 2);
  ctx.fill();
  // Snout and eyes.
  ctx.fillStyle = d.light;
  ctx.beginPath();
  ctx.ellipse(s * 12, headY + 6, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(s * 8, headY - 4, 3, 0, Math.PI * 2);
  ctx.arc(-s * 4, headY - 4, 3, 0, Math.PI * 2);
  ctx.fill();
  // Brow.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s * 2, headY - 10);
  ctx.lineTo(s * 14, headY - 8);
  ctx.stroke();
}

function drawKnockedOut(ctx, f) {
  const d = f.def;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, f.width * 0.85, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, -12);
  ctx.rotate(f.facing * 0.06);
  // Body lying flat.
  ctx.fillStyle = d.color;
  roundRect(ctx, -f.width * 0.7, -26, f.width * 1.4, 30, 12);
  ctx.fill();
  // Head at the far end.
  ctx.beginPath();
  ctx.arc(-f.width * 0.7 - 12, -12, 15, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'ember') {
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.ellipse(f.width * 0.7 + 14, -8, 22, 10, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-f.width * 0.7 - 12, -24);
    ctx.lineTo(-f.width * 0.7 - 30, -40);
    ctx.stroke();
  }
  // Dizzy stars.
  ctx.fillStyle = '#fde047';
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    ctx.beginPath();
    ctx.arc(-f.width * 0.7 - 12 + Math.cos(a) * 26, -34 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- particles, sparks, damage numbers --------------------------------------

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'spark') {
      star(ctx, p.x, p.y, p.size * (p.life / p.maxLife), 6, p.color);
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(203, 213, 225, ${0.5 * (p.life / p.maxLife)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(251, 146, 60, ${p.life / p.maxLife})`;
      ctx.fillRect(p.x, p.y, 3, 3);
    }
  }
}

export function drawDamageNumbers(ctx, numbers) {
  ctx.textAlign = 'center';
  for (const n of numbers) {
    ctx.font = `900 ${n.big ? 34 : 24}px Arial, sans-serif`;
    ctx.fillStyle = n.big ? '#fde047' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(String(n.value), n.x, n.y);
    ctx.fillText(String(n.value), n.x, n.y);
  }
}

// ---- the HUD -----------------------------------------------------------------

export function drawHUD(ctx, game) {
  const { p1, p2, timer, round } = game;
  ctx.textAlign = 'left';
  // Health bars.
  drawHealthBar(ctx, 28, 22, 400, 26, p1, false);
  drawHealthBar(ctx, VIEW_W - 28 - 400, 22, 400, 26, p2, true);
  // Names.
  ctx.font = '900 22px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 4;
  ctx.textAlign = 'left';
  ctx.strokeText(p1.name, 28, 78);
  ctx.fillText(p1.name, 28, 78);
  ctx.textAlign = 'right';
  ctx.strokeText(p2.name, VIEW_W - 28, 78);
  ctx.fillText(p2.name, VIEW_W - 28, 78);
  ctx.textAlign = 'center';
  // Round pips.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    drawPip(ctx, 196 + i * 26, 96, i < p1.roundsWon);
    drawPip(ctx, VIEW_W - 196 - i * 26, 96, i < p2.roundsWon);
  }
  // Timer.
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, VIEW_W / 2 - 44, 14, 88, 56, 10);
  ctx.fill();
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillStyle = timer <= 10 ? '#f87171' : '#ffffff';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), VIEW_W / 2, 52);
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`ROUND ${round}`, VIEW_W / 2, 92);
  // Meter bars (special fuel).
  drawMeterBar(ctx, 28, 104, 220, 12, p1, false);
  drawMeterBar(ctx, VIEW_W - 28 - 220, 104, 220, 12, p2, true);
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillStyle = p1.meter >= 50 ? '#fde047' : '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText(p1.meter >= 50 ? 'SPECIAL READY — H' : 'SPECIAL', 28, 134);
  ctx.textAlign = 'right';
  ctx.fillStyle = p2.meter >= 50 ? '#fde047' : '#94a3b8';
  ctx.fillText(p2.meter >= 50 ? 'SPECIAL READY — /' : 'SPECIAL', VIEW_W - 28, 134);
  ctx.textAlign = 'center';
  // Move hints along the bottom.
  ctx.font = '700 14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('P1  A/D move · W jump · S block · F jab · G sweep · H Flame Lash', 256, VIEW_H - 16);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , jab · . slam · / Quake Slam', VIEW_W - 256, VIEW_H - 16);
}

function drawHealthBar(ctx, x, y, w, h, fighter, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 8);
  ctx.fill();
  const frac = Math.max(0, fighter.hp / MAX_HP);
  const fillW = w * frac;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (frac > 0.5) { grad.addColorStop(0, '#22c55e'); grad.addColorStop(1, '#4ade80'); }
  else if (frac > 0.25) { grad.addColorStop(0, '#f59e0b'); grad.addColorStop(1, '#fbbf24'); }
  else { grad.addColorStop(0, '#dc2626'); grad.addColorStop(1, '#f87171'); }
  ctx.fillStyle = grad;
  if (flip) roundRect(ctx, x + w - fillW, y, fillW, h, 6);
  else roundRect(ctx, x, y, fillW, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
  // Ghost of the damage just taken.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '900 15px Arial, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(`${fighter.hp}`, flip ? x + w - 8 : x + 8, y + h - 6);
  ctx.textAlign = 'center';
}

function drawMeterBar(ctx, x, y, w, h, fighter, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  const frac = fighter.meter / MAX_METER;
  ctx.fillStyle = fighter.meter >= 50 ? '#facc15' : '#38bdf8';
  const fillW = w * frac;
  if (flip) roundRect(ctx, x + w - fillW, y, fillW, h, 5);
  else roundRect(ctx, x, y, fillW, h, 5);
  ctx.fill();
}

function drawPip(ctx, x, y, won) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = won ? '#facc15' : 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---- banners, title and win screens -------------------------------------------

export function drawBanner(ctx, text, sub, big) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `900 ${big ? 92 : 64}px Arial, sans-serif`;
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 10;
  ctx.strokeText(text, VIEW_W / 2, 250);
  ctx.fillText(text, VIEW_W / 2, 250);
  if (sub) {
    ctx.font = '800 26px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeText(sub, VIEW_W / 2, 296);
    ctx.fillText(sub, VIEW_W / 2, 296);
  }
  ctx.restore();
}

// A still pose for the title screen: a plain object carrying everything
// drawFighter reads, so no Fighter getter is lost in a spread.
function titlePose(def, x, y, facing) {
  return {
    def,
    width: def.width,
    height: def.height,
    state: 'idle',
    x,
    y,
    facing,
    walkCycle: 0,
    move: null,
    moveIsActive: () => false,
  };
}

export function drawTitle(ctx, game, frame) {
  // Dim the stage behind the versus panel.
  ctx.fillStyle = 'rgba(10, 6, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 84px Arial, sans-serif';
  ctx.fillStyle = '#ff7a1a';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 8;
  ctx.strokeText('ASHFALL DUEL', VIEW_W / 2, 118);
  ctx.fillText('ASHFALL DUEL', VIEW_W / 2, 118);
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('A TWO-PLAYER EMBER BRAWL — BEST OF THREE ROUNDS', VIEW_W / 2, 152);

  // Versus panel: both fighters, facing off. Poses are plain objects (a spread
  // of a Fighter would drop its width/height getters), feet inside the panel.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, 92, 180, 840, 250, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const emberPose = titlePose(game.p1.def, 330, 425, 1);
  const boulderPose = titlePose(game.p2.def, 694, 425, -1);
  drawFighter(ctx, emberPose, frame);
  drawFighter(ctx, boulderPose, frame);
  ctx.font = '900 64px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('VS', VIEW_W / 2, 330);
  ctx.font = '900 30px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('EMBER', 330, 470);
  ctx.fillText('BOULDER', 694, 470);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = '#fdba74';
  ctx.fillText('the Fox of Cinders — fast, long reach', 330, 496);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('the Ox of the Mountain — slow, heavy hits', 694, 496);

  // Controls.
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('PLAYER 1 — A / D move · W jump · S block', 150, 540);
  ctx.fillText('F jab · G sweep · H special (50 meter)', 150, 566);
  ctx.textAlign = 'right';
  ctx.fillText('PLAYER 2 — ← / → move · ↑ jump · ↓ block', VIEW_W - 150, 540);
  ctx.fillText(', jab · . slam · / special (50 meter)', VIEW_W - 150, 566);
  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(frame * 0.08);
  ctx.globalAlpha = pulse;
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', VIEW_W / 2, 612);
  ctx.globalAlpha = 1;
}

export function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(10, 6, 20, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const winner = game.matchWinner;
  ctx.textAlign = 'center';
  ctx.font = '900 72px Arial, sans-serif';
  ctx.fillStyle = winner.def.accent;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 9;
  ctx.strokeText(`${winner.name} WINS`, VIEW_W / 2, 210);
  ctx.fillText(`${winner.name} WINS`, VIEW_W / 2, 210);
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${winner.name} takes the match ${winner.roundsWon} — ${winner === game.p1 ? game.p2.roundsWon : game.p1.roundsWon}`, VIEW_W / 2, 256);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('PRESS R OR CLICK TO FIGHT AGAIN', VIEW_W / 2, 320);
}
