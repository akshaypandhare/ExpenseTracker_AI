import { NextRequest, NextResponse } from "next/server";
import { suggestCategoryForMerchant } from "@/lib/domain/expenses";

export async function GET(request: NextRequest) {
  try {
    const merchant = request.nextUrl.searchParams.get("merchant") ?? "";
    const suggestion = await suggestCategoryForMerchant(merchant);
    return NextResponse.json({ suggestion });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to suggest category";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
