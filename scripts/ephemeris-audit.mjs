/**
 * Compare panchanga with Swiss Ephemeris (Moshier, Lahiri).
 *
 *   npm run audit:ephemeris
 *   npm run audit:ephemeris -- --fast
 *
 * The calendar selects the tithi's lunation. The audit replaces the astronomical
 * inputs to the festival resolver, then measures the effect on observance dates.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { Body } from "astronomy-engine";

import {
  allRules,
  ayanamsha,
  bhadraIntervals,
  nakshatraBoundaries,
  NAKSHATRA_NAMES,
  normalize360,
  riseSet,
  solarIngress,
  startOfLocalDayUTC,
  tithiBoundaries,
} from "../dist/index.js";
import { computeFestivalsWithEphemeris } from "../dist/festivals.js";

const require = createRequire(import.meta.url);
const swe = require("sweph");
const C = swe.constants;

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const DEG_PER_NAKSHATRA = 360 / 27;
const NEAR_MISS_SEC = 300;
const NEAR_MISS_LIMIT = 40;
const FLAGS = C.SEFLG_MOSEPH;
const SIDEREAL_FLAGS = FLAGS | C.SEFLG_SIDEREAL;
const PRESSURE_MBAR = 1013.25;
const TEMPERATURE_C = 15;

const LOCATIONS = [
  { key: "new-delhi", latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata" },
  { key: "calgary", latitude: 51.0447, longitude: -114.0719, timeZone: "America/Edmonton" },
  { key: "london", latitude: 51.5074, longitude: -0.1278, timeZone: "Europe/London" },
  { key: "sydney", latitude: -33.8688, longitude: 151.2093, timeZone: "Australia/Sydney" },
];

const HORIZON_EVENTS = [
  { label: "Sunrise", body: Body.Sun, direction: "rise" },
  { label: "Sunset", body: Body.Sun, direction: "set" },
  { label: "Moonrise", body: Body.Moon, direction: "rise" },
];

const jdOf = (ms) => 2440587.5 + ms / MS_PER_DAY;
const msOfJd = (jd) => (jd - 2440587.5) * MS_PER_DAY;
const wrap180 = (deg) => normalize360(deg + 180) - 180;

function moshierValue(result, value, operation) {
  if (result.flag < 0 || !(result.flag & FLAGS) || !Number.isFinite(value)) {
    throw new Error(`Swiss Ephemeris ${operation} failed (flag ${result.flag}): ${result.error || "invalid Moshier result"}`);
  }
  return value;
}

function longitude(ms, body, flags) {
  const result = swe.calc_ut(jdOf(ms), body, flags);
  return moshierValue(result, result.data?.[0], `longitude for body ${body} at ${new Date(ms).toISOString()}`);
}

const swissElongation = (ms) =>
  normalize360(longitude(ms, C.SE_MOON, FLAGS) - longitude(ms, C.SE_SUN, FLAGS));
const swissSiderealMoon = (ms) => longitude(ms, C.SE_MOON, SIDEREAL_FLAGS);
const swissSiderealSun = (ms) => longitude(ms, C.SE_SUN, SIDEREAL_FLAGS);

/** Bisect a rising longitude crossing near the engine instant to 1 ms. */
function crossingFinder(longitudeAt, initialSpan = 2 * MS_PER_HOUR) {
  const cached = new Map();
  return (target, engineMs) => {
    const key = `${target}/${engineMs}`;
    if (cached.has(key)) return cached.get(key);

    const offset = (ms) => wrap180(longitudeAt(ms) - target);
    for (let span = initialSpan, attempt = 0; attempt < 5; attempt++, span *= 3) {
      let lo = engineMs - span;
      let hi = engineMs + span;
      if (offset(lo) > 0 || offset(hi) < 0) continue;

      while (hi - lo > 1) {
        const mid = (lo + hi) / 2;
        if (offset(mid) < 0) lo = mid;
        else hi = mid;
      }
      const ms = Math.round((lo + hi) / 2);
      cached.set(key, ms);
      return ms;
    }
    throw new Error(`Could not bracket the Swiss crossing at ${target}° near ${new Date(engineMs).toISOString()}`);
  };
}

