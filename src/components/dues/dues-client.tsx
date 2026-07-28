"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  Button,
  FieldLabel,
  FieldTextarea,
  TextField,
} from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { formatINRPrecise } from "@/lib/utils";

type DueType = "LENT" | "BORROWED";
type EntryKind = "ADD" | "RETURN";

type DueEntry = {
  id: string;
  kind: EntryKind;
  amount: number;
  notes: string | null;
  entryDate: string;
};

type DueItem = {
  id: string;
  type: DueType;
  personName: string;
  amount: number;
  returnedAmount: number;
  outstanding: number;
  settled: boolean;
  entryCount: number;
  lastEntryDate: string;
  entries: DueEntry[];
};

type DuesSummary = {
  lentOutstanding: number;
  borrowedOutstanding: number;
  openLentCount: number;
  openBorrowedCount: number;
};

function summarize(dues: DueItem[]): DuesSummary {
  const openLent = dues.filter((d) => d.type === "LENT" && !d.settled);
  const openBorrowed = dues.filter((d) => d.type === "BORROWED" && !d.settled);
  return {
    lentOutstanding: openLent.reduce((sum, d) => sum + d.outstanding, 0),
    borrowedOutstanding: openBorrowed.reduce((sum, d) => sum + d.outstanding, 0),
    openLentCount: openLent.length,
    openBorrowedCount: openBorrowed.length,
  };
}

function formatDisplayDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(Date.UTC(year, month - 1, day, 12)).toLocaleDateString(
    "en-IN",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
}

function entryLabel(kind: EntryKind, isLent: boolean) {
  if (kind === "ADD") return isLent ? "Gave" : "Took";
  return isLent ? "Received back" : "Paid back";
}

function upsertDue(list: DueItem[], updated: DueItem) {
  const without = list.filter((item) => item.id !== updated.id);
  return [updated, ...without];
}

