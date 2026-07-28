import { QuickAddClient } from "@/components/expenses/quick-add-client";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function AddExpensePage() {
  const userId = await getCurrentUserId();
  const paymentModes = await prisma.paymentMode.findMany({
    where: { userId: userId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <QuickAddClient
      paymentModes={paymentModes.map((mode) => ({
        id: mode.id,
        name: mode.name,
      }))}
    />
  );
}
