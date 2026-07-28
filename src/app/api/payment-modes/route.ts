import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  try {
    const userId = await getCurrentUserId();
    const paymentModes = await prisma.paymentMode.findMany({
      where: { userId: userId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json(paymentModes);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load payment modes";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
