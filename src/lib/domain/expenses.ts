import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { parseDateOnly, formatDateIST } from "@/lib/domain/dates";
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
  const userId = await getCurrentUserId();

  const where: Prisma.ExpenseWhereInput = {
    userId: userId,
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
  const userId = await getCurrentUserId();
  const profile = await prisma.user.findUnique({
    where: { id: userId },
    select: { defaultCurrency: true },
  });

  const expense = await prisma.expense.create({
    data: {
      userId: userId,
      amount: input.amount,
      currency: profile?.defaultCurrency ?? "INR",
      categoryId: input.categoryId,
      paymentModeId: input.paymentModeId,
      merchant: input.merchant?.trim() || null,
      notes: input.notes?.trim() || null,
      expenseDate: parseDateOnly(input.expenseDate),
    },
    include: expenseInclude,
  });

  await rememberMerchantCategory(userId, input.merchant, input.categoryId);
  return expense;
}

export async function updateExpense(id: string, input: UpdateExpenseInput) {
  const userId = await getCurrentUserId();

  const existing = await prisma.expense.findFirst({
    where: { id, userId: userId },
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
  await rememberMerchantCategory(userId, merchant, categoryId);

  return expense;
}

export async function deleteExpense(id: string) {
  const userId = await getCurrentUserId();
  const existing = await prisma.expense.findFirst({
    where: { id, userId: userId },
  });
  if (!existing) return false;

  await prisma.expense.delete({ where: { id } });
  return true;
}

export async function suggestCategoryForMerchant(merchant: string) {
  const userId = await getCurrentUserId();
  const normalized = normalizeMerchant(merchant);
  if (!normalized) return null;

  const mapping = await prisma.merchantCategoryMap.findUnique({
    where: {
      userId_merchant: {
        userId: userId,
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
  const userId = await getCurrentUserId();

  const lastExpense = await prisma.expense.findFirst({
    where: { userId: userId },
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
    expenseDate: formatDateIST(expense.expenseDate),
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
