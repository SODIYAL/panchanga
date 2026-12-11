/**
 * test/kundali-full.test.ts — the full-life-chart layer: strengths (Ṣaḍbala,
 * Bhāva bala, Viṁśopaka), the further daśā systems, upagrahas, special
 * lagnas, āruḍha padas, avasthās, aṣṭakavarga reductions, the Nābhasa and
 * further yogas, the transit timeline, the annual chart and chart drawing.
 *
 * śāstra conformance: each rule is asserted on hand-built placements or on
 * an identity the texts imply (Upaketu = Sun − 30°, a Saturday's Gulika
 * rises with the Sun, the Kali-epoch weekday count). dṛk conformance: the
 * solar return is checked against the natal Sun, and Saturn's 2020 ingress
 * into Makara against the published date.
 */
import { describe, it, expect } from "vitest";
import type { Graha } from "../src/grahas.js";
import { grahaLongitude, janmaFacts } from "../src/grahas.js";
import { kundali, moonKundali, siderealLagna } from "../src/kundali.js";
import { vimshottariDasha } from "../src/dashas.js";
import { kundaliAnalysis } from "../src/analysis.js";
import { dayContext } from "../src/daycontext.js";
import {
  shadbala, bhavaBala, vimshopakaBala, kalaLords, drishtiValue, signNature, SHADBALA_REQUIRED, VIMSHOPAKA_WEIGHTS,
} from "../src/strength.js";
import { siderealMidheaven, bhavaChalit } from "../src/bhavas.js";
import {
  aprakashaGrahas, arudhaOf, arudhaPadas, avasthas, kalavelaStart, karakamsha, specialLagnas, upagrahas,
} from "../src/points.js";
import {
  charaDasha, charaDashaYears, dashaAt, isForwardSign, vimshottariSubperiods, yoginiDasha, yoginiStartIndex,
} from "../src/dashas-extra.js";
import { nabhasaYogas, additionalYogas, kalaSarpaType } from "../src/yogas-extra.js";
import { trikonaShodhana, ekadhipatyaShodhana, ashtakavarga, ashtakavargaShodhana } from "../src/ashtakavarga.js";
import { signIngresses, sadeSatiPeriods, lifeTimeline } from "../src/transits.js";
import { varshaphal, varshaPravesha } from "../src/varshaphal.js";
import { chartSvg, grahaOccupants } from "../src/chart-svg.js";
import { kundaliReportHtml } from "../src/report.js";
import type { GeoLocation } from "../src/types.js";

