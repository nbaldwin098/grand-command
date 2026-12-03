// Research tree and modifiers.
import { S } from './state.js';

export const TECHS = [];
(function () {
  const D = {
    eco: ['Economy & Science', [['Industrial Base', '+6% tax income', { inc: 0.06 }], ['Computing', '+15% research speed', { res: 0.15 }], ['Free Markets', '+6% tax income', { inc: 0.06 }], ['Automation', '+8% tax income', { inc: 0.08 }], ['Quantum Labs', '+25% research speed', { res: 0.25 }]]],
    gov: ['Government', [['Civil Service', '+0.5 political power/day', { pp: 0.5 }], ['State Media', '-4 unrest', { unrest: -4 }], ['Efficient Cabinet', '+0.7 political power/day', { pp: 0.7 }], ['Welfare State', '-6 unrest', { unrest: -6 }], ['Digital Government', '+1 political power/day', { pp: 1 }]]],
    arm: ['Army', [['Modern Rifles', '+8% army attack', { atk: 0.08 }], ['Body Armor', '+10% army defence', { def: 0.1 }], ['Mechanized Corps', '+12% army speed', { spd: 0.12 }], ['Combined Arms', '+10% attack and defence', { atk: 0.1, def: 0.1 }], ['Precision Fire', '+15% army attack', { atk: 0.15 }]]],
    nav: ['Navy', [['Landing Craft', '+15% sea speed', { sea: 0.15 }], ['Coastal Defence', '+8% defence', { def: 0.08 }], ['Fleet Escorts', '+20% sea speed', { sea: 0.2 }], ['Amphibious Doctrine', '+8% attack', { atk: 0.08 }], ['Carrier Group', '+25% sea speed', { sea: 0.25 }]]]
  };
  for (const k in D) D[k][1].forEach((t, i) => TECHS.push({ id: k + (i + 1), cat: k, catName: D[k][0], tier: i + 1, name: t[0], desc: t[1], mod: t[2] }));
})();
export const TBY = {};
TECHS.forEach((t) => { TBY[t.id] = t; });

export function recalcMods(n) {
  const m = { inc: 0, pp: 0, res: 0, atk: 0, def: 0, spd: 0, sea: 0, unrest: 0, eco: 0 };
  for (const id in n.techs) { const t = TBY[id]; for (const k in t.mod) m[k] += t.mod[k]; }
  n.mod = m;
}

export const techCost = (n, t) => Math.round(30 * t.tier * (1 + n.A0 / 200));
export const techDays = (t) => 10 + 40 * t.tier;

export function startTech(n, t, slot) {
  const c = techCost(n, t);
  if (n.rp < c || n.techs[t.id] || n.slots[slot]) return false;
  n.rp -= c;
  n.slots[slot] = { id: t.id, left: techDays(t) };
  return true;
}

export function nextTech(n) {
  const open = TECHS.filter((t) => !n.techs[t.id] && (t.tier === 1 || n.techs[t.cat + (t.tier - 1)]) && !n.slots.some((s) => s && s.id === t.id));
  if (!open.length) return null;
  return open[(S.R() * open.length) | 0];
}

export function tickResearch(n) {
  for (let s = 0; s < 2; s++) {
    const sl = n.slots[s];
    if (!sl) continue;
    sl.left -= 1 * (n.eq.res);
    if (sl.left <= 0) {
      n.techs[sl.id] = 1;
      n.slots[s] = null;
      recalcMods(n);
      return TBY[sl.id];
    }
  }
  return null;
}
