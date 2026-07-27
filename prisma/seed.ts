import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedDefaultsForUser } from "../src/lib/domain/defaults";

const prisma = new PrismaClient();

async function main() {
  const password = process.env.SEED_USER_PASSWORD || "changeme123";
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email: "me@local.dev" },
    update: {
      passwordHash,
    },
    create: {
      name: "Akshay",
      email: "me@local.dev",
      passwordHash,
      defaultCurrency: "INR",
    },
  });

  await seedDefaultsForUser(prisma, user.id);

  console.log(`Seeded user ${user.email}`);
  console.log(`Login email: me@local.dev`);
  console.log(`Login password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
