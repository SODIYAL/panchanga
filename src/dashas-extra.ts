/**
 * src/dashas-extra.ts — the deeper Vimśottarī levels, Yoginī daśā and
 * Jaimini Cara daśā.
 *
 * VIMŚOTTARĪ TO FIVE LEVELS — BPHS: every level repeats the same self-first
 * proportional ladder (mahā → antar → pratyantar → sūkṣma → prāṇa). A full
 * five-level ladder is 59 049 periods, so it is not enumerated: `dashaAt`
 * returns the five periods RUNNING at one instant, and `vimshottariSubperiods`
 * expands any single period one level down on demand.
 *
 * YOGINĪ DAŚĀ — the 36-year cycle of eight yoginīs (Maṅgalā 1 year, Piṅgalā
 * 2, Dhānyā 3, Bhrāmarī 4, Bhadrikā 5, Ulkā 6, Siddhā 7, Saṅkaṭā 8; lords
 * Moon, Sun, Jupiter, Mars, Mercury, Saturn, Venus, Rāhu). The opening
 * yoginī is (janma nakṣatra number + 3) mod 8, counted from Maṅgalā (a
 * remainder of 0 = Saṅkaṭā); its balance is the unelapsed fraction of the
 * nakṣatra, as in Vimśottarī. Antardaśās are proportional (years ÷ 36) and
 * start from the mahā yoginī itself. The cycle repeats to cover 108 years.
 *
 * CARA DAŚĀ — Jaimini's sign daśā, in the widely taught reading of
 * K. N. Rao ("Predicting through Jaimini's Chara Dasha"). Variants exist
 * (the commentators differ), so the variant is named in the output:
 *  • Signs: Meṣa, Vṛṣabha, Mithuna, Tulā, Vṛścika, Dhanu count FORWARD;
 *    Karka, Siṁha, Kanyā, Makara, Kumbha, Mīna count BACKWARD.
 *  • Order: daśās start at the lagna and run forward if the 9th sign from
 *    the lagna is a forward sign, otherwise backward.
 *  • Years: count from the sign to the sign its lord occupies (in the sign's
 *    own direction), inclusive, minus one; a lord in its own sign gives 12.
 *  • Vṛścika has two lords (Mars, Ketu) and Kumbha two (Saturn, Rāhu): if
 *    one sits in the sign, the other is used; if both sit there, 12 years;
 *    otherwise the stronger — more grahas conjunct, then the one in a dual
 *    sign over fixed over movable, then the one giving more years.
 *  • Antardaśās: twelve equal parts, starting from the sign after the
 *    mahādaśā sign (in the daśā order) and ending with the sign itself.
 */

import type { Graha, JanmaFacts } from "./grahas.js";
import { RASHI_NAMES } from "./grahas.js";
import { VIMSHOTTARI_SEQUENCE, VIMSHOTTARI_TOTAL_YEARS } from "./dashas.js";
import { rashiLord } from "./dignities.js";

const YEAR_MS = 365.25 * 86_400_000;

// ───────────────────────────────────────────────────────────────────────────
// Vimśottarī — deeper levels
// ───────────────────────────────────────────────────────────────────────────

export const DASHA_LEVEL_NAMES = ["maha", "antar", "pratyantar", "sookshma", "prana"] as const;

export interface DashaSpan {
  lord: Graha;
  start: Date;
  end: Date;
}

const lordIndex = (g: Graha): number => VIMSHOTTARI_SEQUENCE.findIndex(([l]) => l === g);

/**
 * The nine sub-periods of one Vimśottarī period (any level): proportional
 * cuts starting from the period's own lord. `start`/`end` must be the
 * period's NOTIONAL (unclipped) bounds.
 */
export function vimshottariSubperiods(lord: Graha, start: Date, end: Date): DashaSpan[] {
  const from = lordIndex(lord);
  const len = end.getTime() - start.getTime();
  const out: DashaSpan[] = [];
  let cursor = start.getTime();
  for (let i = 0; i < 9; i++) {
    const [l, years] = VIMSHOTTARI_SEQUENCE[(from + i) % 9];
    const next = cursor + (len * years) / VIMSHOTTARI_TOTAL_YEARS;
    out.push({ lord: l, start: new Date(cursor), end: new Date(next) });
    cursor = next;
  }
  return out;
}

