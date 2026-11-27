import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/public-sans/index.css';
import './styles.css';
import { carry, CAN_L, DAY_H, DEFAULT_DAY, FIXTURES, LIMITED_MIN, WAKING_H, WHO_MIN_L, WHO_SURVIVAL_L, type Day, type Fixtures } from './calc';
import { hm, int, one } from './format';
import { readHash, writeHash } from './hash';
import { renderWho, setupPicker } from './who';
import { SOURCES } from './sources';
import { reduced, tween } from './motion';

/* ---------- sliders ---------- */
type Key = Exclude<keyof Day, 'fixtures'>;
interface SliderDef {
  key: Key;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: (v: number) => string;
  hint?: (f: Fixtures) => string;
}
const L = (n: number) => `${one(n)} L`;
const DAY_SLIDERS: SliderDef[] = [
  { key: 'showerMin', label: 'Shower', min: 0, max: 30, step: 1, unit: (v) => `${v} min`, hint: (f) => `${L(FIXTURES[f].showerPerMin)} a minute` },
  { key: 'flushes', label: 'Toilet flushes', min: 0, max: 15, step: 1, unit: (v) => `${v}`, hint: (f) => `${L(FIXTURES[f].flush)} a flush` },
  { key: 'tapMin', label: 'Tap running', min: 0, max: 30, step: 1, unit: (v) => `${v} min`, hint: (f) => `washing hands, teeth, dishes; ${L(FIXTURES[f].tapPerMin)} a minute` },
  { key: 'loadsPerWeek', label: 'Laundry', min: 0, max: 14, step: 1, unit: (v) => `${v} a week`, hint: (f) => `${int(FIXTURES[f].laundryLoad)} L a load` },
  { key: 'drinkCookL', label: 'Drinking and cooking', min: 0, max: 20, step: 0.5, unit: (v) => `${one(v)} L`, hint: () => 'WHO: 2.5 to 3 L to drink, 3 to 6 L to cook' },
];
const WALK_SLIDERS: SliderDef[] = [
  { key: 'people', label: 'People you carry for', min: 1, max: 10, step: 1, unit: (v) => (v === 1 ? 'just you' : `${v} people`) },
  { key: 'roundTripMin', label: 'Round trip to the source', min: 5, max: 120, step: 5, unit: (v) => `${v} min`, hint: () => `over ${LIMITED_MIN} min counts as a "limited" service` },
];

let day: Day = { ...DEFAULT_DAY, ...readHash().day };
const inputs = new Map<Key, { input: HTMLInputElement; out: HTMLOutputElement; hint?: HTMLElement; def: SliderDef }>();

function buildSliders(host: HTMLElement, defs: SliderDef[]) {
  for (const def of defs) {
    const id = `s-${def.key}`;
    const row = document.createElement('div');
    row.className = 'slider';
    row.innerHTML = `
      <div class="slider-top">
        <label for="${id}">${def.label}</label>
        <output for="${id}" id="${id}-out"></output>
      </div>
      <input type="range" id="${id}" min="${def.min}" max="${def.max}" step="${def.step}" />
      ${def.hint ? `<span class="slider-hint" id="${id}-hint"></span>` : ''}`;
    host.append(row);
    const input = row.querySelector('input')!;
    input.setAttribute('aria-describedby', def.hint ? `${id}-hint` : '');
    const out = row.querySelector('output')!;
    const hint = row.querySelector<HTMLElement>('.slider-hint') ?? undefined;
    input.addEventListener('input', () => {
      day = { ...day, [def.key]: Number(input.value) };
      update();
    });
    inputs.set(def.key, { input, out, hint, def });
  }
}

function syncControls() {
  for (const { input, out, hint, def } of inputs.values()) {
    const v = day[def.key];
    input.value = String(v);
    out.textContent = def.unit(v);
    input.style.setProperty('--pct', `${((v - def.min) / (def.max - def.min)) * 100}%`);
    input.setAttribute('aria-valuetext', def.unit(v));
    if (hint && def.hint) hint.textContent = def.hint(day.fixtures);
  }
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name="fixtures"]')) r.checked = r.value === day.fixtures;
}

