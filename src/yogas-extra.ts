/**
 * src/yogas-extra.ts — the Nābhasa yogas and a further set of named yogas,
 * in the same deterministic-flag form as src/yogas.ts (rule + source, no
 * predictive prose).
 *
 * NĀBHASA YOGAS — BPHS, Nābhasa-yoga adhyāya (also Bṛhat Jātaka ch. 12).
 * They are formed by the SEVEN grahas only (no Rāhu/Ketu), by sign.
 *  • Āśraya (3): all seven in movable signs — Rajju; fixed — Musala; dual —
 *    Nala.
 *  • Dala (2): Mercury, Jupiter and Venus in three different kendras with no
 *    malefic in a kendra — Mālā; Sun, Mars and Saturn so, with no benefic in
 *    a kendra — Sarpa.
 *  • Ākṛti (20): all seven confined to
 *      two adjacent kendras — Gadā; the 1st and 7th — Śakaṭa; the 4th and
 *      10th — Vihaga; the 1st, 5th and 9th — Śṛṅgāṭaka; another trine of
 *      houses (2-6-10, 3-7-11, 4-8-12) — Hala;
 *      benefics in 1/7 and malefics in 4/10 — Vajra; the reverse — Yava;
 *      all four kendras (and none of the above) — Kamala; only paṇapharas or
 *      only āpoklimas — Vāpī;
 *      exactly the four houses from the 1st — Yūpa; from the 4th — Śara;
 *      from the 7th — Śakti; from the 10th — Daṇḍa;
 *      exactly the seven houses from the 1st — Naukā; from the 4th — Kūṭa;
 *      from the 7th — Chatra; from the 10th — Cāpa; from any other house —
 *      Ardha-candra;
 *      exactly the six alternate houses from the 1st — Cakra; from the 2nd —
 *      Samudra.
 *    For the Vajra/Yava pair the benefics are Moon, Mercury, Jupiter, Venus
 *    and the malefics Sun, Mars, Saturn.
 *  • Saṅkhyā (7), counted only when no other Nābhasa yoga forms: the seven
 *    grahas in one sign — Gola; two — Yuga; three — Śūla; four — Kedāra;
 *    five — Pāśa; six — Dāma; seven — Vīṇā.
 *  Ākṛti yogas need the lagna and are skipped for a time-unknown chart.
 *
 * OTHER YOGAS
 *  • Candra-Maṅgala — Moon and Mars in one sign (Phaladīpikā ch. 6).
 *  • Amalā — a natural benefic (Mercury, Jupiter, Venus) in the 10th from
 *    the lagna or the Moon (Phaladīpikā ch. 6).
 *  • Vasumatī — Mercury, Jupiter and Venus all in upacaya houses (3, 6, 10,
 *    11) from the lagna or from the Moon (Phaladīpikā ch. 6).
 *  • Śakaṭa — the Moon in the 6th, 8th or 12th from Jupiter; the classical
 *    exception (the Moon in a kendra from the lagna) is reported as a
 *    cancellation (Phaladīpikā ch. 6).
 *  • Sarasvatī — Mercury, Jupiter and Venus each in a kendra, a trikoṇa or
 *    the 2nd house, with Jupiter in its own, exaltation or a natural
 *    friend's sign (Phaladīpikā ch. 6).
 *
 * KĀLA-SARPA TYPE — the twelve popular names by Rāhu's house (Ananta in the
 * 1st … Śeṣanāga in the 12th). A later, non-Parāśari convention, like the
 * doṣa itself.
 */

import type { Graha } from "./grahas.js";
import { EXALTATION, NATURAL_RELATIONSHIP, OWN_SIGNS, SEVEN_GRAHAS, rashiLord, type SevenGraha } from "./dignities.js";
import type { Yoga } from "./yogas.js";

type P = { graha: Graha; rashi: number };

const SRC_NABHASA = "BPHS, Nābhasa-yoga adhyāya";
const NATURAL_BENEFICS: SevenGraha[] = ["Mercury", "Jupiter", "Venus"];
const NATURAL_MALEFICS: SevenGraha[] = ["Sun", "Mars", "Saturn"];
const KENDRAS = [1, 4, 7, 10];
const sameSet = (a: Set<number>, b: number[]) => a.size === b.length && b.every((x) => a.has(x));
const subset = (a: Set<number>, b: number[]) => [...a].every((x) => b.includes(x));
const run = (from: number, n: number, step = 1) => Array.from({ length: n }, (_, i) => ((from - 1 + i * step) % 12) + 1);

