// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 55;
const END_LIMIT_SECONDS = 600;

/** The careful pilot: dodge what is falling at the ship, chase cores and the nearest foe.
 *  It never climbs into the swarm: it holds the lower field and only moves sideways to
 *  line up shots, dropping down or sideways to collect cores and powerups. */
function carefulPilot(state) {
  const p = state.player;
  // Danger of standing at candidate x: threats (bullets and foes) in the band above.
  function dangerAt(x) {
    let d = 0;
    for (const b of state.enemyBullets) {
      if (b.vy <= 0 || b.y > p.y || b.y < p.y - 340) continue;
      if (Math.abs(b.x - x) < 72) d += 2;
    }
    for (const e of state.enemies) {
      if (e.y > p.y || e.y < p.y - 300) continue;
      if (Math.abs(e.x - x) < 66) d += 1;
    }
    return d;
  }
  const options = [-1, 0, 1];
  let bestAx = 0;
  let bestDanger = Infinity;
  let bestAlign = Infinity;
  for (const ax of options) {
    const x = Math.max(24, Math.min(FIELD.width - 24, p.x + ax * 150));
    const danger = dangerAt(x);
    // Tie-break: prefer the lane closest to the nearest enemy's column.
    let align = 0;
    let nearest = null;
    let nearestD = Infinity;
    for (const e of state.enemies) {
      const dd = Math.abs(e.x - p.x);
      if (dd < nearestD) {
        nearestD = dd;
        nearest = e;
      }
    }
    if (nearest) align = Math.abs(nearest.x - x);
    if (danger < bestDanger || (danger === bestDanger && align < bestAlign)) {
      bestDanger = danger;
      bestAlign = align;
      bestAx = ax;
    }
  }
  // If any lane is safe, go there; if all are dangerous, take the least bad one.
  let ay = 0;
  // Only drift down/sideways for a core or powerup that is close and below the ship.
  let target = null;
  let bestD = Infinity;
  for (const c of state.cores) {
    if (c.y < p.y - 40) continue;
    const d = Math.abs(c.x - p.x) + Math.abs(c.y - p.y) * 0.5;
    if (d < bestD) {
      bestD = d;
      target = c;
    }
  }
  if (!target) {
    for (const u of state.powerups) {
      if (u.y < p.y - 40) continue;
      const d = Math.abs(u.x - p.x) + Math.abs(u.y - p.y) * 0.5;
      if (d < bestD) {
        bestD = d;
        target = u;
      }
    }
  }
  if (target && bestDanger === 0) {
    // Safe lane: steer toward the pickup, including downward.
    const wantX = target.x > p.x + 10 ? 1 : target.x < p.x - 10 ? -1 : 0;
    if (wantX !== 0) bestAx = wantX;
    ay = target.y > p.y + 14 ? 1 : 0;
  }
  return { ax: bestAx, ay, mouse: null, shoot: true };
}

/** The careless pilot: lines up shots like a player would, but never dodges. It racks
 *  up kills for a while, then the swarm catches it. */
function carelessPilot(state, seconds) {
  if (seconds > 240) return { ax: 0, ay: 0, mouse: null, shoot: true }; // stands still: doomed
  const p = state.player;
  let target = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.abs(e.x - p.x);
    if (d < bestD) {
      bestD = d;
      target = e;
    }
  }
  if (!target) return { ax: 0, ay: 0, mouse: null, shoot: true };
  const ax = target.x > p.x + 12 ? 0.6 : target.x < p.x - 12 ? -0.6 : 0;
  return { ax, ay: 0, mouse: null, shoot: true };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const pilot = name === 'end' ? carelessPilot : carefulPilot;
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const seconds = index * STEP;
    const input = name === 'end' ? pilot(world.state, seconds) : pilot(world.state);
    if (world.step(STEP, input, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
