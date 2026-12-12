// Deterministic screenshot staging. Each scene is built by playing the real
// rules (createRun, createCombat, real card instances) into a legal, readable
// moment: a mid-run fight, the full map, a card reward, and the Fog King.

import { makeCardInstance } from './cards.js';
import { BOSS, ENEMY_POOL } from './enemies.js';
import { createCombat } from './combat.js';
import { createRun, grantRelic } from './run.js';

function enemyDef(id) {
  return ENEMY_POOL.find((def) => def.id === id);
}

function growDeck(run, cardIds) {
  for (const id of cardIds) run.deck.push(makeCardInstance(id, false));
}

// Walk the map honestly: visit one reachable room per floor up to `floor`.
function climbToFloor(run, floor, preferredLane) {
  let current = null;
  for (let f = 1; f <= floor; f += 1) {
    const row = run.map.floors[f - 1];
    let node = row.find((candidate) => candidate.lane === preferredLane) || row[0];
    if (current && current.next.indexOf(node.id) === -1) {
      node = row.find((candidate) => current.next.indexOf(candidate.id) !== -1) || row[0];
    }
    node.visited = true;
    current = node;
    run.currentNodeId = node.id;
    run.floor = f;
  }
  return current;
}

function setHand(combat, cardIds) {
  // Rebuild piles from the staged hand so draw/discard counts stay honest:
  // the hand cards leave the draw pile, a few spent cards fill the discard.
  const hand = cardIds.map((id) => makeCardInstance(id, false));
  combat.piles.hand = hand;
  combat.piles.discardPile = combat.piles.drawPile.splice(0, 6);
  return hand;
}

export function stageCombatShot(app, seed) {
  const run = createRun(seed);
  growDeck(run, ['fan-of-flames', 'wick-whip', 'smoke-veil', 'lantern-swing', 'twin-wicks', 'oil-flask', 'glow-moth', 'fog-anchor', 'gust', 'ashen-step', 'mist-piercer', 'dousing-rain', 'ember-thorns']);
  grantRelic(run, 'brass-wick');
  grantRelic(run, 'ember-heart');
  climbToFloor(run, 7, 1);
  run.hp = 62;
  run.gold = 118;
  const combat = createCombat(run, [enemyDef('ink-hound'), enemyDef('hollow-bell')], 'combat');
  combat.turn = 3;
  combat.ember = 3;
  combat.maxEmber = 3;
  combat.kindle = 2;
  combat.fog = 2;
  combat.light = 3;
  combat.playerBlock = 5;
  combat.enemies[0].hp = 17;
  combat.enemies[0].maxHp = 22;
  combat.enemies[1].hp = 24;
  combat.enemies[1].maxHp = 28;
  // Intents straight from their real patterns: Hound attacks 7, Bell blocks 8.
  combat.enemies[0].intent = combat.enemies[0].pattern[0];
  combat.enemies[1].intent = combat.enemies[1].pattern[0];
  setHand(combat, ['ember-strike', 'fan-of-flames', 'mist-shelter', 'kindle', 'wick-whip']);
  combat.log = ['Ink Hound snarls from the fog.', 'Hollow Bell tolls once, softly.'];
  app.run = run;
  app.combat = combat;
  app.screen = 'combat';
  app.forceHoverIndex = 1;
  app.floaters = [{ text: '-9', x: 730, y: 250, age: 0.18, life: 1.1, color: '#ffd75e', size: 40 }];
}

export function stageMapShot(app, seed) {
  const run = createRun(seed);
  growDeck(run, ['fan-of-flames', 'wick-whip', 'smoke-veil', 'lantern-swing']);
  grantRelic(run, 'brass-wick');
  grantRelic(run, 'pocket-lantern');
  climbToFloor(run, 7, 1);
  run.hp = 54;
  run.gold = 96;
  app.run = run;
  app.screen = 'map';
  app.message = 'Floor 7 cleared — the elite waits above.';
}

export function stageRewardShot(app, seed) {
  const run = createRun(seed);
  growDeck(run, ['fan-of-flames', 'wick-whip', 'smoke-veil']);
  grantRelic(run, 'ember-heart');
  climbToFloor(run, 4, 1);
  run.hp = 58;
  run.gold = 94;
  const cards = [
    makeCardInstance('lantern-swing', false),
    makeCardInstance('cinder-burst', false),
    makeCardInstance('smoked-glass', false),
  ];
  app.run = run;
  app.reward = { cards, gold: 24, kind: 'combat', relicId: null };
  app.screen = 'reward';
}

export function stageBossShot(app, seed) {
  const run = createRun(seed);
  growDeck(run, ['fan-of-flames', 'wick-whip', 'smoke-veil', 'lantern-swing', 'twin-wicks',
    'oil-flask', 'glow-moth', 'fog-anchor', 'lantern-storm', 'eternal-lantern', 'beacon-call', 'gust']);
  grantRelic(run, 'brass-wick');
  grantRelic(run, 'pocket-lantern');
  grantRelic(run, 'fog-eye');
  climbToFloor(run, 15, 1);
  run.hp = 34;
  run.gold = 142;
  const combat = createCombat(run, [BOSS], 'boss');
  const king = combat.enemies[0];
  king.hp = 41;
  king.maxHp = 90;
  king.enraged = true;
  king.intent = king.enragedPattern[0]; // Attack 14, his real enraged opener.
  king.hideIntent = false;
  combat.turn = 6;
  combat.ember = 3;
  combat.kindle = 3;
  combat.fog = 3;
  combat.light = 5;
  combat.playerBlock = 8;
  setHand(combat, ['lantern-storm', 'ember-strike', 'smoke-veil', 'kindle', 'glow-moth']);
  combat.log = ['The Fog King rises, crown dripping.', 'Lantern Light blazes — fire cards +2 damage.'];
  app.run = run;
  app.combat = combat;
  app.screen = 'combat';
  app.forceHoverIndex = 2;
  app.floaters = [{ text: 'ENRAGED', x: 735, y: 300, age: 0.1, life: 1.4, color: '#ff8a7a', size: 34 }];
}

export function stageShot(app, name, seed) {
  if (name === 'combat') stageCombatShot(app, seed);
  else if (name === 'map') stageMapShot(app, seed);
  else if (name === 'reward') stageRewardShot(app, seed);
  else if (name === 'boss') stageBossShot(app, seed);
  else return false;
  app.overlay = null;
  app.selectedUid = null;
  app.shake = 0;
  return true;
}