const elongationCrossing = crossingFinder(swissElongation);
const nakshatraCrossing = crossingFinder(swissSiderealMoon);
const solarCrossing = crossingFinder(swissSiderealSun, 12 * MS_PER_HOUR);

function swissSolarIngress(year, rashi) {
  const engineDate = solarIngress(year, rashi);
  return new Date(solarCrossing(rashi * 30, engineDate.getTime()));
}

const swissPositions = {
  refineTithi: (interval, tithi) => ({
    start: new Date(elongationCrossing((tithi - 1) * 12, interval.start.getTime())),
    end: new Date(elongationCrossing((tithi * 12) % 360, interval.end.getTime())),
  }),
  bhadraIntervals: (around) => {
    const refineEdge = (date) => {
      const ms = date.getTime();
      const target = normalize360(Math.round(swissElongation(ms) / 6) * 6);
      return new Date(elongationCrossing(target, ms));
    };
    return bhadraIntervals(around).map(({ start, end }) => ({
      start: refineEdge(start),
      end: refineEdge(end),
    }));
  },
  nakshatraAt: (date) => Math.floor(normalize360(swissSiderealMoon(date.getTime())) / DEG_PER_NAKSHATRA),
  solarIngress: swissSolarIngress,
  siderealSunRashi: (date) => Math.floor(normalize360(swissSiderealSun(date.getTime())) / 30),
};

function memoizeRiseSet(findEvent) {
  const byLocation = new WeakMap();
  return (direction, date, loc, body = Body.Sun) => {
    let events = byLocation.get(loc);
    if (!events) {
      events = new Map();
      byLocation.set(loc, events);
    }
    const dayStart = startOfLocalDayUTC(date, loc.timeZone);
    const key = `${direction}/${body}/${dayStart.getTime()}`;
    if (!events.has(key)) events.set(key, findEvent(direction, dayStart, loc, body));
    return events.get(key);
  };
}

const engineRiseSet = memoizeRiseSet(riseSet);
const swissRiseSet = memoizeRiseSet((direction, dayStart, loc, body) => {
  if (body !== Body.Sun && body !== Body.Moon) throw new Error(`Unsupported rise/set body ${body}`);
  const result = swe.rise_trans(
    jdOf(dayStart.getTime()),
    body === Body.Sun ? C.SE_SUN : C.SE_MOON,
    null,
    FLAGS,
    direction === "rise" ? C.SE_CALC_RISE : C.SE_CALC_SET,
    [loc.longitude, loc.latitude, loc.elevationMeters ?? 0],
    PRESSURE_MBAR,
    TEMPERATURE_C,
  );
  if (result.flag === -2) return null; // The object is circumpolar.
  if (result.flag !== C.OK || !Number.isFinite(result.data)) {
    throw new Error(`Swiss Ephemeris ${body} ${direction} failed for ${loc.key} at ${dayStart.toISOString()}: ${result.error || result.flag}`);
  }
  const ms = Math.round(msOfJd(result.data));
  // Match the engine's one-day search from local midnight.
  const startMs = dayStart.getTime();
  return ms >= startMs && ms < startMs + MS_PER_DAY ? new Date(ms) : null;
});

function timingSample(label, engineMs, swissMs) {
  return { label, engineMs, swissMs, delta: (swissMs - engineMs) / 1000 };
}

function sweepLunarBoundaries(years, boundaryAt, referenceAt) {
  const startMs = Date.UTC(years[0], 0, 1);
  const endMs = Date.UTC(years.at(-1) + 1, 0, 1);
  const samples = [];
  // Start just before the interval so a boundary at 00:00 UTC is included.
  let cursor = startMs - 60_000;
  while (cursor < endMs) {
    const { end, target, label } = boundaryAt(new Date(cursor));
    const engineMs = end.getTime();
    if (engineMs >= endMs) break;
    if (engineMs <= cursor || !Number.isFinite(engineMs)) throw new Error(`Invalid ${label} boundary at ${end}`);
    if (engineMs >= startMs) samples.push(timingSample(label, engineMs, referenceAt(target, engineMs)));
    cursor = engineMs + 60_000;
  }
  return samples;
}

