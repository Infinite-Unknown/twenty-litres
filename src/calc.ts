// The arithmetic behind the page. Every constant has a source in SOURCES (shown on the page).

export const GALLON_L = 3.785411784;
export const CAN_L = 20; // one jerrycan; 1 litre of water weighs about 1 kg
export const WAKING_H = 16;
export const DAY_H = 24;
export const WHO_MIN_L = 20; // WHO: minimum per person per day for basic health and hygiene
export const WHO_SURVIVAL_L: [number, number] = [7.5, 15]; // WHO: survival in emergencies, per person per day
export const LIMITED_MIN = 30; // JMP: a round trip over 30 minutes is a "limited" service

export type Fixtures = 'standard' | 'saving';

/** Litres per unit, by fixture type. US EPA WaterSense and ENERGY STAR figures, converted from US gallons. */
export const FIXTURES: Record<Fixtures, { showerPerMin: number; flush: number; tapPerMin: number; laundryLoad: number }> = {
  standard: { showerPerMin: 2.5 * GALLON_L, flush: 1.6 * GALLON_L, tapPerMin: 2.2 * GALLON_L, laundryLoad: 20 * GALLON_L },
  saving: { showerPerMin: 2.0 * GALLON_L, flush: 1.28 * GALLON_L, tapPerMin: 1.5 * GALLON_L, laundryLoad: 14 * GALLON_L },
};

export interface Day {
  showerMin: number;
  flushes: number;
  tapMin: number;
  loadsPerWeek: number;
  drinkCookL: number;
  people: number;
  roundTripMin: number;
  fixtures: Fixtures;
}

export const DEFAULT_DAY: Day = {
  showerMin: 8,
  flushes: 5,
  tapMin: 6,
  loadsPerWeek: 3,
  drinkCookL: 6,
  people: 1,
  roundTripMin: 30,
  fixtures: 'standard',
};

export interface Carry {
  parts: { shower: number; toilet: number; tap: number; laundry: number; drinkCook: number };
  perPersonL: number;
  totalL: number;
  cansExact: number;
  trips: number;
  kg: number;
  hours: number;
  overWakingH: number; // hours beyond the 16 waking hours
  overDayH: number; // hours beyond 24
  timesWhoMin: number; // per-person litres as a multiple of the WHO minimum
}

export function carry(d: Day): Carry {
  const f = FIXTURES[d.fixtures];
  const parts = {
    shower: d.showerMin * f.showerPerMin,
    toilet: d.flushes * f.flush,
    tap: d.tapMin * f.tapPerMin,
    laundry: (d.loadsPerWeek * f.laundryLoad) / 7,
    drinkCook: d.drinkCookL,
  };
  const perPersonL = parts.shower + parts.toilet + parts.tap + parts.laundry + parts.drinkCook;
  const totalL = perPersonL * d.people;
  const cansExact = totalL / CAN_L;
  const trips = Math.max(0, Math.ceil(cansExact - 1e-9)); // one can per trip, a part-full can is still a trip
  const hours = (trips * d.roundTripMin) / 60;
  return {
    parts,
    perPersonL,
    totalL,
    cansExact,
    trips,
    kg: totalL,
    hours,
    overWakingH: Math.max(0, hours - WAKING_H),
    overDayH: Math.max(0, hours - DAY_H),
    timesWhoMin: perPersonL / WHO_MIN_L,
  };
}

export interface Ladder {
  surface: number | null;
  unimproved: number | null;
  limited: number | null;
  basic: number | null;
  safelyManaged: number | null;
}

/** People below a basic service (JMP): limited + unimproved + surface water. `partial` when a level has no estimate. */
export function belowBasic(l: Ladder): { people: number | null; partial: boolean } {
  const parts = [l.limited, l.unimproved, l.surface];
  const known = parts.filter((v): v is number => v !== null);
  if (known.length === 0) return { people: null, partial: false };
  return { people: known.reduce((a, b) => a + b, 0), partial: known.length < parts.length };
}
