// NEBULA HARVEST — the world. Pure logic: no DOM, no Math.random, no Date.
// Everything random comes from the seeded RNG, so a fixed seed replays the same game.
import { COMBO_MAX, COMBO_WINDOW, CORE_VALUE, FIELD, LIVES, MAX_LIVES, PLAYER, SCORE, wavePlan } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_SHIELD = 8;
export const EVENT_POWER = 16;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(rng) {
  const state = {};
  let seed = 1;

  function makeStars() {
    const stars = [];
    for (let i = 0; i < 130; i += 1) {
      stars.push({
        x: rng.range(0, FIELD.width),
        y: rng.range(0, FIELD.height),
        layer: rng.pick([1, 2, 3]),
        size: rng.range(0.6, 2.2),
        phase: rng.range(0, TAU),
      });
    }
    return stars;
  }

  function makeNebulae() {
    return [
      { x: 260, y: 150, r: 330, color: 'nebulaA', drift: 6 },
      { x: 1020, y: 480, r: 380, color: 'nebulaB', drift: -8 },
      { x: 980, y: 110, r: 260, color: 'nebulaC', drift: 5 },
      { x: 180, y: 560, r: 300, color: 'nebulaB', drift: 7 },
    ];
  }

  function buildWaveQueue(wave) {
    const { kinds, count } = wavePlan(wave);
    const queue = [];
    let delay = 0.4;
    let left = count;
    while (left > 0) {
      const group = Math.min(left, rng.int(2, 4));
      const pattern = rng.pick(['line', 'vee', 'stream', 'arc']);
      const cx = rng.range(220, FIELD.width - 220);
      for (let i = 0; i < group; i += 1) {
        let x = cx;
        if (pattern === 'line') x = cx + (i - (group - 1) / 2) * 110;
        if (pattern === 'vee') x = cx + (i - (group - 1) / 2) * 130;
        if (pattern === 'arc') x = cx + Math.sin((i / Math.max(group - 1, 1)) * Math.PI) * 180 - 90;
        if (pattern === 'stream') x = rng.range(80, FIELD.width - 80);
        const kind = rng.pick(kinds);
        queue.push({ kind, x: Math.max(50, Math.min(FIELD.width - 50, x)), delay });
      }
      delay += rng.range(0.9, 1.5);
      left -= group;
    }
    return queue;
  }

  function spawnEnemy(kind, x) {
    const wave = state.wave;
    const base = {
      kind, x, y: -50, t: 0, seed: rng.range(0, TAU), fireTimer: rng.range(1.2, 2.4),
      rot: rng.range(0, TAU), rotSpeed: rng.range(-1.2, 1.2),
    };
    if (kind === 'dart') return { ...base, vx: 0, vy: 125 + wave * 12, hp: 1, maxHp: 1, radius: 17 };
    if (kind === 'shooter') return { ...base, vx: rng.range(-30, 30), vy: 78, hp: 2, maxHp: 2, radius: 20, holdY: rng.range(130, 260) };
    if (kind === 'splitter') return { ...base, vx: 0, vy: 96, hp: 2, maxHp: 2, radius: 22 };
    if (kind === 'tank') return { ...base, vx: 0, vy: 46, hp: 5, maxHp: 5, radius: 34 };
    if (kind === 'asteroid') return { ...base, vx: rng.range(-40, 40), vy: rng.range(80, 140), hp: 3, maxHp: 3, radius: rng.range(22, 34) };
    return { ...base, vx: 0, vy: 225, hp: 1, maxHp: 1, radius: 11 }; // mote
  }

  function explode(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = rng.range(0, TAU);
      const v = rng.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        t: 0, life: rng.range(0.35, 0.85), size: rng.range(1.5, 4), color,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color ?? '#eaf6ff', t: 0, life: 1.1 });
  }

  function comboMult() {
    return Math.min(1 + Math.floor(state.combo / 3), COMBO_MAX);
  }

  function killEnemy(enemy, index) {
    const mult = comboMult();
    const gained = SCORE[enemy.kind] * mult;
    state.score += gained;
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    state.kills += 1;
    floater(enemy.x, enemy.y, `+${gained}`, '#ffd166');
    explode(enemy.x, enemy.y, enemy.kind === 'asteroid' ? '#9aa7bd' : '#ffb347', enemy.kind === 'tank' ? 22 : 13, 260);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mote = spawnEnemy('mote', enemy.x + (i === 0 ? -26 : 26));
        mote.y = enemy.y;
        mote.vx = i === 0 ? -70 : 70;
        state.enemies.push(mote);
      }
    }
    if (rng.chance(0.55)) {
      state.cores.push({ x: enemy.x, y: enemy.y, vx: rng.range(-24, 24), vy: 70, t: 0, seed: rng.range(0, TAU) });
    }
    if (rng.chance(0.07)) {
      const kind = rng.chance(0.12) ? 'life' : rng.pick(['spread', 'rapid', 'shield']);
      state.powerups.push({ kind, x: enemy.x, y: enemy.y, vy: 85, t: 0 });
    }
    state.enemies.splice(index, 1);
  }

  function firePlayerBullet() {
    const p = state.player;
    const spawn = (vx, vy) => state.bullets.push({ x: p.x, y: p.y - 20, vx, vy, radius: 5 });
    if (p.weapon === 'spread') {
      spawn(-140, -740);
      spawn(0, -780);
      spawn(140, -740);
    } else {
      spawn(0, -PLAYER.bulletSpeed);
    }
    state.shotsFired += 1;
  }

  function playerHit(source) {
    const p = state.player;
    if (p.invuln > 0) return 0;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      explode(p.x, p.y, '#7dffb0', 14, 240);
      return EVENT_SHIELD;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.shake = 14;
    p.invuln = PLAYER.invulnSeconds;
    explode(p.x, p.y, '#5ef2ff', 26, 320);
    explode(p.x, p.y, '#ff5fa2', 14, 200);
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    seed = 1;
    Object.assign(state, {
      time: 0, score: 0, lives: LIVES, wave: 1, kills: 0, shotsFired: 0,
      combo: 0, comboTimer: 0, over: false, shake: 0,
      waveState: 'spawning', waveTimer: 0.6, banner: null,
      player: {
        x: FIELD.width / 2, y: FIELD.height - 92, vx: 0, vy: 0,
        invuln: 0, fireTimer: 0, weapon: 'single', weaponTimer: 0, shield: false,
      },
      bullets: [], enemies: [], enemyBullets: [], particles: [], cores: [],
      powerups: [], floaters: [], stars: makeStars(), nebulae: makeNebulae(),
      spawnQueue: buildWaveQueue(1), spawnTimer: 0,
    });
  }

  function stepAttract(dt) {
    state.time += dt;
    for (const s of state.stars) {
      s.y += s.layer * 6 * dt;
      if (s.y > FIELD.height + 2) { s.y = -2; s.x = rng.range(0, FIELD.width); }
    }
    for (const n of state.nebulae) n.x += n.drift * dt * 0.2;
    if (rng.chance(dt * 1.4) && state.enemies.length < 7) {
      const kind = rng.pick(['dart', 'asteroid', 'mote']);
      state.enemies.push(spawnEnemy(kind, rng.range(80, FIELD.width - 80)));
    }
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.t += dt;
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 1.4 + e.seed) * 30 * dt;
      if (e.y > FIELD.height + 60) state.enemies.splice(i, 1);
    }
    updateParticles(dt);
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      if (p.t >= p.life) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.t += dt;
      f.y -= 34 * dt;
      if (f.t >= f.life) state.floaters.splice(i, 1);
    }
  }

  function step(dt, input, attract) {
    if (attract) {
      stepAttract(dt);
      return 0;
    }
    let events = 0;
    state.time += dt;
    const p = state.player;

    // --- background ---
    for (const s of state.stars) {
      s.y += s.layer * 6 * dt;
      if (s.y > FIELD.height + 2) { s.y = -2; s.x = rng.range(0, FIELD.width); }
    }
    for (const n of state.nebulae) {
      n.x += n.drift * dt * 0.2;
      if (n.x > FIELD.width + 360) n.x = -360;
      if (n.x < -360) n.x = FIELD.width + 360;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 40 * dt);

    // --- combo decay ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // --- wave flow ---
    if (state.waveState === 'banner') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.wave += 1;
        state.spawnQueue = buildWaveQueue(state.wave);
        state.waveState = 'spawning';
        state.banner = { text: `WAVE ${state.wave}`, sub: 'incoming', t: 0, life: 1.6 };
      }
    }
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t >= state.banner.life) state.banner = null;
    }
    if (state.waveState === 'spawning' || state.waveState === 'fighting') {
      state.spawnTimer -= dt;
      while (state.spawnQueue.length > 0 && state.spawnQueue[0].delay <= 0) {
        const next = state.spawnQueue.shift();
        state.enemies.push(spawnEnemy(next.kind, next.x));
      }
      for (const q of state.spawnQueue) q.delay -= dt;
      if (state.spawnQueue.length === 0) state.waveState = 'fighting';
      if (state.waveState === 'fighting' && state.enemies.length === 0) {
        const bonus = 250 * state.wave;
        state.score += bonus;
        floater(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE BONUS +${bonus}`, '#7dffb0');
        state.banner = { text: `WAVE ${state.wave} CLEARED`, sub: `bonus +${bonus}`, t: 0, life: 2.2 };
        state.waveState = 'banner';
        state.waveTimer = 2.2;
        events |= EVENT_WAVE;
      }
    }

    // --- player movement ---
    const prevX = p.x;
    const prevY = p.y;
    if (input && input.mouse) {
      const k = 1 - Math.pow(0.0001, dt); // smooth ease toward the mouse
      p.x += (input.mouse.x - p.x) * k;
      p.y += (input.mouse.y - p.y) * k;
    } else if (input) {
      p.x += input.ax * PLAYER.speed * dt;
      p.y += input.ay * PLAYER.speed * dt;
    }
    p.x = Math.max(24, Math.min(FIELD.width - 24, p.x));
    p.y = Math.max(70, Math.min(FIELD.height - 30, p.y));
    p.vx = (p.x - prevX) / dt;
    p.vy = (p.y - prevY) / dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.weaponTimer > 0) {
      p.weaponTimer -= dt;
      if (p.weaponTimer <= 0) p.weapon = 'single';
    }
    // thruster trail
    if ((Math.abs(p.vx) > 40 || Math.abs(p.vy) > 40) && rng.chance(0.6)) {
      state.particles.push({
        x: p.x + rng.range(-6, 6), y: p.y + 18, vx: rng.range(-14, 14), vy: rng.range(60, 120),
        t: 0, life: 0.32, size: rng.range(1.5, 3), color: '#5ef2ff',
      });
    }

    // --- player fire ---
    p.fireTimer -= dt;
    if (input && input.shoot && p.fireTimer <= 0) {
      firePlayerBullet();
      p.fireTimer = p.weapon === 'rapid' ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
    }

    // --- bullets ---
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) state.bullets.splice(i, 1);
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > FIELD.height + 20 || b.x < -20 || b.x > FIELD.width + 20) state.enemyBullets.splice(i, 1);
    }

    // --- enemies ---
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      e.t += dt;
      e.rot += e.rotSpeed * dt;
      if (e.kind === 'dart' || e.kind === 'mote') {
        e.x += Math.sin(e.t * 2.2 + e.seed) * 55 * dt;
        e.y += e.vy * dt;
      } else if (e.kind === 'shooter') {
        if (e.y < e.holdY) e.y += e.vy * dt;
        else {
          e.x += e.vx * dt;
          if (e.x < 60 || e.x > FIELD.width - 60) e.vx *= -1;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y < p.y - 60) {
            e.fireTimer = rng.range(1.7, 2.6);
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            const speed = 265 + state.wave * 8;
            state.enemyBullets.push({ x: e.x, y: e.y + 14, vx: (dx / d) * speed, vy: (dy / d) * speed, radius: 7 });
          }
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      if (e.y > FIELD.height + 70) state.enemies.splice(i, 1);
    }

    // --- cores & powerups drift ---
    for (let i = state.cores.length - 1; i >= 0; i -= 1) {
      const c = state.cores[i];
      c.t += dt;
      c.x += (c.vx + Math.sin(c.t * 3 + c.seed) * 26) * dt;
      c.y += c.vy * dt;
      const d2 = dist2(c.x, c.y, p.x, p.y);
      if (d2 < 110 * 110) { // magnet
        const d = Math.sqrt(d2) || 1;
        c.x += ((p.x - c.x) / d) * 260 * dt;
        c.y += ((p.y - c.y) / d) * 260 * dt;
      }
      if (d2 < 30 * 30) {
        const gained = CORE_VALUE * comboMult();
        state.score += gained;
        floater(c.x, c.y, `+${gained}`, '#7dffb0');
        explode(c.x, c.y, '#7dffb0', 6, 140);
        state.cores.splice(i, 1);
      } else if (c.y > FIELD.height + 20) state.cores.splice(i, 1);
    }
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.t += dt;
      u.y += u.vy * dt;
      if (dist2(u.x, u.y, p.x, p.y) < 32 * 32) {
        if (u.kind === 'life') {
          state.lives = Math.min(MAX_LIVES, state.lives + 1);
          floater(p.x, p.y - 30, '+1 LIFE', '#ff8fa3');
        } else if (u.kind === 'shield') {
          p.shield = true;
          floater(p.x, p.y - 30, 'SHIELD UP', '#7dffb0');
        } else {
          p.weapon = u.kind;
          p.weaponTimer = PLAYER.weaponSeconds;
          floater(p.x, p.y - 30, u.kind === 'spread' ? 'SPREAD SHOT' : 'RAPID FIRE', '#ffe066');
        }
        events |= EVENT_POWER;
        state.powerups.splice(i, 1);
      } else if (u.y > FIELD.height + 20) state.powerups.splice(i, 1);
    }

    // --- bullet vs enemy ---
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (dist2(b.x, b.y, e.x, e.y) < (b.radius + e.radius) * (b.radius + e.radius)) {
          state.bullets.splice(i, 1);
          e.hp -= 1;
          explode(b.x, b.y, '#8ef6ff', 3, 120);
          if (e.hp <= 0) killEnemy(e, j);
          break;
        }
      }
    }

    // --- enemy vs player / enemy bullet vs player ---
    if (!state.over) {
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const e = state.enemies[i];
        if (dist2(e.x, e.y, p.x, p.y) < (e.radius + PLAYER.radius - 6) * (e.radius + PLAYER.radius - 6)) {
          const ev = playerHit(e);
          events |= ev;
          if (!(ev & EVENT_SHIELD)) {
            explode(e.x, e.y, '#ffb347', 10, 200);
            state.enemies.splice(i, 1);
          }
          if (state.over) break;
        }
      }
      if (!state.over) {
        for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
          const b = state.enemyBullets[i];
          if (dist2(b.x, b.y, p.x, p.y) < (b.radius + PLAYER.radius - 4) * (b.radius + PLAYER.radius - 4)) {
            state.enemyBullets.splice(i, 1);
            events |= playerHit(b);
            if (state.over) break;
          }
        }
      }
    }

    updateParticles(dt);
    return events;
  }

  function setSeed(s) {
    seed = s;
  }

  reset();
  return { state, reset, step, setSeed };
}
