-- A STOCK LIST OF ITS OWN (the 19 December demo run, issue 12).
-- The stock list was a corner of Equipment: every supply had "Who has it" and "How it is", and the Suites card spoke of laptops, phones
-- and demo freezers. Supplies now have their own table and their own suite ("stock"), kept by its keeper, who chooses what each item
-- records. Named after 20261221090000 because it moves what that one made.
-- Additive: the four columns that migration added to equipment_items stay where they are, unused.

-- 1. The stock list's own items.
CREATE TABLE IF NOT EXISTS "stock_items" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "count" INTEGER,
    "unit" VARCHAR(40),
    "place" VARCHAR(120),
    "low_at" INTEGER,
    "details" JSONB NOT NULL DEFAULT '{}',
    "updated_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "stock_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "stock_items_organization_id_name_key" ON "stock_items"("organization_id", "name");
DO $$ BEGIN
  ALTER TABLE "stock_items" ADD CONSTRAINT "stock_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. A supply already counted on Equipment moves to the stock list with the same id, so its moves stay its own. Only test databases hold any.
INSERT INTO "stock_items" ("id", "organization_id", "name", "count", "unit", "place", "low_at", "details", "updated_by_id", "created_at", "updated_at")
SELECT "id", "organization_id", "name", "count", "unit", "place", "low_at", '{}', "updated_by_id", "created_at", "updated_at"
FROM "equipment_items" WHERE "count" IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE "stock_moves" DROP CONSTRAINT IF EXISTS "stock_moves_item_id_fkey";
DELETE FROM "equipment_items" WHERE "id" IN (SELECT "id" FROM "stock_items");
DO $$ BEGIN
  ALTER TABLE "stock_moves" ADD CONSTRAINT "stock_moves_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "stock_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Where an office kept its supplies on Equipment, its stock list is on, with the same keeper.
INSERT INTO "organization_suites" ("id", "organization_id", "suite", "is_on", "answers", "changed_by_id", "changed_at")
SELECT gen_random_uuid()::text, s."organization_id", 'stock', s."is_on", s."answers", s."changed_by_id", CURRENT_TIMESTAMP
FROM "organization_suites" s
WHERE s."suite" = 'equipment' AND s."organization_id" IN (SELECT DISTINCT "organization_id" FROM "stock_items")
ON CONFLICT DO NOTHING;
