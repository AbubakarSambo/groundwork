-- A move of stock that was corrected says the right amount, and keeps what was first said.
ALTER TABLE "stock_moves" ADD COLUMN "corrected_from" INTEGER;
