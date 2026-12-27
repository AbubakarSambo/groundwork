/**
 * What a person can say about their own job, as a role signal's `part`: what their first check-in keeps about their job
 * (their-role-in-the-first-check-in.ts), and what the assessment's schema offers (the-assessment.ts).
 *
 * Its own file, with nothing imported, because both read it: kept in the-assessment.ts, the first check-in's role read imported the
 * assessment while the prompt library was still loading, and the assessment's instructions were built without the rules for aims and
 * waits (one-source audit, R3, 20 December).
 */
export const THE_PARTS_OF_A_JOB = ['the name of their job', 'what they are responsible for', 'what doing well looks like', 'who they depend on', 'what gets in their way'] as const;
