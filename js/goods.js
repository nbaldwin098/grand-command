// Countries produce food, commodities and services from their real economies.
// Surplus is sold for daily income; shortages are imported at a cost.
// Oil output (a slice of commodities for producers) also prices the oil stock.
// The market lists World index, Oil, Food and Commodities — not services.
import { S } from './state.js';
import { clamp } from './util.js';
import { atWar } from './relations.js';
import { ZERO } from './config.js';
import { devBonus } from './build.js';

export const STOCKS = [
  { k: 'idx', name: 'World index', desc: 'Every country, weighted by its share of world GDP.' },
  { k: 'oil', name: 'Oil', desc: 'Crude and gas. Follows producer output, trade and wars.' },
  { k: 'food', name: 'Food', desc: 'Farms and food trade. Grows with harvests and deals.' },
  { k: 'com', name: 'Commodities', desc: 'Metals, minerals and raw materials.' },
];
// Kept so older UI imports of MARKETS still work; services is not a stock.
export const MARKETS = STOCKS;

const OIL = new Set(['Saudi Arabia', 'Russia', 'United States of America', 'Iran', 'Iraq', 'Kuwait', 'United Arab Emirates', 'Venezuela', 'Nigeria', 'Norway', 'Canada', 'Kazakhstan', 'Libya', 'Algeria', 'Qatar', 'Angola', 'Brazil', 'Mexico', 'China']);
const FOOD_H = {
  'Brazil': 0.22, 'United States of America': 0.14, 'Ukraine': 0.22, 'India': 0.18, 'Argentina': 0.18,
  'France': 0.10, 'Australia': 0.12, 'Canada': 0.12, 'Russia': 0.10, 'China': 0.10, 'Vietnam': 0.12,
  'Thailand': 0.12, 'Indonesia': 0.10, 'Turkey': 0.10, 'Poland': 0.08, 'Netherlands': 0.08,
};
const COM_H = {
  'Australia': 0.22, 'Chile': 0.22, 'Dem. Rep. Congo': 0.24, 'Peru': 0.16, 'South Africa': 0.14,
  'Canada': 0.12, 'Brazil': 0.10, 'China': 0.10, 'Russia': 0.14, 'Saudi Arabia': 0.16, 'Iran': 0.12,
  'Norway': 0.10, 'Indonesia': 0.10, 'Kazakhstan': 0.14, 'Zambia': 0.16, 'Mongolia': 0.14,
};
const SVC_H = {
  'United States of America': 0.18, 'United Kingdom': 0.20, 'India': 0.12, 'Germany': 0.12,
  'France': 0.12, 'Japan': 0.12, 'Singapore': 0.18, 'Switzerland': 0.16, 'Ireland': 0.14,
  'Netherlands': 0.12, 'South Korea': 0.10, 'China': 0.08, 'Canada': 0.10, 'Australia': 0.10,
};

function gdpOf(n) { return n.alive ? (n.gdp * (n.gi || 1)) : 0; }
export function worldGdp() { return S.NA.reduce((s, n) => s + gdpOf(n), 0); }

// Share of output in food / commodities / services (always sums to 1).
export function mixOf(n) {
  if (n._mix && n._mixK === n.name) return n._mix;
  // Poor countries farm more, mid-income dig more, rich ones sell services.
  const g = Math.log10(Math.max(400, n.gpc || 5000));
  let food = clamp(0.42 - (g - 3.5) * 0.18, 0.10, 0.55);
  let com = clamp(0.28 + (g < 4.2 ? 0.06 : -0.04), 0.12, 0.45);
  food += FOOD_H[n.name] || 0;
  com += COM_H[n.name] || 0;
  let svc = clamp(1 - food - com, 0.12, 0.75) + (SVC_H[n.name] || 0);
  const t = food + com + svc;
  n._mix = { food: food / t, com: com / t, svc: svc / t };
  n._mixK = n.name;
  return n._mix;
}

function health(n) {
  const w = (S.G && S.G.wars) ? S.G.wars.filter((x) => x.a === n.id || x.b === n.id).length : 0;
  return clamp(1 - w * 0.07 - (n.unrest > 65 ? 0.06 : 0) - (n.growth < 0 ? 0.04 : 0), 0.55, 1.08);
}
export function dealsOf(id) {
  const N = S.N; let c = 0;
  if (!S.TRD) return 0;
  for (let i = 0; i < N; i++) if (S.TRD[id * N + i]) c++;
  return c;
}

// Daily output of one good, in the same $M units as GDP/365.
function devOut(n) {
  const provs = S.P.filter((p) => p.owner === n.id && p.ctrl === n.id);
  if (!provs.length) return 1;
  const tot = provs.reduce((s, p) => s + p.n, 0) || 1;
  return 1 + provs.reduce((s, p) => s + devBonus(p) * p.n, 0) / tot;
}
export function produce(n, k) {
  const mix = mixOf(n), h = health(n), d = 1 + dealsOf(n.id) * 0.06;
  const daily = gdpOf(n) / 365 * h * d;
  const dev = (k === 'oil' || k === 'food' || k === 'com') ? devOut(n) : 1;
  if (k === 'oil') return daily * (OIL.has(n.name) ? 0.22 + (mix.com * 0.15) : mix.com * 0.03) * dev;
  if (k === 'food') return daily * mix.food * dev;
  if (k === 'com') return daily * mix.com * dev;
  if (k === 'svc') return daily * mix.svc;
  return 0;
}
// What the country uses each day.
export function need(n, k) {
  const pop = (n.pop || n.pop0 || 1e6) / 1e6;
  const rich = Math.max(0.4, (n.gpc || 5000) / 20000);
  if (k === 'food') return pop * 0.55 * (0.7 + rich * 0.3);
  if (k === 'com') return pop * 0.25 * (0.5 + rich * 0.8) + gdpOf(n) / 365 * 0.04;
  if (k === 'svc') return pop * 0.2 * rich + gdpOf(n) / 365 * 0.06;
  if (k === 'oil') return pop * 0.12 * rich + gdpOf(n) / 365 * 0.02;
  return 0;
}
export function surplus(n, k) { return produce(n, k) - need(n, k); }

