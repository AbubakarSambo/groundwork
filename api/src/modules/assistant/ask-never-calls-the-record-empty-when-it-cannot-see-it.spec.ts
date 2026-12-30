import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { answerFromTheDocuments, whatTheyMayNotRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT, NO_DOCUMENTS_TO_READ } from './a-question-is-answered-from-the-documents';

/**
 * R9-20 (channels month, run 9). Zawadi Achieng works in finance at Kijani and at Tumaini. On Friday 29 January 2027 she asked on WhatsApp
 * "How much did we pay the courier last time?". The question went to Tumaini, and she read "You asked how much you paid the courier last
 * time, and there is nothing in the record about any courier payment."
 *
 * What Ask read (the log): six blocks, none of them holding the courier. Tumaini has no check-ins. The KES 11,850 courier of 13 January is in
 * the billing expenditure Halima emailed, kept as the organisation's history for whoever sent it, the leads and the admins. Zawadi is a member,
 * so under that rule she may not read it, and nothing told the model the document existed. The record was not empty: she could not see it.
 *
 * Who may read it is unchanged (a change to who reads the leads' documents is Hafsah's). What changes is that Ask is told such documents
 * exist, who may share them and the earliest day they are about, and never says the record is empty when it only could not see it.
 */
const TUMAINI = 'org-tumaini';
const BILLING: { forEveryone: boolean; addedByUserId: string | null; periodFrom: Date; createdAt: Date } = { forEveryone: false, addedByUserId: null, periodFrom: new Date('2027-01-11T00:00:00Z'), createdAt: new Date('2027-01-13T06:30:27Z') };

function tumaini(role: 'MEMBER' | 'ADMIN', kept = [BILLING]) {
  return {
    ground: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    deskDocument: { findMany: jest.fn(async () => kept) },
    organizationMembership: {
      findUnique: jest.fn(async () => ({ role })),
      findMany: jest.fn(async () => [{ user: { firstName: 'Amani', lastName: 'Wekesa' } }]),
    },
  } as any;
}

describe('Ask never says the record is empty when it only cannot see it (R9-20)', () => {
  it('Zawadi is told there are documents kept for the leads, who may share them, and from when; nothing of what is in them', async () => {
    const block = await whatTheyMayNotRead(tumaini('MEMBER'), { organizationId: TUMAINI, userId: 'u-zawadi' });
    console.log(`WHAT THE MODEL IS TOLD ZAWADI MAY NOT READ\n${block?.content}`);
    expect(block?.content).toMatch(/^There are documents sent to the organisation that are kept for its leads, so nothing in them is yours to read\. Amani Wekesa may share them\. The earliest of them is about Monday 11 January( 2027)?, so nothing from before that day is in them\.$/);
    expect(block?.content).not.toMatch(/11,850|courier|billing|Halima/i);
  });

  it('Amani, who may read them, is told nothing is out of his reach', async () => {
    expect(await whatTheyMayNotRead(tumaini('ADMIN'), { organizationId: TUMAINI, userId: 'u-amani' })).toBeNull();
  });

  it('a document Zawadi sent herself is hers to read, so it is not counted against her', async () => {
    const hers = { ...BILLING, addedByUserId: 'u-zawadi' };
    expect(await whatTheyMayNotRead(tumaini('MEMBER', [hers]), { organizationId: TUMAINI, userId: 'u-zawadi' })).toBeNull();
  });

  it('with nothing she may open, she is still not told there is nothing: the model reads what is out of her reach and says who would know', async () => {
    const given: string[] = [];
    const engine = {
      extract: jest.fn(async (_system: string, history: any[], tool?: any) => {
        if (isTheCheck(tool)) return NOTHING_FOUND;
        given.push(String(history[0]?.content ?? ''));
        return { found: false, whyNot: 'I can\'t find a courier payment in what has been sent here. Amani would know.' };
      }),
    };
    const reads = await answerFromTheDocuments({ prisma: tumaini('MEMBER'), engine }, { organizationId: TUMAINI, userId: 'u-zawadi', question: 'How much did we pay the courier last time?' });
    console.log(`WHAT ZAWADI READS\n${reads}`);
    expect(reads).not.toBe(NO_DOCUMENTS_TO_READ);
    expect(given[0]).toContain('DOCUMENT "WHAT YOU MAY NOT READ"');
    expect(given[0]).toContain('kept for its leads');
    expect(reads).toBe('I can\'t find a courier payment in what has been sent here. Amani would know.');
  });

  /* CHANGED for R11-15 (run 11): Zawadi read "A courier payment may be in documents kept for the leads, so I can't share it with you; ask
     Amani.", a guess that something hidden exists and a privacy note, both banned. Who may read what is unchanged (the tests above). */
  it('the model is told never to call it empty, and never to mention what is kept from her: only who would know', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('never say it is not on record or that there is nothing about it');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('never mention those check-ins or documents, that something may be kept from them, or that you can\'t share it');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toMatch(/so I can't share it with you|kept for the leads, so/);
  });
});
