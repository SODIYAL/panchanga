/**
 * src/transits.ts — gocara (transits) against a natal chart, Śani's Sāḍe-sātī
 * and the daśā running at a given instant.
 *
 * GOCARA is read from the natal Moon (the classical gocara reference —
 * Phaladīpikā ch. 26) and, when the birth time is known, from the natal
 * lagna as well.
 *
 * SĀḌE-SĀTĪ — Saturn transiting the 12th, 1st or 2nd sign from the natal
 * Moon (≈7½ years): phase 1 (rising, 12th), 2 (peak, over the Moon), 3
 * (setting, 2nd). ḌHAIYĀ — Saturn in the 4th (Kaṇṭaka Śani) or 8th (Aṣṭama
 * Śani) from the Moon. Both are flags of fact; their weight is a matter for
 * the jyotiṣī.
 */

import { grahaLongitude, grahaPositions, RASHI_NAMES, type Graha, type GrahaOptions, type GrahaPosition } from "./grahas.js";
import type { DashaPeriod } from "./dashas.js";

export interface TransitGraha extends GrahaPosition {
  /** Sign-house from the natal Moon. */
  fromMoon: number;
  /** Sign-house from the natal lagna; absent when the birth time is unknown. */
  fromLagna?: number;
}

export interface SadeSati {
  active: boolean;
  phase: 1 | 2 | 3 | null;
  phaseName: "rising" | "peak" | "setting" | null;
  /** Ḍhaiyā (Saturn 4th / 8th from the Moon). */
  dhaiya: "kantaka" | "ashtama" | null;
  saturnFromMoon: number;
}

export interface RunningDasha {
  maha: { lord: Graha; start: Date; end: Date } | null;
  antar: { lord: Graha; start: Date; end: Date } | null;
  pratyantar: { lord: Graha; start: Date; end: Date } | null;
}

export interface Transits {
  at: Date;
  grahas: TransitGraha[];
  sadeSati: SadeSati;
  dasha: RunningDasha;
}

/** Which maha/antar/pratyantar daśā is running at `at` (start inclusive). */
export function runningDasha(dasha: readonly DashaPeriod[], at: Date): RunningDasha {
  const t = at.getTime();
  const inside = (p: { start: Date; end: Date }) => p.start.getTime() <= t && t < p.end.getTime();
  const pick = <T extends { lord: Graha; start: Date; end: Date }>(p: T | undefined) =>
    p ? { lord: p.lord, start: p.start, end: p.end } : null;
  const maha = dasha.find(inside);
  const antar = maha?.antardashas.find(inside);
  const praty = antar?.pratyantardashas?.find(inside);
  return { maha: pick(maha), antar: pick(antar), pratyantar: pick(praty) };
}

export function sadeSati(natalMoonRashi: number, saturnRashi: number): SadeSati {
  const h = ((saturnRashi - natalMoonRashi + 12) % 12) + 1;
  const phase = h === 12 ? 1 : h === 1 ? 2 : h === 2 ? 3 : null;
  return {
    active: phase !== null,
    phase,
    phaseName: phase === 1 ? "rising" : phase === 2 ? "peak" : phase === 3 ? "setting" : null,
    dhaiya: h === 4 ? "kantaka" : h === 8 ? "ashtama" : null,
    saturnFromMoon: h,
  };
}

