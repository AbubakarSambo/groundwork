-- Fix round 28, BE (D-02-R28-06). What somebody said they tried about a wait was written again from their newest words, but said with the day
-- the wait was first raised: Kevin's "I asked her again on Wednesday", said on Friday 22 January, read "Kevin said on Monday 18 January". The
-- moment those words were said is kept beside them.
ALTER TABLE "ground_dependencies" ADD COLUMN "tried_said_at" TIMESTAMP(3);
