-- Each report keeps its own choice about names (Hafsah, 25 December 2026). Until now the choice was one for the whole check-in, so every report
-- already shared was shared under it. It is written down for each of them, so a later share of another report cannot change it. Only adds rows;
-- a share that has its own choice is left as it is.
INSERT INTO "report_shares" ("id", "ground_id", "session_number", "shared_as", "asked_by_user_id", "asked_at", "finished_at")
SELECT gen_random_uuid()::text, r."ground_id", s."n", r."shared_as", g."initiator_id", r."released_at", r."released_at"
FROM "reports" r
JOIN "grounds" g ON g."id" = r."ground_id"
CROSS JOIN LATERAL unnest(r."released_sessions") AS s("n")
WHERE r."shared_as" IS NOT NULL AND r."released_at" IS NOT NULL AND g."initiator_id" IS NOT NULL
ON CONFLICT ("ground_id", "session_number") DO NOTHING;
UPDATE "report_shares" x SET "shared_as" = r."shared_as" FROM "reports" r
WHERE r."ground_id" = x."ground_id" AND x."shared_as" IS NULL AND r."shared_as" IS NOT NULL;
