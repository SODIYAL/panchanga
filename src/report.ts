/**
 * src/report.ts — a printable janma-kuṇḍalī report: one self-contained HTML
 * document (inline CSS and SVG, no scripts, no external requests) assembled
 * from a chart, its analysis and, optionally, the lifetime timeline.
 *
 * It PRESENTS the engine's output and adds nothing to it: every figure in
 * the report is one the engine computed, and — in keeping with the jyotiṣa
 * plan's principle 1 — there is no interpretive or predictive text. Sections
 * that need a birth time are omitted from a time-unknown (Moon-chart) report
 * and the report says so.
 */

import { RASHI_NAMES, type Graha } from "./grahas.js";
import type { Kundali } from "./kundali.js";
import type { KundaliAnalysis } from "./analysis.js";
import type { LifeTimeline } from "./transits.js";
import { chartSvg, grahaOccupants, type ChartStyle } from "./chart-svg.js";

export interface ReportInput {
  chart: Omit<Kundali, "lagna"> & { lagna?: Kundali["lagna"] };
  analysis: KundaliAnalysis;
  /** Lifetime Saturn/Jupiter/Rāhu timeline; its section is omitted when absent. */
  timeline?: LifeTimeline;
  /** Person's name for the heading (optional). */
  name?: string;
  /** Place name for the heading (optional). */
  placeName?: string;
  style?: ChartStyle;
}

const esc = (v: unknown): string =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const dms = (deg: number): string => {
  const total = Math.round(deg * 60);
  return `${Math.floor(total / 60)}°${String(total % 60).padStart(2, "0")}′`;
};

const table = (head: string[], body: (string | number)[][], cls = ""): string =>
  `<table${cls ? ` class="${cls}"` : ""}><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>` +
  body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") +
  "</tbody></table>";

/** Three-letter sign headings (Vṛṣabha/Vṛścika and Meṣa/Mīna kept distinct). */
const SIGN_ABBR = ["Mes", "Vrs", "Mit", "Kar", "Sim", "Kan", "Tul", "Vrc", "Dha", "Mak", "Kum", "Min"];

const section = (title: string, inner: string): string => `<section><h2>${esc(title)}</h2>${inner}</section>`;

const CSS = `
:root{--ink:#1f1a17;--muted:#6f5a4b;--line:#d9c7b3;--accent:#b3401a;--paper:#fffdf7;--band:#f6eee2;
--kundali-bg:#fffdf7;--kundali-line:#7a3b12;--kundali-ink:#1f1a17;--kundali-muted:#8a6d57;--kundali-accent:#b3401a}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 Georgia,"Times New Roman",serif}
main{max-width:1000px;margin:0 auto;padding:28px 20px 48px}
header h1{margin:0 0 4px;font-size:30px;text-wrap:balance}
header p{margin:0;color:var(--muted)}
h2{font-size:19px;margin:34px 0 10px;padding-bottom:4px;border-bottom:2px solid var(--line);color:var(--accent)}
h3{font-size:15px;margin:16px 0 6px}
.charts{display:flex;flex-wrap:wrap;gap:18px;margin-top:20px}
.charts svg{max-width:100%;height:auto}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}
th,td{padding:5px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
th{background:var(--band);font-weight:bold;white-space:nowrap}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:4px 24px;margin:0}
.facts div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px dotted var(--line);padding:3px 0}
.facts dt{color:var(--muted)}.facts dd{margin:0;text-align:right}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 28px}
ul.plain{margin:0;padding-left:18px}ul.plain li{margin:4px 0}
.src{color:var(--muted);font-size:12.5px}
.note{color:var(--muted);font-size:13px;margin:8px 0 0}
footer{margin-top:40px;padding-top:12px;border-top:2px solid var(--line);color:var(--muted);font-size:12.5px}
@media print{body{font-size:12px}main{max-width:none;padding:0}section{break-inside:avoid-page}h2{break-after:avoid}}
`;

