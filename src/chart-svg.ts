/**
 * src/chart-svg.ts — draws a kuṇḍalī as an SVG, in the two layouts used on
 * paper charts.
 *
 *  • NORTH INDIAN (diamond): the HOUSES are fixed — the 1st house is always
 *    the top-centre diamond and the houses run anticlockwise — and each
 *    house is labelled with the number of the sign that falls in it.
 *  • SOUTH INDIAN (grid): the SIGNS are fixed — Mīna top-left, running
 *    clockwise — and the lagna's box is marked.
 *
 * Pure string output, no dependencies: it can be returned from an API route,
 * embedded in HTML, or written to a file. Colours come from CSS custom
 * properties with fallbacks, so a host page can theme it.
 */

import { RASHI_NAMES, type Graha } from "./grahas.js";

export type ChartStyle = "north" | "south";

export interface ChartOccupant {
  /** Short label drawn in the chart, e.g. "Su", "Ma(R)". */
  label: string;
  rashi: number;
}

export interface ChartSvgInput {
  style?: ChartStyle;
  /** Sign of the 1st house (the lagna, or the Moon for a Moon chart). */
  referenceRashi: number;
  occupants: readonly ChartOccupant[];
  title?: string;
  /** Label marking the reference sign in the South Indian layout (default "Asc"). */
  referenceLabel?: string;
  /** Pixel size of the square (default 400). */
  size?: number;
}

export const GRAHA_ABBREVIATIONS: Record<Graha, string> = {
  Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke",
};

/** Chart labels for a set of grahas: abbreviation plus "(R)" when retrograde (nodes excepted). */
export function grahaOccupants(
  grahas: readonly { graha: Graha; rashi: number; retrograde?: boolean }[],
  rashiOf: (g: { graha: Graha; rashi: number }) => number = (g) => g.rashi,
): ChartOccupant[] {
  return grahas.map((g) => ({
    label: GRAHA_ABBREVIATIONS[g.graha] + (g.retrograde && g.graha !== "Rahu" && g.graha !== "Ketu" ? "(R)" : ""),
    rashi: rashiOf(g),
  }));
}

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Break labels into rows of at most `perRow`. */
const rows = (labels: string[], perRow: number): string[] => {
  const out: string[] = [];
  for (let i = 0; i < labels.length; i += perRow) out.push(labels.slice(i, i + perRow).join(" "));
  return out;
};

const textBlock = (lines: string[], cx: number, cy: number, fontSize: number, cls: string): string => {
  const lineH = fontSize * 1.25;
  const top = cy - ((lines.length - 1) * lineH) / 2;
  return lines
    .map((l, i) => `<text class="${cls}" x="${cx.toFixed(1)}" y="${(top + i * lineH).toFixed(1)}" font-size="${fontSize}" text-anchor="middle" dominant-baseline="middle">${esc(l)}</text>`)
    .join("");
};

/** House-centre coordinates (fractions of the square) for the North Indian diamond, houses 1..12. */
const NORTH_CENTRES: readonly [number, number][] = [
  [0.5, 0.26], [0.25, 0.11], [0.11, 0.25], [0.26, 0.5], [0.11, 0.75], [0.25, 0.89],
  [0.5, 0.74], [0.75, 0.89], [0.89, 0.75], [0.74, 0.5], [0.89, 0.25], [0.75, 0.11],
];
/** Where the sign number sits in each house (towards the chart centre / inner corner). */
const NORTH_NUMBERS: readonly [number, number][] = [
  [0.5, 0.44], [0.25, 0.2], [0.2, 0.25], [0.44, 0.5], [0.2, 0.75], [0.25, 0.8],
  [0.5, 0.56], [0.75, 0.8], [0.8, 0.75], [0.56, 0.5], [0.8, 0.25], [0.75, 0.2],
];

/** Grid cell (column, row) of each sign in the South Indian layout, index 0 = Meṣa. */
const SOUTH_CELLS: readonly [number, number][] = [
  [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0],
];

const STYLE =
  "<style>" +
  ".kc-frame{fill:var(--kundali-bg,#fffdf7);stroke:var(--kundali-line,#7a3b12);stroke-width:1.5}" +
  ".kc-line{stroke:var(--kundali-line,#7a3b12);stroke-width:1.2;fill:none}" +
  ".kc-graha{fill:var(--kundali-ink,#1f1a17);font-family:Georgia,'Times New Roman',serif}" +
  ".kc-sign{fill:var(--kundali-muted,#8a6d57);font-family:Georgia,'Times New Roman',serif}" +
  ".kc-ref{fill:var(--kundali-accent,#b3401a);font-family:Georgia,'Times New Roman',serif;font-weight:bold}" +
  ".kc-title{fill:var(--kundali-ink,#1f1a17);font-family:Georgia,'Times New Roman',serif;font-weight:bold}" +
  "</style>";

