-- The item a wait is about (the 21 December demo run, F2.3). Nullable: a wait with no item keeps its own status.
ALTER TABLE "ground_dependencies" ADD COLUMN "work_item_id" TEXT;

CREATE INDEX "ground_dependencies_work_item_id_idx" ON "ground_dependencies"("work_item_id");

ALTER TABLE "ground_dependencies" ADD CONSTRAINT "ground_dependencies_work_item_id_fkey" FOREIGN KEY ("work_item_id") REFERENCES "work_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
