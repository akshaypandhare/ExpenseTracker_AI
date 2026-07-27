import { CategoriesClient } from "@/components/categories/categories-client";
import { listCategoryTreeForManagement } from "@/lib/domain/categories";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const tree = await listCategoryTreeForManagement();
  return <CategoriesClient initialTree={tree} />;
}
