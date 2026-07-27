"use client";

import { useMemo, useState } from "react";
import { Button, FieldLabel, FieldSelect, TextField } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { formatINRPrecise } from "@/lib/utils";

type ParentCategory = {
  id: string;
  name: string;
  color: string | null;
};

type BudgetItem = {
  id: string;
  categoryId: string;
  amount: number;
  isActive: boolean;
  category: {
    id: string;
    name: string;
    parentId: string | null;
    color: string | null;
  };
};

export function BudgetsClient({
  parentCategories,
  initialBudgets,
}: {
  parentCategories: ParentCategory[];
  initialBudgets: BudgetItem[];
}) {
  const [budgets, setBudgets] = useState<BudgetItem[]>(initialBudgets);
  const [categoryId, setCategoryId] = useState(parentCategories[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const assignedIds = useMemo(
    () => new Set(budgets.map((item) => item.categoryId)),
    [budgets],
  );

  async function addBudget(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        amount: Number(amount),
      }),
    });
    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(json.error ?? "Could not save budget");
      return;
    }

    setBudgets((current) => {
      const without = current.filter((item) => item.id !== json.id);
      return [json, ...without];
    });
    setAmount("");
  }

  async function toggleBudget(id: string, isActive: boolean) {
    const res = await fetch(`/api/budgets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) return;

    setBudgets((current) =>
      current.map((item) => (item.id === id ? { ...item, isActive } : item)),
    );
  }

  async function removeBudget(id: string) {
    const confirmed = confirm("Delete this budget?");
    if (!confirmed) return;

    const res = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setBudgets((current) => current.filter((item) => item.id !== id));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,1.2fr]">
      <Panel>
        <PanelTitle
          title="Set a category budget"
          subtitle="Optional. Configure only categories you want to track."
        />
        <form className="space-y-4" onSubmit={addBudget}>
          <div>
            <FieldLabel htmlFor="budget-category">Category</FieldLabel>
            <FieldSelect
              id="budget-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              {parentCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {assignedIds.has(category.id) ? " (update existing)" : ""}
                </option>
              ))}
            </FieldSelect>
          </div>
          <div>
            <FieldLabel htmlFor="budget-amount">Monthly budget (₹)</FieldLabel>
            <TextField
              id="budget-amount"
              inputMode="decimal"
              placeholder="8000"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save budget"}
          </Button>
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        </form>
      </Panel>

      <Panel>
        <PanelTitle
          title="Configured budgets"
          subtitle="These appear on the dashboard with progress and alerts."
        />
        {budgets.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No budgets configured yet. Add one from the left.
          </p>
        ) : (
          <div className="space-y-3">
            {budgets.map((budget) => (
              <div
                key={budget.id}
                className="rounded-2xl bg-white/65 p-3.5 ring-1 ring-[var(--panel-border)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: budget.category.color ?? "#0F766E",
                      }}
                    />
                    <p className="text-sm font-medium">{budget.category.name}</p>
                  </div>
                  <p className="money text-sm font-medium">
                    {formatINRPrecise(budget.amount)}
                  </p>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void toggleBudget(budget.id, !budget.isActive)}
                  >
                    {budget.isActive ? "Disable" : "Enable"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void removeBudget(budget.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
