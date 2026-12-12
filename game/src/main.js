// Boot and screen state machine for LENTERA. Owns the app object, routes
// clicks and keys to the pure game logic, and runs the fixed-timestep loop.

import { FIELD, STEP } from './config.js';
import { cardDef, makeCardInstance } from './cards.js';
import { BOSS, ELITE_POOL, ENEMY_POOL } from './enemies.js';
import { findNode } from './map.js';
import {
  buildShopStock, combatGoldReward, createRun, gainGold, grantRelic, healRun,
  loadBestRun, rollCardRewards, rollEvent, rollRelicOffer, saveBestRun,
} from './run.js';
import { burnKindleToken, createCombat, endPlayerTurn, playCard } from './combat.js';
import { enemyPositions, renderApp } from './render.js';
import { actionForKey, canvasPoint, hitTest } from './input.js';
import {
  ensureAudio, isMuted, playBlockSound, playBossSting, playCardSound, playClickSound,
  playCoinSound, playEnemyDownSound, playHealSound, playHitSound, setMuted,
} from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = Math.floor(FIELD.width * scale) + 'px';
  canvas.style.height = Math.floor(FIELD.height * scale) + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const app = {
  screen: 'title',
  run: null,
  combat: null,
  reward: null,
  shop: null,
  rest: null,
  eventState: null,
  treasureRelic: null,
  overlay: null,
  deckView: null,
  mouse: { x: -100, y: -100 },
  selectedUid: null,
  forceHoverIndex: null,
  floaters: [],
  shake: 0,
  time: 0,
  message: '',
  messageTimer: 0,
  muted: false,
  best: loadBestRun(),
  relicHint: null,
  pendingScreen: null,
  pendingTimer: 0,
  hits: [],
};

function say(message) {
  app.message = message;
  app.messageTimer = 3.2;
}

function addFloater(text, x, y, color, size) {
  app.floaters.push({ text, x, y, color, size: size || 34, age: 0, life: 1.05 });
}

function startRun(seed) {
  // A fresh seed per climb: new map, new draws, new rewards every run.
  app.run = createRun(seed || (Date.now() % 2147483647));
  app.floaters = [];
  app.relicHint = null;
  app.combat = null;
  app.overlay = null;
  app.selectedUid = null;
  app.screen = 'map';
  say('Choose a glowing room on floor 1.');
}

function pickEnemiesForNode(node) {
  const run = app.run;
  if (node.type === 'boss') return { defs: [BOSS], kind: 'boss' };
  if (node.type === 'elite') {
    const def = ELITE_POOL[node.floor <= 5 ? 0 : 1];
    return { defs: [def], kind: 'elite' };
  }
  const pool = ENEMY_POOL.filter((def) => node.floor >= 4 || def.id !== 'rust-crab');
  const first = run.rng.pick(pool);
  const twoChance = node.floor <= 2 ? 0 : node.floor <= 6 ? 0.45 : 0.7;
  if (run.rng.chance(twoChance)) {
    let second = run.rng.pick(pool);
    if (second.id === first.id) second = pool[(pool.indexOf(first) + 1) % pool.length];
    return { defs: [first, second], kind: 'combat' };
  }
  return { defs: [first], kind: 'combat' };
}

function enterNode(node) {
  const run = app.run;
  node.visited = true;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  app.message = '';
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const picked = pickEnemiesForNode(node);
    app.combat = createCombat(run, picked.defs, picked.kind);
    app.selectedUid = null;
    app.screen = 'combat';
    if (picked.kind === 'boss') playBossSting();
  } else if (node.type === 'rest') {
    let note = '';
    if (run.relics.indexOf('mothwing-charm') !== -1) {
      const healed = healRun(run, 6);
      if (healed > 0) note = 'Mothwing Charm heals ' + healed + ' HP. ';
    }
    app.rest = { done: note || null };
    app.screen = 'rest';
  } else if (node.type === 'shop') {
    app.shop = buildShopStock(run);
    app.screen = 'shop';
  } else if (node.type === 'treasure') {
    app.treasureRelic = rollRelicOffer(run);
    if (app.treasureRelic) grantRelic(run, app.treasureRelic);
    else gainGold(run, 40, false);
    playCoinSound();
    app.screen = 'treasure';
  } else if (node.type === 'event') {
    app.eventState = { event: rollEvent(run), result: null };
    app.screen = 'event';
  }
}

