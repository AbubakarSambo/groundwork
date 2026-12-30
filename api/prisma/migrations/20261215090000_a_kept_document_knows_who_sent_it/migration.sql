-- A KEPT DOCUMENT KNOWS WHO SENT IT (channels month, run 9, R9-20).
-- Documents emailed in with no check-in to hold them were kept as the organisation's history with nobody as sender, so the
-- sender could not read their own document in Ask. The code now keeps the sender. Rows kept before are given the sender from
-- the mail record that carried the file: the same organisation, the same file name, sent by a known user. Where two different
-- people sent a file of that name, nothing is guessed and the row stays as it is. Data only; no column changes.
UPDATE "desk_documents" AS d
SET "added_by_user_id" = m.user_id
FROM (
  SELECT f."organization_id" AS organization_id, a->>'fileName' AS file_name, MIN(f."user_id") AS user_id
  FROM "inbound_forwards" AS f
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(f."attachments"::jsonb) = 'array' THEN f."attachments"::jsonb ELSE '[]'::jsonb END) AS a
  WHERE f."user_id" IS NOT NULL
  GROUP BY 1, 2
  HAVING COUNT(DISTINCT f."user_id") = 1
) AS m
WHERE d."added_by_user_id" IS NULL
  AND d."key" LIKE 'history:%'
  AND d."organization_id" = m.organization_id
  AND d."source_ref" = m.file_name;
