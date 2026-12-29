-- Work one person asked another to do through Groundwork stays open until it is done, stopped or handed on. All additive; nothing kept today changes.
ALTER TABLE "commitments" ADD COLUMN "asked_by_external_id" TEXT;
ALTER TABLE "commitments" ADD COLUMN "asked_every" VARCHAR(16);
ALTER TABLE "commitments" ADD COLUMN "stands" VARCHAR(16);
ALTER TABLE "commitments" ADD COLUMN "updates" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "commitments_organization_id_asked_by_external_id_state_idx" ON "commitments"("organization_id", "asked_by_external_id", "state");
