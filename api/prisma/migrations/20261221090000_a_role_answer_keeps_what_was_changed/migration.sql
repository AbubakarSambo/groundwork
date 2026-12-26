-- Each change a person made to an earlier answer of the role interview, kept with the answers (D-16-R8-02).
ALTER TABLE "role_interview_answers" ADD COLUMN IF NOT EXISTS "corrections" JSONB;