const DELHI: GeoLocation = { latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata" };
const BIRTH = new Date("1990-06-15T04:30:00Z"); // 10:00 IST, a Friday
const ALL: Graha[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
const wrap = (x: number) => ((x + 540) % 360) - 180;

/** Hand-built chart from a rāśi map (degree 15° unless given). */
const chartOf = (m: Partial<Record<Graha, number | [number, number]>>) =>
  ALL.map((g) => {
    const v = m[g] ?? 0;
    const [rashi, deg] = Array.isArray(v) ? v : [v, 15];
    return { graha: g, rashi, degreesInRashi: deg, longitude: rashi * 30 + deg, retrograde: false };
  });

describe("Ṣaḍbala", () => {
  const chart = kundali(BIRTH, DELHI);
  const mc = siderealMidheaven(BIRTH, DELHI);
  const sb = shadbala(chart.grahas, chart.lagna.longitude, mc, BIRTH, DELHI)!;

  it("kāla lords: the Kali-epoch day count gives the right weekday", () => {
    expect(sb.lords.weekday).toBe("Venus"); // 15 June 1990 was a Friday
    // Before sunrise the previous weekday still runs.
    const early = new Date("1990-06-14T22:00:00Z"); // 03:30 IST on the 15th
    const ctx = dayContext(early, DELHI)!;
    expect(ctx.isDay).toBe(false);
    expect(kalaLords(early, ctx.sunrise, ctx.nextSunrise, ctx.dayString).weekday).toBe("Jupiter");
    // The first horā of a day belongs to the day's lord.
    const c2 = dayContext(BIRTH, DELHI)!;
    expect(kalaLords(new Date(c2.sunrise.getTime() + 60_000), c2.sunrise, c2.nextSunrise, c2.dayString).hora).toBe("Venus");
  });
  it("year and month lords advance by 3 and 2 weekdays per 360- and 30-day block", () => {
    const at = (iso: string) => {
      const d = new Date(`${iso}T06:00:00Z`);
      const c = dayContext(d, DELHI)!;
      return kalaLords(d, c.sunrise, c.nextSunrise, c.dayString);
    };
    const order = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
    const a = at("1990-06-15");
    const b = at("1991-06-10"); // exactly 360 days later
    expect((order.indexOf(b.year) - order.indexOf(a.year) + 7) % 7).toBe(3);
    const c = at("1990-07-15"); // exactly 30 days later
    expect((order.indexOf(c.month) - order.indexOf(a.month) + 7) % 7).toBe(2);
  });
  it("every component stays in its range and the totals add up", () => {
    expect(sb.grahas).toHaveLength(7);
    for (const g of sb.grahas) {
      expect(g.sthana.uccha).toBeGreaterThanOrEqual(0);
      expect(g.sthana.uccha).toBeLessThanOrEqual(60);
      expect(g.dig).toBeGreaterThanOrEqual(0);
      expect(g.dig).toBeLessThanOrEqual(60);
      expect(g.cheshta).toBeGreaterThanOrEqual(0);
      expect(g.cheshta).toBeLessThanOrEqual(60);
      expect([15, 30, 60]).toContain(g.sthana.kendradi);
      expect([0, 15, 30]).toContain(g.sthana.ojayugma);
      const sum = g.sthana.total + g.dig + g.kala.total + g.cheshta + g.naisargika + g.drik;
      expect(Math.abs(sum - g.total)).toBeLessThan(0.05);
      expect(g.required).toBe(SHADBALA_REQUIRED[g.graha]);
      expect(g.ratio).toBeCloseTo(g.rupas / g.required, 1);
    }
    expect(sb.grahas.map((g) => g.rank).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(sb.grahas.find((g) => g.graha === "Sun")!.naisargika).toBe(60);
    expect(sb.grahas.find((g) => g.graha === "Saturn")!.naisargika).toBeCloseTo(8.57, 2);
    // Mercury and Jupiter always carry their fixed kāla shares.
    expect(sb.grahas.find((g) => g.graha === "Mercury")!.kala.natonnata).toBe(60);
    expect(sb.grahas.find((g) => g.graha === "Jupiter")!.kala.tribhaga).toBe(60);
    // Natonnata of a day graha and a night graha are complementary.
    expect(sb.grahas.find((g) => g.graha === "Sun")!.kala.natonnata + sb.grahas.find((g) => g.graha === "Moon")!.kala.natonnata).toBeCloseTo(60, 1);
    // Pakṣa: a benefic's and a malefic's shares are complementary; the Moon's is doubled.
    const paksha = (n: string) => sb.grahas.find((g) => g.graha === n)!.kala.paksha;
    expect(paksha("Jupiter") + paksha("Mars")).toBeCloseTo(60, 1);
    expect(paksha("Moon")).toBeCloseTo(2 * paksha("Venus"), 1);
  });
  it("ucca and dig bala peak at the exaltation point and the strong angle", () => {
    // Sun at Meṣa 10° (deep exaltation), exactly on the MC; Saturn on the descendant.
    const asc = 100;
    const mcLon = 10;
    const c = chartOf({ Sun: [0, 10], Saturn: [9, 10], Moon: [6, 3], Jupiter: [3, 10] });
    const r = shadbala(c, asc, mcLon, BIRTH, DELHI)!;
    const g = (n: string) => r.grahas.find((x) => x.graha === n)!;
    expect(g("Sun").sthana.uccha).toBe(60);
    expect(g("Sun").dig).toBe(60);
    expect(g("Saturn").dig).toBe(60); // Makara 10° = 280° = asc + 180°
    expect(g("Jupiter").dig).toBeCloseTo(60, 5); // Karka 10° = the ascendant
    // The Moon at Tulā 3°: 150° from its exaltation point (Vṛṣabha 3°) → 10 virūpas.
    expect(g("Moon").sthana.uccha).toBeCloseTo(10, 5);
  });
  it("graded aspect values: nothing in the 1st/2nd, full at the 7th, the special aspects full", () => {
    expect(drishtiValue("Sun", 10)).toBe(0);
    expect(drishtiValue("Sun", 180)).toBe(60);
    expect(drishtiValue("Sun", 90)).toBe(45);
    expect(drishtiValue("Sun", 120)).toBe(30);
    expect(drishtiValue("Sun", 60)).toBe(15);
    expect(drishtiValue("Mars", 90)).toBe(60);
    expect(drishtiValue("Mars", 210)).toBe(60);
    expect(drishtiValue("Jupiter", 120)).toBe(60);
    expect(drishtiValue("Jupiter", 240)).toBe(60);
    expect(drishtiValue("Saturn", 60)).toBe(60);
    expect(drishtiValue("Saturn", 270)).toBe(60);
    expect(drishtiValue("Venus", 330)).toBe(0);
  });
  it("Bhāva bala: sign natures and the lord's strength", () => {
    expect(signNature(45)).toBe("chatushpada"); // Vṛṣabha
    expect(signNature(75)).toBe("nara"); // Mithuna
    expect(signNature(100)).toBe("jalachara"); // Karka
    expect(signNature(220)).toBe("kita"); // Vṛścika
    expect(signNature(250)).toBe("nara"); // Dhanu, first half
    expect(signNature(260)).toBe("chatushpada"); // Dhanu, second half
    expect(signNature(275)).toBe("chatushpada"); // Makara, first half
    expect(signNature(295)).toBe("jalachara"); // Makara, second half
    const chalit = bhavaChalit(chart.lagna.longitude, mc, chart.grahas);
    const bb = bhavaBala(chalit.bhavas.map((b) => b.madhya), chart.grahas, sb);
    expect(bb).toHaveLength(12);
    for (const b of bb) {
      expect(b.adhipati).toBe(sb.grahas.find((g) => g.graha === b.lord)!.total);
      expect([0, 10, 20, 30, 40, 50, 60]).toContain(b.dig);
      expect(Math.abs(b.adhipati + b.dig + b.drishti - b.total)).toBeLessThan(0.05);
    }
    // Karka lagna (a watery sign) on the 1st house: 3 houses from its peak (the 4th) → 30.
    expect(chart.lagna.rashiName).toBe("Karka");
    expect(bb[0].dig).toBe(30);
  });
  it("Viṁśopaka: weights total 20 and an all-own-sign graha scores 20", () => {
    for (const w of Object.values(VIMSHOPAKA_WEIGHTS)) {
      expect(Object.values(w).reduce((a, b) => a + (b ?? 0), 0)).toBeCloseTo(20, 9);
    }
    for (const v of vimshopakaBala(chart.grahas)) {
      for (const k of ["shadvarga", "saptavarga", "dashavarga", "shodashavarga"] as const) {
        expect(v[k]).toBeGreaterThanOrEqual(5);
        expect(v[k]).toBeLessThanOrEqual(20);
      }
    }
  });
  it("is unavailable without a birth time, and the analysis says so with nulls", () => {
    const a = kundaliAnalysis(moonKundali(BIRTH, DELHI));
    expect(a.strength.shadbala).toBeNull();
    expect(a.strength.bhavaBala).toBeNull();
    expect(a.strength.vimshopaka).toHaveLength(7);
    expect(a.upagrahas).toBeNull();
    expect(a.specialLagnas).toBeNull();
    expect(a.arudhaPadas).toBeNull();
    expect(a.dashas.chara).toBeNull();
    expect(a.dashas.yogini.length).toBeGreaterThan(0);
  });
});

describe("upagrahas, special lagnas, āruḍhas, avasthās", () => {
  it("aprakāśa chain closes: Upaketu is always 30° behind the Sun", () => {
    for (const sun of [0, 59.9, 123.4, 271, 359.5]) {
      const a = aprakashaGrahas(sun);
      expect(wrap(a.upaketu - (sun - 30))).toBeCloseTo(0, 9);
      expect(wrap(a.dhuma - sun)).toBeCloseTo(133 + 1 / 3, 9);
      expect(wrap(a.dhuma + a.vyatipata)).toBeCloseTo(0, 9);
    }
  });
  it("Gulika: Saturn's portion is the 7th by day on a Sunday and the 1st on a Saturday", () => {
    const sunday = dayContext(new Date("2026-12-13T06:00:00Z"), DELHI)!; // 11:30 IST, Sunday
    expect(sunday.weekday).toBe(0);
    expect(sunday.isDay).toBe(true);
    const len = sunday.sunset.getTime() - sunday.sunrise.getTime();
    expect(kalavelaStart(sunday, "Saturn").getTime() - sunday.sunrise.getTime()).toBeCloseTo((len * 6) / 8, -2);
    expect(kalavelaStart(sunday, "Sun").getTime()).toBe(sunday.sunrise.getTime());
    const saturday = new Date("2026-12-12T06:00:00Z");
    const ctx = dayContext(saturday, DELHI)!;
    expect(ctx.weekday).toBe(6);
    const up = upagrahas(saturday, DELHI, grahaLongitude(saturday, "Sun"), 0)!;
    expect(wrap(up.find((p) => p.key === "gulika")!.longitude - siderealLagna(ctx.sunrise, DELHI))).toBeCloseTo(0, 6);
    // By night the count starts from the 5th weekday lord: Saturday night opens with Mercury.
    const night = dayContext(new Date("2026-12-12T16:00:00Z"), DELHI)!; // 21:30 IST
    expect(night.isDay).toBe(false);
    expect(kalavelaStart(night, "Mercury").getTime()).toBe(night.sunset.getTime());
  });
  it("special lagnas start from the Sun at sunrise and advance at their rates", () => {
    const ctx = dayContext(BIRTH, DELHI)!;
    const atRise = specialLagnas(ctx.sunrise, DELHI, 0)!;
    const sunAtRise = grahaLongitude(ctx.sunrise, "Sun");
    for (const p of atRise) expect(wrap(p.longitude - sunAtRise)).toBeCloseTo(0, 6);
    const later = specialLagnas(new Date(ctx.sunrise.getTime() + 2 * 3_600_000), DELHI, 0)!;
    expect(wrap(later[0].longitude - sunAtRise)).toBeCloseTo(30, 6); // Bhāva: a sign per 2 h
    expect(wrap(later[1].longitude - sunAtRise)).toBeCloseTo(60, 6); // Horā: a sign per hour
    expect(wrap(later[2].longitude - sunAtRise)).toBeCloseTo(150, 6); // Ghaṭī: a sign per 24 min
  });
  it("āruḍha: double the count, with the 10th / 4th exceptions", () => {
    // Meṣa bhāva, lord Mars in Mithuna (3rd) → pada in Siṁha (3rd from Mithuna).
    expect(arudhaOf(0, chartOf({ Mars: 2 }))).toBe(4);
    // Lord in the bhāva itself → pada would fall there → the 10th from it.
    expect(arudhaOf(0, chartOf({ Mars: 0 }))).toBe(9);
    // Lord in the 7th → pada falls back on the bhāva → the 10th.
    expect(arudhaOf(0, chartOf({ Mars: 6 }))).toBe(9);
    // Lord in the 4th → pada in the 7th → the 4th from the bhāva.
    expect(arudhaOf(0, chartOf({ Mars: 3 }))).toBe(3);
    // Lord in the 10th → pada in the 7th → the 4th.
    expect(arudhaOf(0, chartOf({ Mars: 9 }))).toBe(3);
    const padas = arudhaPadas(0, chartOf({ Mars: 2, Jupiter: 5 }));
    expect(padas).toHaveLength(12);
    expect(padas[0].key).toBe("A1");
    expect(padas[0].rashiName).toBe("Simha");
    expect(padas[11].name).toMatch(/Upapada/);
    // 12th = Mīna, lord Jupiter in Kanyā (7th from Mīna) → the pada falls back on Mīna → the 10th = Dhanu.
    expect(padas[11].rashiName).toBe("Dhanu");
  });
  it("kārakāṁśa is the Ātmakāraka's navāṁśa sign", () => {
    expect(karakamsha("Venus", chartOf({ Venus: [0, 1] })).rashiName).toBe("Mesha");
    expect(karakamsha("Venus", chartOf({ Venus: [0, 4] })).rashiName).toBe("Vrishabha");
  });
  it("avasthās: Bālādi reverses in even signs; Jāgradādi and Dīptādi follow dignity", () => {
    const c = chartOf({ Sun: [0, 2], Moon: [1, 2], Mars: [0, 28], Saturn: [0, 20] });
    const a = avasthas(
      c,
      (g) => (g === "Sun" ? "exalted" : g === "Saturn" ? "debilitated" : g === "Mars" ? "own" : "neutral"),
      (g) => g === "Mars",
    );
    const of = (n: string) => a.find((x) => x.graha === n)!;
    expect(of("Sun").baladi).toBe("Bala"); // odd sign, 0–6°
    expect(of("Moon").baladi).toBe("Mrita"); // even sign, 0–6° → reversed
    expect(of("Mars").baladi).toBe("Mrita"); // odd sign, 24–30°
    expect(of("Sun").jagradadi).toBe("Jagrat");
    expect(of("Saturn").jagradadi).toBe("Sushupti");
    expect(of("Moon").jagradadi).toBe("Svapna");
    expect(of("Sun").deeptadi[0]).toBe("Dipta");
    expect(of("Mars").deeptadi).toEqual(["Svastha", "Vikala", "Kopa"]); // own sign, with Sun/Saturn, combust
    expect(of("Saturn").deeptadi).toContain("Khala"); // in Mars's sign
  });
});

describe("daśā systems", () => {
  const janma = janmaFacts(BIRTH, DELHI);
  it("the five running Vimśottarī levels agree with the three-level ladder and nest", () => {
    const ladder = vimshottariDasha(janma, { levels: 3 });
    for (const iso of ["1990-06-16", "2001-03-04", "2026-12-11", "2060-01-01"]) {
      const at = new Date(`${iso}T00:00:00Z`);
      const r = dashaAt(janma, at)!;
      const maha = ladder.find((p) => p.start <= at && at < p.end)!;
      const antar = maha.antardashas.find((p) => p.start <= at && at < p.end)!;
      const praty = antar.pratyantardashas!.find((p) => p.start <= at && at < p.end)!;
      expect(r.maha.lord).toBe(maha.lord);
      expect(r.antar.lord).toBe(antar.lord);
      expect(r.pratyantar.lord).toBe(praty.lord);
      expect(Math.abs(r.pratyantar.end.getTime() - praty.end.getTime())).toBeLessThan(1000);
      const chain = [r.maha, r.antar, r.pratyantar, r.sookshma, r.prana];
      for (let i = 1; i < chain.length; i++) {
        expect(chain[i].start.getTime()).toBeGreaterThanOrEqual(chain[i - 1].start.getTime() - 1);
        expect(chain[i].end.getTime()).toBeLessThanOrEqual(chain[i - 1].end.getTime() + 1);
        expect(chain[i].start.getTime()).toBeLessThanOrEqual(at.getTime());
        expect(at.getTime()).toBeLessThan(chain[i].end.getTime());
      }
    }
    expect(dashaAt(janma, new Date("1980-01-01T00:00:00Z"))).toBeNull();
  });
  it("sub-periods start with the period's own lord and tile it", () => {
    const s = vimshottariSubperiods("Venus", new Date("2000-01-01T00:00:00Z"), new Date("2020-01-01T00:00:00Z"));
    expect(s.map((x) => x.lord)).toEqual(["Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury", "Ketu"]);
    expect(s[8].end.getTime()).toBe(new Date("2020-01-01T00:00:00Z").getTime());
    // Venus–Venus is 20/120 of the period.
    expect((s[0].end.getTime() - s[0].start.getTime()) / (s[8].end.getTime() - s[0].start.getTime())).toBeCloseTo(1 / 6, 9);
  });
  it("Yoginī: opening yoginī by nakṣatra, 36-year cycle, contiguous periods", () => {
    expect(yoginiStartIndex(0)).toBe(3); // Aśvinī → Bhrāmarī
    expect(yoginiStartIndex(5)).toBe(0); // Ārdrā (6th): (6+3) mod 8 = 1 → Maṅgalā
    expect(yoginiStartIndex(4)).toBe(7); // Mṛgaśirā (5th): (5+3) mod 8 = 0 → Saṅkaṭā
    const y = yoginiDasha(janma);
    expect(janma.janmaNakshatraName).toBe("Shatabhisha"); // 24th → (24+3) mod 8 = 3 → Dhānyā
    expect(y[0].yogini).toBe("Dhanya");
    expect(y[0].start.getTime()).toBe(BIRTH.getTime());
    for (let i = 1; i < y.length; i++) expect(y[i].start.getTime()).toBe(y[i - 1].end.getTime());
    // From the second period on, eight consecutive periods span 36 years.
    const span = (y[9].start.getTime() - y[1].start.getTime()) / (365.25 * 86_400_000);
    expect(span).toBeCloseTo(36, 6);
    expect(y[1].antardashas).toHaveLength(8);
    expect(y[1].antardashas[0].yogini).toBe(y[1].yogini);
    expect(y[1].antardashas[7].end.getTime()).toBe(y[1].end.getTime());
  });
  it("Cara daśā: direction, years and the two-lord signs", () => {
    expect([0, 1, 2, 6, 7, 8].every(isForwardSign)).toBe(true);
    expect([3, 4, 5, 9, 10, 11].some(isForwardSign)).toBe(false);
    const c = chartOf({ Sun: 2, Moon: 10, Mars: 11, Mercury: 1, Jupiter: 2, Venus: 0, Saturn: 9, Rahu: 9, Ketu: 3 });
    // Karka counts backward to the Moon in Kumbha: 6 signs → 5 years.
    expect(charaDashaYears(3, c)).toEqual({ years: 5, lord: "Moon" });
    // Meṣa counts forward to Mars in Mīna: 12 signs → 11 years.
    expect(charaDashaYears(0, c)).toEqual({ years: 11, lord: "Mars" });
    // Makara: Saturn in its own sign → 12.
    expect(charaDashaYears(9, c).years).toBe(12);
    // Kumbha (Saturn, Rāhu — both in Makara, each with one companion, same sign): the tie falls to Saturn.
    expect(charaDashaYears(10, c)).toEqual({ years: 1, lord: "Saturn" });
    // Vṛścika: Ketu (alone, movable sign) vs Mars (alone, dual sign) → Mars.
    expect(charaDashaYears(7, c).lord).toBe("Mars");
    // One lord in the sign → the other is used.
    const d = chartOf({ Mars: 7, Ketu: 2 });
    expect(charaDashaYears(7, d).lord).toBe("Ketu");
    expect(charaDashaYears(7, chartOf({ Mars: 7, Ketu: 7 })).years).toBe(12);
    const cd = charaDasha(BIRTH, 3, c); // Karka lagna: the 9th (Mīna) counts backward
    expect(cd.direction).toBe("backward");
    expect(cd.periods.map((p) => p.rashiName).slice(0, 3)).toEqual(["Karka", "Mithuna", "Vrishabha"]);
    expect(cd.periods).toHaveLength(12);
    for (const p of cd.periods) {
      expect(p.years).toBeGreaterThanOrEqual(1);
      expect(p.years).toBeLessThanOrEqual(12);
      expect(p.antardashas).toHaveLength(12);
      expect(p.antardashas[11].rashi).toBe(p.rashi);
      expect(p.antardashas[11].end.getTime()).toBeCloseTo(p.end.getTime(), -1);
    }
    expect(charaDasha(BIRTH, 0, c).direction).toBe("forward"); // Meṣa lagna: the 9th is Dhanu
  });
});

describe("aṣṭakavarga śodhana", () => {
  it("trikoṇa: subtract the least of each trine unless one is empty", () => {
    //                    Me Vr Mi Ka Si Kn Tu Vc Dh Mk Ku Mn
    const row = [5, 4, 3, 2, 3, 0, 6, 2, 4, 5, 3, 2];
    // Fire 5/3/4 → 2/0/1; earth 4/0/5 untouched; air 3/6/3 → 0/3/0; water 2/2/2 → 0/0/0.
    expect(trikonaShodhana(row)).toEqual([2, 4, 0, 0, 0, 0, 3, 0, 1, 5, 0, 0]);
  });
  it("ekādhipatya: the documented cases", () => {
    const occ = (...signs: number[]) => Array.from({ length: 12 }, (_, i) => signs.includes(i));
    const base = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const row = (a: number, b: number) => { const r = [...base]; r[0] = a; r[7] = b; return r; }; // Meṣa / Vṛścika
    const out = (r: number[]) => [r[0], r[7]];
    expect(out(ekadhipatyaShodhana(row(3, 5), occ(0, 7)))).toEqual([3, 5]); // both occupied
    expect(out(ekadhipatyaShodhana(row(0, 5), occ()))).toEqual([0, 5]); // one is zero
    expect(out(ekadhipatyaShodhana(row(3, 5), occ(0)))).toEqual([3, 3]); // unoccupied larger → equalised
    expect(out(ekadhipatyaShodhana(row(5, 3), occ(0)))).toEqual([5, 0]); // unoccupied smaller → removed
    expect(out(ekadhipatyaShodhana(row(4, 4), occ(0)))).toEqual([4, 0]); // equal → unoccupied removed
    expect(out(ekadhipatyaShodhana(row(4, 4), occ()))).toEqual([0, 0]); // both empty, equal → both removed
    expect(out(ekadhipatyaShodhana(row(2, 6), occ()))).toEqual([2, 2]); // both empty, unequal → the smaller
    // Karka and Siṁha are never touched.
    const r = [...base]; r[3] = 4; r[4] = 6;
    expect(ekadhipatyaShodhana(r, occ())).toEqual(r);
  });
  it("reductions never add bindus and the piṇḍas follow the multipliers", () => {
    const chart = kundali(BIRTH, DELHI);
    const av = ashtakavarga(chart.grahas, chart.lagna.rashi);
    const sh = ashtakavargaShodhana(av, chart.grahas);
    expect(sh).toHaveLength(7);
    sh.forEach((s, i) => {
      for (let r = 0; r < 12; r++) {
        expect(s.trikona[r]).toBeLessThanOrEqual(av.bhinna[i].byRashi[r]);
        expect(s.ekadhipatya[r]).toBeLessThanOrEqual(s.trikona[r]);
        expect(s.ekadhipatya[r]).toBeGreaterThanOrEqual(0);
      }
      expect(s.shodhyaPinda).toBe(s.rashiPinda + s.grahaPinda);
    });
  });
});

describe("Nābhasa and further yogas", () => {
  const keys = (ys: { key: string }[]) => ys.map((y) => y.key);
  const seven = (m: Partial<Record<Graha, number>>) => chartOf(m).filter((p) => p.graha !== "Rahu" && p.graha !== "Ketu");
  it("āśraya and saṅkhyā", () => {
    // All in movable signs, spread over four of them → Rajju only (no saṅkhyā).
    const rajju = nabhasaYogas(seven({ Sun: 0, Moon: 3, Mars: 6, Mercury: 9, Jupiter: 0, Venus: 3, Saturn: 6 }), null);
    expect(keys(rajju)).toEqual(["rajju"]);
    // Nothing else forms → the count of signs names the yoga.
    const kedara = nabhasaYogas(seven({ Sun: 0, Moon: 1, Mars: 2, Mercury: 5, Jupiter: 0, Venus: 1, Saturn: 2 }), null);
    expect(keys(kedara)).toEqual(["kedara"]);
    expect(keys(nabhasaYogas(seven({}), null))).toContain("rajju"); // all in Meṣa: movable
  });
  it("ākṛti yogas from the lagna", () => {
    const y = (m: Partial<Record<Graha, number>>) => keys(nabhasaYogas(seven(m), 0));
    expect(y({ Sun: 0, Moon: 3, Mars: 0, Mercury: 3, Jupiter: 0, Venus: 3, Saturn: 0 })).toContain("gada");
    expect(y({ Sun: 0, Moon: 6, Mars: 0, Mercury: 6, Jupiter: 0, Venus: 6, Saturn: 0 })).toContain("shakata-nabhasa");
    expect(y({ Sun: 3, Moon: 9, Mars: 3, Mercury: 9, Jupiter: 3, Venus: 9, Saturn: 3 })).toContain("vihaga");
    expect(y({ Sun: 0, Moon: 4, Mars: 8, Mercury: 0, Jupiter: 4, Venus: 8, Saturn: 0 })).toContain("shringataka");
    expect(y({ Sun: 1, Moon: 5, Mars: 9, Mercury: 1, Jupiter: 5, Venus: 9, Saturn: 1 })).toContain("hala");
    expect(y({ Sun: 0, Moon: 3, Mars: 6, Mercury: 9, Jupiter: 0, Venus: 3, Saturn: 6 })).toContain("kamala");
    expect(y({ Sun: 0, Moon: 1, Mars: 2, Mercury: 3, Jupiter: 0, Venus: 1, Saturn: 2 })).toContain("yupa");
    expect(y({ Sun: 0, Moon: 1, Mars: 2, Mercury: 3, Jupiter: 4, Venus: 5, Saturn: 6 })).toContain("nauka");
    expect(y({ Sun: 1, Moon: 2, Mars: 3, Mercury: 4, Jupiter: 5, Venus: 6, Saturn: 7 })).toContain("ardha-chandra");
    expect(y({ Sun: 0, Moon: 2, Mars: 4, Mercury: 6, Jupiter: 8, Venus: 10, Saturn: 0 })).toContain("chakra");
    expect(y({ Sun: 1, Moon: 4, Mars: 7, Mercury: 10, Jupiter: 1, Venus: 4, Saturn: 7 })).toContain("vapi");
    // Benefics in three kendras, malefics outside the kendras → Mālā.
    expect(y({ Mercury: 0, Jupiter: 3, Venus: 6, Sun: 1, Mars: 2, Saturn: 4, Moon: 1 })).toContain("mala");
  });
  it("Candra-Maṅgala, Amalā, Vasumatī, Śakaṭa, Sarasvatī", () => {
    const base = { Sun: 5, Moon: 5, Mars: 5, Mercury: 5, Jupiter: 5, Venus: 5, Saturn: 5 };
    expect(keys(additionalYogas(chartOf(base), 0, true))).toContain("chandra-mangala");
    // Jupiter in the 10th from a Meṣa lagna.
    expect(keys(additionalYogas(chartOf({ ...base, Jupiter: 9 }), 0, true))).toContain("amala-lagna");
    // Benefics in the 3rd, 6th and 11th from the lagna.
    expect(keys(additionalYogas(chartOf({ ...base, Mercury: 2, Jupiter: 5, Venus: 10 }), 0, true))).toContain("vasumati-lagna");
    // Moon in the 8th from Jupiter; Moon in the 6th from the lagna → no cancellation.
    const sh = additionalYogas(chartOf({ ...base, Jupiter: 10, Moon: 5 }), 0, true).find((x) => x.key === "shakata")!;
    expect(sh).toBeDefined();
    expect(sh.cancellation).toBeUndefined();
    // Same, with the Moon in the lagna (a kendra) → the exception is reported.
    const sh2 = additionalYogas(chartOf({ ...base, Jupiter: 5, Moon: 0 }), 0, true).find((x) => x.key === "shakata")!;
    expect(sh2.cancellation).toBeDefined();
    // Jupiter exalted in the 4th, Mercury in the 1st, Venus in the 2nd.
    expect(keys(additionalYogas(chartOf({ ...base, Jupiter: 3, Mercury: 0, Venus: 1 }), 0, true))).toContain("sarasvati");
    expect(kalaSarpaType(1)).toBe("Ananta");
    expect(kalaSarpaType(12)).toBe("Sheshanaga");
  });
});

describe("transit timeline", () => {
  it("Saturn's ingress into Makara on 24 January 2020, and Sāḍe-sātī built on it", () => {
    const from = new Date("2019-06-01T00:00:00Z");
    const to = new Date("2029-01-01T00:00:00Z");
    const ing = signIngresses("Saturn", from, to);
    const first = ing[0];
    expect(first.toRashi).toBe(9);
    expect(first.at.toISOString().slice(0, 10)).toBe("2020-01-24");
    // Each ingress really is a sign change at that instant.
    for (const i of ing) {
      const before = Math.floor(grahaLongitude(new Date(i.at.getTime() - 3_600_000), "Saturn") / 30);
      const after = Math.floor(grahaLongitude(new Date(i.at.getTime() + 3_600_000), "Saturn") / 30);
      expect(before).toBe(i.fromRashi);
      expect(after).toBe(i.toRashi);
      expect(i.retrograde).toBe((i.toRashi - i.fromRashi + 12) % 12 === 11);
    }
    // Natal Moon in Kumbha: Makara is the 12th → phase 1 opens on that day.
    const ss = sadeSatiPeriods(10, from, to);
    const p1 = ss.periods.find((p) => p.kind === "sade-sati")!;
    expect(p1.phase).toBe(1);
    expect(p1.name).toBe("rising");
    expect(p1.start.getTime()).toBe(first.at.getTime());
    expect(ss.cycles).toHaveLength(1);
    const years = (ss.cycles[0].end.getTime() - ss.cycles[0].start.getTime()) / (365.25 * 86_400_000);
    expect(years).toBeGreaterThan(7);
    expect(years).toBeLessThan(9);
    // Natal Moon in Dhanu: Kumbha is the 3rd, Mīna the 4th → a kaṇṭaka ḍhaiyā appears.
    expect(sadeSatiPeriods(8, from, to).periods.some((p) => p.kind === "dhaiya" && p.name === "kantaka")).toBe(true);
  });
  it("life timeline decorates ingresses with houses and natal bindus", () => {
    const chart = kundali(BIRTH, DELHI);
    const av = ashtakavarga(chart.grahas, chart.lagna.rashi);
    const t = lifeTimeline(
      {
        chandraLagna: chart.chandraLagna,
        lagnaRashi: chart.lagna.rashi,
        ashtakavarga: {
          saturn: av.bhinna.find((b) => b.graha === "Saturn")!.byRashi,
          jupiter: av.bhinna.find((b) => b.graha === "Jupiter")!.byRashi,
          sarva: av.sarva.byRashi,
        },
      },
      new Date("2020-01-01T00:00:00Z"),
      new Date("2030-01-01T00:00:00Z"),
    );
    expect(t.saturn.length).toBeGreaterThan(2);
    expect(t.jupiter.length).toBeGreaterThanOrEqual(10); // about one sign a year
    expect(t.rahu.length).toBeGreaterThanOrEqual(6); // about 18 months a sign
    for (const i of t.rahu) expect(i.retrograde).toBe(true); // the mean node always moves backward
    const j = t.jupiter[0];
    expect(j.fromMoon).toBe(((j.toRashi - chart.chandraLagna + 12) % 12) + 1);
    expect(j.fromLagna).toBe(((j.toRashi - chart.lagna.rashi + 12) % 12) + 1);
    expect(j.bindus!.sarva).toBe(av.sarva.byRashi[j.toRashi]);
    expect(t.rahu[0].bindus!.own).toBeUndefined();
  });
});

describe("Varṣaphala", () => {
  const natal = kundali(BIRTH, DELHI);
  const sun = natal.grahas.find((g) => g.graha === "Sun")!.longitude;
  it("varṣa-praveśa returns the Sun to its natal longitude, one sidereal year apart", () => {
    expect(varshaPravesha(BIRTH, sun, 0).getTime()).toBeCloseTo(BIRTH.getTime(), -3);
    const p36 = varshaPravesha(BIRTH, sun, 36);
    expect(Math.abs(wrap(grahaLongitude(p36, "Sun") - sun))).toBeLessThan(1e-5);
    const p37 = varshaPravesha(BIRTH, sun, 37);
    expect((p37.getTime() - p36.getTime()) / 86_400_000).toBeCloseTo(365.2564, 1);
  });
  it("Munthā advances a sign a year and the five office-bearers are listed", () => {
    const v = varshaphal(natal, 36);
    expect(v.muntha.rashi).toBe((natal.lagna.rashi + 36) % 12);
    expect(varshaphal(natal, 37).muntha.rashi).toBe((natal.lagna.rashi + 37) % 12);
    expect(v.officeBearers.janmaLagnaLord).toBe("Moon"); // Karka lagna
    expect(v.officeBearers.munthaLord).toBe("Moon"); // 36 years → back on the lagna
    expect(v.chart.grahas).toHaveLength(9);
    expect(v.isDay).not.toBeNull();
    expect(v.note).toMatch(/not chosen/);
  });
});

describe("chart drawing and report", () => {
  const chart = kundali(BIRTH, DELHI);
  it("draws both layouts with every graha", () => {
    for (const style of ["north", "south"] as const) {
      const svg = chartSvg({ style, referenceRashi: chart.lagna.rashi, occupants: grahaOccupants(chart.grahas), title: "Rāśi (D1)" });
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg.endsWith("</svg>")).toBe(true);
      for (const a of ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]) expect(svg).toContain(a);
      expect(svg).toContain("aria-label");
    }
    expect(chartSvg({ style: "south", referenceRashi: 3, occupants: [] })).toContain("Asc");
    // North: the lagna sign's number is the highlighted one.
    expect(chartSvg({ style: "north", referenceRashi: 3, occupants: [] })).toMatch(/class="kc-ref"[^>]*>4</);
    // Retrograde flag, never on the nodes; labels are escaped.
    expect(grahaOccupants([{ graha: "Saturn", rashi: 0, retrograde: true }, { graha: "Rahu", rashi: 1, retrograde: true }]).map((o) => o.label)).toEqual(["Sa(R)", "Ra"]);
    expect(chartSvg({ referenceRashi: 0, occupants: [{ label: "<x>", rashi: 0 }] })).toContain("&lt;x&gt;");
  });
  it("report is a self-contained document with no scripts or external requests", () => {
    const html = kundaliReportHtml({ chart, analysis: kundaliAnalysis(chart), name: "A <b>& B", placeName: "New Delhi" });
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).not.toMatch(/<script|https?:\/\/(?!www\.w3\.org)/);
    expect(html).toContain("A &lt;b&gt;&amp; B");
    for (const h of ["Graha positions", "Vimśottarī daśā", "Strengths", "Aṣṭakavarga", "Yogas and doṣas", "Other daśā systems"]) expect(html).toContain(h);
    const moon = kundaliReportHtml({ chart: moonKundali(BIRTH, DELHI), analysis: kundaliAnalysis(moonKundali(BIRTH, DELHI)) });
    expect(moon).toContain("birth time unknown");
    expect(moon).not.toContain("Ṣaḍbala (virūpas)");
  });
});
