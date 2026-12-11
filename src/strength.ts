/**
 * src/strength.ts — Ṣaḍbala (six-fold graha strength), Iṣṭa/Kaṣṭa phala,
 * Bhāva bala (house strength) and Viṁśopaka bala (divisional strength).
 *
 * SCRIPTURE BASIS — Bṛhat Parāśara Horā Śāstra, Ṣaḍbala adhyāya (Sthāna,
 * Dig, Kāla, Ceṣṭā, Naisargika, Dṛk), worked in the procedure of B. V. Raman,
 * "Graha and Bhava Balas". All values are in VIRŪPAS (ṣaṣṭiāṁśas; 60 = 1
 * rūpa). Only the seven grahas take part; Rāhu/Ketu have no Ṣaḍbala.
 *
 * 1. STHĀNA BALA
 *    • Ucca — one third of the arc from the debilitation point (max 60).
 *    • Saptavargaja — in D1, D2, D3, D7, D9, D12, D30: mūlatrikoṇa 45 (D1
 *      only), own sign 30, great friend 22.5, friend 15, neutral 7.5, enemy
 *      3.75, great enemy 1.875 — by the pañcadhā relationship with the
 *      varga-sign's lord (temporal part taken from the rāśi chart).
 *    • Ojayugma — Moon and Venus gain 15 in an even rāśi and 15 in an even
 *      navāṁśa; the other five in odd ones.
 *    • Kendrādi — kendra 60, paṇaphara 30, āpoklima 15 (whole-sign houses).
 *    • Drekkāṇa — male grahas (Sun, Mars, Jupiter) 15 in the first decanate,
 *      neuter (Mercury, Saturn) in the second, female (Moon, Venus) in the
 *      third.
 * 2. DIG BALA — one third of the arc from the point of no strength: the IC
 *    for Sun/Mars (strong at the MC), the descendant for Jupiter/Mercury
 *    (lagna), the MC for Moon/Venus (IC), the lagna for Saturn (descendant).
 * 3. KĀLA BALA
 *    • Natonnata — Moon, Mars, Saturn are full at midnight; Sun, Jupiter,
 *      Venus at noon (linear in the Sun's hour angle); Mercury always 60.
 *    • Pakṣa — benefics (Moon, Mercury, Jupiter, Venus) take the Moon–Sun
 *      elongation ÷ 3, malefics (Sun, Mars, Saturn) 60 minus that; the Moon's
 *      share is doubled.
 *    • Tribhāga — day thirds belong to Mercury, Sun, Saturn; night thirds to
 *      Moon, Venus, Mars: the ruler gets 60. Jupiter always 60.
 *    • Varṣa 15, Māsa 30, Vāra 45, Horā 60 to the lords of the year, month,
 *      weekday and planetary hour. Year and month are the Sūrya Siddhānta
 *      360-day year and 30-day month counted in the ahargaṇa (civil days from
 *      the epoch of creation, which began on a Sunday; Kali-yuga began on day
 *      714 402 296 627, a Friday): the lord is the weekday lord of the first
 *      day of the running year / month. The horā runs from sunrise in 24ths of
 *      the sunrise-to-sunrise day.
 *    • Ayana — (ε ± δ)/2ε × 60 from the declination δ of the graha's tropical
 *      longitude: north favours Sun, Mars, Jupiter, Venus; south favours Moon
 *      and Saturn; Mercury gains either way. The Sun's share is doubled.
 *    • Yuddha bala is NOT applied: the texts disagree on the winner of a
 *      planetary war (see src/dignities.ts), so no strength is transferred.
 * 4. CEṢṬĀ BALA — Sun: its (undoubled) ayana bala; Moon: its (undoubled)
 *    pakṣa bala. The five tārā-grahas: ceṣṭā-kendra = śīghrocca − ½(mean +
 *    true longitude), folded to 0..180, ÷ 3. The śīghrocca is the mean Sun
 *    for Mars/Jupiter/Saturn; for Mercury/Venus it is the planet's own
 *    heliocentric mean longitude and their "mean longitude" is the mean Sun.
 *    Mean longitudes: Meeus, Astronomical Algorithms, table 31.A.
 * 5. NAISARGIKA BALA — Sun 60, Moon 51.43, Venus 42.86, Jupiter 34.29,
 *    Mercury 25.71, Mars 17.14, Saturn 8.57.
 * 6. DṚK BALA — (benefic aspect strength − malefic aspect strength) ÷ 4,
 *    using the graded dṛṣṭi values by arc (full at the 7th, ¾ at the 4th/8th,
 *    ½ at the 5th/9th, ¼ at the 3rd/10th, interpolated) plus the special
 *    aspects: Mars +15 at the 4th/8th, Jupiter +30 at the 5th/9th, Saturn +45
 *    at the 3rd/10th.
 *
 * Required minimum (BPHS), in rūpas: Sun 6.5, Moon 6, Mars 5, Mercury 7,
 * Jupiter 6.5, Venus 5.5, Saturn 5. `ratio` = total ÷ required.
 *
 * IṢṬA / KAṢṬA PHALA — √(ucca × ceṣṭā) and √((60−ucca) × (60−ceṣṭā)).
 *
 * BHĀVA BALA (Raman's procedure): the Ṣaḍbala of the bhāva's lord + the
 * bhāva dig bala (by the nature of the sign on the bhāva madhya: human signs
 * are strong in the 1st, watery in the 4th, quadruped in the 10th, Vṛścika
 * in the 7th) + the aspect strength received by the bhāva madhya (benefic
 * minus malefic; Mercury's and Jupiter's taken in full, the rest quartered).
 * Bhāva madhyas are the Śrīpati ones (src/bhavas.ts).
 *
 * VIṀŚOPAKA BALA — BPHS, Ṣoḍaśavarga-viveka adhyāya: in each varga of a
 * scheme the graha scores 20 in its own sign, 18 in a great friend's, 15 in
 * a friend's, 10 in a neutral's, 7 in an enemy's, 5 in a great enemy's; the
 * scores are weighted so each scheme totals 20 (ṣaḍ-, sapta-, daśa- and
 * ṣoḍaśa-varga weights below, verbatim).
 */