export function DuesClient({
  initialDues,
  initialSummary,
  today,
}: {
  initialDues: DueItem[];
  initialSummary: DuesSummary;
  today: string;
}) {
  const [dues, setDues] = useState(initialDues);
  const [summary, setSummary] = useState(initialSummary);
  const [tab, setTab] = useState<DueType>("LENT");
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [rowDrafts, setRowDrafts] = useState<
    Record<string, { add: string; ret: string }>
  >({});

  const isLent = tab === "LENT";

  const visible = useMemo(() => {
    const forTab = dues.filter((item) => item.type === tab);
    const open = forTab.filter((item) => !item.settled);
    const settled = forTab.filter((item) => item.settled);
    return [...open, ...settled];
  }, [dues, tab]);

  function draftFor(id: string) {
    return rowDrafts[id] ?? { add: "", ret: "" };
  }

  function setDraft(id: string, field: "add" | "ret", value: string) {
    setRowDrafts((current) => ({
      ...current,
      [id]: { ...draftFor(id), [field]: value },
    }));
  }

  async function submitTopForm(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const res = await fetch("/api/dues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: tab,
        personName,
        amount: Number(amount),
        entryDate,
        notes: notes.trim() || null,
      }),
    });
    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(json.error ?? "Could not save");
      return;
    }

    setDues((current) => {
      const next = upsertDue(current, json as DueItem);
      setSummary(summarize(next));
      return next;
    });
    setPersonName("");
    setAmount("");
    setNotes("");
    setEntryDate(today);
  }

  async function postEntry(
    id: string,
    kind: EntryKind,
    rawAmount: string,
  ) {
    const value = Number(rawAmount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid amount");
      return;
    }

    setError(null);
    const res = await fetch(`/api/dues/${id}/entries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        amount: value,
        entryDate: today,
        notes: null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Could not update");
      return;
    }

    setDues((current) => {
      const next = upsertDue(current, json as DueItem);
      setSummary(summarize(next));
      return next;
    });
    setRowDrafts((current) => ({
      ...current,
      [id]: { add: "", ret: "" },
    }));
  }

  async function settle(id: string) {
    setError(null);
    const res = await fetch(`/api/dues/${id}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryDate: today }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Could not settle");
      return;
    }
    setDues((current) => {
      const next = upsertDue(current, json as DueItem);
      setSummary(summarize(next));
      return next;
    });
  }

  async function removeDue(id: string) {
    if (!confirm("Delete this person and all history?")) return;
    const res = await fetch(`/api/dues/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setDues((current) => {
      const next = current.filter((item) => item.id !== id);
      setSummary(summarize(next));
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-tight">
          Dues
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Separate from expenses — track who owes you and who you owe.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-white/65 p-4 ring-1 ring-[var(--panel-border)]">
          <p className="text-xs uppercase tracking-wide text-[var(--muted)]">
            They owe you
          </p>
          <p className="money mt-1 text-xl font-semibold">
            {formatINRPrecise(summary.lentOutstanding)}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {summary.openLentCount} open
          </p>
        </div>
        <div className="rounded-2xl bg-white/65 p-4 ring-1 ring-[var(--panel-border)]">
          <p className="text-xs uppercase tracking-wide text-[var(--muted)]">
            You owe them
          </p>
          <p className="money mt-1 text-xl font-semibold">
            {formatINRPrecise(summary.borrowedOutstanding)}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {summary.openBorrowedCount} open
          </p>
        </div>
      </div>

      <div className="inline-flex rounded-2xl bg-white/65 p-1 ring-1 ring-[var(--panel-border)]">
        <button
          type="button"
          onClick={() => {
            setTab("LENT");
            setError(null);
          }}
          className={`rounded-xl px-4 py-2 text-sm transition ${
            isLent
              ? "bg-[var(--accent-soft)] font-medium text-[var(--accent-strong)]"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          Lent
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("BORROWED");
            setError(null);
          }}
          className={`rounded-xl px-4 py-2 text-sm transition ${
            !isLent
              ? "bg-[var(--accent-soft)] font-medium text-[var(--accent-strong)]"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          Borrowed
        </button>
      </div>

      <Panel>
        <PanelTitle
          title={isLent ? "Someone owes you" : "You owe someone"}
          subtitle={
            isLent
              ? "Same person again? Just add — their balance increases."
              : "Took more from the same person? Add again to increase."
          }
        />
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={submitTopForm}
        >
          <div>
            <FieldLabel htmlFor="due-person">
              {isLent ? "Who owes you" : "Who you owe"}
            </FieldLabel>
            <TextField
              id="due-person"
              placeholder="Samir"
              value={personName}
              onChange={(event) => setPersonName(event.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="due-amount">Amount (₹)</FieldLabel>
            <TextField
              id="due-amount"
              inputMode="decimal"
              placeholder="100"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="due-date">Date</FieldLabel>
            <TextField
              id="due-date"
              type="date"
              value={entryDate}
              onChange={(event) => setEntryDate(event.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="due-notes">Note (optional)</FieldLabel>
            <FieldTextarea
              id="due-notes"
              rows={1}
              placeholder="Optional"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : isLent
                  ? "Add lent amount"
                  : "Add borrowed amount"}
            </Button>
            {error ? (
              <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>
            ) : null}
          </div>
        </form>
      </Panel>

      <Panel>
        <PanelTitle
          title={isLent ? "People who owe you" : "People you owe"}
          subtitle="Open a row’s History to see each give and return."
        />

        {visible.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No {isLent ? "lent" : "borrowed"} balances match.
          </p>
        ) : (
          <div className="space-y-3">
            {visible.map((item) => {
              const expanded = Boolean(expandedIds[item.id]);
              const draft = draftFor(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-[var(--panel-border)]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-medium">{item.personName}</p>
                        {item.settled ? (
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-strong)]">
                            Settled
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        Left{" "}
                        <span className="money font-medium text-[var(--foreground)]">
                          {formatINRPrecise(item.outstanding)}
                        </span>
                        {" · "}
                        Total {formatINRPrecise(item.amount)}
                        {" · "}
                        Returned {formatINRPrecise(item.returnedAmount)}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        Updated {formatDisplayDate(item.lastEntryDate)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          setExpandedIds((current) => ({
                            ...current,
                            [item.id]: !expanded,
                          }))
                        }
                      >
                        {expanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                        History ({item.entryCount})
                      </Button>
                      {!item.settled ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void settle(item.id)}
                        >
                          Settle
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void removeDue(item.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-[7rem] flex-1">
                        <FieldLabel htmlFor={`add-${item.id}`}>
                          {isLent ? "Add more given" : "Add more taken"}
                        </FieldLabel>
                        <TextField
                          id={`add-${item.id}`}
                          inputMode="decimal"
                          placeholder="50"
                          value={draft.add}
                          onChange={(event) =>
                            setDraft(item.id, "add", event.target.value)
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          void postEntry(item.id, "ADD", draft.add)
                        }
                      >
                        Add
                      </Button>
                    </div>
                    {!item.settled ? (
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="min-w-[7rem] flex-1">
                          <FieldLabel htmlFor={`ret-${item.id}`}>
                            {isLent ? "Received back" : "Paid back"}
                          </FieldLabel>
                          <TextField
                            id={`ret-${item.id}`}
                            inputMode="decimal"
                            placeholder="40"
                            value={draft.ret}
                            onChange={(event) =>
                              setDraft(item.id, "ret", event.target.value)
                            }
                          />
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() =>
                            void postEntry(item.id, "RETURN", draft.ret)
                          }
                        >
                          {isLent ? "Received" : "Paid"}
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {expanded ? (
                    <div className="mt-3 space-y-2 border-t border-[var(--panel-border)] pt-3">
                      {item.entries.length === 0 ? (
                        <p className="text-sm text-[var(--muted)]">
                          No history yet.
                        </p>
                      ) : (
                        item.entries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-start justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-medium">
                                {entryLabel(entry.kind, isLent)}
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                {formatDisplayDate(entry.entryDate)}
                                {entry.notes ? ` · ${entry.notes}` : ""}
                              </p>
                            </div>
                            <p className="money shrink-0 font-medium">
                              {entry.kind === "RETURN" ? "−" : "+"}
                              {formatINRPrecise(entry.amount)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
