/**
 * src/analysis.ts — everything a full janma-kuṇḍalī presents beyond the raw
 * chart, assembled from one `kundali()` / `moonKundali()` result:
 *
 *   • per-graha dignity, dispositor, combustion, chalit bhāva, aspects
 *   • the pañcadhā maitrī (relationship) table and graha-yuddha pairs
 *   • the 12-row bhāva table (rāśi, lord, lord's house, occupants, aspects)
 *   • bhāva-chalit (Śrīpati) madhyas and sandhis
 *   • Bhinnāṣṭakavarga + Sarvāṣṭakavarga
 *   • classical yogas and doṣa flags (Mangal, Kāla-sarpa, Grahaṇa,
 *     Guru-Cāṇḍāla)
 *   • Jaimini cara-kārakas and the Moon-derived birth profile
 *   • strengths: Ṣaḍbala, Bhāva bala, Viṁśopaka bala (src/strength.ts)
 *   • upagrahas, special lagnas, āruḍha padas, kārakāṁśa, avasthās
 *     (src/points.ts)
 *   • aṣṭakavarga reductions and piṇḍas; the Nābhasa and further yogas
 *   • Yoginī daśā and Jaimini Cara daśā (src/dashas-extra.ts)
 *
 * TIME-UNKNOWN CHARTS: the reference rāśi becomes the Moon (chandra lagna),
 * recorded in `reference`; outputs that need the true lagna or the time of
 * day — aṣṭakavarga (the lagna is a contributor), bhāva-chalit, Ṣaḍbala and
 * Bhāva bala, the upagrahas, special lagnas, āruḍha padas and Cara daśā —
 * are null rather than computed from a stand-in.
 *
 * Deterministic output only (see the jyotiṣa plan's principle 1): flags,
 * tables and rule statements, never predictive prose.
 */

import type { GeoLocation } from "./time.js";
import type { Graha } from "./grahas.js";
import type { Kundali, KundaliGraha } from "./kundali.js";
import {
  combustionOf,
  dignityOf,
  planetaryWars,
  relationshipTable,
  type Combustion,
  type DignityInfo,
  type PlanetaryWar,
  type RelationshipRow,
} from "./dignities.js";
import { aspectedRashis, grahaRashiAspects, type AspectOptions } from "./aspects.js";
import { bhavaChalit, bhavaTable, siderealMidheaven, type BhavaChalit, type BhavaRow } from "./bhavas.js";
import { ashtakavarga, ashtakavargaShodhana, type Ashtakavarga, type ShodhitaAshtakavarga } from "./ashtakavarga.js";
import { detectYogas, nodeConjunctionDoshas, type DoshaFlag, type Yoga } from "./yogas.js";
import { mangalDosha, kalaSarpa, type MangalDosha, type KalaSarpa } from "./doshas.js";
import { charaKarakas, type CharaKaraka } from "./karakas.js";
import { janmaProfile, type JanmaProfile } from "./kootas.js";
import { nakshatraLord } from "./dashas.js";
import { additionalYogas, kalaSarpaType, nabhasaYogas } from "./yogas-extra.js";
import { bhavaBala, shadbala, vimshopakaBala, type BhavaBala, type ShadbalaResult, type Vimshopaka } from "./strength.js";
import {
  arudhaPadas, avasthas, karakamsha, specialLagnas, upagrahas,
  type ArudhaPada, type Avastha, type ChartPoint,
} from "./points.js";
import { charaDasha, yoginiDasha, type CharaDasha, type YoginiPeriod } from "./dashas-extra.js";
import { isSevenGraha } from "./dignities.js";

export interface AnalysisOptions extends AspectOptions {
  /** Cara-kāraka scheme: 8 (BPHS, with Rāhu — default) or 7. */
  karakaScheme?: 7 | 8;
}

export interface GrahaAnalysis {
  graha: Graha;
  dignity: DignityInfo;
  /** Null for the Sun, Rāhu and Ketu. */
  combustion: Combustion | null;
  /** Lord of the graha's nakṣatra (the Vimśottarī star lord). */
  nakshatraLord: Graha;
  /** Whole-sign houses this graha owns, counted from the reference. */
  lordOf: number[];
  /** Houses fully aspected (graha dṛṣṭi), counted from the reference. */
  aspectsHouses: number[];
  aspectsGrahas: Graha[];
  /** Jaimini rāśi dṛṣṭi: rāśi indices aspected and grahas sitting there. */
  rashiAspects: { rashis: number[]; grahas: Graha[] };
  /** Śrīpati chalit bhāva; absent when the birth time is unknown. */
  chalitBhava?: number;
}

export interface KundaliAnalysis {
  /** Which rāśi houses are counted from. */
  reference: "lagna" | "moon";
  referenceRashi: number;
  grahas: GrahaAnalysis[];
  relationships: RelationshipRow[];
  planetaryWars: PlanetaryWar[];
  bhavas: BhavaRow[];
  bhavaChalit: BhavaChalit | null;
  ashtakavarga: Ashtakavarga | null;
  /** Trikoṇa and ekādhipatya reductions with the piṇḍas; null without a lagna. */
  ashtakavargaShodhana: ShodhitaAshtakavarga[] | null;
  /** Ṣaḍbala and Bhāva bala need the birth time; Viṁśopaka does not. */
  strength: {
    shadbala: ShadbalaResult | null;
    bhavaBala: BhavaBala[] | null;
    vimshopaka: Vimshopaka[];
  };
  avasthas: Avastha[];
  /** Null when the birth time is unknown (all are time-of-day points). */
  upagrahas: ChartPoint[] | null;
  specialLagnas: ChartPoint[] | null;
  arudhaPadas: ArudhaPada[] | null;
  /** Navāṁśa sign of the Ātmakāraka. */
  karakamsha: { graha: Graha; rashi: number; rashiName: string };
  /** Daśā systems beyond Vimśottarī (which is on the chart itself). */
  dashas: {
    yogini: YoginiPeriod[];
    chara: CharaDasha | null;
  };
  yogas: Yoga[];
  doshas: {
    mangal: MangalDosha;
    kalaSarpa: KalaSarpa & { type: string | null };
    others: DoshaFlag[];
  };
  charaKarakas: CharaKaraka[];
  profile: JanmaProfile & { nakshatraLord: Graha };
  /** Conventions used, so a consumer can state them. */
  conventions: {
    houses: "whole-sign";
    aspects: string;
    nodeAspects: "none" | "5-7-9";
    karakaScheme: 7 | 8;
    combustion: string;
  };
}

