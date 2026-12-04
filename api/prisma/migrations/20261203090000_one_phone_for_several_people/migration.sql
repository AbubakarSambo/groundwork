-- ONE PHONE CAN BELONG TO SEVERAL PEOPLE (Kestrel, 3 December 2026).
--
-- Hafsah: "We should ask people; duplicate numbers should not create usage issues." At Kestrel several people share one
-- phone (a family phone, a shop phone). A number was refused for the second person, and a message from it went to whoever
-- was found first. Now the same number can be saved for several people, and a message from a shared phone is asked who
-- is writing. The sign-in's number keeps a plain index for the lookups, without the uniqueness.
DROP INDEX IF EXISTS "users_phone_number_key";
CREATE INDEX IF NOT EXISTS "users_phone_number_idx" ON "users"("phone_number");

-- Who is writing on a shared phone, per organisation and phone, and when that phone last wrote as them.
ALTER TABLE "whatsapp_threads" ADD COLUMN IF NOT EXISTS "writer_id" TEXT;
ALTER TABLE "whatsapp_threads" ADD COLUMN IF NOT EXISTS "writer_seen_at" TIMESTAMP(3);