/* ---------- the 24-hour ring ---------- */
const svgNS = 'http://www.w3.org/2000/svg';
const R = 168;
const CX = 220;
const C = 2 * Math.PI * R;
const ring = document.getElementById('ring') as unknown as SVGSVGElement;
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element = ring) {
  const e = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.append(e);
  return e;
}
function polar(hour: number, r: number) {
  const a = (hour / DAY_H) * 2 * Math.PI - Math.PI / 2;
  return [CX + r * Math.cos(a), CX + r * Math.sin(a)];
}
const defs = el('defs', {});
const pat = el('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
el('rect', { width: 7, height: 7, fill: 'var(--sleep-bg)' }, pat);
el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: 'var(--sleep-line)', 'stroke-width': 2.4 }, pat);
const arcs = el('g', { transform: `rotate(-90 ${CX} ${CX})` });
const arcAttrs = { cx: CX, cy: CX, r: R, fill: 'none', 'stroke-width': 30 };
el('circle', { ...arcAttrs, stroke: 'var(--track)' }, arcs);
el('circle', { ...arcAttrs, stroke: 'url(#hatch)', 'stroke-dasharray': `${(C * (DAY_H - WAKING_H)) / DAY_H} ${C}`, 'stroke-dashoffset': -(C * WAKING_H) / DAY_H }, arcs);
const carryArc = el('circle', { ...arcAttrs, stroke: 'var(--can)', 'stroke-dasharray': `0 ${C}`, class: 'arc-carry' }, arcs);
const overArc = el('circle', { ...arcAttrs, stroke: 'var(--over)', 'stroke-dasharray': `0 ${C}`, 'stroke-dashoffset': -(C * WAKING_H) / DAY_H, class: 'arc-over' }, arcs);
// hour ticks: the day starts at 6 am at the top
for (let h = 0; h < 24; h++) {
  const bed = h === WAKING_H; // the end of the waking day gets its own mark
  const [x1, y1] = polar(h, R + (bed ? 17 : 19));
  const [x2, y2] = polar(h, R + (h % 6 === 0 || bed ? 27 : 23));
  el('line', { x1, y1, x2, y2, class: bed ? 'tick tick-major tick-bed' : h % 6 === 0 ? 'tick tick-major' : 'tick' });
}
const TICK_LABELS: [number, string][] = [[0, '6 am'], [6, 'noon'], [12, '6 pm'], [16, '10 pm'], [20, '2 am']];
for (const [h, t] of TICK_LABELS) {
  const [x, y] = polar(h, R + 38);
  const anchor = x > CX + 20 ? 'start' : x < CX - 20 ? 'end' : 'middle';
  const txt = el('text', { x, y, class: h === WAKING_H ? 'tick-label tick-bed' : 'tick-label', 'text-anchor': anchor, 'dominant-baseline': 'middle' });
  txt.textContent = t;
}
const centre = el('g', { class: 'ring-centre' });
const cBig = el('text', { x: CX, y: CX - 6, 'text-anchor': 'middle', class: 'ring-big' }, centre);
const cSub = el('text', { x: CX, y: CX + 30, 'text-anchor': 'middle', class: 'ring-sub' }, centre);
const cSub2 = el('text', { x: CX, y: CX + 56, 'text-anchor': 'middle', class: 'ring-sub2' }, centre);
// an end cap that rides on the tip of the walk
const tip = el('circle', { r: 6, class: 'ring-tip', cx: CX, cy: CX - R });
// the signature moment: when the walk runs past the waking day, the overflow flares out once
const flareG = el('g', { class: 'ring-flare' });
const flareArc = el('circle', { ...arcAttrs, stroke: 'var(--over)', 'stroke-dashoffset': -(C * WAKING_H) / DAY_H, transform: `rotate(-90 ${CX} ${CX})` }, flareG);
let landedOver = false;
function flare(overH: number) {
  if (reduced() || typeof flareG.animate !== 'function') return;
  flareArc.setAttribute('stroke-dasharray', `${(C * Math.max(overH, 1.2)) / DAY_H} ${C}`);
  flareG.animate(
    [{ opacity: 0.55, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.09)' }],
    { duration: 720, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  );
  cBig.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: 0.35 }, { transform: 'scale(1)' }],
    { duration: 520, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  );
}

