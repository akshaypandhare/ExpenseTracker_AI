import { NextRequest, NextResponse } from "next/server";
import {
  createExpense,
  listExpenses,
  serializeExpense,
} from "@/lib/domain/expenses";
import {
  createExpenseSchema,
  expenseListQuerySchema,
} from "@/lib/validators/expense";

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = expenseListQuerySchema.safeParse(params);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid query" },
        { status: 400 },
      );
    }

    const expenses = await listExpenses(parsed.data);
    return NextResponse.json(expenses.map(serializeExpense));
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load expenses";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const expense = await createExpense(parsed.data);
    return NextResponse.json(serializeExpense(expense), { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create expense";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
