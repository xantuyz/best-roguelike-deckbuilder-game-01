// The combat engine: pure turn logic with no drawing code. Enemies telegraph
// an intent, the player spends Ember on cards, then enemies act. Signature
// rules: Kindle tokens bank energy, Fog locks expensive cards, and a bright
// Lantern Light makes every fire card hit harder.

import { FOG_RULES, HERO } from './config.js';
import { cardDef, cardEffect } from './cards.js';
import { createPiles, discardHand, drawCards, removeFromHand } from './deck.js';
import { hasRelic } from './relics.js';
import { damageRun, healRun } from './run.js';

function emptyStatus() {
  return { burn: 0, vulnerable: 0, weak: 0, strength: 0, thorns: 0 };
}

export function spawnEnemy(def, rng, hideIntent) {
  const hp = rng.int(def.hp[0], def.hp[1]);
  return {
    defId: def.id,
    name: def.name,
    kind: def.kind,
    scale: def.scale,
    hp,
    maxHp: hp,
    block: 0,
    status: emptyStatus(),
    pattern: def.pattern,
    enragedPattern: def.enragedPattern || null,
    intentIndex: 0,
    intent: null,
    hideIntent: Boolean(hideIntent),
    flash: 0,
    dead: false,
  };
}

export function enemyChooseIntent(combat, enemy) {
  const enraged = enemy.enragedPattern && enemy.hp <= enemy.maxHp / 2;
  const pattern = enraged ? enemy.enragedPattern : enemy.pattern;
  enemy.intent = pattern[enemy.intentIndex % pattern.length];
  enemy.intentIndex += 1;
  enemy.enraged = Boolean(enraged);
  return enemy.intent;
}

export function createCombat(run, enemyDefs, kind) {
  const hideFirst = (kind === 'elite' || kind === 'boss') && !hasRelic(run, 'fog-eye');
  const combat = {
    kind,
    enemies: enemyDefs.map((def) => spawnEnemy(def, run.rng, hideFirst)),
    piles: createPiles(run.deck, run.rng),
    ember: 0,
    maxEmber: HERO.emberPerTurn,
    kindle: hasRelic(run, 'warm-stone') ? 2 : 0,
    fog: 0,
    light: hasRelic(run, 'pocket-lantern') ? 2 : 0,
    playerBlock: hasRelic(run, 'ember-heart') ? 5 : 0,
    playerStatus: emptyStatus(),
    lockedUid: null,
    cardsPlayedThisTurn: 0,
    turn: 0,
    log: [],
    over: false,
    victory: false,
  };
  for (const enemy of combat.enemies) enemyChooseIntent(combat, enemy);
  startPlayerTurn(run, combat, true);
  return combat;
}

function logLine(combat, text) {
  combat.log.push(text);
  if (combat.log.length > 5) combat.log.shift();
}

export function startPlayerTurn(run, combat, firstTurn) {
  combat.turn += 1;
  run.stats.turnsTaken += 1;
  combat.cardsPlayedThisTurn = 0;
  combat.lockedUid = null;
  if (!firstTurn) combat.playerBlock = 0;
  combat.ember = combat.maxEmber;
  if (firstTurn && hasRelic(run, 'brass-wick')) combat.ember += 1;
  // Burn ticks on Lira at the start of her turn.
  if (combat.playerStatus.burn > 0) {
    damageRun(run, combat.playerStatus.burn);
    logLine(combat, 'Burn sears Lira for ' + combat.playerStatus.burn + '.');
    combat.playerStatus.burn -= 1;
  }
  const handSize = HERO.handSize + (firstTurn && hasRelic(run, 'ashen-bell') ? 1 : 0);
  drawCards(combat.piles, handSize, run.rng);
  applyFogLock(combat);
  checkCombatEnd(run, combat);
}

export function applyFogLock(combat) {
  if (combat.fog < FOG_RULES.lockAt || combat.piles.hand.length === 0) return;
  combat.fog -= FOG_RULES.lockAt;
  let priciest = combat.piles.hand[0];
  for (const card of combat.piles.hand) {
    if (cardDef(card).cost > cardDef(priciest).cost) priciest = card;
  }
  combat.lockedUid = priciest.uid;
  logLine(combat, 'Fog locks ' + cardDef(priciest).name + ' for this turn!');
}

