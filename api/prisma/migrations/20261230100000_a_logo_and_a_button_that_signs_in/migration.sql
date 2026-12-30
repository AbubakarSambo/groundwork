-- An organisation's logo for its emails, and the button in an email that signs its reader in. Additive.
ALTER TYPE "TokenType" ADD VALUE IF NOT EXISTS 'EMAIL_BUTTON';

ALTER TABLE "email_verification_tokens" ADD COLUMN "organization_id" TEXT,
ADD COLUMN "browser_key_hash" TEXT,
ADD COLUMN "fresh_asked_at" TIMESTAMP(3);

ALTER TABLE "organizations" ADD COLUMN "logo_key" TEXT;
CREATE UNIQUE INDEX "organizations_logo_key_key" ON "organizations"("logo_key");

CREATE TABLE "organization_logos" (
    "organization_id" TEXT NOT NULL,
    "image" BYTEA NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_logos_pkey" PRIMARY KEY ("organization_id")
);
ALTER TABLE "organization_logos" ADD CONSTRAINT "organization_logos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
