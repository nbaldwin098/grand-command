// Daily budget, growth, and manpower.
import { S } from './state.js';
import { clamp } from './util.js';

export const readyMan = (n) => {
  const army = n.army || n.A0;
  return Math.max(0, n.pop * 0.012 * (1 - n.unrest / 200) - army * 10000);
};
export const activePer = (n) => Math.round((n.army || n.A0) * 10000);
export const reservesOf = (n) => Math.round(n.pop * 0.018);
export const powerOf = (n) => {
  const ar = n.army || n.A0;
  const ships = (S.G && S.G.ships) ? S.G.ships.filter((s) => s.o === n.id).reduce((a, s) => a + s.hp, 0) : 0;
  return Math.round(ar * 8 + ships * 0.4 + Math.sqrt(Math.max(1, n.gdp)) * 0.09 + Object.keys(n.techs || {}).length * 8);
};
export function powerRank(id) {
  const alive = S.NA.filter((n) => n.alive);
  const scores = alive.map((n) => [n.id, powerOf(n)]).sort((a, b) => b[1] - a[1]);
  const i = scores.findIndex((s) => s[0] === id);
  return { s: scores[i] ? scores[i][1] : 0, r: i + 1, of: alive.length };
}

export function econ(n) {
  const P = S.P, G = S.G, N = S.N, NA = S.NA, SAN = S.SAN;
  let inc = 0, own = 0, occupiedLoss = 0, total = 0;
  for (const p of P) {
    if (p.owner === n.id) { own++; total += p.val; if (p.ctrl === n.id) inc += p.val; else occupiedLoss += p.val; }
    else if (p.ctrl === n.id && p.owner !== n.id) inc += p.val * 0.3;
  }
  let san = 0;
  if (SAN) for (let i = 0; i < N; i++) if (SAN[i * N + n.id]) san += Math.min(0.12, Math.sqrt(Math.max(1, NA[i].gdp)) / 800);
  const unF = 1 - n.unrest * 0.004;
  n.incD = inc * n.gi * (n.tax / 100) * unF * (1 + n.mod.inc) * (1 - Math.min(0.35, san));
  let army = 0; if (G) for (const a of G.armies) if (a.o === n.id) army += a.str;
  n.army = army;
  n.upD = army * n.upDiv;
  n.defD = n.daily * 0.04 * (n.def / 100) * (own ? inc / Math.max(1, total) : 0);
  n.infD = n.daily * 0.03 * (n.infra / 100);
  n.empD = n.daily * 0.05 * (n.emp / 100);
  let navyUp = 0;
  if (G && G.ships) for (const s of G.ships) if (s.o === n.id) navyUp += (s.up || 0);
  n.navyUp = navyUp;
  n.debtD = n.treasury < 0 ? -n.treasury * 0.0004 : 0;
  n.costD = n.upD + n.defD + n.infD + n.empD + n.debtD + navyUp;
  n.netD = n.incD - n.costD;
  n.own = own;
  const t = n.tax, i = n.intr, d = n.def, f = n.infra, e = n.emp;
  const eq = { growth: clamp(1.6 + f * 0.04 - (i - 5) * 0.28 - (t - 25) * 0.07 + (e * 0.005), -6, 9), jobless: 0, infl: 0, unrest: 0, res: 1 };
  eq.jobless = clamp(16 - e * 0.12 + (i - 5) * 0.5 - eq.growth * 0.7, 1.5, 40);
  eq.infl = clamp(3 + (5 - i) * 0.65 + d * 0.012 + (n.treasury < 0 ? 4 : 0), 0, 35);
  const war = G ? G.wars.filter((w) => w.a === n.id || w.b === n.id).length : 0;
  eq.unrest = clamp(8 + (t - 25) * 0.8 + eq.jobless * 0.7 + eq.infl * 0.6 + war * 3 + occupiedLoss / Math.max(1, total) * 60 - (n.mod.unrest * -1), 0, 100);
  eq.res = 1 + f * 0.004 + e * 0.002 + n.mod.res;
  n.eq = eq;
  n.rpD = (0.8 + Math.log10(Math.max(10, n.gdp)) * 0.55) * eq.res * (n.rpBoost || 1);
}

export function tickEconomy(n) {
  econ(n);
  n.treasury += n.netD;
  n.pp += 2 + n.mod.pp + (n.unrest < 20 ? 0.3 : 0);
  n.rp += n.rpD * 0.5;
  const k = 0.01;
  n.growth += (n.eq.growth - n.growth) * k;
  n.jobless += (n.eq.jobless - n.jobless) * k;
  n.infl += (n.eq.infl - n.infl) * k;
  n.unrest += (n.eq.unrest - n.unrest) * k;
  n.gi *= 1 + n.growth / 100 / 365;
  n.pop *= 1 + n.popG / 100 / 365;
  if (S.G.day % 7 === 0) {
    n.hist.str.push(n.army || 0);
    n.hist.man.push(readyMan(n));
    if (n.hist.str.length > 16) { n.hist.str.shift(); n.hist.man.shift(); }
  }
}

export const unrestLabel = (u) => (u >= 80 ? 'Uprising' : u >= 55 ? 'High unrest' : u >= 30 ? 'Unrest' : 'Stable');
export const ppRate = (n) => 2 + n.mod.pp + (n.unrest < 20 ? 0.3 : 0);
