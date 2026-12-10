-- THE 0 TYPED AFTER THE COUNTRY CODE IS NEVER DIALLED FROM ABROAD (a pilot client, 10 December 2026).
-- "+254 0181 349 891" was stored as "+2540181349891": Meta delivers nowhere, and WhatsApp's own form of the number
-- ("254181349891") never matched it. New numbers are tidied without it (tidyANumber, a-number-whatsapp-can-reach.ts); this
-- tidies the numbers already stored, the same way, in one function the three tables share:
--   - the country code is found as callingCodeOf finds it (1 and 7, then the two-digit codes, else three digits: TWO_DIGIT_CODES);
--   - the 0 is kept where it is part of the number (THE_0_IS_PART_OF_THE_NUMBER: Italy, San Marino, Cote d'Ivoire, Benin, Gabon);
--   - a number is changed only when what is left is a whole number, 8 to 15 digits as tidyANumber requires, so "+254000000000" is left alone.
-- a-number-whatsapp-can-reach.case.spec.ts reads both lists here and fails if they differ from the code's. Safe to run twice.

CREATE FUNCTION pg_temp.without_the_local_0(stored text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  WITH n AS (
    SELECT substr(stored, 2) AS d WHERE stored ~ '^\+[1-9][0-9]{7,}$'
  ), c AS (
    SELECT d,
      CASE
        WHEN left(d, 1) IN ('1', '7') THEN left(d, 1)
        WHEN left(d, 2) IN ('20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','98') THEN left(d, 2)
        ELSE left(d, 3)
      END AS code
    FROM n
  ), t AS (
    SELECT d, code, code || regexp_replace(substr(d, length(code) + 1), '^0+', '') AS kept FROM c
  )
  SELECT COALESCE((
    SELECT '+' || kept FROM t
    WHERE substr(d, length(code) + 1, 1) = '0'
      AND code NOT IN ('39','378','225','229','241')
      AND length(kept) BETWEEN 8 AND 15
  ), stored)
$$;

UPDATE "people" SET "phone" = pg_temp.without_the_local_0("phone")
WHERE "phone" IS NOT NULL AND "phone" <> pg_temp.without_the_local_0("phone");

UPDATE "users" SET "phone_number" = pg_temp.without_the_local_0("phone_number")
WHERE "phone_number" IS NOT NULL AND "phone_number" <> pg_temp.without_the_local_0("phone_number");

UPDATE "scheduled_whatsapp_messages" SET "phone" = pg_temp.without_the_local_0("phone")
WHERE "sent_at" IS NULL AND "phone" IS NOT NULL AND "phone" <> pg_temp.without_the_local_0("phone");

DROP FUNCTION pg_temp.without_the_local_0(text);
