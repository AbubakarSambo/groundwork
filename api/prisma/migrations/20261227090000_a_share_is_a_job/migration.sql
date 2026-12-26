-- Sharing a check-in's report took minutes inside the press: leaving the page lost sight of it, a second press ran it twice, and a restart
-- stopped it (25 December 2026). A press is kept here as one job per check-in number, so the server finishes it whoever is looking, and the
-- page can say whether it is being shared, shared or failed.
CREATE TABLE "report_shares" (
    "id" TEXT NOT NULL,
    "ground_id" TEXT NOT NULL,
    "session_number" INTEGER NOT NULL,
    "shared_as" VARCHAR(16),
    "asked_by_user_id" TEXT NOT NULL,
    "asked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "working_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "told" JSONB,
    CONSTRAINT "report_shares_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "report_shares_ground_id_session_number_key" ON "report_shares"("ground_id", "session_number");
ALTER TABLE "report_shares" ADD CONSTRAINT "report_shares_ground_id_fkey" FOREIGN KEY ("ground_id") REFERENCES "grounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
