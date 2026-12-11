/**
 * test/kundali-analysis.test.ts — the full-kuṇḍalī analysis layer: dignities,
 * relationships, combustion, aspects, bhāva table, bhāva-chalit, aṣṭakavarga,
 * yogas, doṣas, cara-kārakas, birth profile and transits.
 *
 * DUAL CONFORMANCE as elsewhere:
 *  • dṛk — MC and Śrīpati/Porphyry cusps against Swiss Ephemeris houses_ex.
 *  • śāstra — each rule asserted on hand-built placements, plus the
 *    chart-independent aṣṭakavarga totals (48/49/39/54/56/52/39 = 337).
 */
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import type { Graha } from "../src/grahas.js";
import { kundali, moonKundali, siderealLagna } from "../src/kundali.js";
import {
  dignityOf,
  combustionOf,
  compoundRelationship,
  temporalRelationship,
  relationshipTable,
  planetaryWars,
  rashiLord,
  type Placement,
} from "../src/dignities.js";
import { aspectHouses, rashiDrishti, aspects } from "../src/aspects.js";
import { siderealMidheaven, bhavaChalit, bhavaTable } from "../src/bhavas.js";
import { ashtakavarga, BAV_TOTALS, SAV_TOTAL } from "../src/ashtakavarga.js";
import { detectYogas, nodeConjunctionDoshas, type YogaPlacement } from "../src/yogas.js";
import { charaKarakas } from "../src/karakas.js";
import { sadeSati, runningDasha, transits } from "../src/transits.js";
import { kundaliAnalysis } from "../src/analysis.js";
import { janmaProfile } from "../src/kootas.js";
import type { GeoLocation } from "../src/types.js";

const require = createRequire(import.meta.url);
const swe = require("sweph");
const C = swe.constants;
swe.set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);
const jdOf = (d: Date) => 2440587.5 + d.getTime() / 86_400_000;
const wrap = (x: number) => ((x + 540) % 360) - 180;

