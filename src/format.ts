const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export const int = (n: number) => nf0.format(Math.round(n));
export const one = (n: number) => nf1.format(n);

/** 287348450 -> "287 million"; 1444075 -> "1.4 million"; 67550 -> "67,550". */
export function people(n: number): string {
  if (n >= 1e9) return `${trim(n / 1e9)} billion`;
  if (n >= 1e6) return `${trim(n / 1e6)} million`;
  return nf0.format(Math.round(n / 10) * 10);
}
function trim(x: number) {
  return x >= 100 ? nf0.format(Math.round(x)) : nf1.format(x).replace(/\.0$/, '');
}

/** 5.25 -> "5 h 15 min" */
export function hm(hours: number): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
