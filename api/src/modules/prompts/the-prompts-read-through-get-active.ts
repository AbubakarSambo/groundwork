/**
 * THE PROMPTS READ THROUGH getActive THAT NOTHING SEEDED (20-day run, day 01, D-042).
 *
 * Each of these reads a stored version if one exists and otherwise runs the words in the code, but nothing stored the first one, so on a
 * clean install there was no row: /prompts could not show it, an admin could not override it, and what it wrote could not record which
 * version ran (`ask.read-an-arrangement` and twelve more, found by the day 01 prompt check). Seeded on start with SEED_PROMPTS, from the
 * same constants the code uses when nothing is stored, so the file and the first stored version cannot differ.
 *
 * READ WHEN THE SEEDING RUNS, NOT WHEN THIS FILE LOADS. The assessment's words are built from prompt-library's own rules, and
 * prompt-library is what seeds; importing these at the top of prompt-library would load each half before the other had finished and
 * store "undefined" in the middle of the assessment. PromptsService.onModuleInit requires this after every module has loaded.
 *
 * Another key read through getActive is added here, as one more line, the same way.
 */
export function thePromptsReadThroughGetActive(): { key: string; content: string }[] {
  /* eslint-disable @typescript-eslint/no-var-requires */
  const arrangement = require('../assistant/an-arrangement-said-in-ask') as typeof import('../assistant/an-arrangement-said-in-ask');
  const correction = require('../assistant/a-correction-is-checked-like-a-claim') as typeof import('../assistant/a-correction-is-checked-like-a-claim');
  const correctionReply = require('../assistant/the-reply-to-a-correction') as typeof import('../assistant/the-reply-to-a-correction');
  const goal = require('../assistant/a-goal-changed-in-ask') as typeof import('../assistant/a-goal-changed-in-ask');
  const request = require('../assistant/a-request-read-by-the-model') as typeof import('../assistant/a-request-read-by-the-model');
  const understand = require('../assistant/ask-understands-with-the-model') as typeof import('../assistant/ask-understands-with-the-model');
  const assessment = require('../conversation/the-assessment') as typeof import('../conversation/the-assessment');
  const whoFor = require('../assistant/who-a-message-is-for') as typeof import('../assistant/who-a-message-is-for');
  const door = require('../assistant/what-a-message-means-at-the-door') as typeof import('../assistant/what-a-message-means-at-the-door');
  const books = require('../memory/pick-the-books') as typeof import('../memory/pick-the-books');
  const wait = require('../conversation/a-wait-is-over-from-what-it-means') as typeof import('../conversation/a-wait-is-over-from-what-it-means');
  const holidays = require('../assistant/a-leave-policy-set-up-by-talking') as typeof import('../assistant/a-leave-policy-set-up-by-talking');
  const setUp = require('../assistant/a-policy-read-into-the-set-up') as typeof import('../assistant/a-policy-read-into-the-set-up');
  const yearEnd = require('../year-end/the-year-end-narrative') as typeof import('../year-end/the-year-end-narrative');
  const outline = require('../reports-on-request/the-report-on-request') as typeof import('../reports-on-request/the-report-on-request');
  const writing = require('../reports-on-request/writing-the-report') as typeof import('../reports-on-request/writing-the-report');
  const meantForThem = require('../conversation/what-was-meant-for-them-only') as typeof import('../conversation/what-was-meant-for-them-only');
  const roleInterview = require('../assistant/the-role-interview') as typeof import('../assistant/the-role-interview');
  const guestAsks = require('../assistant/a-guest-asks-about-their-own-record') as typeof import('../assistant/a-guest-asks-about-their-own-record');
  const otherCheckIns = require('../conversation/what-is-about-their-other-check-ins') as typeof import('../conversation/what-is-about-their-other-check-ins');
  const hoursSaid = require('../suites/hours-said-in-their-check-ins') as typeof import('../suites/hours-said-in-their-check-ins');
  /* eslint-enable @typescript-eslint/no-var-requires */
  return [
    { key: arrangement.AN_ARRANGEMENT_PROMPT_KEY, content: arrangement.AN_ARRANGEMENT_PROMPT },
    { key: correction.CORRECTION_PROMPT_KEY, content: correction.CORRECTION_PROMPT },
    /* The reply to a correction, written after the writes from what they changed (D-02-R22-01). */
    { key: correctionReply.CORRECTION_REPLY_PROMPT_KEY, content: correctionReply.CORRECTION_REPLY_PROMPT },
    { key: goal.GOAL_CHANGE_PROMPT_KEY, content: goal.GOAL_CHANGE_PROMPT },
    { key: request.READ_THE_REQUEST_PROMPT_KEY, content: request.READ_THE_REQUEST_PROMPT },
    { key: understand.UNDERSTAND_PROMPT_KEY, content: understand.UNDERSTAND_PROMPT },
    { key: understand.TITLES_PROMPT_KEY, content: understand.TITLES_PROMPT },
    { key: assessment.ASSESSMENT_PROMPT_KEY, content: assessment.THE_ASSESSMENT_PROMPT },
    { key: whoFor.A_STEP_WAITING_PROMPT_KEY, content: whoFor.A_STEP_WAITING_PROMPT },
    { key: whoFor.A_SAY_BACK_WAITING_PROMPT_KEY, content: whoFor.A_SAY_BACK_WAITING_PROMPT },
    /* What a message on WhatsApp or by email means before anything else reads it: which organisation, which check-in, start, finish, not now. */
    { key: door.THE_DOOR_PROMPT_KEY, content: door.THE_DOOR_PROMPT },
    { key: books.PICK_THE_BOOKS_PROMPT_KEY, content: books.PICK_THE_BOOKS_PROMPT },
    { key: wait.WAIT_OVER_PROMPT_KEY, content: wait.WAIT_OVER_PROMPT },
    { key: holidays.DRAFT_THE_HOLIDAYS_PROMPT_KEY, content: holidays.DRAFT_THE_HOLIDAYS_PROMPT },
    { key: setUp.READ_INTO_THE_SET_UP_PROMPT_KEY, content: setUp.READ_INTO_THE_SET_UP_PROMPT },
    { key: yearEnd.YEAR_END_OUTCOMES_PROMPT_KEY, content: yearEnd.YEAR_END_OUTCOMES_PROMPT },
    /* A report asked for in Ask: the three steps that read how it should read (the-report-style.ts, D-045), so the frame's id on a report proves which words ran. */
    { key: outline.THE_OUTLINE_KEY, content: outline.THE_OUTLINE_PROMPT },
    { key: outline.READ_THEIR_WORDS_KEY, content: outline.READ_THEIR_WORDS_PROMPT },
    { key: writing.WRITE_A_SECTION_KEY, content: writing.WRITE_A_SECTION_PROMPT },
    { key: writing.FRAME_THE_REPORT_KEY, content: writing.FRAME_THE_REPORT_PROMPT },
    /* "That was meant for me only": which message sent into a check-in they take back (D-088). */
    { key: meantForThem.MEANT_FOR_THEM_ONLY_PROMPT_KEY, content: meantForThem.MEANT_FOR_THEM_ONLY_PROMPT },
    /* The role interview: what each message does in it, and what the person means (D-16-R6-02, D-16-R6-03). */
    { key: roleInterview.THE_INTERVIEW_PROMPT_KEY, content: roleInterview.THE_INTERVIEW_PROMPT },
    /* A guest's question the guest router cannot place, read from their own record (fix round 27, AC). */
    { key: guestAsks.A_GUEST_ASKS_PROMPT_KEY, content: guestAsks.A_GUEST_ASKS_PROMPT },
    /* Which parts of one answer are about another of their check-ins (the Busara brief: one conversation a week). */
    { key: otherCheckIns.THEIR_OTHER_CHECK_INS_PROMPT_KEY, content: otherCheckIns.THEIR_OTHER_CHECK_INS_PROMPT },
    /* The hours somebody said in their check-ins this week, for their own time sheet (the Busara brief, B3.5). */
    { key: hoursSaid.HOURS_SAID_PROMPT_KEY, content: hoursSaid.HOURS_SAID_PROMPT },
  ];
}
