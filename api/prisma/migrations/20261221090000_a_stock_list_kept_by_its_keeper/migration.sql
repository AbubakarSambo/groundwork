-- A STOCK LIST KEPT BY ITS KEEPER (the 19 December demo recording, 19 December 2026, issue 10).
-- Additive: four columns on equipment_items, and one new table for each move in or out.
-- Suites still start off (Hafsah, 19 December 2026: "some orgs don't want it"); an admin is offered them at the start instead
-- (assistant/the-suites-offered-at-the-start.ts).

-- 1. An item's count, the unit it is counted in, where it is kept, and the count at which it is running low.
ALTER TABLE "equipment_items" ADD COLUMN IF NOT EXISTS "count" INTEGER;
ALTER TABLE "equipment_items" ADD COLUMN IF NOT EXISTS "unit" VARCHAR(40);
ALTER TABLE "equipment_items" ADD COLUMN IF NOT EXISTS "place" VARCHAR(120);
ALTER TABLE "equipment_items" ADD COLUMN IF NOT EXISTS "low_at" INTEGER;

-- 2. Each move of stock: in, out, or a count set, with who and when.
CREATE TABLE IF NOT EXISTS "stock_moves" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "kind" VARCHAR(8) NOT NULL,
    "change" INTEGER NOT NULL,
    "count_after" INTEGER NOT NULL,
    "note" VARCHAR(200),
    "by_user_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_moves_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "stock_moves_organization_id_at_idx" ON "stock_moves"("organization_id", "at");
DO $$ BEGIN
  ALTER TABLE "stock_moves" ADD CONSTRAINT "stock_moves_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "equipment_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
