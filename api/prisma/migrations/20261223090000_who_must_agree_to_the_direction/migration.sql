-- D-07-05 (Hafsah, 19 December 2026: "whatever Thandiwe decides, ask her"). The person who sets the direction says who must agree.
-- When she said it. Null: nobody has said, so she is asked, and nobody is counted. Existing directions start unanswered, so she is asked once.
ALTER TABLE "direction_versions" ADD COLUMN "who_must_agree_set_at" TIMESTAMP(3);
