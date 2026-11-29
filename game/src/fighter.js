// One fighter: position, velocity, health, meter, rounds won, and the state
// machine that runs its moves. A fighter is idle, walking, jumping, blocking,
// attacking (startup -> active -> recover), hit, or down. Facing is always
// toward the opponent; attacks only land in front, inside the move's range.

import { FIELD, FIGHTER, MOVES, PROJECTILE } from './config.js';

export function createFighter(id, name, x, facing, color, dark) {
  return {
    id,
    name,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    color,
    dark,
    width: FIGHTER.width,
    height: FIGHTER.height,
    health: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateTime: 0,
    move: null,
    moveHit: false,
    blocking: false,
    crouching: false,
    onGround: true,
    dashTime: 0,
    dashDir: 0,
    fireballCooldown: 0,
    combo: 0,
    comboTimer: 0,
    walkPhase: 0,
  };
}

/** Start a move if the fighter can act; returns true when it started. */
export function startMove(f, moveKey) {
  if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'block') return false;
  if (moveKey === 'fireball') {
    if (f.meter < PROJECTILE.meterCost || f.fireballCooldown > 0) return false;
    f.meter -= PROJECTILE.meterCost;
    f.fireballCooldown = PROJECTILE.cooldown;
    f.state = 'attack';
    f.move = 'fireball';
    f.stateTime = 0;
    f.moveHit = false;
    return true;
  }
  const move = MOVES[moveKey];
  if (!move) return false;
  f.state = 'attack';
  f.move = moveKey;
  f.stateTime = 0;
  f.moveHit = false;
  f.vx = 0;
  return true;
}

/** The move's hitbox this instant, or null when it is not in its active window. */
export function activeHitbox(f) {
  if (f.state !== 'attack' || !f.move || f.move === 'fireball' || f.moveHit) return null;
  const move = MOVES[f.move];
  if (f.stateTime < move.startup || f.stateTime > move.startup + move.active) return null;
  const front = f.x + (f.facing > 0 ? f.width : 0);
  return {
    x: f.facing > 0 ? front : front - move.range,
    y: f.y - f.height - 10,
    w: move.range,
    h: f.height * (f.move === 'sweep' ? 0.45 : 0.8),
    move,
  };
}

/** Apply a hit to a fighter. Returns 'hit' or 'blocked'. */
export function applyHit(defender, move, attacker) {
  if (defender.blocking && defender.onGround && defender.facing === -attacker.facing) {
    defender.health = Math.max(0, defender.health - 1);
    defender.state = 'blockstun';
    defender.stateTime = 0;
    defender.blockstun = move.blockstun;
    defender.vx = attacker.facing * 80;
    return 'blocked';
  }
  defender.health = Math.max(0, defender.health - move.damage);
  defender.state = 'hit';
  defender.stateTime = 0;
  defender.hitstun = move.hitstun;
  defender.vx = attacker.facing * move.knockback;
  if (!defender.onGround) defender.vy = -220;
  attacker.combo += 1;
  attacker.comboTimer = 1.6;
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  return 'hit';
}

/** Advance one fighter one fixed step, given its held inputs. */
export function stepFighter(f, dt, input) {
  f.stateTime += dt;
  if (f.fireballCooldown > 0) f.fireballCooldown -= dt;
  if (f.comboTimer > 0) {
    f.comboTimer -= dt;
    if (f.comboTimer <= 0) f.combo = 0;
  }
  if (f.dashTime > 0) {
    f.dashTime -= dt;
    f.vx = f.dashDir * FIGHTER.dashSpeed;
    if (f.dashTime <= 0) {
      f.vx = 0;
      if (f.state === 'dash') { f.state = 'idle'; f.stateTime = 0; }
    }
  } else if (f.state === 'dash') {
    f.state = 'idle';
    f.stateTime = 0;
  }

  switch (f.state) {
    case 'attack': {
      const move = f.move === 'fireball' ? null : MOVES[f.move];
      const total = f.move === 'fireball' ? 0.38 : move.startup + move.active + move.recover;
      if (f.stateTime >= total) {
        f.state = 'idle';
        f.move = null;
        f.stateTime = 0;
      }
      break;
    }
    case 'hit': {
      if (f.stateTime >= (f.hitstun || 0.2)) {
        f.state = 'idle';
        f.stateTime = 0;
      }
      break;
    }
    case 'blockstun': {
      if (f.stateTime >= (f.blockstun || 0.15)) {
        f.state = 'idle';
        f.stateTime = 0;
      }
      break;
    }
    case 'down': {
      if (f.stateTime >= 1.1) {
        f.state = 'idle';
        f.stateTime = 0;
      }
      break;
    }
    default: {
      // Idle / walk / block: steer from input.
      const dir = input.move;
      f.blocking = input.block && f.onGround;
      f.crouching = input.block && f.onGround;
      if (f.blocking) {
        f.state = 'block';
        f.vx = 0;
      } else if (dir !== 0) {
        f.state = 'walk';
        f.vx = dir * FIGHTER.walkSpeed;
        f.walkPhase += dt * 12;
      } else {
        f.state = 'idle';
        f.vx = 0;
      }
      if (input.jump && f.onGround) {
        f.vy = -FIGHTER.jumpSpeed;
        f.onGround = false;
        f.state = 'jump';
      }
      if (input.dash !== 0 && f.onGround && f.dashTime <= 0) {
        f.dashDir = input.dash;
        f.dashTime = FIGHTER.dashTime;
        f.state = 'dash';
      }
      break;
    }
  }

  // Gravity and ground.
  if (!f.onGround) {
    f.vy += FIGHTER.gravity * dt;
    if (f.state === 'jump' && f.vy > 0) f.state = 'fall';
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= FIELD.groundY) {
    f.y = FIELD.groundY;
    f.vy = 0;
    if (!f.onGround) {
      f.onGround = true;
      if (f.state === 'jump' || f.state === 'fall') { f.state = 'idle'; f.stateTime = 0; }
    }
  }
  // Walls: fighters stay inside the arena.
  const minX = 40;
  const maxX = FIELD.width - 40 - f.width;
  if (f.x < minX) { f.x = minX; f.vx = Math.max(0, f.vx); }
  if (f.x > maxX) { f.x = maxX; f.vx = Math.min(0, f.vx); }
}
