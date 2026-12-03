# Grand Command

A phone-first, real-time grand strategy game on a world map. Play it at
[nbaldwin098.github.io/grand-command](https://nbaldwin098.github.io/grand-command/).

This is a static site. There is no build step: open `index.html` over HTTP
(GitHub Pages, or any local server). ES modules and `data/world.json` will not
load from a `file://` URL.

Current build is **v7**. Start a new game if an older save will not load
(`gc_save_v6` still loads). A sibling game, Grand Command Zero, lives in a
separate repo and is not part of this tree.

## Layout

```
index.html              page shell
css/style.css           all styles
data/world.json         public-domain country borders
js/main.js              boot, frame loop, test hooks
js/state.js             shared mutable state (S)
js/catalog.js           static data (ISO codes, techs, ship types)
js/config.js            build flags (this tree is the main game)
js/util.js              helpers, sound, money formatting (M/B/T/Qa/Qi/Sx/Sp)
js/map.js               rasterize borders into provinces
js/economy.js           budget, unclamped growth, conquest GDP transfer
js/goods.js             GDP mix, production, surplus, live market prices
js/build.js             province development and forts
js/aid.js               ally gifts, sized as a share of what the giver has
js/rebels.js            unrest-driven breakaways
js/politics.js          factions, decrees, instant parliament votes
js/research.js          tech tree
js/military.js          armies, land combat, occupation
js/navy.js              warships, carriers, subs, transports
js/airforce.js          wings and strikes
js/missiles.js          conventional missile strikes
js/nuclear.js           nuclear programs
js/market.js            thin re-export of the live goods market
js/relations.js         ally / at-war checks
js/diplomacy.js         war, peace, alliances, betrayal
js/ai.js                nation AI
js/sim.js               new game and the daily tick
js/save.js              local saves
js/render.js            land, fronts, labels, armies, ships
js/render/water.js      baked ocean depth, shimmer and foam
js/ui/hud.js            left nav and the 3-cell bottom bar
js/ui/modals.js         panels, including Settings
js/ui/input.js          touch, pan, pinch, nation picker
js/ui/province.js       province info, Build here, Naval invasion, Push
js/ui/panels/           economy, politics, diplomacy, military, market, more
```

Older snapshots stay at `/v1.html`, `/v2.html`, `/v3/` and `/v4/`.

## How the economy works (v7)

- Every country starts with a set population and GDP. That GDP is split
  **30% food, 30% commodities, 20% oil, 20% services**, then skewed to what
  the country really makes, and normalized to 100%.
- Production of each good is that share of current GDP. Surplus is sold for
  daily income; shortfalls are imported. **Oil, food and commodities** are
  stocks on the market, plus the world index. **Services** are produced for
  income only, not a stock.
- Market prices move only from real production, demand, trade deals and
  sanctions. There is no fake AI trading. A war that involves a major oil
  producer raises the oil price and hits importers.
- Growth has **no hard cap** (no −8% / +12% clamp). A country can reach a
  quadrillion GDP if you push policy or wait at 8×. Growth comes from
  financial policy, trade deals, ally gifts, political policy, and low unrest
  (high unrest hurts). Faster growth does **not** add inflation or debt.
- Winning a war and taking land in the peace deal transfers that province's
  GDP, people and production, and gives a short conquest growth boost.
- Conquered land starts unhappy. If unrest stays maxed, rebels can split off.
- **More › World rankings** lists countries by GDP. **More › Rankings** is
  still military power.
- The game never ends on its own. At 100% world control a screen asks if you
  want to start a new game.

## Controls

- Pinch to zoom, drag to pan, tap a country or a unit.
- Bottom bar shows only treasury, political power and the date.
- Game speed (1× / 2× / 4× / 8×) and pause live in **Settings** (gear in the left nav).
- Space still pauses.
- Tap your land for province info and **Build here**. Tap foreign land for
  **Naval invasion** and **Push towards here** (you'll be asked to declare war
  first if you are not already at war).
