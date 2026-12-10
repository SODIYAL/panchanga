/**
 * Regenerate the place catalog for US, Canada, and India.
 *
 *   npm ci --prefix scripts/place-data --ignore-scripts
 *   node scripts/gen-places.mjs                 # refresh the committed catalog
 *   node scripts/gen-places.mjs scratch/places.ts  # preview the catalog
 *
 * POP_MIN and POP_MIN_IN override the US/CA and India population cutoffs.
 * The pinned data packages supply city records and timezone polygons. India's
 * admin mapping and the published slug registry live in the repo so generation
 * can run offline after the tooling has been installed.
 */
import { randomUUID } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TOOLING_PACKAGE = new URL("./place-data/package.json", import.meta.url);
const PUBLISHED_SLUGS = fileURLToPath(new URL("./place-data/published-slugs.json", import.meta.url));
const CATALOG = fileURLToPath(new URL("../api/places.generated.ts", import.meta.url));

// GeoNames admin1 codes for Canada.
const CA_PROV = {
  "01": "AB", "02": "BC", "03": "MB", "04": "NB", "05": "NL",
  "07": "NS", "08": "ON", "09": "PE", "10": "QC", "11": "SK",
  "12": "YT", "13": "NT", "14": "NU",
};

// India entries from https://download.geonames.org/export/dump/admin1CodesASCII.txt
// mapped to ISO 3166-2:IN suffixes. Legacy 06 and 32 both map to DH.
const IN_ADMIN = {
  "01": "AN", "02": "AP", "03": "AS", "05": "CH", "06": "DH", "07": "DL",
  "09": "GJ", "10": "HR", "11": "HP", "12": "JK", "13": "KL", "14": "LD",
  "16": "MH", "17": "MN", "18": "ML", "19": "KA", "20": "NL", "21": "OD",
  "22": "PY", "23": "PB", "24": "RJ", "25": "TN", "26": "TR", "28": "WB",
  "29": "SK", "30": "AR", "31": "MZ", "32": "DH", "33": "GA", "34": "BR",
  "35": "MP", "36": "UP", "37": "CG", "38": "JH", "39": "UK", "40": "TS",
  "41": "LA", "52": "DH",
};

// Zones assigned to US and CA by IANA's zone1970.tab. Shared zones can
// represent locations on both sides of a border.
const COUNTRY_ZONES = {
  US: new Set([
    "America/New_York", "America/Detroit", "America/Kentucky/Louisville", "America/Kentucky/Monticello",
    "America/Indiana/Indianapolis", "America/Indiana/Vincennes", "America/Indiana/Winamac",
    "America/Indiana/Marengo", "America/Indiana/Petersburg", "America/Indiana/Vevay", "America/Chicago",
    "America/Indiana/Tell_City", "America/Indiana/Knox", "America/Menominee", "America/North_Dakota/Center",
    "America/North_Dakota/New_Salem", "America/North_Dakota/Beulah", "America/Denver", "America/Boise",
    "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "America/Juneau", "America/Sitka",
    "America/Metlakatla", "America/Yakutat", "America/Nome", "America/Adak", "Pacific/Honolulu",
  ]),
  CA: new Set([
    "America/St_Johns", "America/Halifax", "America/Glace_Bay", "America/Moncton", "America/Goose_Bay",
    "America/Toronto", "America/Iqaluit", "America/Winnipeg", "America/Resolute", "America/Rankin_Inlet",
    "America/Regina", "America/Swift_Current", "America/Edmonton", "America/Cambridge_Bay",
    "America/Inuvik", "America/Dawson_Creek", "America/Fort_Nelson", "America/Whitehorse",
    "America/Dawson", "America/Vancouver", "America/Panama", "America/Puerto_Rico", "America/Phoenix",
  ]),
};

