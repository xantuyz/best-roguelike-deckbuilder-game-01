// Relics: small brass-and-glass keepsakes with one clear passive rule each.
// Found in treasure rooms, dropped by elites, and sold in the shop.

export const RELIC_POOL = [
  { id: 'brass-wick', name: 'Brass Wick', glyph: 'wick',
    text: '+1 Ember on the first turn of each combat.' },
  { id: 'mothwing-charm', name: 'Mothwing Charm', glyph: 'moth',
    text: 'Heal 6 HP when you enter a Rest site.' },
  { id: 'ember-heart', name: 'Ember Heart', glyph: 'heart',
    text: 'Start each combat with 5 Block.' },
  { id: 'smoked-lens', name: 'Smoked Lens', glyph: 'lens',
    text: 'Fog builds 1 slower: every Fog gain is reduced by 1.' },
  { id: 'pocket-lantern', name: 'Pocket Lantern', glyph: 'lantern',
    text: 'Lantern Light starts at 2 in each combat.' },
  { id: 'ferryman-coin', name: "Ferryman's Coin", glyph: 'coin',
    text: 'Gain 25% more gold from combat.' },
  { id: 'keeper-gloves', name: "Keeper's Gloves", glyph: 'glove',
    text: 'The first card you play each turn costs 0 Ember.' },
  { id: 'fog-eye', name: 'Fog Eye', glyph: 'eye',
    text: 'Elites and the Fog King never hide their intent.' },
  { id: 'ashen-bell', name: 'Ashen Bell', glyph: 'bell',
    text: 'Draw 1 extra card on the first turn of each combat.' },
  { id: 'warm-stone', name: 'Warm Stone', glyph: 'stone',
    text: 'Start each combat with 2 Kindle banked.' },
];

export const RELIC_BY_ID = {};
for (const relic of RELIC_POOL) RELIC_BY_ID[relic.id] = relic;

export function hasRelic(run, relicId) {
  return run.relics.indexOf(relicId) !== -1;
}

export function unownedRelics(run) {
  return RELIC_POOL.filter((relic) => !hasRelic(run, relic.id));
}
