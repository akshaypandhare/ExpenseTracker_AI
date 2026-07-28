import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * Prefer this in domain code — reads user id from the JWT (no DB round-trip).
 * Deduped per request via React cache().
 */
export const getCurrentUserId = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session.user.id;
});

/** Full user row when profile fields are needed. Cached once per request. */
export const getCurrentUser = cache(async () => {
  const userId = await getCurrentUserId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error("Unauthorized");
  }

  return user;
});

export const getOptionalUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;

  return prisma.user.findUnique({
    where: { id: session.user.id },
  });
});
