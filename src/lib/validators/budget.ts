import { z } from "zod";

export const createBudgetSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  amount: z.coerce.number().positive("Budget must be greater than 0"),
});

export const updateBudgetSchema = z.object({
  amount: z.coerce.number().positive("Budget must be greater than 0").optional(),
  isActive: z.boolean().optional(),
});

export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
