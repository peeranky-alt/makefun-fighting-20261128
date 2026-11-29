// fighter.js — one fighter: its body, its state machine and what a hit does to it.
// One file, one job: a fighter that can walk, jump, block, strike, reel and fall.

import { GRAVITY, GROUND_Y, MAX_HP, MAX_METER } from './config.js';

export const FIGHTER_STATES = ['idle', 'walk', 'jump', 'attack', 'block', 'hit', 'ko', 'win'];

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrames = 0;
    this.move = null; // the move definition currently being performed
    this.moveFrames = 0;
    this.hasHit = false; // this swing already connected once
    this.roundsWon = 0;
    this.onGround = true;
    this.walkCycle = 0;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get name() { return this.def.name; }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrames = 0;
    this.move = null;
    this.moveFrames = 0;
    this.hasHit = false;
    this.onGround = true;
  }

  get blocking() {
    return this.state === 'block';
  }

  // The frames where the move can actually connect.
  moveIsActive() {
    if (!this.move) return false;
    return this.moveFrames >= this.move.startup && this.moveFrames < this.move.startup + this.move.active;
  }

  startMove(move) {
    this.move = move;
    this.moveFrames = 0;
    this.hasHit = false;
    this.state = 'attack';
    this.stateFrames = 0;
    this.vx = 0;
  }

  takeHit(move, attacker, effects) {
    // A block that faces the attacker turns a blow into chip damage and a little meter.
    if (this.blocking && Math.sign(attacker.x - this.x) === this.facing) {
      this.hp = Math.max(0, this.hp - 1);
      this.meter = Math.min(MAX_METER, this.meter + 6);
      this.vx = Math.sign(this.x - attacker.x) * 2;
      effects.spark(this.x + this.facing * this.width * 0.5, this.y - this.height * 0.6, 5, '#93c5fd', true);
      effects.sound('block');
      return { blocked: true, damage: 1 };
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.meter = Math.min(MAX_METER, this.meter + 10);
    this.state = 'hit';
    this.stateFrames = 0;
    this.move = null;
    this.vx = Math.sign(this.x - attacker.x) * move.knock;
    this.vy = 0;
    effects.spark(this.x + this.facing * this.width * 0.4, this.y - this.height * 0.65, move.damage >= 14 ? 16 : 10, move.damage >= 14 ? '#fde047' : '#fb923c', false);
    effects.damageNumber(this.x, this.y - this.height - 18, move.damage, move.damage >= 14);
    effects.sound(move.damage >= 14 ? 'heavy' : 'hit');
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrames = 0;
      this.vx = Math.sign(this.x - attacker.x) * 4;
    }
    return { blocked: false, damage: move.damage };
  }

  update(input, foe, effects) {
    this.stateFrames++;
    if (this.move) this.moveFrames++;

    // Gravity and the floor.
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateFrames = 0;
          effects.dust(this.x, GROUND_Y);
        }
      }
    }

    // Friction and the stage walls.
    this.x += this.vx;
    this.vx *= 0.82;
    if (Math.abs(this.vx) < 0.1) this.vx = 0;
    this.x = Math.max(40, Math.min(984, this.x));

    // Always face the foe while standing.
    if (this.state !== 'ko' && this.state !== 'win') {
      this.facing = foe.x >= this.x ? 1 : -1;
    }

    if (this.state === 'ko' || this.state === 'win') return;

    if (this.state === 'attack') {
      // The strike ends when its recovery runs out.
      if (this.moveFrames >= this.move.startup + this.move.active + this.move.recovery) {
        this.move = null;
        this.state = 'idle';
        this.stateFrames = 0;
      }
      return;
    }

    if (this.state === 'hit') {
      // A reel lasts 10 frames for a light hit, 16 for a heavy one.
      const reel = this.stateFrames >= 12;
      if (reel) {
        this.state = 'idle';
        this.stateFrames = 0;
      }
      return;
    }

    // Standing: walk, jump, block, or start a move.
    if (input.block && this.onGround) {
      if (this.state !== 'block') {
        this.state = 'block';
        this.stateFrames = 0;
      }
      this.vx = 0;
      return;
    }
    if (this.state === 'block' && !input.block) {
      this.state = 'idle';
      this.stateFrames = 0;
    }

    if (input.jump && this.onGround) {
      this.vy = this.def.jumpVel;
      this.onGround = false;
      this.state = 'jump';
      this.stateFrames = 0;
      effects.dust(this.x, GROUND_Y);
      return;
    }

    if (this.onGround) {
      if (input.jab) { this.startMove(this.def.moves.jab); return; }
      if (input.kick) { this.startMove(this.def.moves.kick); return; }
      if (input.special && this.meter >= this.def.moves.special.meterCost) {
        this.meter -= this.def.moves.special.meterCost;
        this.startMove(this.def.moves.special);
        // A special lunges forward as it comes out.
        this.vx = this.facing * 5;
        effects.sound('special');
        return;
      }
      if (input.move !== 0) {
        this.state = 'walk';
        this.walkCycle += 0.25;
        this.vx = input.move * this.def.walkSpeed;
      } else if (this.state === 'walk') {
        this.state = 'idle';
        this.stateFrames = 0;
        this.vx = 0;
      }
    } else if (this.state !== 'jump') {
      this.state = 'jump';
    }
  }

  // The live hit box of the current swing, or null when no hit is live.
  attackBox() {
    if (!this.moveIsActive()) return null;
    const reach = this.move.range;
    const front = this.x + this.facing * (this.width / 2);
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - this.height * 0.9,
      w: reach,
      h: this.height * 0.85,
    };
  }

  // Body box, for being hit.
  bodyBox() {
    return { x: this.x - this.width / 2, y: this.y - this.height, w: this.width, h: this.height };
  }

  gainMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
