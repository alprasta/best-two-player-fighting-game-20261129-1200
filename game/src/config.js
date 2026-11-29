// Ashfall Duel — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. A round is a fight on a
// lantern-lit rooftop: two fighters, health bars, a 60-second timer, best of 3.

export const FIELD = { width: 1280, height: 720, groundY: 628 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;

export const FIGHTER = {
  width: 64,
  height: 150,
  walkSpeed: 300,
  dashSpeed: 720,
  dashTime: 0.16,
  jumpSpeed: 980,
  gravity: 2600,
  // Frames of hitstop (both fighters freeze) on a landed hit, by move weight.
  hitstopLight: 0.05,
  hitstopHeavy: 0.11,
};

export const PROJECTILE = {
  width: 34,
  height: 26,
  speed: 620,
  damage: 9,
  meterCost: 25,
  cooldown: 1.1,
};

/**
 * The moveset. range is the reach in front of the fighter's centre, in pixels;
 * startup/active/recover are seconds; damage is health lost; meter is meter gained
 * on hit. blockstun is how long the defender is stuck after blocking the move.
 */
export const MOVES = {
  jab: { name: 'Jab', range: 92, damage: 5, startup: 0.07, active: 0.06, recover: 0.12, hitstun: 0.22, blockstun: 0.14, knockback: 60, meter: 8 },
  kick: { name: 'Kick', range: 118, damage: 8, startup: 0.11, active: 0.07, recover: 0.18, hitstun: 0.30, blockstun: 0.18, knockback: 140, meter: 11 },
  heavy: { name: 'Heavy Slash', range: 148, damage: 13, startup: 0.20, active: 0.08, recover: 0.30, hitstun: 0.42, blockstun: 0.26, knockback: 320, meter: 16 },
  sweep: { name: 'Sweep', range: 128, damage: 7, startup: 0.14, active: 0.07, recover: 0.24, hitstun: 0.34, blockstun: 0.20, knockback: 200, meter: 10 },
};

/** P2's CPU brain: how it picks a move, in seconds. */
export const CPU = {
  think: 0.12,
  attackRange: 150,
  projectileRange: 420,
  blockChance: 0.35,
  jumpChance: 0.12,
};

export const PALETTE = {
  skyTop: '#1a1030',
  skyMid: '#3a1c40',
  skyLow: '#7a3040',
  ground: '#241a20',
  groundTop: '#3a2a2c',
  roof: '#171017',
  lantern: '#ffb347',
  ember: '#ff6b35',
  emberDark: '#c73e1d',
  gale: '#2ec4b6',
  galeDark: '#1a7a72',
  panel: '#17101c',
  text: '#f5ead9',
  muted: '#b8a58f',
  health: '#ffd166',
  healthLow: '#ef476f',
  meter: '#7bd389',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ashfall-duel.record';