import { MakeTime, SiderealTime, e_tilt } from "astronomy-engine";

import { ayanamsha, normalize360 } from "./ayanamsha.js";
import type { GeoLocation } from "./time.js";
import type { Graha } from "./grahas.js";
import { vargaRashi, type Varga } from "./vargas.js";
import {
  EXALTATION,
  MOOLATRIKONA,
  NATURAL_RELATIONSHIP,
  SEVEN_GRAHAS,
  compoundRelationship,
  rashiLord,
  temporalRelationship,
  type CompoundRelationship,
  type SevenGraha,
} from "./dignities.js";
import { dayContext } from "./daycontext.js";

const DEG = Math.PI / 180;
const fold180 = (x: number): number => {
  const n = normalize360(x);
  return n > 180 ? 360 - n : n;
};

export interface StrengthPlacement {
  graha: Graha;
  longitude: number;
  rashi: number;
  degreesInRashi: number;
}

/** Benefic / malefic classes used throughout Ṣaḍbala (fixed natural classes). */
const BENEFICS = new Set<SevenGraha>(["Moon", "Mercury", "Jupiter", "Venus"]);

/** Weekday lords, index 0 = Sunday. */
export const WEEKDAY_LORDS: readonly SevenGraha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
/** Planetary-hour order (descending period): each horā passes to the next. */
export const HORA_ORDER: readonly SevenGraha[] = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];

/** Julian Day Number of the Kali-yuga epoch day (Friday 18 Feb 3102 BCE, Julian). */
const KALI_EPOCH_JDN = 588_466;
/** (ahargaṇa from creation at the Kali epoch) mod 360 — see the header. */
const KALI_AHARGANA_MOD_360 = 347;

