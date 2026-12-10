import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { generatePlaces } from "../scripts/gen-places.mjs";

const cutoffs = { US: 10_000, CA: 10_000, IN: 15_000 };

it("rejects invalid cutoffs before touching an existing catalog", () => {
  const directory = mkdtempSync(join(tmpdir(), "panchanga-places-"));
  const output = join(directory, "places.ts");
  const script = fileURLToPath(new URL("../scripts/gen-places.mjs", import.meta.url));
  try {
    writeFileSync(output, "existing catalog\n");
    for (const [name, value] of [["POP_MIN", "10,000"], ["POP_MIN_IN", ""]]) {
      const result = spawnSync(process.execPath, [script, output], {
        encoding: "utf8",
        env: { ...process.env, POP_MIN: "10000", POP_MIN_IN: "15000", [name]: value },
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`${name} must be a non-negative integer`);
      expect(readFileSync(output, "utf8")).toBe("existing catalog\n");
    }
  } finally {
    rmSync(output, { force: true });
    rmdirSync(directory);
  }
});

it("keeps published slugs with their GeoNames IDs when populations change", () => {
  const tanda = {
    cityId: 1, name: "Tanda", adminCode: "36", country: "IN",
    loc: { coordinates: [82.65841, 26.54953] }, population: 20_000,
  };
  const second = { ...tanda, cityId: 2, loc: { coordinates: [78.94187, 28.97621] }, population: 50_000 };
  const published = { 1: "tanda-up", 2: "tanda-up-2" };
  const { places } = generatePlaces([tanda, second], () => [], published, cutoffs);
  expect(places.map((p) => [p.sourceId, p.slug])).toEqual([[2, "tanda-up-2"], [1, "tanda-up"]]);

  const withNewCity = generatePlaces([second, { ...tanda, cityId: 3 }], () => [], published, cutoffs);
  expect(withNewCity.places.map((p) => [p.sourceId, p.slug])).toEqual([[2, "tanda-up-2"], [3, "tanda-up-3"]]);
});

it("selects the unique in-country timezone and surfaces ambiguous lookups", () => {
  const city = {
    cityId: 1, name: "Example", adminCode: "AZ", country: "US",
    loc: { coordinates: [-111, 31.4] }, population: 20_000,
  };
  const build = (zones: string[]) => generatePlaces([city], () => zones, {}, cutoffs);
  expect(build(["America/Hermosillo", "America/Phoenix"]).places[0].timeZone).toBe("America/Phoenix");
  expect(build(["America/Phoenix", "America/Hermosillo"]).places[0].timeZone).toBe("America/Phoenix");
  expect(() => build(["America/Hermosillo"])).toThrow(/found 0/);
  expect(() => build(["America/Phoenix", "America/Denver"])).toThrow(/found 2/);
});

it("keeps the City of Vernon and excludes the Vernon Lake stop", () => {
  const vernon = {
    cityId: 6173864, name: "Vernon", adminCode: "02", country: "CA",
    loc: { coordinates: [-119.27337, 50.26729] }, population: 47_274,
  };
  const stop = {
    ...vernon, cityId: 6173865, loc: { coordinates: [-126.36157, 50.0261] }, population: 48_073,
  };
  const result = generatePlaces([stop, vernon], () => ["America/Vancouver"], { 6173864: "vernon-bc" }, cutoffs);
  expect(result.places).toMatchObject([{ slug: "vernon-bc", longitude: -119.27337, latitude: 50.26729 }]);
});
