// Decrees and political helpers.
import { S } from './state.js';
import { addTroops } from './military.js';
import { unrestLabel } from './economy.js';

export { unrestLabel };

export const DECREES = [
  ['prop', 'Propaganda campaign', 'Unrest −10', 30, (n) => { n.unrest = Math.max(0, n.unrest - 10); }],
  ['mlaw', 'Martial law', 'Unrest −20, freedom −5', 50, (n) => { n.unrest = Math.max(0, n.unrest - 20); n.free = Math.max(0, n.free - 5); }],
  ['stim', 'Stimulus package', 'Growth +1.5, costs money', 40, (n) => { n.growth += 1.5; n.treasury -= n.daily * 8; }],
  ['draft', 'General mobilisation', '+8 divisions at the capital, unrest +8', 35, (n) => { if (n.cap >= 0 && S.P[n.cap].ctrl === n.id) addTroops(n.id, n.cap, 8); n.unrest = Math.min(100, n.unrest + 8); }],
  ['relief', 'Public works', 'Unrest −8, infrastructure focus', 25, (n) => { n.unrest = Math.max(0, n.unrest - 8); n.infra = Math.min(100, n.infra + 8); }],
];

export function applyDecree(n, id) {
  const d = DECREES.find((x) => x[0] === id);
  if (!d || n.pp < d[3]) return false;
  n.pp -= d[3];
  d[4](n);
  return true;
}
