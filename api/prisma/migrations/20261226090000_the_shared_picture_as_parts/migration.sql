-- The shared picture as parts: the writer's own words and pointers to the check-in's account, filled for each reader when served
-- (one-source plan, step 4, part 6). Null on every picture written before this, which is served as its words were stored.
ALTER TABLE "reports" ADD COLUMN "shared_picture_parts" JSONB;
ALTER TABLE "report_rounds" ADD COLUMN "shared_picture_parts" JSONB;
