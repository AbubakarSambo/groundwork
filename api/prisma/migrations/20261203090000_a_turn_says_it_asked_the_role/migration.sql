-- A TURN SAYS IT ASKED THE ROLE (decision 57, item 5; N-ROLE-ASKED). Whether a turn asked the person to confirm their role was found by
-- matching the question's exact words, and stamped in asked_for only after the check-in closed and only when no other stamp was there.
-- It is now a column of its own, set when the turn is written from the model's own mark. The old stamps move here, so there is one source.
ALTER TABLE "conversation_turns" ADD COLUMN "asked_the_role" BOOLEAN NOT NULL DEFAULT false;
UPDATE "conversation_turns" SET "asked_the_role" = true, "asked_for" = NULL WHERE "asked_for" = 'role-confirm-asked';
