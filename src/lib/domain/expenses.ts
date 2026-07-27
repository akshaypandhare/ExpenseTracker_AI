import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { parseDateOnly } from "@/lib/domain/dates";
import { normalizeMerchant } from "@/lib/domain/merchant";
import type { CreateExpenseInput, UpdateExpenseInput } from "@/lib/validators/expense";

const expenseInclude = {
  category: true,
  paymentMode: true,
} satisfies Prisma.ExpenseInclude;

export type ExpenseWithRelations = Prisma.ExpenseGetPayload<{
  include: typeof expenseInclude;
}>;

export async function listExpenses(filters: {
  from?: string;
  to?: string;
  categoryId?: string;
  paymentModeId?: string;
  q?: string;
}) {
  const user = await getCurrentUser();

  const where: Prisma.ExpenseWhereInput = {
    userId: user.id,
  };

  if (filters.from || filters.to) {
    where.expenseDate = {};
    if (filters.from) where.expenseDate.gte = parseDateOnly(filters.from);
    if (filters.to) where.expenseDate.lte = parseDateOnly(filters.to);
  }

  if (filters.categoryId) {
    where.OR = [
      { categoryId: filters.categoryId },
      { category: { parentId: filters.categoryId } },
    ];
  }

  if (filters.paymentModeId) {
    where.paymentModeId = filters.paymentModeId;
  }

  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.AND = [
      {
        OR: [
          { merchant: { contains: q, mode: "insensitive" } },
          { notes: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  return prisma.expense.findMany({
    where,
    include: expenseInclude,
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
  });
}

async function rememberMerchantCategory(
  userId: string,
  merchant: string | null | undefined,
  categoryId: string,
) {
  if (!merchant?.trim()) return;
  const normalized = normalizeMerchant(merchant);
  if (!normalized) return;

  await prisma.merchantCategoryMap.upsert({
    where: {
      userId_merchant: {
        userId,
        merchant: normalized,
      },
    },
    create: {
      userId,
      merchant: normalized,
      categoryId,
    },
    update: {
      categoryId,
    },
  });
}

export async function createExpense(input: CreateExpenseInput) {
  const user = await getCurrentUser();

  const expense = await prisma.expense.create({
    data: {
      userId: user.id,
      amount: input.amount,
      currency: user.defaultCurrency,
      categoryId: input.categoryId,
      paymentModeId: input.paymentModeId,
      merchant: input.merchant?.trim() || null,
      notes: input.notes?.trim() || null,
      expenseDate: parseDateOnly(input.expenseDate),
    },
    include: expenseInclude,
  });

  await rememberMerchantCategory(user.id, input.merchant, input.categoryId);
  return expense;
}

export async function updateExpense(id: string, input: UpdateExpenseInput) {
  const user = await getCurrentUser();

  const existing = await prisma.expense.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return null;

  const expense = await prisma.expense.update({
    where: { id },
    data: {
      ...(input.amount != null ? { amount: input.amount } : {}),
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.paymentModeId ? { paymentModeId: input.paymentModeId } : {}),
      ...(input.merchant !== undefined
        ? { merchant: input.merchant?.trim() || null }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      ...(input.expenseDate
        ? { expenseDate: parseDateOnly(input.expenseDate) }
        : {}),
    },
    include: expenseInclude,
  });

  const merchant = input.merchant !== undefined ? input.merchant : expense.merchant;
  const categoryId = input.categoryId ?? expense.categoryId;
  await rememberMerchantCategory(user.id, merchant, categoryId);

  return expense;
}

export async function deleteExpense(id: string) {
  const user = await getCurrentUser();
  const existing = await prisma.expense.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) return false;

  await prisma.expense.delete({ where: { id } });
  return true;
}

export async function suggestCategoryForMerchant(merchant: string) {
  const user = await getCurrentUser();
  const normalized = normalizeMerchant(merchant);
  if (!normalized) return null;

  const mapping = await prisma.merchantCategoryMap.findUnique({
    where: {
      userId_merchant: {
        userId: user.id,
        merchant: normalized,
      },
    },
    include: { category: true },
  });

  if (!mapping) return null;
  return {
    categoryId: mapping.categoryId,
    category: mapping.category,
  };
}

export async function getQuickAddContext() {
  const user = await getCurrentUser();

  const lastExpense = await prisma.expense.findFirst({
    where: { userId: user.id },
    include: { category: true, paymentMode: true },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
  });

  return {
    lastExpense: lastExpense ? serializeExpense(lastExpense) : null,
  };
}

export function serializeExpense(expense: ExpenseWithRelations) {
  return {
    id: expense.id,
    amount: Number(expense.amount),
    currency: expense.currency,
    categoryId: expense.categoryId,
    paymentModeId: expense.paymentModeId,
    merchant: expense.merchant,
    notes: expense.notes,
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
    category: {
      id: expense.category.id,
      name: expense.category.name,
      parentId: expense.category.parentId,
      color: expense.category.color,
    },
    paymentMode: {
      id: expense.paymentMode.id,
      name: expense.paymentMode.name,
    },
  };
}
