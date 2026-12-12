// Run state: one climb of the tower. Holds Lira's health, gold, deck and
// relics, the generated map, and the helpers for rewards, shops and events.

import { ECONOMY, HERO } from './config.js';
import { createRandom } from './random.js';
import { createStarterDeck, makeCardInstance, rewardableCards } from './cards.js';
import { generateRunMap } from './map.js';
import { hasRelic, unownedRelics } from './relics.js';

export function createRun(seed) {
  const rng = createRandom(seed);
  return {
    seed,
    rng,
    hp: HERO.maxHp,
    maxHp: HERO.maxHp,
    gold: HERO.startGold,
    deck: createStarterDeck(),
    relics: [],
    map: generateRunMap(rng),
    currentNodeId: null,
    floor: 0,
    stats: { combatsWon: 0, elitesWon: 0, cardsPlayed: 0, turnsTaken: 0, goldEarned: 0 },
    finished: null, // 'victory' | 'defeat'
  };
}

export function healRun(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

export function damageRun(run, amount) {
  run.hp = Math.max(0, run.hp - amount);
  return run.hp;
}

export function gainGold(run, amount, fromCombat) {
  let gained = amount;
  if (fromCombat && hasRelic(run, 'ferryman-coin')) {
    gained = Math.round(amount * 1.25);
  }
  run.gold += gained;
  run.stats.goldEarned += gained;
  return gained;
}

export function rollCardRewards(run, count, elite) {
  const pool = rewardableCards();
  const offers = [];
  const used = {};
  let guard = 0;
  while (offers.length < count && guard < 60) {
    guard += 1;
    const rarity = elite
      ? run.rng.weighted([['common', 3], ['uncommon', 5], ['rare', 3]])
      : run.rng.weighted([['common', 6], ['uncommon', 3], ['rare', 1]]);
    const candidates = pool.filter((card) => card.rarity === rarity && !used[card.id]);
    if (candidates.length === 0) continue;
    const chosen = run.rng.pick(candidates);
    used[chosen.id] = true;
    offers.push(makeCardInstance(chosen.id, false));
  }
  return offers;
}

export function rollRelicOffer(run) {
  const pool = unownedRelics(run);
  if (pool.length === 0) return null;
  return run.rng.pick(pool).id;
}

export function grantRelic(run, relicId) {
  if (relicId && !hasRelic(run, relicId)) run.relics.push(relicId);
}

export function combatGoldReward(run, kind) {
  if (kind === 'boss') return ECONOMY.bossGold;
  const range = kind === 'elite' ? ECONOMY.eliteGold : ECONOMY.combatGold;
  // Deeper floors pay a little better, so late shops stay reachable.
  return run.rng.int(range[0], range[1]) + Math.floor(run.floor / 3);
}

export function buildShopStock(run) {
  const cards = rollCardRewards(run, 3, false).map((instance) => ({
    kind: 'card',
    instance,
    price: run.rng.int(ECONOMY.shopCardPrice[0], ECONOMY.shopCardPrice[1]),
    sold: false,
  }));
  const relicId = rollRelicOffer(run);
  const relic = relicId
    ? { kind: 'relic', relicId, price: run.rng.int(ECONOMY.shopRelicPrice[0], ECONOMY.shopRelicPrice[1]), sold: false }
    : null;
  return { cards, relic, removePrice: ECONOMY.removeCardPrice, removeUsed: false };
}

export const EVENTS = [
  {
    id: 'old-ferry',
    title: 'The Old Ferry',
    body: 'A flat boat bumps the stair, lantern swinging. The ferryman holds out a brass palm. "One coin for what the fog dropped."',
    choices: [
      { label: 'Pay 20 gold — take a random relic', cost: 20, outcome: 'relic' },
      { label: 'Walk on into the fog', cost: 0, outcome: 'nothing' },
    ],
  },
  {
    id: 'warm-shrine',
    title: 'A Warm Shrine',
    body: 'Candles burn in a dry alcove, untouched by the mist. Your lantern leans toward the flame like a plant to sun.',
    choices: [
      { label: 'Rest by the candles — heal 14 HP', cost: 0, outcome: 'heal' },
      { label: 'Light a candle from your deck — upgrade a random card', cost: 0, outcome: 'upgrade' },
    ],
  },
  {
    id: 'moth-market',
    title: 'The Moth Market',
    body: 'Glow moths circle a peddler with a coat of pockets. "Cards for the keeper! Slightly damp, mostly honest."',
    choices: [
      { label: 'Buy a mystery card for 30 gold', cost: 30, outcome: 'card' },
      { label: 'Sell a memory — lose 6 HP, gain 45 gold', cost: 0, outcome: 'blood-gold' },
    ],
  },
];

export function rollEvent(run) {
  return run.rng.pick(EVENTS);
}

// Best-run record, kept locally. Wrapped so storage failures never break play.
export function loadBestRun() {
  try {
    const raw = window.localStorage.getItem('lentera-best-run');
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

export function saveBestRun(run) {
  try {
    const previous = loadBestRun();
    const record = {
      floor: run.floor,
      victory: run.finished === 'victory',
      deckSize: run.deck.length,
      relics: run.relics.length,
    };
    if (!previous || record.floor > previous.floor || (record.victory && !previous.victory)) {
      window.localStorage.setItem('lentera-best-run', JSON.stringify(record));
    }
  } catch (err) {
    // Storage is a nicety, never a requirement.
  }
}
