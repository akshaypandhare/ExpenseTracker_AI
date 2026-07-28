import { z } from "zod";

export const moneyFlowTypeSchema = z.enum(["LENT", "BORROWED"]);
export const moneyFlowEntryKindSchema = z.enum(["ADD", "RETURN"]);

export const createDueSchema = z.object({
  type: moneyFlowTypeSchema,
  personName: z.string().trim().min(1, "Person name is required").max(120),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  notes: z.string().trim().optional().nullable(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export const addDueEntrySchema = z.object({
  kind: moneyFlowEntryKindSchema,
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  notes: z.string().trim().optional().nullable(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export const settleDueSchema = z.object({
  notes: z.string().trim().optional().nullable(),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
});

export const listDuesQuerySchema = z.object({
  type: moneyFlowTypeSchema.optional(),
});

export type CreateDueInput = z.infer<typeof createDueSchema>;
export type AddDueEntryInput = z.infer<typeof addDueEntrySchema>;
export type SettleDueInput = z.infer<typeof settleDueSchema>;
