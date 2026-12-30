-- A report on request records the kinds of file asked for, and where the report goes back (fix-plan-round-2, change C).
ALTER TABLE "reports_on_request" ADD COLUMN "formats" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "reports_on_request" ADD COLUMN "reply_to" JSONB;