function sweepSolarIngresses(years) {
  const samples = [];
  for (const year of years) {
    for (let rashi = 0; rashi < 12; rashi++) {
      const engine = solarIngress(year, rashi);
      const swiss = swissSolarIngress(year, rashi);
      samples.push(timingSample(`rāśi ${rashi}`, engine.getTime(), swiss.getTime()));
    }
  }
  return samples;
}

function sweepAyanamsha(years) {
  const mean = [];
  const trueValues = [];
  for (const year of years) {
    for (let month = 0; month < 12; month++) {
      const date = new Date(Date.UTC(year, month, 15));
      const jd = jdOf(date.getTime());
      const meanResult = swe.get_ayanamsa_ex_ut(jd, FLAGS | C.SEFLG_NONUT);
      const trueResult = swe.get_ayanamsa_ex_ut(jd, FLAGS);
      mean.push((moshierValue(meanResult, meanResult.data, "mean ayanāṁśa") - ayanamsha(date)) * 3600);
      trueValues.push((moshierValue(trueResult, trueResult.data, "true ayanāṁśa") - ayanamsha(date, { nutation: true })) * 3600);
    }
  }
  return { mean, trueValues };
}

function sweepHorizonEvents(years, locations) {
  const samples = [];
  for (const loc of locations) {
    for (const { label, body, direction } of HORIZON_EVENTS) {
      const deltas = [];
      let attempted = 0;
      let availabilityMismatch = 0;
      for (const year of years) {
        const end = Date.UTC(year + 1, 0, 1);
        for (let ms = Date.UTC(year, 0, 5, 12); ms < end; ms += 15 * MS_PER_DAY) {
          attempted++;
          const date = new Date(ms);
          const engine = engineRiseSet(direction, date, loc, body);
          const swiss = swissRiseSet(direction, date, loc, body);
          if (engine && swiss) deltas.push((swiss.getTime() - engine.getTime()) / 1000);
          else if (Boolean(engine) !== Boolean(swiss)) availabilityMismatch++;
        }
      }
      samples.push({ location: loc.key, label, attempted, availabilityMismatch, deltas });
    }
  }
  return samples;
}

function replayFestivals(years, locations) {
  const cases = [];
  const positionsOnly = { ...swissPositions, riseSet: engineRiseSet };
  const positionsAndHorizon = { ...swissPositions, riseSet: swissRiseSet };
  for (const year of years) {
    const rules = allRules(year);
    for (const loc of locations) {
      const margins = new Map();
      const engine = computeFestivalsWithEphemeris(year, loc, rules, {
        ephemeris: { riseSet: engineRiseSet },
        onTithiWindow: (rule, tithi, window) => {
          let closest = margins.get(rule.id) ?? Infinity;
          for (const boundary of [tithi.start, tithi.end]) {
            for (const edge of [window.start, window.end]) {
              closest = Math.min(closest, Math.abs(boundary.getTime() - edge.getTime()) / 1000);
            }
          }
          margins.set(rule.id, closest);
        },
      });
      const positions = computeFestivalsWithEphemeris(year, loc, rules, { ephemeris: positionsOnly });
      const full = computeFestivalsWithEphemeris(year, loc, rules, { ephemeris: positionsAndHorizon });
      const [engineById, positionsById, fullById] = [engine, positions, full].map(
        ({ results }) => new Map(results.map((result) => [result.id, result])),
      );
      for (const rule of rules) {
        cases.push({
          year,
          location: loc.key,
          id: rule.id,
          kind: rule.observance.kind,
          margin: margins.get(rule.id),
          engine: engineById.get(rule.id),
          positions: positionsById.get(rule.id),
          full: fullById.get(rule.id),
        });
      }
    }
  }
  return cases;
}

function compareDates(cases, first, second) {
  const paired = cases.filter((row) => row[first]?.date && row[second]?.date);
  return {
    paired: paired.length,
    changes: paired.filter((row) => row[first].date !== row[second].date),
  };
}

function missingDateDiagnostics(row) {
  const reasons = new Map();
  for (const [side, label] of [["engine", "Engine"], ["positions", "Swiss positions"], ["full", "Swiss positions + rise/set"]]) {
    const result = row[side];
    if (result?.date) continue;
    const reason = result?.diagnostics.join(". ") || "Missing result";
    if (!reasons.has(reason)) reasons.set(reason, []);
    reasons.get(reason).push(label);
  }
  return Array.from(reasons, ([reason, labels]) => `${labels.join(", ")} — ${reason}`).join(" / ");
}

