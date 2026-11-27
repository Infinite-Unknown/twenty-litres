import water from './data/water.json';
import { belowBasic, type Ladder } from './calc';
import { people } from './format';
import { tween, easeOut } from './motion';

interface Entity { name: string; code: string | null; group: boolean; levels: (number | null)[][] }
const DATA = water as { years: number[]; levels: (keyof Ladder)[]; entities: Entity[] };
const YEARS = DATA.years;
const byName = new Map(DATA.entities.map((e) => [e.name, e]));
export const ENTITY_NAMES = DATA.entities.map((e) => e.name);

/** The JMP ladder for one entity and year (index into YEARS). */
export function ladderAt(e: Entity, yi: number): Ladder {
  const l = {} as Ladder;
  DATA.levels.forEach((k, i) => (l[k] = e.levels[i][yi]));
  return l;
}
/** Latest year with at least one estimate, or -1. */
export function latestIndex(e: Entity): number {
  for (let yi = YEARS.length - 1; yi >= 0; yi--) if (e.levels.some((lv) => lv[yi] !== null)) return yi;
  return -1;
}

const LEVELS: { key: keyof Ladder; label: string; long: string }[] = [
  { key: 'safelyManaged', label: 'Safely managed', long: 'on premises, available when needed, free from contamination' },
  { key: 'basic', label: 'Basic', long: 'improved source within 30 minutes, round trip' },
  { key: 'limited', label: 'Limited', long: 'improved source more than 30 minutes away, round trip' },
  { key: 'unimproved', label: 'Unimproved', long: 'unprotected well or spring' },
  { key: 'surface', label: 'Surface water', long: 'straight from a river, lake, pond or canal' },
];

const body = () => document.getElementById('who-body')!;
let stopCount: (() => void) | null = null;
let lastHeadline = 0;

export function renderWho(name: string) {
  const e = byName.get(name);
  const host = body();
  if (!e) {
    host.innerHTML = `<p class="empty">No estimates for "${escapeHtml(name)}". Try another country or region.</p>`;
    return;
  }
  const yi = latestIndex(e);
  if (yi < 0) {
    host.innerHTML = `<p class="empty">The JMP publishes no drinking water estimates for ${escapeHtml(e.name)}.</p>`;
    return;
  }
  const year = YEARS[yi];
  const l = ladderAt(e, yi);
  const bb = belowBasic(l);
  const place = e.name === 'World' ? 'the world' : e.group ? `${e.name.replace(/ countries$/, '')} countries` : e.name;
  const known = LEVELS.filter((x) => l[x.key] !== null);
  const total = known.reduce((a, x) => a + (l[x.key] as number), 0);

  const rows = LEVELS.slice(2)
    .map((x) => {
      const v = l[x.key];
      return `<li class="carry-row" data-level="${x.key}">
        <i class="swatch sw-${x.key}"></i>
        <span class="carry-num num">${v === null ? '<span class="dim">no estimate</span>' : people(v)}</span>
        <span class="carry-label">${x.long}</span>
      </li>`;
    })
    .join('');

  const bar = LEVELS.filter((x) => (l[x.key] ?? 0) > 0 && total > 0).map((x) => {
    const v = l[x.key] as number;
    const share = v / total;
    return `<span class="seg-bar sw-${x.key}" style="--w:${share}" title="${x.label}: ${people(v)}"></span>`;
  }).join('');
  const legend = LEVELS.map((x) => {
    const v = l[x.key];
    const pct = v === null || total === 0 ? null : (v / total) * 100;
    return `<li><i class="swatch sw-${x.key}"></i>${x.label} <span class="num">${pct === null ? 'no estimate' : pct < 1 && pct > 0 ? '<1%' : `${Math.round(pct)}%`}</span></li>`;
  }).join('');

  host.innerHTML = `
    <div class="who-hero">
      <p class="who-count num" id="who-count">${bb.people === null ? 'no estimate' : people(lastHeadline)}</p>
      <p class="who-line">${bb.people === null ? `There is no estimate of people below a basic service in ${escapeHtml(place)}.` : `${bb.partial ? 'At least this many' : 'People'} in ${escapeHtml(place)} had no basic drinking water service in ${year}. They get water like this:`}</p>
    </div>
    <ul class="carry-rows">${rows}</ul>
    <div class="ladder">
      <p class="ladder-title">Everyone in ${escapeHtml(place)}, ${year}, by drinking water service</p>
      <div class="bar" role="img" aria-label="${LEVELS.map((x) => `${x.label}: ${l[x.key] === null ? 'no estimate' : people(l[x.key] as number)}`).join('; ')}">${bar}</div>
      <ul class="legend">${legend}</ul>
    </div>
    ${trend(e)}`;

  if (bb.people !== null) {
    const from = lastHeadline;
    const to = bb.people;
    const out = document.getElementById('who-count')!;
    stopCount?.();
    stopCount = tween(650, (t) => {
      lastHeadline = from + (to - from) * t;
      out.textContent = people(lastHeadline);
    }, easeOut);
  }
  requestAnimationFrame(() => host.classList.add('in'));
}

