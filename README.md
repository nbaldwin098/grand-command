# Grand Command

A phone-first, real-time grand strategy game on a world map. Play it at
[nbaldwin098.github.io/grand-command](https://nbaldwin098.github.io/grand-command/).

This is a static site. There is no build step: open `index.html` over HTTP
(GitHub Pages, or any local server). ES modules and `data/world.json` will not
load from a `file://` URL.

## Layout

```
index.html          page shell
css/style.css       all styles
data/world.json     public-domain country borders
js/main.js          boot and the frame loop
js/state.js         shared mutable state (S)
js/catalog.js       static data (ISO codes, techs, ship types)
js/util.js          helpers and sound
js/map.js           rasterize borders into provinces
js/economy.js       budget, growth, manpower
js/politics.js      decrees and unrest helpers
js/research.js      tech tree
js/military.js      armies, land combat, occupation
js/navy.js          warships, carriers, subs, transports
js/relations.js     ally / at-war checks
js/diplomacy.js     war, peace, alliances, betrayal
js/ai.js            nation AI
js/sim.js           new game and the daily tick
js/render.js        land, fronts, labels, armies, ships
js/render/water.js  baked ocean depth, shimmer and foam
js/ui/hud.js        left nav and the 3-cell bottom bar
js/ui/modals.js     panels, including Settings
js/ui/input.js      touch, pan, pinch, nation picker
```

Older snapshots stay at `/v1.html` and `/v2.html`.

## Controls

- Pinch to zoom, drag to pan, tap a country or a unit.
- Bottom bar shows only treasury, political power and the date.
- Game speed (1× / 2× / 4× / 8×) and pause live in **Settings** (gear in the left nav).
- Space still pauses.
