// Deck piles for one combat: draw pile, hand, discard pile, exhaust pile.
// When the draw pile runs out the discard pile is shuffled back in.

export function createPiles(deckInstances, rng) {
  return {
    drawPile: rng.shuffle(deckInstances),
    hand: [],
    discardPile: [],
    exhaustPile: [],
  };
}

export function drawCards(piles, count, rng) {
  // Hand cap of ten keeps the fan readable and the choices honest.
  const room = Math.max(0, 10 - piles.hand.length);
  count = Math.min(count, room);
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (piles.drawPile.length === 0) {
      if (piles.discardPile.length === 0) break;
      piles.drawPile = rng.shuffle(piles.discardPile);
      piles.discardPile = [];
    }
    const card = piles.drawPile.pop();
    piles.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function discardHand(piles) {
  for (const card of piles.hand) piles.discardPile.push(card);
  piles.hand = [];
}

export function removeFromHand(piles, uid) {
  const index = piles.hand.findIndex((card) => card.uid === uid);
  if (index === -1) return null;
  return piles.hand.splice(index, 1)[0];
}

export function pileCounts(piles) {
  return {
    draw: piles.drawPile.length,
    hand: piles.hand.length,
    discard: piles.discardPile.length,
    exhaust: piles.exhaustPile.length,
  };
}
