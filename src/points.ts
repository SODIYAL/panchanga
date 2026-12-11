/**
 * src/points.ts — the sensitive points of a kuṇḍalī that are not grahas:
 * upagrahas, the special lagnas, āruḍha padas and the kārakāṁśa; plus the
 * graha avasthās (states).
 *
 * UPAGRAHAS — BPHS, Graha-guṇa-svarūpa adhyāya.
 *  • The five aprakāśa (non-luminous) points are pure arithmetic on the Sun:
 *    Dhūma = Sun + 133°20′; Vyatīpāta = 360° − Dhūma; Pariveṣa = Vyatīpāta +
 *    180°; Indracāpa = 360° − Pariveṣa; Upaketu = Indracāpa + 16°40′ (which
 *    always lands 30° behind the Sun — asserted in the tests).
 *  • Kāla, Mṛtyu, Ardhaprahara, Yamaghaṇṭaka and Gulika are the lagna rising
 *    at the START of a portion of the day or night: the day (sunrise–sunset)
 *    is cut into eight equal parts ruled in weekday order from the day's
 *    lord (the eighth part is lordless); the night (sunset–sunrise) likewise
 *    from the lord of the FIFTH weekday. Kāla is the Sun's part, Mṛtyu
 *    Mars's, Ardhaprahara Mercury's, Yamaghaṇṭaka Jupiter's, Gulika Saturn's.
 *    (Some software takes the middle or end of the part; BPHS says the
 *    beginning, which is what is computed.)
 *  • Māndi — the lagna rising a fixed number of ghaṭīs after sunrise (by
 *    day: Sunday 26, Monday 22, Tuesday 18, Wednesday 14, Thursday 10,
 *    Friday 6, Saturday 2) or after sunset (by night: 10, 6, 2, 26, 22, 18,
 *    14), the ghaṭīs scaled to a thirtieth of the actual day or night.
 *
 * SPECIAL LAGNAS — BPHS, Viśeṣa-lagna adhyāya. All start from the Sun's
 * longitude AT SUNRISE and advance with the time elapsed since sunrise:
 * Bhāva lagna one sign per 5 ghaṭīs (2 h), Horā lagna one sign per 2½ ghaṭīs
 * (1 h), Ghaṭī lagna one sign per ghaṭī (24 min).
 *
 * ĀRUḌHA PADAS — BPHS, Pada adhyāya: for a bhāva, count from it to the sign
 * its lord occupies, then the same distance again from the lord: that sign
 * is the bhāva's pada. If the pada falls in the bhāva itself, take the 10th
 * from the bhāva; if in the 7th from it, take the 4th. A1 is the Āruḍha
 * lagna (AL); A12 is the Upapada (UL). Single sign lords are used throughout
 * (no co-lordship of the nodes).
 *
 * KĀRAKĀṀŚA — the navāṁśa sign occupied by the Ātmakāraka (Jaimini).
 *
 * AVASTHĀS — BPHS, Avasthā adhyāya:
 *  • Bālādi (by degree): in odd signs 0–6° Bāla, 6–12° Kumāra, 12–18° Yuva,
 *    18–24° Vṛddha, 24–30° Mṛta; reversed in even signs.
 *  • Jāgradādi: Jāgrat in own or exaltation sign; Svapna in a friend's or
 *    neutral's; Suṣupti in an enemy's or in debilitation.
 *  • Dīptādi: Dīpta (exalted), Svastha (own), Mudita (great friend's sign),
 *    Śānta (friend's), Dīna (neutral's), Duḥkhita (enemy's or great
 *    enemy's); and, in addition where they apply, Vikala (with a malefic),
 *    Khala (in a malefic's sign — "khala-gṛhe"), Kopa (combust). The first
 *    six are exclusive; the last three are reported alongside.
 *  The Lajjitādi and Śayanādi schemes are not computed.
 */

import { normalize360 } from "./ayanamsha.js";
import type { GeoLocation } from "./time.js";
import { RASHI_NAMES, grahaLongitude, type Graha } from "./grahas.js";
import { siderealLagna } from "./kundali.js";
import { vargaRashi } from "./vargas.js";
import { rashiLord, isSevenGraha, type Dignity, type SevenGraha } from "./dignities.js";
import { dayContext, type DayContext } from "./daycontext.js";
import { WEEKDAY_LORDS } from "./strength.js";

export interface ChartPoint {
  key: string;
  name: string;
  longitude: number;
  rashi: number;
  rashiName: string;
  degreesInRashi: number;
  /** Whole-sign house from the lagna. */
  bhava: number;
  navamsaName: string;
}

const point = (key: string, name: string, lon: number, lagnaRashi: number): ChartPoint => {
  const longitude = normalize360(lon);
  const rashi = Math.floor(longitude / 30) % 12;
  return {
    key, name, longitude, rashi, rashiName: RASHI_NAMES[rashi], degreesInRashi: longitude % 30,
    bhava: ((rashi - lagnaRashi + 12) % 12) + 1,
    navamsaName: RASHI_NAMES[vargaRashi(longitude, "D9")],
  };
};

