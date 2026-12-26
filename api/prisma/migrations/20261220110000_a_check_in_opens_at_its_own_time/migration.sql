-- the 19 December demo recording, issue 3: the time of day a check-in asks its question, "HH:MM" in the organisation's own day. Null is 8 in the morning.
ALTER TABLE "grounds" ADD COLUMN IF NOT EXISTS "opens_at" VARCHAR(5);
