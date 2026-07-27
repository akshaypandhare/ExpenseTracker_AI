import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { CreateBudgetInput, UpdateBudgetInput } from "@/lib/validators/budget";

export async function listBudgets() {
  const user = await getCurrentUser();
  const budgets = await prisma.budget.findMany({
    where: { userId: user.id },
    include: { category: true },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  });

  return budgets.map((budget) => ({
    id: budget.id,
    categoryId: budget.categoryId,
    amount: Number(budget.amount),
    isActive: budget.isActive,
    category: {
      id: budget.category.id,
      name: budget.category.name,
      parentId: budget.category.parentId,
      color: budget.category.color,
    },
    createdAt: budget.createdAt.toISOString(),
    updatedAt: budget.updatedAt.toISOString(),
  }));
}

export async function createOrUpdateBudget(input: CreateBudgetInput) {
  const user = await getCurrentUser();

  const budget = await prisma.budget.upsert({
    where: {
      userId_categoryId: {
        userId: user.id,
        categoryId: input.categoryId,
      },
    },
    create: {
      userId: user.id,
      categoryId: input.categoryId,
      amount: input.amount,
      isActive: true,
    },
    update: {
      amount: input.amount,
      isActive: true,
    },
    include: { category: true },
  });

  return {
    id: budget.id,
    categoryId: budget.categoryId,
    amount: Number(budget.amount),
    isActive: budget.isActive,
    category: {
      id: budget.category.id,
      name: budget.category.name,
      parentId: budget.category.parentId,
      color: budget.category.color,
    },
    createdAt: budget.createdAt.toISOString(),
    updatedAt: budget.updatedAt.toISOString(),
  };
}

export async function updateBudget(id: string, input: UpdateBudgetInput) {
  const user = await getCurrentUser();
  const existing = await prisma.budget.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return null;

  const budget = await prisma.budget.update({
    where: { id },
    data: {
      ...(input.amount != null ? { amount: input.amount } : {}),
      ...(input.isActive != null ? { isActive: input.isActive } : {}),
    },
    include: { category: true },
  });

  return {
    id: budget.id,
    categoryId: budget.categoryId,
    amount: Number(budget.amount),
    isActive: budget.isActive,
    category: {
      id: budget.category.id,
      name: budget.category.name,
      parentId: budget.category.parentId,
      color: budget.category.color,
    },
    createdAt: budget.createdAt.toISOString(),
    updatedAt: budget.updatedAt.toISOString(),
  };
}

export async function deleteBudget(id: string) {
  const user = await getCurrentUser();
  const existing = await prisma.budget.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return false;

  await prisma.budget.delete({ where: { id } });
  return true;
}
