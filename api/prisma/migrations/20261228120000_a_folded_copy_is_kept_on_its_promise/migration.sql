-- The words of copies a person folded into a promise, so a later reading of their check-in knows those words are this promise.
ALTER TABLE "ground_commitments" ADD COLUMN "also_said_as" TEXT[] DEFAULT ARRAY[]::TEXT[];
