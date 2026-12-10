-- A FOLDED ITEM IS KEPT (Halden round 3, review of group 8). An item a reading shows is the same thing as another is no longer deleted:
-- it keeps its name, stages and risk, and points at the item it was folded into. Nothing existing changes; every row starts unfolded.
ALTER TABLE "work_items" ADD COLUMN "merged_into_id" TEXT;