function onCombatVictory() {
  const run = app.run;
  const kind = app.combat.kind;
  run.stats.combatsWon += 1;
  if (kind === 'elite') run.stats.elitesWon += 1;
  if (kind === 'boss') {
    run.finished = 'victory';
    saveBestRun(run);
    app.best = loadBestRun();
    app.screen = 'victory';
    return;
  }
  const gold = gainGold(run, combatGoldReward(run, kind), true);
  let relicId = null;
  if (kind === 'elite') {
    relicId = rollRelicOffer(run);
    if (relicId) grantRelic(run, relicId);
  }
  app.reward = { cards: rollCardRewards(run, 3, kind === 'elite'), gold, kind, relicId };
  app.screen = 'reward';
  playCoinSound();
}

function onCombatDefeat() {
  saveBestRun(app.run);
  app.best = loadBestRun();
  app.screen = 'gameover';
}

function showCombatEvents(events) {
  const positions = enemyPositions(app.combat);
  for (const event of events) {
    if (event.type === 'enemy-hit') {
      const index = app.combat.enemies.indexOf(event.enemy);
      const pos = positions[index] || { x: 880 };
      addFloater(event.amount > 0 ? '-' + event.amount : 'BLOCKED', pos.x, 268, '#ffd75e', 38);
      playHitSound();
    } else if (event.type === 'enemy-down') {
      playEnemyDownSound();
    } else if (event.type === 'player-hit') {
      addFloater(event.amount > 0 ? '-' + event.amount : 'BLOCKED', 252, 252, '#ff8a7a', 38);
      if (event.amount > 0) app.shake = 9;
      playHitSound();
    } else if (event.type === 'player-block') {
      addFloater('+' + event.amount + ' Block', 252, 300, '#4fc3f7', 26);
      playBlockSound();
    } else if (event.type === 'player-heal' && event.amount > 0) {
      addFloater('+' + event.amount + ' HP', 252, 282, '#7bd88a', 28);
      playHealSound();
    } else if (event.type === 'card-played') {
      playCardSound();
    }
  }
}

function afterCombatAction() {
  if (!app.combat || !app.combat.over) return;
  app.pendingScreen = app.combat.victory ? 'victory-pending' : 'defeat-pending';
  app.pendingTimer = 1.0;
}

function tryPlayCard(uid, targetIndex) {
  const result = playCard(app.run, app.combat, uid, targetIndex);
  if (!result.ok) {
    say(result.reason);
    return false;
  }
  app.selectedUid = null;
  showCombatEvents(result.events);
  afterCombatAction();
  return true;
}

function clickHandCard(uid) {
  if (app.combat.over) return;
  const instance = app.combat.piles.hand.find((card) => card.uid === uid);
  if (!instance) return;
  if (app.selectedUid === uid) {
    app.selectedUid = null;
    return;
  }
  const def = cardDef(instance);
  const alive = app.combat.enemies.filter((enemy) => !enemy.dead);
  if (def.target === 'enemy' && alive.length > 1) {
    app.selectedUid = uid;
    playClickSound();
    return;
  }
  const targetIndex = app.combat.enemies.findIndex((enemy) => !enemy.dead);
  tryPlayCard(uid, targetIndex);
}

function openDeckView(title, cards, pickAction, hint) {
  app.deckView = { title, cards: cards.slice(), pickAction: pickAction || null, hint: hint || '' };
  app.overlay = 'deck';
}

