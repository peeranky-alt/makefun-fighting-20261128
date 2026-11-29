// main.js — the game itself: loop, rounds, hits, hit-stop, shake and the state machine.
// One file, one job: run Ashfall Duel from title screen to match win.

import { FIGHTERS, GROUND_Y, MAX_METER, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter, boxesOverlap } from './fighter.js';
import { P1_BINDINGS, P2_BINDINGS, endFrameInput, installInput, keyPressed, readPlayerInput } from './input.js';
import { drawBanner, drawDamageNumbers, drawFighter, drawHUD, drawMatchEnd, drawParticles, drawStage, drawTitle } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export class Game {
  constructor() {
    this.p1 = new Fighter(FIGHTERS.ember, 340, 1);
    this.p2 = new Fighter(FIGHTERS.boulder, 684, -1);
    this.state = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.stateFrames = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.frame = 0;
    this.particles = [];
    this.damageNumbers = [];
    this.banner = null;
    this.matchWinner = null;
    this.frozen = false; // staged screenshots hold one frame still
    this.effects = {
      spark: (x, y, count, color, small) => this.spawnSparks(x, y, count, color, small),
      dust: (x, y) => this.spawnDust(x, y),
      damageNumber: (x, y, value, big) => this.damageNumbers.push({ x, y, value, big, life: 40, maxLife: 40 }),
      sound: (kind) => this.playSound(kind),
    };
    this.audio = null;
  }

  // ---- sound: tiny synthesised blips, no audio files -------------------------
  playSound(kind) {
    try {
      if (!this.audio) this.audio = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audio.state === 'suspended') void this.audio.resume();
      const osc = this.audio.createOscillator();
      const gain = this.audio.createGain();
      const now = this.audio.currentTime;
      const tones = { hit: [180, 0.06], heavy: [90, 0.14], block: [320, 0.04], special: [520, 0.18], ko: [60, 0.4] };
      const [freq, dur] = tones[kind] || tones.hit;
      osc.type = kind === 'block' ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), now + dur);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(this.audio.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // Sound is garnish: a browser without audio still plays the game.
    }
  }

  // ---- particles -------------------------------------------------------------
  spawnSparks(x, y, count, color, small) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = (small ? 2 : 4) + Math.random() * 3;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        size: small ? 8 : 14 + Math.random() * 10,
        color, life: 16 + Math.random() * 8, maxLife: 24,
      });
    }
  }

  spawnDust(x, y) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 40, y: y - 4,
        vx: (Math.random() - 0.5) * 2, vy: -0.5 - Math.random(),
        size: 5 + Math.random() * 6, life: 20, maxLife: 20,
      });
    }
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const n of this.damageNumbers) {
      n.y -= 1.2;
      n.life--;
    }
    this.damageNumbers = this.damageNumbers.filter((n) => n.life > 0);
  }

  // ---- flow ------------------------------------------------------------------
  startMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
  }

  startRound() {
    this.p1.reset(340, 1);
    this.p2.reset(684, -1);
    this.timer = ROUND_TIME;
    this.timerFrames = 0;
    this.particles = [];
    this.damageNumbers = [];
    this.hitstop = 0;
    this.shake = 0;
    this.state = 'intro';
    this.stateFrames = 0;
    this.banner = { text: `ROUND ${this.round}`, sub: 'First to two rounds takes the match', frames: 70 };
  }

  endRound(winner, loser, reason) {
    winner.roundsWon++;
    loser.state = 'ko';
    loser.stateFrames = 0;
    winner.state = 'win';
    winner.stateFrames = 0;
    this.state = 'roundEnd';
    this.stateFrames = 0;
    this.shake = 10;
    this.effects.sound('ko');
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      this.banner = { text: 'K.O.!', sub: `${winner.name} WINS THE MATCH`, frames: 150 };
    } else {
      this.banner = { text: 'K.O.!', sub: `${winner.name} TAKES ROUND ${this.round} — ${reason}`, frames: 120 };
    }
  }

  endRoundOnTime() {
    const winner = this.p1.hp >= this.p2.hp ? this.p1 : this.p2;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    this.endRound(winner, loser, 'time up, more health left');
  }

  // ---- per-frame update --------------------------------------------------------
  update() {
    this.frame++;
    if (this.frozen) return;
    this.stateFrames++;

    if (this.state === 'title') {
      if (keyPressed('Enter') || keyPressed('Space')) this.startMatch();
      return;
    }

    if (this.state === 'matchEnd') {
      if (keyPressed('KeyR') || keyPressed('Enter')) this.startMatch();
      this.updateParticles();
      return;
    }

    if (this.banner) {
      this.banner.frames--;
      if (this.banner.frames <= 0) this.banner = null;
    }

    if (this.state === 'intro') {
      if (this.stateFrames > 70) {
        this.state = 'fight';
        this.stateFrames = 0;
        this.banner = { text: 'FIGHT!', sub: null, frames: 40 };
      }
      return;
    }

    if (this.state === 'roundEnd') {
      this.updateParticles();
      if (this.stateFrames > 150) {
        if (this.matchWinner) {
          this.state = 'matchEnd';
          this.stateFrames = 0;
        } else if (this.p1.roundsWon >= ROUNDS_TO_WIN || this.p2.roundsWon >= ROUNDS_TO_WIN) {
          this.matchWinner = this.p1.roundsWon >= ROUNDS_TO_WIN ? this.p1 : this.p2;
          this.state = 'matchEnd';
          this.stateFrames = 0;
        } else {
          this.round++;
          this.startRound();
        }
      }
      return;
    }

    // Fight: hit-stop freezes the action for a beat after a clean hit.
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    if (this.shake > 0) this.shake--;

    // Round timer.
    this.timerFrames++;
    if (this.timerFrames >= 60) {
      this.timerFrames = 0;
      this.timer--;
      if (this.timer <= 0) {
        this.endRoundOnTime();
        return;
      }
    }

    const input1 = readPlayerInput(P1_BINDINGS);
    const input2 = readPlayerInput(P2_BINDINGS);
    this.p1.update(input1, this.p2, this.effects);
    this.p2.update(input2, this.p1, this.effects);

    // Body push: fighters cannot walk through each other.
    const overlap = (this.p1.width + this.p2.width) / 2 - 8 - Math.abs(this.p1.x - this.p2.x);
    if (overlap > 0 && this.p1.state !== 'ko' && this.p2.state !== 'ko') {
      const push = overlap / 2;
      const dir = this.p1.x < this.p2.x ? -1 : 1;
      this.p1.x += dir * push;
      this.p2.x -= dir * push;
    }

    // Resolve strikes.
    this.resolveStrike(this.p1, this.p2);
    this.resolveStrike(this.p2, this.p1);

    // Meter trickles up while fighting.
    this.p1.gainMeter(0.05);
    this.p2.gainMeter(0.05);

    this.updateParticles();
  }

  resolveStrike(attacker, defender) {
    if (attacker.hasHit || !attacker.moveIsActive() || defender.state === 'ko') return;
    const box = attacker.attackBox();
    if (!box) return;
    if (boxesOverlap(box, defender.bodyBox())) {
      attacker.hasHit = true;
      const result = defender.takeHit(attacker.move, attacker, this.effects);
      attacker.gainMeter(attacker.move.meterGain);
      // Hit-stop: heavy blows freeze longer, so the impact reads.
      this.hitstop = result.blocked ? 2 : attacker.move.damage >= 14 ? 7 : 4;
      if (attacker.move.damage >= 14) this.shake = 7;
      if (defender.hp <= 0) {
        this.endRound(attacker, defender, `${attacker.move.name} lands`);
      }
    }
  }

  // ---- drawing ------------------------------------------------------------------
  draw() {
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    drawStage(ctx, this.frame);
    if (this.state === 'title') {
      drawTitle(ctx, this, this.frame);
      ctx.restore();
      return;
    }
    drawFighter(ctx, this.p1, this.frame);
    drawFighter(ctx, this.p2, this.frame);
    drawParticles(ctx, this.particles);
    drawDamageNumbers(ctx, this.damageNumbers);
    drawHUD(ctx, this);
    if (this.banner) drawBanner(ctx, this.banner.text, this.banner.sub, this.banner.text === 'K.O.!');
    if (this.state === 'matchEnd') drawMatchEnd(ctx, this);
    ctx.restore();
  }
}

// ---- boot ----------------------------------------------------------------------

const game = new Game();
window.__duel = game; // play-test hook: state, fighters, timer, all readable live
installInput();

canvas.addEventListener('click', () => {
  if (game.state === 'title') game.startMatch();
  else if (game.state === 'matchEnd') game.startMatch();
});

// A staged screenshot (?shot=title|fight|special|ko) sets one frozen frame up,
// exactly like the starter's shots.json flow: the same code, one posed moment.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) stageShot(game, shot);

let last = performance.now();
function loop(now) {
  const dt = now - last;
  last = now;
  // Fixed 60 Hz steps, so a hit lands the same way on any machine.
  let steps = Math.min(3, Math.floor(dt / (1000 / 60)) || 1);
  while (steps-- > 0) game.update();
  game.draw();
  endFrameInput();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
