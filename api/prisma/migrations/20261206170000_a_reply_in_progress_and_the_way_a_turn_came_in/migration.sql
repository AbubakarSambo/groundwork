-- An answer being worked on, seen by every copy of the API, and the way a person's turn came in (Msingi R6-7).
ALTER TABLE "check_ins" ADD COLUMN "answering_since" TIMESTAMP(3);
ALTER TABLE "conversation_turns" ADD COLUMN "door" TEXT;