export interface RunningVimshottari {
  maha: DashaSpan;
  antar: DashaSpan;
  pratyantar: DashaSpan;
  sookshma: DashaSpan;
  prana: DashaSpan;
}

/**
 * The five Vimśottarī periods running at `at` (notional bounds: the first
 * mahādaśā's start may precede birth). Null before birth.
 */
export function dashaAt(janma: JanmaFacts, at: Date): RunningVimshottari | null {
  const t = at.getTime();
  if (t < janma.birth.getTime()) return null;
  const startIdx = ((janma.janmaNakshatra % 9) + 9) % 9;
  let cursor = janma.birth.getTime() - janma.nakshatraFractionElapsed * VIMSHOTTARI_SEQUENCE[startIdx][1] * YEAR_MS;
  let maha: DashaSpan | null = null;
  for (let k = 0; k < 9 * 20 && !maha; k++) {
    const [lord, years] = VIMSHOTTARI_SEQUENCE[(startIdx + k) % 9];
    const end = cursor + years * YEAR_MS;
    if (t < end) maha = { lord, start: new Date(cursor), end: new Date(end) };
    cursor = end;
  }
  if (!maha) return null;
  const down = (p: DashaSpan): DashaSpan => {
    const subs = vimshottariSubperiods(p.lord, p.start, p.end);
    return subs.find((s) => t < s.end.getTime()) ?? subs[8];
  };
  const antar = down(maha);
  const pratyantar = down(antar);
  const sookshma = down(pratyantar);
  const prana = down(sookshma);
  return { maha, antar, pratyantar, sookshma, prana };
}

// ───────────────────────────────────────────────────────────────────────────
// Yoginī daśā
// ───────────────────────────────────────────────────────────────────────────

export const YOGINIS: readonly { name: string; lord: Graha; years: number }[] = [
  { name: "Mangala", lord: "Moon", years: 1 },
  { name: "Pingala", lord: "Sun", years: 2 },
  { name: "Dhanya", lord: "Jupiter", years: 3 },
  { name: "Bhramari", lord: "Mars", years: 4 },
  { name: "Bhadrika", lord: "Mercury", years: 5 },
  { name: "Ulka", lord: "Saturn", years: 6 },
  { name: "Siddha", lord: "Venus", years: 7 },
  { name: "Sankata", lord: "Rahu", years: 8 },
];
export const YOGINI_TOTAL_YEARS = 36;

export interface YoginiPeriod {
  yogini: string;
  lord: Graha;
  start: Date;
  end: Date;
  years: number;
  antardashas: { yogini: string; lord: Graha; start: Date; end: Date }[];
}

/** Index (0 = Maṅgalā) of the yoginī that opens for a janma nakṣatra (0..26). */
export const yoginiStartIndex = (nakshatra: number): number => (((nakshatra + 1 + 3) % 8) + 7) % 8;

/** Yoginī daśā from birth, `cycles` × 36 years (default 3 = 108 years). */
export function yoginiDasha(janma: JanmaFacts, cycles = 3): YoginiPeriod[] {
  const first = yoginiStartIndex(janma.janmaNakshatra);
  const birthMs = janma.birth.getTime();
  let cursor = birthMs - janma.nakshatraFractionElapsed * YOGINIS[first].years * YEAR_MS;
  const out: YoginiPeriod[] = [];
  for (let k = 0; k < 8 * cycles; k++) {
    const y = YOGINIS[(first + k) % 8];
    const startMs = cursor;
    const endMs = cursor + y.years * YEAR_MS;
    cursor = endMs;
    if (endMs <= birthMs) continue;
    const antardashas: YoginiPeriod["antardashas"] = [];
    let sub = startMs;
    for (let j = 0; j < 8; j++) {
      const a = YOGINIS[(first + k + j) % 8];
      const subEnd = sub + ((y.years * a.years) / YOGINI_TOTAL_YEARS) * YEAR_MS;
      if (subEnd > birthMs) {
        antardashas.push({ yogini: a.name, lord: a.lord, start: new Date(Math.max(sub, birthMs)), end: new Date(subEnd) });
      }
      sub = subEnd;
    }
    const start = Math.max(startMs, birthMs);
    out.push({
      yogini: y.name, lord: y.lord, start: new Date(start), end: new Date(endMs),
      years: (endMs - start) / YEAR_MS, antardashas,
    });
  }
  return out;
}

