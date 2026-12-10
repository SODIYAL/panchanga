# Design: surface the doubled Pauṣa month (both in-year occurrences)

Status: **awaiting approval** (short design for a small change). Written 2026-12-10,
after `2026-12-10-festival-year-boundary-fix.md` landed. Supersedes that plan's §9.

## Intent & why

Pauṣa is the one lunar month that straddles the Dec/Jan Gregorian boundary, so a
single Gregorian year can contain **two** Pauṣa lunations' worth of a given tithi:
one in early January (tail of the previous winter's Pauṣa) and one in late December
(start of the next winter's Pauṣa). Rule ids are one-per-month, and the
year-boundary fix's `resolveFirstInYear` keeps only the **first** in-year
occurrence (January), so the December observance is silently dropped.

Decision (owner): a year-based query means **every observance dated in that
Gregorian year**. A festival legitimately appearing twice in one Gregorian year is
expected and fine (the lunar calendar does not line up with the Gregorian one), so
both occurrences must be shown.

Confirmed current behaviour: `computeFestivals(2024, New Delhi)` returns Saphala
Ekādaśī (`ekadashi-pausha-krishna`) on 2024-01-07 and drops the real 2024-12-26.

## Scope (measured, 2020–2036 scan)

- Affects **only Pauṣa**, and **every** Pauṣa tithi: ekādaśī (śukla & kṛṣṇa),
  pradoṣa, masik-śivarātri, amāvāsyā, saṅkaṣṭī-caturthī. Roughly 2–5 dropped
  observances per year, in most years (2021, 2022, 2024, 2025, 2027, 2028, 2030,
  2032, 2033, 2035, 2036 in that window).
- The apparent "doubling" of adhika months (Jyeṣṭha 2026, Chaitra 2029, …) is a
  **separate, already-solved** case — those carry distinct `adhika-` ids. Out of
  scope here.
- No **core/named** festival is affected — only recurring Pauṣa vratas.
- No **derived** rule is Pauṣa-anchored (checked), so derived rules are unaffected.

## Goals / non-goals / anti-goals

- **Goal:** a year query (and the ICS feed) returns *both* in-year Pauṣa
  occurrences, the January one unchanged and the December one additional.
- **Goal:** zero change to every non-doubling case — same ids, dates, diagnostics.
- **Non-goal:** generalising a 1-to-many result model for all rules; changing
  adhika handling; changing any date that already resolves.
- **Anti-goal:** phantom empty rules or new "never-silent-drop" diagnostic noise in
  years with no doubling; breaking the `resolved`-Map / `rules.map` id contract that
  derived-rule lookups and the test suite depend on.

## Approaches considered

1. **Extra results, appended at resolution (CHOSEN).** Keep one Pauṣa rule. The
   resolver returns its primary (first-in-year) result as today, plus any further
   in-year occurrences as *extra* results carrying a suffixed id. `computeFestivals`
   keeps `resolved.set(rule.id, primary)` untouched and appends the extras to the
   results list. Smallest blast radius; non-doubling cases are byte-identical.
2. **Pre-generate a second Pauṣa rule (the old §9 sketch).** Rejected: the second
   rule is empty in the ~half of years with no doubling, adding undated results and
   top-level diagnostics every such year, and it touches the rule schema.
3. **General 1-to-many result model.** Rejected: rewrites the core `resolved`-Map /
   `rules.map` contract that derived rules and many tests lean on — large surface
   area for a Pauṣa-only phenomenon.

**Second-occurrence id: `#2`** (owner's call). Safe: festival ids never appear in a
URL path or query (only in JSON bodies and the ICS `UID`), so no percent-encoding
issue. The December occurrence of `ekadashi-pausha-krishna` becomes
`ekadashi-pausha-krishna#2`, same display name, dated 2024-12-26.

## The how (decided)

- `resolveFirstInYear` → also collect the remaining in-year candidates. New return
  shape: the primary `{ result, chosen }` plus `extras`, each an in-year occurrence
  resolved to its own `{ day, instants, diagnostics }` (candidate `scratch`
  diagnostics attach to that extra, not the primary). Extras are deduped by civil
  date (skip any date already taken by the primary) and ordered by date.
- Only the three tithi-interval resolvers (`tithi-pervades`, `moonrise`,
  `solar-arghya`) can yield extras; the other observance kinds return none.
- `resolveFestival`/`computeFestival` return the primary `FestivalResult` plus a
  list of extra `FestivalResult`s. The nth extra (n ≥ 1) gets id `${rule.id}#${n+1}`
  (only `#2` occurs in practice), `monthLabel` from its own date, and its own
  diagnostics (incl. a note that it is the 2nd in-year occurrence).
- `computeFestivals`: `resolved.set` and the per-rule loop are unchanged; after
  `results = rules.map(...)`, append the collected extras, then the existing
  date-sort orders them in. Extras are **not** added to the `resolved` Map (derived
  lookups and `rules.map` stay base-id only).
- `api/_lib.ts`: before the `ruleById.get(r.id)` name lookup (two sites — the
  festivals list and the ICS feed), strip a trailing `#\d+` so the extra inherits
  the base rule's `displayName`. The ICS `UID` (`${id}-${date}`) is already unique.
- `onTithiWindow` (audit hook) also fires for an extra, under the base rule id.
  Known minor imprecision: the audit's per-rule margin then covers both occurrences;
  acceptable for a dev-only robustness metric. Noted, not fixed here.

## What's left to the builder

- Wire the extras shape through the three resolvers and the assembly as above.
- Tests: new regression (2024 New Delhi — both Saphala dates, Jan 7 primary +
  `#2` Dec 26; and a non-doubling year with no `#2`); ICS feed shows both with
  distinct UIDs. Update tests that enumerate ekādaśī ids or count per-category dates
  for **doubling years** (e.g. `vaishnava-ekadashi` iteration must tolerate `#2`
  ids; any date-count assertion on a doubling year rises by the extras). The 2026
  New Delhi / Calgary conformance tests are unaffected (2026 has no Pauṣa doubling).
- Acceptance: both occurrences present for a sample of doubling years across
  locations; no `#2` in non-doubling years; every other id/date unchanged
  (a before/after bundle diff, as in the year-boundary fix).
