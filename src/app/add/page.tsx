import { QuickAddClient } from "@/components/expenses/quick-add-client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function AddExpensePage() {
  const user = await getCurrentUser();
  const paymentModes = await prisma.paymentMode.findMany({
    where: { userId: user.id, isActive: true },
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
