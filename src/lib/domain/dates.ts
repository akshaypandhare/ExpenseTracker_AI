import {
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";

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

export function parseDateOnly(value: string): Date {
  // Store calendar dates at UTC noon to avoid timezone day-shift on DATE columns
  return new Date(`${value}T12:00:00.000Z`);
}

export function toDateInputValue(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

export function periodBounds(period: "day" | "week" | "month", now = new Date()) {
  if (period === "day") {
    return { from: startOfDay(now), to: endOfDay(now) };
  }
  if (period === "week") {
    return {
      from: startOfWeek(now, { weekStartsOn: 1 }),
      to: endOfWeek(now, { weekStartsOn: 1 }),
    };
  }
  return { from: startOfMonth(now), to: endOfMonth(now) };
}

export function lastNMonthStarts(n: number, now = new Date()) {
  return Array.from({ length: n }, (_, index) =>
    startOfMonth(subMonths(now, n - 1 - index)),
  );
}

function previousEqualPeriod(from: Date, to: Date) {
  const dayCount = differenceInCalendarDays(to, from) + 1;
  const previousTo = endOfDay(subDays(from, 1));
  const previousFrom = startOfDay(subDays(previousTo, dayCount - 1));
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
      from = startOfDay(now);
      to = endOfDay(now);
      label = "Today";
      break;
    }
    case "this_week": {
      from = startOfWeek(now, { weekStartsOn: 1 });
      to = endOfWeek(now, { weekStartsOn: 1 });
      label = "This week";
      break;
    }
    case "last_week": {
      const last = subWeeks(now, 1);
      from = startOfWeek(last, { weekStartsOn: 1 });
      to = endOfWeek(last, { weekStartsOn: 1 });
      label = "Last week";
      break;
    }
    case "last_month": {
      const last = subMonths(now, 1);
      from = startOfMonth(last);
      to = endOfMonth(last);
      label = "Last month";
      break;
    }
    case "last_7_days": {
      to = endOfDay(now);
      from = startOfDay(subDays(now, 6));
      label = "Last 7 days";
      break;
    }
    case "last_30_days": {
      to = endOfDay(now);
      from = startOfDay(subDays(now, 29));
      label = "Last 30 days";
      break;
    }
    case "custom": {
      if (!input.from || !input.to) {
        from = startOfMonth(now);
        to = endOfMonth(now);
        label = "This month";
        resolvedPreset = "this_month";
        break;
      }
      from = startOfDay(parseDateOnly(input.from));
      to = endOfDay(parseDateOnly(input.to));
      if (from > to) {
        const swap = from;
        from = startOfDay(to);
        to = endOfDay(swap);
      }
      label = `${format(from, "dd MMM")} – ${format(to, "dd MMM yyyy")}`;
      resolvedPreset = "custom";
      break;
    }
    case "this_month":
    default: {
      from = startOfMonth(now);
      to = endOfMonth(now);
      label = "This month";
      resolvedPreset = "this_month";
      break;
    }
  }

  const { previousFrom, previousTo, dayCount } = previousEqualPeriod(from, to);

  return {
    preset: resolvedPreset,
    from,
    to,
    previousFrom,
    previousTo,
    label,
    previousLabel: "previous period",
    dayCount,
  };
}
