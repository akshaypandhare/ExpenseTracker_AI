import { BudgetsClient } from "@/components/budgets/budgets-client";
import { listBudgets } from "@/lib/domain/budgets";
import { listCategoryTree } from "@/lib/domain/categories";

export const dynamic = "force-dynamic";

export default async function BudgetsPage() {
  const [tree, budgets] = await Promise.all([listCategoryTree(), listBudgets()]);

  const parentCategories = tree.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
  }));

  return (
    <BudgetsClient parentCategories={parentCategories} initialBudgets={budgets} />
  );
}
