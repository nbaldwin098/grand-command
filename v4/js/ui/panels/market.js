// Trade tile: the stock market screen plus trade agreements.
import { S } from '../../state.js';
import { fmtM, SFX } from '../../util.js';
import { atWar } from '../../relations.js';
import { MARKETS, change, buy, sell, value, weights, dealsOf, sign } from '../../market.js';
import { me, card, sect, btn, flag, spark, spend } from '../widgets.js';
import { toast } from '../hud.js';

const px = (v) => (v >= 1000 ? v.toFixed(0) : v.toFixed(2));
export function marketBody(back) {
  const G = S.G, mk = G.mk, n = me(), N = S.N;
  const sel = S.M.mk || 'idx';
  const rows = MARKETS.map((m) => {
    const c = change(m.k), up = c >= 0, val = value(m.k), pl = val - mk.paid[m.k];
    return `<div class="mrow ${sel === m.k ? 'on' : ''}" data-a="mksel" data-v="${m.k}"><div style="flex:1;min-width:0"><b>${m.name}</b><div class="sm dim">${val > 0.01 ? `You hold ${fmtM(val)} · <span class="${pl >= 0 ? 'pos' : 'neg'}">${pl >= 0 ? '+' : '−'}${fmtM(Math.abs(pl))}</span>` : m.desc}</div></div>
      <div class="mchart">${spark(mk.hist[m.k].slice(-90), up ? '#3dba6e' : '#ff5d5d')}</div><div class="mpx"><b>${px(mk.px[m.k])}</b><div class="sm ${up ? 'pos' : 'neg'}">${up ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%</div></div></div>`;
  }).join('');
  const m = MARKETS.find((x) => x.k === sel), amt = Math.max(n.daily * 2, n.treasury * 0.05), big = Math.max(n.daily * 8, n.treasury * 0.2);
  const trade = card(`<div class="row0"><b>${m.name}</b><span class="dim sm">30-day change ${change(sel).toFixed(1)}% · 1-year ${change(sel, 364).toFixed(1)}%</span></div>
    <div class="bigchart">${spark(mk.hist[sel], change(sel, 364) >= 0 ? '#3dba6e' : '#ff5d5d')}</div>
    <div class="btns">${btn(`Buy ${fmtM(amt)}`, 'mkbuy', 0.05, 'gb')}${btn(`Buy ${fmtM(big)}`, 'mkbuy', 0.2, 'gb')}${btn('Sell half', 'mksell', 0.5, 'ghost', mk.hold[sel] <= 0)}${btn('Sell all', 'mksell', 1, 'rb', mk.hold[sel] <= 0)}</div>`, 'TRADE');
  const idx = sel === 'idx' ? card(weights(10).map(([c, w]) => `<div class="row0 sm">${flag(c.id)} <span style="flex:1;margin-left:6px">${c.name}</span><b>${(w * 100).toFixed(1)}%</b></div>`).join(''), 'BIGGEST WEIGHTS (BY GDP)') : '';
  const list = S.NA.filter((x) => x.alive && x.id !== G.me && !atWar(G.me, x.id)).sort((a, b) => b.gdp - a.gdp).slice(0, 25);
  const deals = card(`<div class="sm dim" style="margin-bottom:6px">Every trade deal adds growth to both countries and lifts the sector markets. Wars and sanctions cancel deals. World deals: <b>${mk.deals}</b>. Yours: <b>${dealsOf(G.me)}</b>.</div>`
    + list.map((x) => `<div class="row">${flag(x.id)}<div style="flex:1"><b>${x.name}</b><div class="sm dim">${fmtM(x.gdp)}</div></div>${S.TRD[G.me * N + x.id] ? btn('End deal', 'untrade', x.id, 'ghost') : btn('Sign deal · 15 PP', 'trade', x.id, 'gb', n.pp < 15 || S.SAN[x.id * N + G.me] || S.SAN[G.me * N + x.id])}</div>`).join(''), 'TRADE AGREEMENTS');
  return back + sect('STOCK MARKET') + rows + trade + idx + deals;
}

export const mkActs = {
  mksel(v) { S.M.mk = v; },
  mkbuy(v) { const n = me(); const e = buy(S.M.mk || 'idx', Math.max(n.daily * (+v > 0.1 ? 8 : 2), n.treasury * +v)); if (e) { toast(e); SFX.deny(); } else SFX.buy(); },
  mksell(v) { const e = sell(S.M.mk || 'idx', +v); if (e) { toast(e); SFX.deny(); } else SFX.ok(); },
  trade(v) {
    const t = +v, N = S.N;
    if (S.SAN[t * N + S.G.me] || S.SAN[S.G.me * N + t]) return toast('Sanctions block trade.');
    if (!spend(me(), 15)) return;
    if ((S.OP[t * N + S.G.me] || 0) < -20) { toast(`${S.NA[t].name} refused.`); return; }
    sign(S.G.me, t); SFX.ok(); toast(`Trade deal signed with ${S.NA[t].name}.`);
  },
  untrade(v) { S.TRD[S.G.me * S.N + +v] = S.TRD[+v * S.N + S.G.me] = 0; },
};
