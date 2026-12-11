export const PANCHANGA_VERSION = "0.3.0" as const;

export {
  ayanamsha,
  siderealLongitude,
  siderealSunRashi,
  normalize360,
  LAHIRI_ANCHOR_J2000_DEG,
  type AyanamshaOptions,
} from "./ayanamsha.js";

export {
  localDayString,
  startOfLocalDayUTC,
  nextLocalDayStartUTC,
  localCivilTimeToUTC,
  validateLocation,
  riseSet,
  moonrise,
  moonset,
  sunset,
  varaAt,
  weekdayOfLocalDay,
  VARA_NAMES,
  sunriseWindow,
  pratahkala,
  purvahna,
  madhyahna,
  aparahna,
  pradosha,
  nishita,
  brahmaMuhurta,
  arunodaya,
  rahuKala,
  yamaganda,
  gulikaKala,
  abhijitMuhurta,
  dayMuhurtas,
  type DayMuhurtaWindows,
  sankrantiPunyaKala,
  type GeoLocation,
  type TimeWindow,
  type IsoWindow,
  type Vara,
} from "./time.js";

export {
  elongation,
  tithiAt,
  tithiBoundaries,
  nakshatraAt,
  nakshatraBoundaries,
  yogaAt,
  yogaBoundaries,
  karanaIndexAt,
  karanaAt,
  karanaName,
  karanaBoundaries,
  bhadraIntervals,
  bhadraSplit,
  newMoons,
  solarIngress,
  lunarMonth,
  TITHI_NAMES,
  NAKSHATRA_NAMES,
  YOGA_NAMES,
  MOVABLE_KARANAS,
  LUNAR_MONTH_NAMES,
  type TithiBoundaries,
  type NakshatraBoundaries,
  type YogaBoundaries,
  type KaranaBoundaries,
  type KaranaInterval,
  type BhadraVasa,
  type BhadraDetails,
  type MonthSystem,
  type LunarMonth,
} from "./elements.js";

// ── Grahaṇa (eclipses) ──────────────────────────────────────────────────────
export {
  lunarEclipses,
  solarEclipses,
  type LunarEclipse,
  type SolarEclipse,
  type GrahanKind,
} from "./eclipses.js";

// ── Daily pañcāṅga aggregator ───────────────────────────────────────────────
export {
  dailyPanchanga,
  type DailyPanchanga,
  type RunningElement,
  type DayMuhurtas,
} from "./panchanga.js";

// ── Jyotiṣa: grahas, kuṇḍalī, daśā ──────────────────────────────────────────
export {
  GRAHA_NAMES,
  RASHI_NAMES,
  grahaLongitude,
  grahaPosition,
  grahaPositions,
  meanNodeSidereal,
  trueNodeSidereal,
  janmaFacts,
  type Graha,
  type GrahaOptions,
  type GrahaPosition,
  type JanmaFacts,
} from "./grahas.js";
export {
  tropicalAscendant,
  siderealLagna,
  lagnaWindow,
  navamsaRashi,
  kundali,
  moonKundali,
  type Kundali,
  type KundaliGraha,
  type KundaliOptions,
  type LagnaWindow,
} from "./kundali.js";
export {
  SHODASHAVARGA,
  VARGA_NAMES,
  vargaRashi,
  shodashavarga,
  isVargottama,
  type Varga,
} from "./vargas.js";
export {
  VIMSHOTTARI_SEQUENCE,
  VIMSHOTTARI_TOTAL_YEARS,
  nakshatraLord,
  vimshottariDasha,
  type DashaPeriod,
  type AntardashaPeriod,
  type VimshottariOptions,
} from "./dashas.js";
export { gunaMilan, janmaProfile, type GunaMilanResult, type KootaScore, type JanmaProfile } from "./kootas.js";
export { mangalDosha, kalaSarpa, type MangalDosha, type KalaSarpa } from "./doshas.js";

