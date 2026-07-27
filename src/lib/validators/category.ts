import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  parentId: z.string().optional().nullable(),
  color: z.string().trim().optional().nullable(),
  icon: z.string().trim().optional().nullable(),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  color: z.string().trim().optional().nullable(),
  icon: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
