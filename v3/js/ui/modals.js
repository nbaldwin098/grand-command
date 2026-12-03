// All panels, the selected-province sheet, and action buttons.
import { S } from '../state.js';
import { $, $$, fmtM, fmtPop, fmtN, AU, setSnd, SFX, clamp } from '../util.js';
import { WAR_PP } from '../catalog.js';
import { TECHS, TBY, startTech, techCost, techDays } from '../research.js';
import { econ, readyMan, activePer, reservesOf, powerOf, powerRank, unrestLabel, ppRate } from '../economy.js';
import { DECREES, applyDecree } from '../politics.js';
import { allied, atWar } from '../relations.js';
import {
  declareWar, makePeace, formAlliance, leaveAlliance, warOf, warScore, demandCost,
  warCheck, frontInfo, warMood, ideoFit, evalPeace,
} from '../diplomacy.js';
import { armyStr, recruit, spawn, addTroops } from '../military.js';
import { SHIPS, buildShip, shipCost, portsOf, myShips, loadArmy, unloadShip, carrierStrike, shipsAt } from '../navy.js';
import { neighNations } from '../map.js';
import { flag, news, toast, navBadges, hudUpdate, buildNav, buildBar, hudHide, IC } from './hud.js';
import { makeHighlight, makeHighlightMulti, focusNation, worldFit, barH, paintAll, paintFront, updateLabels, camTo } from '../render.js';
import { newGame } from '../sim.js';

const ovs = () => $('#ovs');

export const HELP = {
  eco: 'Set taxes and spending with the sliders. The four boxes show money today; the footer shows where the economy settles once everything has built up.',
  pol: 'Unrest lives here, not on the bottom bar. Spend political power on decrees. You also spend it from Diplomacy.',
  mil: 'Recruit divisions in provinces you fully control. The Navy tab builds warships, carriers, subs and transports at your ports.',
  dip: 'You can declare war on any country, including allies (that breaks the alliance). If you cannot, the button tells you why. Cost is always 25 PP.',
  res: 'Two research slots. Green nodes are finished. Each tier costs more points and takes more days.',
  inf: 'Politics, economy and military of the selected country (or your own).',
  set: 'Game speed and pause live only here. Sound and a new game are here too, plus rankings and a short how-to.',
};

