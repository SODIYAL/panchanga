/**
 * src/ashtakavarga.ts — Bhinnāṣṭakavarga (BAV) for the seven grahas and the
 * Sarvāṣṭakavarga (SAV).
 *
 * SCRIPTURE BASIS — Bṛhat Parāśara Horā Śāstra, Aṣṭakavarga adhyāya: for
 * each graha, eight contributors (the seven grahas and the lagna) each give
 * one benefic point (bindu / rekhā) to the signs at fixed house-counts from
 * themselves. The tables below are those house-counts, verbatim.
 *
 * INVARIANTS (true for every chart, asserted in the tests): the BAV totals
 * are Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52, Saturn 39,
 * and the SAV totals 337 — a check that no table cell was mistyped.
 *
 * Rāhu/Ketu take no part (Parāśara's scheme is the seven grahas + lagna).
 * The lagna is a contributor, so the aṣṭakavarga needs a KNOWN birth time.
 */

import { RASHI_NAMES } from "./grahas.js";
import { SEVEN_GRAHAS, type SevenGraha } from "./dignities.js";

type Contributor = SevenGraha | "Lagna";

/** BAV_TABLE[graha][contributor] = houses from the contributor that get a bindu. */
export const BAV_TABLE: Record<SevenGraha, Record<Contributor, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

/** Fixed BAV totals (chart-independent). */
export const BAV_TOTALS: Record<SevenGraha, number> = {
  Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39,
};
export const SAV_TOTAL = 337;

export interface Bhinnashtakavarga {
  graha: SevenGraha;
  /** Bindus per rāśi, index 0 = Meṣa. */
  byRashi: number[];
  /** Bindus per bhāva, index 0 = bhāva 1 (from the lagna). */
  byBhava: number[];
  total: number;
}

export interface Ashtakavarga {
  bhinna: Bhinnashtakavarga[];
  sarva: {
    byRashi: number[];
    byBhava: number[];
    total: number;
  };
  rashiNames: readonly string[];
}

