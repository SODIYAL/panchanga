/**
 * test/api-kundali.test.ts — the /api/kundali endpoint. Like api.test.ts,
 * requires `npm run build` first (imports the bundled api-engine).
 */
import { describe, it, expect } from "vitest";
import { handle, type Query } from "../api/_lib.js";

const NOW = { today: "2026-06-25", year: 2026 };
const call = (q: Query = {}) => handle("/api/kundali", q, NOW);

describe("api /kundali", () => {
  it("returns a full chart for dob+tob+place", () => {
    const r = call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi" });
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(b.input.timeUnknown).toBe(false);
    expect(b.kundali.lagna.rashiName).toBe("Kumbha"); // 09:30 IST New Delhi
    expect(b.kundali.lagna.window.enteredAt).toBeTruthy();
    expect(b.kundali.grahas).toHaveLength(9);
    expect(b.kundali.janma.janmaNakshatraName).toBe("Purva Bhadrapada");
    expect(b.kundali.dasha).toHaveLength(9);
    expect(b.kundali.dasha[0].lord).toBe("Jupiter");
    expect(b.kundali.node).toBe("mean");
    expect(b.kundali.ayanamsha).toBeGreaterThan(24);
    expect(r.cacheSeconds).toBe(31_536_000);
  });

  it("unknown birth time → Moon-chart mode with an explicit note", () => {
    const r = call({ dob: "2026-01-23", place: "new-delhi" });
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(b.input.timeUnknown).toBe(true);
    expect(b.kundali.timeUnknown).toBe(true);
    expect(b.kundali.lagna).toBeUndefined();
    expect(b.note).toContain("Moon-chart");
    expect(b.kundali.grahas.find((g: any) => g.graha === "Moon").bhava).toBe(1);
  });

  it("node=true switches the Rāhu model", () => {
    const mean = (call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi" }).body as any)
      .kundali.grahas.find((g: any) => g.graha === "Rahu");
    const tru = (call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi", node: "true" }).body as any)
      .kundali.grahas.find((g: any) => g.graha === "Rahu");
    expect(mean.longitude).not.toBeCloseTo(tru.longitude, 4);
  });

  it("REGRESSION: far-east zones (UTC+13/+14) chart the given birth date, not the next day", () => {
    // The old noon-UTC-anchored construction resolved the birth to dob+1 in
    // any zone ahead of UTC+12 (noon UTC is already past local midnight of
    // the next day there) — a whole-day error: the Moon moves ~13°/day.
    const r = call({ dob: "2000-06-15", tob: "12:00", lat: "1.87", lng: "-157.4", tz: "Pacific/Kiritimati" });
    expect(r.status).toBe(200);
    const b = r.body as any;
    // 12:00 local in UTC+14 = 22:00 UTC the previous civil day.
    expect(new Date(b.kundali.birth).toISOString()).toBe("2000-06-14T22:00:00.000Z");
  });

  it("REGRESSION: spring-forward day births use the post-transition offset", () => {
    // New York 2021-03-14 (02:00 EST → 03:00 EDT): 07:00 EDT = 11:00 UTC.
    // The old midnight-plus-minutes arithmetic produced 12:00 UTC (08:00
    // local) — an hour late, ~15° of lagna.
    const r = call({ dob: "2021-03-14", tob: "07:00", place: "new-york" });
    expect(r.status).toBe(200);
    expect(new Date((r.body as any).kundali.birth).toISOString()).toBe("2021-03-14T11:00:00.000Z");
  });

  it("validates inputs: bad dob / tob / node / polar latitude", () => {
    expect(call({ dob: "23-01-2026", place: "new-delhi" }).status).toBe(400);
    expect(call({ dob: "2026-01-23", tob: "9:30am", place: "new-delhi" }).status).toBe(400);
    expect(call({ dob: "2026-01-23", node: "osculating", place: "new-delhi" }).status).toBe(400);
    const polar = call({ dob: "2026-01-23", tob: "09:30", lat: "70", lng: "20", tz: "Europe/Oslo" });
    expect(polar.status).toBe(400);
    expect((polar.body as any).error).toContain("lagna");
  });
});

describe("api /guna-milan", () => {
  const base = {
    groomDob: "1996-08-15", groomTob: "09:15", groomPlace: "new-delhi",
    brideDob: "1998-12-03", brideTob: "19:50", bridePlace: "mumbai",
  };

  it("returns the full breakdown + manglik comparison when both times known", () => {
    const r = handle("/api/guna-milan", base, NOW);
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(b.gunaMilan.kootas).toHaveLength(8);
    expect(b.gunaMilan.total).toBeGreaterThanOrEqual(0);
    expect(b.gunaMilan.total).toBeLessThanOrEqual(36);
    expect(b.gunaMilan.disclaimer).toBeTruthy();
    expect(b.manglik).not.toBeNull();
    expect(b.manglik.groom.fromLagna).not.toBeNull();
    expect(b.warnings).toHaveLength(0);
  });

  it("unknown birth time → warning, no manglik lagna reference", () => {
    const { brideTob, ...rest } = base;
    const r = handle("/api/guna-milan", rest, NOW);
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(b.warnings.some((w: string) => w.includes("bride"))).toBe(true);
    expect(b.manglik).toBeNull(); // needs both lagnas
  });

  it("validates per-party inputs", () => {
    expect(handle("/api/guna-milan", { ...base, brideDob: "bad" }, NOW).status).toBe(400);
    const { groomPlace, ...noLoc } = base;
    expect(handle("/api/guna-milan", noLoc, NOW).status).toBe(400);
  });
});

describe("api hardening", () => {
  it("every routed endpoint has a matching Vercel adapter file (api/<route>.ts)", async () => {
    // The core routes by path segment, but Vercel only serves api/<name>.ts
    // files — a route without its adapter 404s in production while passing
    // every handle()-level test. This guard makes that impossible to ship.
    const { readdirSync } = await import("node:fs");
    const adapters = new Set(readdirSync("api").filter((f) => f.endsWith(".ts") && !f.startsWith("_")).map((f) => f.replace(/\.ts$/, "")));
    for (const route of ["panchanga", "festivals", "eclipses", "kundali", "guna-milan", "calendar", "places", "index"]) {
      expect(adapters.has(route), `missing api/${route}.ts adapter`).toBe(true);
    }
  });

  it("birth time on a DST spring-forward day resolves to the correct wall clock", () => {
    // 2026-03-08, America/Denver springs forward at 02:00 → 03:00. A naive
    // midnight+minutes conversion lands 09:30 births one hour off (15° of lagna).
    const r = call({ dob: "2026-03-08", tob: "09:30", lat: "39.74", lng: "-104.99", tz: "America/Denver" });
    expect(r.status).toBe(200);
    const birth = new Date((r.body as any).kundali.birth);
    const shown = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", hour: "2-digit", minute: "2-digit", hour12: false }).format(birth);
    expect(shown).toBe("09:30");
  });

  it("birth time on a fall-back day also resolves correctly", () => {
    const r = call({ dob: "2026-11-01", tob: "09:30", lat: "39.74", lng: "-104.99", tz: "America/Denver" });
    const birth = new Date((r.body as any).kundali.birth);
    const shown = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", hour: "2-digit", minute: "2-digit", hour12: false }).format(birth);
    expect(shown).toBe("09:30");
  });

  it("rejects impossible calendar dates instead of silently rolling over", () => {
    const r = call({ dob: "2026-02-30", tob: "09:30", place: "new-delhi" });
    expect(r.status).toBe(400);
    expect((r.body as any).error).toContain("not a real calendar date");
  });

  it("rejects birth years outside the validated 1900–2200 envelope", () => {
    expect(call({ dob: "1850-05-01", place: "new-delhi" }).status).toBe(400);
    expect(call({ dob: "2250-05-01", place: "new-delhi" }).status).toBe(400);
  });

  it("guna-milan location errors say which party is wrong", () => {
    const r = handle("/api/guna-milan", { groomDob: "1996-08-15", groomPlace: "new-delhi", brideDob: "1998-12-03" }, NOW);
    expect(r.status).toBe(400);
    expect((r.body as any).error).toContain("bride");
  });
});

describe("api /kundali — vargas & dashaLevels", () => {
  const base = { dob: "1996-08-15", tob: "09:30", place: "new-delhi" };

  it("vargas=all returns all 16 divisional placements; comma list returns that subset", () => {
    const r = call({ ...base, vargas: "all", dashaLevels: "3" });
    expect(r.status).toBe(200);
    const b = r.body as any;
    expect(Object.keys(b.kundali.grahas[0].vargas)).toHaveLength(16);
    expect(Object.keys(b.kundali.lagna.vargas)).toHaveLength(16);
    expect(b.kundali.grahas[0].vargas.D9).toBe(b.kundali.grahas[0].navamsaName);
    expect(b.kundali.dasha[1].antardashas[0].pratyantardashas).toHaveLength(9);
    const sub = call({ ...base, vargas: "d3,D60" }); // case-insensitive
    expect(Object.keys((sub.body as any).kundali.grahas[0].vargas)).toEqual(["D3", "D60"]);
  });

  it("defaults stay lean: no vargas map, no pratyantars", () => {
    const b = call(base).body as any;
    expect(b.kundali.grahas[0].vargas).toBeUndefined();
    expect(b.kundali.dasha[1].antardashas[0].pratyantardashas).toBeUndefined();
  });

  it("validates vargas and dashaLevels", () => {
    expect(call({ ...base, vargas: "D5" }).status).toBe(400);
    expect(call({ ...base, dashaLevels: "4" }).status).toBe(400);
  });
});

describe("api /kundali — analysis & transits", () => {
  it("includes the full analysis by default", () => {
    const b = call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi" }).body as any;
    expect(b.analysis.reference).toBe("lagna");
    expect(b.analysis.ashtakavarga.sarva.total).toBe(337);
    expect(b.analysis.bhavaChalit.bhavas).toHaveLength(12);
    expect(b.analysis.bhavas[0].rashiName).toBe("Kumbha");
    expect(b.analysis.bhavas[0].lord).toBe("Saturn");
    expect(Array.isArray(b.analysis.yogas)).toBe(true);
    expect(b.analysis.charaKarakas).toHaveLength(8);
    expect(b.transits).toBeUndefined();
    expect(b.input.nodeAspects).toBe("none");
  });

  it("Moon-chart mode: analysis from the Moon, lagna-only parts null", () => {
    const b = call({ dob: "2026-01-23", place: "new-delhi" }).body as any;
    expect(b.analysis.reference).toBe("moon");
    expect(b.analysis.ashtakavarga).toBeNull();
    expect(b.analysis.bhavaChalit).toBeNull();
  });

  it("transitAt adds gochara, Sade Sati and the running dasha", () => {
    const b = call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi", transitAt: "2026-12-11", dashaLevels: "3" }).body as any;
    expect(b.transits.grahas).toHaveLength(9);
    // Saturn is in Mīna through 2027; the natal Moon here is in Mīna too.
    expect(b.transits.sadeSati).toMatchObject({ active: true, phase: 2 });
    expect(b.transits.dasha.maha.lord).toBe("Jupiter");
    expect(b.transits.dasha.pratyantar).not.toBeNull();
    expect(b.input.transitAt).toBe("2026-12-11");
  });

  it("karakas=7 and nodeAspects=5-7-9 flow through", () => {
    const b = call({ dob: "2026-01-23", tob: "09:30", place: "new-delhi", karakas: "7", nodeAspects: "5-7-9" }).body as any;
    expect(b.analysis.charaKarakas).toHaveLength(7);
    expect(b.analysis.grahas.find((g: any) => g.graha === "Rahu").aspectsHouses).toHaveLength(3);
  });

  it("rejects bad analysis parameters", () => {
    expect(call({ dob: "2026-01-23", place: "new-delhi", nodeAspects: "all" }).status).toBe(400);
    expect(call({ dob: "2026-01-23", place: "new-delhi", karakas: "9" }).status).toBe(400);
    expect(call({ dob: "2026-01-23", place: "new-delhi", transitAt: "2026-13-01" }).status).toBe(400);
    expect(call({ dob: "2026-01-23", place: "new-delhi", transitTime: "10:00" }).status).toBe(400);
    // Transit errors name the transit parameters, not the birth ones.
    const badTime = call({ dob: "2026-01-23", place: "new-delhi", transitAt: "2026-12-11", transitTime: "25:00" });
    expect(badTime.status).toBe(400);
    expect(JSON.stringify(badTime.body)).toMatch(/invalid transitTime/);
    const badDate = call({ dob: "2026-01-23", place: "new-delhi", transitAt: "11-12-2026" });
    expect(JSON.stringify(badDate.body)).toMatch(/transit date/);
  });
});

describe("api /kundali — full life chart", () => {
  const q = { dob: "1990-06-15", tob: "10:00", place: "new-delhi" };

  it("analysis carries strengths, points, further dashas and reductions", () => {
    const a = (call(q).body as any).analysis;
    expect(a.strength.shadbala.grahas).toHaveLength(7);
    expect(a.strength.shadbala.lords.weekday).toBe("Venus"); // a Friday
    expect(a.strength.bhavaBala).toHaveLength(12);
    expect(a.strength.vimshopaka).toHaveLength(7);
    expect(a.upagrahas.map((p: any) => p.key)).toContain("gulika");
    expect(a.specialLagnas).toHaveLength(3);
    expect(a.arudhaPadas).toHaveLength(12);
    expect(a.avasthas).toHaveLength(7);
    expect(a.karakamsha.graha).toBe(a.charaKarakas[0].graha);
    expect(a.ashtakavargaShodhana).toHaveLength(7);
    expect(a.dashas.yogini[0].yogini).toBe("Dhanya");
    expect(a.dashas.chara.variant).toBe("k-n-rao");
    expect(a.yogas.some((y: any) => y.category === "nabhasa")).toBe(true);
    expect(a.doshas.kalaSarpa.type).toBeNull();
  });

  it("time-unknown charts null out everything that needs the lagna or the time of day", () => {
    const a = (call({ dob: "1990-06-15", place: "new-delhi" }).body as any).analysis;
    expect(a.strength.shadbala).toBeNull();
    expect(a.upagrahas).toBeNull();
    expect(a.arudhaPadas).toBeNull();
    expect(a.dashas.chara).toBeNull();
    expect(a.strength.vimshopaka).toHaveLength(7);
  });

  it("transitAt adds the five running Vimshottari levels", () => {
    const b = call({ ...q, transitAt: "2026-12-11" }).body as any;
    expect(Object.keys(b.transits.dashaLevels)).toEqual(["maha", "antar", "pratyantar", "sookshma", "prana"]);
    expect(b.transits.dashaLevels.maha.lord).toBe(b.transits.dasha.maha.lord);
    expect(b.transits.dashaLevels.antar.lord).toBe(b.transits.dasha.antar.lord);
  });

  it("timeline=life and timeline=YYYY-YYYY give dated Saturn periods and ingresses", () => {
    const life = call({ ...q, timeline: "life" }).body as any;
    expect(life.timeline.sadeSati.cycles.length).toBeGreaterThanOrEqual(3);
    expect(life.timeline.jupiter[0].bindus.sarva).toBeGreaterThan(0);
    const ten = call({ ...q, timeline: "2020-2029" }).body as any;
    expect(ten.timeline.saturn[0].at.toISOString().slice(0, 10)).toBe("2020-01-24");
    expect(ten.timeline.saturn[0].toRashiName).toBe("Makara");
    expect(call(q).body).not.toHaveProperty("timeline");
    expect(call({ ...q, timeline: "2029-2020" }).status).toBe(400);
    expect(call({ ...q, timeline: "1900-2200" }).status).toBe(400);
    expect(call({ ...q, timeline: "soon" }).status).toBe(400);
  });

  it("varshaYear returns the annual chart with Muntha and its own analysis", () => {
    const b = call({ ...q, varshaYear: "2026" }).body as any;
    expect(b.varshaphal.year).toBe(36);
    expect(b.varshaphal.pravesha.toISOString().slice(0, 10)).toBe("2026-06-15");
    expect(b.varshaphal.muntha.rashiName).toBe(b.kundali.lagna.rashiName); // 36 years = three full rounds
    expect(b.varshaphal.analysis.strength.shadbala.grahas).toHaveLength(7);
    expect(call({ ...q, varshaYear: "1980" }).status).toBe(400);
    expect(call({ dob: "1990-06-15", place: "new-delhi", varshaYear: "2026" }).status).toBe(400); // needs tob
  });
});

describe("api /kundali-chart and /kundali-report", () => {
  const q = { dob: "1990-06-15", tob: "10:00", place: "new-delhi" };
  const chart = (x: Query = {}) => handle("/api/kundali-chart", { ...q, ...x }, NOW);
  const report = (x: Query = {}) => handle("/api/kundali-report", { ...q, ...x }, NOW);

  it("chart: SVG in both styles, D1 / D9 / moon", () => {
    const r = chart();
    expect(r.status).toBe(200);
    expect(r.contentType).toMatch(/^image\/svg\+xml/);
    expect(String(r.body)).toMatch(/^<svg[\s\S]*<\/svg>$/);
    expect(String(chart({ style: "south" }).body)).toContain("Asc");
    expect(String(chart({ chart: "D9" }).body)).toContain("D9");
    expect(String(chart({ chart: "moon" }).body)).toContain("Moon");
    expect(chart({ style: "east" }).status).toBe(400);
    // Every one of the sixteen divisional charts can be drawn.
    for (const v of ["D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12", "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60"]) {
      const c = chart({ chart: v });
      expect(c.status).toBe(200);
      expect(String(c.body)).toContain(`(${v})`);
    }
    // D2 (horā) only ever uses Karka and Siṁha: in the North layout the lagna number is 4 or 5.
    expect(String(chart({ chart: "d2" }).body)).toMatch(/class="kc-ref"[^>]*>[45]</);
    expect(chart({ chart: "D5" }).status).toBe(400);
    // Without a birth time only the Moon chart can be drawn.
    const noTime = handle("/api/kundali-chart", { dob: "1990-06-15", place: "new-delhi" }, NOW);
    expect(noTime.status).toBe(200);
    expect(String(noTime.body)).toContain("Chandra");
    expect(handle("/api/kundali-chart", { dob: "1990-06-15", place: "new-delhi", chart: "D1" }, NOW).status).toBe(400);
  });

  it("report: printable HTML with the timeline by default, name escaped", () => {
    const r = report({ name: "<i>Test</i>" });
    expect(r.status).toBe(200);
    expect(r.contentType).toMatch(/^text\/html/);
    const html = String(r.body);
    expect(html).toContain("&lt;i&gt;Test&lt;/i&gt;");
    expect(html).not.toContain("<i>Test</i>");
    expect(html).toContain("Transit timeline");
    expect(html).toContain("New Delhi");
    expect(report({ dob: "nope" }).status).toBe(400);
  });
});
