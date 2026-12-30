-- A wait keeps the line that ended it, so what came of it can be said. Additive; waits that ended before keep none.
ALTER TABLE "ground_dependencies" ADD COLUMN "ended_by_line_id" TEXT;
