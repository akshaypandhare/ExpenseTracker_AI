"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { ExpenseForm } from "@/components/expenses/expense-form";
import {
  Button,
  TextField,
  FieldLabel,
  FieldSelect,
} from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { formatINRPrecise } from "@/lib/utils";

export type ExpenseRow = {
  id: string;
  amount: number;
  merchant: string | null;
  notes: string | null;
  expenseDate: string;
  category: { id: string; name: string; parentId: string | null; color: string | null };
  paymentMode: { id: string; name: string };
};

type CategoryNode = {
  id: string;
  name: string;
  children: { id: string; name: string }[];
};

type PaymentMode = { id: string; name: string };

export function ExpenseListClient({
  expenses,
  categories,
  paymentModes,
  initialFilters,
}: {
  expenses: ExpenseRow[];
  categories: CategoryNode[];
  paymentModes: PaymentMode[];
  initialFilters: {
    from?: string;
    to?: string;
    categoryId?: string;
    paymentModeId?: string;
    q?: string;
  };
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [from, setFrom] = useState(initialFilters.from ?? "");
  const [to, setTo] = useState(initialFilters.to ?? "");
  const [categoryId, setCategoryId] = useState(initialFilters.categoryId ?? "");
  const [paymentModeId, setPaymentModeId] = useState(
    initialFilters.paymentModeId ?? "",
  );
  const [q, setQ] = useState(initialFilters.q ?? "");

  const editingExpense = useMemo(
    () => expenses.find((item) => item.id === editingId) ?? null,
    [editingId, expenses],
  );

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (categoryId) params.set("categoryId", categoryId);
    if (paymentModeId) params.set("paymentModeId", paymentModeId);
    if (q.trim()) params.set("q", q.trim());
    router.push(`/expenses?${params.toString()}`);
  }

  async function removeExpense(id: string) {
    if (!confirm("Delete this expense?")) return;
    const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <Panel>
        <PanelTitle title="Filters" subtitle="Narrow by date, category, or notes." />
        <form
          onSubmit={applyFilters}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div>
            <FieldLabel htmlFor="from">From</FieldLabel>
            <TextField
              id="from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="to">To</FieldLabel>
            <TextField
              id="to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="category">Category</FieldLabel>
            <FieldSelect
              id="category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">All</option>
              {categories.map((parent) => (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>{parent.name} (all)</option>
                  {parent.children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </FieldSelect>
          </div>
          <div>
            <FieldLabel htmlFor="mode">Payment</FieldLabel>
            <FieldSelect
              id="mode"
              value={paymentModeId}
              onChange={(e) => setPaymentModeId(e.target.value)}
            >
              <option value="">All</option>
              {paymentModes.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.name}
                </option>
              ))}
            </FieldSelect>
          </div>
          <div>
            <FieldLabel htmlFor="q">Search</FieldLabel>
            <TextField
              id="q"
              placeholder="Notes search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <Button type="submit">Apply filters</Button>
          </div>
        </form>
      </Panel>

      {editingExpense ? (
        <ExpenseForm
          mode="edit"
          expenseId={editingExpense.id}
          initial={{
            amount: editingExpense.amount,
            categoryId: editingExpense.category.id,
            paymentModeId: editingExpense.paymentMode.id,
            notes: editingExpense.notes,
            expenseDate: editingExpense.expenseDate,
          }}
          onSaved={() => setEditingId(null)}
        />
      ) : null}

      <Panel>
        <PanelTitle
          title={`${expenses.length} expense${expenses.length === 1 ? "" : "s"}`}
          subtitle="Newest first."
        />
        <div className="space-y-3">
          {expenses.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No expenses match these filters yet.
            </p>
          ) : (
            expenses.map((expense) => (
              <div
                key={expense.id}
                className="flex flex-col gap-3 rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-[var(--panel-border)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="money text-lg font-semibold">
                      {formatINRPrecise(expense.amount)}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs"
                      style={{
                        backgroundColor: `${expense.category.color ?? "#0f766e"}22`,
                        color: expense.category.color ?? "#0f766e",
                      }}
                    >
                      {expense.category.name}
                    </span>
                    <span className="text-xs text-[var(--muted)]">
                      {expense.paymentMode.name}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-[var(--muted)]">
                    {expense.expenseDate}
                    {expense.notes ? ` · ${expense.notes}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingId(expense.id)}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void removeExpense(expense.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Panel>
    </div>
  );
}
