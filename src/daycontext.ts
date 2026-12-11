/**
 * src/daycontext.ts — the sunrise-to-sunrise (sāvana) day an instant falls in.
 *
 * Several kuṇḍalī computations are defined on the pañcāṅga day rather than
 * the civil day: the kāla-bala lords of Ṣaḍbala, the upagrahas (Gulika,
 * Māndi …) and the special lagnas all count from SUNRISE. This helper finds
 * the sunrise that opens the day containing the instant, its sunset and the
 * following sunrise, and reports whether the instant is by day or by night.
 *
 * Returns null where the Sun does not rise or set (polar day/night).
 */

import { localDayString, riseSet, startOfLocalDayUTC, weekdayOfLocalDay, type GeoLocation } from "./time.js";

export interface DayContext {
  /** Sunrise opening the sāvana day that contains the instant. */
  sunrise: Date;
  sunset: Date;
  /** The sunrise that closes it. */
  nextSunrise: Date;
  /** True between sunrise and sunset. */
  isDay: boolean;
  /** Weekday index 0..6 (0 = Sunday) of the sāvana day. */
  weekday: number;
  /** Local civil date (YYYY-MM-DD) on which that sunrise falls. */
  dayString: string;
}

const DAY_MS = 86_400_000;

export function dayContext(at: Date, loc: GeoLocation): DayContext | null {
  const dayStart = startOfLocalDayUTC(at, loc.timeZone);
  let sunrise = riseSet("rise", dayStart, loc);
  if (!sunrise) return null;
  let anchor = dayStart;
  if (at.getTime() < sunrise.getTime()) {
    // Before today's sunrise: the instant belongs to yesterday's day.
    anchor = startOfLocalDayUTC(new Date(dayStart.getTime() - DAY_MS / 2), loc.timeZone);
    const prev = riseSet("rise", anchor, loc);
    if (!prev) return null;
    const nextSunrise = sunrise;
    sunrise = prev;
    const sunset = riseSet("set", anchor, loc);
    if (!sunset) return null;
    const dayString = localDayString(sunrise, loc.timeZone);
    return { sunrise, sunset, nextSunrise, isDay: false, weekday: weekdayOfLocalDay(dayString), dayString };
  }
  const sunset = riseSet("set", anchor, loc);
  const next = riseSet("rise", startOfLocalDayUTC(new Date(dayStart.getTime() + DAY_MS * 1.5), loc.timeZone), loc);
  if (!sunset || !next) return null;
  const dayString = localDayString(sunrise, loc.timeZone);
  return {
    sunrise,
    sunset,
    nextSunrise: next,
    isDay: at.getTime() < sunset.getTime(),
    weekday: weekdayOfLocalDay(dayString),
    dayString,
  };
}
