// config.js — every number that tunes Ashfall Duel: the stage, the fighters, the moves.
// One file, one job: hold the tuning so the rest of the game reads like a rulebook.

export const VIEW_W = 1024;
export const VIEW_H = 640;
export const GROUND_Y = 520;
export const GRAVITY = 0.9;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;

// A move is a promise the player can learn: reach, speed and cost, all visible in play.
// startup = frames before the hit lands, active = frames the hit is live,
// recovery = frames you stand open afterwards, damage, knock = pushback in pixels.
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'the Fox of Cinders',
    color: '#ff7a1a',
    dark: '#b45309',
    light: '#fdba74',
    accent: '#fde047',
    width: 58,
    height: 132,
    walkSpeed: 4.8,
    jumpVel: -15.5,
    moves: {
      jab: { key: 'jab', name: 'Ember Jab', range: 64, startup: 4, active: 3, recovery: 8, damage: 5, knock: 3, meterGain: 9 },
      kick: { key: 'kick', name: 'Tail Sweep', range: 88, startup: 8, active: 4, recovery: 14, damage: 9, knock: 6, meterGain: 13 },
      special: { key: 'special', name: 'Flame Lash', range: 155, startup: 12, active: 5, recovery: 22, damage: 16, knock: 11, meterGain: 0, meterCost: 50 },
    },
  },
  boulder: {
    id: 'boulder',
    name: 'BOULDER',
    title: 'the Ox of the Mountain',
    color: '#7d8aa5',
    dark: '#475569',
    light: '#cbd5e1',
    accent: '#38bdf8',
    width: 78,
    height: 148,
    walkSpeed: 3.4,
    jumpVel: -14,
    moves: {
      jab: { key: 'jab', name: 'Stone Jab', range: 56, startup: 6, active: 3, recovery: 10, damage: 7, knock: 4, meterGain: 9 },
      kick: { key: 'kick', name: 'Hammer Slam', range: 70, startup: 12, active: 5, recovery: 20, damage: 14, knock: 9, meterGain: 14 },
      special: { key: 'special', name: 'Quake Slam', range: 96, startup: 16, active: 6, recovery: 26, damage: 20, knock: 13, meterGain: 0, meterCost: 50 },
    },
  },
};
