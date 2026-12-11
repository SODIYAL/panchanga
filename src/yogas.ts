/**
 * src/yogas.ts — classical yoga detection for a janma-kuṇḍalī.
 *
 * POLICY (docs/plans/2026-07-02-jyotisha-kundali-guna-milan.md, principle 1):
 * deterministic flags only. Each detected yoga carries the grahas involved,
 * the RULE it matched (stated as a condition, not a prediction) and its
 * textual source. No interpretive or predictive prose — significations are
 * editorial content for the consumer to layer on.
 *
 * Every rule below is evaluated sign-to-sign (whole-sign houses, full graha
 * dṛṣṭi from src/aspects.ts), from the chart's reference rāśi: the lagna, or
 * the Moon (chandra lagna) for a time-unknown chart — the caller records
 * which in the analysis output.
 *
 * SOURCES
 *  • Pañca-mahāpuruṣa — BPHS, Pañca-mahāpuruṣa-yoga adhyāya: Mars, Mercury,
 *    Jupiter, Venus or Saturn in its own or exaltation sign in a kendra
 *    (1/4/7/10) → Rucaka, Bhadra, Haṁsa, Mālavya, Śaśa.
 *  • Gaja-kesarī — Phaladīpikā ch. 6: Jupiter in a kendra from the Moon.
 *  • Budha-āditya — Sun and Mercury in the same sign (Sārāvalī lineage).
 *  • Candra yogas — BPHS, Candra-yoga adhyāya: Sunaphā (a graha other than
 *    the Sun in the 2nd from the Moon), Anaphā (12th), Durudharā (both),
 *    Kemadruma (neither). Rāhu/Ketu are not counted. Kemadruma's classical
 *    cancellation (any graha in a kendra from the lagna or the Moon,
 *    conjunction with the Moon included) is
 *    reported, not silently applied.
 *  • Sūrya yogas — BPHS, Sūrya-yoga adhyāya: Veśi (a graha other than the
 *    Moon in the 2nd from the Sun), Vāśi (12th), Ubhayacarī (both); Rāhu/
 *    Ketu not counted.
 *  • Adhi yoga — BPHS / Phaladīpikā ch. 6: the benefics Mercury, Jupiter and
 *    Venus all in the 6th, 7th or 8th from the Moon. (Some authorities accept
 *    two of the three; the strict reading is encoded.)
 *  • Rāja yoga — BPHS, Rāja-yoga adhyāya: a kendra lord (1/4/7/10) and a
 *    trikoṇa lord (1/5/9) — two different grahas — related by conjunction,
 *    mutual full aspect, or sign exchange. A single graha lording both a
 *    kendra and a trikoṇa (lagna excluded) is the yoga-kāraka.
 *  • Dhana yoga — BPHS, Dhana-yoga adhyāya: the lord of the 2nd or 11th
 *    related (same three relations) to the lord of the 1st, 5th, 9th, 2nd or
 *    11th.
 *  • Viparīta rāja yoga — Uttara-Kālāmṛta: lord of the 6th, 8th or 12th
 *    placed in the 6th, 8th or 12th → Harṣa (6th lord), Saraḷa (8th),
 *    Vimala (12th). A graha that also rules the lagna (e.g. Mars for Meṣa)
 *    is NOT excluded, though some authorities exclude it; the rule text
 *    names the lordship so a consumer can apply the stricter reading.
 *  • Parivartana — Phaladīpikā ch. 6: two grahas each in the other's sign;
 *    Mahā (both lords of 1/2/4/5/7/9/10/11), Khala (one is the 3rd lord),
 *    Dainya (one is the 6th/8th/12th lord).
 *  • Nīca-bhaṅga — Phaladīpikā ch. 7: for a debilitated graha, the lord of
 *    its debilitation sign, or the lord of its exaltation sign, or the graha
 *    exalted in that sign, in a kendra from the lagna or the Moon; or the
 *    debilitated graha exalted in the navāṁśa. Each satisfied condition is
 *    listed. A graha never cancels itself, and the Moon is not counted as
 *    being in a kendra from the Moon.
 */

