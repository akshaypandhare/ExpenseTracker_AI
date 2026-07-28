"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export type ProfileFormState = {
  ok?: boolean;
  message?: string;
  name?: string;
  errors?: {
    name?: string[];
    defaultCurrency?: string[];
  };
};

export type PasswordFormState = {
  ok?: boolean;
  message?: string;
  errors?: {
    currentPassword?: string[];
    newPassword?: string[];
    confirmPassword?: string[];
  };
};

  const defaultCurrency = z.enum(["INR", "USD", "EUR"]);

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  defaultCurrency,
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[a-zA-Z]/, "Password must include a letter")
      .regex(/[0-9]/, "Password must include a number"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export async function updateProfileAction(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    defaultCurrency: formData.get("defaultCurrency"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const user = await getCurrentUser();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      defaultCurrency: parsed.data.defaultCurrency,
    },
  });

  revalidatePath("/profile");
  revalidatePath("/");

  return {
    ok: true,
    message: "Profile updated.",
    name: parsed.data.name,
  };
}

export async function changePasswordAction(
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const user = await getCurrentUser();
  if (!user.passwordHash) {
    return { message: "This account has no password set." };
  }

  const valid = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!valid) {
    return {
      errors: { currentPassword: ["Current password is incorrect"] },
    };
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  return {
    ok: true,
    message: "Password changed. Use it the next time you sign in.",
  };
}
