-- What is still open is the check-in's account, read when served (the 21 December demo run, E). The report's own still-open list has had
-- no writer since then, and a list kept from before still said a cleared wait was open (fix round 27, D-20-R27-01), so it goes.
ALTER TABLE "reports" DROP COLUMN "still_open";