import type { Graha } from "./grahas.js";
import {
  EXALTATION,
  OWN_SIGNS,
  SEVEN_GRAHAS,
  debilitationRashi,
  isSevenGraha,
  rashiLord,
  type SevenGraha,
} from "./dignities.js";
import { aspects } from "./aspects.js";

export type YogaCategory =
  | "mahapurusha"
  | "lunar"
  | "solar"
  | "raja"
  | "dhana"
  | "viparita"
  | "parivartana"
  | "neecha-bhanga"
  | "nabhasa"
  | "other";

export interface Yoga {
  key: string;
  name: string;
  category: YogaCategory;
  grahas: Graha[];
  /** The condition that was met — a statement of fact, not a prediction. */
  rule: string;
  source: string;
  /** Set when a classical cancellation condition also holds. */
  cancellation?: string[];
}

export interface YogaPlacement {
  graha: Graha;
  rashi: number;
  navamsa: number;
}

const KENDRA = new Set([1, 4, 7, 10]);
const TRIKONA = new Set([1, 5, 9]);
const DUSTHANA = new Set([6, 8, 12]);
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Detect the classical yogas. `ref` = reference rāśi (lagna or Moon). */
export function detectYogas(placements: readonly YogaPlacement[], ref: number, lagnaKnown: boolean): Yoga[] {
  const P = (g: Graha) => placements.find((p) => p.graha === g)!;
  const houseFrom = (from: number, to: number) => ((to - from + 12) % 12) + 1;
  const house = (g: Graha) => houseFrom(ref, P(g).rashi);
  const lordOf = (h: number): SevenGraha => rashiLord(ref + h - 1);
  const housesRuled = (g: SevenGraha): number[] =>
    OWN_SIGNS[g].map((r) => houseFrom(ref, r)).sort((a, b) => a - b);
  const moon = P("Moon").rashi;
  const sun = P("Sun").rashi;
  const out: Yoga[] = [];

  // ── Pañca-mahāpuruṣa ────────────────────────────────────────────────────
  const MAHAPURUSHA: [SevenGraha, string][] = [
    ["Mars", "Ruchaka"], ["Mercury", "Bhadra"], ["Jupiter", "Hamsa"], ["Venus", "Malavya"], ["Saturn", "Shasha"],
  ];
  for (const [g, name] of MAHAPURUSHA) {
    const r = P(g).rashi;
    const strong = OWN_SIGNS[g].includes(r) || EXALTATION[g].rashi === r;
    if (strong && KENDRA.has(house(g))) {
      out.push({
        key: name.toLowerCase(),
        name: `${name} Yoga`,
        category: "mahapurusha",
        grahas: [g],
        rule: `${g} in its ${EXALTATION[g].rashi === r ? "exaltation" : "own"} sign in the ${ord(house(g))} house (a kendra)`,
        source: "BPHS, Pañca-mahāpuruṣa-yoga adhyāya",
      });
    }
  }

  // ── Gaja-kesarī, Budha-āditya ───────────────────────────────────────────
  const jFromMoon = houseFrom(moon, P("Jupiter").rashi);
  if (KENDRA.has(jFromMoon)) {
    out.push({
      key: "gajakesari", name: "Gajakesari Yoga", category: "lunar", grahas: ["Jupiter", "Moon"],
      rule: `Jupiter in the ${ord(jFromMoon)} house from the Moon (a kendra)`,
      source: "Phaladīpikā ch. 6",
    });
  }
  if (P("Mercury").rashi === sun) {
    out.push({
      key: "budhaditya", name: "Budhaditya Yoga", category: "solar", grahas: ["Sun", "Mercury"],
      rule: "Sun and Mercury in the same sign", source: "Sārāvalī lineage",
    });
  }

  // ── Candra yogas ────────────────────────────────────────────────────────
  const notSunNodes = placements.filter((p) => isSevenGraha(p.graha) && p.graha !== "Sun" && p.graha !== "Moon");
  const in2Moon = notSunNodes.filter((p) => houseFrom(moon, p.rashi) === 2).map((p) => p.graha);
  const in12Moon = notSunNodes.filter((p) => houseFrom(moon, p.rashi) === 12).map((p) => p.graha);
  if (in2Moon.length && in12Moon.length) {
    out.push({
      key: "durudhara", name: "Durudhara Yoga", category: "lunar", grahas: ["Moon", ...in2Moon, ...in12Moon],
      rule: `grahas on both sides of the Moon: ${in2Moon.join(", ")} in the 2nd and ${in12Moon.join(", ")} in the 12th`,
      source: "BPHS, Candra-yoga adhyāya",
    });
  } else if (in2Moon.length) {
    out.push({
      key: "sunapha", name: "Sunapha Yoga", category: "lunar", grahas: ["Moon", ...in2Moon],
      rule: `${in2Moon.join(", ")} in the 2nd from the Moon`, source: "BPHS, Candra-yoga adhyāya",
    });
  } else if (in12Moon.length) {
    out.push({
      key: "anapha", name: "Anapha Yoga", category: "lunar", grahas: ["Moon", ...in12Moon],
      rule: `${in12Moon.join(", ")} in the 12th from the Moon`, source: "BPHS, Candra-yoga adhyāya",
    });
  } else {
    const cancellation: string[] = [];
    const sevenOthers = placements.filter((p) => isSevenGraha(p.graha) && p.graha !== "Moon");
    const kFromMoon = sevenOthers.filter((p) => KENDRA.has(houseFrom(moon, p.rashi)));
    if (kFromMoon.length) cancellation.push(`${kFromMoon.map((p) => p.graha).join(", ")} in a kendra from the Moon`);
    if (lagnaKnown) {
      // The Moon is the subject of the yoga, so it cannot be its own canceller.
      const kFromLagna = sevenOthers.filter((p) => KENDRA.has(house(p.graha)));
      if (kFromLagna.length) cancellation.push(`${kFromLagna.map((p) => p.graha).join(", ")} in a kendra from the lagna`);
    }
    out.push({
      key: "kemadruma", name: "Kemadruma Yoga", category: "lunar", grahas: ["Moon"],
      rule: "no graha (other than the Sun, Rāhu, Ketu) in the 2nd or 12th from the Moon",
      source: "BPHS, Candra-yoga adhyāya",
      ...(cancellation.length ? { cancellation } : {}),
    });
  }

  // ── Sūrya yogas ─────────────────────────────────────────────────────────
  const notMoonNodes = placements.filter((p) => isSevenGraha(p.graha) && p.graha !== "Sun" && p.graha !== "Moon");
  const in2Sun = notMoonNodes.filter((p) => houseFrom(sun, p.rashi) === 2).map((p) => p.graha);
  const in12Sun = notMoonNodes.filter((p) => houseFrom(sun, p.rashi) === 12).map((p) => p.graha);
  if (in2Sun.length && in12Sun.length) {
    out.push({
      key: "ubhayachari", name: "Ubhayachari Yoga", category: "solar", grahas: ["Sun", ...in2Sun, ...in12Sun],
      rule: `${in2Sun.join(", ")} in the 2nd and ${in12Sun.join(", ")} in the 12th from the Sun`,
      source: "BPHS, Sūrya-yoga adhyāya",
    });
  } else if (in2Sun.length) {
    out.push({
      key: "vesi", name: "Vesi Yoga", category: "solar", grahas: ["Sun", ...in2Sun],
      rule: `${in2Sun.join(", ")} in the 2nd from the Sun`, source: "BPHS, Sūrya-yoga adhyāya",
    });
  } else if (in12Sun.length) {
    out.push({
      key: "vasi", name: "Vasi Yoga", category: "solar", grahas: ["Sun", ...in12Sun],
      rule: `${in12Sun.join(", ")} in the 12th from the Sun`, source: "BPHS, Sūrya-yoga adhyāya",
    });
  }

  // ── Adhi yoga ───────────────────────────────────────────────────────────
  const benefics: SevenGraha[] = ["Mercury", "Jupiter", "Venus"];
  if (benefics.every((g) => [6, 7, 8].includes(houseFrom(moon, P(g).rashi)))) {
    out.push({
      key: "adhi", name: "Adhi Yoga", category: "lunar", grahas: ["Moon", ...benefics],
      rule: "Mercury, Jupiter and Venus all in the 6th, 7th or 8th from the Moon",
      source: "BPHS; Phaladīpikā ch. 6",
    });
  }

  // ── Lordship relations (Rāja, Dhana) ────────────────────────────────────
  const relation = (a: SevenGraha, b: SevenGraha): string | null => {
    const ra = P(a).rashi;
    const rb = P(b).rashi;
    if (ra === rb) return "conjunct";
    if (OWN_SIGNS[a].includes(rb) && OWN_SIGNS[b].includes(ra)) return "in sign exchange";
    if (aspects(a, ra, rb) && aspects(b, rb, ra)) return "in mutual aspect";
    return null;
  };
  const pairSeen = new Set<string>();
  const pairKey = (a: string, b: string) => [a, b].sort().join("+");

  for (const kh of [1, 4, 7, 10]) {
    for (const th of [1, 5, 9]) {
      const a = lordOf(kh);
      const b = lordOf(th);
      if (a === b) continue;
      const rel = relation(a, b);
      const k = pairKey(a, b);
      if (rel && !pairSeen.has(`raja:${k}`)) {
        pairSeen.add(`raja:${k}`);
        out.push({
          key: `raja-${k.toLowerCase()}`, name: "Raja Yoga", category: "raja", grahas: [a, b],
          rule: `${ord(kh)} lord ${a} (kendra) and ${ord(th)} lord ${b} (trikona) ${rel}`,
          source: "BPHS, Rāja-yoga adhyāya",
        });
      }
    }
  }
  for (const g of SEVEN_GRAHAS) {
    const ruled = housesRuled(g);
    const k = ruled.filter((h) => KENDRA.has(h) && h !== 1);
    const t = ruled.filter((h) => TRIKONA.has(h) && h !== 1);
    if (k.length && t.length) {
      out.push({
        key: "yogakaraka", name: "Yogakaraka", category: "raja", grahas: [g],
        rule: `${g} rules both the ${ord(k[0])} (kendra) and the ${ord(t[0])} (trikona) house`,
        source: "BPHS, Rāja-yoga adhyāya",
      });
    }
  }
  for (const wh of [2, 11]) {
    for (const oh of [1, 2, 5, 9, 11]) {
      if (oh === wh) continue;
      const a = lordOf(wh);
      const b = lordOf(oh);
      if (a === b) continue;
      const rel = relation(a, b);
      const k = pairKey(a, b);
      if (rel && !pairSeen.has(`dhana:${k}`)) {
        pairSeen.add(`dhana:${k}`);
        out.push({
          key: `dhana-${k.toLowerCase()}`, name: "Dhana Yoga", category: "dhana", grahas: [a, b],
          rule: `${ord(wh)} lord ${a} and ${ord(oh)} lord ${b} ${rel}`,
          source: "BPHS, Dhana-yoga adhyāya",
        });
      }
    }
  }

  // ── Viparīta rāja ───────────────────────────────────────────────────────
  const VIPARITA: [number, string][] = [[6, "Harsha"], [8, "Sarala"], [12, "Vimala"]];
  for (const [h, name] of VIPARITA) {
    const l = lordOf(h);
    const at = house(l);
    if (DUSTHANA.has(at)) {
      out.push({
        key: name.toLowerCase(), name: `${name} Yoga (Viparita Raja)`, category: "viparita", grahas: [l],
        rule: `${ord(h)} lord ${l} placed in the ${ord(at)} house`,
        source: "Uttara-Kālāmṛta",
      });
    }
  }

  // ── Parivartana ─────────────────────────────────────────────────────────
  for (let i = 0; i < SEVEN_GRAHAS.length; i++) {
    for (let j = i + 1; j < SEVEN_GRAHAS.length; j++) {
      const a = SEVEN_GRAHAS[i];
      const b = SEVEN_GRAHAS[j];
      if (!(OWN_SIGNS[a].includes(P(b).rashi) && OWN_SIGNS[b].includes(P(a).rashi))) continue;
      const ha = house(b); // house of the sign a owns where b sits
      const hb = house(a);
      const hs = [ha, hb];
      const kind = hs.some((h) => DUSTHANA.has(h)) ? "Dainya" : hs.includes(3) ? "Khala" : "Maha";
      out.push({
        key: `parivartana-${pairKey(a, b).toLowerCase()}`, name: `${kind} Parivartana Yoga`, category: "parivartana",
        grahas: [a, b],
        rule: `${a} and ${b} in each other's signs (exchange between the ${ord(Math.min(ha, hb))} and ${ord(Math.max(ha, hb))} houses)`,
        source: "Phaladīpikā ch. 6",
      });
    }
  }

  // ── Nīca-bhaṅga ─────────────────────────────────────────────────────────
  // The Moon is trivially in the 1st from itself, so when the cancelling
  // graha IS the Moon only its kendra position from the lagna can count.
  const inKendraFromRefOrMoon = (g: SevenGraha): string | null => {
    if (lagnaKnown && KENDRA.has(house(g))) return "a kendra from the lagna";
    if (g !== "Moon" && KENDRA.has(houseFrom(moon, P(g).rashi))) return "a kendra from the Moon";
    return null;
  };
  for (const g of SEVEN_GRAHAS) {
    const r = P(g).rashi;
    if (r !== debilitationRashi(g)) continue;
    const reasons: string[] = [];
    const debLord = rashiLord(r);
    const w1 = inKendraFromRefOrMoon(debLord);
    if (w1) reasons.push(`${debLord}, lord of the debilitation sign, in ${w1}`);
    const exLord = rashiLord(EXALTATION[g].rashi);
    // Mercury rules its own exaltation sign; a graha cannot cancel itself.
    const w2 = exLord === g ? null : inKendraFromRefOrMoon(exLord);
    if (w2 && exLord !== debLord) reasons.push(`${exLord}, lord of ${g}'s exaltation sign, in ${w2}`);
    const exaltedHere = SEVEN_GRAHAS.find((x) => EXALTATION[x].rashi === r);
    if (exaltedHere && exaltedHere !== g) {
      const w3 = inKendraFromRefOrMoon(exaltedHere);
      if (w3) reasons.push(`${exaltedHere}, exalted in that sign, in ${w3}`);
    }
    if (P(g).navamsa === EXALTATION[g].rashi) reasons.push(`${g} is exalted in the navāṁśa`);
    if (reasons.length) {
      out.push({
        key: `neecha-bhanga-${g.toLowerCase()}`, name: "Neecha Bhanga", category: "neecha-bhanga", grahas: [g],
        rule: `${g} is debilitated, with cancellation: ${reasons.join("; ")}`,
        source: "Phaladīpikā ch. 7",
      });
    }
  }

  return out;
}

