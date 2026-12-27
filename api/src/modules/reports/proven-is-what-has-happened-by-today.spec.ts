import { theRoom, theRoomJudgementTemplate, THE_JUDGEMENT_ROOM_KEY } from './the-judgement-over-the-answers';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import { aDaySaidInFull } from '../board/a-day-said-in-full';

/**
 * PROVEN IS WHAT HAS HAPPENED BY TODAY (fix round 28, BE: D-12-R28-02).
 *
 * Retest 28, Friday 22 January 2027. Lilian's S3-12 report said "The Saturday 23 January banking session is proven by the signed training
 * attendance register on the record". The register, sent on 16 January, shows the session set for the 23rd; it had not happened. The judgement
 * was never told which day it is, and nothing said a document proves only what had happened by then. It is now given the day it is written,
 * at the top of the room, and told that something a document names for a later day is a plan, not proof.
 */
const PARTICIPANT_C = {
  who: 'Participant C', isLead: false, role: null, finding: null, patterns: [], openCommitments: [],
  record: ['    on Sunday 17 January: "the second group is booked for banking training on Saturday 23 January if the bank sends an agent till officer" (their word)'],
} as any;

describe("the judgement over Lilian's S3-12 check-in, written on Friday 22 January", () => {
  it('is handed the day it is written, at the top of the room', () => {
    const room = theRoom([PARTICIPANT_C], [], 4, '', aDaySaidInFull(new Date('2027-01-22T05:00:00Z')));
    console.log(`WHAT THE JUDGEMENT IS HANDED\n${room}`);
    expect(room.split('\n')[0]).toBe('Today is Friday 22 January 2027.');
  });

  it('is told that a session a document sets for a later day is planned, never proven', () => {
    const rule = theRoomJudgementTemplate().split('\n').find((l) => l.startsWith('PROVEN IS SOMETHING THAT HAS ALREADY HAPPENED BY TODAY'));
    expect(rule).toContain('say it is planned, never that it is proven or done');
  });

  it('the words that run are the new ones: the room judgement is seeded on start from the same template', () => {
    expect(SEED_PROMPTS.find((p) => p.key === THE_JUDGEMENT_ROOM_KEY)?.content).toContain('PROVEN IS SOMETHING THAT HAS ALREADY HAPPENED BY TODAY');
  });
});
