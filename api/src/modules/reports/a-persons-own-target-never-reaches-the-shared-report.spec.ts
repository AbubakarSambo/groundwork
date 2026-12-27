import { ReportsService } from './reports.service';
import { THE_PICTURE_SCHEMA } from './the-picture-in-plain-sentences';
import { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } from './the-judgement-over-the-answers';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A PERSON'S OWN TARGET NEVER REACHES THE REPORT EVERYBODY READS, WHERE EACH PERSON SEES ONLY THEIR OWN (D-02-R4-01, retest 11).
 *
 * D2U2 Kitengela yard, whoSeesTargets THEIR_OWN. The report's opening said "no container stuffing count reported" and "You should also
 * report how many containers have been stuffed and sealed", beside 60 of 60 on Achieng's board. The writer had been handed Hamid's facts
 * with "A NUMBER SET FOR THEM THEY HAVE NEVER MENTIONED: Containers stuffed and sealed - 60", while his counts are Achieng's and his to
 * read. Under THEIR_OWN, his target is not in the shared picture at all, so the writer neither states it nor says it was never reported.
 * Read as Achieng (the lead), Hamid and Musa. Where everybody sees the targets, it is still handed over.
 */
const PARTICIPANTS = [
  { id: 'pid-achieng', partyType: 'INITIATOR', createdAt: new Date('2027-01-04'), userId: 'uid-achieng', email: 'a@yard.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Achieng', lastName: 'Oduya', email: 'a@yard.test' } },
  { id: 'pid-hamid', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-04'), userId: 'uid-hamid', email: 'h@yard.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Hamid', lastName: 'Qureshi', email: 'h@yard.test' } },
  { id: 'pid-musa', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-04'), userId: 'uid-musa', email: 'm@yard.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Musa', lastName: 'Kiprono', email: 'm@yard.test' } },
];
const SAID_ON = new Date('2027-01-15T09:00:00Z');
const RECORD_ROWS = [
  { id: 'r1', participantId: 'pid-hamid', participant: { id: 'pid-hamid' }, checkIn: { sessionNumber: 2, completedAt: SAID_ON }, type: 'PROGRESS', text: 'The second crane is back in service at the yard.', disputedAt: null, saidWordForWord: true, createdAt: SAID_ON },
  { id: 'r2', participantId: 'pid-musa', participant: { id: 'pid-musa' }, checkIn: { sessionNumber: 2, completedAt: SAID_ON }, type: 'PROGRESS', text: 'The insurer promised the certificate by Tuesday.', disputedAt: null, saidWordForWord: true, createdAt: SAID_ON },
];
const OBJECTIVES = [
  { id: 'o-hamid', name: 'Containers stuffed and sealed at Kitengela', target: 60, count: 60, ownerParticipantId: 'pid-hamid', setByParticipantId: 'pid-achieng', isADecisionAboutAPerson: false, sortOrder: 0 },
  { id: 'o-team', name: 'Yard overtime in dollars a week', target: 900, count: 730, ownerParticipantId: null, setByParticipantId: 'pid-achieng', isADecisionAboutAPerson: false, sortOrder: 1 },
];
const THE_UNTRUE_OPENING = 'No container stuffing count reported. You should also report how many containers have been stuffed and sealed.';

function harness(whoSeesTargets: 'THEIR_OWN' | 'EVERYBODY') {
  const upserts: any[] = [];
  const asked: { schema: any; content: string }[] = [];
  const any = () => jest.fn(async () => [] as any[]);
  const prisma: any = new Proxy({
    groundBaseline: { findFirst: jest.fn(async () => null) },
    personObjective: { findMany: any() },
    groundObjective: { findMany: jest.fn(async (args: any) => OBJECTIVES.filter((o) => !(args?.where?.ownerParticipantId === null && o.ownerParticipantId)).map((o) => ({ ...o }))) },
    ground: {
      findUnique: jest.fn(async () => ({
        id: 'g-yard', initiatorId: 'uid-achieng', organizationId: 'o1', scenario: 'TEAM_UPDATES', label: 'Kitengela yard', cadence: 'WEEKLY',
        brief: 'The Kitengela yard team is tracking container stuffing, insurance renewal and yard overtime through 26 March.',
        /* As D2U2 was set up: the shared writer reads what the lead asked for, Hamid's count among it (retest 12). */
        whatACompleteAnswerHolds: [{ id: 'containers-stuffed', asks: 'How many containers have been stuffed and sealed at Kitengela so far?', shape: 'COUNT', askedOf: 'Hamid Qureshi' }], peopleWorkTogether: true, whoSeesTargets, participants: PARTICIPANTS, leadContextNotes: [],
      })),
      update: jest.fn(async () => ({})),
    },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'o1' })) },
    groundParticipant: {
      findMany: jest.fn(async (args: any) => (args?.select?.checkIns
        ? PARTICIPANTS.map((p) => ({ ...p, checkIns: p.id === 'pid-achieng' ? [] : [{ status: 'COMPLETED', sessionNumber: 2, closedReason: null, turns: [{ id: `t-${p.id}`, role: 'PERSON', content: 'done' }] }] }))
        : PARTICIPANTS)),
      findFirst: jest.fn(async () => null),
    },
    recordEntry: {
      findMany: jest.fn(async () => RECORD_ROWS),
      count: jest.fn(async () => RECORD_ROWS.length),
    },
    workItem: { findMany: jest.fn(async () => [{ id: 'w-ins', kind: 'office item', name: 'Yard insurance certificate', stage: 'In progress', dueAt: null, fields: {}, ownerParticipantId: 'pid-musa', sourceEntryId: null }]) },
    checkIn: {
      count: jest.fn(async () => 2),
      findMany: jest.fn(async () => RECORD_ROWS.map((r) => ({ participantId: r.participantId, sessionNumber: 2, status: 'COMPLETED', turns: [] }))),
      findFirst: jest.fn(async () => ({ specificityDimensions: null, sessionNumber: 2 })),
      aggregate: jest.fn(async () => ({ _max: { sessionNumber: 2 } })),
    },
    groundDocument: { count: jest.fn(async () => 0), groupBy: any(), findMany: any() },
    adminProfile: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    report: {
      findUnique: jest.fn(async () => null),
      upsert: jest.fn(async (a: any) => { upserts.push(a); return { id: 'r1', groundId: 'g-yard', ...a.create }; }),
      update: jest.fn(async () => ({})),
    },
  } as any, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      target[prop] = new Proxy({}, {
        get: (_t, method: string) => (method === 'count' ? jest.fn(async () => 0) : /^find(First|Unique)$/.test(method) ? jest.fn(async () => null) : jest.fn(async () => [])),
      });
      return target[prop];
    },
  });

  /* The stand-in writer does what the real one did: handed a number set for somebody that they never said, it says it was never reported;
     and (retest 12) seeing the container work with no count, and not told a count is on the record, it says nobody reported one. */
  const anthropic: any = aModelWhoseCheckFindsNothing({
    respond: jest.fn(async (_s: string, h: any[]) => String(h?.[0]?.content ?? '')),
    extract: jest.fn(async (_system: string, history: any[], schema: any) => {
      const content = String(history?.[0]?.content ?? '');
      asked.push({ schema, content });
      const handedHisTarget = /NEVER MENTIONED|Containers stuffed and sealed at Kitengela/.test(content);
      const seesTheWorkWithNoCount = /container/i.test(content) && !/ALSO ON THE RECORD, AND NOT FOR THIS PICTURE/.test(content);
      if (schema === THE_PICTURE_SCHEMA) {
        return { opening: handedHisTarget || (schema === THE_PICTURE_SCHEMA && seesTheWorkWithNoCount && whoSeesTargets === 'THEIR_OWN') ? THE_UNTRUE_OPENING : 'The insurer promised the certificate by Tuesday.', perPerson: [{ participantId: 'pid-musa', text: 'Participant B said the insurer promised the certificate by Tuesday.', headline: null }] };
      }
      if (schema === THE_ROOM_JUDGEMENT_SCHEMA || schema === THE_JUDGEMENT_SCHEMA) {
        return { theGap: '', whatTheNumbersSay: [], whatToDo: [], whatThisCannotTellYou: [], whatWeFailedToAsk: [] };
      }
      return { sharedPicture: 'The second crane is back in service.', agreements: [], divergences: [], centralQuestion: null };
    }),
  });

  const service = new ReportsService(prisma, { getActive: jest.fn(async () => ({ id: 'pv1', content: 'synthesize this.' })) } as any, anthropic, {} as any, {} as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  return { service, upserts, asked };
}