function stats(samples) {
  const n = samples.length;
  if (n === 0) return null;
  const signed = samples.slice().sort((a, b) => a - b);
  const absolute = samples.map(Math.abs).sort((a, b) => a - b);
  const mean = samples.reduce((sum, value) => sum + value, 0) / n;
  const median = (signed[Math.floor((n - 1) / 2)] + signed[Math.floor(n / 2)]) / 2;
  return {
    mean,
    median,
    p95: absolute[Math.ceil(n * 0.95) - 1],
    p99: absolute[Math.ceil(n * 0.99) - 1],
    max: absolute.at(-1),
  };
}

const formatSeconds = (value) => `${Number(value.toFixed(1)).toFixed(1)} s`;
const formatArcseconds = (value) => `${Number(value.toFixed(4)).toFixed(4)}″`;
const formatCount = new Intl.NumberFormat("en-US").format;
const iso = (ms) => new Date(ms).toISOString();

function statsCells(values, format = formatSeconds) {
  const summary = stats(values);
  return summary ? Object.values(summary).map(format) : ["—", "—", "—", "—", "—"];
}

function table(headers, rows) {
  const line = (cells) =>
    `| ${cells.map((cell) => String(cell).replaceAll("|", "\\|").replace(/\r?\n/g, " ")).join(" | ")} |`;
  return [line(headers), line(headers.map(() => "---")), ...rows.map(line), ""];
}

const STAT_COLUMNS = ["Mean Δ", "Median Δ", "p95 |Δ|", "p99 |Δ|", "Max |Δ|"];

function boundaryTable(label, samples) {
  const biggest = samples.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 5);
  return [
    `### ${label}`,
    "",
    ...table(["Samples", ...STAT_COLUMNS], [[samples.length, ...statsCells(samples.map((sample) => sample.delta))]]),
    "Five largest absolute offsets",
    "",
    ...table(
      ["Boundary", "Engine (UTC)", "Swiss (UTC)", "Δ"],
      biggest.map((row) => [row.label, iso(row.engineMs), iso(row.swissMs), formatSeconds(row.delta)]),
    ),
  ];
}

function boundaryDistribution(tithi, nakshatra, ingress) {
  const buckets = [
    { label: "≤5 s", from: -Infinity, to: 5 },
    { label: "5–15 s", from: 5, to: 15 },
    { label: "15–30 s", from: 15, to: 30 },
    { label: "30–60 s", from: 30, to: 60 },
    { label: "60–120 s", from: 60, to: 120 },
    { label: ">120 s", from: 120, to: Infinity },
  ];
  return table(["Absolute Δ", "Tithi", "Nakṣatra", "Saṅkrānti"], buckets.map(({ label, from, to }) => [
    label,
    ...[tithi, nakshatra, ingress].map((samples) => {
      if (samples.length === 0) return "—";
      const count = samples.filter(({ delta }) => Math.abs(delta) > from && Math.abs(delta) <= to).length;
      return `${count} (${(100 * count / samples.length).toFixed(1)}%)`;
    }),
  ]));
}

function dateCells(row) {
  return [
    row.year, row.location, row.id, row.kind,
    row.engine?.date || "—", row.positions?.date || "—", row.full?.date || "—",
  ];
}

const CASE_COLUMNS = ["Rule year", "Location", "Festival", "Kind", "Engine", "Swiss positions", "Swiss positions + rise/set"];

