-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- Seed default demo user for existing rows
INSERT INTO "User" ("id", "email", "name", "passwordHash", "updatedAt")
VALUES ('demo_user_ledgerflow', 'demo@ledgerflow.app', 'Demo Workspace', 'pending_init', CURRENT_TIMESTAMP)
ON CONFLICT ("email") DO NOTHING;

-- AlterTable Category
ALTER TABLE "Category" ADD COLUMN "userId" TEXT;
UPDATE "Category" SET "userId" = (SELECT "id" FROM "User" WHERE "email" = 'demo@ledgerflow.app' LIMIT 1) WHERE "userId" IS NULL;
ALTER TABLE "Category" ALTER COLUMN "userId" SET NOT NULL;

-- AlterTable Transaction
ALTER TABLE "Transaction" ADD COLUMN "userId" TEXT;
UPDATE "Transaction" SET "userId" = (SELECT "id" FROM "User" WHERE "email" = 'demo@ledgerflow.app' LIMIT 1) WHERE "userId" IS NULL;
ALTER TABLE "Transaction" ALTER COLUMN "userId" SET NOT NULL;

-- AlterTable MonthlyBudget
ALTER TABLE "MonthlyBudget" ADD COLUMN "userId" TEXT;
UPDATE "MonthlyBudget" SET "userId" = (SELECT "id" FROM "User" WHERE "email" = 'demo@ledgerflow.app' LIMIT 1) WHERE "userId" IS NULL;
ALTER TABLE "MonthlyBudget" ALTER COLUMN "userId" SET NOT NULL;

-- Drop old unique constraints
DROP INDEX "Category_name_type_key";
DROP INDEX "MonthlyBudget_month_key";

-- CreateIndex
CREATE INDEX "Category_userId_idx" ON "Category"("userId");
CREATE UNIQUE INDEX "Category_userId_name_type_key" ON "Category"("userId", "name", "type");

CREATE INDEX "Transaction_userId_idx" ON "Transaction"("userId");

CREATE INDEX "MonthlyBudget_userId_idx" ON "MonthlyBudget"("userId");
CREATE UNIQUE INDEX "MonthlyBudget_userId_month_key" ON "MonthlyBudget"("userId", "month");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyBudget" ADD CONSTRAINT "MonthlyBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
