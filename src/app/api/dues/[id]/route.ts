import { NextRequest, NextResponse } from "next/server";
import { deleteDue } from "@/lib/domain/dues";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const deleted = await deleteDue(id);
    if (!deleted) {
      return NextResponse.json({ error: "Due not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete due";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
