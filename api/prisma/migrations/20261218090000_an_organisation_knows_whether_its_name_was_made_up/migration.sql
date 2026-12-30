-- AN ORGANISATION KNOWS WHETHER ITS NAME WAS MADE UP (20-day run, day 01, D-008).
-- Today asked an admin for "your organisation's real name" whenever the name had the same letters as their email domain, so
-- Kodi Labs, Tausi Pottery and Mawe Farms, all named by a person, were asked for ever. The record keeps the fact instead.
ALTER TABLE "organizations" ADD COLUMN "name_made_up" BOOLEAN NOT NULL DEFAULT false;

-- Organisations made before this, from the best evidence there is: a name Groundwork writes itself ("Wanjiru's workspace",
-- "My workspace"), or exactly the name sign-up suggests from the founding address ("Kodilabs" from kodilabs.test, "Blue River"
-- from blue-river.co.uk), which a person who typed a name almost never writes letter for letter.
UPDATE "organizations"
SET "name_made_up" = true
WHERE "name" ~* '^\s*(my workspace|.+[''’]s workspace)\s*$'
   OR "name" = initcap(replace(split_part(split_part(lower("email"), '@', 2), '.', 1), '-', ' '));