function drawRing(hours: number, trips: number, rt: number) {
  const carryH = Math.min(hours, WAKING_H);
  const overH = Math.min(Math.max(hours - WAKING_H, 0), DAY_H - WAKING_H);
  carryArc.setAttribute('stroke-dasharray', `${(C * carryH) / DAY_H} ${C}`);
  overArc.setAttribute('stroke-dasharray', `${(C * overH) / DAY_H} ${C}`);
  const [tx, ty] = polar(Math.min(hours, DAY_H), R);
  tip.setAttribute('cx', String(tx));
  tip.setAttribute('cy', String(ty));
  tip.classList.toggle('is-over', hours > WAKING_H);
  tip.style.opacity = hours > 0.01 && hours < DAY_H ? '1' : '0';
  const label = hm(hours);
  cBig.textContent = label;
  cBig.style.fontSize = label.length > 8 ? '42px' : label.length > 5 ? '50px' : '';
  cBig.classList.toggle('is-over', hours > WAKING_H);
  ring.classList.toggle('is-over', hours > WAKING_H);
  cSub.textContent = hours > DAY_H ? 'more than a whole day' : hours > WAKING_H ? 'longer than your waking day' : 'of walking, every day';
  cSub2.textContent = `${trips} round ${trips === 1 ? 'trip' : 'trips'} of ${rt} min`;
}

/* ---------- jerrycans ---------- */
const cansHost = document.getElementById('cans')!;
const MAX_CANS = 160;
function drawCans(cansExact: number, trips: number) {
  const shown = Math.min(trips, MAX_CANS);
  const kids = cansHost.children;
  let added = 0;
  while (kids.length > shown) kids[kids.length - 1].remove();
  while (kids.length < shown) {
    const c = document.createElement('span');
    c.className = 'can';
    if (!reduced()) {
      c.classList.add('drop');
      c.style.animationDelay = `${Math.min(added, 40) * 16}ms`;
      c.addEventListener('animationend', () => c.classList.remove('drop'), { once: true });
    }
    cansHost.append(c);
    added++;
  }
  [...kids].forEach((k, i) => {
    const fill = i === trips - 1 ? cansExact - (trips - 1) : 1;
    (k as HTMLElement).style.setProperty('--fill', `${Math.round(Math.min(1, Math.max(0, fill)) * 100)}%`);
  });
  const note = document.getElementById('cans-note')!;
  const rest = trips - shown;
  const lastFill = trips > 0 ? cansExact - (trips - 1) : 0;
  note.textContent =
    trips === 0
      ? 'No water today, no cans.'
      : `Each can holds ${CAN_L} litres and weighs about ${CAN_L} kg full.` +
        (lastFill < 0.999 ? ` The last one is ${Math.round(lastFill * 100)}% full, still a whole trip.` : '') +
        (rest > 0 ? ` Plus ${int(rest)} more not drawn.` : '');
}

/* ---------- text ---------- */
const sentence = document.getElementById('sentence')!;
const turn = document.getElementById('turn')!;
const peek = document.getElementById('peek')!;
function writeText(r: ReturnType<typeof carry>, shown: { L: number; kg: number }) {
  const who = day.people === 1 ? 'Your day uses' : `Your household of ${day.people} uses`;
  sentence.innerHTML =
    `${who} <b class="num">${int(shown.L)}&nbsp;litres</b> of water. ` +
    `Carried, that is <b class="num">${r.trips}&nbsp;${r.trips === 1 ? 'can' : 'cans'}</b> and <b class="num">${int(shown.kg)}&nbsp;kg</b> to lift.`;
  peek.textContent = `${int(r.totalL)} L · ${r.trips} cans · ${hm(r.hours)}`;
  const [s0, s1] = WHO_SURVIVAL_L;
  if (r.perPersonL > WHO_MIN_L * 1.05) {
    turn.innerHTML =
      `Nobody carries that much for long. People who fetch water live on far less: the WHO puts the minimum for basic health and hygiene at <b>${WHO_MIN_L} litres a person a day</b>, one can, and ${s0} to ${s1} litres just to survive an emergency. ` +
      `Your own share is <b>${one(r.timesWhoMin)} times</b> that minimum.`;
  } else {
    turn.innerHTML = `That is about the WHO minimum for basic health and hygiene, <b>${WHO_MIN_L} litres a person a day</b>. Try living on it for a day: it is one can.`;
  }
}