// ── Jyotiṣa: full-kuṇḍalī analysis ──────────────────────────────────────────
export {
  RASHI_LORDS,
  rashiLord,
  EXALTATION,
  MOOLATRIKONA,
  OWN_SIGNS,
  NATURAL_RELATIONSHIP,
  debilitationRashi,
  temporalRelationship,
  compoundRelationship,
  dignityOf,
  relationshipTable,
  combustionOrb,
  combustionOf,
  planetaryWars,
  type Dignity,
  type DignityInfo,
  type CompoundRelationship,
  type RelationshipRow,
  type Combustion,
  type PlanetaryWar,
  type SevenGraha,
} from "./dignities.js";
export { aspectHouses, aspectedRashis, rashiDrishti, grahaAspects, grahaRashiAspects, type AspectOptions, type GrahaAspect } from "./aspects.js";
export { siderealMidheaven, bhavaChalit, bhavaTable, type BhavaChalit, type ChalitBhava, type BhavaRow } from "./bhavas.js";
export { ashtakavarga, BAV_TABLE, BAV_TOTALS, SAV_TOTAL, type Ashtakavarga, type Bhinnashtakavarga } from "./ashtakavarga.js";
export { detectYogas, nodeConjunctionDoshas, type Yoga, type YogaCategory, type DoshaFlag } from "./yogas.js";
export { charaKarakas, KARAKA_NAMES_7, KARAKA_NAMES_8, type CharaKaraka } from "./karakas.js";
export { transits, sadeSati, runningDasha, type Transits, type TransitGraha, type SadeSati, type RunningDasha } from "./transits.js";
export { kundaliAnalysis, type KundaliAnalysis, type GrahaAnalysis, type AnalysisOptions } from "./analysis.js";

// ── Jyotiṣa: strengths, points, further daśās, timeline, annual chart ───────
export { dayContext, type DayContext } from "./daycontext.js";
export {
  shadbala, bhavaBala, vimshopakaBala, kalaLords, drishtiValue, signNature,
  SHADBALA_REQUIRED, VIMSHOPAKA_WEIGHTS, WEEKDAY_LORDS, HORA_ORDER,
  type Shadbala, type ShadbalaResult, type BhavaBala, type Vimshopaka, type KalaLords,
} from "./strength.js";
export {
  upagrahas, aprakashaGrahas, kalavelaStart, mandiInstant, specialLagnas, arudhaOf, arudhaPadas, karakamsha, avasthas,
  type ChartPoint, type ArudhaPada, type Avastha,
} from "./points.js";
export {
  dashaAt, vimshottariSubperiods, yoginiDasha, yoginiStartIndex, charaDasha, charaDashaYears, isForwardSign,
  YOGINIS, YOGINI_TOTAL_YEARS, DASHA_LEVEL_NAMES,
  type DashaSpan, type RunningVimshottari, type YoginiPeriod, type CharaDasha, type CharaDashaPeriod,
} from "./dashas-extra.js";
export { nabhasaYogas, additionalYogas, kalaSarpaType, KALA_SARPA_TYPES } from "./yogas-extra.js";
export {
  trikonaShodhana, ekadhipatyaShodhana, ashtakavargaShodhana, RASHI_GUNAKARA, GRAHA_GUNAKARA,
  type ShodhitaAshtakavarga,
} from "./ashtakavarga.js";
export {
  signIngresses, sadeSatiPeriods, lifeTimeline,
  type SignIngress, type SaturnPeriod, type SadeSatiCycle, type TimelineIngress, type LifeTimeline,
} from "./transits.js";
export { varshaphal, varshaPravesha, type Varshaphal } from "./varshaphal.js";
export { chartSvg, grahaOccupants, GRAHA_ABBREVIATIONS, type ChartStyle, type ChartOccupant, type ChartSvgInput } from "./chart-svg.js";
export { kundaliReportHtml, type ReportInput } from "./report.js";

// ── Observance-rule grammar (the keystone) ──────────────────────────────────
export type {
  Kala,
  TithiRef,
  Paksha,
  Sampradaya,
  Observance,
  FestivalRule,
  FestivalResult,
} from "./types.js";

// ── Observance-rule evaluator ───────────────────────────────────────────────
export {
  selectDayByPervasion,
  computeFestival,
  computeFestivals,
  type PervasionCandidate,
  type Precedence,
  type SelectOptions,
  type SelectResult,
  type ComputeOptions,
} from "./festivals.js";

// ── Per-festival rule data (§4 core + §4b/§4c extended generators) ──────────
export {
  CORE_RULES,
  ekadashiRules,
  sankashtiRules,
  pradoshRules,
  masikShivaratriRules,
  purnimaVratRules,
  purnimaSnanaRules,
  amavasyaRules,
  sankrantiRules,
  oneOffFestivalRules,
  regionalFestivalRules,
  CHHATH_RULE,
  allRules,
  type RuleProfile,
} from "./rules.js";
