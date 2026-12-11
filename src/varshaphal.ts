/**
 * src/varshaphal.ts — Varṣaphala (the Tājika annual chart).
 *
 * BASIS — Nīlakaṇṭha, Tājika-Nīlakaṇṭhī (Varṣa-tantra):
 *  • VARṢA-PRAVEŚA — the instant in a given year of life at which the Sun
 *    returns to its exact sidereal longitude at birth. The annual chart is
 *    cast for that instant; it is cast here for the BIRTH place (the
 *    classical default; some cast it for the place of residence).
 *  • MUNTHĀ — starts in the natal lagna and advances one sign for every
 *    completed year: sign = natal lagna + completed years.
 *  • PAÑCĀDHIKĀRĪ (the five office-bearers from whom the year lord is
 *    chosen): the Munthā's lord, the natal lagna's lord, the annual lagna's
 *    lord, the Tri-rāśi-pati of the annual lagna (table below, by day or
 *    night) and the Dina-rātri-pati (lord of the Sun's sign for a day
 *    varṣa-praveśa, of the Moon's sign for a night one).
 *
 * NOT COMPUTED — the choice of the Varṣeśvara (year lord) among the five. It
 * depends on the Pañca-vargīya bala and on Tājika aspects to the annual
 * lagna, neither of which is implemented, so the candidates are listed and
 * none is named.
 *
 * Tri-rāśi-pati by annual lagna (day / night):
 *   Meṣa Sun/Jupiter · Vṛṣabha Venus/Moon · Mithuna Saturn/Mercury ·
 *   Karka Venus/Mars · Siṁha Jupiter/Sun · Kanyā Moon/Venus ·
 *   Tulā Mercury/Saturn · Vṛścika Mars/Venus · Dhanu Saturn/Saturn ·
 *   Makara Mars/Mars · Kumbha Jupiter/Jupiter · Mīna Moon/Moon
 */

import type { GeoLocation } from "./time.js";
import { RASHI_NAMES, grahaLongitude, type Graha } from "./grahas.js";
import { kundali, type Kundali, type KundaliOptions } from "./kundali.js";
import { rashiLord, type SevenGraha } from "./dignities.js";
import { dayContext } from "./daycontext.js";

const SIDEREAL_YEAR_MS = 365.256363 * 86_400_000;
const wrap = (x: number): number => ((x + 540) % 360) - 180;

/** Instant the Sun returns to `natalSunLongitude` after `completedYears` years of life. */
export function varshaPravesha(birth: Date, natalSunLongitude: number, completedYears: number): Date {
  let t = birth.getTime() + completedYears * SIDEREAL_YEAR_MS;
  for (let i = 0; i < 8; i++) {
    const diff = wrap(natalSunLongitude - grahaLongitude(new Date(t), "Sun"));
    t += (diff / 360) * SIDEREAL_YEAR_MS; // the Sun moves 360° per sidereal year
    if (Math.abs(diff) < 1e-7) break;
  }
  return new Date(t);
}

const TRI_RASHI_PATI: readonly [SevenGraha, SevenGraha][] = [
  ["Sun", "Jupiter"], ["Venus", "Moon"], ["Saturn", "Mercury"], ["Venus", "Mars"],
  ["Jupiter", "Sun"], ["Moon", "Venus"], ["Mercury", "Saturn"], ["Mars", "Venus"],
  ["Saturn", "Saturn"], ["Mars", "Mars"], ["Jupiter", "Jupiter"], ["Moon", "Moon"],
];

export interface Varshaphal {
  /** Completed years of life at this varṣa-praveśa (0 = the birth itself). */
  year: number;
  /** The varṣa-praveśa instant (UTC). */
  pravesha: Date;
  /** True when it falls between sunrise and sunset; null at polar latitudes. */
  isDay: boolean | null;
  chart: Kundali;
  muntha: { rashi: number; rashiName: string; lord: SevenGraha; bhavaInVarshaChart: number };
  officeBearers: {
    munthaLord: SevenGraha;
    janmaLagnaLord: SevenGraha;
    varshaLagnaLord: SevenGraha;
    triRashiPati: SevenGraha | null;
    dinaRatriPati: SevenGraha | null;
  };
  note: string;
}

/** The annual chart for the year of life beginning after `completedYears` years. */
export function varshaphal(
  natal: Pick<Kundali, "birth" | "location" | "lagna" | "grahas">,
  completedYears: number,
  opts: KundaliOptions = {},
): Varshaphal {
  const sun = natal.grahas.find((g) => g.graha === "Sun")!;
  const pravesha = varshaPravesha(natal.birth, sun.longitude, completedYears);
  const loc = natal.location as GeoLocation;
  const chart = kundali(pravesha, loc, opts);
  const ctx = dayContext(pravesha, loc);
  const isDay = ctx ? ctx.isDay : null;
  const munthaRashi = (natal.lagna.rashi + completedYears) % 12;
  const rashiOf = (g: Graha) => chart.grahas.find((p) => p.graha === g)!.rashi;
  const officeBearers = {
    munthaLord: rashiLord(munthaRashi),
    janmaLagnaLord: rashiLord(natal.lagna.rashi),
    varshaLagnaLord: rashiLord(chart.lagna.rashi),
    triRashiPati: isDay === null ? null : TRI_RASHI_PATI[chart.lagna.rashi][isDay ? 0 : 1],
    dinaRatriPati: isDay === null ? null : rashiLord(rashiOf(isDay ? "Sun" : "Moon")),
  };
  return {
    year: completedYears,
    pravesha,
    isDay,
    chart,
    muntha: {
      rashi: munthaRashi,
      rashiName: RASHI_NAMES[munthaRashi],
      lord: rashiLord(munthaRashi),
      bhavaInVarshaChart: ((munthaRashi - chart.lagna.rashi + 12) % 12) + 1,
    },
    officeBearers,
    note:
      "annual chart cast for the birth place; the year lord (Varṣeśvara) is not chosen — it needs the Pañca-vargīya bala, " +
      "which is not computed, so the five office-bearers are listed instead",
  };
}