/** JDN of a civil date "YYYY-MM-DD". */
const jdnOf = (dayString: string): number => Math.round(Date.parse(`${dayString}T00:00:00Z`) / 86_400_000) + 2_440_588;

export interface KalaLords {
  year: SevenGraha;
  month: SevenGraha;
  weekday: SevenGraha;
  hora: SevenGraha;
}

/**
 * Lords of the Sūrya-Siddhānta year and month, the weekday and the horā for
 * an instant inside the sāvana day opening at `sunrise` (civil date
 * `dayString`).
 */
export function kalaLords(at: Date, sunrise: Date, nextSunrise: Date, dayString: string): KalaLords {
  const k = jdnOf(dayString) - KALI_EPOCH_JDN; // civil days since the Kali epoch
  const a = KALI_AHARGANA_MOD_360 + k;
  const weekday = (((5 + k) % 7) + 7) % 7; // the Kali epoch day was a Friday
  const yearIdx = (((1 + 3 * Math.floor(a / 360)) % 7) + 7) % 7;
  const monthIdx = (((1 + 2 * Math.floor(a / 30)) % 7) + 7) % 7;
  const horaNo = Math.min(23, Math.max(0, Math.floor((24 * (at.getTime() - sunrise.getTime())) / (nextSunrise.getTime() - sunrise.getTime()))));
  const dayLord = WEEKDAY_LORDS[weekday];
  return {
    year: WEEKDAY_LORDS[yearIdx],
    month: WEEKDAY_LORDS[monthIdx],
    weekday: dayLord,
    hora: HORA_ORDER[(HORA_ORDER.indexOf(dayLord) + horaNo) % 7],
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Graded aspect strength (dṛṣṭi), virūpas 0..60
// ───────────────────────────────────────────────────────────────────────────

/**
 * Aspect strength cast by `aspecting` on a point `arc` degrees ahead of it
 * (arc = aspected longitude − aspecting longitude).
 */
export function drishtiValue(aspecting: SevenGraha, arc: number): number {
  const a = normalize360(arc);
  let v: number;
  if (a < 30) v = 0;
  else if (a < 60) v = (a - 30) / 2;
  else if (a < 90) v = a - 60 + 15;
  else if (a < 120) v = (120 - a) / 2 + 30;
  else if (a < 150) v = 150 - a;
  else if (a < 180) v = (a - 150) * 2;
  else if (a < 300) v = (300 - a) / 2;
  else v = 0;
  const within = (lo: number, hi: number) => a >= lo && a < hi;
  if (aspecting === "Mars" && (within(90, 120) || within(210, 240))) v += 15;
  if (aspecting === "Jupiter" && (within(120, 150) || within(240, 270))) v += 30;
  if (aspecting === "Saturn" && (within(60, 90) || within(270, 300))) v += 45;
  return Math.min(60, v);
}

// ───────────────────────────────────────────────────────────────────────────
// Mean longitudes (Meeus table 31.A, mean equinox of date), degrees
// ───────────────────────────────────────────────────────────────────────────

const MEAN_L: Record<"Sun" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn", [number, number]> = {
  Sun: [280.466457, 36000.7698278], // Earth's mean longitude + 180°
  Mercury: [252.250906, 149474.0722491],
  Venus: [181.979801, 58519.2130302],
  Mars: [355.433, 19141.6964471],
  Jupiter: [34.351519, 3036.3027748],
  Saturn: [50.077444, 1223.5110686],
};
const meanTropical = (body: keyof typeof MEAN_L, T: number): number =>
  normalize360(MEAN_L[body][0] + MEAN_L[body][1] * T);

// ───────────────────────────────────────────────────────────────────────────
// Ṣaḍbala
// ───────────────────────────────────────────────────────────────────────────

const SAPTAVARGA: readonly Varga[] = ["D1", "D2", "D3", "D7", "D9", "D12", "D30"];
const SAPTAVARGAJA_POINTS: Record<CompoundRelationship, number> = {
  "great-friend": 22.5, friend: 15, neutral: 7.5, enemy: 3.75, "great-enemy": 1.875,
};
const NAISARGIKA_RANK: Record<SevenGraha, number> = {
  Sun: 7, Moon: 6, Venus: 5, Jupiter: 4, Mercury: 3, Mars: 2, Saturn: 1,
};
/** Required Ṣaḍbala in rūpas (BPHS). */
export const SHADBALA_REQUIRED: Record<SevenGraha, number> = {
  Sun: 6.5, Moon: 6, Mars: 5, Mercury: 7, Jupiter: 6.5, Venus: 5.5, Saturn: 5,
};

export interface Shadbala {
  graha: SevenGraha;
  sthana: {
    uccha: number; saptavargaja: number; ojayugma: number; kendradi: number; drekkana: number; total: number;
  };
  dig: number;
  kala: {
    natonnata: number; paksha: number; tribhaga: number;
    varsha: number; masa: number; vara: number; hora: number; ayana: number; total: number;
  };
  cheshta: number;
  naisargika: number;
  drik: number;
  /** Total in virūpas and in rūpas (÷ 60). */
  total: number;
  rupas: number;
  required: number;
  /** total ÷ required; ≥ 1 meets the BPHS minimum. */
  ratio: number;
  /** Rank by rūpas among the seven, 1 = strongest. */
  rank: number;
  ishtaPhala: number;
  kashtaPhala: number;
}

export interface ShadbalaResult {
  grahas: Shadbala[];
  lords: KalaLords;
  /** Conventions a consumer should state alongside the table. */
  notes: string[];
}

const r2 = (x: number): number => Math.round(x * 100) / 100;

/**
 * Ṣaḍbala of the seven grahas. Needs a known birth time (lagna and MC).
 * Returns null where the Sun does not rise/set (no sāvana day to count in).
 */
export function shadbala(
  placements: readonly StrengthPlacement[],
  lagnaLongitude: number,
  midheaven: number,
  birth: Date,
  loc: GeoLocation,
): ShadbalaResult | null {
  const ctx = dayContext(birth, loc);
  if (!ctx) return null;
  const P = (g: Graha) => placements.find((p) => p.graha === g)!;
  const lagnaRashi = Math.floor(normalize360(lagnaLongitude) / 30);
  const time = MakeTime(birth);
  const T = time.tt / 36525;
  const ayanTrue = ayanamsha(birth, { nutation: true });
  const eps = e_tilt(time).tobl;
  const sun = P("Sun");
  const moon = P("Moon");
  const lords = kalaLords(birth, ctx.sunrise, ctx.nextSunrise, ctx.dayString);

  // Fraction of "noon-ness": 1 at local apparent noon, 0 at midnight.
  const sunTrop = (sun.longitude + ayanTrue) * DEG;
  const raSun = normalize360(Math.atan2(Math.sin(sunTrop) * Math.cos(eps * DEG), Math.cos(sunTrop)) / DEG);
  const hourAngle = fold180(SiderealTime(time) * 15 + loc.longitude - raSun);
  const noonness = 1 - hourAngle / 180;

  const elong = fold180(moon.longitude - sun.longitude);
  const dayPart = ctx.isDay
    ? Math.min(2, Math.floor((3 * (birth.getTime() - ctx.sunrise.getTime())) / (ctx.sunset.getTime() - ctx.sunrise.getTime())))
    : Math.min(2, Math.floor((3 * (birth.getTime() - ctx.sunset.getTime())) / (ctx.nextSunrise.getTime() - ctx.sunset.getTime())));
  const tribhagaLord: SevenGraha = ctx.isDay
    ? (["Mercury", "Sun", "Saturn"] as const)[dayPart]
    : (["Moon", "Venus", "Mars"] as const)[dayPart];

  const ayanaOf = (g: SevenGraha): number => {
    const lam = (P(g).longitude + ayanTrue) * DEG;
    const decl = Math.asin(Math.sin(eps * DEG) * Math.sin(lam)) / DEG;
    const signed = g === "Moon" || g === "Saturn" ? -decl : g === "Mercury" ? Math.abs(decl) : decl;
    return ((eps + signed) / (2 * eps)) * 60;
  };
  const pakshaOf = (g: SevenGraha): number => (BENEFICS.has(g) ? elong / 3 : 60 - elong / 3);

  const rows = SEVEN_GRAHAS.map((g) => {
    const p = P(g);
    // ── Sthāna ──
    const ex = EXALTATION[g];
    const uccha = (180 - fold180(p.longitude - (ex.rashi * 30 + ex.degree))) / 3;
    let saptavargaja = 0;
    for (const v of SAPTAVARGA) {
      const vr = vargaRashi(p.longitude, v);
      const lord = rashiLord(vr);
      const mt = MOOLATRIKONA[g];
      if (v === "D1" && vr === mt.rashi && p.degreesInRashi >= mt.from && p.degreesInRashi < mt.to) saptavargaja += 45;
      else if (lord === g) saptavargaja += 30;
      else {
        const natural = NATURAL_RELATIONSHIP[g][lord] as "friend" | "neutral" | "enemy";
        saptavargaja += SAPTAVARGAJA_POINTS[compoundRelationship(natural, temporalRelationship(p.rashi, P(lord).rashi))];
      }
    }
    const wantsEven = g === "Moon" || g === "Venus";
    const isEven = (r: number) => r % 2 === 1; // index 1 = Vṛṣabha, the 2nd sign
    const ojayugma =
      (isEven(p.rashi) === wantsEven ? 15 : 0) + (isEven(vargaRashi(p.longitude, "D9")) === wantsEven ? 15 : 0);
    const house = ((p.rashi - lagnaRashi + 12) % 12) + 1;
    const kendradi = [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;
    const decan = Math.min(2, Math.floor(p.degreesInRashi / 10));
    const drekkanaClass = g === "Sun" || g === "Mars" || g === "Jupiter" ? 0 : g === "Mercury" || g === "Saturn" ? 1 : 2;
    const drekkana = decan === drekkanaClass ? 15 : 0;
    const sthanaTotal = uccha + saptavargaja + ojayugma + kendradi + drekkana;

    // ── Dig ──
    const powerless =
      g === "Sun" || g === "Mars" ? midheaven + 180
      : g === "Jupiter" || g === "Mercury" ? lagnaLongitude + 180
      : g === "Saturn" ? lagnaLongitude
      : midheaven;
    const dig = fold180(p.longitude - powerless) / 3;

    // ── Kāla ──
    const natonnata = g === "Mercury" ? 60 : g === "Sun" || g === "Jupiter" || g === "Venus" ? 60 * noonness : 60 * (1 - noonness);
    const paksha = pakshaOf(g) * (g === "Moon" ? 2 : 1);
    const tribhaga = g === "Jupiter" || g === tribhagaLord ? 60 : 0;
    const varsha = lords.year === g ? 15 : 0;
    const masa = lords.month === g ? 30 : 0;
    const vara = lords.weekday === g ? 45 : 0;
    const hora = lords.hora === g ? 60 : 0;
    const ayana = ayanaOf(g) * (g === "Sun" ? 2 : 1);
    const kalaTotal = natonnata + paksha + tribhaga + varsha + masa + vara + hora + ayana;

    // ── Ceṣṭā ──
    let cheshta: number;
    if (g === "Sun") cheshta = ayanaOf(g);
    else if (g === "Moon") cheshta = pakshaOf(g);
    else {
      const trueTrop = normalize360(p.longitude + ayanTrue);
      const inner = g === "Mercury" || g === "Venus";
      const mean = inner ? meanTropical("Sun", T) : meanTropical(g, T);
      const sighra = inner ? meanTropical(g, T) : meanTropical("Sun", T);
      const avg = mean + (((trueTrop - mean + 540) % 360) - 180) / 2;
      cheshta = fold180(sighra - avg) / 3;
    }

    // ── Naisargika, Dṛk ──
    const naisargika = (NAISARGIKA_RANK[g] * 60) / 7;
    let drik = 0;
    for (const o of SEVEN_GRAHAS) {
      if (o === g) continue;
      const v = drishtiValue(o, p.longitude - P(o).longitude);
      drik += BENEFICS.has(o) ? v : -v;
    }
    drik /= 4;

    const total = sthanaTotal + dig + kalaTotal + cheshta + naisargika + drik;
    return {
      graha: g,
      sthana: {
        uccha: r2(uccha), saptavargaja: r2(saptavargaja), ojayugma, kendradi, drekkana, total: r2(sthanaTotal),
      },
      dig: r2(dig),
      kala: {
        natonnata: r2(natonnata), paksha: r2(paksha), tribhaga, varsha, masa, vara, hora, ayana: r2(ayana),
        total: r2(kalaTotal),
      },
      cheshta: r2(cheshta),
      naisargika: r2(naisargika),
      drik: r2(drik),
      total: r2(total),
      rupas: r2(total / 60),
      required: SHADBALA_REQUIRED[g],
      ratio: r2(total / 60 / SHADBALA_REQUIRED[g]),
      rank: 0,
      ishtaPhala: r2(Math.sqrt(uccha * cheshta)),
      kashtaPhala: r2(Math.sqrt((60 - uccha) * (60 - cheshta))),
    };
  });
  [...rows].sort((a, b) => b.total - a.total).forEach((r, i) => { r.rank = i + 1; });

  return {
    grahas: rows,
    lords,
    notes: [
      "virūpas (60 = 1 rūpa); BPHS Ṣaḍbala in B. V. Raman's procedure",
      "benefics: Moon, Mercury, Jupiter, Venus; malefics: Sun, Mars, Saturn (fixed natural classes)",
      "year/month lords: Sūrya Siddhānta 360-day year and 30-day month (ahargaṇa)",
      "yuddha bala not applied (the texts differ on the winner of a planetary war)",
      "houses whole-sign from the lagna; dig bala from the true ascendant and mid-heaven",
    ],
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Bhāva bala
// ───────────────────────────────────────────────────────────────────────────

type SignNature = "nara" | "jalachara" | "chatushpada" | "kita";

/** Nature of the sign at a longitude (Dhanu and Makara split at 15°). */
export function signNature(longitude: number): SignNature {
  const lon = normalize360(longitude);
  const r = Math.floor(lon / 30);
  const firstHalf = lon % 30 < 15;
  switch (r) {
    case 0: case 1: case 4: return "chatushpada";
    case 2: case 5: case 6: case 10: return "nara";
    case 3: case 11: return "jalachara";
    case 7: return "kita";
    case 8: return firstHalf ? "nara" : "chatushpada";
    default: return firstHalf ? "chatushpada" : "jalachara"; // Makara
  }
}

/** House (1..12) where each sign-nature has full dig bala. */
const BHAVA_DIG_PEAK: Record<SignNature, number> = { nara: 1, jalachara: 4, kita: 7, chatushpada: 10 };

export interface BhavaBala {
  bhava: number;
  lord: SevenGraha;
  adhipati: number;
  dig: number;
  drishti: number;
  total: number;
  rupas: number;
  rank: number;
}

/** Bhāva bala for the twelve houses, from the Śrīpati madhyas and a Ṣaḍbala table. */
export function bhavaBala(
  madhyas: readonly number[],
  placements: readonly StrengthPlacement[],
  sb: ShadbalaResult,
): BhavaBala[] {
  const rows = madhyas.map((m, i) => {
    const bhava = i + 1;
    const lord = rashiLord(Math.floor(normalize360(m) / 30));
    const adhipati = sb.grahas.find((g) => g.graha === lord)!.total;
    const peak = BHAVA_DIG_PEAK[signNature(m)];
    const away = Math.min((bhava - peak + 12) % 12, (peak - bhava + 12) % 12); // 0..6 houses
    const dig = 60 - away * 10;
    let drishti = 0;
    for (const g of SEVEN_GRAHAS) {
      const v = drishtiValue(g, m - placements.find((p) => p.graha === g)!.longitude);
      const weighted = g === "Mercury" || g === "Jupiter" ? v : v / 4;
      drishti += BENEFICS.has(g) ? weighted : -weighted;
    }
    const total = adhipati + dig + drishti;
    return { bhava, lord, adhipati: r2(adhipati), dig, drishti: r2(drishti), total: r2(total), rupas: r2(total / 60), rank: 0 };
  });
  [...rows].sort((a, b) => b.total - a.total).forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// ───────────────────────────────────────────────────────────────────────────
// Viṁśopaka bala
// ───────────────────────────────────────────────────────────────────────────

export const VIMSHOPAKA_WEIGHTS: Record<"shadvarga" | "saptavarga" | "dashavarga" | "shodashavarga", Partial<Record<Varga, number>>> = {
  shadvarga: { D1: 6, D2: 2, D3: 4, D9: 5, D12: 2, D30: 1 },
  saptavarga: { D1: 5, D2: 2, D3: 3, D7: 2.5, D9: 4.5, D12: 2, D30: 1 },
  dashavarga: { D1: 3, D2: 1.5, D3: 1.5, D7: 1.5, D9: 1.5, D10: 1.5, D12: 1.5, D16: 1.5, D30: 1.5, D60: 5 },
  shodashavarga: {
    D1: 3.5, D2: 1, D3: 1, D4: 0.5, D7: 0.5, D9: 3, D10: 0.5, D12: 0.5,
    D16: 2, D20: 0.5, D24: 0.5, D27: 0.5, D30: 1, D40: 0.5, D45: 0.5, D60: 4,
  },
};
const VIMSHOPAKA_POINTS: Record<CompoundRelationship, number> = {
  "great-friend": 18, friend: 15, neutral: 10, enemy: 7, "great-enemy": 5,
};

export interface Vimshopaka {
  graha: SevenGraha;
  /** Score out of 20 in each scheme. */
  shadvarga: number;
  saptavarga: number;
  dashavarga: number;
  shodashavarga: number;
}

/** Viṁśopaka bala of the seven grahas in the four BPHS varga schemes. */
export function vimshopakaBala(placements: readonly StrengthPlacement[]): Vimshopaka[] {
  const P = (g: Graha) => placements.find((p) => p.graha === g)!;
  return SEVEN_GRAHAS.map((g) => {
    const p = P(g);
    const points = (v: Varga): number => {
      const lord = rashiLord(vargaRashi(p.longitude, v));
      if (lord === g) return 20;
      const natural = NATURAL_RELATIONSHIP[g][lord] as "friend" | "neutral" | "enemy";
      return VIMSHOPAKA_POINTS[compoundRelationship(natural, temporalRelationship(p.rashi, P(lord).rashi))];
    };
    const score = (scheme: keyof typeof VIMSHOPAKA_WEIGHTS): number => {
      let s = 0;
      for (const [v, w] of Object.entries(VIMSHOPAKA_WEIGHTS[scheme]) as [Varga, number][]) s += (w * points(v)) / 20;
      return r2(s);
    };
    return {
      graha: g,
      shadvarga: score("shadvarga"),
      saptavarga: score("saptavarga"),
      dashavarga: score("dashavarga"),
      shodashavarga: score("shodashavarga"),
    };
  });
}
