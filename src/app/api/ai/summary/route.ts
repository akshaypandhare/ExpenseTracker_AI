import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateDashboardNarrative } from "@/lib/ai/gemini";
import { getDashboardData } from "@/lib/domain/insights";

const schema = z.object({
  preset: z.string().optional().nullable(),
  from: z.string().optional().nullable(),
  to: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const data = await getDashboardData({
      preset: parsed.data.preset,
      from: parsed.data.from,
      to: parsed.data.to,
    });

    const narrative = await generateDashboardNarrative({
      windowLabel: data.window.label,
      overview: {
        total: data.overview.total,
        expenseCount: data.overview.expenseCount,
        avgPerDay: data.overview.avgPerDay,
        avgPerExpense: data.overview.avgPerExpense,
        topCategory: data.overview.topCategory,
        busiestDay: data.overview.busiestDay,
        primaryPayment: data.overview.primaryPayment,
      },
      categories: data.categories.slice(0, 6).map((item) => ({
        name: item.name,
        amount: item.amount,
        percent: item.percent,
        children: item.children.slice(0, 3).map((child) => ({
          name: child.name,
          amount: child.amount,
        })),
      })),
      paymentModes: data.paymentModeSplit.slice(0, 5),
      budgets: data.budgets.map((budget) => ({
        categoryName: budget.categoryName,
        percentage: budget.percentage,
        status: budget.status,
      })),
      dayOfWeek: data.dayOfWeek,
      largest: data.largest
        ? {
            amount: data.largest.amount,
            categoryName: data.largest.categoryName,
            notes: data.largest.notes,
          }
        : null,
    });

    return NextResponse.json({ narrative });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate AI summary";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