function buildReport({ years, locations, tithi, nakshatra, ingress, ayan, horizon, cases }) {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const astronomyPackage = join(dirname(require.resolve("astronomy-engine")), "package.json");
  const { version: astronomyVersion } = JSON.parse(readFileSync(astronomyPackage, "utf8"));

  const positions = compareDates(cases, "engine", "positions");
  const full = compareDates(cases, "engine", "full");
  const riseSetChanges = compareDates(cases, "positions", "full");
  const changed = new Set([...positions.changes, ...full.changes, ...riseSetChanges.changes]);
  const undated = cases.filter((row) => !row.engine?.date || !row.positions?.date || !row.full?.date);
  const kinds = new Set(cases.map((row) => row.kind));
  const nearMisses = cases.filter((row) =>
    row.engine?.date && row.engine.date === row.positions?.date && row.engine.date === row.full?.date &&
    row.margin < NEAR_MISS_SEC,
  ).sort((a, b) => a.margin - b.margin);
  const tithiDelta = (row, key) => formatSeconds(
    (Date.parse(row.positions.instants[key]) - Date.parse(row.engine.instants[key])) / 1000,
  );

  return [
    "# Ephemeris audit",
    "",
    `Generated by \`scripts/ephemeris-audit.mjs\` for \`${pkg.name}@${pkg.version}\`. The engine uses astronomy-engine ${astronomyVersion}. The reference uses Swiss Ephemeris ${swe.version()} in Moshier mode with the Lahiri sidereal setting.`,
    "",
    `**Scope** — ${years[0]}–${years.at(-1)} × ${locations.length} locations (${locations.map((loc) => loc.key).join(", ")}). Festival rules use the default Smārta profile. The rule year identifies the calendar queried. Local observance dates can fall in adjacent years.`,
    "",
    `- Swiss positions with engine rise/set times changed **${formatCount(positions.changes.length)} of ${formatCount(positions.paired)} paired dates**.`,
    `- Swiss positions with Swiss rise/set times changed **${formatCount(full.changes.length)} of ${formatCount(full.paired)} paired dates**. Substituting rise/set times changed ${formatCount(riseSetChanges.changes.length)} of ${formatCount(riseSetChanges.paired)} paired dates between the two Swiss runs.`,
    `- **${formatCount(undated.length)} of ${formatCount(cases.length)} configured rule instances** had a missing date in at least one run.`,
    "",
    "## Part A — Timing comparisons",
    "",
    "All deltas are Swiss minus engine. Boundary samples are selected by the engine instant in the audited UTC years. Percentiles use absolute deltas and the nearest-rank method.",
    "",
    ...boundaryTable("Tithi boundaries (Moon–Sun elongation, 12° steps)", tithi),
    ...boundaryTable("Nakṣatra boundaries (sidereal Moon, 13°20′ steps)", nakshatra),
    ...boundaryTable("Saṅkrānti ingresses (sidereal Sun, 30° steps)", ingress),
    "### Boundary offset distribution",
    "",
    ...boundaryDistribution(tithi, nakshatra, ingress),
    "### Lahiri ayanāṁśa",
    "",
    "One sample on the 15th of each month. Values are in arcseconds.",
    "",
    ...table(
      ["Convention", "Samples", ...STAT_COLUMNS],
      [
        ["Mean", ayan.mean.length, ...statsCells(ayan.mean, formatArcseconds)],
        ["True (with nutation)", ayan.trueValues.length, ...statsCells(ayan.trueValues, formatArcseconds)],
      ],
    ),
    "### Horizon event timing",
    "",
    `Sampled every 15 days starting on January 5 of each audited year. Both searches start at local midnight with a one-day window. Swiss Ephemeris uses the refracted upper limb at ${PRESSURE_MBAR} mbar and ${TEMPERATURE_C} °C. The audit uses sea-level observers. The date replay evaluates events on demand across all candidate days.`,
    "",
    ...table(
      ["Location", "Event", "Attempted", "Paired", "Availability differs", ...STAT_COLUMNS],
      horizon.map((row) => [row.location, row.label, row.attempted, row.deltas.length, row.availabilityMismatch, ...statsCells(row.deltas)]),
    ),
    "## Part B — Festival-date replay",
    "",
    "Both Swiss runs use the engine’s festival resolver, including Bhadra deadlines, rite-specific moonrise fallbacks, and dates derived from anchors. Swiss positions supply tithi and Bhadra boundaries, nakṣatra, and solar ingress. Tithi lunation selection and its adhika and kṣaya month conventions use the engine calendar. The Swiss rise/set run also rebuilds the kāla windows from Swiss horizon events.",
    "",
    "A comparison is paired when both runs produce a date. Date-change counts include only paired dates.",
    "",
    ...table(
      ["Kind", "Configured", "Engine dated", "Positions paired", "Positions changed", "Positions + rise/set paired", "Positions + rise/set changed"],
      Array.from(kinds, (kind) => {
        const rows = cases.filter((row) => row.kind === kind);
        const positionPair = compareDates(rows, "engine", "positions");
        const fullPair = compareDates(rows, "engine", "full");
        return [kind, rows.length, rows.filter((row) => row.engine?.date).length, positionPair.paired, positionPair.changes.length, fullPair.paired, fullPair.changes.length];
      }),
    ),
    `### Date changes (${formatCount(changed.size)})`,
    "",
    ...(changed.size ? table(CASE_COLUMNS, cases.filter((row) => changed.has(row)).map(dateCells)) : ["All paired dates agree.", ""]),
    `### Missing dates (${formatCount(undated.length)})`,
    "",
    ...(undated.length
      ? table([...CASE_COLUMNS, "Diagnostics"], undated.map((row) => [...dateCells(row), missingDateDiagnostics(row)]))
      : ["Every run produced a date for each configured rule.", ""]),
    `### Tithi near misses (${formatCount(nearMisses.length)})`,
    "",
    `Dates agreed in all three runs. The margin is the smallest gap from an engine tithi endpoint to any candidate kāla window edge, with a cutoff of ${NEAR_MISS_SEC / 60} minutes. It measures proximity to a window edge. A close tie in window coverage can occur with a larger gap.`,
    "",
    ...table(
      ["Rule year", "Location", "Festival", "Date", "Margin", "Δ tithi start", "Δ tithi end"],
      nearMisses.slice(0, NEAR_MISS_LIMIT).map((row) => [
        row.year, row.location, row.id, row.engine.date, formatSeconds(row.margin),
        tithiDelta(row, "tithiStart"), tithiDelta(row, "tithiEnd"),
      ]),
    ),
    ...(nearMisses.length > NEAR_MISS_LIMIT
      ? [`Showing the ${NEAR_MISS_LIMIT} smallest margins out of ${nearMisses.length}.`, ""]
      : []),
  ].join("\n");
}

