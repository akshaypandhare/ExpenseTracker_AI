import { getDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-user";
import {
  formatDateIST,
  lastNMonthStarts,
  endOfMonthIST,
  resolveDashboardWindow,
  toAppZonedTime,
  toDateColumnBound,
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

type CategoryRow = {
  id: string;
  name: string;
  color: string | null;
  parentId: string | null;
};

type WindowExpense = {
  amount: { toString(): string } | number;
  expenseDate: Date;
  category: CategoryRow;
  paymentMode: { id: string; name: string };
};

function buildCategoryTreeFromExpenses(
  expenses: WindowExpense[],
  categoriesById: Map<string, CategoryRow>,
) {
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
    const parent = categoriesById.get(parentId) ?? category;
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
          percent:
            parent.amount > 0
              ? Math.round((child.amount / parent.amount) * 100)
              : 0,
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

function buildPaymentSplitFromExpenses(expenses: WindowExpense[]) {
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

function buildDayOfWeekFromExpenses(expenses: Array<{ amount: { toString(): string } | number; expenseDate: Date }>) {
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const totals = labels.map((label) => ({ day: label, amount: 0 }));

  for (const expense of expenses) {
    const dayIndex = getDay(toAppZonedTime(expense.expenseDate));
    totals[dayIndex].amount += toNumber(expense.amount);
  }

  return [...totals.slice(1), totals[0]];
}

export async function getCategoryTreeBreakdown(from: Date, to: Date) {
  const userId = await getCurrentUserId();
  const [expenses, categories] = await Promise.all([
    prisma.expense.findMany({
      where: {
        userId,
        expenseDate: { gte: from, lte: to },
      },
      select: {
        amount: true,
        expenseDate: true,
        category: {
          select: { id: true, name: true, color: true, parentId: true },
        },
        paymentMode: { select: { id: true, name: true } },
      },
    }),
    prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true, color: true, parentId: true },
    }),
  ]);

  const byId = new Map(categories.map((c) => [c.id, c]));
  return buildCategoryTreeFromExpenses(expenses, byId);
}

export async function getPaymentModeSplit(from: Date, to: Date) {
  const userId = await getCurrentUserId();
  const expenses = await prisma.expense.findMany({
    where: {
      userId,
      expenseDate: { gte: from, lte: to },
    },
    select: {
      amount: true,
      expenseDate: true,
      category: {
        select: { id: true, name: true, color: true, parentId: true },
      },
      paymentMode: { select: { id: true, name: true } },
    },
  });

  return buildPaymentSplitFromExpenses(expenses);
}

export async function getDayOfWeekBreakdown(from: Date, to: Date) {
  const userId = await getCurrentUserId();
  const expenses = await prisma.expense.findMany({
    where: {
      userId,
      expenseDate: { gte: from, lte: to },
    },
    select: { amount: true, expenseDate: true },
  });

  return buildDayOfWeekFromExpenses(expenses);
}

export async function getLargestExpense(from: Date, to: Date) {
  const userId = await getCurrentUserId();
  const expense = await prisma.expense.findFirst({
    where: {
      userId,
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
    expenseDate: formatDateIST(expense.expenseDate),
    categoryName: expense.category.name,
    paymentModeName: expense.paymentMode.name,
  };
}

export async function getTrend(months = 6) {
  const userId = await getCurrentUserId();
  const starts = lastNMonthStarts(months);
  if (starts.length === 0) return [];

  const rangeFrom = starts[0];
  const rangeTo = toDateColumnBound(endOfMonthIST(starts[starts.length - 1]));

  const rows = await prisma.expense.findMany({
    where: {
      userId,
      expenseDate: { gte: rangeFrom, lte: rangeTo },
    },
    select: { amount: true, expenseDate: true },
  });

  const byMonth = new Map<string, number>();
  for (const start of starts) {
    byMonth.set(formatDateIST(start, "yyyy-MM"), 0);
  }

  for (const row of rows) {
    const key = formatDateIST(row.expenseDate, "yyyy-MM");
    if (!byMonth.has(key)) continue;
    byMonth.set(key, (byMonth.get(key) ?? 0) + toNumber(row.amount));
  }

  return starts.map((start) => {
    const month = formatDateIST(start, "yyyy-MM");
    return {
      month,
      label: formatDateIST(start, "MMM yyyy"),
      amount: byMonth.get(month) ?? 0,
    };
  });
}

export async function getBudgetProgress(
  from: Date,
  to: Date,
  categories?: Awaited<ReturnType<typeof getCategoryTreeBreakdown>>,
) {
  const userId = await getCurrentUserId();
  const [budgets, breakdown] = await Promise.all([
    prisma.budget.findMany({
      where: { userId, isActive: true },
      include: { category: true },
      orderBy: { updatedAt: "desc" },
    }),
    categories
      ? Promise.resolve(categories)
      : getCategoryTreeBreakdown(from, to),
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

  const userId = await getCurrentUserId();
  const trendStarts = lastNMonthStarts(6);
  const trendFrom = trendStarts[0];
  const trendTo = toDateColumnBound(endOfMonthIST(trendStarts[trendStarts.length - 1]));

  // Four DB round-trips in parallel (was many more duplicated lookups).
  const [windowExpenses, categories, budgetRows, trendRows] = await Promise.all([
      prisma.expense.findMany({
        where: {
          userId,
          expenseDate: { gte: window.from, lte: window.to },
        },
        select: {
          id: true,
          amount: true,
          notes: true,
          expenseDate: true,
          category: {
            select: { id: true, name: true, color: true, parentId: true },
          },
          paymentMode: { select: { id: true, name: true } },
        },
      }),
      prisma.category.findMany({
        where: { userId },
        select: { id: true, name: true, color: true, parentId: true },
      }),
      prisma.budget.findMany({
        where: { userId, isActive: true },
        include: { category: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.expense.findMany({
        where: {
          userId,
          expenseDate: { gte: trendFrom, lte: trendTo },
        },
        select: { amount: true, expenseDate: true },
      }),
    ]);

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const categoryTree = buildCategoryTreeFromExpenses(
    windowExpenses,
    categoriesById,
  );
  const paymentModeSplit = buildPaymentSplitFromExpenses(windowExpenses);
  const dayOfWeek = buildDayOfWeekFromExpenses(windowExpenses);

  const current = {
    total: windowExpenses.reduce((sum, row) => sum + toNumber(row.amount), 0),
    count: windowExpenses.length,
  };

  const spentByCategory = new Map(
    categoryTree.map((item) => [item.id, item.amount]),
  );
  const budgets = budgetRows.map((budget) => {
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

  const byMonth = new Map<string, number>();
  for (const start of trendStarts) {
    byMonth.set(formatDateIST(start, "yyyy-MM"), 0);
  }
  for (const row of trendRows) {
    const key = formatDateIST(row.expenseDate, "yyyy-MM");
    if (!byMonth.has(key)) continue;
    byMonth.set(key, (byMonth.get(key) ?? 0) + toNumber(row.amount));
  }
  const trend = trendStarts.map((start) => {
    const month = formatDateIST(start, "yyyy-MM");
    return {
      month,
      label: formatDateIST(start, "MMM yyyy"),
      amount: byMonth.get(month) ?? 0,
    };
  });

  let largestSerialized: {
    id: string;
    amount: number;
    notes: string | null;
    expenseDate: string;
    categoryName: string;
    paymentModeName: string;
  } | null = null;
  for (const row of windowExpenses) {
    const amount = toNumber(row.amount);
    const expenseDate = formatDateIST(row.expenseDate);
    if (
      !largestSerialized ||
      amount > largestSerialized.amount ||
      (amount === largestSerialized.amount &&
        expenseDate > largestSerialized.expenseDate)
    ) {
      largestSerialized = {
        id: row.id,
        amount,
        notes: row.notes,
        expenseDate,
        categoryName: row.category.name,
        paymentModeName: row.paymentMode.name,
      };
    }
  }

  const topCategory = categoryTree[0]
    ? {
        id: categoryTree[0].id,
        name: categoryTree[0].name,
        color: categoryTree[0].color,
        amount: categoryTree[0].amount,
        percent: categoryTree[0].percent,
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
    categories: categoryTree,
    paymentModes: paymentModeSplit,
    dayOfWeek,
    largest: largestSerialized,
    budgets,
  });

  return {
    window: {
      preset: window.preset as DashboardPreset,
      label: window.label,
      from: formatDateIST(window.from),
      to: formatDateIST(window.to),
      dayCount: window.dayCount,
    },
    overview,
    categories: categoryTree,
    paymentModeSplit,
    dayOfWeek,
    largest: largestSerialized,
    budgets,
    insights,
    trend,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

// Keep sumExpenses available for any future use / seed checks
export { sumExpenses };
