// render.js — the canvas renderer for VOIDSLING IX "SUNSET TIDE". One job:
// turn a world state into a 1280x720 frame. It never mutates the world.
//
// THE LOOK — SUNSET SILHOUETTE: deep purple-black sky above, a burning
// orange-red horizon band across the bottom third, a huge dim sun sinking
// behind it, gold light pooling. Planets are solid black silhouette discs
// with thick, chunky gold rim light — bold high-contrast shapes, never thin
// wireframes. Shards are bright white-gold diamonds. Rocks are dark
// silhouettes with red rims. EMBER is a big gold fireball dragging a long
// orange flame trail. THE VOID KING is a black disc ringed in burning orange
// with a gold accretion arc.
//
// THE HUD — deliberately a different anatomy from other entries: a TOP-CENTRE
// score banner (wide gold band, SCORE huge, BEST beneath), a LEFT-edge
// vertical boss column (THE VOID KING, HP pips, NEXT phase stacked down the
// edge), a RIGHT-edge vertical wave column (WAVE 6 OF 9, TIDEFALL, timer,
// NEXT WAVE IN), and a BOTTOM resource strip (LIVES, HULL bar, SHARDS, TIDE
// countdown, controls). The middle of the frame belongs to the world.
//
// Text: one font everywhere (bold system sans, letterspaced by hand where it
// matters), gold on dark, never smaller than 13px at full size. Every label
// sits inside its own clear space — nothing overlaps the play.

import { FIELD, SAVE_STATE, LEDGER, WAVE_NAMES, BOSS, FLARES, TIDE, COLOURS, COVER_RULE } from './config.js';

/** Boss disc centre in the world (below the score banner). */
const BOSS_POS = { x: 640, y: 110, r: 42 };

