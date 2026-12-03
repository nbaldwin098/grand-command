// "More" grid and its small panels: wars, alliances, rankings, news, terrain, settings, help, suggestions, change country, trade, leaderboard.
import { S } from '../../state.js';
import { AU, setSnd, fmtM, SFX } from '../../util.js';
import { TERR_MOD } from '../../catalog.js';
import { powerOf } from '../../economy.js';
import { warMood } from '../../diplomacy.js';
import { atWar } from '../../relations.js';
import { nukeStatus } from '../../nuclear.js';
import { me, card, sect, btn, flag, natCard, spend } from '../widgets.js';
import { toast, IC } from '../hud.js';
import { marketBody } from './market.js';

const TILES = [
  ['wars', 'Wars', '⚔'], ['als', 'Alliances', '🤝'], ['rank', 'Rankings', '🏆'], ['news', 'News', '📰'],
  ['terr', 'Terrain map', '⛰'], ['set', 'Settings', '⚙'], ['help', 'Help', '?'], ['sug', 'Suggestion box', '✉'],
  ['chg', 'Change country', '⇄'], ['trade', 'Trade · stocks', '📈'], ['lead', 'Leaderboard', '★'],
];
export const MORE = {
  title: 'More', help: 'Everything that is not on the left bar.',
  body() { return `<div class="tiles">${TILES.map(([k, l, i]) => `<button class="tile" data-a="more" data-v="${k}"><span class="ti">${i}</span>${l}${k === 'wars' && S.G.wars.length ? `<span class="dot2">${S.G.wars.length}</span>` : ''}</button>`).join('')}</div>`; },
};

const back = () => `<div class="btns" style="margin-bottom:8px">${btn('‹ More', 'more', 'grid', 'ghost')}</div>`;
const nmh = (i) => `${flag(i)} <b>${S.NA[i].name}</b>`;

function sub(k) {
  const G = S.G;
  if (k === 'wars') return back() + (G.wars.length ? G.wars.map((w) => `<div class="row">${nmh(w.a)} <span class="dim">vs</span> ${nmh(w.b)}<span class="sm dim" style="margin-left:auto">${warMood(w.s)}</span></div>`).join('') : card('The world is at peace.'));
  if (k === 'als') return back() + S.ALS.map((A) => { const m = [...A.members].filter((i) => S.NA[i].alive); return m.length ? card(m.map((i) => natCard(i)).join(''), A.name.toUpperCase() + ' · ' + m.length) : ''; }).join('');
  if (k === 'rank' || k === 'lead') {
    const by = k === 'rank' ? (n) => powerOf(n) : (n) => S.P.filter((p) => p.owner === n.id).length;
    const rows = S.NA.filter((n) => n.alive).map((n) => [n, by(n)]).sort((a, b) => b[1] - a[1]).slice(0, 30);
    return back() + sect(k === 'rank' ? 'MILITARY POWER' : 'PROVINCES HELD') + rows.map(([n, s], i) => `<div class="row ${n.id === G.me ? 'me' : ''}" data-a="pickn" data-v="${n.id}"><b style="width:28px">${i + 1}</b>${flag(n.id)}<div style="flex:1"><b>${n.name}</b><div class="sm dim">☢ ${nukeStatus(n)}</div></div><b>${s}</b></div>`).join('');
  }
  if (k === 'news') return back() + (G.news.length ? G.news.slice(-40).reverse().map((h) => `<div class="row sm">${h}</div>`).join('') : card('No news yet.'));
  if (k === 'terr') return back() + `<div class="btns" style="margin-bottom:8px">${btn(S.terrMap ? 'Hide terrain on the map' : 'Show terrain on the map', 'terrmap', null, 'or')}</div>` + card(Object.entries(TERR_MOD).map(([t, m]) => `<div class="row0"><span>${t}</span><b class="${m > 0 ? 'neg' : 'pos'}">${m ? `−${Math.round(m * 100)}% attacker speed` : 'no penalty'}</b></div>`).join(''), 'TERRAIN');
  if (k === 'help') return back() + card(`<p>Pinch to zoom and drag to pan. Tap a country to inspect it.</p><p><b>Army:</b> tap your division, then tap where it should go.</p><p><b>Navy:</b> tap a ship, then tap the sea or a coast. Transports carry troops.</p><p><b>Air force:</b> Military › Air force › Command a wing, choose Air support or Strike, then tap a province in range (circles show the range).</p><p><b>Missiles:</b> Military › Air force › Missile strike, then tap a target in range of a destroyer, submarine or air base.</p><p><b>Nukes:</b> research them last in Army, run a program, and remember: one launch ends the world.</p><p>Change speed and pause in Settings.</p>`, 'HOW TO PLAY');
  if (k === 'sug') return back() + card(`<textarea id="sugtx" rows="5" class="search" placeholder="What should change?">${localStorage.getItem('gc_sug') || ''}</textarea><div class="btns" style="margin-top:8px">${btn('Save note', 'sugsave', null, 'or')}</div><div class="sm dim">Saved on this device only.</div>`, 'SUGGESTION BOX');
  if (k === 'chg') return back() + card('Leave this game and pick another country? Your current game is lost.') + `<div class="btns">${btn('Choose another nation', 'new', null, 'rd')}</div>`;
  if (k === 'trade') return marketBody(back());
  return '';
}

function settingsBody() {
  const G = S.G;
  return `<div class="card"><h4>Game speed</h4><div id="spd-set"><button data-sp="0" class="${G.paused ? 'on' : ''}">${IC.pause} Pause</button>${[1, 2, 4, 8].map((v, i) => `<button data-sp="${i + 1}" class="${!G.paused && G.spi === i + 1 ? 'on' : ''}">${v}×</button>`).join('')}</div>
    <div class="sm dim">1× = 3 seconds per game day (about 18 minutes a year). 8× is about 2½ minutes a year.</div></div>
    ${card(`<div class="btns">${btn(AU.on ? 'Sound on' : 'Sound off', 'snd', null, AU.on ? 'or' : '')}</div>`, 'SOUND')}
    ${card(`<div class="btns">${btn('Choose another nation', 'new', null, 'rd')}</div>`, 'NEW GAME')}`;
}
export const SET = { title: 'Settings', help: 'Game speed lives only here.', body: settingsBody };
export const MORE_SUB = (k) => sub(k);

export const moreActs = {
  more(v) { S.M.sub = v === 'grid' ? null : v; if (v === 'set') { S.ui.openModal('set'); return 'norender'; } },
  snd() { setSnd(!AU.on); },
  new() { S.ui.closeModal(true); S.ui.toPick(); return 'norender'; },
  terrmap() { S.terrMap = !S.terrMap; S.G.dirty = true; },
  sugsave() { const t = document.getElementById('sugtx'); if (t) localStorage.setItem('gc_sug', t.value); toast('Saved.'); },
};
