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

import { grahaPositions, type Graha, type GrahaOptions, type GrahaPosition } from "./grahas.js";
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
