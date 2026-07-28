import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { formatDateIST, parseDateOnly, toDateInputValue } from "@/lib/domain/dates";
import type {
  AddDueEntryInput,
  CreateDueInput,
  SettleDueInput,
} from "@/lib/validators/dues";
import type { MoneyFlowEntryKind, MoneyFlowType } from "@prisma/client";

function personKey(name: string) {
  return name.trim().toLowerCase();
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function serializeEntry(entry: {
  id: string;
  kind: MoneyFlowEntryKind;
  amount: { toString(): string } | number;
  notes: string | null;
  entryDate: Date;
  createdAt: Date;
}) {
  return {
    id: entry.id,
    kind: entry.kind,
    amount: Number(entry.amount),
    notes: entry.notes,
    entryDate: formatDateIST(entry.entryDate),
    createdAt: entry.createdAt.toISOString(),
  };
}

function serializeDue(flow: {
  id: string;
  type: MoneyFlowType;
  personName: string;
  amount: { toString(): string } | number;
  returnedAmount: { toString(): string } | number;
  createdAt: Date;
  updatedAt: Date;
  entries?: Array<{
    id: string;
    kind: MoneyFlowEntryKind;
    amount: { toString(): string } | number;
    notes: string | null;
    entryDate: Date;
    createdAt: Date;
  }>;
}) {
  const amount = Number(flow.amount);
  const returnedAmount = Number(flow.returnedAmount);
  const outstanding = Math.max(0, roundMoney(amount - returnedAmount));
  const settled = outstanding <= 0;
  const entries = (flow.entries ?? []).map(serializeEntry);
  const lastEntryDate =
    entries.length > 0
      ? entries.reduce((latest, entry) =>
          entry.entryDate > latest ? entry.entryDate : latest,
        entries[0]!.entryDate)
      : formatDateIST(flow.updatedAt);

  return {
    id: flow.id,
    type: flow.type,
    personName: flow.personName,
    amount,
    returnedAmount,
    outstanding,
    settled,
    entryCount: entries.length,
    lastEntryDate,
    entries,
    createdAt: flow.createdAt.toISOString(),
    updatedAt: flow.updatedAt.toISOString(),
  };
}

const dueInclude = {
  entries: {
    orderBy: [{ entryDate: "desc" as const }, { createdAt: "desc" as const }],
  },
};

async function getOwnedFlow(id: string, userId: string) {
  return prisma.moneyFlow.findFirst({
    where: { id, userId },
    include: dueInclude,
  });
}

export async function listDues(type?: MoneyFlowType) {
  const userId = await getCurrentUserId();
  const flows = await prisma.moneyFlow.findMany({
    where: {
      userId,
      ...(type ? { type } : {}),
    },
    include: dueInclude,
    orderBy: [{ updatedAt: "desc" }],
  });

  return flows.map(serializeDue);
}

/** Create a person balance or add more to an existing one on the same side. */
export async function createOrAddDue(input: CreateDueInput) {
  const userId = await getCurrentUserId();
  const key = personKey(input.personName);
  const entryDate = parseDateOnly(input.entryDate);

  const existing = await prisma.moneyFlow.findUnique({
    where: {
      userId_type_personKey: {
        userId,
        type: input.type,
        personKey: key,
      },
    },
  });

  if (existing) {
    const flow = await prisma.moneyFlow.update({
      where: { id: existing.id },
      data: {
        amount: roundMoney(Number(existing.amount) + input.amount),
        entries: {
          create: {
            kind: "ADD",
            amount: input.amount,
            notes: input.notes || null,
            entryDate,
          },
        },
      },
      include: dueInclude,
    });
    return serializeDue(flow);
  }

  const flow = await prisma.moneyFlow.create({
    data: {
      userId,
      type: input.type,
      personName: input.personName.trim(),
      personKey: key,
      amount: input.amount,
      returnedAmount: 0,
      entries: {
        create: {
          kind: "ADD",
          amount: input.amount,
          notes: input.notes || null,
          entryDate,
        },
      },
    },
    include: dueInclude,
  });

  return serializeDue(flow);
}

export async function addDueEntry(id: string, input: AddDueEntryInput) {
  const userId = await getCurrentUserId();
  const existing = await prisma.moneyFlow.findFirst({
    where: { id, userId },
  });
  if (!existing) return null;

  const amount = Number(existing.amount);
  const returned = Number(existing.returnedAmount);
  const outstanding = roundMoney(amount - returned);

  if (input.kind === "RETURN" && input.amount > outstanding + 1e-9) {
    throw new Error("Return amount cannot exceed outstanding balance");
  }

  const flow = await prisma.moneyFlow.update({
    where: { id },
    data: {
      ...(input.kind === "ADD"
        ? { amount: roundMoney(amount + input.amount) }
        : { returnedAmount: roundMoney(returned + input.amount) }),
      entries: {
        create: {
          kind: input.kind,
          amount: input.amount,
          notes: input.notes || null,
          entryDate: parseDateOnly(input.entryDate),
        },
      },
    },
    include: dueInclude,
  });

  return serializeDue(flow);
}

export async function settleDue(id: string, input: SettleDueInput = {}) {
  const userId = await getCurrentUserId();
  const existing = await getOwnedFlow(id, userId);
  if (!existing) return null;

  const amount = Number(existing.amount);
  const returned = Number(existing.returnedAmount);
  const outstanding = roundMoney(amount - returned);

  if (outstanding <= 0) {
    return serializeDue(existing);
  }

  const flow = await prisma.moneyFlow.update({
    where: { id },
    data: {
      returnedAmount: amount,
      entries: {
        create: {
          kind: "RETURN",
          amount: outstanding,
          notes: input.notes || null,
          entryDate: parseDateOnly(input.entryDate ?? toDateInputValue()),
        },
      },
    },
    include: dueInclude,
  });

  return serializeDue(flow);
}

export async function deleteDue(id: string) {
  const userId = await getCurrentUserId();
  const existing = await prisma.moneyFlow.findFirst({
    where: { id, userId },
  });
  if (!existing) return false;

  await prisma.moneyFlow.delete({ where: { id } });
  return true;
}

export type DueItem = ReturnType<typeof serializeDue>;

export function summarizeDues(dues: DueItem[]) {
  const openLent = dues.filter((d) => d.type === "LENT" && !d.settled);
  const openBorrowed = dues.filter((d) => d.type === "BORROWED" && !d.settled);

  return {
    lentOutstanding: openLent.reduce((sum, d) => sum + d.outstanding, 0),
    borrowedOutstanding: openBorrowed.reduce((sum, d) => sum + d.outstanding, 0),
    openLentCount: openLent.length,
    openBorrowedCount: openBorrowed.length,
  };
}
