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
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid payload",
          missing: ["description"],
        },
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
        {
          ok: false,
          error: "No active categories found. Add categories first.",
        },
        { status: 400 },
      );
    }

    const today = toDateInputValue();
    const result = await parseExpensePromptWithGemini({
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

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.message,
          missing: result.missing,
        },
        { status: 422 },
      );
    }

    const suggestion = result.draft;
    const selected = selectable.find(
      (item) => item.id === suggestion.categoryId,
    );
    const selectedMode = paymentModes.find(
      (mode) => mode.id === suggestion.paymentModeId,
    );

    return NextResponse.json({
      ok: true,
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
    const friendly = /Gemini API|empty response|valid JSON/i.test(message)
      ? "AI could not process that right now. Please try again, or use Manual add."
      : message;
    return NextResponse.json(
      { ok: false, error: friendly },
      { status: 500 },
    );
  }
}