/* ---------- update loop ---------- */
let shown = { h: 0, L: 0, kg: 0 };
let stopTween: (() => void) | null = null;
function update(animate = true) {
  syncControls();
  const r = carry(day);
  drawCans(r.cansExact, r.trips);
  const from = { ...shown };
  const to = { h: r.hours, L: r.totalL, kg: r.kg };
  stopTween?.();
  stopTween = tween(animate ? 700 : 0, (t) => {
    shown = { h: from.h + (to.h - from.h) * t, L: from.L + (to.L - from.L) * t, kg: from.kg + (to.kg - from.kg) * t };
    drawRing(shown.h, r.trips, day.roundTripMin);
    writeText(r, shown);
    if (t === 1) {
      // the walk has landed: flare once when it first lands past the waking day
      const over = r.hours > WAKING_H;
      if (over && !landedOver) flare(Math.min(r.hours - WAKING_H, DAY_H - WAKING_H));
      landedOver = over;
    }
  });
  ring.setAttribute('aria-label', `${hm(r.hours)} of walking a day: ${r.trips} round trips of ${day.roundTripMin} minutes.`);
  writeHash({ day });
  clearTimeout(liveTimer);
  liveTimer = window.setTimeout(() => {
    live.textContent = `${int(r.totalL)} litres, ${r.trips} cans, ${hm(r.hours)} of walking.`;
  }, 600);
}
let liveTimer = 0;
const live = document.getElementById('live')!;

/* ---------- boot ---------- */
buildSliders(document.getElementById('sliders-day')!, DAY_SLIDERS);
buildSliders(document.getElementById('sliders-walk')!, WALK_SLIDERS);
for (const r of document.querySelectorAll<HTMLInputElement>('input[name="fixtures"]')) {
  r.addEventListener('change', () => {
    day = { ...day, fixtures: r.value as Fixtures };
    update();
  });
}
document.getElementById('reset')!.addEventListener('click', () => {
  day = { ...DEFAULT_DAY };
  update();
});

// constants table and sources list
const fmtL = (n: number) => `${one(n)} L`;
const rows: [string, string, string, string][] = [
  ['Shower, per minute', fmtL(FIXTURES.standard.showerPerMin), fmtL(FIXTURES.saving.showerPerMin), 'epa-shower'],
  ['Toilet, per flush', fmtL(FIXTURES.standard.flush), fmtL(FIXTURES.saving.flush), 'epa-toilet'],
  ['Tap, per minute', fmtL(FIXTURES.standard.tapPerMin), fmtL(FIXTURES.saving.tapPerMin), 'epa-faucet'],
  ['Washing machine, per load', fmtL(FIXTURES.standard.laundryLoad), fmtL(FIXTURES.saving.laundryLoad), 'energystar-washer'],
  ['Minimum for health and hygiene', `${WHO_MIN_L} L a person a day`, '', 'who-tn9'],
  ['Round trip for a "basic" service', `${LIMITED_MIN} min or less`, '', 'jmp'],
];
document.getElementById('consts')!.innerHTML = rows
  .map(([item, a, b, src]) => {
    const s = SOURCES[src];
    const vals = b ? `<td class="num">${a}</td><td class="num">${b}</td>` : `<td class="num" colspan="2">${a}</td>`;
    return `<tr><th scope="row">${item}</th>${vals}<td><a href="#src-${src}">${s.short}</a></td></tr>`;
  })
  .join('');
document.getElementById('sources')!.innerHTML = Object.entries(SOURCES)
  .map(([id, s]) => `<li id="src-${id}"><a href="${s.url}" rel="noopener" target="_blank">${s.title}</a>. ${s.detail}</li>`)
  .join('');

update(!reduced());
const hashState = readHash();
setupPicker(hashState.country ?? 'World', (name) => {
  renderWho(name);
  writeHash({ country: name });
});
document.documentElement.classList.add('ready');
