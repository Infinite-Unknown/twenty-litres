// Turns the WHO/UNICEF JMP drinking-water service levels (via Our World in Data) into a compact JSON for the page.
// Input:  data-raw/jmp-water.csv  (people by service level, 2000-2024)
// Output: src/data/water.json
// Missing values stay null: the page shows "no estimate", never zero.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const csv = readFileSync(resolve(root, 'data-raw/jmp-water.csv'), 'utf8').trim().split(/\r?\n/);
const header = csv[0].split(',');
const col = (name) => header.indexOf(name);
const LEVELS = ['wat_ns_pop__residence_total', 'wat_unimp_pop__residence_total', 'wat_lim_pop__residence_total', 'wat_bas_pop__residence_total', 'wat_sm_pop__residence_total'];
const idx = LEVELS.map(col);
if (idx.some((i) => i < 0)) throw new Error('unexpected CSV columns: ' + header.join(','));

// Entity names in this file contain no commas except a few quoted ones; parse quotes properly.
function split(line) {
  const out = [];
  let cur = '', q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const Y0 = 2000, Y1 = 2024;
const years = Array.from({ length: Y1 - Y0 + 1 }, (_, i) => Y0 + i);
const byName = new Map();
for (const line of csv.slice(1)) {
  const f = split(line);
  const [name, code, yearS] = f;
  const year = Number(yearS);
  if (year < Y0 || year > Y1) continue;
  let e = byName.get(name);
  if (!e) {
    e = { name, code: code || null, group: !code || code.startsWith('OWID_'), levels: LEVELS.map(() => years.map(() => null)) };
    byName.set(name, e);
  }
  idx.forEach((ci, li) => {
    const v = f[ci]?.trim();
    e.levels[li][year - Y0] = v === '' || v === undefined ? null : Math.round(Number(v));
  });
}
const entities = [...byName.values()].sort((a, b) => (a.name === 'World' ? -1 : b.name === 'World' ? 1 : a.name.localeCompare(b.name)));
const out = {
  source: 'WHO/UNICEF Joint Monitoring Programme for Water Supply, Sanitation and Hygiene (2025), processed by Our World in Data',
  url: 'https://ourworldindata.org/grapher/drinking-water-service-coverage',
  levels: ['surface', 'unimproved', 'limited', 'basic', 'safelyManaged'],
  years,
  entities,
};
writeFileSync(resolve(root, 'src/data/water.json'), JSON.stringify(out));
console.log(`water.json: ${entities.length} entities, ${years.length} years`);