function spend(n, pp) {
  if (n.pp < pp) { SFX.deny(); return false; }
  n.pp -= pp; return true;
}
function kv(rows) {
  return `<div class="kv">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>`;
}
function slider(k, label, min, max, unit, fx) {
  const n = S.NA[S.G.me];
  return `<div class="sl"><div class="t"><span>${label}</span><span id="sv-${k}">${n[k]}${unit}</span></div>${fx ? `<div class="fx" id="fx-${k}">${fx(n)}</div>` : ''}<input type="range" min="${min}" max="${max}" value="${n[k]}" data-s="${k}" data-u="${unit}"></div>`;
}
function budgetTop() {
  const n = S.NA[S.G.me];
  return `<div class="grid4"><div class="stat"><small>Treasury</small><b class="${n.treasury >= 0 ? 'pos' : 'neg'}">${fmtM(n.treasury)}</b></div><div class="stat"><small>Income / day</small><b class="pos">+${fmtM(n.incD)}</b></div><div class="stat"><small>Costs / day</small><b class="neg">-${fmtM(n.costD)}</b></div><div class="stat"><small>Net / day</small><b class="${n.netD >= 0 ? 'pos' : 'neg'}">${n.netD >= 0 ? '+' : ''}${fmtM(n.netD)}</b></div></div>`;
}
function taxFx(n) { const g = ((n.tax - 25) * -0.07).toFixed(1), u = Math.round((n.tax - 25) * 0.8); return `${n.tax}% of GDP · +${fmtM(n.incD)} a day · growth ${g} pts · unrest ${u >= 0 ? '+' : ''}${u} pts`; }
function defFx(n) { return `${fmtM(n.defD)} a day · ${n.def >= 100 ? 'conscription active · ' : ''}army upkeep ${fmtM(n.upD)}`; }
function budgetSum() {
  const n = S.NA[S.G.me], e = n.eq, ub = Math.round((n.tax - 25) * 0.8);
  return `<div class="foot"><div style="font-size:11px;letter-spacing:.6px;color:var(--or2);font-weight:800;margin-bottom:6px">WHEN EVERYTHING HAS BUILT UP</div>Growth <b>${e.growth >= 0 ? '+' : ''}${e.growth.toFixed(1)}%</b> &nbsp; Jobless <b>${e.jobless.toFixed(1)}%</b> &nbsp; Inflation <b>${e.infl.toFixed(1)}%</b> &nbsp; Unrest from the budget <b>${ub >= 0 ? '+' : ''}${ub} pts</b> &nbsp; Research speed <b>${e.res >= 1 ? '+' : ''}${((e.res - 1) * 100).toFixed(0)}%</b> &nbsp; Budget <b class="${n.netD >= 0 ? 'pos' : 'neg'}">${n.netD >= 0 ? '+' : ''}${fmtM(n.netD)} a day</b></div>`;
}
function spark(arr, col) {
  const a = (!arr || arr.length < 2) ? [1, 1.05, 1] : arr;
  const mn = Math.min(...a), mx = Math.max(...a), sp = mx - mn || 1;
  const pts = a.map((v, i) => `${(i / (a.length - 1)) * 100},${26 - ((v - mn) / sp) * 22}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none"><polyline fill="none" stroke="${col || '#ff9d2e'}" stroke-width="2.2" points="${pts}"/></svg>`;
}
function natCard(id) {
  const n = S.NA[id];
  return `<div class="row" data-a="pickn" data-v="${id}" style="cursor:pointer">${flag(id)}<div style="flex:1"><b>${n.name}</b><div class="dim" style="font-size:12px">${n.iso} · ${fmtPop(n.pop)} · ${fmtM(n.gdp)}</div></div><b>${Math.round(n.army || n.A0)} div</b></div>`;
}
function ciHead(n) {
  const status = n.alive ? 'SOVEREIGN STATE' : (S.P.some((p) => p.owner === n.id) ? 'GOVERNMENT IN EXILE' : 'DEFEATED');
  return `<div class="cihead">${flag(n.id).replace('class="fl"', 'class="fl big"')}<div><div class="dim" style="font-size:11px;letter-spacing:.8px;font-weight:800">${status}</div><h3>${n.name}</h3><div class="dim">${n.iso} · ${n.ideo}</div></div></div>`;
}

export function dipTarget() {
  let t = S.G.dipN;
  if (t == null || t === S.G.me || !S.NA[t] || !S.NA[t].alive) {
    const nb = neighNations(S.G.me).filter((x) => S.NA[x].alive);
    t = nb.length ? nb.sort((a, b) => armyStr(b) - armyStr(a))[0] : (S.G.me === 0 ? 1 : 0);
  }
  return t;
}

function warButton(me, t) {
  const chk = warCheck(me, t);
  if (chk.already) return `<div class="dim">You are already at war with ${S.NA[t].name}.</div>`;
  const cls = chk.ok ? 'rd' : '';
  const label = chk.confirm === 'ally' ? `Attack ally · ${WAR_PP} PP` : `Declare war · ${WAR_PP} PP`;
  return `<button class="b ${cls}" data-a="wartry" data-v="${t}">${label}</button>${!chk.ok ? `<div class="war-why">${chk.reason}</div>` : ''}`;
}

function dipBody() {
  const G = S.G, me = S.NA[G.me], tab = S.M.tab, N = S.N;
  if (tab === 'war') {
    const wars = G.wars.filter((w) => w.a === G.me || w.b === G.me);
    if (!wars.length) return `<div class="card">You are at peace. Open <b>Selected country</b> or <b>All countries</b> to declare war (always ${WAR_PP} PP).</div>`;
    return wars.map((w) => {
      const foe = w.a === G.me ? w.b : w.a, sc = warScore(w, G.me), fi = frontInfo(G.me, foe);
      return `<div class="card">${flag(foe)} <b>${S.NA[foe].name}</b> · ${warMood(sc)}
        <div class="bar" style="margin:8px 0"><i style="width:${clamp(50 + sc / 2, 2, 98)}%"></i></div>
        ${kv([['War score', (sc >= 0 ? '+' : '') + sc.toFixed(0)], ['Your casualties', fmtN(w.a === G.me ? w.cas.a : w.cas.b)], ['Theirs', fmtN(w.a === G.me ? w.cas.b : w.cas.a)], ['Front', fi.terr + (fi.slow ? ` (${fi.slow}% slower)` : '')], ['Land / sea approaches', fi.land + ' / ' + fi.sea]])}
        <div class="btns" style="margin-top:8px"><button class="b" data-a="offerp" data-v="${foe}">Offer peace</button></div></div>`;
    }).join('');
  }
  if (tab === 'nb') {
    const nb = neighNations(G.me).filter((i) => S.NA[i].alive);
    return nb.length ? nb.map(natCard).join('') : `<div class="card">No neighbours on the map.</div>`;
  }
  if (tab === 'al') {
    if (me.al < 0) return `<div class="card">You are not in an alliance.</div><div class="btns"><button class="b or ${me.pp < 60 ? 'off' : ''}" data-a="create">Found an alliance · 60 PP</button></div>`;
    const A = S.ALS[me.al];
    return `<div class="card"><h4>${A.name}</h4>${[...A.members].filter((i) => S.NA[i].alive).map(natCard).join('')}</div><div class="btns"><button class="b rd" data-a="leave">Leave alliance</button></div>`;
  }
  if (tab === 'all') {
    const q = (S.M.q || '').toLowerCase();
    const list = S.NA.filter((n) => n.alive && n.id !== G.me && (!q || n.name.toLowerCase().includes(q) || (n.iso || '').toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
    return `<input id="natq" placeholder="Search any country…" value="${S.M.q || ''}" style="width:100%;margin-bottom:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--ln);background:var(--pan2)">
      <div class="list">${list.slice(0, 80).map(natCard).join('')}</div>`;
  }
  // selected country
  const t = dipTarget(); const n = S.NA[t];
  const rel = allied(G.me, t) ? 'Ally' : atWar(G.me, t) ? 'At war' : S.NAP[G.me * N + t] ? 'Non-aggression pact' : 'Neutral';
  const op = Math.round(S.OP[t * N + G.me] || 0);
  return `<div class="card">${ciHead(n)}${kv([['Relation', rel], ['Their opinion of you', (op >= 0 ? '+' : '') + op], ['Army', Math.round(n.army || n.A0) + ' divisions'], ['Alliance', n.al >= 0 ? S.ALS[n.al].name : 'None']])}
    <div class="btns" style="margin-top:10px">
      ${warButton(G.me, t)}
      <button class="b ${me.pp < 40 || allied(G.me, t) || atWar(G.me, t) ? 'off' : ''}" data-a="ally" data-v="${t}">Invite to alliance · 40 PP</button>
      <button class="b ${me.pp < 20 || S.NAP[G.me * N + t] || atWar(G.me, t) ? 'off' : ''}" data-a="nap" data-v="${t}">Non-aggression pact · 20 PP</button>
      <button class="b" data-a="info" data-v="${t}">Country info</button>
    </div></div>`;
}

function navyBody() {
  const G = S.G, n = S.NA[G.me];
  const ports = portsOf(G.me);
  const mine = myShips(G.me);
  let html = `<div class="dim" style="margin-bottom:8px">Build at a port you control. Ships fight on the water, block routes, and (for transports) carry divisions. Carriers can strike a nearby coastal province.</div>`;
  if (!ports.length) html += `<div class="card">You have no ports under your control.</div>`;
  else {
    const at = (S.M.port != null && ports.some((p) => p.id === S.M.port)) ? S.M.port : ports[0].id;
    S.M.port = at;
    html += `<div class="card"><h4>Build at</h4><select data-a="port">${ports.map((p) => `<option value="${p.id}" ${p.id === at ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
      <div class="btns" style="margin-top:8px">${Object.values(SHIPS).map((d) => {
        const cost = shipCost(G.me, d.id);
        return `<button class="b or ${n.treasury < cost ? 'off' : ''}" data-a="bship" data-v="${d.id}">${d.name} · ${fmtM(cost)}</button>`;
      }).join('')}</div>
      <div class="dim" style="margin-top:8px">${Object.values(SHIPS).map((d) => `<div><b>${d.name}</b> — ${d.desc}</div>`).join('')}</div>
    </div>`;
  }
  html += `<div class="card"><h4>Your fleet · ${mine.length} ships · upkeep ${fmtM(n.navyUp || 0)} / day</h4>`;
  if (!mine.length) html += `No ships yet.`;
  else {
    for (const s of mine) {
      const p = S.P[s.at];
      html += `<div class="row" data-a="selship" data-v="${s.id}" style="cursor:pointer">${flag(s.o)}<div style="flex:1"><b>${SHIPS[s.type].name}</b><div class="dim" style="font-size:12px">${p.name} · hull ${Math.ceil(s.hp)}/${s.max}${s.cargo.length ? ` · cargo ${s.cargo.reduce((a, c) => a + c.str, 0).toFixed(0)}` : ''}${s.type === 'carrier' && s.strikeCd ? ` · strike in ${s.strikeCd}d` : ''}</div></div></div>`;
    }
  }
  html += `</div>`;
  return html;
}

function milBody() {
  const G = S.G, n = S.NA[G.me]; econ(n);
  if (S.M.tab === 'navy') return navyBody();
  const rk = powerRank(G.me);
  const spots = S.P.filter((p) => p.owner === G.me && p.ctrl === G.me);
  let html = `<div class="card" style="color:var(--or)"><b>Superpower strength ${rk.s} · #${rk.r} of ${rk.of}</b></div>
    <div class="grid2"><div class="card"><h4>Military strength</h4><b>${Math.round(n.army)} divisions</b>${spark(n.hist.str, '#ff8a4a')}</div>
    <div class="card"><h4>Ready manpower (live)</h4><b>${fmtN(readyMan(n))}</b>${spark(n.hist.man, '#5ec8ff')}</div>
    <div class="card"><h4>Active personnel ${n.def >= 100 ? '+' + Math.round((n.def - 80) * 0.4) + '% (conscription)' : ''}</h4><b>${fmtN(activePer(n))}</b></div>
    <div class="card"><h4>Reserves · paramilitary</h4><b>${fmtN(reservesOf(n))}</b></div></div>`;
  const cap = spots.find((p) => p.cap) || spots[0];
  if (cap) {
    const c3 = 3 * n.recCost, c8 = 8 * n.recCost;
    html += `<div class="card"><h4>Recruit at ${cap.name}</h4><div class="btns">
      <button class="b or ${n.treasury < c3 ? 'off' : ''}" data-a="reccap" data-v="3">+3 div · ${fmtM(c3)}</button>
      <button class="b or ${n.treasury < c8 ? 'off' : ''}" data-a="reccap" data-v="8">+8 div · ${fmtM(c8)}</button>
    </div><div class="dim" style="margin-top:6px">Or tap a province you fully control and recruit there.</div></div>`;
  }
  return html;
}

function resBody() {
  const n = S.NA[S.G.me], cat = S.M.cat || 'eco';
  const cats = [...new Set(TECHS.map((t) => t.cat))];
  const names = { eco: 'Economy & Science', gov: 'Government', arm: 'Army', nav: 'Navy' };
  const nodes = TECHS.filter((t) => t.cat === cat);
  const tree = `<div class="tree">${nodes.map((t) => {
    const done = !!n.techs[t.id], cur = n.slots.some((s) => s && s.id === t.id);
    const open = !done && !cur && (t.tier === 1 || n.techs[t.cat + (t.tier - 1)]);
    const cls = done ? 'done' : cur ? 'cur' : open ? '' : 'lock';
    return `<button class="tn ${cls} ${S.M.tid === t.id ? 'sel' : ''}" data-a="tech" data-v="${t.id}">${t.name}<span class="dim">${t.tier}</span></button>`;
  }).join('')}</div>`;
  const t = TBY[S.M.tid] || nodes.find((x) => !n.techs[x.id]) || nodes[0];
  const slotBtns = [0, 1].map((s) => {
    const sl = n.slots[s];
    if (sl) return `<div class="slot busy"><b>${TBY[sl.id].name}</b><span class="dim">${Math.ceil(sl.left)} days left</span></div>`;
    const ok = t && !n.techs[t.id] && n.rp >= techCost(n, t) && (t.tier === 1 || n.techs[t.cat + (t.tier - 1)]);
    return `<button class="slot ${ok ? '' : ''}" data-a="startt" data-v="${s}">${t ? `Start ${t.name} in this slot · ${techCost(n, t)} RP · ${techDays(t)} days` : 'Empty slot'}</button>`;
  }).join('');
  return `<div class="reslay"><div class="cats">${cats.map((k) => {
    const all = TECHS.filter((x) => x.cat === k), done = all.filter((x) => n.techs[x.id]).length;
    return `<button class="cat ${cat === k ? 'on' : ''}" data-a="cat" data-v="${k}"><span class="cb" style="background:var(--or)"></span><div style="flex:1;text-align:left"><b>${names[k]}</b><div class="dim">${done}/${all.length}</div></div></button>`;
  }).join('')}</div><div>${tree}<div class="slots">${slotBtns}</div>
    <div class="card"><b>${t ? t.name : ''}</b><div class="dim">${t ? t.desc : ''}</div><div>You have <b style="color:var(--or2)">${Math.floor(n.rp)}</b> research points.</div></div>
  </div></div>`;
}

function infoBody() {
  const id = S.M.nid != null ? S.M.nid : S.G.me;
  const n = S.NA[id]; econ(n);
  const tab = S.M.tab || 'pol';
  const rk = powerRank(id);
  if (tab === 'eco') {
    return `${ciHead(n)}${kv([['Treasury', fmtM(n.treasury)], ['Income / day', '+' + fmtM(n.incD)], ['Costs / day', '−' + fmtM(n.costD)], ['Tax', n.tax + '%'], ['Growth', n.growth.toFixed(1) + '%'], ['Jobless', n.jobless.toFixed(1) + '%'], ['Inflation', n.infl.toFixed(1) + '%']]) }`;
  }
  if (tab === 'mil') {
    const ships = (S.G.ships || []).filter((s) => s.o === id);
    const by = {};
    for (const s of ships) by[s.type] = (by[s.type] || 0) + 1;
    return `${ciHead(n)}${kv([['Superpower strength', rk.s + ` · #${rk.r} of ${rk.of}`], ['Divisions', Math.round(n.army || 0)], ['Casualties', fmtN(n.casualties)], ['Warships', ships.length ? Object.entries(by).map(([k, v]) => v + ' ' + SHIPS[k].name.toLowerCase() + (v > 1 ? 's' : '')).join(', ') : 'None']])}`;
  }
  const u = n.unrest, lab = unrestLabel(u);
  return `${ciHead(n)}${kv([['Leader', n.title + ' ' + n.leader], ['Ideology', n.ideo + (n.subIdeo ? ' · ' + n.subIdeo : '')], ['Freedom', n.free], ['Unrest', `<span class="${u >= 55 ? 'neg' : u >= 30 ? 'warn' : 'pos'}">${lab} ${Math.round(u)}%</span>`], ['Political power', id === S.G.me ? Math.floor(n.pp) + ` (+${ppRate(n).toFixed(1)}/day)` : '—'], ['Alliance', n.al >= 0 ? S.ALS[n.al].name + (ideoFit(id) ? ` · fit ${ideoFit(id)}` : '') : 'None'], ['Population', fmtPop(n.pop)], ['GDP', fmtM(n.gdp)]])}`;
}

function settingsBody() {
  const G = S.G, tab = S.M.tab || 'game';
  if (tab === 'rank') {
    const rows = S.NA.filter((n) => n.alive).map((n) => [n, powerOf(n)]).sort((a, b) => b[1] - a[1]).slice(0, 20);
    return rows.map(([n, s], i) => `<div class="row">${flag(n.id)}<div style="flex:1"><b>${i + 1}. ${n.name}</b></div><b>${s}</b></div>`).join('');
  }
  if (tab === 'help') {
    return `<div class="card">${HELP.set}</div><div class="card">${Object.entries({ Economy: HELP.eco, Politics: HELP.pol, Military: HELP.mil, Diplomacy: HELP.dip, Research: HELP.res }).map(([k, v]) => `<h4>${k}</h4><p class="dim">${v}</p>`).join('')}</div>
      <div class="card">Pinch to zoom, drag to pan. Tap a country to inspect it, tap your armies or ships then tap a destination. Space pauses the game; change speed here in Settings.</div>`;
  }
  const cur = G.paused ? 0 : G.spi;
  const speeds = [1, 2, 4, 8];
  return `<div class="card"><h4>Game speed</h4>
    <div id="spd-set">
      <button data-sp="0" class="${G.paused ? 'on' : ''}">${IC.pause} Pause</button>
      ${speeds.map((v, i) => `<button data-sp="${i + 1}" class="${!G.paused && G.spi === (i + 1) ? 'on' : ''}">${v}×</button>`).join('')}
    </div>
    <div class="dim">Speed is only changed from this panel. The map bar shows the date, not the speed.</div>
  </div>
  <div class="card"><h4>Sound</h4><div class="btns"><button class="b ${AU.on ? 'or' : ''}" data-a="snd">${AU.on ? 'Sound on' : 'Sound off'}</button></div></div>
  <div class="card"><h4>New game</h4><div class="btns"><button class="b rd" data-a="new">Choose another nation</button></div></div>`;
}

const MODALS = {
  eco: { title: 'Economy', tabs: [['bud', 'Budget'], ['san', 'Sanctions'], ['rp', 'Research points']], help: HELP.eco, body() {
    const n = S.NA[S.G.me]; econ(n);
    if (S.M.tab === 'san') {
      const list = []; for (let i = 0; i < S.N; i++) if (S.SAN[S.G.me * S.N + i] && S.NA[i].alive) list.push(i);
      const t = dipTarget();
      return `<div class="dim" style="margin-bottom:8px">Sanctioning a country costs <b>20 political power</b> and cuts their income. You have <b style="color:var(--or2)">${Math.floor(n.pp)}</b> PP.</div>${list.length ? list.map((i) => `<div class="row">${flag(i)}<div style="flex:1"><b>${S.NA[i].name}</b></div><button class="b" data-a="unsan" data-v="${i}">Lift</button></div>`).join('') : `<div class="card">You have not sanctioned anyone.</div>`}<div class="card"><h4>Impose a sanction</h4><div class="row">${flag(t)}<div style="flex:1"><b>${S.NA[t].name}</b></div><button class="b rd ${n.pp < 20 || S.SAN[S.G.me * S.N + t] ? 'off' : ''}" data-a="sanction" data-v="${t}">Sanction · 20 PP</button></div></div>`;
    }
    if (S.M.tab === 'rp') {
      const buy = Math.max(40, n.daily * 0.15);
      return `<div class="grid2"><div class="stat"><small>Research points</small><b>${Math.floor(n.rp)}</b></div><div class="stat"><small>RP / day</small><b class="pos">+${n.rpD.toFixed(1)}</b></div></div><div class="btns" style="margin-top:10px"><button class="b or ${n.treasury < buy ? 'off' : ''}" data-a="buyrp">Buy 20 RP · ${fmtM(buy)}</button></div>`;
    }
    return `${budgetTop()}<div style="height:8px"></div>${slider('tax', 'Taxes', 0, 60, '%', taxFx)}${slider('intr', 'Interest rate', 0, 20, '%', (n) => 'Inflation pressure ' + (5 - n.intr > 0 ? '+' : '') + ((5 - n.intr) * 0.65).toFixed(1) + ' pts')}${slider('def', 'Defence', 0, 200, '%', defFx)}${slider('infra', 'Infrastructure', 0, 100, '%', (n) => '+' + (n.infra * 0.004 * 100).toFixed(1) + '% research speed · ' + fmtM(n.infD) + ' a day')}${slider('emp', 'Employment', 0, 100, '%', (n) => 'Jobless pressure ' + (16 - n.emp * 0.12).toFixed(1) + ' · ' + fmtM(n.empD) + ' a day')}<div id="bud-sum">${budgetSum()}</div>`;
  } },
  pol: { title: 'Politics', help: HELP.pol, body() {
    const n = S.NA[S.G.me]; const u = n.unrest, lab = unrestLabel(u);
    return `<div class="grid2"><div class="stat"><small>Unrest</small><b class="${u >= 55 ? 'neg' : u >= 30 ? 'warn' : 'pos'}">${lab} ${Math.round(u)}%</b></div><div class="stat"><small>Political power</small><b>${Math.floor(n.pp)} <span class="pos" style="font-size:13px">+${ppRate(n).toFixed(1)} / day</span></b></div></div>
      <div class="dim" style="margin:8px 0">High unrest becomes an Uprising and can trigger a coup. Spend PP on decrees, or from Diplomacy.</div>
      ${DECREES.map((d) => `<div class="row"><div style="flex:1"><b>${d[1]}</b><div class="dim" style="font-size:12px">${d[2]}</div></div><button class="b or ${n.pp < d[3] ? 'off' : ''}" data-a="decree" data-v="${d[0]}">${d[3]} PP</button></div>`).join('')}`;
  } },
  mil: { title: 'Military', tabs: [['army', 'Army'], ['navy', 'Navy']], help: HELP.mil, body: milBody },
  dip: { title: 'Diplomacy', tabs: [['war', 'War'], ['sel', 'Selected country'], ['nb', 'Neighbours'], ['al', 'Alliance'], ['all', 'All countries']], help: HELP.dip, body: dipBody },
  res: { title: 'Research', help: HELP.res, body: resBody },
  inf: { title: 'Country info', tabs: [['pol', 'Politics'], ['eco', 'Economy'], ['mil', 'Military']], help: HELP.inf, body: infoBody },
  set: { title: 'Settings', tabs: [['game', 'Game'], ['rank', 'Rankings'], ['help', 'Help']], help: HELP.set, body: settingsBody },
  ev: { title: '', body() { const ev = S.M.ev || {}; return ev.html || ''; } },
  pickl: { title: 'Choose a nation', body() {
    return S.NA.filter((n) => n.alive).sort((a, b) => a.name.localeCompare(b.name)).map(natCard).join('');
  } },
};

export function openModal(id, tab, extra) {
  if (S.M && S.M.id !== id) closeModal(true);
  const D = MODALS[id];
  S.M = Object.assign({ id, tab: tab || (D && D.tabs ? D.tabs[0][0] : null), helpOn: false }, extra || {});
  if (S.G) S.G.mpause = true;
  renderModal(); SFX.click();
}
export function closeModal(keep) {
  S.M = null; ovs().innerHTML = '';
  if (S.G && !keep) { S.G.mpause = false; checkEvents(); }
  navBadges();
}
export function renderModal() {
  if (!S.M) return;
  const D = MODALS[S.M.id]; if (!D) return;
  const old = ovs().querySelector('.mb');
  const st = old ? old.scrollTop : 0;
  const tabs = D.tabs ? `<div class="tabs">${D.tabs.map(([k, l]) => `<button data-a="tab" data-v="${k}" class="${S.M.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : '';
  const title = S.M.id === 'ev' && S.M.ev ? S.M.ev.title : D.title;
  const help = D.help && S.M.helpOn ? `<div class="card">${D.help}</div>` : '';
  const evBtns = S.M.id === 'ev' && S.M.ev && S.M.ev.btns ? `<div class="btns" style="margin-top:10px">${S.M.ev.btns.map(([k, l, c]) => `<button class="b ${c || ''}" data-a="evb" data-v="${k}">${l}</button>`).join('')}</div>` : '';
  ovs().innerHTML = `<div class="ov"><div class="modal"><div class="mh"><h2>${title}</h2>${D.help ? `<button class="help" data-a="help">?</button>` : ''}<button class="x" data-a="x">×</button></div>${tabs}<div class="mb">${help}${D.body()}${evBtns}</div></div></div>`;
  const mb = ovs().querySelector('.mb'); if (mb) mb.scrollTop = st;
  const q = ovs().querySelector('#natq');
  if (q) q.addEventListener('input', () => { S.M.q = q.value; renderModal(); const nq = ovs().querySelector('#natq'); if (nq) { nq.focus(); nq.selectionStart = nq.selectionEnd = nq.value.length; } });
  navBadges();
}

export function showEnd(win) {
  const nm = S.NA[S.G.me];
  S.G.mpause = true;
  S.M = { id: 'ev', tab: null, ev: { title: win ? 'Victory!' : 'Your nation has fallen', html: `<div class="card">${win ? `${nm.name} now controls ${Math.round(S.P.filter((p) => p.owner === S.G.me).length / S.P.length * 100)}% of the world. You can keep playing.` : `${nm.name} has been wiped off the map.`}</div>`, btns: win ? [['cont', 'Keep playing', 'or'], ['new', 'New game']] : [['new', 'Choose another nation', 'or']], e: { type: 'end', win } } };
  renderModal(); win ? SFX.peace() : SFX.deny();
}

export function checkEvents() {
  const G = S.G;
  if (!G || S.M || !G.events.length || G.phase !== 'play') return;
  const e = G.events.shift();
  const nm = (x) => `<b style="color:${S.NA[x].hex}">${S.NA[x].name}</b>`;
  let ev = null;
  if (e.type === 'call') {
    if (atWar(G.me, e.foe) || !S.NA[e.foe].alive || !S.NA[e.ally].alive) return checkEvents();
    ev = { title: 'Call to arms', html: `<div class="card">${nm(e.ally)} has been attacked by ${nm(e.foe)} and asks you to join the war.</div>`, btns: [['yes', 'Join the war', 'or'], ['no', 'Stay out']], e };
  } else if (e.type === 'demand') {
    const w = warOf(G.me, e.ai); if (!w) return checkEvents();
    const names = e.dem.map((id) => S.P[id].name).join(', ');
    ev = { title: 'Peace offer', html: `<div class="card">${nm(e.ai)} demands: <b>${names}</b>.</div>`, btns: [['yes', 'Accept', 'or'], ['no', 'Refuse']], e };
  } else if (e.type === 'white') {
    ev = { title: 'Peace offer', html: `<div class="card">${nm(e.ai)} offers a white peace.</div>`, btns: [['yes', 'Accept', 'or'], ['no', 'Refuse']], e };
  } else if (e.type === 'ally') {
    ev = { title: 'Alliance offer', html: `<div class="card">${nm(e.from)} invites you to form an alliance.</div>`, btns: [['yes', 'Accept', 'or'], ['no', 'Decline']], e };
  }
  if (!ev) return checkEvents();
  S.M = { id: 'ev', tab: null, ev }; G.mpause = true; renderModal(); SFX.event();
}

function evButton(v) {
  const ev = S.M && S.M.ev && S.M.ev.e;
  if (ev && ev.type === 'end') {
    closeModal(true); S.M = null; ovs().innerHTML = ''; S.G.mpause = false;
    if (v === 'new') { const { toPick } = S.ui; toPick && toPick(); }
    return;
  }
  const e = ev;
  closeModal(true); S.M = null; ovs().innerHTML = ''; S.G.mpause = false;
  if (!e) return;
  if (e.type === 'call' && v === 'yes') { S.NA[S.G.me].pp = Math.max(0, S.NA[S.G.me].pp - WAR_PP); declareWar(S.G.me, e.foe, false, e.ally); }
  if (e.type === 'demand' && v === 'yes') makePeace(S.G.me, e.ai, e.dem);
  if (e.type === 'white' && v === 'yes') makePeace(S.G.me, e.ai, []);
  if (e.type === 'ally' && v === 'yes') formAlliance(S.G.me, e.from);
  checkEvents(); hudUpdate();
}

function tryWar(target) {
  const chk = warCheck(S.G.me, target);
  if (chk.already) { toast(chk.reason); return; }
  if (!chk.ok) { toast(chk.reason); SFX.deny(); if (S.M) renderModal(); return; }
  if (chk.confirm) {
    S.M = { id: 'ev', tab: null, ev: { title: chk.confirm === 'ally' ? 'Attack an ally?' : 'Break a pact?', html: `<div class="confirm">${chk.reason}</div><div class="dim">This costs ${WAR_PP} political power.</div>`, btns: [['yes', chk.confirm === 'ally' ? 'Betray and declare war' : 'Break the pact and declare war', 'rd'], ['no', 'Cancel']], e: { type: 'warc', target, kind: chk.confirm } } };
    S.G.mpause = true; renderModal(); return;
  }
  if (!spend(S.NA[S.G.me], WAR_PP)) { toast(warCheck(S.G.me, target).reason || 'Not enough political power.'); return; }
  declareWar(S.G.me, target); closeModal(); hudUpdate();
}

export function act(a, v, el) {
  const me = S.NA[S.G.me], G = S.G, N = S.N;
  switch (a) {
    case 'x': closeModal(); break;
    case 'tab': S.M.tab = v; renderModal(); break;
    case 'help': S.M.helpOn = !S.M.helpOn; renderModal(); break;
    case 'wartry': tryWar(+v); break;
    case 'ally': {
      if (!spend(me, 40)) break;
      const t = +v;
      if (t === G.me || atWar(G.me, t) || allied(G.me, t)) { me.pp += 40; break; }
      formAlliance(G.me, t); toast('Alliance formed'); renderModal(); break;
    }
    case 'nap': {
      if (!spend(me, 20)) break;
      S.NAP[G.me * N + +v] = S.NAP[+v * N + G.me] = 1;
      toast('Pact signed'); renderModal(); break;
    }
    case 'leave': leaveAlliance(G.me); toast('You left the alliance'); renderModal(); break;
    case 'create': { if (!spend(me, 60)) break; const i = S.ALS.length; S.ALS.push({ name: me.name.split(' ')[0] + ' Pact', members: new Set([G.me]) }); me.al = i; toast('Alliance founded'); renderModal(); break; }
    case 'sanction': { if (!spend(me, 20)) break; S.SAN[G.me * N + +v] = 1; renderModal(); break; }
    case 'unsan': S.SAN[G.me * N + +v] = 0; renderModal(); break;
    case 'decree': if (applyDecree(me, v)) { SFX.ok(); toast('Decree issued'); } else SFX.deny(); renderModal(); hudUpdate(); break;
    case 'buyrp': { const buy = Math.max(40, me.daily * 0.15); if (me.treasury < buy) { SFX.deny(); break; } me.treasury -= buy; me.rp += 20; SFX.buy(); renderModal(); break; }
    case 'cat': S.M.cat = v; renderModal(); break;
    case 'tech': S.M.tid = v; renderModal(); break;
    case 'startt': { const t = TBY[S.M.tid]; if (t && startTech(me, t, +v)) { SFX.ok(); } else SFX.deny(); renderModal(); break; }
    case 'dip': G.dipN = +v; closeModal(); openModal('dip', 'sel'); break;
    case 'info': closeModal(); openModal('inf', 'pol', { nid: +v }); break;
    case 'pickn': {
      if (G.phase === 'pick' || (S.M && S.M.id === 'pickl')) { closeModal(true); G.mpause = false; S.ui.pickNation && S.ui.pickNation(+v, true); break; }
      G.dipN = +v; S.M.tab = 'sel'; renderModal(); break;
    }
    case 'rec': { if (recruit(G.me, G.sel, +v)) SFX.buy(); else SFX.deny(); selUpdate(true); break; }
    case 'reccap': {
      const cap = S.P.filter((p) => p.owner === G.me && p.ctrl === G.me).find((p) => p.cap) || S.P.find((p) => p.owner === G.me && p.ctrl === G.me);
      if (cap && recruit(G.me, cap.id, +v)) SFX.buy(); else SFX.deny(); renderModal(); hudUpdate(); break;
    }
    case 'selhere': selectArmies(G.armies.filter((x) => x.o === G.me && x.at === G.sel)); break;
    case 'allhere': { const at = G.selA[0].at; selectArmies(G.armies.filter((x) => x.o === G.me && x.at === at)); break; }
    case 'merge': {
      const at = G.selA[0].at; const l = G.armies.filter((x) => x.o === G.me && x.at === at && !x.path.length);
      if (l.length > 1) { const m = l[0]; for (let i = 1; i < l.length; i++) { m.str += l[i].str; l[i].str = 0; } G.armies = G.armies.filter((x) => x.str > 0); selectArmies([m]); SFX.click(); }
      break;
    }
    case 'split': { const a = G.selA[0]; if (a.str >= 2 && !a.path.length) { const h = Math.floor(a.str / 2); a.str -= h; const b = spawn(a.o, a.at, h); selectArmies([b]); SFX.click(); } break; }
    case 'stop': for (const a of G.selA) { a.path = []; a.p = 0; } selUpdate(true); break;
    case 'desel': clearSel(); break;
    case 'evb': evButton(v); break;
    case 'snd': setSnd(!AU.on); renderModal(); break;
    case 'new': closeModal(true); S.ui.toPick && S.ui.toPick(); break;
    case 'bship': { if (buildShip(G.me, S.M.port, v)) { SFX.buy(); } else SFX.deny(); renderModal(); hudUpdate(); break; }
    case 'port': S.M.port = +v; break;
    case 'selship': {
      const s = G.ships.find((x) => x.id === +v);
      if (s) { closeModal(); selectShip(s); }
      break;
    }
    case 'load': {
      const s = G.selShip, army = G.armies.find((x) => x.o === G.me && x.at === s.at && !x.path.length);
      if (s && army && loadArmy(s, army)) SFX.click(); else SFX.deny(); selUpdate(true); break;
    }
    case 'unload': if (G.selShip && unloadShip(G.selShip)) SFX.click(); else SFX.deny(); selUpdate(true); break;
    case 'offerp': {
      const foe = +v, w = warOf(G.me, foe); if (!w) break;
      const dem = S.P.filter((p) => p.owner === foe && p.ctrl === G.me).map((p) => p.id);
      if (evalPeace(foe, G.me, dem)) { makePeace(G.me, foe, dem); toast('Peace signed'); } else { toast('They refuse those terms.'); SFX.deny(); }
      closeModal(); hudUpdate(); break;
    }
  }
}

export function selectProv(pid) { S.G.sel = pid; S.G.selA = null; S.G.selShip = null; S.G.msg = ''; makeHighlight(pid); selUpdate(true); }
export function selectArmies(list) { S.G.selA = list; S.G.sel = null; S.G.selShip = null; S.G.msg = ''; makeHighlight(null); selUpdate(true); }
export function selectShip(s) { S.G.selShip = s; S.G.selA = null; S.G.sel = s.at; S.G.msg = ''; makeHighlight(s.at); selUpdate(true); }
export function clearSel() { S.G.sel = null; S.G.selA = null; S.G.selShip = null; S.G.msg = ''; makeHighlight(null); selUpdate(true); }

export function selUpdate(force) {
  barH();
  const el = $('#sel'), G = S.G;
  if (!el) return;
  if (!G || G.phase !== 'play') { el.classList.add('hide'); return; }
  if (G.selShip) {
    const s = G.selShip, p = S.P[s.at], d = SHIPS[s.type];
    el.classList.remove('hide');
    el.innerHTML = `<h3>${d.name}</h3><div class="sub">${S.NA[s.o].name} · ${p.name} · hull ${Math.ceil(s.hp)}/${s.max}</div>
      ${s.o === G.me ? `<div class="btns">
        ${s.type === 'transport' ? `<button class="b" data-a="load">Load army</button><button class="b" data-a="unload">Unload</button>` : ''}
        ${s.type === 'carrier' ? `<div class="dim">Tap a nearby enemy coast to launch a strike.</div>` : ''}
        <div class="dim">Tap a coastal or sea province to sail there.</div>
        <button class="b" data-a="desel">Deselect</button>
      </div>` : `<div class="btns"><button class="b" data-a="info" data-v="${s.o}">Country info</button><button class="b" data-a="desel">Close</button></div>`}`;
    return;
  }
  if (G.selA && G.selA.length) {
    const a = G.selA[0], p = S.P[a.at];
    const str = G.selA.reduce((s, x) => s + x.str, 0);
    el.classList.remove('hide');
    el.innerHTML = `<h3>${G.selA.length > 1 ? G.selA.length + ' stacks' : 'Army'} · ${Math.round(str)} div</h3>
      <div class="sub">${S.NA[a.o].name} · ${p.name}${a.path.length ? ' · moving' : ''}</div>
      ${a.o === G.me ? `<div class="btns">
        <button class="b" data-a="allhere">All here</button>
        <button class="b" data-a="merge">Merge</button>
        <button class="b" data-a="split">Split</button>
        <button class="b" data-a="stop">Stop</button>
        <button class="b" data-a="desel">Deselect</button>
        <div class="dim">Tap a province to march there.</div>
      </div>` : `<div class="btns"><button class="b" data-a="info" data-v="${a.o}">Country info</button><button class="b" data-a="desel">Close</button></div>`}`;
    return;
  }
  if (G.sel == null) { el.classList.add('hide'); return; }
  const p = S.P[G.sel], owner = S.NA[p.owner], ctrl = S.NA[p.ctrl];
  const mine = p.ctrl === G.me && p.owner === G.me;
  const here = G.armies.filter((x) => x.o === G.me && x.at === p.id);
  const ships = (G.ships || []).filter((x) => x.at === p.id);
  el.classList.remove('hide');
  el.innerHTML = `<h3>${p.name}</h3><div class="sub">${p.terr}${p.port ? ' · Port' : ''}${p.cap ? ' · Capital' : ''} · ${owner.name}${p.ctrl !== p.owner ? ` (occupied by ${ctrl.name})` : ''}</div>
    <div class="btns">
      ${mine ? `<button class="b or" data-a="rec" data-v="3">Recruit 3 · ${fmtM(3 * S.NA[G.me].recCost)}</button>` : ''}
      ${here.length ? `<button class="b" data-a="selhere">Select armies</button>` : ''}
      <button class="b" data-a="info" data-v="${p.owner}">Country info</button>
      ${p.owner !== G.me ? `<button class="b" data-a="dip" data-v="${p.owner}">Diplomacy</button>` : ''}
      ${ships.length ? `<button class="b" data-a="selship" data-v="${ships[0].id}">Select ship</button>` : ''}
      <button class="b" data-a="desel">Close</button>
    </div>`;
}

// Confirm-war event hook from evButton
const _evb = evButton;
function evButtonWrapped(v) {
  const ev = S.M && S.M.ev && S.M.ev.e;
  if (ev && ev.type === 'warc') {
    const target = ev.target;
    closeModal(true); S.M = null; ovs().innerHTML = ''; S.G.mpause = false;
    if (v === 'yes') {
      if (!spend(S.NA[S.G.me], WAR_PP)) { toast('Not enough political power.'); return; }
      declareWar(S.G.me, target, false, null, { betray: ev.kind === 'ally', brokeNap: ev.kind === 'nap' });
      hudUpdate();
    }
    return;
  }
  _evb(v);
}
// rebind act's evb via replacing evButton usage — act calls evButton. Patch act case by exporting wrapper.
export { evButtonWrapped as evButtonFix };

// Monkey-patch: act already called evButton. We'll switch act to use wrapper by rewriting the case at runtime.
const _act = act;
export function actAll(a, v, el) {
  if (a === 'evb') { evButtonWrapped(v); return; }
  _act(a, v, el);
}
