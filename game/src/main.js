// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and match over. P2 can be a human or a CPU opponent (C toggles).
//
// ?shot=start|clash|fireball|ko (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { FIELD, RECORD_KEY, STEP } from './config.js';
import { createWorld, stepWorld, startMatch, EVENT_BLOCK, EVENT_FIREBALL, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND } from './world.js';
import { ACTION_CONFIRM, ACTION_CPU, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, currentButtons, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, currentButtons);

function readRecord() {
  try {
    return window.localStorage.getItem(RECORD_KEY) || '';
  } catch {
    return '';
  }
}

function saveRecord() {
  try {
    const wins = { KORA: 0, BRYN: 0 };
    const raw = window.localStorage.getItem(RECORD_KEY) || '';
    const m = raw.match(/KORA (\d+) · BRYN (\d+)/);
    if (m) { wins.KORA = Number(m[1]); wins.BRYN = Number(m[2]); }
    if (world.matchWinner) wins[world.matchWinner.name] += 1;
    window.localStorage.setItem(RECORD_KEY, `Match record — KORA ${wins.KORA} · BRYN ${wins.BRYN}`);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function recordText() {
  const raw = readRecord();
  return raw || '';
}

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.cpuMode, scene.record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  let screen = SCREEN_TITLE;
  let cpuMode = false;
  let accumulator = 0;
  let last = performance.now();
  let cpuTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    startMatch(world);
    screen = SCREEN_PLAY;
    announce('Round 1. Fight!');
  }

  /** P2's CPU brain: approach, attack in range, block sometimes, bolt from afar. */
  function cpuInput(dt) {
    cpuTimer -= dt;
    const me = world.p2;
    const other = world.p1;
    // World space: walk toward the other fighter, whichever way that is.
    const d = other.x - me.x;
    const out = { move: 0, jump: false, block: false, dash: 0, attacks: [] };
    if (world.phase !== 'fight' || cpuTimer > 0) return out;
    cpuTimer = 0.12;
    if (Math.abs(d) > 150) {
      out.move = d > 0 ? 1 : -1;
      if (Math.abs(d) > 380 && me.meter >= 25 && Math.random() < 0.4) out.attacks.push('fireball');
    } else if (Math.random() < 0.7) {
      out.attacks.push(['jab', 'kick', 'heavy', 'sweep'][Math.floor(Math.random() * 4)]);
    } else if (Math.random() < 0.35) {
      out.block = true;
    }
    if (other.state === 'attack' && Math.abs(d) < 200 && Math.random() < 0.3) out.block = true;
    return out;
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) {
      const heavy = world.shake >= 0.5;
      if (heavy) audio.hitHeavy();
      else audio.hitLight();
    }
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_FIREBALL) audio.fireball();
    if (events & EVENT_ROUND) audio.bell();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_MATCH) {
      audio.win();
      saveRecord();
      screen = SCREEN_OVER;
      const w = world.matchWinner;
      announce(w ? `${w.name} wins the match ${world.p1.roundsWon} to ${world.p2.roundsWon}.` : 'Draw.');
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CPU) {
      cpuMode = !cpuMode;
      announce(cpuMode ? 'P2 is now the CPU.' : 'Two players.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const in1 = {
          move: input.move(1),
          jump: input.jumpHeld(1),
          block: input.blockHeld(1),
          dash: input.takeDash(1),
          attacks: input.takeAttacks(1),
        };
        const in2 = cpuMode
          ? cpuInput(STEP)
          : {
              move: input.move(2),
              jump: input.jumpHeld(2),
              block: input.blockHeld(2),
              dash: input.takeDash(2),
              attacks: input.takeAttacks(2),
            };
        const events = stepWorld(world, STEP, in1, in2);
        handleEvents(events);
        if (world.phase === 'intro' && world.phaseTime === 0) announce(`Round ${world.round}. Fight!`);
      }
    } else if (screen === SCREEN_TITLE) {
      world.time += elapsed;
    }
    renderer.draw(world, screen, cpuMode, recordText());
    requestAnimationFrame(frame);
  }

  announce('Ashfall Duel. Press Space or click to fight.');
  requestAnimationFrame(frame);
}
