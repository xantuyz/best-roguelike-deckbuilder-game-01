// The tower map: 15 floors, three lanes, branching paths. The player picks
// one connected room per floor and climbs to the Fog King on floor 15.

import { TOWER } from './config.js';

export const NODE_TYPES = {
  combat: { label: 'Combat', glyph: 'swords' },
  elite: { label: 'Elite', glyph: 'star' },
  rest: { label: 'Rest', glyph: 'flame' },
  treasure: { label: 'Treasure', glyph: 'gem' },
  shop: { label: 'Shop', glyph: 'coin' },
  event: { label: 'Mystery', glyph: 'question' },
  boss: { label: 'The Fog King', glyph: 'crown' },
};

function nodeTypeFor(floor, lane, rng) {
  if (floor === TOWER.bossFloor) return 'boss';
  if (floor === 1) return 'combat';
  if (TOWER.eliteFloors.indexOf(floor) !== -1) {
    // One elite guards each landing; the other lanes stay tempting.
    if (lane === 1) return 'elite';
    return lane === 0 ? 'combat' : 'rest';
  }
  if (floor === 14) return lane === 1 ? 'shop' : 'rest';
  if (floor === 8) return lane === 1 ? 'treasure' : rng.weighted([['combat', 6], ['event', 2], ['rest', 1]]);
  // A guaranteed breather before the crown: floor 13 always offers a shop lane.
  if (floor === 13 && lane === 0) return 'shop';
  return rng.weighted([
    ['combat', 55],
    ['event', 13],
    ['shop', 10],
    ['rest', 10],
    ['treasure', 7],
    ['elite', floor >= 9 ? 5 : 0],
  ]);
}

export function generateRunMap(rng) {
  const floors = [];
  for (let floor = 1; floor <= TOWER.floors; floor += 1) {
    const lanes = floor === TOWER.bossFloor ? [1] : [0, 1, 2];
    const row = lanes.map((lane) => ({
      id: 'f' + floor + 'l' + lane,
      floor,
      lane,
      type: nodeTypeFor(floor, lane, rng),
      next: [],
      visited: false,
    }));
    floors.push(row);
  }
  // Connect each room to the rooms one lane away on the floor above, and
  // make sure every room above has at least one path leading into it.
  for (let f = 0; f < floors.length - 1; f += 1) {
    const here = floors[f];
    const above = floors[f + 1];
    for (const node of here) {
      for (const target of above) {
        if (Math.abs(target.lane - node.lane) <= 1) node.next.push(target.id);
      }
    }
    for (const target of above) {
      const reachable = here.some((node) => node.next.indexOf(target.id) !== -1);
      if (!reachable) {
        let nearest = here[0];
        for (const node of here) {
          if (Math.abs(node.lane - target.lane) < Math.abs(nearest.lane - target.lane)) nearest = node;
        }
        nearest.next.push(target.id);
      }
    }
  }
  return { floors };
}

export function findNode(map, nodeId) {
  for (const row of map.floors) {
    for (const node of row) {
      if (node.id === nodeId) return node;
    }
  }
  return null;
}

export function reachableNodes(map, currentNodeId) {
  if (!currentNodeId) return map.floors[0].slice();
  const current = findNode(map, currentNodeId);
  if (!current) return [];
  return current.next.map((id) => findNode(map, id)).filter(Boolean);
}