/** Transits at `at` against a natal chart. */
export function transits(
  at: Date,
  natal: { chandraLagna: number; lagnaRashi?: number; dasha: readonly DashaPeriod[] },
  opts: GrahaOptions = {},
): Transits {
  const grahas = grahaPositions(at, opts).map((p) => ({
    ...p,
    fromMoon: ((p.rashi - natal.chandraLagna + 12) % 12) + 1,
    ...(natal.lagnaRashi !== undefined ? { fromLagna: ((p.rashi - natal.lagnaRashi + 12) % 12) + 1 } : {}),
  }));
  const saturn = grahas.find((g) => g.graha === "Saturn")!;
  return {
    at,
    grahas,
    sadeSati: sadeSati(natal.chandraLagna, saturn.rashi),
    dasha: runningDasha(natal.dasha, at),
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Lifetime timeline: sign ingresses, Sāḍe-sātī and ḍhaiyā periods
// ───────────────────────────────────────────────────────────────────────────
//
// A single-date gocara answers "where are the grahas today"; a life chart
// needs the DATED sequence. `signIngresses` finds every instant a slow graha
// changes sidereal sign in a span (retrograde re-entries included — each is
// its own ingress); `sadeSatiPeriods` turns Saturn's stays into the dated
// Sāḍe-sātī phases and ḍhaiyās; `lifeTimeline` assembles Saturn, Jupiter and
// Rāhu against a natal chart, with the house from the Moon (and the lagna)
// and, where the natal aṣṭakavarga is supplied, the bindus of the sign
// entered (the classical yardstick for a transit's weight).

export interface SignIngress {
  graha: Graha;
  /** UTC instant of the sign change (to the minute). */
  at: Date;
  fromRashi: number;
  toRashi: number;
  /** True when the graha backs into the sign (retrograde re-entry). */
  retrograde: boolean;
}

const INGRESS_STEP_MS = 5 * 86_400_000;
const rashiAt = (t: number, g: Graha, opts: GrahaOptions): number =>
  Math.floor(grahaLongitude(new Date(t), g, opts) / 30) % 12;

/** Every sidereal sign change of `graha` in [from, to). Intended for Jupiter, Saturn, Rāhu, Ketu. */
export function signIngresses(graha: Graha, from: Date, to: Date, opts: GrahaOptions = {}): SignIngress[] {
  const out: SignIngress[] = [];
  let t0 = from.getTime();
  let r0 = rashiAt(t0, graha, opts);
  const end = to.getTime();
  while (t0 < end) {
    const t1 = Math.min(t0 + INGRESS_STEP_MS, end);
    const r1 = rashiAt(t1, graha, opts);
    if (r1 !== r0) {
      let lo = t0;
      let hi = t1;
      while (hi - lo > 30_000) {
        const mid = (lo + hi) / 2;
        if (rashiAt(mid, graha, opts) === r0) lo = mid;
        else hi = mid;
      }
      out.push({ graha, at: new Date(hi), fromRashi: r0, toRashi: r1, retrograde: (r1 - r0 + 12) % 12 === 11 });
    }
    t0 = t1;
    r0 = r1;
  }
  return out;
}

export interface SaturnPeriod {
  kind: "sade-sati" | "dhaiya";
  /** Sāḍe-sātī phase (1 rising, 2 peak, 3 setting); null for a ḍhaiyā. */
  phase: 1 | 2 | 3 | null;
  /** "rising" | "peak" | "setting" | "kantaka" | "ashtama". */
  name: string;
  saturnRashi: number;
  saturnFromMoon: number;
  start: Date;
  end: Date;
}

export interface SadeSatiCycle {
  start: Date;
  end: Date;
}

/**
 * Saturn's Sāḍe-sātī phases and ḍhaiyās against a natal Moon sign within
 * [from, to]. Each of Saturn's stays in a relevant sign is one period (a
 * retrograde dip out and back splits a phase in two); `cycles` merges the
 * Sāḍe-sātī stays that belong together (gaps under a year) into whole
 * 7½-year spans.
 */
export function sadeSatiPeriods(
  natalMoonRashi: number,
  from: Date,
  to: Date,
  opts: GrahaOptions = {},
  ingresses: readonly SignIngress[] = signIngresses("Saturn", from, to, opts),
): { periods: SaturnPeriod[]; cycles: SadeSatiCycle[] } {
  const stays: { rashi: number; start: Date; end: Date }[] = [];
  let cursor = from;
  let rashi = ingresses.length ? ingresses[0].fromRashi : rashiAt(from.getTime(), "Saturn", opts);
  for (const ing of ingresses) {
    stays.push({ rashi, start: cursor, end: ing.at });
    cursor = ing.at;
    rashi = ing.toRashi;
  }
  stays.push({ rashi, start: cursor, end: to });

  const periods: SaturnPeriod[] = [];
  for (const s of stays) {
    const st = sadeSati(natalMoonRashi, s.rashi);
    if (st.active) {
      periods.push({ kind: "sade-sati", phase: st.phase, name: st.phaseName!, saturnRashi: s.rashi, saturnFromMoon: st.saturnFromMoon, start: s.start, end: s.end });
    } else if (st.dhaiya) {
      periods.push({ kind: "dhaiya", phase: null, name: st.dhaiya, saturnRashi: s.rashi, saturnFromMoon: st.saturnFromMoon, start: s.start, end: s.end });
    }
  }
  const cycles: SadeSatiCycle[] = [];
  const YEAR = 365.25 * 86_400_000;
  for (const p of periods.filter((x) => x.kind === "sade-sati")) {
    const last = cycles[cycles.length - 1];
    if (last && p.start.getTime() - last.end.getTime() < YEAR) last.end = p.end;
    else cycles.push({ start: p.start, end: p.end });
  }
  return { periods, cycles };
}

export interface TimelineIngress extends SignIngress {
  toRashiName: string;
  fromMoon: number;
  fromLagna?: number;
  /** Natal bindus of the sign entered: the graha's own BAV (Jupiter/Saturn) and the SAV. */
  bindus?: { own?: number; sarva: number };
}

export interface LifeTimeline {
  from: Date;
  to: Date;
  saturn: TimelineIngress[];
  jupiter: TimelineIngress[];
  rahu: TimelineIngress[];
  sadeSati: { periods: SaturnPeriod[]; cycles: SadeSatiCycle[] };
}

/** Saturn / Jupiter / Rāhu sign changes and the Saturn periods across a span of the life. */
export function lifeTimeline(
  natal: {
    chandraLagna: number;
    lagnaRashi?: number;
    /** Natal aṣṭakavarga rows by rāśi (optional). */
    ashtakavarga?: { saturn: readonly number[]; jupiter: readonly number[]; sarva: readonly number[] };
  },
  from: Date,
  to: Date,
  opts: GrahaOptions = {},
): LifeTimeline {
  const decorate = (list: SignIngress[], own?: readonly number[]): TimelineIngress[] =>
    list.map((i) => ({
      ...i,
      toRashiName: RASHI_NAMES[i.toRashi],
      fromMoon: ((i.toRashi - natal.chandraLagna + 12) % 12) + 1,
      ...(natal.lagnaRashi !== undefined ? { fromLagna: ((i.toRashi - natal.lagnaRashi + 12) % 12) + 1 } : {}),
      ...(natal.ashtakavarga
        ? { bindus: { ...(own ? { own: own[i.toRashi] } : {}), sarva: natal.ashtakavarga.sarva[i.toRashi] } }
        : {}),
    }));
  const saturn = signIngresses("Saturn", from, to, opts);
  return {
    from,
    to,
    saturn: decorate(saturn, natal.ashtakavarga?.saturn),
    jupiter: decorate(signIngresses("Jupiter", from, to, opts), natal.ashtakavarga?.jupiter),
    rahu: decorate(signIngresses("Rahu", from, to, opts)),
    sadeSati: sadeSatiPeriods(natal.chandraLagna, from, to, opts, saturn),
  };
}
