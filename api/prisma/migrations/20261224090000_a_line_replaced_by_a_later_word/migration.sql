-- Fix plan 14, T5 (D-02-R14-06, -02, -09). A person's later word replaces their earlier one for every reader. When a check-in is read, the
-- read says which of the person's own earlier lines a new line corrects or brings up to date, and the record's one writer stamps them here.
-- Every reader of lines takes who-may-read-a-line.ts, which leaves a replaced line out, so it is never read as now. Null on every line until
-- a later word replaces it; a line stays on the record either way.
ALTER TABLE "record_entries" ADD COLUMN "replaced_at" TIMESTAMP(3);