export function effectiveCardCost(run, combat, instance) {
  if (hasRelic(run, 'keeper-gloves') && combat.cardsPlayedThisTurn === 0) return 0;
  return cardDef(instance).cost;
}

export function canPlayCard(run, combat, instance) {
  if (combat.over) return { ok: false, reason: 'Combat is over.' };
  if (combat.lockedUid === instance.uid) return { ok: false, reason: 'Locked by Fog this turn.' };
  const fx = cardEffect(instance);
  if (fx.lightReq && combat.light < fx.lightReq) {
    return { ok: false, reason: 'Needs Lantern Light ' + fx.lightReq + ' (now ' + combat.light + ').' };
  }
  if (effectiveCardCost(run, combat, instance) > combat.ember) {
    return { ok: false, reason: 'Not enough Ember. Burn Kindle for more.' };
  }
  return { ok: true, reason: '' };
}

export function burnKindleToken(combat) {
  if (combat.kindle <= 0) return false;
  combat.kindle -= 1;
  combat.ember += 1;
  logLine(combat, 'Kindle burned: +1 Ember.');
  return true;
}

function damageEnemy(run, combat, enemy, rawAmount, events, sourceName) {
  if (enemy.dead) return;
  let amount = rawAmount;
  if (enemy.status.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  enemy.flash = 1;
  events.push({ type: 'enemy-hit', enemy, amount: dealt, blocked });
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    events.push({ type: 'enemy-down', enemy });
    logLine(combat, enemy.name + ' dissolves into the fog.');
  } else if (sourceName) {
    logLine(combat, sourceName + ' hits ' + enemy.name + ' for ' + dealt + (blocked ? ' (' + blocked + ' blocked)' : '') + '.');
  }
}

