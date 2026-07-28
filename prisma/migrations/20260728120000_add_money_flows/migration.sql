-- CreateEnum
CREATE TYPE "MoneyFlowType" AS ENUM ('LENT', 'BORROWED');

-- CreateTable
CREATE TABLE "money_flows" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "MoneyFlowType" NOT NULL,
    "person_name" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "returned_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "flow_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "money_flows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "money_flows_user_id_type_idx" ON "money_flows"("user_id", "type");

-- CreateIndex
CREATE INDEX "money_flows_user_id_flow_date_idx" ON "money_flows"("user_id", "flow_date");

-- AddForeignKey
ALTER TABLE "money_flows" ADD CONSTRAINT "money_flows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
