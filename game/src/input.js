// Input as named actions: mouse clicks land on hit boxes the renderer
// registered, and keys map to actions (End Turn, Deck, Map, Pause, Mute).

export const KEY_ACTIONS = {
  ' ': 'end-turn',
  Enter: 'end-turn',
  e: 'end-turn',
  d: 'deck',
  m: 'mute',
  p: 'pause',
  Escape: 'close-overlay',
  k: 'burn-kindle',
  1: 'hand-0',
  2: 'hand-1',
  3: 'hand-2',
  4: 'hand-3',
  5: 'hand-4',
  6: 'hand-5',
  7: 'hand-6',
};

export function actionForKey(key) {
  return KEY_ACTIONS[key] || KEY_ACTIONS[String(key).toLowerCase()] || null;
}

export function canvasPoint(canvas, event, field) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * field.width,
    y: ((event.clientY - rect.top) / rect.height) * field.height,
  };
}

export function hitTest(hits, point) {
  // Later hits are drawn on top, so search from the end.
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const hit = hits[i];
    if (point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h) {
      return hit;
    }
  }
  return null;
}

export function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