const DELHI: GeoLocation = { latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata" };
const LOCS: GeoLocation[] = [
  DELHI,
  { latitude: 51.0447, longitude: -114.0719, timeZone: "America/Edmonton" },
  { latitude: -33.8688, longitude: 151.2093, timeZone: "Australia/Sydney" },
  { latitude: 43.6532, longitude: -79.3832, timeZone: "America/Toronto" },
];
const sampleDates = (n: number): Date[] =>
  Array.from({ length: n }, (_, i) =>
    new Date(Date.UTC(1950 + i * Math.floor(100 / n), (i * 5) % 12, 1 + ((i * 3) % 27), (i * 7) % 24, (i * 13) % 60)),
  );

/** Hand-built placement: graha at (rāśi, degree). */
const at = (graha: Graha, rashi: number, deg = 15, retrograde = false): Placement & YogaPlacement & { degreesInRashi: number } => ({
  graha,
  rashi,
  degreesInRashi: deg,
  longitude: rashi * 30 + deg,
  retrograde,
  navamsa: Math.floor((rashi * 30 + deg) / (30 / 9)) % 12,
});
/** A full nine-graha chart from a rāśi map (degrees default to 15°). */
const chartOf = (m: Partial<Record<Graha, number | [number, number]>>) => {
  const all: Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
  return all.map((g) => {
    const v = m[g] ?? 0;
    return Array.isArray(v) ? at(g, v[0], v[1]) : at(g, v);
  });
};

describe("dṛk fidelity — MC and bhāva-chalit vs Swiss Ephemeris", () => {
  it("sidereal MC within 0.05′ of houses_ex", () => {
    sampleDates(16).forEach((d, i) => {
      const loc = LOCS[i % LOCS.length];
      const h = swe.houses_ex(jdOf(d), C.SEFLG_SIDEREAL | C.SEFLG_MOSEPH, loc.latitude, loc.longitude, "O");
      const diff = Math.abs(wrap(siderealMidheaven(d, loc) - h.data.points[1])) * 60;
      expect(diff, `${d.toISOString()}: ${diff.toFixed(3)}′`).toBeLessThan(0.05);
    });
  });

  it("bhāva madhyas = Porphyry cusps; sandhis = Śrīpati cusps (within 0.1′)", () => {
    sampleDates(12).forEach((d, i) => {
      const loc = LOCS[i % LOCS.length];
      const flags = C.SEFLG_SIDEREAL | C.SEFLG_MOSEPH;
      const porph = swe.houses_ex(jdOf(d), flags, loc.latitude, loc.longitude, "O").data.houses;
      const sripati = swe.houses_ex(jdOf(d), flags, loc.latitude, loc.longitude, "S").data.houses;
      const ch = bhavaChalit(siderealLagna(d, loc), siderealMidheaven(d, loc), []);
      for (let k = 0; k < 12; k++) {
        expect(Math.abs(wrap(ch.bhavas[k].madhya - porph[k])) * 60, `madhya ${k + 1}`).toBeLessThan(0.1);
        expect(Math.abs(wrap(ch.bhavas[k].start - sripati[k])) * 60, `sandhi ${k + 1}`).toBeLessThan(0.1);
      }
    });
  });

  it("a graha's chalit bhāva is the sandhi span containing it", () => {
    const ch = bhavaChalit(100, 10, [{ graha: "Sun", longitude: 101 }, { graha: "Moon", longitude: 99 }]);
    const b1 = ch.bhavas[0];
    expect(b1.madhya).toBeCloseTo(100, 6);
    // Sun just past the lagna madhya → bhāva 1; Moon just before it → also 1
    // (the bhāva starts at the earlier sandhi, not at the madhya).
    expect(ch.grahas.find((g) => g.graha === "Sun")!.bhava).toBe(1);
    expect(ch.grahas.find((g) => g.graha === "Moon")!.bhava).toBe(1);
  });
});

describe("dignity (BPHS)", () => {
  const ctx = chartOf({});
  it("exaltation, debilitation, own sign", () => {
    expect(dignityOf(at("Sun", 0, 10), ctx).dignity).toBe("exalted");
    expect(dignityOf(at("Sun", 0, 10), ctx).distanceFromExaltation).toBeCloseTo(0, 9);
    expect(dignityOf(at("Saturn", 0), ctx).dignity).toBe("debilitated");
    expect(dignityOf(at("Venus", 1), ctx).dignity).toBe("own");
    expect(dignityOf(at("Jupiter", 11), ctx).dignity).toBe("own");
  });
  it("mūlatrikoṇa degree spans", () => {
    expect(dignityOf(at("Sun", 4, 19.9), ctx).dignity).toBe("moolatrikona");
    expect(dignityOf(at("Sun", 4, 20.1), ctx).dignity).toBe("own");
    expect(dignityOf(at("Mars", 0, 11), ctx).dignity).toBe("moolatrikona");
    expect(dignityOf(at("Mars", 0, 13), ctx).dignity).toBe("own");
  });
  it("split signs: Moon in Vṛṣabha and Mercury in Kanyā go by degree", () => {
    expect(dignityOf(at("Moon", 1, 2), ctx).dignity).toBe("exalted");
    expect(dignityOf(at("Moon", 1, 10), ctx).dignity).toBe("moolatrikona");
    expect(dignityOf(at("Mercury", 5, 10), ctx).dignity).toBe("exalted");
    expect(dignityOf(at("Mercury", 5, 17), ctx).dignity).toBe("moolatrikona");
    expect(dignityOf(at("Mercury", 5, 25), ctx).dignity).toBe("own");
  });
  it("Rāhu/Ketu get no dignity, with a stated reason", () => {
    const d = dignityOf(at("Rahu", 1), ctx);
    expect(d.dignity).toBeNull();
    expect(d.note).toMatch(/conflicting/);
  });
  it("compound relationship combines natural and temporal", () => {
    expect(compoundRelationship("friend", "friend")).toBe("great-friend");
    expect(compoundRelationship("friend", "enemy")).toBe("neutral");
    expect(compoundRelationship("neutral", "friend")).toBe("friend");
    expect(compoundRelationship("neutral", "enemy")).toBe("enemy");
    expect(compoundRelationship("enemy", "enemy")).toBe("great-enemy");
    // temporal friends: 2,3,4,10,11,12 from the graha
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => temporalRelationship(0, h - 1))).toEqual([
      "enemy", "friend", "friend", "friend", "enemy", "enemy", "enemy", "enemy", "enemy", "friend", "friend", "friend",
    ]);
  });
  it("dignity in a neutral sign uses the compound relation with the dispositor", () => {
    // Sun in Mithuna (Mercury's sign; Sun regards Mercury as neutral). Mercury
    // in the 2nd from the Sun → temporal friend → compound "friend".
    const c = chartOf({ Sun: 2, Mercury: 3 });
    expect(dignityOf(c[0], c).dignity).toBe("friend");
    const c2 = chartOf({ Sun: 2, Mercury: 2 }); // same sign → temporal enemy
    expect(dignityOf(c2[0], c2).dignity).toBe("enemy");
  });
  it("relationship table: 42 rows, natural row for Sun→Saturn is enemy", () => {
    const t = relationshipTable(chartOf({}));
    expect(t).toHaveLength(42);
    expect(t.find((r) => r.graha === "Sun" && r.toward === "Saturn")!.natural).toBe("enemy");
  });
  it("rāśi lords", () => {
    expect([0, 3, 4, 8, 10].map(rashiLord)).toEqual(["Mars", "Moon", "Sun", "Jupiter", "Saturn"]);
  });
});

