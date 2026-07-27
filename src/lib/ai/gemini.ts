type GeminiExpenseDraft = {
  amount: number;
  categoryId: string;
  paymentModeId: string | null;
  merchant: string | null;
  notes: string | null;
  expenseDate: string | null;
  confidence: number;
  reason: string;
};

type CategoryOption = {
  id: string;
  label: string;
};

type PaymentModeOption = {
  id: string;
  name: string;
};

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (
    process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
  ).replace(/%$/, "");

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing. Add it to your .env file and restart the app.",
    );
  }

  return { apiKey, model };
}

function extractJsonObject(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fenced?.[1] ?? text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Gemini did not return valid JSON");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

export async function parseExpensePromptWithGemini(input: {
  prompt: string;
  today: string;
  categories: CategoryOption[];
  paymentModes: PaymentModeOption[];
}): Promise<GeminiExpenseDraft> {
  const { apiKey, model } = getGeminiConfig();

  const prompt = `
You parse a natural-language personal expense note for an Indian expense tracker (INR).

User wrote:
${JSON.stringify(input.prompt)}

Today's date (YYYY-MM-DD): ${input.today}

Allowed categories (pick exactly one categoryId):
${input.categories.map((c) => `- ${c.id}: ${c.label}`).join("\n")}

Allowed payment modes (pick one paymentModeId if mentioned, else null):
${input.paymentModes.map((m) => `- ${m.id}: ${m.name}`).join("\n")}

Extract:
- amount: number in INR (from phrases like "45 rs", "₹450", "rs 120", "120 rupees")
- categoryId: best match from the category list only (prefer subcategory/leaf when possible)
- paymentModeId: from payment mode list if user mentioned cash/upi/card/wallet/net banking, else null
- merchant: short shop/app/person name if present, else null
- notes: short cleaned description (e.g. "4 eggs"), else null
- expenseDate: YYYY-MM-DD if a date is mentioned, else null (app will use today)
- confidence: 0 to 1
- reason: one short sentence

Rules:
- amount is required and must be > 0
- categoryId must be from the provided list
- paymentModeId must be from the provided list or null
- Understand messy English / Hinglish

Return ONLY JSON:
{
  "amount": 45,
  "categoryId": "string",
  "paymentModeId": "string or null",
  "merchant": "string or null",
  "notes": "string or null",
  "expenseDate": "YYYY-MM-DD or null",
  "confidence": 0.0,
  "reason": "string"
}
`.trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `Gemini API error (${response.status}): ${details.slice(0, 300)}`,
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  const parsed = extractJsonObject(text) as Partial<GeminiExpenseDraft>;
  const allowedCategoryIds = new Set(input.categories.map((c) => c.id));
  const allowedPaymentModeIds = new Set(input.paymentModes.map((m) => m.id));

  const amount = Number(parsed.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(
      "Could not find a valid amount in your prompt. Try e.g. bought 4 eggs at 45 rs",
    );
  }

  if (!parsed.categoryId || !allowedCategoryIds.has(parsed.categoryId)) {
    throw new Error("Gemini suggested a category that does not exist");
  }

  const paymentModeId =
    parsed.paymentModeId && allowedPaymentModeIds.has(parsed.paymentModeId)
      ? parsed.paymentModeId
      : null;

  const expenseDate =
    typeof parsed.expenseDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(parsed.expenseDate)
      ? parsed.expenseDate
      : null;

  return {
    amount,
    categoryId: parsed.categoryId,
    paymentModeId,
    merchant: parsed.merchant?.trim() || null,
    notes: parsed.notes?.trim() || null,
    expenseDate,
    confidence:
      typeof parsed.confidence === "number"
        ? Math.max(0, Math.min(1, parsed.confidence))
        : 0.5,
    reason: parsed.reason?.trim() || "Parsed from your prompt.",
  };
}

export async function generateDashboardNarrative(input: {
  windowLabel: string;
  overview: {
    total: number;
    expenseCount: number;
    avgPerDay: number;
    avgPerExpense: number;
    topCategory: { name: string; amount: number; percent: number } | null;
    busiestDay: { day: string; amount: number } | null;
    primaryPayment: { name: string; percent: number } | null;
  };
  categories: Array<{
    name: string;
    amount: number;
    percent: number;
    children: Array<{ name: string; amount: number }>;
  }>;
  paymentModes: Array<{ name: string; amount: number }>;
  budgets: Array<{
    categoryName: string;
    percentage: number;
    status: string;
  }>;
  dayOfWeek: Array<{ day: string; amount: number }>;
  largest: { amount: number; categoryName: string; notes: string | null } | null;
}): Promise<string> {
  const { apiKey, model } = getGeminiConfig();

  const prompt = `
You write a short spending narrative for a personal INR expense tracker.

Window: ${input.windowLabel}
Stats JSON:
${JSON.stringify(input, null, 2)}

Write 3-4 short lines (plain text, no markdown bullets, no headings).
Cover: total spend, top category (and a subcategory if useful), and one notable pattern (budget, payment mix, or busiest day).
Do not compare to a previous period.
Be concrete with rupee amounts. Do not invent categories not present in the JSON.
`.trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `Gemini API error (${response.status}): ${details.slice(0, 300)}`,
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Gemini returned an empty narrative");
  }

  return text;
}
