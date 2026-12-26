-- A first conversation with somebody nobody knows, on WhatsApp or by email (sign-up by chat). Additive only.
CREATE TABLE "first_conversations" (
    "id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "turns" JSONB NOT NULL DEFAULT '[]',
    "started_organization_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "first_conversations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "first_conversations_channel_address_key" ON "first_conversations"("channel", "address");