describe("combustion and planetary war", () => {
  it("orbs, with the retrograde Mercury/Venus reductions", () => {
    expect(combustionOf(at("Mercury", 0, 13), 0)!.combust).toBe(true);
    expect(combustionOf(at("Mercury", 0, 13, true), 0)!.combust).toBe(false);
    expect(combustionOf(at("Venus", 0, 9, true), 0)!.combust).toBe(false);
    expect(combustionOf(at("Saturn", 11, 20), 0)!.distanceFromSun).toBeCloseTo(10, 9);
    expect(combustionOf(at("Sun", 0), 15)).toBeNull();
    expect(combustionOf(at("Rahu", 0, 15), 15)).toBeNull();
  });
  it("graha-yuddha needs two tārā-grahas within 1°", () => {
    const wars = planetaryWars([at("Mars", 3, 10), at("Venus", 3, 10.5), at("Moon", 3, 10.2), at("Saturn", 3, 12)]);
    expect(wars).toHaveLength(1);
    expect(wars[0].grahas.sort()).toEqual(["Mars", "Venus"]);
  });
});

describe("aspects", () => {
  it("BPHS full aspects", () => {
    expect(aspectHouses("Sun")).toEqual([7]);
    expect(aspectHouses("Mars")).toEqual([4, 7, 8]);
    expect(aspectHouses("Jupiter")).toEqual([5, 7, 9]);
    expect(aspectHouses("Saturn")).toEqual([3, 7, 10]);
    expect(aspectHouses("Rahu")).toEqual([]);
    expect(aspectHouses("Rahu", { nodeAspects: "5-7-9" })).toEqual([5, 7, 9]);
    expect(aspects("Mars", 0, 3)).toBe(true);
    expect(aspects("Mars", 0, 4)).toBe(false);
  });
  it("Jaimini rāśi dṛṣṭi: movable→fixed except adjacent; dual→dual; always mutual", () => {
    expect(rashiDrishti(0)).toEqual([4, 7, 10]);
    expect(rashiDrishti(1)).toEqual([3, 6, 9]);
    expect(rashiDrishti(2)).toEqual([5, 8, 11]);
    for (let a = 0; a < 12; a++) {
      expect(rashiDrishti(a)).toHaveLength(3);
      for (const b of rashiDrishti(a)) expect(rashiDrishti(b)).toContain(a);
    }
  });
});

describe("bhāva table", () => {
  it("lords, lord placement, occupants and aspects from the reference", () => {
    // Meṣa lagna; Mars in Karka (4th) aspects 7th (Makara), 10th... from itself.
    const c = chartOf({ Mars: 3, Sun: 0, Moon: 6 });
    const t = bhavaTable(c, 0);
    expect(t[0].lord).toBe("Mars");
    expect(t[0].lordInBhava).toBe(4);
    expect(t[0].occupants).toContain("Sun");
    // Mars in Karka aspects Tulā (4th from it), Makara (7th), Kumbha (8th).
    expect(t[6].aspectedBy).toContain("Mars");
    expect(t[9].aspectedBy).toContain("Mars");
    expect(t[10].aspectedBy).toContain("Mars");
    // Moon in Tulā aspects Meṣa.
    expect(t[0].aspectedBy).toContain("Moon");
  });
});