// The pinned snapshot treats the abandoned Vernon Lake stop as a city.
const EXCLUDED_GEONAMES_IDS = new Set([6173865]);
const RESERVED_ALIASES = ["vernon-bc-2", "washington-dc"];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const roundCoordinate = (value) => Math.round(value * 1e5) / 1e5;
const pathKey = (path) => process.platform === "win32" ? path.toLowerCase() : path;
const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function populationCutoff(name, fallback) {
  const raw = process.env[name] ?? String(fallback);
  const value = Number(raw);
  if (!raw.trim() || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer (received ${JSON.stringify(raw)}).`);
  }
  return value;
}

function loadTooling() {
  const { dependencies: versions } = readJson(TOOLING_PACKAGE);
  const require = createRequire(TOOLING_PACKAGE);
  try {
    for (const [name, version] of Object.entries(versions)) {
      const metadata = readJson(new URL(`./node_modules/${name}/package.json`, TOOLING_PACKAGE));
      if (metadata.version !== version) throw new Error(`Expected ${name}@${version}, found ${metadata.version}.`);
    }
    return { cities: require("all-the-cities"), findTimeZones: require("geo-tz").find, versions };
  } catch (error) {
    throw new Error(
      `Load the pinned tools with npm ci --prefix scripts/place-data --ignore-scripts. ${error.message}`,
      { cause: error },
    );
  }
}

function timeZoneFor(city, latitude, longitude, findTimeZones) {
  if (city.country === "IN") return "Asia/Kolkata";
  const candidates = [...new Set(findTimeZones(latitude, longitude))];
  const inCountry = candidates.filter((zone) => COUNTRY_ZONES[city.country].has(zone));
  if (inCountry.length !== 1) {
    throw new Error(
      `Expected one timezone for ${city.name} (GeoNames ${city.cityId}, ${city.country}) in ${candidates.join(", ") || "an empty lookup"}, found ${inCountry.length}.`,
    );
  }
  return inCountry[0];
}

export function generatePlaces(cities, findTimeZones, publishedSlugs, cutoffs) {
  const registry = new Map();
  const reserved = new Set(RESERVED_ALIASES);
  for (const [id, slug] of Object.entries(publishedSlugs)) {
    const sourceId = Number(id);
    if (!Number.isSafeInteger(sourceId) || sourceId <= 0 || registry.has(sourceId)) {
      throw new Error(`Invalid or repeated GeoNames ID in the published slug registry: ${id}`);
    }
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || reserved.has(slug)) {
      throw new Error(`Invalid or repeated published slug ${JSON.stringify(slug)} for GeoNames ${id}.`);
    }
    registry.set(sourceId, slug);
    reserved.add(slug);
  }

  const places = [];
  const seenIds = new Set();
  for (const city of cities) {
    const cutoff = cutoffs[city.country];
    if (cutoff === undefined) continue;
    if (!Number.isSafeInteger(city.population) || city.population < 0) {
      throw new Error(`Invalid population for ${city.name} (GeoNames ${city.cityId}).`);
    }
    const sourceId = Number(city.cityId);
    if (city.population < cutoff || EXCLUDED_GEONAMES_IDS.has(sourceId)) continue;
    if (!Number.isSafeInteger(sourceId) || sourceId <= 0 || seenIds.has(sourceId)) {
      throw new Error(`Invalid or repeated GeoNames ID ${city.cityId} for ${city.name}.`);
    }
    seenIds.add(sourceId);

    const [longitude, latitude] = city.loc?.coordinates ?? [];
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      throw new Error(`Invalid coordinates for ${city.name} (GeoNames ${sourceId}).`);
    }
    let admin = city.adminCode;
    if (city.country === "CA") admin = CA_PROV[city.adminCode];
    if (city.country === "IN") admin = IN_ADMIN[city.adminCode];
    if (!/^[A-Z]{2}$/.test(admin)) {
      throw new Error(`Unknown admin code ${city.adminCode} for ${city.name} (GeoNames ${sourceId}, ${city.country}).`);
    }
    places.push({
      sourceId,
      name: city.name,
      admin,
      country: city.country,
      latitude: roundCoordinate(latitude),
      longitude: roundCoordinate(longitude),
      timeZone: timeZoneFor(city, latitude, longitude, findTimeZones),
      population: city.population,
    });
  }
  if (!places.length) throw new Error("No places meet the population cutoffs.");

  places.sort((a, b) => b.population - a.population || a.name.localeCompare(b.name, "en-US") || a.sourceId - b.sourceId);
  for (const place of places) {
    let slug = registry.get(place.sourceId);
    if (slug === undefined) {
      const name = slugify(place.name);
      if (!name) throw new Error(`Could not build a slug for ${place.name} (GeoNames ${place.sourceId}).`);
      const base = `${name}-${place.admin.toLowerCase()}`;
      slug = base;
      for (let suffix = 2; reserved.has(slug); suffix++) slug = `${base}-${suffix}`;
      registry.set(place.sourceId, slug);
      reserved.add(slug);
    }
    place.slug = slug;
  }
  return { places, registry };
}

function renderCatalog(places, cutoffs, versions) {
  const number = new Intl.NumberFormat("en-US").format;
  const rows = places.map((p) =>
    `  { slug: ${JSON.stringify(p.slug)}, name: ${JSON.stringify(p.name)}, admin: ${JSON.stringify(p.admin)}, ` +
    `country: ${JSON.stringify(p.country)}, latitude: ${p.latitude}, longitude: ${p.longitude}, ` +
    `timeZone: ${JSON.stringify(p.timeZone)}, population: ${p.population} },`,
  ).join("\n");

  return `// AUTO-GENERATED by scripts/gen-places.mjs — DO NOT EDIT BY HAND.
// Scope: US + Canada (pop >= ${number(cutoffs.US)}) + India (pop >= ${number(cutoffs.IN)}).
// Cities: all-the-cities@${versions["all-the-cities"]} (GeoNames snapshot).
// Timezones: geo-tz@${versions["geo-tz"]} (since-1970 polygons) for US/CA, Asia/Kolkata for India.
// Regenerate: see the script header.
export interface PlaceRecord {
  /** URL slug, e.g. "austin-tx" or "jaipur-rj". Unique; collisions suffixed -2/-3. */
  slug: string;
  /** Display name (with diacritics), e.g. "Montréal". */
  name: string;
  /** State (USPS), province/territory, or ISO 3166-2:IN 2-letter code. */
  admin: string;
  country: "US" | "CA" | "IN";
  latitude: number;
  longitude: number;
  /** IANA timezone, e.g. "America/Edmonton". */
  timeZone: string;
  population: number;
}

/** ${number(places.length)} US, Canada & India cities/towns, sorted by descending population. */
export const PLACES: readonly PlaceRecord[] = [
${rows}
];
`;
}

function replaceFile(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, content, { encoding: "utf8", flag: "wx" });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function main() {
  const northAmerica = populationCutoff("POP_MIN", 10_000);
  const cutoffs = { US: northAmerica, CA: northAmerica, IN: populationCutoff("POP_MIN_IN", 15_000) };
  const output = resolve(process.argv[2] ?? CATALOG);
  if (pathKey(output) === pathKey(PUBLISHED_SLUGS)) {
    throw new Error("Choose a catalog output path other than the published slug registry.");
  }

  const { cities, findTimeZones, versions } = loadTooling();
  const publishing = pathKey(output) === pathKey(CATALOG);
  const lockPath = `${PUBLISHED_SLUGS}.lock`;
  const lock = publishing ? openSync(lockPath, "wx") : undefined;
  try {
    const published = readJson(PUBLISHED_SLUGS);
    const { places, registry } = generatePlaces(cities, findTimeZones, published, cutoffs);
    const catalog = renderCatalog(places, cutoffs, versions);
    if (publishing && registry.size > Object.keys(published).length) {
      // Reserve new slugs before publishing them. A rerun can reuse the same
      // reservations if the catalog write fails.
      replaceFile(PUBLISHED_SLUGS, JSON.stringify(Object.fromEntries(registry), null, 2) + "\n");
    }
    replaceFile(output, catalog);
    const counts = Object.keys(cutoffs).map((country) => `${country} ${places.filter((p) => p.country === country).length}`);
    console.log(`Wrote ${places.length} places (${counts.join(", ")}) to ${output}.`);
  } finally {
    if (lock !== undefined) {
      closeSync(lock);
      rmSync(lockPath);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
