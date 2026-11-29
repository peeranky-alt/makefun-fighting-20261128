// shots.js — stage one frozen frame per screenshot, from the game's own code.
// One file, one job: pose the fight for the camera (?shot=title|fight|special|ko).
// The game runs normally without a shot; a shot only sets the state, then freezes it.

import { GROUND_Y } from './config.js';

export function stageShot(game, name) {
  game.frozen = true;
  const { p1, p2 } = game;

  if (name === 'title') {
    game.state = 'title';
    return;
  }

  if (name === 'fight') {
    // Mid-fight, round 1: both fighters trading blows at close range, health dented.
    game.state = 'fight';
    game.round = 1;
    game.timer = 42;
    p1.reset(430, 1);
    p2.reset(560, -1);
    p1.hp = 62;
    p2.hp = 74;
    p1.meter = 34;
    p2.meter = 58;
    p1.startMove(p1.def.moves.kick);
    p1.moveFrames = p1.def.moves.kick.startup + 1; // Tail Sweep live, about to connect
    p2.state = 'block';
    p2.stateFrames = 6;
    game.damageNumbers.push({ x: 470, y: 300, value: 5, big: false, life: 40, maxLife: 40 });
    game.particles.push(
      { kind: 'spark', x: 520, y: 380, vx: 0, vy: 0, size: 16, color: '#fb923c', life: 20, maxLife: 24 },
      { kind: 'spark', x: 505, y: 395, vx: 0, vy: 0, size: 10, color: '#fde047', life: 20, maxLife: 24 },
    );
    return;
  }

  if (name === 'special') {
    // The money moment: Ember's Flame Lash connects, Boulder reels, big sparks, "16".
    game.state = 'fight';
    game.round = 2;
    game.timer = 31;
    p1.roundsWon = 1;
    p1.reset(400, 1);
    p2.reset(560, -1);
    p1.hp = 71;
    p2.hp = 38;
    p1.meter = 12;
    p2.meter = 44;
    p1.startMove(p1.def.moves.special);
    p1.moveFrames = p1.def.moves.special.startup + 2; // Flame Lash live
    p2.state = 'hit';
    p2.stateFrames = 4;
    p2.vx = 4;
    game.hitstop = 5;
    game.shake = 0;
    game.damageNumbers.push({ x: 560, y: 270, value: 16, big: true, life: 40, maxLife: 40 });
    const sparkColors = ['#fde047', '#fb923c', '#f97316', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      game.particles.push({
        kind: 'spark',
        x: 545 + Math.cos(angle) * 26,
        y: 360 + Math.sin(angle) * 22,
        vx: 0, vy: 0,
        size: 12 + (i % 3) * 5,
        color: sparkColors[i % sparkColors.length],
        life: 20, maxLife: 24,
      });
    }
    return;
  }

  if (name === 'ko') {
    // The round ends: Boulder down, Ember standing tall, the K.O. banner up.
    game.state = 'roundEnd';
    game.stateFrames = 60;
    game.round = 1;
    game.timer = 17;
    p1.reset(430, 1);
    p2.reset(590, -1);
    p1.hp = 58;
    p1.meter = 20;
    p1.roundsWon = 1;
    p2.hp = 0;
    p2.state = 'ko';
    p2.stateFrames = 30;
    p1.state = 'win';
    p1.stateFrames = 40;
    game.banner = { text: 'K.O.!', sub: 'EMBER TAKES ROUND 1 — Flame Lash lands', frames: 150 };
    game.particles.push(
      { kind: 'spark', x: 590, y: 470, vx: 0, vy: 0, size: 18, color: '#fde047', life: 20, maxLife: 24 },
      { kind: 'spark', x: 560, y: 480, vx: 0, vy: 0, size: 12, color: '#fb923c', life: 20, maxLife: 24 },
      { kind: 'dust', x: 590, y: GROUND_Y - 6, vx: 0, vy: 0, size: 12, life: 18, maxLife: 20 },
    );
    return;
  }

  // An unknown shot name falls back to the live title screen.
  game.state = 'title';
  game.frozen = false;
}
