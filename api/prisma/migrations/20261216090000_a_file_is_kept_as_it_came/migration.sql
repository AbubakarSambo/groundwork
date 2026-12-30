-- A FILE IS KEPT AS IT CAME (channels month, run 9, R9-31).
-- Files sent by email, WhatsApp or the app were kept as their words only, so nobody could be sent their own file back. Each file's
-- bytes are now kept once per organisation and hash, and a document points to them. New columns and a new table only; nothing removed.
CREATE TABLE "kept_files" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kept_files_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "kept_files_organization_id_hash_key" ON "kept_files"("organization_id", "hash");
ALTER TABLE "ground_documents" ADD COLUMN "kept_file_id" TEXT;