/** Nābhasa yogas. `lagnaRashi` null → the house-based (ākṛti, dala) yogas are skipped. */
export function nabhasaYogas(placements: readonly P[], lagnaRashi: number | null): Yoga[] {
  const rashiOf = (g: Graha) => placements.find((p) => p.graha === g)!.rashi;
  const out: Yoga[] = [];
  const push = (key: string, name: string, rule: string) =>
    out.push({ key, name: `${name} Yoga`, category: "nabhasa", grahas: [...SEVEN_GRAHAS], rule, source: SRC_NABHASA });

  // ── Āśraya ──
  const modalities = new Set(SEVEN_GRAHAS.map((g) => rashiOf(g) % 3));
  if (modalities.size === 1) {
    const m = [...modalities][0];
    push(["rajju", "musala", "nala"][m], ["Rajju", "Musala", "Nala"][m], `all seven grahas in ${["movable", "fixed", "dual"][m]} signs`);
  }

  if (lagnaRashi !== null) {
    const house = (g: Graha) => ((rashiOf(g) - lagnaRashi + 12) % 12) + 1;
    const used = new Set(SEVEN_GRAHAS.map(house));
    const housesOf = (gs: SevenGraha[]) => gs.map(house);

    // ── Dala ──
    const dala = (three: SevenGraha[], others: SevenGraha[]) => {
      const hs = housesOf(three);
      return hs.every((h) => KENDRAS.includes(h)) && new Set(hs).size === 3 && !housesOf(others).some((h) => KENDRAS.includes(h));
    };
    if (dala(NATURAL_BENEFICS, NATURAL_MALEFICS)) push("mala", "Mala", "Mercury, Jupiter and Venus in three different kendras, no malefic in a kendra");
    if (dala(NATURAL_MALEFICS, NATURAL_BENEFICS)) push("sarpa", "Sarpa", "Sun, Mars and Saturn in three different kendras, no benefic in a kendra");

    // ── Ākṛti ──
    const adjacentKendras: [number, number][] = [[1, 4], [4, 7], [7, 10], [10, 1]];
    const ben = new Set(housesOf(["Moon", "Mercury", "Jupiter", "Venus"]));
    const mal = new Set(housesOf(NATURAL_MALEFICS));
    if (adjacentKendras.some((k) => sameSet(used, k))) push("gada", "Gada", "all seven grahas in two adjacent kendras");
    else if (sameSet(used, [1, 7])) push("shakata-nabhasa", "Shakata (Nabhasa)", "all seven grahas in the 1st and 7th houses");
    else if (sameSet(used, [4, 10])) push("vihaga", "Vihaga", "all seven grahas in the 4th and 10th houses");
    else if (sameSet(used, [1, 5, 9])) push("shringataka", "Shringataka", "all seven grahas in the 1st, 5th and 9th houses");
    else if ([[2, 6, 10], [3, 7, 11], [4, 8, 12]].some((t) => sameSet(used, t))) push("hala", "Hala", "all seven grahas in a trine of houses other than 1-5-9");
    else if (subset(ben, [1, 7]) && subset(mal, [4, 10])) push("vajra", "Vajra", "benefics in the 1st/7th and malefics in the 4th/10th");
    else if (subset(mal, [1, 7]) && subset(ben, [4, 10])) push("yava", "Yava", "malefics in the 1st/7th and benefics in the 4th/10th");
    else if (subset(used, KENDRAS)) push("kamala", "Kamala", "all seven grahas in the kendras");
    else if (subset(used, [2, 5, 8, 11]) || subset(used, [3, 6, 9, 12])) push("vapi", "Vapi", "all seven grahas in the paṇapharas, or all in the āpoklimas");
    else {
      const four: [number, string, string][] = [[1, "yupa", "Yupa"], [4, "shara", "Shara"], [7, "shakti", "Shakti"], [10, "danda", "Danda"]];
      for (const [from, key, name] of four) {
        if (sameSet(used, run(from, 4))) push(key, name, `the seven grahas occupy exactly the four houses from the ${from === 1 ? "1st" : `${from}th`}`);
      }
      const seven: Record<number, [string, string]> = { 1: ["nauka", "Nauka"], 4: ["kuta", "Kuta"], 7: ["chhatra", "Chhatra"], 10: ["chapa", "Chapa"] };
      for (let from = 1; from <= 12; from++) {
        if (!sameSet(used, run(from, 7))) continue;
        const [key, name] = seven[from] ?? ["ardha-chandra", "Ardha-chandra"];
        push(key, name, `the seven grahas occupy the seven consecutive houses from the ${from}${from === 1 ? "st" : from === 2 ? "nd" : from === 3 ? "rd" : "th"}`);
      }
      if (sameSet(used, run(1, 6, 2))) push("chakra", "Chakra", "the seven grahas occupy the six alternate houses from the 1st");
      if (sameSet(used, run(2, 6, 2))) push("samudra", "Samudra", "the seven grahas occupy the six alternate houses from the 2nd");
    }
  }

  // ── Saṅkhyā (only when nothing else formed) ──
  if (out.length === 0) {
    const n = new Set(SEVEN_GRAHAS.map(rashiOf)).size;
    const names = ["Gola", "Yuga", "Shula", "Kedara", "Pasha", "Dama", "Vina"];
    push(names[n - 1].toLowerCase(), names[n - 1], `the seven grahas occupy ${n} sign${n === 1 ? "" : "s"} (no other Nābhasa yoga forms)`);
  }
  return out;
}

