// Canvas rendering: a lantern-lit rooftop at dusk, two stylised fighters drawn
// from their state (walk cycle, attack poses, block, hit, down), health and
// meter bars, the round timer, banners, and on-screen touch buttons. The canvas
// is a fixed 1280x720 logical area scaled to the window.

import { FIELD, MAX_HEALTH, MAX_METER, PALETTE, FONT, PROJECTILE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** On-screen buttons, rebuilt every frame for the input layer's hit-testing. */
let buttons = [];
export function currentButtons() { return buttons; }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function scale() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const s = Math.max(w / FIELD.width, h / FIELD.height);
    canvas.width = Math.round(FIELD.width * s * dpr) / dpr;
    canvas.height = Math.round(FIELD.height * s * dpr) / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return s;
  }

  function drawBackground(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(0.85, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Moon, clear of the health bars.
    ctx.fillStyle = '#f5ead9';
    ctx.beginPath();
    ctx.arc(1080, 150, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(245,234,217,0.25)';
    ctx.beginPath();
    ctx.arc(1068, 140, 30, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 173 + t * (12 + (i % 5) * 6)) % FIELD.width;
      const y = (i * 97 + t * 18) % 560 + 40;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,179,71,0.7)' : 'rgba(255,107,53,0.5)';
      ctx.fillRect(x, y, 3, 3);
    }
    // Rooftop silhouettes, low enough that the fighters stand against the sky.
    ctx.fillStyle = PALETTE.roof;
    const roofs = [[0, 520, 240, 140], [220, 560, 280, 100], [1000, 540, 280, 120], [780, 580, 240, 80]];
    for (const [x, y, w, h] of roofs) ctx.fillRect(x, y, w, h);
    // A few lit windows in the silhouettes.
    ctx.fillStyle = 'rgba(255,179,71,0.55)';
    const windows = [[40, 550, 14, 18], [90, 590, 14, 18], [260, 590, 14, 18], [1040, 570, 14, 18], [1100, 610, 14, 18], [820, 610, 14, 18]];
    for (const [x, y, w, h] of windows) ctx.fillRect(x, y, w, h);
    // Paper lanterns strung across the arena.
    ctx.strokeStyle = '#5a3a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(60, 150);
    ctx.quadraticCurveTo(640, 260, 1220, 150);
    ctx.stroke();
    for (let i = 0; i < 7; i += 1) {
      const u = i / 6;
      const x = 60 + u * 1160;
      const y = 150 + Math.sin(u * Math.PI) * 55 + (1 - Math.abs(u - 0.5) * 2) * 0;
      const sway = Math.sin(t * 1.4 + i * 1.7) * 4;
      const glow = ctx.createRadialGradient(x + sway, y + 14, 4, x + sway, y + 14, 60);
      glow.addColorStop(0, 'rgba(255,179,71,0.5)');
      glow.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x + sway - 60, y - 46, 120, 120);
      ctx.fillStyle = PALETTE.lantern;
      ctx.beginPath();
      ctx.ellipse(x + sway, y + 14, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c73e1d';
      ctx.fillRect(x + sway - 15, y + 6, 30, 3);
      ctx.fillRect(x + sway - 15, y + 20, 30, 3);
    }
    // The fighting roof.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 20; x < FIELD.width; x += 90) ctx.fillRect(x, FIELD.groundY + 22, 52, 4);
    ctx.strokeStyle = 'rgba(255,179,71,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, FIELD.groundY);
    ctx.lineTo(1240, FIELD.groundY);
    ctx.stroke();
  }

  function drawFighter(f, t) {
    const cx = f.x + f.width / 2;
    const feet = f.y;
    const h = f.height;
    // Down: lying flat — the whole pose, drawn instead of the standing one.
    if (f.state === 'down') {
      ctx.save();
      ctx.translate(cx, feet);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 56, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = f.color;
      ctx.fillRect(-58, -18, 116, 18);
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath();
      ctx.arc(-64, -10, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.font = '600 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(245,234,217,0.85)';
      ctx.fillText(f.name, cx, feet - h - 18);
      return;
    }
    const crouch = f.crouching || f.move === 'sweep';
    const squash = crouch ? 0.72 : 1;
    const lean = f.state === 'walk' ? f.facing * 0.12 : f.state === 'hit' ? -f.facing * 0.25 : 0;
    const attackLean = f.state === 'attack' ? f.facing * (f.move === 'heavy' ? 0.35 : f.move === 'kick' ? 0.25 : 0.12) : 0;
    ctx.save();
    ctx.translate(cx, feet);
    ctx.rotate(lean + attackLean);
    ctx.scale(1, squash);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(t * 2 + f.id) * 1.5;
    const air = f.onGround ? 0 : -26;
    // Legs.
    ctx.strokeStyle = '#241a20';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    ctx.beginPath();
    ctx.moveTo(0, -52 + bob);
    ctx.lineTo(-12 + step, 0);
    ctx.moveTo(0, -52 + bob);
    ctx.lineTo(12 - step, 0);
    ctx.stroke();
    // Body: gi top in the fighter's colour.
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(-20, -52 + bob);
    ctx.lineTo(20, -52 + bob);
    ctx.lineTo(16, -108 + bob + air);
    ctx.lineTo(-16, -108 + bob + air);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = f.dark;
    ctx.fillRect(-20, -58 + bob, 40, 7);
    // Belt.
    ctx.fillStyle = '#f5ead9';
    ctx.fillRect(-21, -56 + bob, 42, 6);
    // Head with headband.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(0, -126 + bob + air, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.dark;
    ctx.fillRect(-18, -140 + bob + air, 36, 7);
    ctx.fillStyle = f.color;
    ctx.fillRect(-18 + f.facing * 10, -140 + bob + air, 22, 4);
    // Arms: pose by state.
    ctx.strokeStyle = '#e8b98a';
    ctx.lineWidth = 11;
    const reach = f.state === 'attack' ? 46 : 14;
    const armY = -96 + bob + air;
    ctx.beginPath();
    ctx.moveTo(f.facing * 8, armY);
    ctx.lineTo(f.facing * (10 + reach), armY - (f.move === 'jab' ? 2 : f.move === 'kick' ? 10 : 0));
    ctx.moveTo(-f.facing * 8, armY + 4);
    ctx.lineTo(-f.facing * 16, armY + 18);
    ctx.stroke();
    // Attack limb: extended leg for kicks, fist glow for heavy.
    if (f.state === 'attack' && (f.move === 'kick' || f.move === 'sweep')) {
      ctx.strokeStyle = '#241a20';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(0, -52 + bob);
      ctx.lineTo(f.facing * 62, -52 + bob - (f.move === 'sweep' ? 26 : 8));
      ctx.stroke();
    }
    if (f.state === 'attack' && f.move === 'heavy') {
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(f.facing * 46, -96 + bob, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (f.state === 'attack' && f.move === 'fireball') {
      const glow = ctx.createRadialGradient(f.facing * 40, -96 + bob, 2, f.facing * 40, -96 + bob, 26);
      glow.addColorStop(0, 'rgba(255,255,255,0.9)');
      glow.addColorStop(0.4, f.color);
      glow.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.facing * 40, -96 + bob, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    // Block guard.
    if (f.state === 'block' || f.state === 'blockstun') {
      ctx.strokeStyle = 'rgba(245,234,217,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.facing * 26, -92 + bob, 26, -1.2, 1.2);
      ctx.stroke();
    }
    // Hit flash.
    if (f.state === 'hit') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(0, -90 + bob, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Name tag.
    ctx.font = '600 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(245,234,217,0.85)';
    ctx.fillText(f.name, cx, feet - h - 18);
  }

  function drawBar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a2a2c';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    ctx.fillStyle = color;
    if (flip) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x, y, w, 3);
  }

  function drawHud(world) {
    const p1 = world.p1;
    const p2 = world.p2;
    ctx.textAlign = 'left';
    ctx.font = '700 15px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('P1 · ' + p1.name, 40, 34);
    ctx.textAlign = 'right';
    ctx.fillText(p2.name + ' · P2', FIELD.width - 40, 34);
    const low1 = p1.health <= 25;
    const low2 = p2.health <= 25;
    drawBar(40, 44, 480, 22, p1.health / MAX_HEALTH, low1 ? PALETTE.healthLow : PALETTE.health, false);
    drawBar(FIELD.width - 520, 44, 480, 22, p2.health / MAX_HEALTH, low2 ? PALETTE.healthLow : PALETTE.health, true);
    // Meter bars.
    drawBar(40, 72, 240, 9, p1.meter / MAX_METER, PALETTE.meter, false);
    drawBar(FIELD.width - 280, 72, 240, 9, p2.meter / MAX_METER, PALETTE.meter, true);
    ctx.font = '600 11px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText('SUPER', 40, 94);
    ctx.textAlign = 'right';
    ctx.fillText('SUPER', FIELD.width - 40, 94);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < p1.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(52 + i * 22, 110, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < p2.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(FIELD.width - 52 - i * 22, 110, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.textAlign = 'center';
    ctx.font = '800 44px ' + FONT;
    ctx.fillStyle = world.timer <= 10 && world.phase === 'fight' ? '#ef476f' : PALETTE.text;
    ctx.fillText(String(Math.ceil(world.timer)), FIELD.width / 2, 78);
    ctx.font = '600 12px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('ROUND ' + world.round + ' / 3', FIELD.width / 2, 100);
  }

  function drawProjectiles(world) {
    for (const pr of world.projectiles) {
      const grad = ctx.createRadialGradient(pr.x + 17, pr.y + 13, 2, pr.x + 17, pr.y + 13, 30);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.35, pr.owner.color);
      grad.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pr.x + 17, pr.y + 13, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(pr.x + 17, pr.y + 13, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawEffects(world) {
    for (const e of world.effects) {
      const a = Math.max(0, e.life / e.max);
      if (e.kind === 'spark') {
        ctx.strokeStyle = `rgba(255,209,102,${a})`;
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * Math.PI * 2 + e.life;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(ang) * 26 * (1 - a + 0.4), e.y + Math.sin(ang) * 26 * (1 - a + 0.4));
          ctx.stroke();
        }
      } else if (e.kind === 'text') {
        ctx.font = '800 26px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255,209,102,${a})`;
        ctx.fillText(e.text, e.x, e.y - (e.max - e.life) * 40);
      }
    }
  }

  function banner(text, sub, color) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,6,12,0.55)';
    ctx.fillRect(0, 250, FIELD.width, 150);
    ctx.font = '900 84px ' + FONT;
    ctx.fillStyle = color || '#ffd166';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(text, FIELD.width / 2, 330);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.font = '600 22px ' + FONT;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(sub, FIELD.width / 2, 372);
    }
  }

  function drawTouchButtons(world) {
    buttons = [];
    if (world.phase !== 'fight' && world.phase !== 'intro') return;
    const labels = [['jab', 'JAB'], ['kick', 'KICK'], ['heavy', 'HEAVY'], ['fireball', 'BOLT']];
    const y = FIELD.height - 62;
    labels.forEach(([move, label], i) => {
      const x = 24 + i * 92;
      ctx.fillStyle = 'rgba(20,12,18,0.72)';
      ctx.fillRect(x, y, 82, 48);
      ctx.strokeStyle = 'rgba(245,234,217,0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 82, 48);
      ctx.font = '700 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(label, x + 41, y + 30);
      buttons.push({ id: 'p1-' + move, x, y, w: 82, h: 48, player: 1, move });
    });
    labels.forEach(([move, label], i) => {
      const x = FIELD.width - 24 - (i + 1) * 92 + 10;
      ctx.fillStyle = 'rgba(20,12,18,0.72)';
      ctx.fillRect(x, y, 82, 48);
      ctx.strokeStyle = 'rgba(245,234,217,0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 82, 48);
      ctx.font = '700 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(label, x + 41, y + 30);
      buttons.push({ id: 'p2-' + move, x, y, w: 82, h: 48, player: 2, move });
    });
  }

  function drawTitle(world, cpuMode, record) {
    drawBackground(world.time);
    ctx.textAlign = 'center';
    ctx.font = '900 92px ' + FONT;
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = 'rgba(255,107,53,0.8)';
    ctx.shadowBlur = 30;
    ctx.fillText('ASHFALL DUEL', FIELD.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.font = '600 24px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('KORA the ember fist  vs  BRYN the gale blade', FIELD.width / 2, 262);
    ctx.font = '400 17px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('A two-player fighting game on one rooftop. Best of 3 rounds, 60 seconds each.', FIELD.width / 2, 296);
    // The two fighters facing off, out at the sides so they never cover the text.
    const demo1 = { ...world.p1, x: 218, y: FIELD.groundY, state: 'idle', move: null, facing: 1, onGround: true, walkPhase: 0, crouching: false };
    const demo2 = { ...world.p2, x: 998, y: FIELD.groundY, state: 'idle', move: null, facing: -1, onGround: true, walkPhase: 0, crouching: false };
    drawFighter(demo1, world.time);
    drawFighter(demo2, world.time);
    // Mode + controls.
    ctx.fillStyle = cpuMode ? '#2ec4b6' : '#ff6b35';
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, 470, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 19px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(cpuMode ? 'P2 is CPU — press C for two players' : 'TWO PLAYERS — press C to fight the CPU', FIELD.width / 2, 476);
    ctx.font = '400 16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H heavy · V sweep · B fireball (25 meter)', FIELD.width / 2, 516);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / heavy · ; sweep · \' fireball', FIELD.width / 2, 542);
    ctx.fillText('Double-tap a direction to dash. On-screen buttons work with the mouse. M mutes.', FIELD.width / 2, 568);
    ctx.font = '700 22px ' + FONT;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press SPACE or click to fight', FIELD.width / 2, 620);
    if (record) {
      ctx.font = '400 15px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(record, FIELD.width / 2, 652);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,6,12,0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    banner('PAUSED', 'Press P or Escape to keep fighting', '#f5ead9');
  }

  function drawOver(world, record) {
    drawBackground(world.time);
    const w = world.matchWinner;
    ctx.textAlign = 'center';
    ctx.font = '900 76px ' + FONT;
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(w ? w.name + ' WINS' : 'DRAW', FIELD.width / 2, 260);
    ctx.shadowBlur = 0;
    ctx.font = '600 22px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(w ? `${w.name} takes the rooftop — ${world.p1.roundsWon} : ${world.p2.roundsWon} rounds` : 'Nobody takes the rooftop this time', FIELD.width / 2, 306);
    if (record) {
      ctx.font = '400 16px ' + FONT;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(record, FIELD.width / 2, 344);
    }
    ctx.font = '700 22px ' + FONT;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press SPACE or click for a rematch', FIELD.width / 2, 420);
  }

  return {
    draw(world, screen, cpuMode, record) {
      const s = scale();
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      ctx.save();
      if (world.shake > 0) {
        const m = world.shake * 8;
        ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
      }
      if (screen === SCREEN_TITLE) { drawTitle(world, cpuMode, record); ctx.restore(); return; }
      if (screen === SCREEN_OVER) { drawOver(world, record); ctx.restore(); return; }
      drawBackground(world.time);
      drawHud(world);
      drawProjectiles(world);
      drawFighter(world.p1, world.time);
      drawFighter(world.p2, world.time);
      drawEffects(world);
      if (world.phase === 'intro') banner('ROUND ' + world.round, 'Fight!', '#f5ead9');
      else if (world.phase === 'roundEnd' && world.winner) banner(world.winner.name + ' TAKES THE ROUND', world.winner.roundsWon + ' round' + (world.winner.roundsWon > 1 ? 's' : '') + ' won', world.winner.color);
      else if (world.phase === 'roundEnd') banner('DRAW ROUND', 'Nobody scores — fight it again', '#f5ead9');
      else if (world.phase === 'matchEnd' && world.matchWinner) banner('K.O.', world.matchWinner.name + ' WINS THE MATCH', '#ef476f');
      drawTouchButtons(world);
      if (screen === SCREEN_PAUSED) drawPaused();
      ctx.restore();
    },
  };
}
