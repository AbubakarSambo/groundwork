-- The number of people the back office gave a new organisation (the 19 December demo run, issue 13). Additive only.
ALTER TABLE "organizations" ADD COLUMN "seats_given" INTEGER;
