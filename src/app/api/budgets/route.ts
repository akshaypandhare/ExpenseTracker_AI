import { NextRequest, NextResponse } from "next/server";
import { createOrUpdateBudget, listBudgets } from "@/lib/domain/budgets";
import { createBudgetSchema } from "@/lib/validators/budget";

export async function GET() {
  try {
    const budgets = await listBudgets();
    return NextResponse.json(budgets);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load budgets";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const budget = await createOrUpdateBudget(parsed.data);
    return NextResponse.json(budget, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save budget";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
