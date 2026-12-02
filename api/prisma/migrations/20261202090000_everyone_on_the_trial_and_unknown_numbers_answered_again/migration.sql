-- EVERY ORGANISATION THAT DOES NOT PAY IS ON THE FREE TRIAL, AGAIN, INCLUDING THE ONES ON A FREE RUN STAFF GAVE (2 December 2026).
--
-- Hafsah: "update everyone on the new one, they know it's coming". The 26 November migration
-- (20261126090000_every_organisation_gets_the_free_month_for_any_size) ran before some free runs were taken up, and taking one up
-- never wrote `free_trial_started_at`, so those organisations were read as some other free time: Kestrel's pilot on Starter was held
-- to 5 people. Taking up a free run now writes the trial's start (three-months-on-the-house.service.ts). This brings every
-- organisation already here up to the same, exactly as the 26 November migration did:
--   - its free plan is the cheapest priced plan that holds 20 people, unless a running free plan already holds 20;
--   - it reads as the free trial (`free_trial_started_at`), and an earlier start is kept;
--   - its free run, and its free WhatsApp, last at least one month from the day this runs.
-- A paying organisation is not touched. Nothing is shortened or made smaller. No email is sent. Safe to run again.

WITH "twenty" AS (
  SELECT p."plan" FROM "pricing_plans" p
  WHERE p."amount_cents" IS NOT NULL AND (p."member_cap" IS NULL OR p."member_cap" >= 20)
  ORDER BY p."amount_cents" ASC LIMIT 1
)
UPDATE "organizations" o
SET "free_plan" = CASE
      WHEN o."free_until" > now() AND o."free_plan" IS NOT NULL AND EXISTS (
        SELECT 1 FROM "pricing_plans" p WHERE p."plan" = o."free_plan" AND (p."member_cap" IS NULL OR p."member_cap" >= 20)
      ) THEN o."free_plan"
      ELSE t."plan" END,
    "free_until" = GREATEST(COALESCE(o."free_until", now()), now() + interval '1 month'),
    "free_trial_started_at" = COALESCE(o."free_trial_started_at", now()),
    "whatsapp_free_until" = GREATEST(COALESCE(o."whatsapp_free_until", now()), now() + interval '1 month')
FROM "twenty" t
WHERE NOT (o."subscription_plan" IS NOT NULL AND o."subscription_status" = 'active');

-- A NUMBER TOLD ONCE THAT GROUNDWORK DOES NOT KNOW IT IS ANSWERED AGAIN (2 December 2026).
--
-- A number nobody had linked was told so once, ever, and every later message from it was met with silence; some of those were
-- Kestrel's people, whose numbers People showed but the inbound lookup could not find. The note is now kept per day
-- (`told:number-not-linked:<day>`, said-once-to-a-number.ts), and the old once-ever notes are removed, so everyone told once is
-- answered again the next time they write. Only those notes are removed; nothing that was sent is touched.

DELETE FROM "whatsapp_sends" WHERE "kind" = 'told:number-not-linked';