/** Render the report as a complete HTML document. */
export function kundaliReportHtml(input: ReportInput): string {
  const { chart, analysis: a } = input;
  const tz = chart.location.timeZone;
  const style = input.style ?? "north";
  const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
  const d = (x: Date | string): string => dateFmt.format(new Date(x));
  const dt = (x: Date | string): string => `${d(x)} ${timeFmt.format(new Date(x))}`;
  const lagna = chart.lagna;
  const timeKnown = !!lagna;
  const out: string[] = [];

  // ── Heading ──
  const where = input.placeName ?? `${chart.location.latitude.toFixed(4)}°, ${chart.location.longitude.toFixed(4)}°`;
  out.push(
    `<header><h1>${esc(input.name ? `Janma Kundali — ${input.name}` : "Janma Kundali")}</h1>` +
      `<p>${esc(timeKnown ? dt(chart.birth) : `${d(chart.birth)} (birth time unknown)`)} · ${esc(where)} · ${esc(tz)}</p>` +
      `<p>Lahiri ayanāṁśa ${esc(dms(chart.ayanamsha))} · ${esc(chart.node)} node · whole-sign houses from the ${timeKnown ? "lagna" : "Moon"}</p></header>`,
  );

  // ── Charts ──
  const charts: string[] = [];
  const occ = grahaOccupants(chart.grahas);
  if (lagna) {
    charts.push(chartSvg({ style, referenceRashi: lagna.rashi, occupants: occ, title: "Rāśi (D1)", size: 300 }));
    charts.push(chartSvg({ style, referenceRashi: lagna.navamsa, occupants: grahaOccupants(chart.grahas, (g) => chart.grahas.find((x) => x.graha === g.graha)!.navamsa), title: "Navāṁśa (D9)", size: 300 }));
  }
  charts.push(chartSvg({ style, referenceRashi: chart.chandraLagna, occupants: occ, title: "Chandra (Moon) chart", referenceLabel: "Moon", size: 300 }));
  out.push(`<div class="charts">${charts.join("")}</div>`);

  // ── Birth particulars ──
  const j = chart.janma;
  const facts: [string, string][] = [
    ...(lagna ? [["Lagna", `${lagna.rashiName} ${dms(lagna.degreesInRashi)}`] as [string, string]] : []),
    ["Janma rāśi", j.janmaRashiName],
    ["Janma nakṣatra", `${j.janmaNakshatraName}, pada ${j.janmaPada}`],
    ["Nakṣatra lord", a.profile.nakshatraLord],
    ["Tithi", j.tithiName],
    ["Yoga", j.yogaName],
    ["Karaṇa", j.karana],
    ["Vāra", j.vara ? j.vara.name : "—"],
    ["Varṇa", String(a.profile.varna)],
    ["Vaśya", String(a.profile.vashya)],
    ["Yoni", String(a.profile.yoni)],
    ["Gaṇa", String(a.profile.gana)],
    ["Nāḍī", String(a.profile.nadi)],
    ["Tattva", a.profile.tattva],
    ["Ātmakāraka", `${a.charaKarakas[0].graha} (kārakāṁśa ${a.karakamsha.rashiName})`],
  ];
  out.push(section("Birth particulars", `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`));

  // ── Grahas ──
  const ga = new Map(a.grahas.map((g) => [g.graha, g]));
  const av = new Map(a.avasthas.map((x) => [x.graha as Graha, x]));
  out.push(section("Graha positions", `<div class="scroll">${table(
    ["Graha", "Sign", "Degree", "Nakṣatra", "Pada", "House", "Navāṁśa", "Dignity", "State", "Avasthā"],
    chart.grahas.map((g) => {
      const x = ga.get(g.graha)!;
      const flags = [g.retrograde && g.graha !== "Rahu" && g.graha !== "Ketu" ? "retrograde" : "", x.combustion?.combust ? "combust" : "", g.vargottama ? "vargottama" : ""].filter(Boolean).join(", ");
      const s = av.get(g.graha);
      return [g.graha, g.rashiName, dms(g.degreesInRashi), g.nakshatraName, g.pada, g.bhava, g.navamsaName, x.dignity.dignity ?? "—", flags || "—", s ? `${s.baladi} · ${s.jagradadi} · ${s.deeptadi.join("/")}` : "—"];
    }),
  )}</div>`));

  // ── Bhāvas ──
  out.push(section(`Houses (from the ${timeKnown ? "lagna" : "Moon"})`, `<div class="scroll">${table(
    ["House", "Sign", "Lord", "Lord in house", "Occupants", "Aspected by"],
    a.bhavas.map((b) => [b.bhava, b.rashiName, b.lord, b.lordInBhava, b.occupants.join(", ") || "—", b.aspectedBy.join(", ") || "—"]),
  )}</div>`));

  // ── Vimśottarī ──
  out.push(section("Vimśottarī daśā", `<div class="cols">${chart.dasha.map((m) =>
    `<div><h3>${esc(m.lord)} — ${esc(d(m.start))} to ${esc(d(m.end))}</h3>${table(["Antardaśā", "From", "To"], m.antardashas.map((x) => [x.lord, d(x.start), d(x.end)]))}</div>`,
  ).join("")}</div>`));

  // ── Strength ──
  const sb = a.strength.shadbala;
  let strength = "";
  if (sb) {
    strength += `<h3>Ṣaḍbala (virūpas)</h3><div class="scroll">${table(
      ["Graha", "Sthāna", "Dig", "Kāla", "Ceṣṭā", "Naisargika", "Dṛk", "Total", "Rūpas", "Required", "Ratio", "Rank", "Iṣṭa", "Kaṣṭa"],
      sb.grahas.map((g) => [g.graha, g.sthana.total, g.dig, g.kala.total, g.cheshta, g.naisargika, g.drik, g.total, g.rupas, g.required, g.ratio, g.rank, g.ishtaPhala, g.kashtaPhala]),
    )}</div><p class="note">Year lord ${esc(sb.lords.year)}, month lord ${esc(sb.lords.month)}, weekday lord ${esc(sb.lords.weekday)}, horā lord ${esc(sb.lords.hora)}.</p>`;
  }
  if (a.strength.bhavaBala) {
    strength += `<h3>Bhāva bala (virūpas)</h3><div class="scroll">${table(
      ["House", "Lord", "Lord's strength", "Dig", "Aspect", "Total", "Rūpas", "Rank"],
      a.strength.bhavaBala.map((b) => [b.bhava, b.lord, b.adhipati, b.dig, b.drishti, b.total, b.rupas, b.rank]),
    )}</div>`;
  }
  strength += `<h3>Viṁśopaka bala (out of 20)</h3><div class="scroll">${table(
    ["Graha", "Ṣaḍvarga", "Saptavarga", "Daśavarga", "Ṣoḍaśavarga"],
    a.strength.vimshopaka.map((v) => [v.graha, v.shadvarga, v.saptavarga, v.dashavarga, v.shodashavarga]),
  )}</div>`;
  out.push(section("Strengths", strength));

  // ── Aṣṭakavarga ──
  if (a.ashtakavarga) {
    const head = ["", ...SIGN_ABBR, "Total"];
    const body = a.ashtakavarga.bhinna.map((b) => [b.graha, ...b.byRashi, b.total] as (string | number)[]);
    body.push(["Sarva", ...a.ashtakavarga.sarva.byRashi, a.ashtakavarga.sarva.total]);
    let inner = `<div class="scroll">${table(head, body)}</div>`;
    if (a.ashtakavargaShodhana) {
      inner += `<h3>After trikoṇa and ekādhipatya śodhana</h3><div class="scroll">${table(
        ["", ...SIGN_ABBR, "Rāśi piṇḍa", "Graha piṇḍa", "Śodhya piṇḍa"],
        a.ashtakavargaShodhana.map((x) => [x.graha, ...x.ekadhipatya, x.rashiPinda, x.grahaPinda, x.shodhyaPinda]),
      )}</div>`;
    }
    out.push(section("Aṣṭakavarga (bindus by sign)", inner));
  }

  // ── Yogas & doṣas ──
  const yogaItems = a.yogas.map((y) =>
    `<li><strong>${esc(y.name)}</strong> — ${esc(y.rule)}${y.cancellation ? ` <em>(cancellation: ${esc(y.cancellation.join("; "))})</em>` : ""} <span class="src">[${esc(y.source)}]</span></li>`,
  );
  const m = a.doshas.mangal;
  const doshaItems = [
    `<li><strong>Mangal doṣa</strong> — ${m.present ? "present" : "not present"}` +
      ` (Mars in house ${m.fromLagna ? `${m.fromLagna.house} from the lagna, ` : ""}${m.fromMoon.house} from the Moon, ${m.fromVenus.house} from Venus)` +
      `${m.mitigations.length ? `; ${esc(m.mitigations.join("; "))}` : ""}</li>`,
    `<li><strong>Kāla-sarpa</strong> — ${a.doshas.kalaSarpa.present ? `present${a.doshas.kalaSarpa.type ? ` (${esc(a.doshas.kalaSarpa.type)})` : ""}` : "not present"}</li>`,
    ...a.doshas.others.map((o) => `<li><strong>${esc(o.name)}</strong> — ${o.present ? `present (${esc(o.grahas.join(", "))})` : "not present"}</li>`),
  ];
  out.push(section("Yogas and doṣas", `<h3>Yogas found</h3><ul class="plain">${yogaItems.join("") || "<li>None of the yogas checked is formed.</li>"}</ul><h3>Doṣas</h3><ul class="plain">${doshaItems.join("")}</ul>`));

  // ── Jaimini & points ──
  const pts: string[] = [];
  pts.push(`<div><h3>Cara kārakas</h3>${table(["Kāraka", "Graha", "Degrees"], a.charaKarakas.map((k) => [k.karaka, k.graha, dms(k.degrees)]))}</div>`);
  if (a.arudhaPadas) pts.push(`<div><h3>Āruḍha padas</h3>${table(["Pada", "Name", "Sign", "House"], a.arudhaPadas.map((p) => [p.key, p.name, p.rashiName, p.fromLagna]))}</div>`);
  if (a.specialLagnas) pts.push(`<div><h3>Special lagnas</h3>${table(["Lagna", "Sign", "Degree", "House"], a.specialLagnas.map((p) => [p.name, p.rashiName, dms(p.degreesInRashi), p.bhava]))}</div>`);
  if (a.upagrahas) pts.push(`<div><h3>Upagrahas</h3>${table(["Upagraha", "Sign", "Degree", "House"], a.upagrahas.map((p) => [p.name, p.rashiName, dms(p.degreesInRashi), p.bhava]))}</div>`);
  out.push(section("Kārakas and sensitive points", `<div class="cols">${pts.join("")}</div>`));

  // ── Other daśās ──
  const other: string[] = [];
  other.push(`<div><h3>Yoginī daśā</h3>${table(["Yoginī", "Lord", "From", "To"], a.dashas.yogini.map((y) => [y.yogini, y.lord, d(y.start), d(y.end)]))}</div>`);
  if (a.dashas.chara) {
    other.push(`<div><h3>Jaimini Cara daśā (${esc(a.dashas.chara.direction)})</h3>${table(["Sign", "Years", "From", "To"], a.dashas.chara.periods.map((p) => [p.rashiName, p.years, d(p.start), d(p.end)]))}</div>`);
  }
  out.push(section("Other daśā systems", `<div class="cols">${other.join("")}</div>`));

  // ── Timeline ──
  if (input.timeline) {
    const t = input.timeline;
    const cyc = t.sadeSati.cycles.length
      ? table(["Sāḍe-sātī", "From", "To"], t.sadeSati.cycles.map((c, i) => [`Cycle ${i + 1}`, d(c.start), d(c.end)]))
      : "<p>No Sāḍe-sātī falls in this span.</p>";
    const phases = table(
      ["Period", "Saturn in", "From Moon", "From", "To"],
      t.sadeSati.periods.map((p) => [p.kind === "sade-sati" ? `Sāḍe-sātī — ${p.name}` : `Ḍhaiyā — ${p.name}`, RASHI_NAMES[p.saturnRashi], p.saturnFromMoon, d(p.start), d(p.end)]),
    );
    const ing = (title: string, list: LifeTimeline["saturn"]) =>
      `<div><h3>${esc(title)}</h3>${table(
        ["Enters", "On", "From Moon", ...(timeKnown ? ["From lagna"] : []), ...(list[0]?.bindus ? ["Bindus"] : [])],
        list.map((i) => [
          `${i.toRashiName}${i.retrograde ? " (R)" : ""}`, d(i.at), i.fromMoon,
          ...(timeKnown ? [i.fromLagna ?? "—"] : []),
          ...(i.bindus ? [i.bindus.own !== undefined ? `${i.bindus.own} / ${i.bindus.sarva}` : `${i.bindus.sarva}`] : []),
        ]),
      )}</div>`;
    out.push(section(
      `Transit timeline, ${d(t.from)} to ${d(t.to)}`,
      `${cyc}<h3>Saturn periods from the natal Moon</h3><div class="scroll">${phases}</div>` +
        `<div class="cols">${ing("Saturn sign changes", t.saturn)}${ing("Jupiter sign changes", t.jupiter)}${ing("Rāhu sign changes", t.rahu)}</div>` +
        `<p class="note">Bindus: the graha's own aṣṭakavarga in the sign entered / the sarvāṣṭakavarga of that sign. (R) marks a retrograde re-entry.</p>`,
    ));
  }

  const omitted = timeKnown
    ? ""
    : "<p>Birth time unknown: houses are counted from the Moon, and the lagna, navāṁśa lagna, bhāva-chalit, aṣṭakavarga, Ṣaḍbala, Bhāva bala, upagrahas, special lagnas, āruḍha padas and Cara daśā are omitted rather than estimated.</p>";
  out.push(
    `<footer>${omitted}<p>Calculation only. Positions are sidereal (Lahiri); every yoga and doṣa is a stated rule with its source, not a prediction. ` +
      `Conventions: ${esc(a.conventions.aspects)}; node aspects ${esc(a.conventions.nodeAspects)}; ${a.conventions.karakaScheme}-kāraka scheme; combustion by ${esc(a.conventions.combustion)}. ` +
      `Consult your family's ācārya or jyotiṣī for interpretation.</p></footer>`,
  );

  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${esc(input.name ? `Janma Kundali — ${input.name}` : "Janma Kundali")}</title><style>${CSS}</style></head><body><main>${out.join("")}</main></body></html>`
  );
}
