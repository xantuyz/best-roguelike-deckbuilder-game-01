// Creatures of the fog. Each enemy telegraphs its next move as an intent
// (attack / block / buff / debuff with a number) so the player can plan a turn
// around it, then acts after the player ends the turn.

// intent: { kind, amount, hits, fog, weak, strength, label }
function atk(amount, hits) {
  return { kind: 'attack', amount, hits: hits || 1 };
}
function blk(amount) {
  return { kind: 'block', amount };
}
function buff(strength) {
  return { kind: 'buff', amount: strength, strength };
}
function debuff(fog, weak) {
  return { kind: 'debuff', amount: fog || weak || 0, fog: fog || 0, weak: weak || 0 };
}

export const ENEMY_POOL = [
  { id: 'mist-wisp', name: 'Mist Wisp', hp: [14, 18], kind: 'wisp', scale: 1,
    pattern: [atk(5), buff(1), atk(6)] },
  { id: 'ink-hound', name: 'Ink Hound', hp: [20, 24], kind: 'hound', scale: 1.05,
    pattern: [atk(7), atk(4, 2), debuff(2, 0)] },
  { id: 'hollow-bell', name: 'Hollow Bell', hp: [26, 30], kind: 'bell', scale: 1.1,
    pattern: [blk(8), atk(9), { kind: 'attack', amount: 6, hits: 1, fog: 2 }] },
  { id: 'gloom-moth', name: 'Gloom Moth', hp: [24, 28], kind: 'moth', scale: 1,
    pattern: [debuff(0, 1), atk(8), atk(8)] },
  { id: 'drowned-choir', name: 'Drowned Choir', hp: [22, 27], kind: 'choir', scale: 1.05,
    pattern: [debuff(3, 0), atk(6), blk(6)] },
  { id: 'rust-crab', name: 'Rust Crab', hp: [30, 36], kind: 'crab', scale: 1.1,
    pattern: [blk(10), atk(11), atk(6, 2), blk(6)] },
];

export const ELITE_POOL = [
  { id: 'stair-warden', name: 'Stair Warden', hp: [55, 55], kind: 'warden', scale: 1.3,
    pattern: [atk(10), blk(12), atk(7, 2)] },
  { id: 'smoke-queen', name: 'Smoke Queen', hp: [60, 60], kind: 'queen', scale: 1.3,
    pattern: [{ kind: 'attack', amount: 8, hits: 1, fog: 3 }, atk(12), buff(2)] },
];

export const BOSS = {
  id: 'fog-king', name: 'The Fog King', hp: [90, 90], kind: 'king', scale: 1.32,
  pattern: [atk(8), atk(6, 2), debuff(4, 0), atk(9)],
  enragedPattern: [atk(14), { kind: 'attack', amount: 9, hits: 1, fog: 4 }, buff(2), atk(7, 2)],
};

export function intentLabel(intent) {
  if (!intent) return '?';
  if (intent.kind === 'attack') {
    return intent.hits > 1 ? intent.amount + 'x' + intent.hits : String(intent.amount);
  }
  if (intent.kind === 'block') return String(intent.amount);
  if (intent.kind === 'buff') return '+' + intent.amount;
  if (intent.fog) return 'Fog ' + intent.fog;
  if (intent.weak) return 'Weak';
  return 'Hex';
}

export function intentDescription(enemyName, intent) {
  if (!intent) return enemyName + ' is hiding its intent.';
  if (intent.kind === 'attack') {
    const times = intent.hits > 1 ? ' ' + intent.hits + ' times' : '';
    const fog = intent.fog ? ' and adds ' + intent.fog + ' Fog' : '';
    return enemyName + ' intends to attack for ' + intent.amount + times + fog + '.';
  }
  if (intent.kind === 'block') return enemyName + ' intends to gain ' + intent.amount + ' Block.';
  if (intent.kind === 'buff') return enemyName + ' intends to gain ' + intent.amount + ' Strength.';
  if (intent.fog) return enemyName + ' intends to add ' + intent.fog + ' Fog to you.';
  return enemyName + ' intends to weaken you.';
}
