// NEBULA HARVEST — configuration. All tuning lives here so the world, the renderer
// and the screenshot autopilot agree on one set of numbers.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LIVES = 3;
export const MAX_LIVES = 5;
export const BEST_KEY = 'nebula-harvest-best';

export const PLAYER = {
  speed: 460,
  radius: 15,
  fireInterval: 0.16,
  rapidFireInterval: 0.085,
  bulletSpeed: 780,
  invulnSeconds: 2.2,
  weaponSeconds: 12,
};

export const COLORS = {
  bgTop: '#0a0620',
  bgBottom: '#170b38',
  nebulaA: '#3b1d7a',
  nebulaB: '#0e4d6e',
  nebulaC: '#6e1d5c',
  player: '#5ef2ff',
  playerCore: '#e8feff',
  bullet: '#8ef6ff',
  enemyBullet: '#ff5fa2',
  dart: '#ffb347',
  shooter: '#ff5fa2',
  splitter: '#b78cff',
  tank: '#ff6b5e',
  asteroid: '#9aa7bd',
  mote: '#ffd166',
  core: '#7dffb0',
  powerSpread: '#5ef2ff',
  powerRapid: '#ffe066',
  powerShield: '#7dffb0',
  powerLife: '#ff8fa3',
  text: '#eaf6ff',
  dimText: '#9fb4d8',
  gold: '#ffd166',
};

// Score values per enemy kind.
export const SCORE = { dart: 100, shooter: 150, splitter: 200, tank: 400, asteroid: 50, mote: 50 };
export const COMBO_MAX = 5; // multiplier caps at x5
export const COMBO_WINDOW = 4; // seconds to keep the combo alive between kills
export const CORE_VALUE = 25; // base points per collected core, times the combo multiplier

// Wave composition: which kinds a wave may spawn, and how many enemies it holds.
export function wavePlan(wave) {
  const kinds = ['dart', 'asteroid'];
  if (wave >= 2) kinds.push('shooter');
  if (wave >= 3) kinds.push('splitter');
  if (wave >= 4) kinds.push('tank');
  const count = 6 + wave * 4;
  return { kinds, count };
}
