# Fix: festivals near the New Year resolve to the wrong calendar year

Status: ready to implement. Written 2026-12-10 after a review of `src/festivals.ts`
and `src/rules.ts`. Everything below was verified by running the engine; nothing is
guessed. Where a value must be confirmed by running a command, the command is given.

---

## 0. Read this first

**Scope of this task (do all of it):**

1. Fix the year-boundary bug in `src/festivals.ts` (section 3).
2. Fix a misleading diagnostic message in the same function (section 4).
3. Add regression tests and update two tests that the fix will correctly break (section 5).
4. Make the New Delhi conformance test actually assert (section 6).
5. Correct stale comments in `src/rules.ts` and `KNOWN_ISSUES.md` (section 7).
6. Run the acceptance checks in section 8 and report their output verbatim.

**Out of scope (do NOT attempt):** the "doubled Pauṣa month" problem described in
section 9. It needs a grammar change and is a separate piece of work. If you find
yourself adding a field to `src/types.ts`, stop.

**Ground rules:**

- Run `npm test` before touching anything. Baseline: 31 files, 569 tests, all pass.
- Tests import from `src/` directly (Vitest compiles TypeScript), so you do not need
  `npm run build` to run tests. You DO need `npm run build` before running the
  verification scripts in section 8, because they load `api-engine/index.js`, which
  is a generated bundle of `src/`.
- Before editing, copy the current bundle so the before/after comparison in 8.3 works:
  `cp api-engine/index.js <scratch-dir>/old-bundle.js`
- Do not change any rule's `precedence`, `window`, `tithi`, `paksha` or `month`.
  This task does not change what any correctly-dated festival resolves to.
- Do not "fix" dates in existing test files to make them pass. If an existing
  assertion fails after your change, section 5.3 says exactly which failures are
  expected and how to handle them. Any other failure means your change is wrong.

---

## 1. How festival resolution works (only what you need)

- `src/rules.ts` is data: a list of `FestivalRule` objects. Each has an `id`
  (e.g. `gita-jayanti`), a lunar `month.purnimanta` label (e.g. `"Margashirsha"`),
  and an `observance` saying which tithi (lunar day) and which time window.
