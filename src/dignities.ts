/**
 * src/dignities.ts — rāśi lordship, dignity (exaltation … debilitation), the
 * three-tier planetary relationships, combustion (asta) and planetary war
 * (graha-yuddha).
 *
 * SCRIPTURE BASIS (Bṛhat Parāśara Horā Śāstra, Graha-guṇa-svarūpa adhyāya):
 *  • Rāśi lords: Meṣa/Vṛścika Mars, Vṛṣabha/Tulā Venus, Mithuna/Kanyā
 *    Mercury, Karka Moon, Siṁha Sun, Dhanu/Mīna Jupiter, Makara/Kumbha Saturn.
 *  • Exaltation (deep-exaltation degree): Sun Meṣa 10°, Moon Vṛṣabha 3°, Mars
 *    Makara 28°, Mercury Kanyā 15°, Jupiter Karka 5°, Venus Mīna 27°, Saturn
 *    Tulā 20°. Debilitation is the 7th sign, same degree.
 *  • Mūlatrikoṇa: Sun Siṁha 0–20°, Moon Vṛṣabha 3–30°, Mars Meṣa 0–12°,
 *    Mercury Kanyā 15–20°, Jupiter Dhanu 0–10°, Venus Tulā 0–15°, Saturn
 *    Kumbha 0–20°. Where an exaltation sign is also the mūlatrikoṇa / own sign
 *    (Moon in Vṛṣabha, Mercury in Kanyā) the text splits the sign by degree:
 *    exaltation first, then mūlatrikoṇa, then own sign.
 *  • Naisargika (natural) friendship table — the same table guṇa milan's
 *    graha-maitrī uses (src/kootas.ts MAITRI), restated here so this module
 *    has no dependency on the matching code.
 *  • Tātkālika (temporal) friendship: a graha in the 2nd, 3rd, 4th, 10th,
 *    11th or 12th from another is its temporary friend; otherwise an enemy.
 *  • Pañcadhā (compound) relationship: friend+friend = great friend,
 *    friend+enemy = neutral, neutral+friend = friend, neutral+enemy = enemy,
 *    enemy+enemy = great enemy.
 *
 * Rāhu and Ketu: the texts disagree on their exaltation / own signs (several
 * competing schemes), so no dignity is computed for them — `dignity` is null
 * with an explicit reason, never a guessed value.
 *
 * COMBUSTION — Sūrya Siddhānta's kālāṁśa orbs, applied to longitude distance
 * from the Sun (the convention of Drik Panchang and Jagannatha Hora): Moon
 * 12°, Mars 17°, Mercury 14° (12° when retrograde), Jupiter 11°, Venus 10°
 * (8° when retrograde), Saturn 15°.
 *
 * GRAHA-YUDDHA — two of Mars, Mercury, Jupiter, Venus, Saturn within 1° of
 * longitude. The texts give conflicting rules for the WINNER (declination,
 * brightness, longitude), so only the pair and separation are reported.
 */

import { RASHI_NAMES, type Graha } from "./grahas.js";

export type SevenGraha = Exclude<Graha, "Rahu" | "Ketu">;
export const SEVEN_GRAHAS: readonly SevenGraha[] = [
  "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn",
];
export const isSevenGraha = (g: Graha): g is SevenGraha => g !== "Rahu" && g !== "Ketu";

/** Lord of each rāśi, index 0 = Meṣa. */
export const RASHI_LORDS: readonly SevenGraha[] = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

/** Rāśi index → its lord. */
export const rashiLord = (rashi: number): SevenGraha => RASHI_LORDS[((rashi % 12) + 12) % 12];

/** Exaltation rāśi and deep-exaltation degree. */
export const EXALTATION: Record<SevenGraha, { rashi: number; degree: number }> = {
  Sun: { rashi: 0, degree: 10 },
  Moon: { rashi: 1, degree: 3 },
  Mars: { rashi: 9, degree: 28 },
  Mercury: { rashi: 5, degree: 15 },
  Jupiter: { rashi: 3, degree: 5 },
  Venus: { rashi: 11, degree: 27 },
  Saturn: { rashi: 6, degree: 20 },
};

/** Debilitation rāśi: the 7th from exaltation. */
export const debilitationRashi = (g: SevenGraha): number => (EXALTATION[g].rashi + 6) % 12;

/** Mūlatrikoṇa rāśi and degree span [from, to). */
export const MOOLATRIKONA: Record<SevenGraha, { rashi: number; from: number; to: number }> = {
  Sun: { rashi: 4, from: 0, to: 20 },
  Moon: { rashi: 1, from: 3, to: 30 },
  Mars: { rashi: 0, from: 0, to: 12 },
  Mercury: { rashi: 5, from: 15, to: 20 },
  Jupiter: { rashi: 8, from: 0, to: 10 },
  Venus: { rashi: 6, from: 0, to: 15 },
  Saturn: { rashi: 10, from: 0, to: 20 },
};

