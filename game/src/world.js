// The match: two fighters, a timer, best-of-3 rounds, projectiles, hit
// resolution, and the events the loop turns into sound and banners. The world
// is pure simulation — no DOM, no audio here — so the screenshot stager can
// drive it with scripted inputs and get the same frame every time.

import { FIELD, MAX_HEALTH, PROJECTILE, ROUNDS_TO_WIN, ROUND_TIME, STEP } from './config.js';
import { activeHitbox, applyHit, createFighter, startMove, stepFighter } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_FIREBALL = 32;

const SPAWN_1 = 380;
const SPAWN_2 = FIELD.width - 380 - 64;

export function createWorld() {
  const world = {
    p1: createFighter(1, 'KORA', SPAWN_1, 1, '#ff6b35', '#c73e1d'),
    p2: createFighter(2, 'BRYN', SPAWN_2, -1, '#2ec4b6', '#1a7a72'),
    projectiles: [],
    effects: [],
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseTime: 0,
    winner: null,
    matchWinner: null,
    hitstop: 0,
    shake: 0,
    time: 0,
  };
  return world;
}

function resetPositions(world) {
  world.p1.x = SPAWN_1;
  world.p2.x = SPAWN_2;
  for (const f of [world.p1, world.p2]) {
    f.y = FIELD.groundY;
    f.vx = 0;
    f.vy = 0;
    f.state = 'idle';
    f.stateTime = 0;
    f.move = null;
    f.health = MAX_HEALTH;
    f.meter = Math.min(f.meter, 100);
    f.onGround = true;
    f.facing = f.id === 1 ? 1 : -1;
  }
  world.projectiles = [];
  world.timer = ROUND_TIME;
}

export function startMatch(world) {
  world.p1.roundsWon = 0;
  world.p2.roundsWon = 0;
  world.round = 1;
  world.matchWinner = null;
  world.winner = null;
  resetPositions(world);
  world.phase = 'intro';
  world.phaseTime = 0;
}

function endRound(world, winner) {
  world.winner = winner;
  winner.roundsWon += 1;
  world.phase = 'roundEnd';
  world.phaseTime = 0;
  world.projectiles = [];
  const loser = winner === world.p1 ? world.p2 : world.p1;
  loser.state = 'down';
  loser.stateTime = 0;
  loser.vx = 0;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    world.matchWinner = winner;
    world.phase = 'matchEnd';
  }
  return winner.roundsWon >= ROUNDS_TO_WIN ? EVENT_KO | EVENT_MATCH : EVENT_KO | EVENT_ROUND;
}

