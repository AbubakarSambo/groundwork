-- What a piece of proof is read as, for people, is apart from what it counts as on a sales or collections board (Halden quarter test,
-- R48: an IDEC tracker that mentions "paid" read "A payment" on the office board). Additive and nullable. Rows kept before this were
-- labelled by the board's own rules, so their label is what they count as. Safe to run again.
ALTER TABLE "item_evidence" ADD COLUMN IF NOT EXISTS "counts_as" TEXT;
UPDATE "item_evidence" SET "counts_as" = "read_as" WHERE "counts_as" IS NULL AND "read_as" IN ('A signed order', 'A payment', 'A quote');
