// The screenshot scenes behind ?shot=start|clash|fireball|ko. Each one plays the
// real rules forward from a fresh match with scripted inputs (the same calls the
// live loop makes), so the frame is what a short game really looks like and the
// same seed always gives the same frame.

import { STEP } from './config.js';
import { stepWorld, startMatch, EVENT_HIT, EVENT_KO } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function rng(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gap(world) {
  return (world.p2.x + 32) - (world.p1.x + 32);
}

/** Scripted inputs for one player: walk toward the other, attack in range. */
function scripted(world, player, random, aggressive) {
  const me = player === 1 ? world.p1 : world.p2;
  const other = player === 1 ? world.p2 : world.p1;
  // World space: walk toward the other fighter, whichever way that is.
  const d = other.x - me.x;
  const attacks = [];
  let move = 0;
  if (Math.abs(d) > 120) move = d > 0 ? 1 : -1;
  else if (random() < 0.5) attacks.push(['jab', 'kick', 'heavy', 'sweep'][Math.floor(random() * 4)]);
  if (aggressive && Math.abs(d) > 300 && me.meter >= 25 && random() < 0.3) attacks.push('fireball');
  return { move, jump: false, block: random() < 0.04, dash: 0, attacks };
}

function idleInput() {
  return { move: 0, jump: false, block: false, dash: 0, attacks: [] };
}

/** Step the world with scripted inputs until `until` returns true or `limit` steps pass. */
function runUntil(world, limit, until, random) {
  for (let i = 0; i < limit; i += 1) {
    const events = stepWorld(world, STEP, scripted(world, 1, random, true), scripted(world, 2, random, false));
    if (until(events, i)) return i;
  }
  return limit;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen. clash: mid-fight, just after a heavy hit lands.
 * fireball: a bolt mid-flight toward Bryn. ko: the K.O. banner, Kora standing.
 */
export function stageShot(name, world) {
  const random = rng(20261129);
  startMatch(world);
  if (name === 'start') {
    return { screen: SCREEN_TITLE, cpuMode: false, record: '' };
  }
  if (name === 'fireball') {
    // Walk Kora back to range, throw a bolt, freeze it mid-flight.
    runUntil(world, 60 * 8, () => world.phase === 'fight', random);
    world.p1.x = 300;
    world.p2.x = 900;
    world.p1.meter = 100;
    stepWorld(world, STEP, { move: 0, jump: false, block: false, dash: 0, attacks: ['fireball'] }, idleInput());
    for (let i = 0; i < 24; i += 1) stepWorld(world, STEP, idleInput(), idleInput());
    return { screen: SCREEN_PLAY, cpuMode: false, record: '' };
  }
  if (name === 'ko') {
    // Kora already holds one round; Bryn is one jab from losing the match.
    world.p1.roundsWon = 1;
    world.p2.health = 6;
    runUntil(world, 60 * 12, (events) => (events & EVENT_KO) !== 0, random);
    // Let the K.O. banner settle for a beat.
    for (let i = 0; i < 20; i += 1) stepWorld(world, STEP, idleInput(), idleInput());
    return { screen: SCREEN_PLAY, cpuMode: false, record: '' };
  }
  // clash (default): fight until a heavy hit lands, then hold the frame.
  runUntil(world, 60 * 8, () => world.phase === 'fight', random);
  runUntil(world, 60 * 20, (events) => (events & EVENT_HIT) !== 0, random);
  for (let i = 0; i < 4; i += 1) stepWorld(world, STEP, idleInput(), idleInput());
  return { screen: SCREEN_PLAY, cpuMode: false, record: '' };
}
