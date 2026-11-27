// The page state lives in the URL hash, so a teacher can share a set-up. Nothing is sent anywhere.
import { DEFAULT_DAY, type Day } from './calc';

const KEYS: Record<string, keyof Day> = { s: 'showerMin', f: 'flushes', t: 'tapMin', l: 'loadsPerWeek', d: 'drinkCookL', p: 'people', r: 'roundTripMin' };
const LIMITS: Partial<Record<keyof Day, [number, number]>> = {
  showerMin: [0, 30], flushes: [0, 15], tapMin: [0, 30], loadsPerWeek: [0, 14], drinkCookL: [0, 20], people: [1, 10], roundTripMin: [5, 120],
};

export function readHash(): { day: Partial<Day>; country?: string } {
  const q = new URLSearchParams(location.hash.slice(1));
  const day: Partial<Day> = {};
  for (const [k, key] of Object.entries(KEYS)) {
    const v = q.get(k);
    if (v === null || v === '' || !Number.isFinite(Number(v))) continue;
    const [lo, hi] = LIMITS[key]!;
    (day as Record<string, number>)[key] = Math.min(hi, Math.max(lo, Number(v)));
  }
  const x = q.get('x');
  if (x === 'saving' || x === 'standard') day.fixtures = x;
  const c = q.get('c');
  return { day, country: c ?? undefined };
}

let current = new URLSearchParams(location.hash.slice(1));
let timer = 0;
export function writeHash(part: { day?: Day; country?: string }) {
  if (part.day) {
    for (const [k, key] of Object.entries(KEYS)) {
      const v = part.day[key];
      if (v === DEFAULT_DAY[key]) current.delete(k);
      else current.set(k, String(v));
    }
    if (part.day.fixtures === DEFAULT_DAY.fixtures) current.delete('x');
    else current.set('x', part.day.fixtures);
  }
  if (part.country !== undefined) {
    if (part.country === 'World') current.delete('c');
    else current.set('c', part.country);
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    const s = current.toString();
    history.replaceState(null, '', s ? `#${s}` : location.pathname + location.search);
  }, 250);
}
