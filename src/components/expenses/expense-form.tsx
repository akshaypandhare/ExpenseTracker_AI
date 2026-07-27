"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LoaderCircle } from "lucide-react";
import {
  Button,
  TextField,
  FieldLabel,
  FieldSelect,
  FieldTextarea,
} from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { toDateInputValue } from "@/lib/domain/dates";

type CategoryNode = {
  id: string;
  name: string;
  children: { id: string; name: string }[];
};

type SelectableCategory = {
  id: string;
  name: string;
  parentId: string | null;
  parentName: string | null;
};

type PaymentMode = { id: string; name: string };
type QuickAddContext = {
  lastExpense: {
    amount: number;
    categoryId: string;
    paymentModeId: string;
    notes: string | null;
    expenseDate: string;
  } | null;
};

const PREFERRED_MODE_STORAGE_KEY = "spendsense:preferred-payment-mode";

type ExpenseFormProps = {
  mode?: "create" | "edit";
  expenseId?: string;
  initial?: {
    amount: number;
    categoryId: string;
    paymentModeId: string;
    notes: string | null;
    expenseDate: string;
  };
  onSaved?: () => void;
};

export function ExpenseForm({
  mode = "create",
  expenseId,
  initial,
  onSaved,
}: ExpenseFormProps) {
  const router = useRouter();
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [selectable, setSelectable] = useState<SelectableCategory[]>([]);
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([]);
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? "");
  const [parentId, setParentId] = useState("");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [paymentModeId, setPaymentModeId] = useState(
    initial?.paymentModeId ?? "",
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [expenseDate, setExpenseDate] = useState(
    initial?.expenseDate ?? toDateInputValue(),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastExpense, setLastExpense] = useState<QuickAddContext["lastExpense"]>(
    null,
  );

  function applyCategoryByIdFromLookup(
    nextCategoryId: string,
    lookup: SelectableCategory[],
  ) {
    const match = lookup.find((item) => item.id === nextCategoryId);
    if (!match) return;
    setParentId(match.parentId ?? match.id);
    setCategoryId(match.id);
  }

  function handleParentChange(nextParentId: string) {
    setParentId(nextParentId);
    const selected = tree.find((item) => item.id === nextParentId);
    if (!selected) return;
    if (selected.children.length === 0) {
      setCategoryId(nextParentId);
      return;
    }
    setCategoryId(selected.children[0]?.id ?? "");
  }

  useEffect(() => {
    async function loadLookups() {
      const [categoriesRes, modesRes, quickAddRes] = await Promise.all([
        fetch("/api/categories"),
        fetch("/api/payment-modes"),
        fetch("/api/quick-add/context"),
      ]);
      const categoriesJson = await categoriesRes.json();
      const modesJson = await modesRes.json();
      const quickAddJson = await quickAddRes.json();
      setTree(categoriesJson.tree ?? []);
      setSelectable(categoriesJson.selectable ?? []);
      setPaymentModes(modesJson ?? []);
      setLastExpense(quickAddJson.lastExpense ?? null);
      if (initial?.categoryId) {
        applyCategoryByIdFromLookup(
          initial.categoryId,
          categoriesJson.selectable ?? [],
        );
      }

      if (!initial && modesJson?.[0]?.id) {
        const savedMode =
          typeof window !== "undefined"
            ? window.localStorage.getItem(PREFERRED_MODE_STORAGE_KEY)
            : null;
        const preferredExists = modesJson.some(
          (modeOption: PaymentMode) => modeOption.id === savedMode,
        );
        setPaymentModeId(
          (current) =>
            current || (preferredExists ? savedMode : null) || modesJson[0].id,
        );
      }
    }
    void loadLookups();
  }, [initial]);

  const childOptions = useMemo(() => {
    const parent = tree.find((item) => item.id === parentId);
    return parent?.children ?? [];
  }, [tree, parentId]);

  const selectedParent = tree.find((item) => item.id === parentId);
  const needsChild = (selectedParent?.children.length ?? 0) > 0;

  function applyCategoryById(nextCategoryId: string) {
    applyCategoryByIdFromLookup(nextCategoryId, selectable);
  }

  function duplicateLastExpense() {
    if (!lastExpense) return;
    setAmount(lastExpense.amount.toString());
    setPaymentModeId(lastExpense.paymentModeId);
    setNotes(lastExpense.notes ?? "");
    setExpenseDate(toDateInputValue());
    applyCategoryById(lastExpense.categoryId);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const payload = {
      amount: Number(amount),
      categoryId,
      paymentModeId,
      merchant: null,
      notes: notes.trim() || null,
      expenseDate,
    };

    const res = await fetch(
      mode === "edit" ? `/api/expenses/${expenseId}` : "/api/expenses",
      {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(json.error ?? "Could not save expense");
      return;
    }

    if (mode === "edit") {
      setMessage("Expense updated");
      onSaved?.();
      router.refresh();
      return;
    }

    setMessage("Saved — add the next one");
    setAmount("");
    setNotes("");
    if (typeof window !== "undefined" && paymentModeId) {
      window.localStorage.setItem(PREFERRED_MODE_STORAGE_KEY, paymentModeId);
    }
    onSaved?.();
    router.refresh();
  }

  return (
    <Panel>
      <PanelTitle
        title={mode === "edit" ? "Edit expense" : "Quick add"}
        subtitle={
          mode === "edit"
            ? "Fix amount, category, or date."
            : "Built for dumping a day or week of spends in one sitting."
        }
      />
      {mode === "create" ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={duplicateLastExpense}
            disabled={!lastExpense}
          >
            <Copy className="h-4 w-4" />
            Duplicate last expense
          </Button>
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="amount">Amount (₹)</FieldLabel>
          <TextField
            id="amount"
            inputMode="decimal"
            placeholder="499"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus={mode === "create"}
          />
        </div>
        <div>
          <FieldLabel htmlFor="expenseDate">Date</FieldLabel>
          <TextField
            id="expenseDate"
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
          />
        </div>
        <div>
          <FieldLabel htmlFor="parentCategory">Category</FieldLabel>
          <FieldSelect
            id="parentCategory"
            value={parentId}
            onChange={(e) => handleParentChange(e.target.value)}
            required
          >
            <option value="" disabled>
              Select category
            </option>
            {tree.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.name}
              </option>
            ))}
          </FieldSelect>
        </div>
        <div>
          <FieldLabel htmlFor="childCategory">
            {needsChild ? "Subcategory" : "Detail"}
          </FieldLabel>
          <FieldSelect
            id="childCategory"
            value={needsChild ? categoryId : parentId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={!needsChild}
            required={needsChild}
          >
            {needsChild ? (
              childOptions.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))
            ) : (
              <option value={parentId}>
                {selectedParent?.name ?? "Same as category"}
              </option>
            )}
          </FieldSelect>
        </div>
        <div>
          <FieldLabel htmlFor="paymentMode">Payment mode</FieldLabel>
          <FieldSelect
            id="paymentMode"
            value={paymentModeId}
            onChange={(e) => setPaymentModeId(e.target.value)}
            required
          >
            <option value="" disabled>
              Select mode
            </option>
            {paymentModes.map((modeOption) => (
              <option key={modeOption.id} value={modeOption.id}>
                {modeOption.name}
              </option>
            ))}
          </FieldSelect>
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="notes">Notes (optional)</FieldLabel>
          <FieldTextarea
            id="notes"
            rows={2}
            placeholder="Anything worth remembering"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={saving || !categoryId || !paymentModeId}>
            {saving ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : mode === "edit" ? (
              "Update expense"
            ) : (
              "Save & add another"
            )}
          </Button>
          {message ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--accent-strong)]">
              <Check className="h-4 w-4" />
              {message}
            </span>
          ) : null}
          {error ? (
            <span className="text-sm text-[var(--danger)]">{error}</span>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}
