-- Material about the office's past, sent with no check-in it answers, is kept as a Desk document read only by who sent it, the leads and
-- the admins until it is put on the Desk, with the period it describes and what was read from it as history (Halden round 3, group 9).
ALTER TABLE "desk_documents" ADD COLUMN "for_everyone" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "desk_documents" ADD COLUMN "period_said" TEXT;
ALTER TABLE "desk_documents" ADD COLUMN "period_from" DATE;
ALTER TABLE "desk_documents" ADD COLUMN "period_to" DATE;
ALTER TABLE "desk_documents" ADD COLUMN "text" TEXT;
ALTER TABLE "desk_documents" ADD COLUMN "history" JSONB;
