-- How one of a stock item is said after "1" ("shredder", "box of A4 printer paper"), so a count of one reads right.
ALTER TABLE "stock_items" ADD COLUMN "one_said" VARCHAR(160);
