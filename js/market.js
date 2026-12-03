import { ZERO } from './config.js';
// Stock market: a GDP-weighted world index plus Oil, Food, Commodities and Services, driven by trade deals, wars, sanctions and nuclear fear.
import { S } from './state.js';
import { hash, clamp } from './util.js';
import { atWar } from './relations.js';

export const MARKETS = [
  { k: 'idx', name: 'World 500', desc: 'Every country, weighted by its share of world GDP.' },
  { k: 'oil', name: 'Oil', desc: 'Energy. Hit hard by wars and sanctions on producers.' },
  { k: 'food', name: 'Food', desc: 'Farming and food trade. Steady, grows with trade deals.' },
  { k: 'com', name: 'Commodities', desc: 'Metals and raw materials. Swings with industry and war.' },
  { k: 'svc', name: 'Services', desc: 'Finance, tech and tourism. Loves peace and open trade.' },
];
const SECT = ['oil', 'food', 'com', 'svc'];
const OIL = new Set(['Saudi Arabia', 'Russia', 'United States of America', 'Iran', 'Iraq', 'Kuwait', 'United Arab Emirates', 'Venezuela', 'Nigeria', 'Norway', 'Canada', 'Kazakhstan', 'Libya', 'Algeria', 'Qatar', 'Angola']);

// Each country's exposure to the four sectors.
function exposure(n) {
  const e = { oil: OIL.has(n.name) ? 0.35 : 0.04 + hash(n.name + 'o') * 0.06, food: 0.1 + (n.gpc < 8000 ? 0.15 : 0) + hash(n.name + 'f') * 0.08, com: 0.12 + hash(n.name + 'c') * 0.12, svc: 0.15 + Math.min(0.35, n.gpc / 120000) };
  const t = e.oil + e.food + e.com + e.svc; for (const k in e) e[k] /= t; return e;
}

export function initMarket() {
  const G = S.G;
  G.mk = { px: { idx: 1000, oil: 80, food: 50, com: 120, svc: 200 }, hist: {}, hold: {}, paid: {}, deals: 0, base0: 0 };
  for (const m of MARKETS) { G.mk.hist[m.k] = [G.mk.px[m.k]]; G.mk.hold[m.k] = 0; G.mk.paid[m.k] = 0; }
  for (const n of S.NA) n.expo = exposure(n);
  G.mk.base0 = worldGdp();
  // A few starting trade deals between friendly big economies.
  const big = S.NA.filter((n) => n.alive).sort((a, b) => b.gdp - a.gdp).slice(0, 30);
  for (let i = 0; i < big.length && !ZERO; i++) for (let j = i + 1; j < big.length; j++) if (S.R() < 0.08 && !atWar(big[i].id, big[j].id)) sign(big[i].id, big[j].id);
}

const worldGdp = () => S.NA.reduce((s, n) => s + (n.alive ? n.gdp * (n.gi || 1) * health(n) : 0), 0);
function health(n) {
  const w = S.G.wars.filter((x) => x.a === n.id || x.b === n.id).length;
  return clamp(1 - w * 0.06 - (n.unrest > 65 ? 0.05 : 0) - (n.growth < 0 ? 0.04 : 0), 0.6, 1.05);
}
export function weights(top = 10) {
  const tot = worldGdp() || 1;
  return S.NA.filter((n) => n.alive).map((n) => [n, n.gdp * (n.gi || 1) * health(n) / tot]).sort((a, b) => b[1] - a[1]).slice(0, top);
}

export function sign(a, b) { const N = S.N; S.TRD[a * N + b] = S.TRD[b * N + a] = 1; }
export function dealsOf(id) { let c = 0; for (let i = 0; i < S.N; i++) if (S.TRD[id * S.N + i]) c++; return c; }

export function tickMarket() {
  const G = S.G, mk = G.mk, N = S.N; if (!mk) return;
  // Wars and sanctions cancel deals; AI signs new ones with friends.
  let deals = 0, sanc = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    if (!S.TRD[i * N + j]) continue;
    if (atWar(i, j) || S.SAN[i * N + j] || S.SAN[j * N + i] || !S.NA[i].alive || !S.NA[j].alive) { S.TRD[i * N + j] = S.TRD[j * N + i] = 0; continue; }
    deals++;
  }
  for (let i = 0; i < N * N; i++) if (S.SAN[i]) sanc++;
  if (S.R() < 0.3) {
    const a = S.NA[(S.R() * N) | 0], b = S.NA[(S.R() * N) | 0];
    if (a.alive && b.alive && a !== b && (!ZERO || G.day > 60) && a.id !== G.me && b.id !== G.me && !atWar(a.id, b.id) && !S.SAN[a.id * N + b.id] && (S.OP[a.id * N + b.id] || 0) > 0) sign(a.id, b.id);
  }
  mk.deals = deals;
  // Trade deals lift both partners' growth.
  for (const n of S.NA) if (n.alive) n.tradeG = Math.min(1.2, dealsOf(n.id) * 0.08);
  const wars = G.wars.length, prog = S.NA.filter((n) => n.alive && n.nuke && n.nuke.st === 'prog').length;
  const fear = prog * 0.0012 + (G.nukeScare || 0);
  G.nukeScare = (G.nukeScare || 0) * 0.9;
  // World index follows GDP-weighted output.
  const target = 1000 * worldGdp() / (mk.base0 || 1);
  mk.px.idx += (target - mk.px.idx) * 0.08 + mk.px.idx * ((S.R() - 0.5) * 0.008 - fear);
  // Sectors: trade deals push them up, wars, sanctions and nuclear fear pull them down.
  const tr = deals / Math.max(20, N);
  const drift = { oil: 0.0002 + tr * 0.0012 - wars * 0.00018 - sanc * 0.00001, food: 0.00025 + tr * 0.0009 - wars * 0.00008, com: 0.0002 + tr * 0.0011 - wars * 0.00012, svc: 0.0003 + tr * 0.0015 - wars * 0.0002 - sanc * 0.00001 };
  const vol = { oil: 0.018, food: 0.007, com: 0.012, svc: 0.01 };
  for (const k of SECT) mk.px[k] = Math.max(1, mk.px[k] * (1 + drift[k] - fear + (S.R() - 0.5) * 2 * vol[k]));
  for (const m of MARKETS) { const h = mk.hist[m.k]; h.push(mk.px[m.k]); if (h.length > 365) h.shift(); }
}

export function change(k, days = 30) {
  const h = S.G.mk.hist[k], a = h[Math.max(0, h.length - 1 - days)];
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