/** Render a chart as a standalone SVG document string. */
export function chartSvg(input: ChartSvgInput): string {
  const style = input.style ?? "north";
  const size = input.size ?? 400;
  const titleH = input.title ? 28 : 0;
  const ref = ((input.referenceRashi % 12) + 12) % 12;
  const bySign: string[][] = Array.from({ length: 12 }, () => []);
  for (const o of input.occupants) bySign[((o.rashi % 12) + 12) % 12].push(o.label);
  const f = size / 400; // scale factor for fonts
  const parts: string[] = [];
  const label = `${input.title ?? "Kundali"} — ${style === "north" ? "North" : "South"} Indian chart`;
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size + titleH}" width="${size}" height="${size + titleH}" role="img" aria-label="${esc(label)}">`,
    `<title>${esc(label)}</title>`,
    STYLE,
  );
  if (input.title) {
    parts.push(`<text class="kc-title" x="${size / 2}" y="${titleH / 2 + 2}" font-size="${15 * f}" text-anchor="middle" dominant-baseline="middle">${esc(input.title)}</text>`);
  }
  parts.push(`<g transform="translate(0 ${titleH})">`);
  const pad = 1;
  const s = size - 2 * pad;
  parts.push(`<rect class="kc-frame" x="${pad}" y="${pad}" width="${s}" height="${s}"/>`);

  if (style === "north") {
    const m = size / 2;
    parts.push(
      `<path class="kc-line" d="M${pad} ${pad}L${size - pad} ${size - pad}M${size - pad} ${pad}L${pad} ${size - pad}"/>`,
      `<path class="kc-line" d="M${m} ${pad}L${size - pad} ${m}L${m} ${size - pad}L${pad} ${m}Z"/>`,
    );
    for (let h = 0; h < 12; h++) {
      const sign = (ref + h) % 12;
      const [nx, ny] = NORTH_NUMBERS[h];
      parts.push(`<text class="${h === 0 ? "kc-ref" : "kc-sign"}" x="${(nx * size).toFixed(1)}" y="${(ny * size).toFixed(1)}" font-size="${11 * f}" text-anchor="middle" dominant-baseline="middle">${sign + 1}</text>`);
      const labels = bySign[sign];
      if (labels.length === 0) continue;
      const corner = h % 3 !== 0; // the triangular houses are narrower
      const [cx, cy] = NORTH_CENTRES[h];
      const fs = (labels.length > 4 ? 10 : 12) * f;
      parts.push(textBlock(rows(labels, corner ? 2 : 3), cx * size, cy * size, fs, "kc-graha"));
    }
  } else {
    const c = s / 4;
    parts.push(
      `<path class="kc-line" d="M${pad + c} ${pad}V${size - pad}M${pad + 3 * c} ${pad}V${size - pad}M${pad} ${pad + c}H${size - pad}M${pad} ${pad + 3 * c}H${size - pad}"/>`,
      `<path class="kc-line" d="M${pad + 2 * c} ${pad}V${pad + c}M${pad + 2 * c} ${pad + 3 * c}V${size - pad}M${pad} ${pad + 2 * c}H${pad + c}M${pad + 3 * c} ${pad + 2 * c}H${size - pad}"/>`,
      `<rect class="kc-line" x="${pad + c}" y="${pad + c}" width="${2 * c}" height="${2 * c}"/>`,
    );
    for (let sign = 0; sign < 12; sign++) {
      const [col, row] = SOUTH_CELLS[sign];
      const x = pad + col * c;
      const y = pad + row * c;
      parts.push(`<text class="kc-sign" x="${(x + 5 * f).toFixed(1)}" y="${(y + 11 * f).toFixed(1)}" font-size="${9 * f}">${esc(RASHI_NAMES[sign])}</text>`);
      if (sign === ref) {
        // The traditional lagna mark: a diagonal across the box's lower-right corner.
        parts.push(
          `<path class="kc-line" d="M${(x + c - 20 * f).toFixed(1)} ${(y + c).toFixed(1)}L${(x + c).toFixed(1)} ${(y + c - 20 * f).toFixed(1)}"/>`,
          `<text class="kc-ref" x="${(x + c - 5 * f).toFixed(1)}" y="${(y + 11 * f).toFixed(1)}" font-size="${10 * f}" text-anchor="end">${esc(input.referenceLabel ?? "Asc")}</text>`,
        );
      }
      const labels = bySign[sign];
      if (labels.length) {
        const fs = (labels.length > 6 ? 10 : 12) * f;
        parts.push(textBlock(rows(labels, 3), x + c / 2, y + c / 2 + 6 * f, fs, "kc-graha"));
      }
    }
  }
  parts.push("</g></svg>");
  return parts.join("");
}
