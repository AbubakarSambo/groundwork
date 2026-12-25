-- What a reconciliation of a bank statement against a cash book found (Halden round 3, group 10): each difference's cause, its key
-- across runs, the lines it came from, and a "reconciled" said while it is still there.
ALTER TABLE "differences" ADD COLUMN "cause" VARCHAR(40);
ALTER TABLE "differences" ADD COLUMN "key" VARCHAR(200);
ALTER TABLE "differences" ADD COLUMN "lines" JSONB;
ALTER TABLE "differences" ADD COLUMN "said_settled" JSONB;
CREATE INDEX "differences_ground_id_key_idx" ON "differences"("ground_id", "key");