function damagePlayer(run, combat, rawAmount, events, attacker) {
  let amount = rawAmount;
  if (combat.playerStatus.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(combat.playerBlock, amount);
  combat.playerBlock -= blocked;
  const dealt = amount - blocked;
  damageRun(run, dealt);
  events.push({ type: 'player-hit', amount: dealt, blocked, attacker });
  if (attacker && combat.playerStatus.thorns > 0 && !attacker.dead) {
    damageEnemy(run, combat, attacker, combat.playerStatus.thorns, events, 'Ember Thorns');
  }
}

export function playCard(run, combat, uid, targetIndex) {
  const events = [];
  const instance = combat.piles.hand.find((card) => card.uid === uid);
  if (!instance) return { ok: false, reason: 'Card not in hand.', events };
  const check = canPlayCard(run, combat, instance);
  if (!check.ok) return { ok: false, reason: check.reason, events };
  const def = cardDef(instance);
  const fx = cardEffect(instance);
  combat.ember -= effectiveCardCost(run, combat, instance);
  combat.cardsPlayedThisTurn += 1;
  run.stats.cardsPlayed += 1;
  removeFromHand(combat.piles, uid);
  if (fx.exhaustSelf) combat.piles.exhaustPile.push(instance);
  else combat.piles.discardPile.push(instance);

  const alive = combat.enemies.filter((enemy) => !enemy.dead);
  let targets = [];
  if (def.target === 'all') targets = alive;
  else if (def.target === 'enemy') {
    const chosen = combat.enemies[targetIndex];
    targets = [chosen && !chosen.dead ? chosen : alive[0]].filter(Boolean);
  }

  const lightBonus = def.fire && combat.light >= FOG_RULES.lightBonusAt ? FOG_RULES.lightBonusDamage : 0;
  if (fx.damage) {
    // Weak shaves a quarter off the printed damage before Strength and the
    // Lantern Light bonus are added, so buffs always feel worth building.
    const weakened = combat.playerStatus.weak > 0 ? Math.floor(fx.damage * 0.75) : fx.damage;
    const perHit = Math.max(0, weakened + combat.playerStatus.strength + lightBonus);
    const hits = fx.hits || 1;
    for (const target of targets) {
      for (let h = 0; h < hits; h += 1) {
        damageEnemy(run, combat, target, perHit, events, def.name);
      }
    }
  }
  for (const target of targets) {
    if (fx.burn) target.status.burn += fx.burn;
    if (fx.vulnerable) target.status.vulnerable += fx.vulnerable;
    if (fx.weak) target.status.weak += fx.weak;
  }
  if (fx.block) {
    combat.playerBlock += fx.block;
    events.push({ type: 'player-block', amount: fx.block });
  }
  if (fx.kindle) combat.kindle += fx.kindle;
  if (fx.light) combat.light = Math.min(9, combat.light + fx.light);
  if (def.fire && def.type === 'attack') combat.light = Math.min(9, combat.light + 1);
  if (fx.strength) combat.playerStatus.strength += fx.strength;
  if (fx.thorns) combat.playerStatus.thorns += fx.thorns;
  if (fx.heal) {
    const healed = healRun(run, fx.heal);
    events.push({ type: 'player-heal', amount: healed });
  }
  if (fx.clearFog) combat.fog = Math.max(0, combat.fog - fx.clearFog);
  if (fx.draw) drawCards(combat.piles, fx.draw, run.rng);
  events.push({ type: 'card-played', cardId: def.id, cardType: def.type });
  checkCombatEnd(run, combat);
  return { ok: true, reason: '', events };
}

function decayStatuses(status) {
  if (status.vulnerable > 0) status.vulnerable -= 1;
  if (status.weak > 0) status.weak -= 1;
}

export function endPlayerTurn(run, combat) {
  const events = [];
  discardHand(combat.piles);
  decayStatuses(combat.playerStatus);
  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    // Burn ticks before the enemy acts.
    if (enemy.status.burn > 0) {
      damageEnemy(run, combat, enemy, enemy.status.burn, events, 'Burn');
      enemy.status.burn -= 1;
      if (enemy.dead) continue;
    }
    enemy.block = 0;
    const intent = enemy.intent;
    enemy.hideIntent = false;
    if (intent) {
      if (intent.kind === 'attack') {
        const hits = intent.hits || 1;
        for (let h = 0; h < hits; h += 1) {
          let amount = intent.amount + enemy.status.strength;
          if (enemy.status.weak > 0) amount = Math.floor(amount * 0.75);
          damagePlayer(run, combat, Math.max(0, amount), events, enemy);
          if (run.hp <= 0) break;
        }
        if (intent.fog) addFog(run, combat, intent.fog);
        logLine(combat, enemy.name + ' strikes Lira.');
      } else if (intent.kind === 'block') {
        enemy.block += intent.amount;
        events.push({ type: 'enemy-block', enemy, amount: intent.amount });
        logLine(combat, enemy.name + ' armours itself with fog.');
      } else if (intent.kind === 'buff') {
        enemy.status.strength += intent.strength || intent.amount;
        events.push({ type: 'enemy-buff', enemy, amount: intent.amount });
        logLine(combat, enemy.name + ' grows bolder (+Strength).');
      } else if (intent.kind === 'debuff') {
        if (intent.fog) addFog(run, combat, intent.fog);
        if (intent.weak) combat.playerStatus.weak += intent.weak;
        events.push({ type: 'player-debuff', enemy });
        logLine(combat, enemy.name + ' breathes fog over Lira.');
      }
    }
    decayStatuses(enemy.status);
    if (run.hp <= 0) break;
  }
  checkCombatEnd(run, combat);
  if (!combat.over) {
    for (const enemy of combat.enemies) {
      if (!enemy.dead) enemyChooseIntent(combat, enemy);
    }
    startPlayerTurn(run, combat, false);
  }
  return events;
}

export function addFog(run, combat, amount) {
  let gained = amount;
  if (hasRelic(run, 'smoked-lens')) gained = Math.max(0, amount - 1);
  combat.fog += gained;
  if (gained > 0) logLine(combat, 'Fog thickens around Lira (+' + gained + ').');
  return gained;
}

export function checkCombatEnd(run, combat) {
  if (combat.over) return combat.over;
  if (run.hp <= 0) {
    combat.over = true;
    combat.victory = false;
    run.finished = 'defeat';
  } else if (combat.enemies.every((enemy) => enemy.dead)) {
    combat.over = true;
    combat.victory = true;
  }
  return combat.over;
}

export function incomingDamage(combat) {
  let total = 0;
  for (const enemy of combat.enemies) {
    if (enemy.dead || !enemy.intent || enemy.hideIntent) continue;
    if (enemy.intent.kind === 'attack') {
      let amount = enemy.intent.amount + enemy.status.strength;
      if (enemy.status.weak > 0) amount = Math.floor(amount * 0.75);
      total += Math.max(0, amount) * (enemy.intent.hits || 1);
    }
  }
  return total;
}
