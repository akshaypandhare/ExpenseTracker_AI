import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-user";
import type { CreateBudgetInput, UpdateBudgetInput } from "@/lib/validators/budget";

export async function listBudgets() {
  const userId = await getCurrentUserId();
  const budgets = await prisma.budget.findMany({
    where: { userId: userId },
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
  const userId = await getCurrentUserId();

  const budget = await prisma.budget.upsert({
    where: {
      userId_categoryId: {
        userId: userId,
        categoryId: input.categoryId,
      },
    },
    create: {
      userId: userId,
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
  const userId = await getCurrentUserId();
  const existing = await prisma.budget.findFirst({
    where: { id, userId: userId },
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
  const userId = await getCurrentUserId();
  const existing = await prisma.budget.findFirst({
    where: { id, userId: userId },
  });
  if (!existing) return false;

  await prisma.budget.delete({ where: { id } });
  return true;
}
