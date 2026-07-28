import { NextRequest, NextResponse } from "next/server";
import { settleDue } from "@/lib/domain/dues";
import { settleDueSchema } from "@/lib/validators/dues";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = settleDueSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const due = await settleDue(id, parsed.data);
    if (!due) {
      return NextResponse.json({ error: "Due not found" }, { status: 404 });
    }

    return NextResponse.json(due);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to settle due";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
