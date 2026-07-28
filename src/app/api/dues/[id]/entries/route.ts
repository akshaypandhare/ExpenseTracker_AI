import { NextRequest, NextResponse } from "next/server";
import { addDueEntry } from "@/lib/domain/dues";
import { addDueEntrySchema } from "@/lib/validators/dues";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = addDueEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const due = await addDueEntry(id, parsed.data);
    if (!due) {
      return NextResponse.json({ error: "Due not found" }, { status: 404 });
    }

    return NextResponse.json(due, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to add entry";
    const status = message.includes("cannot exceed") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
