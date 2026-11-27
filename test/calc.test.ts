import { describe, expect, it } from 'vitest';
import { belowBasic, carry, DEFAULT_DAY, FIXTURES } from '../src/calc';
import { hm, people } from '../src/format';
import water from '../src/data/water.json';

describe('carry', () => {
  it('turns the default day into litres, cans, trips and hours', () => {
    const r = carry(DEFAULT_DAY);
    expect(r.perPersonL).toBeCloseTo(194.4, 1);
    expect(r.trips).toBe(10);
    expect(r.hours).toBe(5);
    expect(r.overWakingH).toBe(0);
  });
  it('a part-full can is still a whole trip', () => {
    const r = carry({ ...DEFAULT_DAY, showerMin: 0, flushes: 0, tapMin: 0, loadsPerWeek: 0, drinkCookL: 20.5 });
    expect(r.cansExact).toBeCloseTo(1.025);
    expect(r.trips).toBe(2);
  });
  it('exactly 20 litres is one trip', () => {
    const r = carry({ ...DEFAULT_DAY, showerMin: 0, flushes: 0, tapMin: 0, loadsPerWeek: 0, drinkCookL: 20 });
    expect(r.trips).toBe(1);
  });
  it('a household of four runs past the waking day', () => {
    const r = carry({ ...DEFAULT_DAY, people: 4 });
    expect(r.trips).toBe(39);
    expect(r.hours).toBe(19.5);
    expect(r.overWakingH).toBe(3.5);
  });
  it('water-saving fixtures use less than standard ones', () => {
    for (const k of ['showerPerMin', 'flush', 'tapPerMin', 'laundryLoad'] as const) expect(FIXTURES.saving[k]).toBeLessThan(FIXTURES.standard[k]);
    expect(carry({ ...DEFAULT_DAY, fixtures: 'saving' }).totalL).toBeLessThan(carry(DEFAULT_DAY).totalL);
  });
  it('no water means no trips', () => {
    const r = carry({ ...DEFAULT_DAY, showerMin: 0, flushes: 0, tapMin: 0, loadsPerWeek: 0, drinkCookL: 0 });
    expect(r.trips).toBe(0);
    expect(r.hours).toBe(0);
  });
});

describe('belowBasic', () => {
  it('adds limited, unimproved and surface', () => {
    expect(belowBasic({ surface: 1, unimproved: 2, limited: 3, basic: 9, safelyManaged: 9 })).toEqual({ people: 6, partial: false });
  });
  it('flags a missing level as partial instead of treating it as zero', () => {
    expect(belowBasic({ surface: null, unimproved: 2, limited: 3, basic: 9, safelyManaged: 9 })).toEqual({ people: 5, partial: true });
  });
  it('returns null when nothing is known', () => {
    expect(belowBasic({ surface: null, unimproved: null, limited: null, basic: 1, safelyManaged: 1 }).people).toBeNull();
  });
});

describe('data', () => {
  const d = water as { years: number[]; entities: { name: string; levels: (number | null)[][] }[] };
  const world = d.entities.find((e) => e.name === 'World')!;
  const last = d.years.length - 1;
  it('covers 2000-2024 with World first', () => {
    expect(d.years[0]).toBe(2000);
    expect(d.years[last]).toBe(2024);
    expect(d.entities[0].name).toBe('World');
  });
  it('matches the WHO fact sheet figures for 2024 (287 M limited, 302 M unimproved, 106 M surface)', () => {
    const [surface, unimproved, limited] = world.levels.map((l) => l[last]!);
    expect(people(limited)).toBe('287 million');
    expect(people(unimproved)).toBe('302 million');
    expect(people(surface)).toBe('106 million');
  });
  it('keeps gaps as null', () => {
    const mys = d.entities.find((e) => e.name === 'Malaysia')!;
    expect(mys.levels[0][last]).toBeNull();
  });
});

describe('format', () => {
  it('hours and minutes', () => {
    expect(hm(5)).toBe('5 h');
    expect(hm(19.5)).toBe('19 h 30 min');
    expect(hm(0.25)).toBe('15 min');
  });
});
