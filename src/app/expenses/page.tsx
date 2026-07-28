import { ExpenseListClient } from "@/components/expenses/expense-list-client";
import { listSelectableCategories } from "@/lib/domain/categories";
import { listExpenses, serializeExpense } from "@/lib/domain/expenses";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  from?: string;
  to?: string;
  categoryId?: string;
  paymentModeId?: string;
  q?: string;
}>;

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const filters = await searchParams;
  const userId = await getCurrentUserId();
  const [{ tree }, paymentModes, expenses] = await Promise.all([
    listSelectableCategories(),
    prisma.paymentMode.findMany({
      where: { userId: userId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    listExpenses(filters),
  ]);

  return (
    <ExpenseListClient
      expenses={expenses.map(serializeExpense)}
      categories={tree}
      paymentModes={paymentModes}
      initialFilters={filters}
    />
  );
}
