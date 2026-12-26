-- WHATSAPP IS PART OF EVERY PLAN (Hafsah, 10 December 2026; docs/whatsapp-built-in-plan.md). Data only; every statement can be run again.
--
-- WhatsApp's price goes into the plan's price: each plan goes up by $5 for each seat it includes, and an extra seat goes from
-- $5 to $10. Only a row still at the old price is moved, so a price already changed at Admin, System, Pricing is left alone.
-- A Stripe Price cannot change, so the cached one is cleared and the next checkout makes a new one at the new amount.
--
-- Nothing is dropped. The add-on columns (whatsapp_add_on_on, whatsapp_free_until, whatsapp_add_on_item_id,
-- whatsapp_people_item_id, whatsapp_flat_add_on_kept, whatsapp_add_on_cents, whatsapp_person_cents and their Stripe prices)
-- are no longer read, and stay for one release in case of a rollback.
UPDATE "pricing_plans" SET "amount_cents" = 5000,   "stripe_price_id" = NULL WHERE "plan" = 'STARTER'    AND "amount_cents" = 2500;
UPDATE "pricing_plans" SET "amount_cents" = 19000,  "stripe_price_id" = NULL WHERE "plan" = 'SMALL_TEAM' AND "amount_cents" = 9000;
UPDATE "pricing_plans" SET "amount_cents" = 90000,  "stripe_price_id" = NULL WHERE "plan" = 'GROWTH'     AND "amount_cents" = 40000;
UPDATE "pricing_plans" SET "amount_cents" = 215000, "stripe_price_id" = NULL WHERE "plan" = 'BUSINESS'   AND "amount_cents" = 90000;
UPDATE "pricing_plans" SET "amount_cents" = 415000, "stripe_price_id" = NULL WHERE "plan" = 'SCALE'      AND "amount_cents" = 165000;
UPDATE "pricing_plans" SET "extra_seat_cents" = 1000, "extra_seat_stripe_price_id" = NULL WHERE "plan" <> 'ENTERPRISE' AND "extra_seat_cents" = 500;
