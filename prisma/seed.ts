import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { seedSampleDatabase } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  const demoUser = await prisma.user.upsert({
    where: { email: "demo@ledgerflow.app" },
    update: {},
    create: {
      email: "demo@ledgerflow.app",
      name: "Demo Workspace",
      passwordHash: hashPassword("Demo@1234"),
    },
  });

  const result = await seedSampleDatabase(prisma, demoUser.id, { reset: false });
  console.log(
    `Seeded LedgerFlow database for ${demoUser.email}: ${result.categoriesCount} categories, ${result.insertedTransactions} new transactions.`
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed database:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
