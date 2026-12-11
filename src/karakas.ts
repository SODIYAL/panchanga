/**
 * src/karakas.ts — Jaimini cara-kārakas (movable significators).
 *
 * SCRIPTURE BASIS — BPHS, Kāraka adhyāya (and Jaimini Upadeśa Sūtras 1.1):
 * the grahas are ranked by degrees travelled within their sign (highest
 * first): Ātmakāraka, Amātyakāraka, Bhrātṛkāraka, Mātṛkāraka, (Pitṛkāraka,)
 * Putrakāraka, Jñātikāraka, Dārakāraka.
 *
 * BPHS states the EIGHT-kāraka scheme, including Rāhu, whose degrees are
 * counted from the END of its sign (30° − degrees, as it moves backward);
 * this is the default. The seven-kāraka scheme (Sun–Saturn, no Pitṛkāraka)
 * also has textual support and is available as `scheme: 7`. Ketu never takes
 * part. Ties (equal degrees to the arc-second) keep navagraha order.
 */

import type { Graha } from "./grahas.js";

export const KARAKA_NAMES_8 = [
  "Atmakaraka", "Amatyakaraka", "Bhratrikaraka", "Matrikaraka",
  "Pitrikaraka", "Putrakaraka", "Gnatikaraka", "Darakaraka",
] as const;
export const KARAKA_NAMES_7 = [
  "Atmakaraka", "Amatyakaraka", "Bhratrikaraka", "Matrikaraka",
  "Putrakaraka", "Gnatikaraka", "Darakaraka",
] as const;

export interface CharaKaraka {
  karaka: string;
  graha: Graha;
  /** Degrees used for the ranking (Rāhu: 30° − degrees in sign). */
  degrees: number;
}

export function charaKarakas(
  placements: readonly { graha: Graha; degreesInRashi: number }[],
  scheme: 7 | 8 = 8,
): CharaKaraka[] {
  const members: Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  if (scheme === 8) members.push("Rahu");
  const ranked = members
    .map((g, i) => {
      const d = placements.find((p) => p.graha === g)!.degreesInRashi;
      return { graha: g, degrees: g === "Rahu" ? 30 - d : d, i };
    })
    .sort((a, b) => b.degrees - a.degrees || a.i - b.i);
  const names = scheme === 8 ? KARAKA_NAMES_8 : KARAKA_NAMES_7;
  return ranked.map((r, k) => ({ karaka: names[k], graha: r.graha, degrees: r.degrees }));
}