function resolveEventChoice(choice) {
  const run = app.run;
  if (run.gold < choice.cost) {
    say('Not enough gold for that.');
    return;
  }
  run.gold -= choice.cost;
  let result = 'You walk on. The fog closes behind you.';
  if (choice.outcome === 'relic') {
    const relicId = rollRelicOffer(run);
    if (relicId) {
      grantRelic(run, relicId);
      result = 'The ferryman nods and presses a relic into your palm.';
    } else {
      gainGold(run, 35, false);
      result = 'No relics left in his pockets — he refunds you in damp gold (+35).';
    }
  } else if (choice.outcome === 'heal') {
    const healed = healRun(run, 14);
    result = 'Candle-warmth knits you back together (+' + healed + ' HP).';
    playHealSound();
  } else if (choice.outcome === 'upgrade') {
    const candidates = run.deck.filter((card) => !card.upgraded);
    if (candidates.length > 0) {
      const chosen = run.rng.pick(candidates);
      chosen.upgraded = true;
      result = cardDef(chosen).name + ' catches the candlelight and comes back brighter (+).';
    } else {
      result = 'Every card already burns at its brightest.';
    }
  } else if (choice.outcome === 'card') {
    const offer = rollCardRewards(run, 1, false)[0];
    if (offer) {
      run.deck.push(offer);
      result = 'The peddler wraps ' + cardDef(offer).name + ' in moth-silk and hands it over.';
    }
  } else if (choice.outcome === 'blood-gold') {
    run.hp = Math.max(1, run.hp - 6);
    gainGold(run, 45, false);
    result = 'A memory goes dim (-6 HP). Your purse grows heavier (+45 gold).';
    playCoinSound();
  }
  app.eventState.result = result;
}

function handleAction(action, data) {
  ensureAudio();
  if (action === 'start-run') { playClickSound(); startRun(); return; }
  if (action === 'toggle-mute') { app.muted = setMuted(!isMuted()); return; }
  if (action === 'toggle-pause') {
    app.overlay = app.overlay === 'pause' ? null : 'pause';
    return;
  }
  if (action === 'close-overlay') {
    app.overlay = null;
    app.selectedUid = null;
    return;
  }
  if (action === 'abandon-run') {
    app.overlay = null;
    app.screen = 'title';
    app.best = loadBestRun();
    return;
  }
  if (!app.run) return;
  const run = app.run;
  if (action === 'open-deck') { openDeckView('YOUR DECK', run.deck); return; }
  if (action === 'relic-info') { app.relicHint = app.relicHint === data ? null : data; return; }
  if (action === 'map-node') {
    const node = findNode(run.map, data);
    if (node) { playClickSound(); enterNode(node); }
    return;
  }
  if (action === 'to-map') { app.screen = 'map'; app.message = ''; return; }
  if (action === 'hand-card') { clickHandCard(data); return; }
  if (action === 'enemy') {
    if (app.selectedUid !== null) tryPlayCard(app.selectedUid, data);
    return;
  }
  if (action === 'burn-kindle') {
    if (app.screen === 'combat' && burnKindleToken(app.combat)) playClickSound();
    else if (app.screen === 'combat') say('No Kindle banked. Play Kindle or Oil Flask first.');
    return;
  }
  if (action === 'end-turn') {
    if (app.screen !== 'combat' || app.combat.over) return;
    app.selectedUid = null;
    const events = endPlayerTurn(run, app.combat);
    showCombatEvents(events);
    afterCombatAction();
    return;
  }
  if (action === 'view-draw') { openDeckView('DRAW PILE', app.combat.piles.drawPile); return; }
  if (action === 'view-discard') { openDeckView('DISCARD PILE', app.combat.piles.discardPile); return; }
  if (action === 'reward-card') {
    const instance = app.reward.cards.find((card) => card.uid === data);
    if (instance) {
      run.deck.push(instance);
      say(cardDef(instance).name + ' added to your deck.');
    }
    app.screen = 'map';
    return;
  }
  if (action === 'reward-skip') { app.screen = 'map'; say('Card skipped. A thin deck draws true.'); return; }
  if (action === 'rest-heal') {
    const healed = healRun(run, Math.round(run.maxHp * 0.3));
    app.rest.done = 'Lira rests by the lantern and recovers ' + healed + ' HP.';
    playHealSound();
    return;
  }
  if (action === 'rest-upgrade') {
    const instance = run.deck.find((card) => card.uid === data);
    if (instance && !instance.upgraded) {
      instance.upgraded = true;
      app.rest.done = cardDef(instance).name + ' upgraded — its flame burns steadier now.';
      playCoinSound();
    }
    return;
  }
  if (action === 'shop-buy-card') {
    const offer = app.shop.cards[data];
    if (offer && !offer.sold && run.gold >= offer.price) {
      run.gold -= offer.price;
      offer.sold = true;
      run.deck.push(offer.instance);
      say(cardDef(offer.instance).name + ' added to your deck.');
      playCoinSound();
    } else say('Not enough gold.');
    return;
  }
  if (action === 'shop-buy-relic') {
    const offer = app.shop.relic;
    if (offer && !offer.sold && run.gold >= offer.price) {
      run.gold -= offer.price;
      offer.sold = true;
      grantRelic(run, offer.relicId);
      say('Relic claimed.');
      playCoinSound();
    } else say('Not enough gold.');
    return;
  }
  if (action === 'shop-remove') {
    if (run.gold >= app.shop.removePrice) {
      openDeckView('REMOVE A CARD', run.deck, 'shop-remove-pick', 'Click a card to remove it from your deck forever.');
    } else say('Not enough gold to remove a card.');
    return;
  }
  if (action === 'shop-remove-pick') {
    const index = run.deck.findIndex((card) => card.uid === data);
    if (index !== -1 && run.gold >= app.shop.removePrice) {
      const removed = run.deck.splice(index, 1)[0];
      run.gold -= app.shop.removePrice;
      app.shop.removeUsed = true;
      app.overlay = null;
      say(cardDef(removed).name + ' crumbles to ash. Deck thinned.');
    }
    return;
  }
  if (action === 'event-choice') {
    resolveEventChoice(app.eventState.event.choices[data]);
    return;
  }
}