function bodyBox(f) {
  return { x: f.x, y: f.y - f.height, w: f.width, h: f.height };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnEffect(world, x, y, kind, text) {
  world.effects.push({ x, y, kind, text: text || '', life: kind === 'text' ? 0.9 : 0.35, max: kind === 'text' ? 0.9 : 0.35 });
}

/** One fixed step. `in1`/`in2` are {move, jump, block, dash, attacks[]} for each player. */
export function stepWorld(world, dt, in1, in2) {
  world.time += dt;
  let events = 0;

  // Hitstop freezes both fighters (but not the timer display).
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    for (const e of world.effects) e.life -= dt;
    world.effects = world.effects.filter((e) => e.life > 0);
    return events;
  }

  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 3);

  if (world.phase === 'intro') {
    world.phaseTime += dt;
    if (world.phaseTime >= 1.1) { world.phase = 'fight'; world.phaseTime = 0; events |= EVENT_ROUND; }
    return events;
  }
  if (world.phase === 'roundEnd') {
    world.phaseTime += dt;
    stepFighter(world.p1, dt, { move: 0, jump: false, block: false, dash: 0 });
    stepFighter(world.p2, dt, { move: 0, jump: false, block: false, dash: 0 });
    if (world.phaseTime >= 2.2) {
      world.round += 1;
      resetPositions(world);
      world.winner = null;
      world.phase = 'intro';
      world.phaseTime = 0;
    }
    return events;
  }
  if (world.phase === 'matchEnd') {
    world.phaseTime += dt;
    return events;
  }

  // Fight phase.
  world.timer -= dt;
  const p1 = world.p1;
  const p2 = world.p2;

  // Face each other.
  p1.facing = p1.x + p1.width / 2 < p2.x + p2.width / 2 ? 1 : -1;
  p2.facing = -p1.facing;

  // Attacks.
  for (const a of in1.attacks) {
    if (a === 'fireball') {
      if (startMove(p1, 'fireball')) {
        events |= EVENT_FIREBALL;
        world.projectiles.push({
          x: p1.x + (p1.facing > 0 ? p1.width : -PROJECTILE.width),
          y: p1.y - 110,
          vx: p1.facing * PROJECTILE.speed,
          owner: p1,
          life: 2.2,
        });
      }
    } else if (startMove(p1, a)) events |= 0;
  }
  for (const a of in2.attacks) {
    if (a === 'fireball') {
      if (startMove(p2, 'fireball')) {
        events |= EVENT_FIREBALL;
        world.projectiles.push({
          x: p2.x + (p2.facing > 0 ? p2.width : -PROJECTILE.width),
          y: p2.y - 110,
          vx: p2.facing * PROJECTILE.speed,
          owner: p2,
          life: 2.2,
        });
      }
    } else startMove(p2, a);
  }

  stepFighter(p1, dt, in1);
  stepFighter(p2, dt, in2);

  // Body collision: fighters cannot pass through each other.
  const b1 = bodyBox(p1);
  const b2 = bodyBox(p2);
  if (overlaps(b1, b2) && p1.onGround && p2.onGround) {
    const mid = (b1.x + b1.w / 2 + b2.x + b2.w / 2) / 2;
    if (p1.x < p2.x) { p1.x = Math.min(p1.x, mid - p1.width / 2 - 2); p2.x = Math.max(p2.x, mid + 2); }
    else { p2.x = Math.min(p2.x, mid - p2.width / 2 - 2); p1.x = Math.max(p1.x, mid + 2); }
  }

  // Melee hits.
  for (const [attacker, defender] of [[p1, p2], [p2, p1]]) {
    const hb = activeHitbox(attacker);
    if (!hb) continue;
    if (overlaps(hb, bodyBox(defender))) {
      attacker.moveHit = true;
      const result = applyHit(defender, hb.move, attacker);
      const hx = defender.x + defender.width / 2;
      const hy = defender.y - defender.height * 0.7;
      if (result === 'blocked') {
        events |= EVENT_BLOCK;
        spawnEffect(world, hx, hy, 'spark');
      } else {
        events |= EVENT_HIT;
        world.hitstop = hb.move.damage >= 13 ? 0.11 : 0.05;
        world.shake = hb.move.damage >= 13 ? 0.5 : 0.25;
        spawnEffect(world, hx, hy, 'spark');
        spawnEffect(world, hx, hy - 30, 'text', String(hb.move.damage));
        if (attacker.combo >= 2) spawnEffect(world, hx, hy - 64, 'text', `${attacker.combo} HITS`);
      }
    }
  }

  // Projectiles.
  for (const pr of world.projectiles) {
    pr.x += pr.vx * dt;
    pr.life -= dt;
    const target = pr.owner === p1 ? p2 : p1;
    const box = { x: pr.x, y: pr.y, w: PROJECTILE.width, h: PROJECTILE.height };
    if (overlaps(box, bodyBox(target))) {
      pr.life = 0;
      const result = applyHit(target, { damage: PROJECTILE.damage, hitstun: 0.3, blockstun: 0.2, knockback: 180 }, pr.owner);
      if (result === 'blocked') events |= EVENT_BLOCK;
      else {
        events |= EVENT_HIT;
        world.hitstop = 0.05;
        spawnEffect(world, target.x + target.width / 2, target.y - 100, 'spark');
        spawnEffect(world, target.x + target.width / 2, target.y - 130, 'text', String(PROJECTILE.damage));
      }
    }
    if (pr.x < -60 || pr.x > FIELD.width + 60) pr.life = 0;
  }
  world.projectiles = world.projectiles.filter((pr) => pr.life > 0);

  for (const e of world.effects) e.life -= dt;
  world.effects = world.effects.filter((e) => e.life > 0);

  // Round end: K.O. or time.
  if (p1.health <= 0 || p2.health <= 0) {
    const winner = p1.health > 0 ? p1 : p2.health > 0 ? p2 : (p1.health === p2.health ? null : p1);
    const w = winner || (p1.x < p2.x ? p1 : p2);
    events |= endRound(world, w);
  } else if (world.timer <= 0) {
    world.timer = 0;
    const winner = p1.health === p2.health ? null : (p1.health > p2.health ? p1 : p2);
    if (winner) events |= endRound(world, winner);
    else {
      // Draw round: replay it, nobody scores.
      world.phase = 'roundEnd';
      world.phaseTime = 0;
      world.winner = null;
      events |= EVENT_ROUND;
    }
  }
  return events;
}

export { STEP };