type AnyChart = Pick<Kundali, "birth" | "location" | "grahas" | "chandraLagna" | "janma"> & {
  lagna?: Kundali["lagna"];
};

/** Full analysis of a chart produced by `kundali()` or `moonKundali()`. */
export function kundaliAnalysis(chart: AnyChart, opts: AnalysisOptions = {}): KundaliAnalysis {
  const nodeAspects = opts.nodeAspects ?? "none";
  const karakaScheme = opts.karakaScheme ?? 8;
  const lagna = chart.lagna;
  const ref = lagna ? lagna.rashi : chart.chandraLagna;
  const gs: KundaliGraha[] = chart.grahas;
  const sun = gs.find((g) => g.graha === "Sun")!;
  const houseOf = (r: number) => ((r - ref + 12) % 12) + 1;

  const chalit = lagna
    ? bhavaChalit(lagna.longitude, siderealMidheaven(chart.birth, chart.location as GeoLocation), gs)
    : null;
  const rashiAsp = grahaRashiAspects(gs);
  const bhavas = bhavaTable(gs, ref, { nodeAspects });

  const grahas: GrahaAnalysis[] = gs.map((g) => {
    const targets = aspectedRashis(g.graha, g.rashi, { nodeAspects });
    const ra = rashiAsp.find((x) => x.graha === g.graha)!;
    return {
      graha: g.graha,
      dignity: dignityOf(g, gs),
      combustion: combustionOf(g, sun.longitude),
      nakshatraLord: nakshatraLord(g.nakshatra),
      lordOf: bhavas.filter((b) => b.lord === g.graha).map((b) => b.bhava),
      aspectsHouses: targets.map(houseOf),
      aspectsGrahas: gs.filter((o) => o.graha !== g.graha && targets.includes(o.rashi)).map((o) => o.graha),
      rashiAspects: { rashis: ra.rashis, grahas: ra.grahas },
      ...(chalit ? { chalitBhava: chalit.grahas.find((c) => c.graha === g.graha)!.bhava } : {}),
    };
  });

  const av = lagna ? ashtakavarga(gs, lagna.rashi) : null;
  const loc = chart.location as GeoLocation;
  const sb = lagna && chalit ? shadbala(gs, lagna.longitude, chalit.midheaven, chart.birth, loc) : null;
  const karakas = charaKarakas(gs, karakaScheme);
  const ks = kalaSarpa(gs);
  const dignityByGraha = new Map(grahas.map((g) => [g.graha, g]));

  return {
    reference: lagna ? "lagna" : "moon",
    referenceRashi: ref,
    grahas,
    relationships: relationshipTable(gs),
    planetaryWars: planetaryWars(gs),
    bhavas,
    bhavaChalit: chalit,
    ashtakavarga: av,
    ashtakavargaShodhana: av ? ashtakavargaShodhana(av, gs) : null,
    strength: {
      shadbala: sb,
      bhavaBala: sb && chalit ? bhavaBala(chalit.bhavas.map((b) => b.madhya), gs, sb) : null,
      vimshopaka: vimshopakaBala(gs),
    },
    avasthas: avasthas(
      gs,
      (g) => dignityByGraha.get(g)!.dignity.dignity,
      (g) => dignityByGraha.get(g)!.combustion?.combust ?? false,
    ),
    upagrahas: lagna ? upagrahas(chart.birth, loc, sun.longitude, lagna.rashi) : null,
    specialLagnas: lagna ? specialLagnas(chart.birth, loc, lagna.rashi) : null,
    arudhaPadas: lagna ? arudhaPadas(lagna.rashi, gs) : null,
    karakamsha: karakamsha(karakas[0].graha, gs),
    dashas: {
      yogini: yoginiDasha(chart.janma),
      chara: lagna ? charaDasha(chart.birth, lagna.rashi, gs) : null,
    },
    yogas: [
      ...detectYogas(gs, ref, !!lagna),
      ...additionalYogas(gs, ref, !!lagna),
      ...nabhasaYogas(gs.filter((g) => isSevenGraha(g.graha)), lagna ? lagna.rashi : null),
    ],
    doshas: {
      mangal: mangalDosha(gs, lagna ? lagna.rashi : null),
      kalaSarpa: { ...ks, type: ks.present ? kalaSarpaType(houseOf(gs.find((g) => g.graha === "Rahu")!.rashi)) : null },
      others: nodeConjunctionDoshas(gs),
    },
    charaKarakas: karakas,
    profile: { ...janmaProfile(chart.janma), nakshatraLord: nakshatraLord(chart.janma.janmaNakshatra) },
    conventions: {
      houses: "whole-sign",
      aspects: "BPHS full graha dṛṣṭi (7th; Mars 4/8, Jupiter 5/9, Saturn 3/10), sign-to-sign",
      nodeAspects,
      karakaScheme,
      combustion: "Sūrya Siddhānta kālāṁśa orbs on longitude",
    },
  };
}
