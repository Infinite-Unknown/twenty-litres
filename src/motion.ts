const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reduced = () => !!mq?.matches;

/** Strong ease in-out (quint-like), for on-screen movement. */
export const easeInOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 4;

/**
 * Runs `frame(progress)` on animation frames for `ms`. Returns a stop function, so a new
 * tween can take over from wherever the last one got to (callers keep the current value).
 */
export function tween(ms: number, frame: (t: number) => void, ease = easeInOut): () => void {
  if (ms <= 0 || reduced()) {
    frame(1);
    return () => {};
  }
  let raf = 0;
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / ms);
    frame(ease(p));
    if (p < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