// ───────────────────────────────────────────────────────────────────────────
// Upagrahas
// ───────────────────────────────────────────────────────────────────────────

/** The five aprakāśa points from the Sun's sidereal longitude. */
export function aprakashaGrahas(sunLongitude: number): Record<"dhuma" | "vyatipata" | "parivesha" | "indrachapa" | "upaketu", number> {
  const dhuma = normalize360(sunLongitude + 133 + 20 / 60);
  const vyatipata = normalize360(360 - dhuma);
  const parivesha = normalize360(vyatipata + 180);
  const indrachapa = normalize360(360 - parivesha);
  const upaketu = normalize360(indrachapa + 16 + 40 / 60);
  return { dhuma, vyatipata, parivesha, indrachapa, upaketu };
}

const MANDI_GHATIS_DAY = [26, 22, 18, 14, 10, 6, 2];
const MANDI_GHATIS_NIGHT = [10, 6, 2, 26, 22, 18, 14];

/** Instant at which the kāla-velā portion ruled by `lord` begins. */
export function kalavelaStart(ctx: DayContext, lord: SevenGraha): Date {
  const from = ctx.isDay ? ctx.sunrise.getTime() : ctx.sunset.getTime();
  const to = ctx.isDay ? ctx.sunset.getTime() : ctx.nextSunrise.getTime();
  const firstLord = ctx.isDay ? ctx.weekday : (ctx.weekday + 4) % 7;
  const part = (WEEKDAY_LORDS.indexOf(lord) - firstLord + 7) % 7; // 0..6 (the 8th is lordless)
  return new Date(from + ((to - from) * part) / 8);
}

/** Instant of Māndi for the day/night the context describes. */
export function mandiInstant(ctx: DayContext): Date {
  const from = ctx.isDay ? ctx.sunrise.getTime() : ctx.sunset.getTime();
  const to = ctx.isDay ? ctx.sunset.getTime() : ctx.nextSunrise.getTime();
  const ghatis = (ctx.isDay ? MANDI_GHATIS_DAY : MANDI_GHATIS_NIGHT)[ctx.weekday];
  return new Date(from + ((to - from) * ghatis) / 30);
}

/** All upagrahas of a birth. Null where the Sun does not rise/set. */
export function upagrahas(birth: Date, loc: GeoLocation, sunLongitude: number, lagnaRashi: number): ChartPoint[] | null {
  const ctx = dayContext(birth, loc);
  if (!ctx) return null;
  const ap = aprakashaGrahas(sunLongitude);
  const rising = (lord: SevenGraha) => siderealLagna(kalavelaStart(ctx, lord), loc);
  return [
    point("dhuma", "Dhuma", ap.dhuma, lagnaRashi),
    point("vyatipata", "Vyatipata", ap.vyatipata, lagnaRashi),
    point("parivesha", "Parivesha", ap.parivesha, lagnaRashi),
    point("indrachapa", "Indrachapa", ap.indrachapa, lagnaRashi),
    point("upaketu", "Upaketu", ap.upaketu, lagnaRashi),
    point("kala", "Kala", rising("Sun"), lagnaRashi),
    point("mrityu", "Mrityu", rising("Mars"), lagnaRashi),
    point("ardhaprahara", "Ardhaprahara", rising("Mercury"), lagnaRashi),
    point("yamaghantaka", "Yamaghantaka", rising("Jupiter"), lagnaRashi),
    point("gulika", "Gulika", rising("Saturn"), lagnaRashi),
    point("mandi", "Mandi", siderealLagna(mandiInstant(ctx), loc), lagnaRashi),
  ];
}

// ───────────────────────────────────────────────────────────────────────────
// Special lagnas
// ───────────────────────────────────────────────────────────────────────────

/** Bhāva, Horā and Ghaṭī lagna. Null where the Sun does not rise/set. */
export function specialLagnas(birth: Date, loc: GeoLocation, lagnaRashi: number): ChartPoint[] | null {
  const ctx = dayContext(birth, loc);
  if (!ctx) return null;
  const sunAtRise = grahaLongitude(ctx.sunrise, "Sun");
  const hours = (birth.getTime() - ctx.sunrise.getTime()) / 3_600_000;
  return [
    point("bhava-lagna", "Bhava Lagna", sunAtRise + hours * 15, lagnaRashi),
    point("hora-lagna", "Hora Lagna", sunAtRise + hours * 30, lagnaRashi),
    point("ghati-lagna", "Ghati Lagna", sunAtRise + hours * 75, lagnaRashi),
  ];
}

// ───────────────────────────────────────────────────────────────────────────
// Āruḍha padas & kārakāṁśa
// ───────────────────────────────────────────────────────────────────────────

