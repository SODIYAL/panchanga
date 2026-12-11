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
