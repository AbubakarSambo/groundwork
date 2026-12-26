-- Fix plan 18, X3 (D-02-R18-02). A promise is written from the assessment's promises, and had no link to the record line of the same words,
-- so when a later word of the person's replaced that line the promise stayed open: "You committed to send you Powerline's written
-- explanation" after she said she had sent it. The line it was written from is kept here; a promise still open whose line is replaced goes
-- (conversation/a-promise-goes-with-its-line.ts). Null on a promise with no line of its own.
ALTER TABLE "ground_commitments" ADD COLUMN "record_entry_id" TEXT;
CREATE INDEX "ground_commitments_record_entry_id_idx" ON "ground_commitments"("record_entry_id");
