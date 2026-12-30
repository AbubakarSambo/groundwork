-- Fix round 27, Y (D-02-R26-01, D-12-R26-02). A correction in Ask settled a promise as "said" with nobody named and none of their words, so
-- readers named the promise's maker or read the record line instead. Who said the words that settled it is kept on the promise.
ALTER TABLE "ground_commitments" ADD COLUMN "settled_by_participant_id" TEXT;