describe("aṣṭakavarga", () => {
  it("BAV and SAV totals are chart-independent (48/49/39/54/56/52/39 = 337)", () => {
    sampleDates(20).forEach((d, i) => {
      const k = kundali(d, LOCS[i % LOCS.length]);
      const a = ashtakavarga(k.grahas, k.lagna.rashi);
      for (const b of a.bhinna) {
        expect(b.total, `${b.graha} @ ${d.toISOString()}`).toBe(BAV_TOTALS[b.graha]);
        expect(b.byRashi.every((x) => x >= 0 && x <= 8)).toBe(true);
      }
      expect(a.sarva.total).toBe(SAV_TOTAL);
      expect(a.sarva.byBhava[0]).toBe(a.sarva.byRashi[k.lagna.rashi]);
    });
  });
  it("cells by hand: everything in Meṣa (lagna too)", () => {
    // Sun's BAV, house 1: given by Sun, Mars, Saturn only → 3.
    // House 11: every contributor except Venus (whose Sun-houses are 6, 7, 12) → 7.
    const a = ashtakavarga(chartOf({}), 0);
    const sun = a.bhinna.find((b) => b.graha === "Sun")!;
    expect(sun.byRashi[0]).toBe(3);
    expect(sun.byRashi[10]).toBe(7);
  });
});

