import { NextResponse } from "next/server";
import { getQuickAddContext } from "@/lib/domain/expenses";

export async function GET() {
  try {
    const data = await getQuickAddContext();
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load quick add context";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
