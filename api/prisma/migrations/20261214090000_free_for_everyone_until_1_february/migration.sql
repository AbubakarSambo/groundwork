-- FREE FOR EVERYONE UNTIL 1 FEBRUARY 2027 (Hafsah, 11 December 2026: people are closing the year, so "now until 1st of Feb is free
-- for everyone", and nobody is nudged to pay before then).
--
-- One field on the grace settings row, edited at Admin, System, Pricing: every free month runs to at least this day, one that already
-- ended included, and its four weeks start from it (api/src/common/subscription.ts, theFreeEnd). Nothing on any organisation's own row
-- changes, so clearing the field puts everything back as it was. The row is made if it is missing, with the same values its own
-- migration gives.
INSERT INTO "platform_settings" ("key", "value", "updated_at", "updated_by")
VALUES (
  'pricing.trialGrace',
  jsonb_build_object('weeks', 4, 'dailyForTheLastDays', 7, 'fromHour', 9, 'onSince', to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'everyoneFreeUntil', '2027-02-01'),
  CURRENT_TIMESTAMP,
  'migration'
)
ON CONFLICT ("key") DO UPDATE
SET "value" = "platform_settings"."value"::jsonb || jsonb_build_object('everyoneFreeUntil', '2027-02-01'),
    "updated_at" = CURRENT_TIMESTAMP,
    "updated_by" = 'migration';
