import { ConversationService } from './conversation.service';
import { anAssessmentHolding } from './an-assessment-for-a-spec';

/**
 * WHAT A REPLACED LINE STILL HOLDS STAYS ON THE RECORD (the 21 December demo run, recording 10, F2). Tunde said on 4 January that the two
 * containers of spare parts reached Apapa Port on 23 December, cannot be cleared until the ministry approves the IDEC, and go on demurrage
 * from 8 January. On 5 January he said the ministry approved the IDEC. The read replaced the 4 January line with a correction that keeps
 * every part of it that still holds, but that line was checked only against what he typed on 5 January, so it was dropped while the old
 * line was still stamped replaced. The board's next reading of the check-in had no line about the containers, and their item, with the
 * only demurrage day on record, was deleted. The words of the line it replaces are his words too, and a later read, which is no longer
 * given the replaced line, never takes the correction's line away.
 */
const TYPED = ['The ministry approved the IDEC for the sugar refinery spare parts today. It is worth ₦185,000,000.'];
const THE_CONTAINERS = 'The two 40-foot containers of sugar refinery spare parts arrived at Apapa Port on the 23rd of December. They cannot be cleared until the ministry approves the IDEC for the spare parts. The free storage days end on the 7th of January, so demurrage starts on the 8th of January.';
/* The correction the real model gave on these lines (read 2 of 3, 25 December 2026). */
const SHOULD_SAY = 'The ministry has approved the IDEC for the two 40-foot containers of sugar refinery spare parts that arrived at Apapa Port on 23 December, allowing them to be cleared before demurrage starts on 8 January.';

function theWriter(onThisCheckIn: { id: string; text: string }[] = []) {
  const stored: any[] = [];
  const stamped: string[] = [];
  const deleted: string[] = [];
  const svc = Object.create(ConversationService.prototype) as any;
  svc.logger = { log: () => undefined, warn: () => undefined };
  svc.prisma = {
    conversationTurn: { findMany: async () => TYPED.map((content, i) => ({ id: `t${i + 1}`, role: 'PERSON', content })) },
    recordEntry: {
      findMany: async ({ where }: any) => (where?.id?.in?.includes('line-containers') && where.participantId === 'p-tunde' ? [{ text: THE_CONTAINERS }]
        : where?.checkInId === 'ci-tunde-2' ? onThisCheckIn.map((l) => ({ ...l, type: 'PROGRESS', standing: 'said' })) : []),
      deleteMany: async ({ where }: any) => { deleted.push(...(where?.id?.in ?? [])); return { count: 0 }; },
      createMany: async ({ data }: any) => { stored.push(...data); return { count: data.length }; },
      updateMany: async ({ where, data }: any) => { if (data?.replacedAt) stamped.push(...(where?.id?.in ?? [])); return { count: 1 }; },
    },
  };
  return { svc, stored, stamped, deleted };
}

describe('a correction keeps what the line it replaces still holds', () => {
  it('the containers, their arrival and their demurrage day reach the record with the approval, and the old line is replaced', async () => {
    const { svc, stored, stamped } = theWriter();
    const a: any = anAssessmentHolding();
    a.claims = [{ id: 'r1.claims.0', words: TYPED[0], from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }];
    a.corrections = [{ id: 'r1.corrections.0', words: TYPED[0], shouldSay: SHOULD_SAY, from: [1], backed: false, replacesLines: ['line-containers'], whoMaySee: 'the people in this check-in', saidWordForWord: false }];
    await svc.writeTheRecordFromTheAssessment({ id: 'ci-tunde-2', participantId: 'p-tunde', groundId: 'g-federal' }, a);
    expect(stored.map((r) => r.text)).toEqual([TYPED[0], SHOULD_SAY]);
    expect(stamped).toEqual(['line-containers']);
  });

  it('and a later read of the check-in, no longer given the line it replaced, leaves the correction\'s line where it is', async () => {
    const { svc, stored, deleted } = theWriter([{ id: 'line-approved', text: TYPED[0] }, { id: 'line-carried', text: SHOULD_SAY }, { id: 'line-dropped', text: 'The ministry approved it.' }]);
    const a: any = anAssessmentHolding();
    a.claims = [{ id: 'r1.claims.0', words: TYPED[0], from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }];
    await svc.writeTheRecordFromTheAssessment({ id: 'ci-tunde-2', participantId: 'p-tunde', groundId: 'g-federal' }, a);
    expect(stored).toEqual([]);
    /* A line of this read's own words it no longer holds still goes, as before. */
    expect(deleted).toEqual(['line-dropped']);
  });

  it('a line that is nobody\'s words is still left out: only the line it replaces vouches for it', async () => {
    const { svc, stored } = theWriter();
    const a: any = anAssessmentHolding();
    a.corrections = [{ id: 'r1.corrections.0', words: TYPED[0], shouldSay: 'The warehouse in Kano was flooded and the forklift is broken.', from: [1], backed: false, replacesLines: ['line-containers'], whoMaySee: 'the people in this check-in', saidWordForWord: false }];
    await svc.writeTheRecordFromTheAssessment({ id: 'ci-tunde-2', participantId: 'p-tunde', groundId: 'g-federal' }, a);
    expect(stored.map((r) => r.text)).toEqual([]);
  });
});
