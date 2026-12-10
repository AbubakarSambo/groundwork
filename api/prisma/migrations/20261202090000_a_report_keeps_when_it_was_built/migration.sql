-- When a report was last written from the record (Halden round 3, group 15; R75). The hourly catch-up writes it again when its
-- check-in has a record entry or a document later than this. Opening a report never writes it.
ALTER TABLE "reports" ADD COLUMN "built_at" TIMESTAMP(3);
