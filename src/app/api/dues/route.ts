import { NextRequest, NextResponse } from "next/server";
import { createOrAddDue, listDues } from "@/lib/domain/dues";
import { createDueSchema, listDuesQuerySchema } from "@/lib/validators/dues";

export async function GET(request: NextRequest) {
  try {
    const parsed = listDuesQuerySchema.safeParse({
      type: request.nextUrl.searchParams.get("type") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid query" },
        { status: 400 },
      );
    }

    const dues = await listDues(parsed.data.type);
    return NextResponse.json(dues);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load dues";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createDueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const due = await createOrAddDue(parsed.data);
    return NextResponse.json(due, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save due";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
