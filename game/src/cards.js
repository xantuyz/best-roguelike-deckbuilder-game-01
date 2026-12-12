// The card pool. Lira fights with lantern fire: Ember Strike and Mist Shelter
// are the humble starters, Kindle tokens bank energy for later, and the rare
// cards reward a deck that keeps the Lantern Light burning bright.

export const CARD_TYPES = { attack: 'Attack', skill: 'Skill', power: 'Power' };

// effect fields: damage, hits, block, burn, vulnerable, weak, strength,
// kindle (banked energy tokens), draw, heal, clearFog, thorns, light,
// emberNow, exhaustSelf. `up` overrides fields when the card is upgraded.
export const CARD_POOL = [
  { id: 'ember-strike', name: 'Ember Strike', cost: 1, type: 'attack', target: 'enemy', glyph: 'flame', fire: true, rarity: 'starter',
    text: 'Deal 6 damage.', fx: { damage: 6 }, up: { damage: 9 }, upText: 'Deal 9 damage.' },
  { id: 'mist-shelter', name: 'Mist Shelter', cost: 1, type: 'skill', target: 'self', glyph: 'shield', rarity: 'starter',
    text: 'Gain 5 Block.', fx: { block: 5 }, up: { block: 8 }, upText: 'Gain 8 Block.' },
  { id: 'kindle', name: 'Kindle', cost: 0, type: 'skill', target: 'self', glyph: 'spark', fire: true, rarity: 'starter',
    text: 'Gain 2 Kindle (burn for +1 Ember).', fx: { kindle: 2 }, up: { kindle: 3 }, upText: 'Gain 3 Kindle.' },
  { id: 'fan-of-flames', name: 'Fan of Flames', cost: 2, type: 'attack', target: 'all', glyph: 'fan', fire: true, rarity: 'common',
    text: 'Deal 4 damage to ALL enemies.', fx: { damage: 4 }, up: { damage: 6 }, upText: 'Deal 6 damage to ALL enemies.' },
  { id: 'wick-whip', name: 'Wick Whip', cost: 1, type: 'attack', target: 'enemy', glyph: 'whip', fire: true, rarity: 'common',
    text: 'Deal 4 damage. Apply 2 Burn.', fx: { damage: 4, burn: 2 }, up: { damage: 6, burn: 3 }, upText: 'Deal 6 damage. Apply 3 Burn.' },
  { id: 'mist-piercer', name: 'Mist Piercer', cost: 0, type: 'attack', target: 'enemy', glyph: 'needle', rarity: 'common',
    text: 'Deal 3 damage. Draw 1 card.', fx: { damage: 3, draw: 1 }, up: { damage: 5 }, upText: 'Deal 5 damage. Draw 1 card.' },
  { id: 'smoke-veil', name: 'Smoke Veil', cost: 1, type: 'skill', target: 'self', glyph: 'veil', rarity: 'common',
    text: 'Gain 7 Block and 1 Kindle.', fx: { block: 7, kindle: 1 }, up: { block: 10 }, upText: 'Gain 10 Block and 1 Kindle.' },
  { id: 'oil-flask', name: 'Oil Flask', cost: 1, type: 'skill', target: 'self', glyph: 'flask', fire: true, rarity: 'common',
    text: 'Gain 3 Kindle. Raise Lantern Light by 1.', fx: { kindle: 3, light: 1 }, up: { kindle: 4 }, upText: 'Gain 4 Kindle. Raise Lantern Light by 1.' },
  { id: 'gust', name: 'Gust', cost: 0, type: 'skill', target: 'self', glyph: 'wind', rarity: 'common',
    text: 'Clear 3 Fog. Draw 1 card.', fx: { clearFog: 3, draw: 1 }, up: { clearFog: 5, draw: 2 }, upText: 'Clear 5 Fog. Draw 2 cards.' },
  { id: 'glow-moth', name: 'Glow Moth', cost: 1, type: 'attack', target: 'enemy', glyph: 'moth', fire: true, rarity: 'common',
    text: 'Deal 2 damage. Heal 3 HP.', fx: { damage: 2, heal: 3 }, up: { damage: 3, heal: 5 }, upText: 'Deal 3 damage. Heal 5 HP.' },
  { id: 'cinder-burst', name: 'Cinder Burst', cost: 2, type: 'attack', target: 'enemy', glyph: 'burst', fire: true, rarity: 'uncommon',
    text: 'Light 3+: deal 12 damage, apply 2 Burn.', fx: { damage: 12, burn: 2, lightReq: 3 }, up: { damage: 16, burn: 3 }, upText: 'Light 3+: deal 16 damage, apply 3 Burn.' },
  { id: 'smoked-glass', name: 'Smoked Glass', cost: 2, type: 'skill', target: 'self', glyph: 'glass', rarity: 'uncommon',
    text: 'Gain 12 Block. Clear 2 Fog.', fx: { block: 12, clearFog: 2 }, up: { block: 16 }, upText: 'Gain 16 Block. Clear 2 Fog.' },
  { id: 'ember-thorns', name: 'Ember Thorns', cost: 1, type: 'power', target: 'self', glyph: 'thorns', fire: true, rarity: 'uncommon',
    text: 'Gain 3 Ember Thorns: attackers take 3 damage.', fx: { thorns: 3 }, up: { thorns: 5 }, upText: 'Gain 5 Ember Thorns.' },
  { id: 'dousing-rain', name: 'Dousing Rain', cost: 1, type: 'skill', target: 'all', glyph: 'rain', rarity: 'uncommon',
    text: 'Apply 2 Weak to ALL enemies. Clear 2 Fog.', fx: { weak: 2, clearFog: 2 }, up: { weak: 3 }, upText: 'Apply 3 Weak to ALL enemies. Clear 2 Fog.' },
  { id: 'lantern-swing', name: 'Lantern Swing', cost: 1, type: 'attack', target: 'enemy', glyph: 'lantern', fire: true, rarity: 'uncommon',
    text: 'Deal 5 damage. Apply 1 Vulnerable.', fx: { damage: 5, vulnerable: 1 }, up: { damage: 7, vulnerable: 2 }, upText: 'Deal 7 damage. Apply 2 Vulnerable.' },
  { id: 'twin-wicks', name: 'Twin Wicks', cost: 1, type: 'attack', target: 'enemy', glyph: 'twin', fire: true, rarity: 'uncommon',
    text: 'Deal 3 damage twice. Gain 1 Kindle.', fx: { damage: 3, hits: 2, kindle: 1 }, up: { damage: 4 }, upText: 'Deal 4 damage twice. Gain 1 Kindle.' },
  { id: 'keeper-stance', name: "Keeper's Stance", cost: 2, type: 'power', target: 'self', glyph: 'stance', rarity: 'uncommon',
    text: 'Gain 2 Strength. Your attacks hit harder.', fx: { strength: 2 }, up: { strength: 3 }, upText: 'Gain 3 Strength.' },
  { id: 'bright-oil', name: 'Bright Oil', cost: 0, type: 'skill', target: 'self', glyph: 'drop', fire: true, rarity: 'uncommon',
    text: 'Raise Lantern Light by 2. Exhaust.', fx: { light: 2, exhaustSelf: true }, up: { light: 3 }, upText: 'Raise Lantern Light by 3. Exhaust.' },
  { id: 'fog-anchor', name: 'Fog Anchor', cost: 1, type: 'skill', target: 'self', glyph: 'anchor', rarity: 'common',
    text: 'Gain 6 Block. Draw 1 card.', fx: { block: 6, draw: 1 }, up: { block: 9 }, upText: 'Gain 9 Block. Draw 1 card.' },
  { id: 'ashen-step', name: 'Ashen Step', cost: 0, type: 'skill', target: 'self', glyph: 'step', rarity: 'common',
    text: 'Gain 4 Block.', fx: { block: 4 }, up: { block: 6 }, upText: 'Gain 6 Block.' },
  { id: 'beacon-call', name: 'Beacon Call', cost: 2, type: 'skill', target: 'self', glyph: 'beacon', fire: true, rarity: 'rare',
    text: 'Draw 3 cards. Gain 2 Kindle.', fx: { draw: 3, kindle: 2 }, up: { draw: 4 }, upText: 'Draw 4 cards. Gain 2 Kindle.' },
  { id: 'lantern-storm', name: 'Lantern Storm', cost: 3, type: 'attack', target: 'all', glyph: 'storm', fire: true, rarity: 'rare',
    text: 'Deal 8 damage to ALL enemies. Apply 3 Burn to each.', fx: { damage: 8, burn: 3 }, up: { damage: 11, burn: 4 }, upText: 'Deal 11 damage to ALL. Apply 4 Burn to each.' },
  { id: 'eternal-lantern', name: 'Eternal Lantern', cost: 2, type: 'power', target: 'self', glyph: 'eternal', fire: true, rarity: 'rare',
    text: 'Gain 15 Block and 2 Strength.', fx: { block: 15, strength: 2 }, up: { block: 20, strength: 3 }, upText: 'Gain 20 Block and 3 Strength.' },
  { id: 'second-dawn', name: 'Second Dawn', cost: 2, type: 'skill', target: 'self', glyph: 'dawn', fire: true, rarity: 'rare',
    text: 'Heal 8 HP. Clear all Fog. Exhaust.', fx: { heal: 8, clearFog: 99, exhaustSelf: true }, up: { heal: 12 }, upText: 'Heal 12 HP. Clear all Fog. Exhaust.' },
];

export const CARD_BY_ID = {};
for (const card of CARD_POOL) CARD_BY_ID[card.id] = card;

export function cardDef(instance) {
  return CARD_BY_ID[instance.cardId];
}

export function cardEffect(instance) {
  const def = cardDef(instance);
  if (!instance.upgraded || !def.up) return def.fx;
  return Object.assign({}, def.fx, def.up);
}

export function cardText(instance) {
  const def = cardDef(instance);
  return instance.upgraded && def.upText ? def.upText : def.text;
}

export function cardDisplayName(instance) {
  const def = cardDef(instance);
  return instance.upgraded ? def.name + '+' : def.name;
}

let nextUid = 1;
export function makeCardInstance(cardId, upgraded) {
  const instance = { uid: nextUid, cardId, upgraded: Boolean(upgraded) };
  nextUid += 1;
  return instance;
}

export function createStarterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i += 1) deck.push(makeCardInstance('ember-strike'));
  for (let i = 0; i < 4; i += 1) deck.push(makeCardInstance('mist-shelter'));
  deck.push(makeCardInstance('kindle'));
  return deck;
}

export function rewardableCards() {
  return CARD_POOL.filter((card) => card.rarity !== 'starter');
}
