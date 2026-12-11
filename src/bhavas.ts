/**
 * src/bhavas.ts — the bhāva (house) table and bhāva-chalit (Śrīpati) cusps.
 *
 * BHĀVA TABLE — whole-sign from the reference rāśi (the lagna, or the Moon
 * in a time-unknown chart), as everywhere else in the engine: each house's
 * rāśi, its lord, the house the lord occupies, the grahas in it, and the
 * grahas fully aspecting it (src/aspects.ts).
 *
 * BHĀVA-CHALIT (Śrīpati paddhati — Śrīpati, Jyotiṣa-ratna-mālā / Śrīpati-
 * paddhati): the quadrants between the four angles — lagna (ascendant),
 * nadir (IC), descendant and mid-heaven (MC, daśama) — are each trisected;
 * those trisection points are the bhāva MADHYAS (house mid-points, the same
 * points as Porphyry cusps), and each bhāva begins at the SANDHI midway
 * between its madhya and the previous one. A graha's chalit bhāva is the one
 * whose sandhi-to-sandhi span contains it — it can differ from its
 * whole-sign bhāva, which is exactly what the chalit chart is consulted for.
 * Validated against the Swiss Ephemeris `houses_ex` Porphyry ('O') and
 * Śrīpati ('S') systems in test/kundali-analysis.test.ts.
 *
 * MC — the ecliptic point on the upper meridian: λ = atan2(sin RAMC,
 * cos RAMC · cos ε), RAMC = local apparent sidereal time (degrees), ε the
 * true obliquity — then made sidereal with the same true Lahiri ayanāṁśa the
 * lagna uses.
 */

import { MakeTime, SiderealTime, e_tilt } from "astronomy-engine";

import { ayanamsha, normalize360 } from "./ayanamsha.js";
import type { GeoLocation } from "./time.js";
import { RASHI_NAMES, type Graha } from "./grahas.js";
import { rashiLord, type SevenGraha } from "./dignities.js";
import { aspects, type AspectOptions } from "./aspects.js";

const DEG = Math.PI / 180;

/** Sidereal (Lahiri) longitude of the mid-heaven (MC), degrees [0, 360). */
export function siderealMidheaven(date: Date, loc: GeoLocation): number {
  const time = MakeTime(date);
  const ramc = normalize360(SiderealTime(time) * 15 + loc.longitude) * DEG;
  const eps = e_tilt(time).tobl * DEG;
  const tropical = normalize360(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) / DEG);
  return normalize360(tropical - ayanamsha(date, { nutation: true }));
}

export interface ChalitBhava {
  bhava: number;
  /** Bhāva madhya (mid-point) — sidereal longitude. */
  madhya: number;
  /** Sandhi where this bhāva begins — sidereal longitude. */
  start: number;
  rashiName: string;
}

export interface BhavaChalit {
  system: "sripati";
  ascendant: number;
  midheaven: number;
  bhavas: ChalitBhava[];
  /** Each graha's chalit bhāva (by sandhi span). */
  grahas: { graha: Graha; bhava: number }[];
}

const arc = (from: number, to: number): number => normalize360(to - from);

/** Śrīpati bhāva-chalit from the sidereal ascendant & MC. */
export function bhavaChalit(
  ascendant: number,
  midheaven: number,
  placements: readonly { graha: Graha; longitude: number }[],
): BhavaChalit {
  const ic = normalize360(midheaven + 180);
  const desc = normalize360(ascendant + 180);
  // Madhyas 1..12 (Porphyry): each quadrant trisected.
  const quads: [number, number][] = [[ascendant, ic], [ic, desc], [desc, midheaven], [midheaven, ascendant]];
  const madhya: number[] = [];
  for (const [a, b] of quads) {
    const span = arc(a, b);
    for (let k = 0; k < 3; k++) madhya.push(normalize360(a + (span * k) / 3));
  }
  // Sandhi before madhya i = midpoint of madhya i−1 and madhya i.
  const start = madhya.map((m, i) => {
    const prev = madhya[(i + 11) % 12];
    return normalize360(prev + arc(prev, m) / 2);
  });
  const bhavaOf = (lon: number): number => {
    for (let i = 0; i < 12; i++) {
      if (arc(start[i], lon) < arc(start[i], start[(i + 1) % 12])) return i + 1;
    }
    return 12; // unreachable: the spans tile the circle
  };
  return {
    system: "sripati",
    ascendant,
    midheaven,
    bhavas: madhya.map((m, i) => ({
      bhava: i + 1,
      madhya: m,
      start: start[i],
      rashiName: RASHI_NAMES[Math.floor(m / 30) % 12],
    })),
    grahas: placements.map((p) => ({ graha: p.graha, bhava: bhavaOf(p.longitude) })),
  };
}

export interface BhavaRow {
  bhava: number;
  rashi: number;
  rashiName: string;
  lord: SevenGraha;
  /** Whole-sign house the lord occupies. */
  lordInBhava: number;
  occupants: Graha[];
  /** Grahas fully aspecting this house (graha dṛṣṭi). */
  aspectedBy: Graha[];
}

/** The 12-row house table, whole-sign from `referenceRashi`. */
export function bhavaTable(
  placements: readonly { graha: Graha; rashi: number }[],
  referenceRashi: number,
  opts: AspectOptions = {},
): BhavaRow[] {
  const houseOf = (r: number) => ((r - referenceRashi + 12) % 12) + 1;
  return Array.from({ length: 12 }, (_, i) => {
    const rashi = (referenceRashi + i) % 12;
    const lord = rashiLord(rashi);
    const lordP = placements.find((p) => p.graha === lord)!;
    return {
      bhava: i + 1,
      rashi,
      rashiName: RASHI_NAMES[rashi],
      lord,
      lordInBhava: houseOf(lordP.rashi),
      occupants: placements.filter((p) => p.rashi === rashi).map((p) => p.graha),
      aspectedBy: placements.filter((p) => aspects(p.graha, p.rashi, rashi, opts)).map((p) => p.graha),
    };
  });
}