/** People below basic, 2000 to the latest year, as a small line chart with labelled ends. */
function trend(e: Entity): string {
  const pts: [number, number][] = [];
  YEARS.forEach((y, yi) => {
    const bb = belowBasic(ladderAt(e, yi));
    if (bb.people !== null && !bb.partial) pts.push([y, bb.people]);
  });
  if (pts.length < 2) return `<p class="trend-empty dim">Not enough complete years to draw a trend.</p>`;
  const W = 640, H = 170, P = { l: 8, r: 8, t: 28, b: 28 };
  const x0 = YEARS[0], x1 = YEARS[YEARS.length - 1];
  const yMax = Math.max(...pts.map((p) => p[1])) * 1.1 || 1;
  const sx = (y: number) => P.l + ((y - x0) / (x1 - x0)) * (W - P.l - P.r);
  const sy = (v: number) => H - P.b - (v / yMax) * (H - P.t - P.b);
  const line = pts.map(([y, v], i) => `${i ? 'L' : 'M'}${sx(y).toFixed(1)} ${sy(v).toFixed(1)}`).join(' ');
  const area = `${line} L${sx(pts[pts.length - 1][0]).toFixed(1)} ${H - P.b} L${sx(pts[0][0]).toFixed(1)} ${H - P.b} Z`;
  const [fy, fv] = pts[0];
  const [ly, lv] = pts[pts.length - 1];
  const change = lv - fv;
  const verb = change < 0 ? `down ${people(-change)}` : change > 0 ? `up ${people(change)}` : 'no change';
  return `
    <figure class="trend">
      <figcaption>Without a basic service, ${fy} to ${ly}: <strong>${verb}</strong></figcaption>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="People without a basic drinking water service: ${people(fv)} in ${fy}, ${people(lv)} in ${ly}.">
        <line class="axis" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}" />
        <path class="trend-area" d="${area}" />
        <path class="trend-line" d="${line}" pathLength="1" />
        <circle class="trend-dot" cx="${sx(fy)}" cy="${sy(fv)}" r="4" />
        <circle class="trend-dot" cx="${sx(ly)}" cy="${sy(lv)}" r="4" />
        <text class="trend-val" x="${sx(fy)}" y="${sy(fv) - 12}" text-anchor="start">${people(fv)}</text>
        <text class="trend-val" x="${sx(ly)}" y="${sy(lv) - 12}" text-anchor="end">${people(lv)}</text>
        <text class="trend-year" x="${P.l}" y="${H - 6}" text-anchor="start">${x0}</text>
        <text class="trend-year" x="${W - P.r}" y="${H - 6}" text-anchor="end">${x1}</text>
      </svg>
    </figure>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/* ---------- searchable country picker (ARIA combobox) ---------- */
export function setupPicker(initial: string, onPick: (name: string) => void) {
  const input = document.getElementById('country-input') as HTMLInputElement;
  const list = document.getElementById('country-list') as HTMLUListElement;
  let current = byName.has(initial) ? initial : 'World';
  let matches: string[] = [];
  let active = -1;

  const choose = (name: string) => {
    current = name;
    input.value = name;
    close();
    onPick(name);
  };
  const open = () => {
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const filter = (q: string) => {
    const s = q.trim().toLowerCase();
    const starts = ENTITY_NAMES.filter((n) => n.toLowerCase().startsWith(s));
    const contains = ENTITY_NAMES.filter((n) => !n.toLowerCase().startsWith(s) && n.toLowerCase().includes(s));
    matches = (s ? [...starts, ...contains] : ENTITY_NAMES).slice(0, 60);
    active = matches.length ? 0 : -1;
    list.innerHTML = matches.length
      ? matches
          .map((n, i) => {
            const g = byName.get(n)!.group;
            return `<li role="option" id="opt-${i}" data-name="${escapeHtml(n)}" aria-selected="${i === active}">${escapeHtml(n)}${g ? '<span class="opt-tag">region</span>' : ''}</li>`;
          })
          .join('')
      : `<li class="opt-empty" aria-disabled="true">No match. Try a country name in English.</li>`;
    mark();
    open();
  };
  const mark = () => {
    list.querySelectorAll('[role="option"]').forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', `opt-${active}`);
      list.querySelector(`#opt-${active}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  input.value = current;
  input.addEventListener('focus', () => input.select());
  input.addEventListener('click', () => { if (list.hidden) input.select(); });
  input.addEventListener('input', () => filter(input.value));
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') {
      if (list.hidden) filter('');
      else active = Math.min(matches.length - 1, active + 1);
      mark();
      ev.preventDefault();
    } else if (ev.key === 'ArrowUp') {
      active = Math.max(0, active - 1);
      mark();
      ev.preventDefault();
    } else if (ev.key === 'Enter') {
      if (!list.hidden && active >= 0) choose(matches[active]);
      ev.preventDefault();
    } else if (ev.key === 'Escape') {
      input.value = current;
      close();
    }
  });
  input.addEventListener('blur', () => setTimeout(() => {
    if (!list.hidden) close();
    input.value = current;
  }, 120));
  list.addEventListener('mousedown', (ev) => {
    const li = (ev.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (li) {
      ev.preventDefault();
      choose(li.dataset.name!);
    }
  });
  onPick(current);
  return { choose };
}