/** Candra-Maṅgala, Amalā, Vasumatī, Śakaṭa, Sarasvatī. `ref` = lagna rāśi, or the Moon's when unknown. */
export function additionalYogas(placements: readonly P[], ref: number, lagnaKnown: boolean): Yoga[] {
  const rashiOf = (g: Graha) => placements.find((p) => p.graha === g)!.rashi;
  const from = (a: number, b: number) => ((b - a + 12) % 12) + 1;
  const moon = rashiOf("Moon");
  const src = "Phaladīpikā ch. 6";
  const out: Yoga[] = [];
  const refs: [string, number][] = lagnaKnown ? [["lagna", ref], ["Moon", moon]] : [["Moon", moon]];

  if (rashiOf("Mars") === moon) {
    out.push({ key: "chandra-mangala", name: "Chandra-Mangala Yoga", category: "lunar", grahas: ["Moon", "Mars"], rule: "Moon and Mars in the same sign", source: src });
  }
  for (const [label, r] of refs) {
    const tenth = NATURAL_BENEFICS.filter((g) => from(r, rashiOf(g)) === 10);
    if (tenth.length) {
      out.push({ key: `amala-${label.toLowerCase()}`, name: "Amala Yoga", category: "other", grahas: tenth, rule: `${tenth.join(", ")} in the 10th from the ${label}`, source: src });
    }
    if (NATURAL_BENEFICS.every((g) => [3, 6, 10, 11].includes(from(r, rashiOf(g))))) {
      out.push({ key: `vasumati-${label.toLowerCase()}`, name: "Vasumati Yoga", category: "dhana", grahas: [...NATURAL_BENEFICS], rule: `Mercury, Jupiter and Venus all in upacaya houses (3/6/10/11) from the ${label}`, source: src });
    }
  }
  const moonFromJupiter = from(rashiOf("Jupiter"), moon);
  if ([6, 8, 12].includes(moonFromJupiter)) {
    const cancelled = lagnaKnown && KENDRAS.includes(from(ref, moon));
    out.push({
      key: "shakata", name: "Shakata Yoga", category: "lunar", grahas: ["Moon", "Jupiter"],
      rule: `the Moon in the ${moonFromJupiter}th from Jupiter`, source: src,
      ...(cancelled ? { cancellation: ["the Moon is in a kendra from the lagna"] } : {}),
    });
  }
  if (lagnaKnown) {
    const good = [1, 2, 4, 5, 7, 9, 10];
    const jr = rashiOf("Jupiter");
    const jLord = rashiLord(jr);
    const jupiterStrong = OWN_SIGNS.Jupiter.includes(jr) || EXALTATION.Jupiter.rashi === jr || NATURAL_RELATIONSHIP.Jupiter[jLord] === "friend";
    if (jupiterStrong && NATURAL_BENEFICS.every((g) => good.includes(from(ref, rashiOf(g))))) {
      out.push({
        key: "sarasvati", name: "Sarasvati Yoga", category: "other", grahas: [...NATURAL_BENEFICS],
        rule: "Mercury, Jupiter and Venus each in a kendra, a trikoṇa or the 2nd house, with Jupiter in its own, exaltation or a friend's sign",
        source: src,
      });
    }
  }
  return out;
}

export const KALA_SARPA_TYPES = [
  "Ananta", "Kulika", "Vasuki", "Shankhapala", "Padma", "Mahapadma",
  "Takshaka", "Karkotaka", "Shankhachuda", "Ghataka", "Vishadhara", "Sheshanaga",
] as const;

/** Popular Kāla-sarpa name for Rāhu in `rahuHouse` (1..12). */
export const kalaSarpaType = (rahuHouse: number): string => KALA_SARPA_TYPES[(((rahuHouse - 1) % 12) + 12) % 12];
