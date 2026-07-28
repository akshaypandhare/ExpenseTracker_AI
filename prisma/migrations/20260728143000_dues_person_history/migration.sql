-- CreateEnum
CREATE TYPE "MoneyFlowEntryKind" AS ENUM ('ADD', 'RETURN');

-- AlterTable: person key for unique person-per-side balances
ALTER TABLE "money_flows" ADD COLUMN "person_key" TEXT;

UPDATE "money_flows"
SET "person_key" = lower(btrim("person_name"));

-- CreateTable
CREATE TABLE "money_flow_entries" (
    "id" TEXT NOT NULL,
    "money_flow_id" TEXT NOT NULL,
    "kind" "MoneyFlowEntryKind" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "entry_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "money_flow_entries_pkey" PRIMARY KEY ("id")
);

-- Backfill ADD entries from existing balances
INSERT INTO "money_flow_entries" ("id", "money_flow_id", "kind", "amount", "notes", "entry_date", "created_at")
SELECT
  md5(random()::text || clock_timestamp()::text || mf.id || 'ADD'),
  mf.id,
  'ADD',
  mf.amount,
  mf.notes,
  mf.flow_date,
  mf.created_at
FROM "money_flows" mf;

-- Backfill RETURN entries where money was already returned
INSERT INTO "money_flow_entries" ("id", "money_flow_id", "kind", "amount", "notes", "entry_date", "created_at")
SELECT
  md5(random()::text || clock_timestamp()::text || mf.id || 'RETURN'),
  mf.id,
  'RETURN',
  mf.returned_amount,
  NULL,
  mf.flow_date,
  mf.updated_at
FROM "money_flows" mf
WHERE mf.returned_amount > 0;

-- Merge duplicate person+type rows into the oldest row
WITH ranked AS (
  SELECT
    id,
    user_id,
    type,
    person_key,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, type, person_key
      ORDER BY created_at ASC, id ASC
    ) AS rn,
    FIRST_VALUE(id) OVER (
      PARTITION BY user_id, type, person_key
      ORDER BY created_at ASC, id ASC
    ) AS keeper_id
  FROM "money_flows"
),
dupes AS (
  SELECT id, keeper_id FROM ranked WHERE rn > 1
)
UPDATE "money_flow_entries" e
SET "money_flow_id" = d.keeper_id
FROM dupes d
WHERE e.money_flow_id = d.id;

WITH ranked AS (
  SELECT
    id,
    user_id,
    type,
    person_key,
    amount,
    returned_amount,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, type, person_key
      ORDER BY created_at ASC, id ASC
    ) AS rn,
    FIRST_VALUE(id) OVER (
      PARTITION BY user_id, type, person_key
      ORDER BY created_at ASC, id ASC
    ) AS keeper_id
  FROM "money_flows"
),
sums AS (
  SELECT
    keeper_id,
    SUM(amount) AS total_amount,
    SUM(returned_amount) AS total_returned
  FROM ranked
  GROUP BY keeper_id
)
UPDATE "money_flows" mf
SET
  amount = s.total_amount,
  returned_amount = s.total_returned
FROM sums s
WHERE mf.id = s.keeper_id;

DELETE FROM "money_flows" mf
WHERE EXISTS (
  SELECT 1
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY user_id, type, person_key
        ORDER BY created_at ASC, id ASC
      ) AS rn
    FROM "money_flows"
  ) ranked
  WHERE ranked.id = mf.id AND ranked.rn > 1
);

ALTER TABLE "money_flows" ALTER COLUMN "person_key" SET NOT NULL;

-- Drop legacy columns moved into history entries
ALTER TABLE "money_flows" DROP COLUMN "notes";
ALTER TABLE "money_flows" DROP COLUMN "flow_date";

DROP INDEX IF EXISTS "money_flows_user_id_flow_date_idx";

CREATE UNIQUE INDEX "money_flows_user_id_type_person_key_key"
ON "money_flows"("user_id", "type", "person_key");

CREATE INDEX "money_flow_entries_money_flow_id_entry_date_idx"
ON "money_flow_entries"("money_flow_id", "entry_date");

ALTER TABLE "money_flow_entries"
ADD CONSTRAINT "money_flow_entries_money_flow_id_fkey"
FOREIGN KEY ("money_flow_id") REFERENCES "money_flows"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
