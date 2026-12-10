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

**Validation baseline:** reproduces Drik Panchang exactly for 2026 at New Delhi
and Calgary (139 conformance assertions) and drops **zero** festivals across
2024–2030 at New Delhi, Calgary, New York and Sydney, and in every kṣaya-māsa
year 1900–2200 (1963, 1964, 1983, 2123, 2124) at New Delhi.

---

## Open items

None.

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
