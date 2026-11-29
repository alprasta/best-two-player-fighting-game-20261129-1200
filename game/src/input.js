// Keyboard and pointer input for two players on one keyboard, plus on-screen
// buttons so the game is also playable with a mouse. Held keys give movement and
// block; attack presses are queued one-shot, so a press between two frames is
// never lost and never counted twice. Double-tapping a direction dashes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_CPU = 8;

// P1: A/D move, W jump, S block, F jab, G kick, H heavy, V sweep, B fireball.
const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_ATTACKS = { KeyF: 'jab', KeyG: 'kick', KeyH: 'heavy', KeyV: 'sweep', KeyB: 'fireball' };
// P2: arrows move/jump/block, , . / attacks, ' fireball.
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_ATTACKS = { Comma: 'jab', Period: 'kick', Slash: 'heavy', Semicolon: 'sweep', Quote: 'fireball' };

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const CPU_TOGGLE = new Set(['KeyC']);

/**
 * `buttons` is a function the renderer fills each frame with the on-screen
 * touch buttons: [{id, x, y, w, h, player, move}]. pointerdown on one queues
 * that move for that player, and a tap on the centre starts the match.
 */
export function createInput(target, buttons) {
  const held = new Set();
  const queue1 = [];
  const queue2 = [];
  let actions = 0;
  // Last tap time per direction, per player, for double-tap dash.
  const lastTap = { p1left: 0, p1right: 0, p2left: 0, p2right: 0 };
  const dash = { p1: 0, p2: 0 };

  function noteDirection(player, dir) {
    const now = performance.now();
    const key = player === 1 ? (dir < 0 ? 'p1left' : 'p1right') : (dir < 0 ? 'p2left' : 'p2right');
    if (now - lastTap[key] < 260) dash[player === 1 ? 'p1' : 'p2'] = dir;
    lastTap[key] = now;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) { event.preventDefault(); return; }
    const code = event.code;
    if (CONFIRM.has(code)) { actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if (PAUSE.has(code)) { actions |= ACTION_PAUSE; event.preventDefault(); return; }
    if (MUTE.has(code)) { actions |= ACTION_MUTE; return; }
    if (CPU_TOGGLE.has(code)) { actions |= ACTION_CPU; return; }
    if (P1_ATTACKS[code]) { queue1.push(P1_ATTACKS[code]); event.preventDefault(); return; }
    if (P2_ATTACKS[code]) { queue2.push(P2_ATTACKS[code]); event.preventDefault(); return; }
    if (P1_LEFT.has(code) || P1_RIGHT.has(code) || P1_JUMP.has(code) || P1_BLOCK.has(code)) {
      held.add(code);
      if (P1_LEFT.has(code)) noteDirection(1, -1);
      if (P1_RIGHT.has(code)) noteDirection(1, 1);
      event.preventDefault();
      return;
    }
    if (P2_LEFT.has(code) || P2_RIGHT.has(code) || P2_JUMP.has(code) || P2_BLOCK.has(code)) {
      held.add(code);
      if (P2_LEFT.has(code)) noteDirection(2, -1);
      if (P2_RIGHT.has(code)) noteDirection(2, 1);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => { held.clear(); });

  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (target.width / rect.width);
    const y = (event.clientY - rect.top) * (target.height / rect.height);
    const list = buttons();
    for (const b of list) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.move === 'confirm') actions |= ACTION_CONFIRM;
        else if (b.player === 1) queue1.push(b.move);
        else queue2.push(b.move);
        return;
      }
    }
    actions |= ACTION_CONFIRM;
  });

  function dir(player) {
    const left = player === 1 ? P1_LEFT : P2_LEFT;
    const right = player === 1 ? P1_RIGHT : P2_RIGHT;
    let d = 0;
    for (const c of left) if (held.has(c)) d -= 1;
    for (const c of right) if (held.has(c)) d += 1;
    return Math.max(-1, Math.min(1, d));
  }

  return {
    /** Held movement for a player: -1 left, 1 right, 0 none. */
    move(player) { return dir(player); },
    jumpHeld(player) {
      const set = player === 1 ? P1_JUMP : P2_JUMP;
      for (const c of set) if (held.has(c)) return true;
      return false;
    },
    blockHeld(player) {
      const set = player === 1 ? P1_BLOCK : P2_BLOCK;
      for (const c of set) if (held.has(c)) return true;
      return false;
    },
    /** Queued attack presses for a player, oldest first; drains the queue. */
    takeAttacks(player) {
      const q = player === 1 ? queue1 : queue2;
      const out = q.splice(0, q.length);
      return out;
    },
    /** A double-tap dash direction for a player, or 0; drains it. */
    takeDash(player) {
      const key = player === 1 ? 'p1' : 'p2';
      const d = dash[key];
      dash[key] = 0;
      return d;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