// ───────────────────────────────────────────────────────────────────────────
// Jaimini Cara daśā (K. N. Rao's reading)
// ───────────────────────────────────────────────────────────────────────────

/** Signs that count forward (the rest count backward). */
const FORWARD_SIGNS = new Set([0, 1, 2, 6, 7, 8]);
export const isForwardSign = (rashi: number): boolean => FORWARD_SIGNS.has(((rashi % 12) + 12) % 12);

export interface CharaDashaPeriod {
  rashi: number;
  rashiName: string;
  years: number;
  /** The lord the count was made to (matters for Vṛścika and Kumbha). */
  lord: Graha;
  start: Date;
  end: Date;
  antardashas: { rashi: number; rashiName: string; start: Date; end: Date }[];
}

export interface CharaDasha {
  variant: "k-n-rao";
  direction: "forward" | "backward";
  periods: CharaDashaPeriod[];
}

/** Years of one sign's Cara daśā and the lord used. */
export function charaDashaYears(
  rashi: number,
  placements: readonly { graha: Graha; rashi: number }[],
): { years: number; lord: Graha } {
  const at = (g: Graha) => placements.find((p) => p.graha === g)!.rashi;
  const forward = isForwardSign(rashi);
  const yearsTo = (g: Graha): number => {
    const r = at(g);
    if (r === rashi) return 12;
    const count = forward ? ((r - rashi + 12) % 12) + 1 : ((rashi - r + 12) % 12) + 1;
    return count - 1;
  };
  const pair: [Graha, Graha] | null = rashi === 7 ? ["Mars", "Ketu"] : rashi === 10 ? ["Saturn", "Rahu"] : null;
  if (!pair) {
    const lord = rashiLord(rashi);
    return { years: yearsTo(lord), lord };
  }
  const [a, b] = pair;
  const aIn = at(a) === rashi;
  const bIn = at(b) === rashi;
  if (aIn && bIn) return { years: 12, lord: a };
  if (aIn) return { years: yearsTo(b), lord: b };
  if (bIn) return { years: yearsTo(a), lord: a };
  const companions = (g: Graha) => placements.filter((p) => p.graha !== g && p.rashi === at(g)).length;
  const modality = (g: Graha) => [0, 1, 2][at(g) % 3]; // movable 0 < fixed 1 < dual 2
  const key = (g: Graha) => [companions(g), modality(g), yearsTo(g)];
  const ka = key(a);
  const kb = key(b);
  for (let i = 0; i < 3; i++) {
    if (ka[i] !== kb[i]) {
      const lord = ka[i] > kb[i] ? a : b;
      return { years: yearsTo(lord), lord };
    }
  }
  return { years: yearsTo(a), lord: a };
}

/** Jaimini Cara daśā from birth: one cycle of the twelve signs. */
export function charaDasha(
  birth: Date,
  lagnaRashi: number,
  placements: readonly { graha: Graha; rashi: number }[],
): CharaDasha {
  const forward = isForwardSign(lagnaRashi + 8);
  const step = forward ? 1 : -1;
  const periods: CharaDashaPeriod[] = [];
  let cursor = birth.getTime();
  for (let k = 0; k < 12; k++) {
    const rashi = (((lagnaRashi + step * k) % 12) + 12) % 12;
    const { years, lord } = charaDashaYears(rashi, placements);
    const end = cursor + years * YEAR_MS;
    const part = (end - cursor) / 12;
    const antardashas = Array.from({ length: 12 }, (_, j) => {
      const r = (((rashi + step * (j + 1)) % 12) + 12) % 12;
      return { rashi: r, rashiName: RASHI_NAMES[r], start: new Date(cursor + part * j), end: new Date(cursor + part * (j + 1)) };
    });
    periods.push({ rashi, rashiName: RASHI_NAMES[rashi], years, lord, start: new Date(cursor), end: new Date(end), antardashas });
    cursor = end;
  }
  return { variant: "k-n-rao", direction: forward ? "forward" : "backward", periods };
}