/** Pada (āruḍha) sign of the bhāva whose sign is `bhavaRashi`. */
export function arudhaOf(bhavaRashi: number, placements: readonly { graha: Graha; rashi: number }[]): number {
  const lordRashi = placements.find((p) => p.graha === rashiLord(bhavaRashi))!.rashi;
  const dist = (lordRashi - bhavaRashi + 12) % 12;
  const pada = (lordRashi + dist) % 12;
  const fromBhava = (pada - bhavaRashi + 12) % 12;
  if (fromBhava === 0) return (bhavaRashi + 9) % 12; // falls in the bhāva → the 10th from it
  if (fromBhava === 6) return (bhavaRashi + 3) % 12; // falls in the 7th → the 4th from it
  return pada;
}

export interface ArudhaPada {
  /** "A1" … "A12"; A1 is also the Āruḍha lagna, A12 the Upapada. */
  key: string;
  name: string;
  bhava: number;
  rashi: number;
  rashiName: string;
  /** House of the pada counted from the lagna. */
  fromLagna: number;
}

const ARUDHA_NAMES = [
  "Arudha Lagna (AL)", "Dhana Pada", "Vikrama Pada", "Matri Pada", "Mantra Pada", "Roga Pada",
  "Dara Pada", "Mrityu Pada", "Pitri Pada", "Karma Pada", "Labha Pada", "Upapada (UL)",
];

/** The twelve āruḍha padas from the lagna. */
export function arudhaPadas(lagnaRashi: number, placements: readonly { graha: Graha; rashi: number }[]): ArudhaPada[] {
  return Array.from({ length: 12 }, (_, i) => {
    const rashi = arudhaOf((lagnaRashi + i) % 12, placements);
    return {
      key: `A${i + 1}`, name: ARUDHA_NAMES[i], bhava: i + 1, rashi, rashiName: RASHI_NAMES[rashi],
      fromLagna: ((rashi - lagnaRashi + 12) % 12) + 1,
    };
  });
}

/** Kārakāṁśa: the navāṁśa sign of the Ātmakāraka. */
export function karakamsha(atmakaraka: Graha, placements: readonly { graha: Graha; longitude: number }[]): { graha: Graha; rashi: number; rashiName: string } {
  const rashi = vargaRashi(placements.find((p) => p.graha === atmakaraka)!.longitude, "D9");
  return { graha: atmakaraka, rashi, rashiName: RASHI_NAMES[rashi] };
}

// ───────────────────────────────────────────────────────────────────────────
// Avasthās
// ───────────────────────────────────────────────────────────────────────────

const BALADI = ["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"] as const;
const MALEFICS = new Set<Graha>(["Sun", "Mars", "Saturn", "Rahu", "Ketu"]);
const MALEFIC_LORDS = new Set<SevenGraha>(["Sun", "Mars", "Saturn"]);

export interface Avastha {
  graha: SevenGraha;
  baladi: (typeof BALADI)[number];
  jagradadi: "Jagrat" | "Svapna" | "Sushupti";
  /** Dīptādi states: the dignity state first, then Vikala / Khala / Kopa where they apply. */
  deeptadi: string[];
}

/** Avasthās of the seven grahas, from their dignity and combustion. */
export function avasthas(
  placements: readonly { graha: Graha; rashi: number; degreesInRashi: number }[],
  dignity: (g: SevenGraha) => Dignity | null,
  combust: (g: SevenGraha) => boolean,
): Avastha[] {
  return placements.filter((p) => isSevenGraha(p.graha)).map((p) => {
    const g = p.graha as SevenGraha;
    const slot = Math.min(4, Math.floor(p.degreesInRashi / 6));
    const oddSign = p.rashi % 2 === 0; // index 0 = Meṣa, the 1st sign
    const d = dignity(g);
    const strong = d === "exalted" || d === "moolatrikona" || d === "own";
    const weak = d === "debilitated" || d === "enemy" || d === "great-enemy";
    const base =
      d === "exalted" ? "Dipta"
      : d === "moolatrikona" || d === "own" ? "Svastha"
      : d === "great-friend" ? "Mudita"
      : d === "friend" ? "Shanta"
      : d === "neutral" ? "Dina"
      : "Duhkhita";
    const deeptadi = [base];
    if (placements.some((o) => o.graha !== g && o.rashi === p.rashi && MALEFICS.has(o.graha))) deeptadi.push("Vikala");
    const lord = rashiLord(p.rashi);
    if (lord !== g && MALEFIC_LORDS.has(lord)) deeptadi.push("Khala");
    if (combust(g)) deeptadi.push("Kopa");
    return {
      graha: g,
      baladi: BALADI[oddSign ? slot : 4 - slot],
      jagradadi: strong ? "Jagrat" : weak ? "Sushupti" : "Svapna",
      deeptadi,
    };
  });
}
