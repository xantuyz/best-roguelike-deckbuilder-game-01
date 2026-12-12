# LENTERA: Menara Kabut

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/xantuyz/best-roguelike-deckbuilder-game-01/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/xantuyz/best-roguelike-deckbuilder-game-01/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder about Lira, keeper of the last lantern, climbing a
fog-drowned tower of fifteen floors to relight the beacon at its crown.
Every room is a card battle; every card is lantern fire.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
the printed address). No network, no build step, no dependencies.

- **Map:** click a glowing room to enter it — Combat, Elite, Rest, Treasure,
  Shop, Mystery, and the Fog King on floor 15. Your path burns amber behind you.
- **Combat:** you draw 5 cards and get 3 Ember each turn. Click a card, then
  click an enemy. Enemy **intents** above their heads show exactly what they
  will do next — plan your Block around them, then press **END TURN**.
- **Kindle:** some cards bank Kindle tokens. Click the Kindle meter (or press
  K) to burn one for +1 Ember whenever you need it.
- **Fog:** enemies thicken the Fog around you; at 5 Fog your most expensive
  card locks for a turn. Gust and Smoked Glass clear it.
- **Lantern Light:** fire cards raise the Light; at 5+, every fire card deals
  +2 damage. Build a fire deck and keep it blazing.
- **Deckbuilding:** after each victory choose 1 of 3 cards (or skip — a thin
  deck draws true). Rest sites heal or upgrade; the shop sells cards and
  relics and will remove a card from your deck for gold.
- **Keys:** Space/E end turn · 1–7 play a card · D deck · K burn Kindle ·
  M mute · P pause · Esc close/cancel.

Win by defeating the Fog King on floor 15. Lose, and the fog takes Lira —
start a new run with a new map, new draws, and a new plan.

## Structure

Vanilla ES modules, one job per file: `config` (tuning), `random` (seeded
RNG), `cards`, `enemies`, `relics`, `map` (15-floor room graph), `deck`
(piles), `combat` (pure turn engine), `run` (run state, rewards, shop),
`audio` (synthesised WebAudio), `input`, `render` (all canvas art, procedural),
`shots` (deterministic screenshot staging), `main` (boot + state machine).
All art and sound are generated in code — no external assets.