canvas.addEventListener('pointermove', (event) => {
  app.mouse = canvasPoint(canvas, event, FIELD);
  if (app.forceHoverIndex !== null && !app.shotMode) app.forceHoverIndex = null;
});
canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const point = canvasPoint(canvas, event, FIELD);
  app.mouse = point;
  const hit = hitTest(app.hits, point);
  if (hit) handleAction(hit.action, hit.data);
  else if (app.selectedUid !== null) app.selectedUid = null;
});
window.addEventListener('keydown', (event) => {
  ensureAudio();
  const action = actionForKey(event.key);
  if (!action) return;
  if (event.key === ' ') event.preventDefault();
  if (action.indexOf('hand-') === 0) {
    if (app.screen === 'combat' && app.combat) {
      const index = Number(action.slice(5));
      const instance = app.combat.piles.hand[index];
      if (instance) clickHandCard(instance.uid);
    }
    return;
  }
  handleAction(action, null);
});

function update(dt) {
  if (app.shotMode) return; // staged scenes stay frozen for the camera
  app.time += dt;
  for (const floater of app.floaters) floater.age += dt;
  app.floaters = app.floaters.filter((floater) => floater.age < floater.life);
  if (app.shake > 0) app.shake = Math.max(0, app.shake - dt * 26);
  if (app.combat) {
    for (const enemy of app.combat.enemies) {
      if (enemy.flash > 0) enemy.flash = Math.max(0, enemy.flash - dt * 3.2);
    }
  }
  if (app.messageTimer > 0) {
    app.messageTimer -= dt;
    if (app.messageTimer <= 0) app.message = '';
  }
  if (app.pendingScreen) {
    app.pendingTimer -= dt;
    if (app.pendingTimer <= 0) {
      const pending = app.pendingScreen;
      app.pendingScreen = null;
      if (pending === 'victory-pending') onCombatVictory();
      else onCombatDefeat();
    }
  }
}

let accumulator = 0;
let lastStamp = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - lastStamp) / 1000);
  lastStamp = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  app.hits = renderApp(ctx, app);
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=combat|map|reward|boss&seed=N
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed') || 7);
  if (stageShot(app, shotName, seed)) {
    app.shotMode = true;
    app.time = 2.4;
    app.message = '';
    app.messageTimer = 0;
    requestAnimationFrame(() => {
      app.hits = renderApp(ctx, app);
      requestAnimationFrame(() => {
        app.hits = renderApp(ctx, app);
        window.__shotReady = true;
      });
    });
  }
}
requestAnimationFrame(frame);