function writeReport(path, report) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, report, "utf8");
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function main() {
  const { values: { fast, output, help } } = parseArgs({
    options: {
      fast: { type: "boolean" },
      output: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (help) {
    console.log("Usage: npm run audit:ephemeris -- [--fast] [--output <path>]");
    console.log("--fast runs the 2026–2027 New Delhi and Calgary smoke audit and writes scratch/EPHEMERIS_AUDIT.fast.md.");
    return;
  }
  if (output === "") throw new Error("--output requires a file path.");
  const path = output
    ? resolve(output)
    : join(ROOT, fast ? "scratch/EPHEMERIS_AUDIT.fast.md" : "EPHEMERIS_AUDIT.md");
  const years = fast ? [2026, 2027] : Array.from({ length: 9 }, (_, index) => 2024 + index);
  const locations = fast ? LOCATIONS.slice(0, 2) : LOCATIONS;
  swe.set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);

  console.log(`Comparing boundaries and horizon events for ${years[0]}–${years.at(-1)}.`);
  const tithi = sweepLunarBoundaries(years, (date) => {
    const { number, end } = tithiBoundaries(date);
    return { end, target: (number * 12) % 360, label: `tithi ${number} → ${number % 30 + 1}` };
  }, elongationCrossing);
  const nakshatra = sweepLunarBoundaries(years, (date) => {
    const { index, end } = nakshatraBoundaries(date);
    const next = (index + 1) % 27;
    return { end, target: next * DEG_PER_NAKSHATRA, label: `${NAKSHATRA_NAMES[index]} → ${NAKSHATRA_NAMES[next]}` };
  }, nakshatraCrossing);
  const ingress = sweepSolarIngresses(years);
  const ayan = sweepAyanamsha(years);
  const horizon = sweepHorizonEvents(years, locations);

  console.log(`Replaying festival dates for ${years.length} years × ${locations.length} locations.`);
  const cases = replayFestivals(years, locations);
  writeReport(path, buildReport({ years, locations, tithi, nakshatra, ingress, ayan, horizon, cases }));
  const positions = compareDates(cases, "engine", "positions");
  const full = compareDates(cases, "engine", "full");
  console.log(`Swiss positions changed ${positions.changes.length} of ${positions.paired} paired dates. Swiss positions + rise/set changed ${full.changes.length} of ${full.paired} (${cases.length} configured).`);
  console.log(`Report written to ${relative(process.cwd(), path)}.`);
}

main();
