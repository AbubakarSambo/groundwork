-- D-307A: an offer or a term a person sets out is its own kind of record line.
ALTER TYPE "RecordEntryType" ADD VALUE IF NOT EXISTS 'TERM';

-- D-238: Groundwork's short summary of each record line, for a reader who may not read the person's words.
ALTER TABLE "record_entries" ADD COLUMN IF NOT EXISTS "summary" TEXT;