function everyString(v: any, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => everyString(x, out));
  else if (v && typeof v === 'object' && !(v instanceof Date)) Object.entries(v).forEach(([k, x]) => { if (k !== 'label') everyString(x, out); });
  return out;
}

describe('a person’s own target never reaches the report everybody reads, where each sees only their own (D-02-R4-01)', () => {
  let h: ReturnType<typeof harness>;
  let served: Record<'achieng' | 'hamid' | 'musa', string>;

  beforeAll(async () => {
    h = harness('THEIR_OWN');
    await h.service.synthesize('g-yard');
    const stored = h.upserts[0].create;
    const ground = { scenario: 'TEAM_UPDATES', peersVisibleToEachOther: true, participants: PARTICIPANTS, report: { ...stored, sharedAs: null } };
    served = {
      achieng: everyString(h.service.theReportAsItWasShared(ground, 'pid-achieng', true)).join('\n'),
      hamid: everyString(h.service.theReportAsItWasShared(ground, 'pid-hamid', false)).join('\n'),
      musa: everyString(h.service.theReportAsItWasShared(ground, 'pid-musa', false)).join('\n'),
    };
  });

  it('neither writer is handed Hamid’s 60, as a number of his or as one he never mentioned; the team’s overtime target still goes', () => {
    const picture = h.asked.find((a) => a.schema === THE_PICTURE_SCHEMA)!;
    const synthesis = h.asked.find((a) => a.content.includes('PARTY ROSTER'))!;
    for (const a of [picture, synthesis]) {
      expect(a.content).not.toContain('NEVER MENTIONED');
      expect(a.content).not.toContain('Containers stuffed and sealed at Kitengela');
    }
    expect(picture.content).toContain('Yard overtime in dollars a week');
  });

  it('the picture is told a count of somebody\'s own came in, with no name, figure or holder, so it never calls it missing (retest 12)', () => {
    const picture = h.asked.find((a) => a.schema === THE_PICTURE_SCHEMA)!;
    expect(picture.content).toContain('ALSO ON THE RECORD, AND NOT FOR THIS PICTURE. One count has come in on targets that are each set for one person, and only that person and the lead may read them. They are reported. So in this picture never write that any count was not reported, not given or is missing, and never give, guess or describe those counts, what they are about, or whose they are.');
    expect(picture.content).not.toMatch(/\b60\b/);
    /* It reads the container work in the brief, so without that sentence the stand-in says nobody reported a count, as the real writer did. */
    expect(picture.content).toContain('How many containers have been stuffed and sealed at Kitengela so far?');
  });

  it('Achieng, Hamid and Musa each read an opening that never says the container count was not reported', () => {
    for (const reads of Object.values(served)) {
      expect(reads).toContain('The insurer promised the certificate by Tuesday.');
      expect(reads).not.toMatch(/no container stuffing count reported|how many containers have been stuffed/i);
    }
  });

  it('where everybody sees the targets, Hamid’s target is still handed to the writer', async () => {
    const open = harness('EVERYBODY');
    await open.service.synthesize('g-yard');
    const picture = open.asked.find((a) => a.schema === THE_PICTURE_SCHEMA)!;
    expect(picture.content).toContain('Containers stuffed and sealed at Kitengela');
  });
});