// ───────────────────────────────────────────────────────────────────────────
// Popular doṣa flags (beyond Mangal & Kāla-sarpa in src/doshas.ts)
// ───────────────────────────────────────────────────────────────────────────

export interface DoshaFlag {
  key: string;
  name: string;
  present: boolean;
  grahas: Graha[];
  rule: string;
  note: string;
}

/** Grahaṇa doṣa (Sun/Moon with a node) and Guru-Cāṇḍāla (Jupiter with a node). */
export function nodeConjunctionDoshas(placements: readonly { graha: Graha; rashi: number }[]): DoshaFlag[] {
  const rashiOf = (g: Graha) => placements.find((p) => p.graha === g)!.rashi;
  const nodesWith = (g: Graha): Graha[] =>
    (["Rahu", "Ketu"] as Graha[]).filter((n) => rashiOf(n) === rashiOf(g));
  const lum = (["Sun", "Moon"] as Graha[]).flatMap((g) => nodesWith(g).map((n) => [g, n] as Graha[]));
  const guru = nodesWith("Jupiter");
  const note = "a later (non-Parāśari) convention; informational — traditions differ on its weight";
  return [
    {
      key: "grahan", name: "Grahan Dosha", present: lum.length > 0, grahas: lum.flat(),
      rule: "the Sun or the Moon in the same sign as Rāhu or Ketu", note,
    },
    {
      key: "guru-chandala", name: "Guru Chandala Dosha", present: guru.length > 0,
      grahas: guru.length ? ["Jupiter", ...guru] : [],
      rule: "Jupiter in the same sign as Rāhu or Ketu", note,
    },
  ];
}
