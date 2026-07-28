"use client";

import { useState } from "react";
import { Sparkles, LoaderCircle } from "lucide-react";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { Button, FieldLabel, FieldTextarea } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { cn } from "@/lib/utils";

type Draft = {
  amount: number;
  categoryId: string;
  paymentModeId: string | null;
  notes: string | null;
  expenseDate: string;
};

type SuggestionMeta = {
  categoryLabel: string;
  paymentModeLabel: string | null;
  confidence: number;
  reason: string;
};

type PaymentMode = { id: string; name: string };

type AiWarning = {
  message: string;
  missing?: string[];
};

const EXAMPLE_PROMPTS = [
  "bought eggs for 45 rs on UPI",
  "swiggy dinner 320 upi",
  "metro to office 40 cash",
];

export function QuickAddClient({
  paymentModes,
}: {
  paymentModes: PaymentMode[];
}) {
  const [tab, setTab] = useState<"manual" | "ai">("ai");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<AiWarning | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [suggestion, setSuggestion] = useState<SuggestionMeta | null>(null);
  const [formKey, setFormKey] = useState(0);
  const fallbackPaymentModeId = paymentModes[0]?.id ?? "";

  async function runAiSuggest(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setWarning(null);

    const res = await fetch("/api/ai/suggest-expense", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok || json.ok === false) {
      setDraft(null);
      setSuggestion(null);
      setWarning({
        message:
          json.error ??
          "Couldn't read that expense. Please include an amount and what you spent on.",
        missing: Array.isArray(json.missing) ? json.missing : undefined,
      });
      return;
    }

    setDraft({
      ...json.draft,
      paymentModeId: json.draft.paymentModeId || fallbackPaymentModeId || null,
    });
    setSuggestion(json.suggestion);
    setFormKey((value) => value + 1);
    setTab("manual");
  }

  function clearAiDraft() {
    setDraft(null);
    setSuggestion(null);
    setFormKey((value) => value + 1);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="inline-flex rounded-full bg-white/70 p-1 ring-1 ring-[var(--panel-border)]">
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm transition",
            tab === "ai"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--muted)] hover:text-[var(--foreground)]",
          )}
          onClick={() => setTab("ai")}
        >
          <Sparkles className="h-3.5 w-3.5" />
          AI add
        </button>
        <button
          type="button"
          className={cn(
            "rounded-full px-4 py-2 text-sm transition",
            tab === "manual"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--muted)] hover:text-[var(--foreground)]",
          )}
          onClick={() => setTab("manual")}
        >
          Manual add
        </button>
      </div>

      {tab === "ai" ? (
        <Panel>
          <PanelTitle
            title="AI add"
            subtitle='Write one line like “bought 4 eggs at 45 rs on UPI”. AI fills amount, category, and more for review.'
          />
          <form className="space-y-4" onSubmit={runAiSuggest}>
            <div>
              <FieldLabel htmlFor="ai-prompt">Prompt</FieldLabel>
              <FieldTextarea
                id="ai-prompt"
                rows={4}
                placeholder="bought 4 eggs at 45 rs"
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (warning) setWarning(null);
                }}
                required
                autoFocus
              />
              <p className="mt-2 text-xs text-[var(--muted)]">
                Include an amount and what you spent on. Payment mode/date are
                optional.
              </p>
            </div>

            {warning ? (
              <div className="rounded-2xl bg-[#FEF6EE] px-4 py-3 ring-1 ring-[#F0D2B0]">
                <p className="text-sm font-medium text-[#9A3412]">
                  Couldn’t read that expense
                </p>
                <p className="mt-1 text-sm text-[#9A3412]/90">
                  {warning.message}
                </p>
                {warning.missing && warning.missing.length > 0 ? (
                  <p className="mt-2 text-xs text-[#9A3412]/80">
                    Please clarify:{" "}
                    {warning.missing
                      .map((item) =>
                        item === "amount"
                          ? "amount"
                          : item === "category"
                            ? "expense type"
                            : "what you spent on",
                      )
                      .join(", ")}
                    .
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <button
                      key={example}
                      type="button"
                      className="rounded-full bg-white/80 px-3 py-1 text-xs text-[#9A3412] ring-1 ring-[#F0D2B0] transition hover:bg-white"
                      onClick={() => {
                        setPrompt(example);
                        setWarning(null);
                      }}
                    >
                      {example}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#9A3412]/75">
                  Or switch to{" "}
                  <button
                    type="button"
                    className="font-medium underline"
                    onClick={() => setTab("manual")}
                  >
                    Manual add
                  </button>
                  .
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted)]">
                Examples: “swiggy dinner 320 upi”, “metro to office 40 cash”,
                “family medicines from apollo 890 yesterday”
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={loading || !prompt.trim()}>
                {loading ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Parsing with Gemini…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Parse & review
                  </>
                )}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {tab === "manual" || draft ? (
        <div className="space-y-3">
          {suggestion ? (
            <div className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 ring-1 ring-[var(--panel-border)]">
              <p className="text-sm font-medium">
                AI filled: {suggestion.categoryLabel}
                {suggestion.paymentModeLabel
                  ? ` · ${suggestion.paymentModeLabel}`
                  : ""}{" "}
                ({Math.round(suggestion.confidence * 100)}% confidence)
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">{suggestion.reason}</p>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Review/correct the form below, then click Save.
              </p>
              <button
                type="button"
                className="mt-2 text-xs text-[var(--accent-strong)] underline"
                onClick={clearAiDraft}
              >
                Clear AI draft
              </button>
            </div>
          ) : null}

          {(tab === "manual" || draft) && (
            <ExpenseForm
              key={formKey}
              mode="create"
              initial={
                draft
                  ? {
                      amount: draft.amount,
                      categoryId: draft.categoryId,
                      paymentModeId:
                        draft.paymentModeId || fallbackPaymentModeId,
                      notes: draft.notes,
                      expenseDate: draft.expenseDate,
                    }
                  : undefined
              }
              onSaved={clearAiDraft}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
