import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import fixture from "./fixtures/rp-1948.json";

it("compares the full fixture by default and reports unavailable values separately", () => {
  const dates = ["2026-03-31", "2026-04-01", "2026-04-02"];
  const [march, aprilMatch, aprilMismatch] = fixture.days.filter((day) => dates.includes(day.date));
  const directory = mkdtempSync(join(tmpdir(), "panchanga-rp-diff-"));
  const fixturePath = join(directory, "fixture.json");
  const reportPath = join(directory, "report.json");
  const script = fileURLToPath(new URL("../scripts/rp-diff.mjs", import.meta.url));
  try {
    writeFileSync(fixturePath, JSON.stringify({
      days: [
        { ...march, tithi: undefined },
        aprilMatch,
        { ...aprilMismatch, tithi: [{ ...aprilMismatch.tithi[0], rpName: "Pratipad", number: 1 }] },
      ],
    }));
    const stdout = execFileSync(process.execPath, [script, "--fixture", fixturePath, "--json", reportPath], {
      encoding: "utf8",
    });
    expect(stdout).toMatch(/^  tithi\s+1\/2\s+1\s+1\s+\d+\r?$/m);

    const { range, results } = JSON.parse(readFileSync(reportPath, "utf8"));
    expect(range).toEqual({ from: dates[0], to: dates[2] });
    expect(results.map((row: { date: string }) => row.date)).toEqual(dates);
    expect(results[0].unavailable).toEqual(["tithi"]);
    expect(results[0].mismatches).toEqual([]);
    expect(results[2].mismatches).toMatchObject([{ field: "tithi" }]);
  } finally {
    rmSync(reportPath, { force: true });
    rmSync(fixturePath, { force: true });
    rmdirSync(directory);
  }
});
