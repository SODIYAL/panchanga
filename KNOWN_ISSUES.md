# Known Issues & Deferred Nirṇaya Decisions

Festival-date (`tithi`-nirṇaya) edge cases that are **known and deliberately not
changed**, and why. Fixed items are removed from this file; their history is in
git and their behaviour is pinned by regression tests.

**Project decisions (set the target for everything below):**

- **Sampradāya:** **Smārta** (Drik Panchang default). A **Vaiṣṇava Ekādaśī profile**
  exists (`allRules(year, { sampradaya: "vaishnava" })` — aruṇodaya daśamī-vedha /
  Gauṇa shift); all other rules are currently sampradāya-independent.
- **Authority of record:** **Drik Panchang** — every changed date is validated
  against Drik.

**Validation baseline:** reproduces Drik Panchang for 2026 at New Delhi and
Calgary with the pinned exceptions listed in the conformance tests (Mahā Navamī
2026 +1; Pūrṇimā Vrat moonrise-day vs snāna-day; Mithuna Saṅkrānti ±1 at
Calgary). Every result that carries a date lies inside the queried year; a rule
whose tithi has no occurrence in the year (Pauṣa in 2026) is undated with a
diagnostic.

---

## Open items

1. **Mahā Navamī 2026 (New Delhi)** — engine Oct 20, Drik Oct 19. Drik's
   Durgā-Pūjā Sandhi convention; not expressible in the tithi-pervasion grammar.
   Pinned in `test/conformance.test.ts`.
2. **Doubled Pauṣa month** — see
   `docs/plans/2026-12-10-festival-year-boundary-fix.md` §9. When a calendar year
   contains two Pauṣa pakṣas (2025: Jan 10 and Dec 30 Putradā Ekādaśī; 2028
   similar) only the January one is reported, because rule ids are one-per-month.
   Needs a grammar extension.

---

## Scope (by design)

- **Smārta** sampradāya; **pūrṇimānta** month system (amānta label derived).
- **Two genuinely disputed festivals** (real textual, not engine, divergence):
  Vat Sāvitrī (Amāvāsyā north — modelled — vs Pūrṇimā west — also modelled as
  `vat-purnima-vrat`) and Hanumān Jayantī (multiple regional dates). Handled as a
  legitimate *vyavasthā*, not resolved to a single "correct" date.
- **Kṣaya-māsa convention:** the merged lunation's śukla pakṣa carries the first
  month and its kṛṣṇa pakṣa the second (Dharmasindhu, Kāla-nirṇaya ch. 3:
  "pūrvārdha of the first month, uttarārdha of the second"); the halves left
  without a lunation are observed on the same tithi of the kṣaya lunation.
  Pinned against the published 1983 dates (Mahāśivarātri Feb 11, Vasant Pañcamī
  Jan 19); Drik itself was not checked for kṣaya years.

---

*When an open item is fixed, delete it here and add a regression test to
`test/multiyear-regression.test.ts` so the fix cannot silently regress.*
