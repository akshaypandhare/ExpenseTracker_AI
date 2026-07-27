import { NextRequest, NextResponse } from "next/server";
import {
  createCategory,
  listSelectableCategories,
  listCategoryTreeForManagement,
} from "@/lib/domain/categories";
import { createCategorySchema } from "@/lib/validators/category";

export async function GET(request: NextRequest) {
  try {
    const manage = request.nextUrl.searchParams.get("manage") === "1";
    if (manage) {
      const tree = await listCategoryTreeForManagement();
      return NextResponse.json({ tree });
    }

    const data = await listSelectableCategories();
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load categories";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 },
      );
    }

    const category = await createCategory(parsed.data);
    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create category";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