- `src/festivals.ts` is the evaluator. `computeFestivals(year, loc, { rules })`
  returns one `FestivalResult` per rule: `{ id, date: "YYYY-MM-DD" | "", instants,
  monthLabel, diagnostics }`. An empty `date` means "no date this year", and the
  `diagnostics` array must say why (the file's rule is "NEVER SILENTLY DROP").
- Three resolvers need a tithi interval: `resolveTithiPervades`, `resolveMoonrise`,
  `resolveSolarArghya`. All three call **`findTithiIntervalInMonth(n, month, year,
  diagnostics)`** (currently around line 572) to get the `{start, end}` UTC interval
  of tithi number `n` in the named lunar month, then turn that interval into a civil
  day for the location.
- Lunar months do not line up with calendar years. The same lunar month name can
  occur in late December of year Y−1 and again in December of year Y, and a lunar
  month that normally spans December/January (Pauṣa) can have no tithis at all in
  some calendar years.

---

## 2. The bug

### 2.1 Symptom

`computeFestivals(2024, NEW_DELHI, …)` returns `gita-jayanti` with
`date: "2023-12-22"`. The correct date is `2024-12-11` (Ekādaśī is the tithi at
New Delhi sunrise on 2024-12-11; verified with `tithiBoundaries`). The same thing
happens for every rule in the Mārgaśīrṣa and Pauṣa months, in 5 of the 7 years
2024–2030, at every location tested (New Delhi, Calgary, New York):

| Query year | Rule id | Engine returns | Should return |
|---|---|---|---|
| 2024 | `gita-jayanti`, `ekadashi-margashirsha-shukla` | 2023-12-22/23 | 2024-12-11 |
| 2027 | `gita-jayanti`, `ekadashi-margashirsha-shukla` | 2026-12-19/20 | 2027-12-09 |
| 2030 | `gita-jayanti`, `ekadashi-margashirsha-shukla` | 2029-12-15/16 | 2030-12-05 |
| 2030 | `ekadashi-pausha-krishna` | 2029-12-30/31 | 2030-12-21 |
| 2026 | `amavasya-pausha` | 2027-01-07 | *(none — see 2.3)* |
| 2026 | `ekadashi-pausha-shukla` | 2025-12-30 | *(none — see 2.3)* |

(Day-of-month differs by one between Delhi and Calgary because of time zones; the
year is what is wrong.)

This reaches users: `GET /api/festivals?year=2024` lists Gita Jayanti on
2023-12-22, and the ICS feed (`api/_lib.ts`, `calendar` route) serves a rolling
current+next year deduplicated by `id-date`, so the real 2027 Gita Jayanti never
appears in anyone's subscribed calendar.

### 2.2 Root cause

In `findTithiIntervalInMonth` (`src/festivals.ts`):

1. It builds `starts` = the year's new moons **plus one lunation before the first
   and one after the last** (lines ~578–582). The bracketing is needed so tithis in
   early January and late December are found. But it means the scan also covers a
   lunation that lies mostly in the *previous* December (or the *next* January).
2. Every lunation whose month label matches the rule is kept in `matches`.
3. If more than one matches, the non-adhika branch (line ~676) prefers a *nija*
   (non-leap) match, then — after sorting by start time at line ~706 — **returns
   the earliest**. There is no check that the match falls inside `year`.

So for year 2024 and month "Margashirsha", the Dec-2023 lunation and the Dec-2024
lunation both match; the earliest (Dec 2023) wins.

### 2.3 Consequence you must expect: some rules legitimately have no date

Because a calendar year can contain zero occurrences of a Pauṣa tithi, the correct
output for some rules in some years is **no date**. Example: in 2026 (which has a
leap month, Adhika Jyeṣṭha, pushing everything late), the Pauṣa Ekādaśīs fall on
2025-12-30 and 2027-01-02. Drik Panchang lists 12 Amāvāsyās in 2026 and none of
them is Pauṣa. After the fix, these rule ids will have `date: ""` for 2026, with a
diagnostic saying why. **That is correct, not a regression.** Section 5.3 tells you
how to update the one test that asserts "nothing is undated".

The affected ids at **Calgary, 2026** (confirm by running; all six are Pauṣa):
`amavasya-pausha`, `ekadashi-pausha-krishna`, `ekadashi-pausha-shukla`,
`masik-shivaratri-pausha`, `pradosh-pausha-krishna`, `pradosh-pausha-shukla`.
At New Delhi 2026 the list is the same minus `pradosh-pausha-shukla` (its Trayodaśī
reaches the Jan 1, 2026 evening window there).

---

## 3. The fix

### 3.1 Design (why it is done this way)

The right test for "belongs to this year" is **the resolved civil date**, not the
tithi's midpoint. A tithi that starts on Dec 31 can resolve to Jan 1 for a
sunrise-anchored rule, and a Vaiṣṇava vedha shift can push a Dec 31 tithi to Jan 1.
Filtering on the tithi interval would misplace those. So:

1. `findTithiIntervalInMonth` becomes `findTithiIntervalCandidates` and returns
   **all** matching intervals in preference order (no year filtering inside it).
2. Each of the three resolvers is split into a thin wrapper and an inner
   `…ForInterval` function containing its existing body.
3. A shared helper `resolveFirstInYear` tries candidates in order and keeps the
   first whose resolved civil date starts with `${year}-`.

Property to preserve (section 8.3 checks it): **any rule that already resolved to an
in-year date keeps exactly the same date.** The preference order (nija before
adhika, earliest first) is unchanged; the only difference is that out-of-year
candidates are skipped instead of winning.

### 3.2 Step A — `findTithiIntervalCandidates`

Replace `findTithiIntervalInMonth` with the following. Keep the scanning loop
(lines ~578–625: `starts`, `requestsAdhika`, `matches`, `seen`, label matching,
kṣaya "absorbed" logic) **exactly as it is**. Only the part after the loop changes.

```ts
interface TithiCandidate {
  interval: { start: Date; end: Date };
  adhika: boolean;
  absorbed: boolean;
}

/**
 * Every occurrence of absolute tithi `n` (1..30) carrying pūrṇimānta label
 * `monthPurnimanta` among the lunations that touch `year`, in preference order:
 * nija (non-leap) lunations before adhika ones, earliest first. The caller
 * resolves each to a civil day and keeps the first that falls inside `year`
 * (see resolveFirstInYear) — the bracketing lunations scanned here can lie in the
 * neighbouring year, so no single "earliest match" is safe to return.
 *
 * When the rule names an adhika month ("Adhika Jyeshtha") only adhika lunations
 * are returned; an empty list means that year has no such leap month.
 */
function findTithiIntervalCandidates(
  n: number,
  monthPurnimanta: string,
  year: number,
  diagnostics: string[],
): TithiCandidate[] {
  // ... existing code from `const nms = newMoons(year);` through the end of the
  //     `for (const nmStart of starts)` loop, unchanged. It fills `matches`
  //     (an array of { interval, adhika, absorbed }) ...

  if (matches.length === 0) {
    // keep the two existing "no ... found" diagnostics exactly as they are
    return [];
  }
  matches.sort((a, b) => a.interval.start.getTime() - b.interval.start.getTime());

  if (requestsAdhika) {
    const adhika = matches.filter((m) => m.adhika);
    if (adhika.length === 0) {
      diagnostics.push(
        `rule "${monthPurnimanta}" requests an adhika lunation but none exists in ${year}`,
      );
    }
    return adhika;
  }

  if (matches.length > 1) {
    const leap = matches.some((m) => m.adhika);
    diagnostics.push(
      `${matches.length} occurrences of tithi ${n} labelled "${monthPurnimanta}" in the lunations ` +
        `touching ${year}` +
        (leap ? " (adhika month present; nija lunation preferred)" : "") +
        `; keeping the first that resolves to a civil day within ${year}`,
    );
  }
  return [...matches.filter((m) => !m.adhika), ...matches.filter((m) => m.adhika)];
}
```

Delete the old `pick` closure and the old post-loop `if/else` ladder; the kṣaya
diagnostic it emitted moves into the helper in Step B.

### 3.3 Step B — `resolveFirstInYear` helper

Add this next to the resolvers (it needs `localDayString`, `lunarMonth`,
`LUNAR_MONTH_NAMES`, `iso`, all already imported/defined in the file):

```ts
type Resolved = { day: Date | null; instants: Record<string, string> };

/**
 * Resolve candidates in order; return the first whose civil date lies in `year`.
 * Diagnostics produced while resolving a rejected candidate are discarded (they
 * describe a day we are not using); the rejection itself is recorded.
 */
function resolveFirstInYear(
  cands: TithiCandidate[],
  n: number,
  monthPurnimanta: string,
  year: number,
  loc: GeoLocation,
  diagnostics: string[],
  resolveOne: (interval: { start: Date; end: Date }, diags: string[]) => Resolved,
): { result: Resolved; chosen: TithiCandidate | null } {
  for (const c of cands) {
    const scratch: string[] = [];
    const r = resolveOne(c.interval, scratch);
    const date = r.day ? localDayString(r.day, loc.timeZone) : "";
    if (date.startsWith(`${year}-`)) {
      if (c.absorbed) {
        const mid = new Date((c.interval.start.getTime() + c.interval.end.getTime()) / 2);
        const [first, second] = lunarMonth(mid).kshayaMonths!;
        diagnostics.push(
          `kṣaya-māsa: "${monthPurnimanta}" pakṣa has no lunation of its own; observed on tithi ${n} ` +
            `of the merged ${LUNAR_MONTH_NAMES[first]}–${LUNAR_MONTH_NAMES[second]} kṣaya lunation`,
        );
      }
      diagnostics.push(...scratch);
      return { result: r, chosen: c };
    }
    diagnostics.push(
      `tithi ${n} occurrence ${iso(c.interval.start)}–${iso(c.interval.end)} ` +
        (date ? `resolves to ${date}, outside ${year}` : "produced no civil day") +
        `; skipped`,
    );
  }
  if (cands.length > 0) {
    diagnostics.push(
      `no occurrence of tithi ${n} in "${monthPurnimanta}" resolves to a civil day within ${year}`,
    );
  }
  return { result: { day: null, instants: {} }, chosen: null };
}
```

### 3.4 Step C — split the three resolvers

For each of `resolveTithiPervades`, `resolveMoonrise`, `resolveSolarArghya`:

1. Rename the existing function to `<name>ForInterval` and change its signature to
   `(obs, interval: { start: Date; end: Date }, loc: GeoLocation, diagnostics: string[])`.
   Delete the lines inside it that compute `n` and call `findTithiIntervalInMonth`
   (and, in `resolveTithiPervades`, the `prefer-adhika` block). Everything from
   `instants.tithiStart = iso(interval.start);` onward stays exactly as it is. None
   of these bodies use `year` or `monthPurnimanta` after the interval is known —
   check this with a search before deleting the parameters.
2. Add a new wrapper with the ORIGINAL name and signature. For `resolveMoonrise`
   and `resolveSolarArghya`:

```ts
function resolveMoonrise(obs, year, loc, monthPurnimanta, diagnostics): Resolved {
  const n = absoluteTithi(obs.paksha, obs.tithi);
  const cands = findTithiIntervalCandidates(n, monthPurnimanta, year, diagnostics);
  return resolveFirstInYear(cands, n, monthPurnimanta, year, loc, diagnostics,
    (interval, diags) => resolveMoonriseForInterval(obs, interval, loc, diags)).result;
}
```

   For `resolveTithiPervades`, keep the `prefer-adhika` behaviour by putting the
   adhika candidates first:

```ts
function resolveTithiPervades(obs, year, loc, monthPurnimanta, diagnostics): Resolved {
  const n = absoluteTithi(obs.paksha, obs.tithi);
  let cands: TithiCandidate[] = [];
  if (obs.adhika === "prefer-adhika" && !/adhika/i.test(monthPurnimanta)) {
    cands = findTithiIntervalCandidates(n, `Adhika ${monthPurnimanta}`, year, []);
  }
  cands = [...cands, ...findTithiIntervalCandidates(n, monthPurnimanta, year, diagnostics)];
  const { result, chosen } = resolveFirstInYear(cands, n, monthPurnimanta, year, loc, diagnostics,
    (interval, diags) => resolveTithiPervadesForInterval(obs, interval, loc, diags));
  if (chosen?.adhika && obs.adhika === "prefer-adhika") {
    diagnostics.push(`adhika(prefer-adhika): observing in the Adhika ${monthPurnimanta} lunation`);
  }
  return result;
}
```

3. Make sure nothing else references `findTithiIntervalInMonth`. It is not
   exported; the only matches outside `src/festivals.ts` are two *comments* in
   `src/rules.ts` (~lines 638 and 678) — update the name in both.
4. Update the doc comment above the renamed function (the old one says "we return
   the earliest and record the rest" — no longer true).

Run `npm run prepare` (type-check) and `npm test` after this step. Expected: the
suite passes except for the failures listed in 5.3.

---

## 4. The misleading diagnostic

Already handled by Step A: the old message `"... (adhika month present); preferring
the Nija (non-adhika) lunation"` was emitted whenever two lunations matched, even
in years with no leap month (e.g. 2024). The new message only says "adhika month
present" when a matched lunation really is adhika. Nothing else to do; just confirm
by grepping the diagnostics of a 2024 run for the phrase "adhika month present" —
there should be none.

---

## 5. Tests

### 5.1 Add regression tests (new `describe` block in `test/multiyear-regression.test.ts`)

The file already has `dateOf(year, loc, id)` and `DELHI`. Add:

```ts
describe("year-boundary: Mārgaśīrṣa/Pauṣa rules resolve inside the queried year", () => {
  // Before the fix the bracketing lunation from the previous December won the
  // "earliest match" tie and these returned the PREVIOUS year's date.
  it("Gita Jayanti lands in the queried year", () => {
    expect(dateOf(2024, DELHI, "gita-jayanti")).toBe("2024-12-11");
    expect(dateOf(2027, DELHI, "gita-jayanti")).toBe("2027-12-09");
    expect(dateOf(2030, DELHI, "gita-jayanti")).toBe("2030-12-05");
    expect(dateOf(2024, DELHI, "ekadashi-margashirsha-shukla")).toBe("2024-12-11");
  });
  it("Saphala Ekādaśī 2030 is Dec 21, not the previous year's", () => {
    expect(dateOf(2030, DELHI, "ekadashi-pausha-krishna")).toBe("2030-12-21");
  });
  it("every dated result lies inside the queried year (2024–2030, New Delhi)", () => {
    for (let y = 2024; y <= 2030; y++) {
      const { results } = computeFestivals(y, DELHI, { rules: allRules(y) });
      const stray = results.filter((r) => r.date && !r.date.startsWith(`${y}-`)).map((r) => `${r.id}=${r.date}`);
      expect(stray, `year ${y}`).toEqual([]);
    }
  });
  it("a Pauṣa rule with no occurrence in the year is undated WITH a diagnostic (never silent)", () => {
    const { results } = computeFestivals(2026, DELHI, { rules: allRules(2026) });
    const r = results.find((x) => x.id === "amavasya-pausha")!;
    expect(r.date).toBe("");
    expect(r.diagnostics.join(" ")).toMatch(/within 2026/);
  });
});
```

The four hard-coded dates above were verified: on each, `tithiBoundaries` at New
Delhi sunrise gives tithi 11 (or 26 for Saphala) with the expected month label.

### 5.2 Add a check that the fix changed nothing it should not have

Add to the same file:

```ts
it("fix is behaviour-preserving for already-correct dates (spot checks)", () => {
  // Values from the existing 2026 fixtures/tests; must be unchanged.
  expect(dateOf(2026, DELHI, "maha-shivratri")).toBe("2026-02-15");
  expect(dateOf(2026, DELHI, "diwali-lakshmi-puja")).toBe("2026-11-08");
  expect(dateOf(2025, DELHI, "ekadashi-margashirsha-shukla")).toBe("2025-12-01");
});
```

Take the first two values from `test/fixtures/2026-new-delhi.json` rather than
trusting the numbers typed here; if they differ, the fixture wins.

### 5.3 Existing tests the fix will break — and how to handle each

Only these two kinds of failure are expected. Anything else = your change is wrong.

**(a) `test/conformance-calgary-vratas.test.ts` → "every recurring vrata resolves at
Calgary (no undated entries)".** It asserts the undated list equals
`CALGARY_NISHITA_GAP` (currently `[]`). After the fix the undated list for Calgary
2026 is the six Pauṣa ids in section 2.3. Rename the constant to
`CALGARY_2026_NO_PAUSHA`, set it to those six ids (sorted), and replace its comment
with: "In 2026 the Pauṣa tithis fall on 2025-12-30/31 and 2027-01-02..07 — no Pauṣa
Ekādaśī, Pradoṣa, Śivarātri or Amāvāsyā occurs inside the calendar year (Drik lists
no Pauṣa Amāvāsyā in 2026). These are correctly undated, each with a diagnostic."
**Check first** that the actual undated list printed by the failing assertion
contains only `*-pausha*` ids. If any non-Pauṣa id is undated, stop and
investigate.

**(b) Any "no undated / drops zero" assertion in `test/multiyear-regression.test.ts`
for the kṣaya years (1963, 1964, 1983, 2123, 2124) or 2024–2030.** Same rule: the
newly undated ids must all be Pauṣa- or Mārgaśīrṣa-anchored and must carry the
"within YEAR" diagnostic. Pin them with a comment; do not loosen the assertion in
any other way.

If a Calgary/Delhi *date* assertion (not an undated-list assertion) fails, that is
NOT expected. Revert and re-read section 3.

---

## 6. Make the New Delhi conformance test a real gate

`test/conformance.test.ts` compares the 24 core festivals against
`test/fixtures/2026-new-delhi.json` but its only assertion is
`expect(matchRate).toBeGreaterThanOrEqual(0)`, so it cannot fail. Actual state:
23/24; `maha-navami` is 2026-10-20 vs Drik 2026-10-19 — a documented, deliberate
difference (see the long comment above `maha-navami` in `src/rules.ts`: Drik applies
a Durgā-Pūjā Sandhi convention the generic grammar cannot express).

Add, inside the existing `describe`, after the summary `it`:

```ts
// Pinned, documented differences from Drik (see src/rules.ts for the reasoning).
const KNOWN_DIFFS: Record<string, string> = {
  "maha-navami": "2026-10-20", // Drik 2026-10-19 (Sandhi/Navamī-on-Aṣṭamī-day convention)
};

it("matches Drik Panchang New Delhi 2026 on every core festival (pinned diffs listed above)", () => {
  for (const r of rows) {
    expect(r.computed, r.slug).toBe(KNOWN_DIFFS[r.slug] ?? r.drik);
  }
});
```

Also replace the comment "The gate will be added in Phase 4b" with "Gate: the
assertion below."

---

## 7. Stale documentation to correct

### 7.1 `src/rules.ts`

| Where | Problem | Change to |
|---|---|---|
| `maha-navami` comment (~line 361–364): "NOTE: Durga Ashtami … intentionally stays on max-window-fraction … do NOT switch it to udaya." | False — `durga-ashtami` already uses `precedence: "udaya"`. | "Durga Ashtami uses the same udaya precedence (see its comment)." |
| `durga-ashtami` comment (~line 349–353): "Drik lists BOTH Durgā Aṣṭamī and Mahā Navamī on Sep 26 [2028]" | Contradicts `test/multiyear-regression.test.ts` (~line 171), which pins Aṣṭamī Sep 26 and Navamī Sep 27 and is what the engine produces. | Do not assert what Drik publishes. Write: "The two policies diverge in 2028, where udaya gives Aṣṭamī Sep 26 and Navamī Sep 27 (pinned in multiyear-regression.test.ts; max-window-fraction gave Sep 25). Drik's own 2028 listing has not been re-verified." |
| `ekadashiRules` doc (~lines 631–640): "generate rules for all 12 regular months … PLUS the Adhika Jyeshtha pair" | Stale — the pair is emitted only in a leap year, for that year's actual leap month, via `adhikaMonthLabel`. | Say so. Also: "26 rule ids are emitted in a leap year; in 2026, 24 of them carry a date (the two Pauṣa Ekādaśīs fall outside the calendar year)." |
| `sankashtiRules` doc (~lines 732–733): "always emits the Adhika Jyeshtha entry; the evaluator handles years without an adhika month gracefully" | Stale, same reason. | "Emits an adhika entry only in a leap year, for that year's actual leap month." |
| Section header (~lines 798–800): "plus the Adhika Jyeshtha entries (present in 2026), which the evaluator resolves to empty in non-adhika years" | Stale. | Same wording as above. |
| `allRules` doc (~lines 1166–1168): "for now they always include the Adhika Jyeshtha entries" | Stale. | Same. |
| `purnimaVratRules` doc (~lines 877–881): "KNOWN ISSUE … fires a day early in ~3/13 months … tracked, not yet implemented" | Contradicts `test/conformance-calgary-vratas.test.ts` `KNOWN_DIFFS`, which treats the earlier day as the correct *vrat* (moonrise) day, confirmed by Drik's own "Vat Purnima Vrat" (Jun 28), in 6 months. | "At far-western longitudes the moonrise vrat day precedes Drik's snāna Pūrṇimā by one day in ~6/13 months (Calgary 2026); Drik's own 'Vat Purnima Vrat' (Jun 28 vs snāna Jun 29) confirms this is the vrat date. `purnimaSnanaRules` gives the snāna-dāna day." |

### 7.2 `KNOWN_ISSUES.md`

- "Validation baseline" paragraph: it says the engine "reproduces Drik Panchang
  exactly for 2026" and "drops zero festivals across 2024–2030". Change to:
  "reproduces Drik Panchang for 2026 at New Delhi and Calgary with the pinned
  exceptions listed in the conformance tests (Mahā Navamī 2026 +1; Pūrṇimā Vrat
  moonrise-day vs snāna-day; Mithuna Saṅkrānti ±1 at Calgary). Every result that
  carries a date lies inside the queried year; a rule whose tithi has no occurrence
  in the year (Pauṣa in 2026) is undated with a diagnostic."
- Under "Open items", replace "None." with:
  1. "Mahā Navamī 2026 (New Delhi) — engine Oct 20, Drik Oct 19. Drik's
     Durgā-Pūjā Sandhi convention; not expressible in the tithi-pervasion grammar.
     Pinned in `test/conformance.test.ts`."
  2. "Doubled Pauṣa month — see `docs/plans/2026-12-10-festival-year-boundary-fix.md`
     §9. When a calendar year contains two Pauṣa pakṣas (2025: Jan 10 and Dec 30
     Putradā Ekādaśī; 2028 similar) only the January one is reported, because rule
     ids are one-per-month. Needs a grammar extension."

---

## 8. Acceptance checks (run all; paste the output in your report)

### 8.1 Type-check, tests, build

```
npm run prepare        # must print nothing (no type errors)
npm test               # all files pass; total test count ≥ 569 + the new tests
npm run build          # regenerates api-engine/index.js
```

### 8.2 No out-of-year dates, and the diagnostic phrase is gone

Save as `<scratch>/check-year.mjs` and run
`node <scratch>/check-year.mjs "file:///<absolute path to repo>/api-engine/index.js"`:

```js
const m = await import(process.argv[2]);
const locs = {
  delhi:   { latitude: 28.6139, longitude: 77.209,    timeZone: "Asia/Kolkata" },
  calgary: { latitude: 51.0447, longitude: -114.0719, timeZone: "America/Edmonton" },
  ny:      { latitude: 40.7128, longitude: -74.006,   timeZone: "America/New_York" },
  sydney:  { latitude: -33.8688, longitude: 151.2093, timeZone: "Australia/Sydney" },
};
let stray = 0, spurious = 0;
for (const [name, loc] of Object.entries(locs)) for (let y = 2024; y <= 2030; y++) {
  const { results } = m.computeFestivals(y, loc, { rules: m.allRules(y) });
  for (const r of results) {
    if (r.date && !r.date.startsWith(`${y}-`)) { stray++; console.log("STRAY", name, y, r.id, r.date); }
    if (y === 2024 && r.diagnostics.some((d) => d.includes("adhika month present"))) { spurious++; console.log("SPURIOUS", name, r.id); }
    if (!r.date && !r.diagnostics.some((d) => /within \d{4}|no tithi|no Adhika|not found|unavailable|polar/.test(d))) console.log("SILENT-DROP", name, y, r.id, r.diagnostics);
  }
}
console.log(`stray=${stray} spurious=${spurious}  (both must be 0)`);
```

Expected last line: `stray=0 spurious=0  (both must be 0)` and no `SILENT-DROP` lines.

### 8.3 Behaviour-preservation diff (old bundle vs new)

Save as `<scratch>/diff-bundles.mjs`; run with two arguments: the `file:///` URL of
the **old** bundle you copied in section 0, then the new one.

```js
const [oldM, newM] = await Promise.all([import(process.argv[2]), import(process.argv[3])]);
const locs = {
  delhi:   { latitude: 28.6139, longitude: 77.209,    timeZone: "Asia/Kolkata" },
  calgary: { latitude: 51.0447, longitude: -114.0719, timeZone: "America/Edmonton" },
  ny:      { latitude: 40.7128, longitude: -74.006,   timeZone: "America/New_York" },
  sydney:  { latitude: -33.8688, longitude: 151.2093, timeZone: "Australia/Sydney" },
};
let bad = 0, fixed = 0;
for (const [name, loc] of Object.entries(locs)) for (let y = 2024; y <= 2030; y++) {
  const a = new Map(oldM.computeFestivals(y, loc, { rules: oldM.allRules(y) }).results.map((r) => [r.id, r.date]));
  const b = new Map(newM.computeFestivals(y, loc, { rules: newM.allRules(y) }).results.map((r) => [r.id, r.date]));
  for (const [id, oldDate] of a) {
    const newDate = b.get(id);
    if (oldDate === newDate) continue;
    const oldWasInYear = oldDate && oldDate.startsWith(`${y}-`);
    if (oldWasInYear) { bad++; console.log("UNEXPECTED CHANGE", name, y, id, oldDate, "->", newDate); }
    else { fixed++; console.log("fixed", name, y, id, oldDate || "(none)", "->", newDate || "(none)"); }
  }
}
console.log(`unexpected=${bad} (must be 0)  fixed=${fixed}`);
```

Expected: `unexpected=0`. Every `fixed` line must show an old date that was in the
wrong year (or empty) becoming either an in-year date or `(none)`.

### 8.4 The original symptom

```
node -e "import('file:///<repo>/api-engine/index.js').then(m=>{const loc={latitude:28.6139,longitude:77.209,timeZone:'Asia/Kolkata'};for(const y of [2024,2027,2030]){const r=m.computeFestivals(y,loc,{rules:m.allRules(y)}).results.find(x=>x.id==='gita-jayanti');console.log(y,r.date)}})"
```

Expected: `2024 2024-12-11`, `2027 2027-12-09`, `2030 2030-12-05`.

---

## 9. Out of scope — the doubled Pauṣa month (for the record only)

Pauṣa is the one lunar month whose tithis can fall in **both** January and December
of the same calendar year (2025: Putradā Ekādaśī on Jan 10 *and* Dec 30; 2028
similar; 2024 and 2027 for the kṛṣṇa pakṣa). Because rule ids are one-per-month
(`ekadashi-pausha-shukla`), only the January occurrence can ever be reported; the
December one is lost even after this fix. Across 2024–2030 at New Delhi that is
about 4 Ekādaśī observances plus the matching Pradoṣa/Pūrṇimā/Amāvāsyā entries.

Fixing it needs: a way for a rule to name *which* occurrence it means (e.g. an
`occurrence` field on `month` in `src/types.ts`), the monthly generators in
`src/rules.ts` emitting a second rule (new id) when the year has two, and
`findTithiIntervalCandidates` honouring the field. Downstream code assumes one
result per rule id (`resolved.set(rule.id, …)`, test `Map`s, `ruleById` in
`api/_lib.ts`), so it is a design change, not a patch. No named core festival is
affected — only the recurring Pauṣa vratas. Do it as its own PR after this one.
