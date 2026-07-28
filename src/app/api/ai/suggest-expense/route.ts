import { NextRequest, NextResponse } from "next/server";
import { parseExpensePromptWithGemini } from "@/lib/ai/gemini";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { listSelectableCategories } from "@/lib/domain/categories";
import { toDateInputValue } from "@/lib/domain/dates";
import { prisma } from "@/lib/db/prisma";
import { aiSuggestExpenseSchema } from "@/lib/validators/ai";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = aiSuggestExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const userId = await getCurrentUserId();
    const [{ selectable }, paymentModes] = await Promise.all([
      listSelectableCategories(),
      prisma.paymentMode.findMany({
        where: { userId: userId, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    if (selectable.length === 0) {
      return NextResponse.json(
        { error: "No active categories found. Add categories first." },
        { status: 400 },
      );
    }

    const today = toDateInputValue();
    const suggestion = await parseExpensePromptWithGemini({
      prompt: parsed.data.prompt,
      today,
      categories: selectable.map((item) => ({
        id: item.id,
        label: item.label,
      })),
      paymentModes: paymentModes.map((mode) => ({
        id: mode.id,
        name: mode.name,
      })),
    });

    const selected = selectable.find(
      (item) => item.id === suggestion.categoryId,
    );
    const selectedMode = paymentModes.find(
      (mode) => mode.id === suggestion.paymentModeId,
    );

    return NextResponse.json({
      draft: {
        amount: suggestion.amount,
        categoryId: suggestion.categoryId,
        paymentModeId: suggestion.paymentModeId || paymentModes[0]?.id || null,
        notes:
          suggestion.notes ??
          (suggestion.merchant
            ? `${suggestion.merchant}${parsed.data.prompt ? ` — ${parsed.data.prompt}` : ""}`
            : parsed.data.prompt),
        expenseDate: suggestion.expenseDate ?? today,
      },
      suggestion: {
        categoryId: suggestion.categoryId,
        categoryLabel: selected?.label ?? suggestion.categoryId,
        paymentModeLabel: selectedMode?.name ?? null,
        confidence: suggestion.confidence,
        reason: suggestion.reason,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to get AI suggestion";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
