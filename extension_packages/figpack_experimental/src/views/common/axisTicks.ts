// Tick positions and labels for linear and logarithmic axes

const niceStep = (span: number, approxCount: number) => {
  const raw = span / Math.max(1, approxCount);
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
};

// Evenly spaced round values in [lo, hi]
export const niceTicks = (lo: number, hi: number, approxCount: number) => {
  if (!(hi > lo)) return [lo];
  const step = niceStep(hi - lo, approxCount);
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) {
    out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  }
  return out;
};

// Tick values (not their logarithms) for a log axis spanning 10^lo10 to 10^hi10:
// powers of ten (every k-th, when there are many decades), with 2 and 5 between them
// over a decade or two, and round linear values over less than about half a decade
export const logTicks = (lo10: number, hi10: number, approxCount: number) => {
  const span = hi10 - lo10;
  if (!(span > 0)) return [Math.pow(10, lo10)];
  if (span < 0.6) {
    return niceTicks(Math.pow(10, lo10), Math.pow(10, hi10), approxCount);
  }
  const out: number[] = [];
  const e0 = Math.floor(lo10);
  const e1 = Math.ceil(hi10);
  // 1, 2 and 5 in each decade when that gives at most about twice the requested count
  const mult = 3 * span <= 2 * approxCount ? [1, 2, 5] : [1];
  const every = Math.max(1, Math.ceil(span / Math.max(1, approxCount)));
  // count every k-th power of ten from the first one inside the range
  const eIn = Math.ceil(lo10 - 1e-9);
  for (let e = e0; e <= e1; e++) {
    if (mult.length === 1 && (e < eIn || (e - eIn) % every !== 0)) continue;
    for (const m of mult) {
      const v = m * Math.pow(10, e);
      const l = Math.log10(v);
      if (l >= lo10 - 1e-9 && l <= hi10 + 1e-9) out.push(v);
    }
  }
  return out;
};

export const fmtTick = (v: number) => {
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) {
    const e = Math.floor(Math.log10(a));
    const m = v / Math.pow(10, e);
    const ms = Number(m.toPrecision(3));
    return Math.abs(ms) === 1 ? `${ms < 0 ? "-" : ""}1e${e}` : `${ms}e${e}`;
  }
  return `${Number(v.toPrecision(6))}`;
};

export const fmtValue = (v: number) => {
  if (!isFinite(v)) return "—";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) return v.toExponential(3);
  return `${Number(v.toPrecision(4))}`;
};