/** Compute BAV + SAV from the seven grahas' rāśis and the lagna rāśi. */
export function ashtakavarga(
  placements: readonly { graha: string; rashi: number }[],
  lagnaRashi: number,
): Ashtakavarga {
  const rashiOf = (c: Contributor): number =>
    c === "Lagna" ? lagnaRashi : placements.find((p) => p.graha === c)!.rashi;
  const toBhava = (byRashi: number[]) =>
    Array.from({ length: 12 }, (_, i) => byRashi[(lagnaRashi + i) % 12]);

  const bhinna = SEVEN_GRAHAS.map((g) => {
    const byRashi = new Array<number>(12).fill(0);
    for (const [contrib, houses] of Object.entries(BAV_TABLE[g]) as [Contributor, number[]][]) {
      const from = rashiOf(contrib);
      for (const h of houses) byRashi[(from + h - 1) % 12] += 1;
    }
    return { graha: g, byRashi, byBhava: toBhava(byRashi), total: byRashi.reduce((a, b) => a + b, 0) };
  });
  const sav = Array.from({ length: 12 }, (_, r) => bhinna.reduce((s, b) => s + b.byRashi[r], 0));
  return {
    bhinna,
    sarva: { byRashi: sav, byBhava: toBhava(sav), total: sav.reduce((a, b) => a + b, 0) },
    rashiNames: RASHI_NAMES,
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Śodhana (reductions) and piṇḍa
// ───────────────────────────────────────────────────────────────────────────
//
// BPHS, Trikoṇa-śodhana and Ekādhipatya-śodhana adhyāyas, in the procedure of
// B. V. Raman, "Ashtakavarga System of Prediction". Applied to each graha's
// Bhinnāṣṭakavarga, in this order:
//
// 1. TRIKOṆA ŚODHANA — within each trine of signs (Meṣa-Siṁha-Dhanu, …): if
//    any of the three has no bindus, nothing changes; otherwise the smallest
//    of the three figures is subtracted from all three.
//
// 2. EKĀDHIPATYA ŚODHANA — for each pair of signs owned by one graha (Karka
//    and Siṁha have single owners and are untouched), on the trikoṇa-reduced
//    figures, "occupied" meaning any of the nine grahas sits in the sign:
//      • either figure is zero, or both signs are occupied → no change;
//      • one occupied, one not: if the unoccupied figure is the larger it is
//        reduced to the occupied figure, otherwise it is removed (set to 0);
//      • both unoccupied: equal figures are both removed; unequal ones are
//        both set to the smaller.
//
// 3. PIṆḌA — rāśi-piṇḍa = Σ reduced bindus × the sign's multiplier (Meṣa 7,
//    Vṛṣabha 10, Mithuna 8, Karka 4, Siṁha 10, Kanyā 5, Tulā 7, Vṛścika 8,
//    Dhanu 9, Makara 5, Kumbha 11, Mīna 12); graha-piṇḍa = Σ over the seven
//    grahas of the reduced bindus in the sign each occupies × its multiplier
//    (Sun 5, Moon 5, Mars 8, Mercury 5, Jupiter 10, Venus 7, Saturn 5);
//    śodhya-piṇḍa = their sum.

export const RASHI_GUNAKARA: readonly number[] = [7, 10, 8, 4, 10, 5, 7, 8, 9, 5, 11, 12];
export const GRAHA_GUNAKARA: Record<SevenGraha, number> = {
  Sun: 5, Moon: 5, Mars: 8, Mercury: 5, Jupiter: 10, Venus: 7, Saturn: 5,
};

/** Trikoṇa śodhana of one 12-sign bindu row. */
export function trikonaShodhana(byRashi: readonly number[]): number[] {
  const out = [...byRashi];
  for (let r = 0; r < 4; r++) {
    const trine = [r, r + 4, r + 8];
    const min = Math.min(...trine.map((i) => out[i]));
    if (min === 0) continue;
    for (const i of trine) out[i] -= min;
  }
  return out;
}

/** The five sign pairs with a common lord. */
const EKADHIPATYA_PAIRS: readonly [number, number][] = [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]];

/** Ekādhipatya śodhana of a trikoṇa-reduced row; `occupied[r]` = a graha sits in sign r. */
export function ekadhipatyaShodhana(reduced: readonly number[], occupied: readonly boolean[]): number[] {
  const out = [...reduced];
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    if (out[a] === 0 || out[b] === 0) continue;
    if (occupied[a] && occupied[b]) continue;
    if (!occupied[a] && !occupied[b]) {
      if (out[a] === out[b]) out[a] = out[b] = 0;
      else out[a] = out[b] = Math.min(out[a], out[b]);
      continue;
    }
    const occ = occupied[a] ? a : b;
    const free = occupied[a] ? b : a;
    out[free] = out[free] > out[occ] ? out[occ] : 0;
  }
  return out;
}

export interface ShodhitaAshtakavarga {
  graha: SevenGraha;
  trikona: number[];
  ekadhipatya: number[];
  rashiPinda: number;
  grahaPinda: number;
  shodhyaPinda: number;
}

/** Both reductions and the piṇḍas for every graha's Bhinnāṣṭakavarga. */
export function ashtakavargaShodhana(
  av: Ashtakavarga,
  placements: readonly { graha: string; rashi: number }[],
): ShodhitaAshtakavarga[] {
  const occupied = Array.from({ length: 12 }, (_, r) => placements.some((p) => p.rashi === r));
  return av.bhinna.map((b) => {
    const trikona = trikonaShodhana(b.byRashi);
    const ekadhipatya = ekadhipatyaShodhana(trikona, occupied);
    const rashiPinda = ekadhipatya.reduce((s, v, r) => s + v * RASHI_GUNAKARA[r], 0);
    const grahaPinda = SEVEN_GRAHAS.reduce(
      (s, g) => s + ekadhipatya[placements.find((p) => p.graha === g)!.rashi] * GRAHA_GUNAKARA[g],
      0,
    );
    return { graha: b.graha, trikona, ekadhipatya, rashiPinda, grahaPinda, shodhyaPinda: rashiPinda + grahaPinda };
  });
}
