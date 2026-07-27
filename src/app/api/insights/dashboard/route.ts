import { NextRequest, NextResponse } from "next/server";
import { getDashboardData } from "@/lib/domain/insights";

export async function GET(request: NextRequest) {
  try {
    const preset = request.nextUrl.searchParams.get("preset");
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    const data = await getDashboardData({ preset, from, to });
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load insights";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
