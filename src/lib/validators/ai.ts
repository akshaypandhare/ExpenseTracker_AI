import { z } from "zod";

export const aiSuggestExpenseSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(3, "Write what you spent, e.g. bought 4 eggs at 45 rs"),
});

export type AiSuggestExpenseInput = z.infer<typeof aiSuggestExpenseSchema>;
