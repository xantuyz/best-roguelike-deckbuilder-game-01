// LENTERA: MENARA KABUT — every tuning number and colour lives here so the
// whole game can be balanced from one file.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PALETTE = {
  nightTop: '#12172b',
  nightBottom: '#232c4d',
  fog: '#8b93a3',
  fogSoft: 'rgba(139,147,163,0.16)',
  amber: '#f2a541',
  amberBright: '#f2c94c',
  emberRed: '#e5534b',
  ink: '#eef1f5',
  inkDim: '#b9c2d4',
  panel: 'rgba(16,20,38,0.88)',
  panelEdge: '#3d4a75',
  violet: '#7b6fd0',
  violetDeep: '#4a3f8f',
  blockBlue: '#4fc3f7',
  healGreen: '#7bd88a',
  cardCream: '#f5ead6',
  cardInk: '#2b2340',
  attackEdge: '#c0392b',
  skillEdge: '#2e6fb7',
  powerEdge: '#7b4fb0',
  gold: '#ffd75e',
};

export const HERO = {
  name: 'Lira, Keeper of the Lantern',
  maxHp: 70,
  startGold: 70,
  emberPerTurn: 3,
  handSize: 5,
};

export const TOWER = {
  floors: 15,
  lanes: 3,
  eliteFloors: [5, 10],
  bossFloor: 15,
  acts: [
    { until: 5, name: 'Act I — The Low Fog' },
    { until: 10, name: 'Act II — The Wet Stair' },
    { until: 15, name: 'Act III — The Storm Crown' },
  ],
};

export function actNameForFloor(floor) {
  for (const act of TOWER.acts) {
    if (floor <= act.until) return act.name;
  }
  return TOWER.acts[TOWER.acts.length - 1].name;
}

export const ECONOMY = {
  combatGold: [14, 26],
  eliteGold: [32, 46],
  bossGold: 90,
  shopCardPrice: [38, 62],
  shopRelicPrice: [110, 150],
  removeCardPrice: 55,
  restHealFraction: 0.3,
};

export const FOG_RULES = {
  lockAt: 5, // every 5 Fog locks the most expensive card in hand for a turn
  lightBonusAt: 5, // Lantern Light 5+ gives fire cards +2 damage
  lightBonusDamage: 2,
};

// Cards are deliberately large: a hand of five must read at a glance.
export const CARD_SIZE = { width: 150, height: 210 };
export const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
