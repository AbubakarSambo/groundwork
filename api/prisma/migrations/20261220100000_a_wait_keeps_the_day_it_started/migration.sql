-- D-315A: the day a wait started, as the person said it.
ALTER TABLE "ground_dependencies" ADD COLUMN IF NOT EXISTS "waiting_since" DATE;