/** The rāśis each graha owns. */
export const OWN_SIGNS: Record<SevenGraha, number[]> = Object.fromEntries(
  SEVEN_GRAHAS.map((g) => [g, RASHI_LORDS.flatMap((l, i) => (l === g ? [i] : []))]),
) as Record<SevenGraha, number[]>;

type Rel = "friend" | "neutral" | "enemy";

/** Naisargika (natural) relationship: NATURAL[a][b] = how `a` regards `b`. */
export const NATURAL_RELATIONSHIP: Record<SevenGraha, Record<SevenGraha, Rel | "self">> = (() => {
  const friends: Record<SevenGraha, SevenGraha[]> = {
    Sun: ["Moon", "Mars", "Jupiter"],
    Moon: ["Sun", "Mercury"],
    Mars: ["Sun", "Moon", "Jupiter"],
    Mercury: ["Sun", "Venus"],
    Jupiter: ["Sun", "Moon", "Mars"],
    Venus: ["Mercury", "Saturn"],
    Saturn: ["Mercury", "Venus"],
  };
  const enemies: Record<SevenGraha, SevenGraha[]> = {
    Sun: ["Venus", "Saturn"],
    Moon: [],
    Mars: ["Mercury"],
    Mercury: ["Moon"],
    Jupiter: ["Mercury", "Venus"],
    Venus: ["Sun", "Moon"],
    Saturn: ["Sun", "Moon", "Mars"],
  };
  const out = {} as Record<SevenGraha, Record<SevenGraha, Rel | "self">>;
  for (const a of SEVEN_GRAHAS) {
    out[a] = {} as Record<SevenGraha, Rel | "self">;
    for (const b of SEVEN_GRAHAS) {
      out[a][b] = a === b ? "self" : friends[a].includes(b) ? "friend" : enemies[a].includes(b) ? "enemy" : "neutral";
    }
  }
  return out;
})();

/** Houses (counted from a graha) whose occupants are its temporary friends. */
const TEMPORAL_FRIEND_HOUSES = new Set([2, 3, 4, 10, 11, 12]);

/** Tātkālika relationship of a graha in `fromRashi` toward one in `toRashi`. */
export function temporalRelationship(fromRashi: number, toRashi: number): "friend" | "enemy" {
  const house = ((toRashi - fromRashi + 12) % 12) + 1;
  return TEMPORAL_FRIEND_HOUSES.has(house) ? "friend" : "enemy";
}

export type CompoundRelationship = "great-friend" | "friend" | "neutral" | "enemy" | "great-enemy";

/** Pañcadhā (compound) relationship from natural + temporal. */
export function compoundRelationship(natural: Rel, temporal: "friend" | "enemy"): CompoundRelationship {
  if (natural === "friend") return temporal === "friend" ? "great-friend" : "neutral";
  if (natural === "enemy") return temporal === "friend" ? "neutral" : "great-enemy";
  return temporal === "friend" ? "friend" : "enemy";
}

export type Dignity =
  | "exalted"
  | "moolatrikona"
  | "own"
  | CompoundRelationship
  | "debilitated";

export interface DignityInfo {
  /** Null for Rāhu/Ketu (no textual consensus). */
  dignity: Dignity | null;
  /** Lord of the rāśi the graha occupies (its dispositor). */
  dispositor: SevenGraha;
  /** Arc in degrees to the deep-exaltation point (0 = exact), null for nodes. */
  distanceFromExaltation: number | null;
  note?: string;
}

/** Minimal graha placement this module needs. */
export interface Placement {
  graha: Graha;
  longitude: number;
  rashi: number;
  degreesInRashi: number;
  retrograde: boolean;
}

/**
 * Dignity of `g` in its current rāśi. Precedence: exalted › mūlatrikoṇa ›
 * own › debilitated › compound relationship with the dispositor (which needs
 * the dispositor's rāśi for the temporal component, hence `all`).
 */
