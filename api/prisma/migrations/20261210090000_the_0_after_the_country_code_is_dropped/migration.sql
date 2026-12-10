-- THE 0 TYPED AFTER THE COUNTRY CODE IS NEVER DIALLED FROM ABROAD (a pilot client, 10 December 2026).
-- "+254 0181 349 891" was stored as "+2540181349891": Meta delivers nowhere, and WhatsApp's own form of the number
-- ("254181349891") never matched it. New numbers are tidied without it (a-number-whatsapp-can-reach.ts, withoutTheLocal0);
-- this tidies the numbers already stored, the same way: the country code is found as callingCodeOf finds it, and the 0
-- is kept only where it is part of the number (Italy, San Marino, Cote d'Ivoire, Benin, Gabon). Safe to run twice.

UPDATE "people" t SET "phone" = '+' || c.code || regexp_replace(substr(c.d, length(c.code) + 1), '^0+', '')
FROM (
  SELECT id, d,
    CASE WHEN left(d, 1) IN ('1', '7') THEN left(d, 1) WHEN left(d, 2) IN ('20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','98') THEN left(d, 2) ELSE left(d, 3) END AS code
  FROM (SELECT id, substr("phone", 2) AS d FROM "people" WHERE "phone" ~ '^\+[1-9][0-9]{7,}$') n
) c
WHERE t.id = c.id AND substr(c.d, length(c.code) + 1, 1) = '0' AND c.code NOT IN ('39','378','225','229','241');

UPDATE "users" t SET "phone_number" = '+' || c.code || regexp_replace(substr(c.d, length(c.code) + 1), '^0+', '')
FROM (
  SELECT id, d,
    CASE WHEN left(d, 1) IN ('1', '7') THEN left(d, 1) WHEN left(d, 2) IN ('20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','98') THEN left(d, 2) ELSE left(d, 3) END AS code
  FROM (SELECT id, substr("phone_number", 2) AS d FROM "users" WHERE "phone_number" ~ '^\+[1-9][0-9]{7,}$') n
) c
WHERE t.id = c.id AND substr(c.d, length(c.code) + 1, 1) = '0' AND c.code NOT IN ('39','378','225','229','241');

UPDATE "scheduled_whatsapp_messages" t SET "phone" = '+' || c.code || regexp_replace(substr(c.d, length(c.code) + 1), '^0+', '')
FROM (
  SELECT id, d,
    CASE WHEN left(d, 1) IN ('1', '7') THEN left(d, 1) WHEN left(d, 2) IN ('20','27','30','31','32','33','34','36','39','40','41','43','44','45','46','47','48','49','51','52','53','54','55','56','57','58','60','61','62','63','64','65','66','81','82','84','86','90','91','92','93','94','95','98') THEN left(d, 2) ELSE left(d, 3) END AS code
  FROM (SELECT id, substr("phone", 2) AS d FROM "scheduled_whatsapp_messages" WHERE "phone" ~ '^\+[1-9][0-9]{7,}$' AND "sent_at" IS NULL) n
) c
WHERE t.id = c.id AND substr(c.d, length(c.code) + 1, 1) = '0' AND c.code NOT IN ('39','378','225','229','241');