/** Draw text centred at (x, y). */
function text(ctx, str, x, y, size, color, weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Draw text left-aligned at (x, y). */
function textLeft(ctx, str, x, y, size, color, weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Draw text right-aligned at (x, y). */
function textRight(ctx, str, x, y, size, color, weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** A filled diamond (shard / life pip) centred at (x, y). */
function diamond(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fill();
}

/** A hollow diamond outline (an empty life pip). */
function diamondOutline(ctx, x, y, r, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.stroke();
}

/** The sunset sky: purple-black above, burning horizon below, sinking sun. */
function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.55, COLOURS.skyMid);
  g.addColorStop(0.72, '#7a1e2b');
  g.addColorStop(0.85, COLOURS.horizon);
  g.addColorStop(1, '#2a0a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // The sinking sun: a huge dim orange disc low on the right horizon.
  const sun = ctx.createRadialGradient(1080, 580, 10, 1080, 580, 170);
  sun.addColorStop(0, 'rgba(255, 179, 71, 0.85)');
  sun.addColorStop(0.5, 'rgba(255, 94, 26, 0.45)');
  sun.addColorStop(1, 'rgba(255, 94, 26, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(1080, 580, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(1080, 580, 64, 0, Math.PI * 2);
  ctx.fill();

  // Stars in the upper sky only, so the horizon stays clean.
  ctx.fillStyle = '#ffffff';
  const stars = [
    [80, 90, 2], [190, 60, 1.5], [300, 130, 2], [420, 80, 1.5], [520, 140, 2],
    [700, 70, 1.5], [820, 120, 2], [960, 80, 1.5], [1140, 130, 2], [1210, 90, 1.5],
    [150, 190, 1.5], [260, 220, 2], [480, 200, 1.5], [760, 180, 2], [1020, 200, 1.5],
    [60, 300, 2], [1120, 300, 1.5], [1180, 240, 2], [340, 260, 1.5], [620, 240, 1.5],
  ];
  for (const [x, y, r] of stars) {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** One planet: black silhouette disc, thick rim light, dashed gravity ring. */
function drawPlanet(ctx, p, orbitLocked) {
  // Soft rim glow.
  ctx.fillStyle = p.rim;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r + 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Dashed gravity ring — the slingshot line.
  ctx.strokeStyle = p.rim;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // The body: solid black silhouette.
  ctx.fillStyle = '#0d0618';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  // Thick rim light: a chunky arc on the sun side (lower right).
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r - 2, Math.PI * 0.1, Math.PI * 0.75);
  ctx.stroke();
  // Name above the body, in its own rim colour.
  text(ctx, p.name, p.x, p.y - p.r - 18, 17, p.rim);
  if (orbitLocked) text(ctx, 'ORBIT LOCK +20', p.x, p.y + p.r + 18, 15, COLOURS.gold);
}

/** The VOID KING: black disc, burning orange ring, gold accretion arc. */
function drawBoss(ctx, world) {
  const { x, y, r } = BOSS_POS;
  ctx.fillStyle = '#05030a';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOURS.horizon;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Gold accretion arc, upper half.
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r + 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // Phase telegraph under the disc.
  text(ctx, `THE KING ${world.bossPhase}S!`, x, y + r + 20, 15, COLOURS.horizonGlow);
}

/** Shards, rocks, flares, tide arrow, ember and its flame trail. */
function drawWorld(ctx, world) {
  // Shards: bright white-gold diamonds.
  for (const s of world.shardsArr) {
    if (s.taken) continue;
    diamond(ctx, s.x, s.y, 9, COLOURS.shard);
    diamond(ctx, s.x, s.y, 4, '#ffffff');
  }
  // Rocks: dark silhouettes with red rims.
  for (const r of world.rocks) {
    if (r.x < 0) continue;
    ctx.fillStyle = COLOURS.rock;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + (r.spin || 0);
      const px = r.x + Math.cos(a) * r.r;
      const py = r.y + Math.sin(a) * r.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLOURS.rockRim;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Flares: long orange-red tongues streaking diagonally.
  for (const f of world.flares) {
    if (f.live > 0) {
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.x - f.dx * 60, f.y - f.dy * 60);
      ctx.lineTo(f.x, f.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.x - f.dx * 60, f.y - f.dy * 60);
      ctx.lineTo(f.x, f.y);
      ctx.stroke();
    }
  }
  // Tide arrow: a giant chevron band across the middle of the field.
  if (world.tide.phase !== 'calm') {
    const dir = world.tide.direction === 'RIGHT' ? 1 : -1;
    const surge = world.tide.phase === 'surge';
    ctx.globalAlpha = surge ? 0.85 : 0.5;
    ctx.fillStyle = surge ? COLOURS.horizon : COLOURS.gold;
    const cy = 392;
    ctx.beginPath();
    ctx.moveTo(640 - dir * 210, cy - 26);
    ctx.lineTo(640 + dir * 150, cy - 26);
    ctx.lineTo(640 + dir * 150, cy - 52);
    ctx.lineTo(640 + dir * 250, cy);
    ctx.lineTo(640 + dir * 150, cy + 52);
    ctx.lineTo(640 + dir * 150, cy + 26);
    ctx.lineTo(640 - dir * 210, cy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, `TIDE SURGE ${dir > 0 ? '->' : '<-'}`, 640, cy, 26, '#1a0b2e');
  }
  // Ember's flame trail: fading orange circles, newest brightest.
  const trail = world.ember.trail;
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const a = (i / trail.length) * 0.55;
    ctx.fillStyle = `rgba(255, 120, 30, ${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4 + (i / trail.length) * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // EMBER: a big gold fireball with a white-hot core.
  const e = world.ember;
  ctx.fillStyle = 'rgba(255, 207, 63, 0.35)';
  ctx.beginPath();
  ctx.arc(e.x, e.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.ember;
  ctx.beginPath();
  ctx.arc(e.x, e.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(e.x, e.y, 8, 0, Math.PI * 2);
  ctx.fill();
  // Multiplier rides with the comet, in the open field above it.
  text(ctx, `x${world.multiplier}`, e.x, e.y - 34, 24, COLOURS.gold);
  if (world.tide.riding) text(ctx, 'TIDE RIDE ACTIVE', e.x, e.y + 36, 14, COLOURS.horizonGlow);
}

/** The HUD: score banner top-centre, boss column left, wave column right. */
function drawHud(ctx, world) {
  const s = SAVE_STATE;
  // --- TOP-CENTRE score banner: a wide gold-bordered band. ---
  ctx.fillStyle = 'rgba(13, 6, 24, 0.82)';
  ctx.fillRect(440, 10, 400, 58);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(440, 10, 400, 58);
  text(ctx, `SCORE ${world.score.toLocaleString('en-US')}`, 640, 32, 30, COLOURS.gold);
  text(ctx, `BEST ${world.best.toLocaleString('en-US')}  ·  RUNS ${world.runs}`, 640, 56, 13, '#ffe9b0');

  // --- LEFT-edge vertical boss column. ---
  ctx.fillStyle = 'rgba(13, 6, 24, 0.72)';
  ctx.fillRect(14, 96, 148, 236);
  ctx.strokeStyle = COLOURS.horizon;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 96, 148, 236);
  text(ctx, 'THE VOID', 88, 122, 17, COLOURS.horizonGlow);
  text(ctx, 'KING', 88, 144, 17, COLOURS.horizonGlow);
  // HP pips: filled orange for remaining HP, hollow for lost.
  for (let i = 0; i < BOSS.hpMax; i++) {
    const px = 48 + i * 20;
    if (i < world.bossHp) diamond(ctx, px, 172, 8, COLOURS.horizon);
    else diamondOutline(ctx, px, 172, 8, '#7a4a3a');
  }
  text(ctx, `HP ${world.bossHp}/${BOSS.hpMax}`, 88, 198, 15, '#ffffff');
  text(ctx, `NEXT: ${world.bossPhase}`, 88, 224, 14, COLOURS.gold);
  text(ctx, 'PULL -> SPIN', 88, 246, 13, '#c9a3ff');
  text(ctx, '-> DEVOUR', 88, 266, 13, '#c9a3ff');
  text(ctx, '12 ROCKS', 88, 288, 13, '#c9a3ff');
  text(ctx, 'ON DEVOUR', 88, 308, 13, '#c9a3ff');

  // --- RIGHT-edge vertical wave column. ---
  ctx.fillStyle = 'rgba(13, 6, 24, 0.72)';
  ctx.fillRect(1118, 96, 148, 236);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(1118, 96, 148, 236);
  text(ctx, `WAVE ${world.wave} OF ${s.wavesTotal}`, 1192, 122, 16, '#ffffff');
  text(ctx, WAVE_NAMES[world.wave - 1] ?? s.waveName, 1192, 148, 20, COLOURS.gold);
  const mm = Math.floor(world.waveTime / 60);
  const ss = String(Math.floor(world.waveTime % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, 1192, 182, 30, '#ffffff');
  text(ctx, 'WAVE ENDS', 1192, 208, 13, '#ffe9b0');
  text(ctx, 'NEXT WAVE IN 0:05', 1192, 232, 13, '#ffe9b0');
  text(ctx, `FLARES · ${FLARES.incoming}`, 1192, 262, 13, '#ff8a7a');
  text(ctx, `INCOMING · ${FLARES.countdownSeconds}s`, 1192, 284, 13, '#ff8a7a');
  text(ctx, 'TIDE EVERY 12s', 1192, 310, 13, COLOURS.horizonGlow);

  // --- BOTTOM resource strip. ---
  ctx.fillStyle = 'rgba(13, 6, 24, 0.82)';
  ctx.fillRect(0, 648, FIELD.width, 72);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 648);
  ctx.lineTo(FIELD.width, 648);
  ctx.stroke();
  // The cover rule rides at the top of the strip, on every shot.
  text(ctx, COVER_RULE, 640, 662, 13, '#ffe9b0');
  // Lives: one filled diamond per life left (this run: 1).
  textLeft(ctx, 'LIVES', 24, 684, 15, '#ffffff');
  for (let i = 0; i < Math.max(1, world.lives); i++) diamond(ctx, 92 + i * 22, 684, 8, COLOURS.gold);
  textLeft(ctx, `x${world.lives}`, 92 + Math.max(1, world.lives) * 22 + 6, 684, 15, COLOURS.gold);
  // Hull bar.
  textLeft(ctx, 'HULL', 190, 684, 15, '#ffffff');
  ctx.fillStyle = '#3a1c2e';
  ctx.fillRect(250, 674, 180, 18);
  ctx.fillStyle = world.hull > 30 ? COLOURS.horizon : '#ff3b30';
  ctx.fillRect(250, 674, Math.round(180 * (world.hull / 100)), 18);
  textLeft(ctx, `${world.hull}%`, 440, 684, 15, '#ffffff');
  // Shards.
  diamond(ctx, 520, 684, 9, COLOURS.shard);
  textLeft(ctx, `SHARDS ${world.shards}`, 536, 684, 15, '#ffffff');
  // Tide countdown.
  const tideText = world.tide.phase === 'calm'
    ? `TIDE ${world.tide.direction} IN ${Math.ceil(world.tide.t)}s`
    : world.tide.phase === 'warn'
      ? `TIDE SURGE IN ${Math.ceil(world.tide.t)}s ${world.tide.direction === 'RIGHT' ? '->' : '<-'}`
      : `TIDE SURGE ${world.tide.direction === 'RIGHT' ? '->' : '<-'} x2`;
  textLeft(ctx, tideText, 700, 684, 15, COLOURS.horizonGlow);
  // Controls.
  textLeft(ctx, '[B] BURST 10 · [O] ORBIT LOCK 5 · [T] TIDE RIDE 8', 700, 706, 13, '#c9a3ff');

  // --- Recent events, bottom-left above the strip. ---
  const events = world.events.slice(0, 2);
  events.forEach((ev, i) => {
    textLeft(ctx, ev, 24, 596 + i * 22, 15, COLOURS.gold);
  });
}

/** The giant headline event, centre-low, above the horizon band. */
function drawHeadline(ctx, line, sub) {
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1a0b2e';
  ctx.strokeText(line, 640, 452);
  ctx.fillStyle = COLOURS.gold;
  ctx.fillText(line, 640, 452);
  if (sub) text(ctx, sub, 640, 500, 18, '#ffe9b0');
}

/** The pick-1-of-3 overlay: three cards over a dimmed field. */
function drawPick(ctx, world) {
  ctx.fillStyle = 'rgba(13, 6, 24, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, `WAVE ${world.wave} CLEARED — PICK 1 OF 3`, 640, 120, 34, COLOURS.gold);
  text(ctx, `SCORE ${world.score.toLocaleString('en-US')}  ·  BEST ${world.best.toLocaleString('en-US')}`, 640, 158, 17, '#ffffff');
  const cards = [
    { title: 'WIDER SLINGSHOT', body: 'Gravity rings +30px.', bonus: 'SET BONUS: +2 CHAIN' },
    { title: '+1 TIDE RIDE', body: 'Ride the surge longer.', bonus: 'SET BONUS: +1 MULT /s' },
    { title: 'STRONGER HULL', body: 'Hull +25, max 125.', bonus: 'SET BONUS: -1 ROCK DMG' },
  ];
  cards.forEach((c, i) => {
    const x = 250 + i * 270;
    ctx.fillStyle = '#1a0b2e';
    ctx.fillRect(x, 220, 240, 220);
    ctx.strokeStyle = COLOURS.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 220, 240, 220);
    text(ctx, c.title, x + 120, 268, 19, COLOURS.gold);
    text(ctx, c.body, x + 120, 310, 15, '#ffffff');
    text(ctx, c.bonus, x + 120, 340, 14, COLOURS.horizonGlow);
    ctx.fillStyle = COLOURS.horizon;
    ctx.fillRect(x + 55, 372, 130, 40);
    text(ctx, 'TAKE IT', x + 120, 392, 17, '#ffffff');
  });
}

/** The game-over overlay: final score, the 7-line ledger, honest boss line. */
function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(13, 6, 24, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Title sits below the boss disc (bottom edge y 152), never through it.
  text(ctx, 'GAME OVER — PLANET HIT', 640, 185, 44, '#ff6b5e');
  text(ctx, `FINAL SCORE ${world.score.toLocaleString('en-US')}`, 640, 240, 34, COLOURS.gold);
  // Ledger card.
  ctx.fillStyle = '#1a0b2e';
  ctx.fillRect(440, 275, 400, 230);
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(440, 275, 400, 230);
  LEDGER.forEach((line, i) => {
    const y = 298 + i * 28;
    textLeft(ctx, line.label, 464, y, 16, '#ffffff');
    textRight(ctx, line.amount.toLocaleString('en-US'), 816, y, 16, COLOURS.gold);
  });
  text(ctx, `BOSS ALIVE: THE VOID KING · HP ${world.bossHp}/5 · MAX CHAIN x${world.multiplier}`, 640, 535, 16, '#ffe9b0');
  text(ctx, `BEST ${world.best.toLocaleString('en-US')} · RUNS ${world.runs}`, 640, 563, 15, '#ffffff');
  text(ctx, 'PRESS R — INSTANT RESTART', 640, 605, 18, COLOURS.gold);
}

/**
 * Draw one frame. `shot` is null for live play, or 'cover' | 'pick' |
 * 'gameover' | 'tide' for a frozen screenshot frame.
 */
export function render(ctx, world, shot = null) {
  drawSky(ctx);
  for (const p of world.planets) {
    drawPlanet(ctx, p, world.orbitLock.active && world.orbitLock.planet === p.name);
  }
  drawBoss(ctx, world);
  drawWorld(ctx, world);
  drawHud(ctx, world);
  if (shot === 'pick') {
    drawPick(ctx, world);
  } else if (shot === 'gameover') {
    drawGameOver(ctx, world);
  } else if (shot === 'tide') {
    drawHeadline(ctx, 'TIDE SURGE!', 'SLINGSHOT PAYS x2 — RIDE IT OR FIGHT IT');
  } else {
    drawHeadline(ctx, `SLINGSHOT! x${world.multiplier}`, null);
  }
}
