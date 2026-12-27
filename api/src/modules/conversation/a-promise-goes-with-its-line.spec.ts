import { theLineAPromiseCameFrom, thePromisesOfReplacedLinesGo } from './a-promise-goes-with-its-line';

/**
 * A PROMISE GOES WITH ITS LINE (fix plan 18, X3: D-02-R18-02). D2U2, Wairimu's check-in 12 and 13, as the bed stores them.
 */
const PROMISE_LINE = { id: '892acc15', type: 'COMMITMENT', text: "I'll send you Powerline's written explanation for the genset once they give it to me." };
const OTHER_LINE = { id: 'other', type: 'COMMITMENT', text: 'I will call the reefer engineer tomorrow.' };

describe('a promise keeps the line it was written from', () => {
  it("finds the line of the promise's own words", () => {
    expect(theLineAPromiseCameFrom([OTHER_LINE, PROMISE_LINE], { words: PROMISE_LINE.text, action: "I'll send you Powerline's written explanation for the genset" })).toBe('892acc15');
  });
  it('or the one promise line that holds its action', () => {
    expect(theLineAPromiseCameFrom([OTHER_LINE, PROMISE_LINE], { action: "I'll send you Powerline's written explanation for the genset" })).toBe('892acc15');
  });
  it('and none where it cannot tell which', () => {
    expect(theLineAPromiseCameFrom([OTHER_LINE, { ...PROMISE_LINE, id: 'twin' }, PROMISE_LINE], { action: "I'll send you Powerline's written explanation for the genset" })).toBeNull();
  });
});

describe('a promise still open whose line a later word replaced goes', () => {
  /* The line was replaced by "I've already sent you Powerline's explanation for the genset." */
  const LINES = [{ id: '892acc15', participantId: 'wairimu', replacedAt: new Date('2027-01-17T16:49:25Z') }, { id: 'other', participantId: 'wairimu', replacedAt: null }];
  let PROMISES: any[];
  const prisma: any = {
    recordEntry: { findMany: jest.fn(async ({ where }: any) => LINES.filter((l) => l.replacedAt && (!where.participantId || l.participantId === where.participantId))) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => PROMISES.filter((p) => p.status === where.status && where.recordEntryId.in.includes(p.recordEntryId) && (!where.participantId || p.participantId === where.participantId))),
      deleteMany: jest.fn(async ({ where }: any) => {
        const gone = PROMISES.filter((p) => p.status === where.status && where.recordEntryId.in.includes(p.recordEntryId) && (!where.participantId || p.participantId === where.participantId));
        PROMISES = PROMISES.filter((p) => !gone.includes(p));
        return { count: gone.length };
      }),
    },
  };
  beforeEach(() => {
    PROMISES = [
      { id: '36fb7dc3', participantId: 'wairimu', status: 'UNKNOWN', recordEntryId: '892acc15', text: "I'll send you Powerline's written explanation for the genset" },
      { id: 'kept', participantId: 'wairimu', status: 'DONE', recordEntryId: '892acc15', text: 'settled by her hand' },
      { id: 'open', participantId: 'wairimu', status: 'UNKNOWN', recordEntryId: 'other', text: 'I will call the reefer engineer tomorrow.' },
    ];
  });

  it('so the lead is never told she still has to send what she said she sent', async () => {
    expect(await thePromisesOfReplacedLinesGo(prisma, { participantId: 'wairimu' })).toEqual([{ id: '36fb7dc3', text: "I'll send you Powerline's written explanation for the genset" }]);
    expect(PROMISES.map((p) => p.id)).toEqual(['kept', 'open']);
  });
  it('and running it twice changes nothing', async () => {
    await thePromisesOfReplacedLinesGo(prisma, { participantId: 'wairimu' });
    expect(await thePromisesOfReplacedLinesGo(prisma, { participantId: 'wairimu' })).toEqual([]);
  });
});

describe('a promise still open whose line its person took back goes (retest 22, D-12-R22-04)', () => {
  /* Grace took back her burnt board and the fundi's 11,200 in Ask; her "Only on WhatsApp from him, I can forward it later." went with it. */
  const LINES = [
    { id: '5df93556', participantId: 'grace', replacedAt: null, disputedAt: new Date('2027-01-19T01:54:25Z'), aboutParticipantId: null },
    { id: 'about-her', participantId: 'lilian', replacedAt: null, disputedAt: new Date('2027-01-19T01:00:00Z'), aboutParticipantId: 'grace' },
  ];
  let PROMISES: any[];
  const matches = (l: any, c: any) => Object.entries(c).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'not' in v ? l[k] != null : l[k] === v));
  const prisma: any = {
    recordEntry: { findMany: jest.fn(async ({ where }: any) => LINES.filter((l) => where.OR.some((c: any) => matches(l, c)))) },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => PROMISES.filter((p) => p.status === where.status && where.recordEntryId.in.includes(p.recordEntryId) && (!where.groundId || p.groundId === where.groundId))),
      deleteMany: jest.fn(async ({ where }: any) => {
        const gone = PROMISES.filter((p) => p.status === where.status && where.recordEntryId.in.includes(p.recordEntryId) && (!where.groundId || p.groundId === where.groundId));
        PROMISES = PROMISES.filter((p) => !gone.includes(p));
        return { count: gone.length };
      }),
    },
  };
  beforeEach(() => {
    PROMISES = [
      { id: '1d3c5240', groundId: 'g-pump', status: 'UNKNOWN', recordEntryId: '5df93556', text: 'I can forward it later.' },
      { id: 'lead-line', groundId: 'g-pump', status: 'UNKNOWN', recordEntryId: 'about-her', text: 'Grace will call the fundi.' },
    ];
  });

  it('so Lilian is not told Grace still has to forward a quote Grace withdrew; a dispute about somebody else ends nothing', async () => {
    expect(await thePromisesOfReplacedLinesGo(prisma, { groundId: 'g-pump' })).toEqual([{ id: '1d3c5240', text: 'I can forward it later.' }]);
    expect(PROMISES.map((p) => p.id)).toEqual(['lead-line']);
  });
});
