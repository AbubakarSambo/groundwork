-- A report said in Ask when it is ready answers the "I am writing the report now" line, by that turn's id.
ALTER TABLE "assistant_turns" ADD COLUMN "answers_turn_id" TEXT;
ALTER TABLE "reports_on_request" ADD COLUMN "writing_turn_id" TEXT;
