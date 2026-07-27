import { endOfMonth, format, getDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  lastNMonthStarts,
  resolveDashboardWindow,
  type DashboardPreset,
  type DateWindow,
} from "@/lib/domain/dates";
import { toNumber } from "@/lib/utils";

async function sumExpenses(userId: string, from: Date, to: Date) {
  const result = await prisma.expense.aggregate({
    where: {
      userId,
      expenseDate: { gte: from, lte: to },
    },
    _sum: { amount: true },
    _count: { _all: true },
  });
  return {
    total: toNumber(result._sum.amount),
    count: result._count._all,
  };
}

export async function getCategoryTreeBreakdown(from: Date, to: Date) {
  const user = await getCurrentUser();
  const expenses = await prisma.expense.findMany({
    where: {
      userId: user.id,
      expenseDate: { gte: from, lte: to },
    },
    include: { category: true },
  });

  const categories = await prisma.category.findMany({
    where: { userId: user.id },
  });
  const byId = new Map(categories.map((c) => [c.id, c]));

  type Child = { id: string; name: string; color: string | null; amount: number };
  type Parent = {
    id: string;
    name: string;
    color: string | null;
    amount: number;
    children: Map<string, Child>;
  };

  const parents = new Map<string, Parent>();

  for (const expense of expenses) {
    const category = expense.category;
    const parentId = category.parentId ?? category.id;
    const parent = byId.get(parentId) ?? category;
    const amount = toNumber(expense.amount);

    const parentRow =
      parents.get(parent.id) ??
      ({
        id: parent.id,
        name: parent.name,
        color: parent.color,
        amount: 0,
        children: new Map<string, Child>(),
      } satisfies Parent);

    parentRow.amount += amount;

    if (category.parentId) {
      const child =
        parentRow.children.get(category.id) ??
        ({
          id: category.id,
          name: category.name,
          color: category.color ?? parent.color,
          amount: 0,
        } satisfies Child);
      child.amount += amount;
      parentRow.children.set(category.id, child);
    }

    parents.set(parent.id, parentRow);
  }

  const total = Array.from(parents.values()).reduce((sum, p) => sum + p.amount, 0);

  return Array.from(parents.values())
    .map((parent) => {
      const children = Array.from(parent.children.values())
        .map((child) => ({
          ...child,
          percent: parent.amount > 0 ? Math.round((child.amount / parent.amount) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return {
        id: parent.id,
        name: parent.name,
        color: parent.color,
        amount: parent.amount,
        percent: total > 0 ? Math.round((parent.amount / total) * 100) : 0,
        children,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export async function getPaymentModeSplit(from: Date, to: Date) {
  const user = await getCurrentUser();
  const expenses = await prisma.expense.findMany({
    where: {
      userId: user.id,
      expenseDate: { gte: from, lte: to },
    },
    include: { paymentMode: true },
  });

  const totals = new Map<string, { id: string; name: string; amount: number }>();
  for (const expense of expenses) {
    const mode = expense.paymentMode;
    const current = totals.get(mode.id) ?? {
      id: mode.id,
      name: mode.name,
      amount: 0,
    };
    current.amount += toNumber(expense.amount);
    totals.set(mode.id, current);
  }

  return Array.from(totals.values()).sort((a, b) => b.amount - a.amount);
}

export async function getDayOfWeekBreakdown(from: Date, to: Date) {
  const user = await getCurrentUser();
  const expenses = await prisma.expense.findMany({
    where: {
      userId: user.id,
      expenseDate: { gte: from, lte: to },
    },
    select: { amount: true, expenseDate: true },
  });

  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const totals = labels.map((label) => ({ day: label, amount: 0 }));

  for (const expense of expenses) {
    const dayIndex = getDay(expense.expenseDate);
    totals[dayIndex].amount += toNumber(expense.amount);
  }

  // Monday-first for India workweek readability
  return [...totals.slice(1), totals[0]];
}

export async function getLargestExpense(from: Date, to: Date) {
  const user = await getCurrentUser();
  const expense = await prisma.expense.findFirst({
    where: {
      userId: user.id,
      expenseDate: { gte: from, lte: to },
    },
    include: { category: true, paymentMode: true },
    orderBy: [{ amount: "desc" }, { expenseDate: "desc" }],
  });

  if (!expense) return null;

  return {
    id: expense.id,
    amount: toNumber(expense.amount),
    notes: expense.notes,
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    categoryName: expense.category.name,
    paymentModeName: expense.paymentMode.name,
  };
}

export async function getTrend(months = 6) {
  const user = await getCurrentUser();
  const starts = lastNMonthStarts(months);

  const points = await Promise.all(
    starts.map(async (start) => {
      const end = endOfMonth(start);
      const { total } = await sumExpenses(user.id, start, end);
      return {
        month: format(start, "yyyy-MM"),
        label: format(start, "MMM yyyy"),
        amount: total,
      };
    }),
  );

  return points;
}

export async function getBudgetProgress(from: Date, to: Date) {
  const user = await getCurrentUser();
  const [budgets, breakdown] = await Promise.all([
    prisma.budget.findMany({
      where: { userId: user.id, isActive: true },
      include: { category: true },
      orderBy: { updatedAt: "desc" },
    }),
    getCategoryTreeBreakdown(from, to),
  ]);

  const spentByCategory = new Map(breakdown.map((item) => [item.id, item.amount]));

  return budgets.map((budget) => {
    const spent = spentByCategory.get(budget.categoryId) ?? 0;
    const amount = toNumber(budget.amount);
    const percentage = amount > 0 ? Math.round((spent / amount) * 100) : 0;

    const status: "ok" | "warning" | "over" =
      percentage >= 100 ? "over" : percentage >= 80 ? "warning" : "ok";

    return {
      id: budget.id,
      categoryId: budget.categoryId,
      categoryName: budget.category.name,
      categoryColor: budget.category.color,
      amount,
      spent,
      remaining: amount - spent,
      percentage,
      status,
    };
  });
}

function buildInsightCards(input: {
  window: DateWindow;
  total: number;
  categories: Awaited<ReturnType<typeof getCategoryTreeBreakdown>>;
  paymentModes: Awaited<ReturnType<typeof getPaymentModeSplit>>;
  dayOfWeek: Awaited<ReturnType<typeof getDayOfWeekBreakdown>>;
  largest: Awaited<ReturnType<typeof getLargestExpense>>;
  budgets: Awaited<ReturnType<typeof getBudgetProgress>>;
}) {
  const insights: { id: string; title: string; body: string }[] = [];
  const top = input.categories[0];

  if (top) {
    insights.push({
      id: "top-category",
      title: `Top category · ${input.window.label}`,
      body: `${top.name} leads at ₹${Math.round(top.amount).toLocaleString("en-IN")} (${top.percent}% of spend).`,
    });
  }

  if (input.largest) {
    insights.push({
      id: "largest-expense",
      title: "Biggest single expense",
      body: `₹${Math.round(input.largest.amount).toLocaleString("en-IN")} on ${input.largest.categoryName}${input.largest.notes ? ` — ${input.largest.notes}` : ""}.`,
    });
  }

  const busiest = [...input.dayOfWeek].sort((a, b) => b.amount - a.amount)[0];
  if (busiest && busiest.amount > 0) {
    const dayNames: Record<string, string> = {
      Mon: "Mondays",
      Tue: "Tuesdays",
      Wed: "Wednesdays",
      Thu: "Thursdays",
      Fri: "Fridays",
      Sat: "Saturdays",
      Sun: "Sundays",
    };
    insights.push({
      id: "busiest-day",
      title: "Busiest day",
      body: `${dayNames[busiest.day] ?? busiest.day} cost the most — ₹${Math.round(busiest.amount).toLocaleString("en-IN")}.`,
    });
  }

  const primaryPay = input.paymentModes[0];
  if (primaryPay && input.total > 0) {
    const share = Math.round((primaryPay.amount / input.total) * 100);
    insights.push({
      id: "payment-mix",
      title: "How you paid",
      body: `${share}% went through ${primaryPay.name}.`,
    });
  }

  const topTwoShare =
    input.total > 0
      ? Math.round(
          ((input.categories[0]?.amount ?? 0) + (input.categories[1]?.amount ?? 0)) /
            input.total *
            100,
        )
      : 0;
  if (topTwoShare > 0 && input.categories.length >= 2) {
    insights.push({
      id: "concentration",
      title: "Spend concentration",
      body: `Top 2 categories make up ${topTwoShare}% of this window’s spend.`,
    });
  }

  const stressedBudget = input.budgets.find(
    (b) => b.status === "over" || b.status === "warning",
  );
  if (stressedBudget) {
    insights.push({
      id: "budget-pace",
      title:
        stressedBudget.status === "over" ? "Budget overrun" : "Budget watch",
      body:
        stressedBudget.status === "over"
          ? `${stressedBudget.categoryName} is over budget (${stressedBudget.percentage}%).`
          : `${stressedBudget.categoryName} is at ${stressedBudget.percentage}% of its budget.`,
    });
  }

  return insights.slice(0, 4);
}

export async function getDashboardData(input?: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}) {
  const window = resolveDashboardWindow({
    preset: input?.preset ?? "this_month",
    from: input?.from,
    to: input?.to,
  });

  const user = await getCurrentUser();

  const [current, categories, paymentModeSplit, dayOfWeek, largest, budgets, trend] =
    await Promise.all([
      sumExpenses(user.id, window.from, window.to),
      getCategoryTreeBreakdown(window.from, window.to),
      getPaymentModeSplit(window.from, window.to),
      getDayOfWeekBreakdown(window.from, window.to),
      getLargestExpense(window.from, window.to),
      getBudgetProgress(window.from, window.to),
      getTrend(6),
    ]);

  const topCategory = categories[0]
    ? {
        id: categories[0].id,
        name: categories[0].name,
        color: categories[0].color,
        amount: categories[0].amount,
        percent: categories[0].percent,
      }
    : null;

  const busiestDay = [...dayOfWeek].sort((a, b) => b.amount - a.amount)[0];
  const busiestDayHighlight =
    busiestDay && busiestDay.amount > 0
      ? { day: busiestDay.day, amount: busiestDay.amount }
      : null;

  const primaryPayment = paymentModeSplit[0]
    ? {
        id: paymentModeSplit[0].id,
        name: paymentModeSplit[0].name,
        amount: paymentModeSplit[0].amount,
        percent:
          current.total > 0
            ? Math.round((paymentModeSplit[0].amount / current.total) * 100)
            : 0,
      }
    : null;

  const overview = {
    total: current.total,
    expenseCount: current.count,
    avgPerDay: window.dayCount > 0 ? current.total / window.dayCount : 0,
    avgPerExpense: current.count > 0 ? current.total / current.count : 0,
    dayCount: window.dayCount,
    topCategory,
    busiestDay: busiestDayHighlight,
    primaryPayment,
  };

  const insights = buildInsightCards({
    window,
    total: current.total,
    categories,
    paymentModes: paymentModeSplit,
    dayOfWeek,
    largest,
    budgets,
  });

  return {
    window: {
      preset: window.preset as DashboardPreset,
      label: window.label,
      from: format(window.from, "yyyy-MM-dd"),
      to: format(window.to, "yyyy-MM-dd"),
      dayCount: window.dayCount,
    },
    overview,
    categories,
    paymentModeSplit,
    dayOfWeek,
    largest,
    budgets,
    insights,
    trend,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
