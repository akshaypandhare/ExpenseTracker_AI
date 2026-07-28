import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/current-user";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/lib/validators/category";

export type CategoryNode = {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  parentId: string | null;
  isActive: boolean;
  children: CategoryNode[];
};

async function buildTree(includeInactive: boolean) {
  const userId = await getCurrentUserId();
  const categories = await prisma.category.findMany({
    where: {
      userId: userId,
      ...(includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const byId = new Map<string, CategoryNode>();
  for (const category of categories) {
    byId.set(category.id, {
      id: category.id,
      name: category.name,
      color: category.color,
      icon: category.icon,
      parentId: category.parentId,
      isActive: category.isActive,
      children: [],
    });
  }

  const roots: CategoryNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else if (!node.parentId) {
      roots.push(node);
    }
  }

  return roots;
}

export async function listCategoryTree() {
  return buildTree(false);
}

export async function listCategoryTreeForManagement() {
  return buildTree(true);
}

export async function listSelectableCategories() {
  const tree = await listCategoryTree();
  const selectable: {
    id: string;
    name: string;
    parentId: string | null;
    parentName: string | null;
    color: string | null;
    label: string;
  }[] = [];

  for (const parent of tree) {
    if (parent.children.length === 0) {
      selectable.push({
        id: parent.id,
        name: parent.name,
        parentId: null,
        parentName: null,
        color: parent.color,
        label: parent.name,
      });
    } else {
      for (const child of parent.children) {
        selectable.push({
          id: child.id,
          name: child.name,
          parentId: parent.id,
          parentName: parent.name,
          color: child.color ?? parent.color,
          label: `${parent.name} → ${child.name}`,
        });
      }
    }
  }

  return { tree, selectable };
}

export async function createCategory(input: CreateCategoryInput) {
  const userId = await getCurrentUserId();

  if (input.parentId) {
    const parent = await prisma.category.findFirst({
      where: { id: input.parentId, userId: userId },
    });
    if (!parent) {
      throw new Error("Parent category not found");
    }
    if (parent.parentId) {
      throw new Error("Only two category levels are supported");
    }
  }

  const siblingWhere = {
    userId: userId,
    parentId: input.parentId ?? null,
  };

  const maxSort = await prisma.category.aggregate({
    where: siblingWhere,
    _max: { sortOrder: true },
  });

  return prisma.category.create({
    data: {
      userId: userId,
      parentId: input.parentId || null,
      name: input.name.trim(),
      color: input.color?.trim() || (input.parentId ? null : "#0F766E"),
      icon: input.icon?.trim() || null,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      isActive: true,
    },
  });
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  const userId = await getCurrentUserId();
  const existing = await prisma.category.findFirst({
    where: { id, userId: userId },
  });
  if (!existing) return null;

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name != null ? { name: input.name.trim() } : {}),
      ...(input.color !== undefined
        ? { color: input.color?.trim() || null }
        : {}),
      ...(input.icon !== undefined ? { icon: input.icon?.trim() || null } : {}),
      ...(input.isActive != null ? { isActive: input.isActive } : {}),
    },
  });

  // When a parent is deactivated/reactivated, mirror to children for cleaner UX.
  if (input.isActive != null && !existing.parentId) {
    await prisma.category.updateMany({
      where: { userId: userId, parentId: id },
      data: { isActive: input.isActive },
    });
  }

  return updated;
}

export function resolveParentCategoryId(
  categoryId: string,
  categories: { id: string; parentId: string | null }[],
) {
  const category = categories.find((item) => item.id === categoryId);
  return category?.parentId ?? categoryId;
}