describe("yogas", () => {
  const keys = (ys: { key: string }[]) => ys.map((y) => y.key);

  it("Pañca-mahāpuruṣa: Haṁsa for Jupiter exalted in a kendra; none outside a kendra", () => {
    const c = chartOf({ Jupiter: 3, Moon: 5 }); // Meṣa lagna, Jupiter in Karka = 4th
    expect(keys(detectYogas(c, 0, true))).toContain("hamsa");
    expect(keys(detectYogas(c, 1, true))).not.toContain("hamsa"); // Vṛṣabha lagna → 3rd
  });
  it("Gaja-kesarī and Budha-āditya", () => {
    const c = chartOf({ Moon: 2, Jupiter: 8, Sun: 4, Mercury: 4 });
    const k = keys(detectYogas(c, 0, true));
    expect(k).toContain("gajakesari");
    expect(k).toContain("budhaditya");
  });
  it("Candra yogas: Sunaphā / Anaphā / Durudharā, Kemadruma with its cancellation", () => {
    const base = { Sun: 6, Mars: 6, Mercury: 6, Jupiter: 6, Venus: 6, Saturn: 6, Rahu: 7, Ketu: 1 };
    expect(keys(detectYogas(chartOf({ ...base, Moon: 0, Mars: 1 }), 0, true))).toContain("sunapha");
    expect(keys(detectYogas(chartOf({ ...base, Moon: 0, Mars: 11 }), 0, true))).toContain("anapha");
    expect(keys(detectYogas(chartOf({ ...base, Moon: 0, Mars: 1, Venus: 11 }), 0, true))).toContain("durudhara");
    // Only Rāhu next to the Moon → still Kemadruma; grahas in the 7th from the
    // Moon (a kendra) cancel it.
    const kem = detectYogas(chartOf({ ...base, Moon: 0, Rahu: 1, Ketu: 7 }), 0, true).find((y) => y.key === "kemadruma")!;
    expect(kem).toBeDefined();
    expect(kem.cancellation!.join(" ")).toMatch(/kendra from the Moon/);
    // The Moon in a kendra from the lagna is not its own cancellation.
    const lone = { Sun: 2, Mars: 2, Mercury: 2, Jupiter: 2, Venus: 2, Saturn: 2, Rahu: 5, Ketu: 11 };
    const bare = detectYogas(chartOf({ ...lone, Moon: 0 }), 0, true).find((y) => y.key === "kemadruma")!;
    expect(bare).toBeDefined();
    expect(bare.cancellation).toBeUndefined();
  });
  it("Sūrya yogas ignore the Moon", () => {
    const c = chartOf({ Sun: 0, Moon: 1, Mars: 5, Mercury: 5, Jupiter: 5, Venus: 5, Saturn: 5 });
    expect(keys(detectYogas(c, 0, true)).some((k) => ["vesi", "vasi", "ubhayachari"].includes(k))).toBe(false);
    const c2 = chartOf({ Sun: 0, Moon: 1, Venus: 11, Mars: 5, Mercury: 5, Jupiter: 5, Saturn: 5 });
    expect(keys(detectYogas(c2, 0, true))).toContain("vasi");
  });
  it("Adhi yoga needs all three benefics in the 6/7/8 from the Moon", () => {
    expect(keys(detectYogas(chartOf({ Moon: 0, Mercury: 5, Jupiter: 6, Venus: 7 }), 0, true))).toContain("adhi");
    expect(keys(detectYogas(chartOf({ Moon: 0, Mercury: 5, Jupiter: 6, Venus: 8 }), 0, true))).not.toContain("adhi");
  });
  it("yoga-kāraka: Saturn for a Vṛṣabha lagna, Mars for Karka, Venus for Makara", () => {
    const c = chartOf({});
    const yk = (lagna: number) => detectYogas(c, lagna, true).filter((y) => y.key === "yogakaraka").map((y) => y.grahas[0]);
    expect(yk(1)).toEqual(["Saturn"]);
    expect(yk(3)).toEqual(["Mars"]);
    expect(yk(9)).toEqual(["Venus"]);
    expect(yk(0)).toEqual([]);
  });
  it("Rāja yoga: kendra lord conjunct trikoṇa lord", () => {
    // Meṣa lagna: 10th lord Saturn with 9th lord Jupiter in the same sign.
    const ys = detectYogas(chartOf({ Saturn: 5, Jupiter: 5, Mars: 3 }), 0, true).filter((y) => y.category === "raja");
    expect(ys.some((y) => y.grahas.includes("Saturn") && y.grahas.includes("Jupiter"))).toBe(true);
  });
  it("Viparīta rāja: 6th lord in the 8th", () => {
    // Meṣa lagna: 6th lord Mercury in Vṛścika (8th) → Harṣa.
    expect(keys(detectYogas(chartOf({ Mercury: 7 }), 0, true))).toContain("harsha");
  });
  it("Parivartana classification", () => {
    // Meṣa lagna: Mars in Karka, Moon in Meṣa → 1st ↔ 4th = Mahā.
    const ys = detectYogas(chartOf({ Mars: 3, Moon: 0 }), 0, true).filter((y) => y.category === "parivartana");
    expect(ys).toHaveLength(1);
    expect(ys[0].name).toMatch(/^Maha/);
    // Mars in Kanyā, Mercury in Meṣa → 1st ↔ 6th = Dainya.
    const d = detectYogas(chartOf({ Mars: 5, Mercury: 0, Moon: 3 }), 0, true).filter((y) => y.category === "parivartana");
    expect(d[0].name).toMatch(/^Dainya/);
  });
  it("Nīca-bhaṅga lists each satisfied condition", () => {
    // Saturn debilitated in Meṣa; Mars (lord of Meṣa) in Karka = kendra from a Meṣa lagna.
    const y = detectYogas(chartOf({ Saturn: 0, Mars: 3 }), 0, true).find((x) => x.key === "neecha-bhanga-saturn");
    expect(y).toBeDefined();
    expect(y!.rule).toMatch(/Mars, lord of the debilitation sign/);
  });
  it("Nīca-bhaṅga: the Moon is not in a kendra from itself, and no graha cancels itself", () => {
    const nb = (m: Parameters<typeof chartOf>[0], ref: number, g: string) =>
      detectYogas(chartOf(m), ref, true).find((x) => x.key === `neecha-bhanga-${g}`);
    // Mars debilitated in Karka (lord: Moon). Mithuna lagna, Moon in Vṛṣabha (12th);
    // Saturn and Jupiter in Tulā, outside every kendra: nothing cancels.
    const none = { Sun: 4, Mercury: 4, Venus: 4, Saturn: 6, Jupiter: 6, Rahu: 6, Ketu: 0 };
    expect(nb({ ...none, Mars: 3, Moon: 1 }, 2, "mars")).toBeUndefined();
    // Same chart with the Moon in Mithuna (the lagna, a kendra) → cancelled via the lagna.
    expect(nb({ ...none, Mars: 3, Moon: 2 }, 2, "mars")!.rule).toMatch(/Moon, lord of the debilitation sign, in a kendra from the lagna/);
    // Jupiter debilitated in Makara: the Moon (lord of Karka, its exaltation sign) must
    // not count from itself.
    const j = nb({ Sun: 4, Mercury: 4, Venus: 4, Saturn: 6, Mars: 6, Rahu: 6, Ketu: 0, Jupiter: 9, Moon: 1 }, 2, "jupiter");
    expect(j === undefined || !/Moon, lord/.test(j.rule)).toBe(true);
    // Mercury debilitated in Mīna, in the lagna: it is lord of its own exaltation sign
    // and must not be listed as its own cancellation.
    const m = nb({ Mercury: 11, Jupiter: 4, Moon: 1, Sun: 10, Venus: 10, Mars: 4, Saturn: 4, Rahu: 6, Ketu: 0 }, 11, "mercury");
    expect(m === undefined || !/Mercury, lord/.test(m.rule)).toBe(true);
  });
  it("node conjunction doṣas", () => {
    const f = nodeConjunctionDoshas(chartOf({ Sun: 2, Rahu: 2, Ketu: 8, Jupiter: 8 }));
    expect(f.find((x) => x.key === "grahan")!.present).toBe(true);
    expect(f.find((x) => x.key === "guru-chandala")!.grahas).toEqual(["Jupiter", "Ketu"]);
  });
});

