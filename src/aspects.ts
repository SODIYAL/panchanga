/**
 * src/aspects.ts — graha dṛṣṭi (planetary aspects) and rāśi dṛṣṭi (sign
 * aspects).
 *
 * GRAHA DṚṢṬI (Bṛhat Parāśara Horā Śāstra, Graha-dṛṣṭi adhyāya): every graha
 * casts a full aspect on the 7th house from itself; Mars additionally on the
 * 4th and 8th, Jupiter on the 5th and 9th, Saturn on the 3rd and 10th. Only
 * these FULL aspects are reported (the partial ¼ / ½ / ¾ aspects BPHS also
 * lists are omitted, as in the common kuṇḍalī presentation). Aspects are
 * counted sign-to-sign (whole-sign), consistent with the engine's bhāvas.
 *
 * Rāhu and Ketu: BPHS gives them no aspects in this chapter, and later
 * authorities disagree (some give them Jupiter's 5th/9th). They are
 * therefore excluded by default; `nodeAspects: "5-7-9"` opts in to the most
 * common later convention.
 *
 * RĀŚI DṚṢṬI (Jaimini Upadeśa Sūtras 1.1.2–4, also BPHS): movable signs
 * aspect the fixed signs except the one adjacent to them; fixed signs aspect
 * the movable signs except the adjacent one; dual signs aspect each other.
 * A graha casts the aspects of the sign it occupies.
 */

import type { Graha } from "./grahas.js";

export interface AspectOptions {
  /** Rāhu/Ketu aspects: none (BPHS default) or the later 5th/7th/9th convention. */
  nodeAspects?: "none" | "5-7-9";
}

/** Houses (counted from the graha, 1 = its own sign) each graha fully aspects. */
export function aspectHouses(g: Graha, opts: AspectOptions = {}): number[] {
  switch (g) {
    case "Mars": return [4, 7, 8];
    case "Jupiter": return [5, 7, 9];
    case "Saturn": return [3, 7, 10];
    case "Rahu":
    case "Ketu":
      return (opts.nodeAspects ?? "none") === "5-7-9" ? [5, 7, 9] : [];
    default: return [7];
  }
}

/** Rāśis (0..11) that a graha in `rashi` fully aspects. */
export function aspectedRashis(g: Graha, rashi: number, opts: AspectOptions = {}): number[] {
  return aspectHouses(g, opts).map((h) => (rashi + h - 1) % 12);
}

/** Does a graha in `fromRashi` aspect `toRashi`? */
export const aspects = (g: Graha, fromRashi: number, toRashi: number, opts: AspectOptions = {}): boolean =>
  aspectedRashis(g, fromRashi, opts).includes(((toRashi % 12) + 12) % 12);

/** 0 movable (cara), 1 fixed (sthira), 2 dual (dvisvabhāva). */
const modality = (r: number): number => r % 3;

/** Rāśis aspected by `rashi` under Jaimini rāśi dṛṣṭi. */
export function rashiDrishti(rashi: number): number[] {
  const m = modality(rashi);
  const out: number[] = [];
  for (let t = 0; t < 12; t++) {
    if (t === rashi) continue;
    const mt = modality(t);
    const adjacent = (t - rashi + 12) % 12 === 1 || (rashi - t + 12) % 12 === 1;
    if (m === 2 && mt === 2) out.push(t);
    else if ((m === 0 && mt === 1) || (m === 1 && mt === 0)) {
      if (!adjacent) out.push(t);
    }
  }
  return out;
}

export interface GrahaAspect {
  graha: Graha;
  /** Houses aspected, counted from the chart's reference (lagna or Moon). */
  houses: number[];
  /** Grahas sitting in an aspected sign. */
  grahas: Graha[];
}

/** Every graha's full aspects in a chart. */
export function grahaAspects(
  placements: readonly { graha: Graha; rashi: number }[],
  referenceRashi: number,
  opts: AspectOptions = {},
): GrahaAspect[] {
  return placements.map((p) => {
    const targets = aspectedRashis(p.graha, p.rashi, opts);
    return {
      graha: p.graha,
      houses: targets.map((r) => ((r - referenceRashi + 12) % 12) + 1),
      grahas: placements.filter((q) => q.graha !== p.graha && targets.includes(q.rashi)).map((q) => q.graha),
    };
  });
}

/** Jaimini sign aspects of every graha in a chart. */
export function grahaRashiAspects(
  placements: readonly { graha: Graha; rashi: number }[],
): { graha: Graha; rashis: number[]; grahas: Graha[] }[] {
  return placements.map((p) => {
    const rs = rashiDrishti(p.rashi);
    return {
      graha: p.graha,
      rashis: rs,
      grahas: placements.filter((q) => q.graha !== p.graha && rs.includes(q.rashi)).map((q) => q.graha),
    };
  });
}