export function dignityOf(g: Placement, all: readonly Placement[]): DignityInfo {
  const dispositor = rashiLord(g.rashi);
  if (!isSevenGraha(g.graha)) {
    return {
      dignity: null,
      dispositor,
      distanceFromExaltation: null,
      note: "no dignity for Rāhu/Ketu: the texts give conflicting exaltation and own signs",
    };
  }
  const name = g.graha;
  const ex = EXALTATION[name];
  const exLon = ex.rashi * 30 + ex.degree;
  const arc = Math.abs((((g.longitude - exLon) % 360) + 540) % 360 - 180);
  const mt = MOOLATRIKONA[name];
  const deg = g.degreesInRashi;
  const base = { dispositor, distanceFromExaltation: arc };

  // Shared exaltation/mūlatrikoṇa signs are split by degree (Moon, Mercury).
  if (g.rashi === ex.rashi && g.rashi === mt.rashi) {
    if (deg < mt.from) return { ...base, dignity: "exalted" };
    if (deg < mt.to) return { ...base, dignity: "moolatrikona" };
    return { ...base, dignity: OWN_SIGNS[name].includes(g.rashi) ? "own" : "exalted" };
  }
  if (g.rashi === ex.rashi) return { ...base, dignity: "exalted" };
  if (g.rashi === mt.rashi && deg >= mt.from && deg < mt.to) return { ...base, dignity: "moolatrikona" };
  if (OWN_SIGNS[name].includes(g.rashi)) return { ...base, dignity: "own" };
  if (g.rashi === debilitationRashi(name)) return { ...base, dignity: "debilitated" };

  const lordPlacement = all.find((p) => p.graha === dispositor)!;
  const natural = NATURAL_RELATIONSHIP[name][dispositor] as Rel;
  const temporal = temporalRelationship(g.rashi, lordPlacement.rashi);
  return { ...base, dignity: compoundRelationship(natural, temporal) };
}

export interface RelationshipRow {
  graha: SevenGraha;
  toward: SevenGraha;
  natural: Rel;
  temporal: "friend" | "enemy";
  compound: CompoundRelationship;
}

/** The full pañcadhā maitrī table for a chart (7 × 6 rows). */
export function relationshipTable(all: readonly Placement[]): RelationshipRow[] {
  const rows: RelationshipRow[] = [];
  for (const a of SEVEN_GRAHAS) {
    const pa = all.find((p) => p.graha === a)!;
    for (const b of SEVEN_GRAHAS) {
      if (a === b) continue;
      const pb = all.find((p) => p.graha === b)!;
      const natural = NATURAL_RELATIONSHIP[a][b] as Rel;
      const temporal = temporalRelationship(pa.rashi, pb.rashi);
      rows.push({ graha: a, toward: b, natural, temporal, compound: compoundRelationship(natural, temporal) });
    }
  }
  return rows;
}

// ───────────────────────────────────────────────────────────────────────────
// Combustion & planetary war
// ───────────────────────────────────────────────────────────────────────────

/** Combustion orb in degrees (Sūrya Siddhānta kālāṁśa); null = never combust. */
export function combustionOrb(g: Graha, retrograde: boolean): number | null {
  switch (g) {
    case "Moon": return 12;
    case "Mars": return 17;
    case "Mercury": return retrograde ? 12 : 14;
    case "Jupiter": return 11;
    case "Venus": return retrograde ? 8 : 10;
    case "Saturn": return 15;
    default: return null; // Sun itself, Rāhu, Ketu
  }
}

/** Absolute longitude separation in degrees, 0..180. */
export const separation = (a: number, b: number): number =>
  Math.abs((((a - b) % 360) + 540) % 360 - 180);

export interface Combustion {
  combust: boolean;
  /** Degrees from the Sun. */
  distanceFromSun: number;
  orb: number;
}

/** Combustion of `g`; null for the Sun, Rāhu and Ketu. */
export function combustionOf(g: Placement, sunLongitude: number): Combustion | null {
  const orb = combustionOrb(g.graha, g.retrograde);
  if (orb === null) return null;
  const d = separation(g.longitude, sunLongitude);
  return { combust: d <= orb, distanceFromSun: d, orb };
}

const WAR_GRAHAS = new Set<Graha>(["Mars", "Mercury", "Jupiter", "Venus", "Saturn"]);

export interface PlanetaryWar {
  grahas: [Graha, Graha];
  /** Longitude separation, degrees (< 1). */
  separation: number;
  note: string;
}

/** Graha-yuddha pairs: two of the five tārā-grahas within 1° of longitude. */
export function planetaryWars(all: readonly Placement[]): PlanetaryWar[] {
  const out: PlanetaryWar[] = [];
  const ps = all.filter((p) => WAR_GRAHAS.has(p.graha));
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const s = separation(ps[i].longitude, ps[j].longitude);
      if (s < 1) {
        out.push({
          grahas: [ps[i].graha, ps[j].graha],
          separation: s,
          note: "within 1° (graha-yuddha); the texts differ on how the winner is decided, so none is named",
        });
      }
    }
  }
  return out;
}

export const rashiName = (r: number): string => RASHI_NAMES[((r % 12) + 12) % 12];
