import {
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

/** App calendar timezone — India Standard Time (UTC+5:30). */
export const APP_TIMEZONE = "Asia/Kolkata";

export type DashboardPreset =
  | "today"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "last_7_days"
  | "last_30_days"
  | "custom";

export type DateWindow = {
  preset: DashboardPreset;
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  label: string;
  previousLabel: string;
  dayCount: number;
};

/** Wall-clock instant as if observed in IST (for startOfDay / format helpers). */
export function toAppZonedTime(date: Date = new Date()) {
  return toZonedTime(date, APP_TIMEZONE);
}

/** Convert an IST wall-clock Date back to a real UTC instant for DB queries. */
export function fromAppZonedTime(zonedDate: Date) {
  return fromZonedTime(zonedDate, APP_TIMEZONE);
}

export function startOfDayIST(date: Date = new Date()) {
  return fromAppZonedTime(startOfDay(toAppZonedTime(date)));
}

export function endOfDayIST(date: Date = new Date()) {
  return fromAppZonedTime(endOfDay(toAppZonedTime(date)));
}

export function startOfWeekIST(date: Date = new Date()) {
  return fromAppZonedTime(
    startOfWeek(toAppZonedTime(date), { weekStartsOn: 1 }),
  );
}

export function endOfWeekIST(date: Date = new Date()) {
  return fromAppZonedTime(
    endOfWeek(toAppZonedTime(date), { weekStartsOn: 1 }),
  );
}

export function startOfMonthIST(date: Date = new Date()) {
  return fromAppZonedTime(startOfMonth(toAppZonedTime(date)));
}

export function endOfMonthIST(date: Date = new Date()) {
  return fromAppZonedTime(endOfMonth(toAppZonedTime(date)));
}

export function parseDateOnly(value: string): Date {
  // Calendar date at UTC noon — stable for Prisma @db.Date (uses UTC yyyy-mm-dd)
  return new Date(`${value}T12:00:00.000Z`);
}

/**
 * Convert any instant to a Prisma-safe @db.Date bound.
 * IST midnight is 18:30 UTC previous day — using that instant directly makes
 * Postgres/Prisma treat the DATE as yesterday. Always bind via IST calendar day.
 */
export function toDateColumnBound(date: Date): Date {
  return parseDateOnly(formatDateIST(date));
}

/** Today's calendar date in IST (yyyy-MM-dd). */
export function toDateInputValue(date: Date = new Date()): string {
  return formatInTimeZone(date, APP_TIMEZONE, "yyyy-MM-dd");
}

/** Format a stored instant / date as an IST calendar day. */
export function formatDateIST(
  date: Date,
  pattern = "yyyy-MM-dd",
): string {
  return formatInTimeZone(date, APP_TIMEZONE, pattern);
}

export function periodBounds(
  period: "day" | "week" | "month",
  now = new Date(),
) {
  if (period === "day") {
    return { from: startOfDayIST(now), to: endOfDayIST(now) };
  }
  if (period === "week") {
    return { from: startOfWeekIST(now), to: endOfWeekIST(now) };
  }
  return { from: startOfMonthIST(now), to: endOfMonthIST(now) };
}

export function lastNMonthStarts(n: number, now = new Date()) {
  const zonedNow = toAppZonedTime(now);
  return Array.from({ length: n }, (_, index) =>
    toDateColumnBound(
      fromAppZonedTime(startOfMonth(subMonths(zonedNow, n - 1 - index))),
    ),
  );
}

function previousEqualPeriod(from: Date, to: Date) {
  const dayCount = differenceInCalendarDays(to, from) + 1;
  const previousTo = endOfDayIST(subDays(from, 1));
  const previousFrom = startOfDayIST(subDays(previousTo, dayCount - 1));
  return { previousFrom, previousTo, dayCount };
}

export function resolveDashboardWindow(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): DateWindow {
  const now = input.now ?? new Date();
  const preset = (input.preset as DashboardPreset | undefined) ?? "this_month";

  let from: Date;
  let to: Date;
  let label: string;
  let resolvedPreset: DashboardPreset = preset;

  switch (preset) {
    case "today": {
      from = startOfDayIST(now);
      to = endOfDayIST(now);
      label = "Today";
      break;
    }
    case "this_week": {
      from = startOfWeekIST(now);
      to = endOfWeekIST(now);
      label = "This week";
      break;
    }
    case "last_week": {
      const last = subWeeks(toAppZonedTime(now), 1);
      from = fromAppZonedTime(startOfWeek(last, { weekStartsOn: 1 }));
      to = fromAppZonedTime(endOfWeek(last, { weekStartsOn: 1 }));
      label = "Last week";
      break;
    }
    case "last_month": {
      const last = subMonths(toAppZonedTime(now), 1);
      from = fromAppZonedTime(startOfMonth(last));
      to = fromAppZonedTime(endOfMonth(last));
      label = "Last month";
      break;
    }
    case "last_7_days": {
      const zoned = toAppZonedTime(now);
      to = endOfDayIST(now);
      from = fromAppZonedTime(startOfDay(subDays(zoned, 6)));
      label = "Last 7 days";
      break;
    }
    case "last_30_days": {
      const zoned = toAppZonedTime(now);
      to = endOfDayIST(now);
      from = fromAppZonedTime(startOfDay(subDays(zoned, 29)));
      label = "Last 30 days";
      break;
    }
    case "custom": {
      if (!input.from || !input.to) {
        from = startOfMonthIST(now);
        to = endOfMonthIST(now);
        label = "This month";
        resolvedPreset = "this_month";
        break;
      }
      from = startOfDayIST(parseDateOnly(input.from));
      to = endOfDayIST(parseDateOnly(input.to));
      if (from > to) {
        const swap = from;
        from = startOfDayIST(to);
        to = endOfDayIST(swap);
      }
      label = `${formatDateIST(from, "dd MMM")} – ${formatDateIST(to, "dd MMM yyyy")}`;
      resolvedPreset = "custom";
      break;
    }
    case "this_month":
    default: {
      from = startOfMonthIST(now);
      to = endOfMonthIST(now);
      label = "This month";
      resolvedPreset = "this_month";
      break;
    }
  }

  const { previousFrom, previousTo, dayCount } = previousEqualPeriod(from, to);

  // Normalize to @db.Date-safe UTC-noon values for the IST calendar days.
  return {
    preset: resolvedPreset,
    from: toDateColumnBound(from),
    to: toDateColumnBound(to),
    previousFrom: toDateColumnBound(previousFrom),
    previousTo: toDateColumnBound(previousTo),
    label,
    previousLabel: "previous period",
    dayCount,
  };
}