describe("cara-kārakas", () => {
  it("8-scheme ranks by degrees, Rāhu counted from the sign's end", () => {
    const c = chartOf({ Sun: [0, 29], Moon: [0, 5], Mars: [0, 10], Mercury: [0, 20], Jupiter: [0, 25], Venus: [0, 15], Saturn: [0, 2], Rahu: [0, 3] });
    const k = charaKarakas(c);
    expect(k.map((x) => x.graha)).toEqual(["Sun", "Rahu", "Jupiter", "Mercury", "Venus", "Mars", "Moon", "Saturn"]);
    expect(k[0].karaka).toBe("Atmakaraka");
    expect(k[7].karaka).toBe("Darakaraka");
    expect(charaKarakas(c, 7).map((x) => x.graha)).not.toContain("Rahu");
  });
});

describe("transits", () => {
  it("Sāḍe-sātī phases and ḍhaiyā", () => {
    expect(sadeSati(5, 4)).toMatchObject({ active: true, phase: 1, phaseName: "rising" });
    expect(sadeSati(5, 5)).toMatchObject({ active: true, phase: 2 });
    expect(sadeSati(5, 6)).toMatchObject({ active: true, phase: 3 });
    expect(sadeSati(5, 8)).toMatchObject({ active: false, dhaiya: "kantaka" });
    expect(sadeSati(5, 0)).toMatchObject({ active: false, dhaiya: "ashtama" });
  });
  it("running daśā tracks the natal ladder (3 levels)", () => {
    const k = kundali(new Date("1990-05-10T04:00:00Z"), DELHI, { dashaLevels: 3 });
    const when = new Date("2026-12-11T12:00:00Z");
    const r = runningDasha(k.dasha, when);
    expect(r.maha && r.antar && r.pratyantar).toBeTruthy();
    expect(r.maha!.start.getTime()).toBeLessThanOrEqual(when.getTime());
    expect(r.pratyantar!.end.getTime()).toBeGreaterThan(when.getTime());
    const t = transits(when, { chandraLagna: k.chandraLagna, lagnaRashi: k.lagna.rashi, dasha: k.dasha });
    expect(t.grahas).toHaveLength(9);
    expect(t.grahas.every((g) => g.fromLagna! >= 1 && g.fromMoon >= 1)).toBe(true);
  });
});

describe("kundaliAnalysis assembly", () => {
  it("time-known chart: everything present, consistent with the raw chart", () => {
    const k = kundali(new Date("2026-01-23T04:00:00Z"), DELHI);
    const a = kundaliAnalysis(k);
    expect(a.reference).toBe("lagna");
    expect(a.grahas).toHaveLength(9);
    expect(a.bhavas).toHaveLength(12);
    expect(a.ashtakavarga!.sarva.total).toBe(337);
    expect(a.bhavaChalit!.bhavas).toHaveLength(12);
    expect(a.charaKarakas).toHaveLength(8);
    // every house is lorded by exactly one of the seven grahas
    expect(a.grahas.flatMap((g) => g.lordOf).sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(a.profile.nakshatraLord).toBeTruthy();
    expect(a.doshas.mangal.fromLagna).not.toBeNull();
  });
  it("time-unknown chart: Moon reference, no aṣṭakavarga or chalit", () => {
    const k = moonKundali(new Date("2026-01-23T06:30:00Z"), DELHI);
    const a = kundaliAnalysis(k);
    expect(a.reference).toBe("moon");
    expect(a.referenceRashi).toBe(k.chandraLagna);
    expect(a.ashtakavarga).toBeNull();
    expect(a.bhavaChalit).toBeNull();
    expect(a.grahas.every((g) => g.chalitBhava === undefined)).toBe(true);
    expect(a.doshas.mangal.fromLagna).toBeNull();
  });
  it("birth profile reads the koota tables", () => {
    // Aśvinī (0), Meṣa: Ashwa yoni, Deva gaṇa, Ādi nāḍī, Kṣatriya varṇa.
    const p = janmaProfile({ janmaNakshatra: 0, janmaRashi: 0, janmaPada: 1, moon: { longitude: 5 } });
    expect(p).toMatchObject({ yoni: "Ashwa", gana: "Deva", nadi: "Adi", varna: "Kshatriya", vashya: "Chatushpada", tattva: "Agni", rashiLord: "Mars" });
  });
});
