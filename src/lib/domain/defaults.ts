import type { PrismaClient } from "@prisma/client";

type CategorySeed = {
  name: string;
  color: string;
  icon: string;
  children?: { name: string; color: string; icon: string }[];
};

export const DEFAULT_CATEGORIES: CategorySeed[] = [
  {
    name: "Food",
    color: "#0F766E",
    icon: "utensils",
    children: [
      { name: "Home Food", color: "#0D9488", icon: "home" },
      { name: "Gym / Diet Food", color: "#14B8A6", icon: "dumbbell" },
      { name: "Eating Out", color: "#2DD4BF", icon: "coffee" },
    ],
  },
  {
    name: "Travel",
    color: "#1D4ED8",
    icon: "car",
    children: [
      { name: "Office Travel", color: "#2563EB", icon: "briefcase" },
      { name: "Personal Travel", color: "#3B82F6", icon: "map" },
      { name: "Family Travel", color: "#60A5FA", icon: "users" },
    ],
  },
  {
    name: "Shopping",
    color: "#B45309",
    icon: "shopping-bag",
    children: [
      { name: "Personal Shopping", color: "#D97706", icon: "shirt" },
      { name: "Family Shopping", color: "#F59E0B", icon: "home" },
    ],
  },
  {
    name: "Medicine",
    color: "#BE123C",
    icon: "heart-pulse",
    children: [
      { name: "Personal", color: "#E11D48", icon: "user" },
      { name: "Family", color: "#FB7185", icon: "users" },
    ],
  },
  { name: "Recharge", color: "#7C3AED", icon: "smartphone" },
  { name: "Bills & Utilities", color: "#475569", icon: "zap" },
  { name: "Subscriptions", color: "#0E7490", icon: "repeat" },
  { name: "Entertainment", color: "#C2410C", icon: "clapperboard" },
  { name: "Misc", color: "#64748B", icon: "more-horizontal" },
];

export const DEFAULT_PAYMENT_MODES = [
  "Cash",
  "UPI",
  "Card",
  "Wallet",
  "Net Banking",
];

export async function seedDefaultsForUser(
  prisma: PrismaClient,
  userId: string,
) {
  const existingCategories = await prisma.category.count({
    where: { userId },
  });

  if (existingCategories === 0) {
    let sortOrder = 0;
    for (const parent of DEFAULT_CATEGORIES) {
      const parentRow = await prisma.category.create({
        data: {
          userId,
          name: parent.name,
          color: parent.color,
          icon: parent.icon,
          sortOrder: sortOrder++,
        },
      });

      if (parent.children) {
        let childOrder = 0;
        for (const child of parent.children) {
          await prisma.category.create({
            data: {
              userId,
              parentId: parentRow.id,
              name: child.name,
              color: child.color,
              icon: child.icon,
              sortOrder: childOrder++,
            },
          });
        }
      }
    }
  }

  const existingModes = await prisma.paymentMode.count({
    where: { userId },
  });

  if (existingModes === 0) {
    await prisma.paymentMode.createMany({
      data: DEFAULT_PAYMENT_MODES.map((name, index) => ({
        userId,
        name,
        sortOrder: index,
      })),
    });
  }
}