export function worldOut(k) {
  return S.NA.reduce((s, n) => s + (n.alive ? produce(n, k) : 0), 0);
}

// Prices are the live world totals (no made-up starting constants).
export function livePrices() {
  const wars = (S.G && S.G.wars) ? S.G.wars.length : 0;
  let deals = 0, sanc = 0, N = S.N;
  if (S.TRD) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (S.TRD[i * N + j]) deals++;
  if (S.SAN) for (let i = 0; i < N * N; i++) if (S.SAN[i]) sanc++;
  const shock = (1 + deals * 0.004) * (1 - wars * 0.012) * (1 - Math.min(0.2, sanc * 0.002));
  return {
    idx: Math.max(1, worldGdp()),
    oil: Math.max(1, worldOut('oil') * 365 * shock),
    food: Math.max(1, worldOut('food') * 365 * shock),
    com: Math.max(1, worldOut('com') * 365 * shock),
  };
}

// Apply production to the treasury: sell surplus, pay for imports.
export function tickGoods(n) {
  if (!n.alive) return;
  const mk = S.G && S.G.mk, px = (mk && mk.px) || livePrices();
  // Convert a day's surplus of a good into money using that stock's share of world output.
  const cash = (k, p) => {
    const w = worldOut(k) || 1;
    return surplus(n, k) * (p / w);
  };
  n.sellD = cash('food', px.food) + cash('com', px.com) + cash('oil', px.oil);
  // Services are produced and traded for income, but are not a stock.
  n.svcD = surplus(n, 'svc');
  n.sellD += n.svcD;
  n.goods = {
    food: surplus(n, 'food'), com: surplus(n, 'com'), svc: surplus(n, 'svc'), oil: surplus(n, 'oil'),
  };
}

export function initMarket() {
  const G = S.G;
  const px = livePrices();
  G.mk = { px, hist: {}, hold: {}, paid: {}, deals: 0 };
  for (const m of STOCKS) { G.mk.hist[m.k] = [px[m.k]]; G.mk.hold[m.k] = 0; G.mk.paid[m.k] = 0; }
  G.mk.deals = countDeals();
}

function countDeals() {
  const N = S.N; let d = 0;
  if (!S.TRD) return 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (S.TRD[i * N + j]) d++;
  return d;
}

export function sign(a, b) { const N = S.N; S.TRD[a * N + b] = S.TRD[b * N + a] = 1; }
export function tickMarket() {
  const G = S.G, mk = G.mk, N = S.N; if (!mk) return;
  let deals = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    if (!S.TRD[i * N + j]) continue;
    if (atWar(i, j) || S.SAN[i * N + j] || S.SAN[j * N + i] || !S.NA[i].alive || !S.NA[j].alive) {
      S.TRD[i * N + j] = S.TRD[j * N + i] = 0; continue;
    }
    deals++;
  }
  mk.deals = deals;
  for (const n of S.NA) if (n.alive) n.tradeG = Math.min(1.2, dealsOf(n.id) * 0.08);
  // Prices are the live world totals — no random or fake AI trades.
  const px = livePrices();
  for (const k of ['idx', 'oil', 'food', 'com']) {
    mk.px[k] = px[k];
    const h = mk.hist[k] || (mk.hist[k] = []);
    h.push(mk.px[k]); if (h.length > 365) h.shift();
  }
}

export function weights(top = 10) {
  const tot = worldGdp() || 1;
  return S.NA.filter((n) => n.alive).map((n) => [n, gdpOf(n) / tot]).sort((a, b) => b[1] - a[1]).slice(0, top);
}
export function change(k, days = 30) {
  const h = S.G.mk.hist[k]; if (!h || h.length < 2) return 0;
  const a = h[Math.max(0, h.length - 1 - days)];
  return (h[h.length - 1] / a - 1) * 100;
}
export function buy(k, amount) {
  const mk = S.G.mk, n = S.NA[S.G.me];
  if (amount <= 0) amount = Math.max(1, n.daily * 2);
  n.treasury -= amount; mk.hold[k] += amount / mk.px[k]; mk.paid[k] += amount; return null;
}
export function sell(k, frac) {
  const mk = S.G.mk, n = S.NA[S.G.me];
  const sh = mk.hold[k] * frac; if (sh <= 0) return 'You hold none.';
  n.treasury += sh * mk.px[k]; mk.paid[k] *= 1 - frac; mk.hold[k] -= sh; return null;
}
export const value = (k) => S.G.mk.hold[k] * S.G.mk.px[k];
