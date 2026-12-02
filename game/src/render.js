// NEBULA HARVEST — the renderer. All entities are pre-rendered once to offscreen
// sprites (glow baked in), so each frame is cheap drawImage calls. The world stays
// untouched: this file only paints state.
import { COLORS, FIELD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function makeSprite(size, drawFn) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  drawFn(g);
  return c;
}

function poly(g, points) {
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) g.lineTo(points[i][0], points[i][1]);
  g.closePath();
}

function glowSprite(radius, color, core, drawShape) {
  const pad = radius * 0.9;
  const size = Math.ceil((radius + pad) * 2);
  return makeSprite(size, (g) => {
    g.shadowColor = color;
    g.shadowBlur = radius * 0.7;
    g.fillStyle = color;
    drawShape(g, radius);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = core;
    drawShape(g, radius * 0.55);
    g.fill();
  });
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  const sprites = {
    ship: (() => {
      const size = 96;
      return makeSprite(size, (g) => {
        g.shadowColor = COLORS.player;
        g.shadowBlur = 16;
        const grad = g.createLinearGradient(0, -26, 0, 20);
        grad.addColorStop(0, '#e8feff');
        grad.addColorStop(0.45, COLORS.player);
        grad.addColorStop(1, '#0e7ea6');
        g.fillStyle = grad;
        poly(g, [[0, -26], [15, 14], [6, 8], [0, 14], [-6, 8], [-15, 14]]);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = '#ffffff';
        poly(g, [[0, -14], [4, 2], [0, 8], [-4, 2]]);
        g.fill();
        g.fillStyle = '#ff9d5c';
        poly(g, [[-4, 14], [0, 24], [4, 14]]);
        g.fill();
      });
    })(),
    bullet: glowSprite(7, COLORS.bullet, '#ffffff', (g, r) => {
      g.beginPath();
      g.ellipse(0, 0, r * 0.45, r * 1.5, 0, 0, Math.PI * 2);
      g.closePath();
    }),
    enemyBullet: glowSprite(9, COLORS.enemyBullet, '#ffd7ea', (g, r) => {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
    }),
    dart: glowSprite(17, COLORS.dart, '#ffe1b0', (g, r) => {
      poly(g, [[0, r], [r * 0.85, -r * 0.6], [0, -r * 0.25], [-r * 0.85, -r * 0.6]]);
    }),
    shooter: glowSprite(20, COLORS.shooter, '#ffd7ea', (g, r) => {
      poly(g, [[0, -r], [r * 0.8, 0], [0, r], [-r * 0.8, 0]]);
    }),
    splitter: glowSprite(22, COLORS.splitter, '#e3d4ff', (g, r) => {
      const pts = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      poly(g, pts);
    }),
    tank: glowSprite(34, COLORS.tank, '#ffd2cc', (g, r) => {
      const pts = [];
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      poly(g, pts);
    }),
    mote: glowSprite(11, COLORS.mote, '#fff3c4', (g, r) => {
      poly(g, [[0, r], [r, -r * 0.7], [-r, -r * 0.7]]);
    }),
    core: glowSprite(10, COLORS.core, '#eafff2', (g, r) => {
      poly(g, [[0, -r], [r * 0.7, 0], [0, r], [-r * 0.7, 0]]);
    }),
  };
  // Two asteroid variants, irregular polygons, drawn once.
  const asteroidSprites = [0, 1].map((v) => {
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const rr = 26 * (0.78 + ((i * 37 + v * 53) % 10) / 42);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const size = 110;
    return makeSprite(size, (g) => {
      g.shadowColor = COLORS.asteroid;
      g.shadowBlur = 8;
      g.fillStyle = '#5d6b84';
      poly(g, pts);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#7e8ca6';
      poly(g, pts.map(([x, y]) => [x * 0.55, y * 0.55]));
      g.fill();
      g.fillStyle = '#3c475e';
      g.beginPath();
      g.arc(-8, -6, 6, 0, Math.PI * 2);
      g.arc(10, 8, 4, 0, Math.PI * 2);
      g.fill();
    });
  });

  function drawSprite(sprite, x, y, scale, rotation) {
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function text(str, x, y, font, color, align, glow) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align ?? 'center';
    ctx.textBaseline = 'middle';
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, COLORS.bgTop);
    grad.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const n of state.nebulae) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      const base = COLORS[n.color];
      rg.addColorStop(0, `${base}55`);
      rg.addColorStop(1, `${base}00`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    for (const s of state.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 1.6 + s.phase));
      ctx.globalAlpha = tw * (0.35 + s.layer * 0.2);
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    // Score, top centre.
    text('SCORE', FIELD.width / 2, 26, '700 15px Arial, sans-serif', COLORS.dimText);
    text(state.score.toLocaleString('en-US'), FIELD.width / 2, 56, '800 34px Arial, sans-serif', COLORS.text, 'center', COLORS.player);
    text(`BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 86, '700 13px Arial, sans-serif', COLORS.dimText);
    // Lives, top left.
    text('LIVES', 30, 26, '700 15px Arial, sans-serif', COLORS.dimText, 'left');
    for (let i = 0; i < state.lives; i += 1) {
      drawSprite(sprites.ship, 44 + i * 30, 56, 0.28, 0);
    }
    // Wave, top right.
    text('WAVE', FIELD.width - 30, 26, '700 15px Arial, sans-serif', COLORS.dimText, 'right');
    text(String(state.wave).padStart(2, '0'), FIELD.width - 30, 56, '800 34px Arial, sans-serif', COLORS.gold, 'right', COLORS.gold);
    // Combo meter under the score.
    if (state.combo >= 3) {
      const mult = Math.min(1 + Math.floor(state.combo / 3), 5);
      text(`COMBO x${mult}`, FIELD.width / 2, 112, '800 16px Arial, sans-serif', COLORS.gold, 'center', COLORS.gold);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.fillRect(FIELD.width / 2 - 60, 126, 120, 5);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(FIELD.width / 2 - 60, 126, 120 * (state.comboTimer / 4), 5);
    }
    // Active weapon / shield, bottom left.
    const p = state.player;
    let line = 0;
    if (p.weapon !== 'single' && p.weaponTimer > 0) {
      text(`${p.weapon === 'spread' ? 'SPREAD SHOT' : 'RAPID FIRE'} ${Math.ceil(p.weaponTimer)}s`, 30, FIELD.height - 24, '800 15px Arial, sans-serif', COLORS.gold, 'left');
      line = 1;
    }
    if (p.shield) {
      text('SHIELD UP', 30, FIELD.height - 24 - line * 22, '800 15px Arial, sans-serif', COLORS.core, 'left');
    }
  }

  function drawEntities(state) {
    for (const c of state.cores) {
      const pulse = 1 + 0.18 * Math.sin(c.t * 6 + c.seed);
      drawSprite(sprites.core, c.x, c.y, pulse, c.t * 1.5);
    }
    for (const u of state.powerups) {
      const bob = Math.sin(u.t * 4) * 3;
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 14;
      ctx.fillStyle = u.kind === 'life' ? COLORS.powerLife : u.kind === 'shield' ? COLORS.powerShield : u.kind === 'spread' ? COLORS.powerSpread : COLORS.powerRapid;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a0620';
      ctx.font = '800 16px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(u.kind === 'life' ? '+' : u.kind[0].toUpperCase(), 0, 1);
      ctx.restore();
    }
    for (const e of state.enemies) {
      if (e.kind === 'asteroid') {
        drawSprite(asteroidSprites[Math.abs(Math.floor(e.seed * 10)) % 2], e.x, e.y, (e.radius / 26) * 0.95, e.rot);
      } else if (e.kind === 'dart' || e.kind === 'mote') {
        drawSprite(sprites[e.kind], e.x, e.y, 1, Math.PI); // nose points down
      } else {
        drawSprite(sprites[e.kind], e.x, e.y, 1, e.kind === 'shooter' ? Math.sin(e.t * 2) * 0.15 : 0);
      }
      if (e.maxHp > 1 && e.hp < e.maxHp) {
        const w = e.radius * 1.6;
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 4);
        ctx.fillStyle = '#ff6b5e';
        ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 4);
      }
    }
    for (const b of state.enemyBullets) drawSprite(sprites.enemyBullet, b.x, b.y, 1, 0);
    for (const b of state.bullets) drawSprite(sprites.bullet, b.x, b.y, 1, 0);
    // Player.
    const p = state.player;
    const blink = p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
    if (!blink) {
      const tilt = Math.max(-0.3, Math.min(0.3, p.vx * 0.00045));
      drawSprite(sprites.ship, p.x, p.y, 1, tilt);
    }
    if (p.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 255, 176, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = COLORS.core;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Particles.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Floating score popups.
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
      text(f.text, f.x, f.y, '800 17px Arial, sans-serif', f.color, 'center', f.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const b = state.banner;
    const a = b.t < 0.25 ? b.t / 0.25 : b.t > b.life - 0.4 ? Math.max(0, (b.life - b.t) / 0.4) : 1;
    ctx.globalAlpha = a;
    text(b.text, FIELD.width / 2, FIELD.height / 2 - 70, '800 44px Arial, sans-serif', COLORS.text, 'center', COLORS.player);
    if (b.sub) text(b.sub, FIELD.width / 2, FIELD.height / 2 - 28, '700 20px Arial, sans-serif', COLORS.gold);
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 3, 18, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('NEBULA', FIELD.width / 2, 218, '800 96px Arial, sans-serif', '#eaf6ff', 'center', COLORS.player);
    text('HARVEST', FIELD.width / 2, 312, '800 96px Arial, sans-serif', COLORS.gold, 'center', COLORS.gold);
    text('Harvest the void. Survive the swarm.', FIELD.width / 2, 384, '700 22px Arial, sans-serif', COLORS.dimText);
    text('MOVE  WASD / ARROWS / MOUSE      SHOOT  SPACE / CLICK      PAUSE  P', FIELD.width / 2, 442, '700 16px Arial, sans-serif', COLORS.text);
    text('Blast the crystal swarm, grab the green cores, chain kills for combo multipliers.', FIELD.width / 2, 472, '700 16px Arial, sans-serif', COLORS.dimText);
    const blink = 0.55 + 0.45 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 548, '800 26px Arial, sans-serif', '#ffffff', 'center', COLORS.player);
    ctx.globalAlpha = 1;
    if (best > 0) text(`BEST  ${best.toLocaleString('en-US')}`, FIELD.width / 2, 596, '700 18px Arial, sans-serif', COLORS.gold);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6, 3, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('GAME OVER', FIELD.width / 2, 240, '800 84px Arial, sans-serif', '#ff6b5e', 'center', '#ff6b5e');
    text('FINAL SCORE', FIELD.width / 2, 340, '700 18px Arial, sans-serif', COLORS.dimText);
    text(state.score.toLocaleString('en-US'), FIELD.width / 2, 392, '800 56px Arial, sans-serif', '#ffffff', 'center', COLORS.player);
    text(`BEST  ${Math.max(best, state.score).toLocaleString('en-US')}      WAVE  ${state.wave}      KILLS  ${state.kills}`, FIELD.width / 2, 452, '700 19px Arial, sans-serif', COLORS.gold);
    const blink = 0.55 + 0.45 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    text('PRESS SPACE OR CLICK TO PLAY AGAIN', FIELD.width / 2, 540, '800 24px Arial, sans-serif', '#ffffff', 'center', COLORS.player);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0.5) {
      const s = state.shake;
      ctx.translate(Math.sin(state.time * 91) * s * 0.5, Math.cos(state.time * 113) * s * 0.5);
    }
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      drawEntities(state);
      drawTitle(state, best);
    } else if (screen === SCREEN_OVER) {
      drawEntities(state);
      drawHud(state, best);
      drawOver(state, best);
    } else {
      drawEntities(state);
      drawHud(state, best);
      drawBanner(state);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(6, 3, 18, 0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, '800 64px Arial, sans-serif', '#ffffff', 'center', COLORS.player);
        text('PRESS P OR CLICK TO RESUME', FIELD.width / 2, FIELD.height / 2 + 44, '700 18px Arial, sans-serif', COLORS.dimText);
      }
    }
    ctx.restore();
  }

  return { draw };
}
