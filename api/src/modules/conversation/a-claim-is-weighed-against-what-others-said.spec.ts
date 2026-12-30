/**
 * A CLAIM IS WEIGHED AGAINST WHAT THE OTHERS IN THE CHECK-IN SAID (Msingi rounds 5 to 7, R5-13; Hafsah, 6 December 2026, group H).
 *
 * Lerato said on 9 November "Kisumu stock count done and loaded into Ledgerline on Saturday." Imani said on 11 November "Kisumu report next
 * week, I am waiting for the count file from Lerato." Tobi's "Nakuru live 2 Nov." is what Kito said too. The read is now given the other
 * people's lines, as everybody in the check-in may read them, and marks each claim "agrees" or "says otherwise" with the id of the line.
 * The line itself is put on the claim from the record, never from the read, so the lead reads both lines in the words they were said.
 */
import { assessTheConversation } from './assess-the-conversation';
import { THE_ASSESSMENT_PROMPT } from './the-assessment';

const line = (participantId: string, first: string, text: string, more: Record<string, unknown> = {}) => ({
  participantId, text, type: 'PROGRESS', standing: 'said', aboutParticipantId: null, createdAt: new Date('2026-11-11T09:00:00Z'), saidWordForWord: true,
  participant: { nameGiven: null, user: { firstName: first, lastName: first === 'Imani' ? 'Otieno' : 'Dube' } }, ...more,
});
const THE_RECORD = [
  line('p-kito', 'Kito', 'Nakuru is live on Ledgerline since Monday.'),
  line('p-imani', 'Imani', 'Kisumu report next week, I am waiting for the count file from Lerato.'),
  /* What nobody else in the check-in may read never reaches Lerato's read. */
  line('p-baraka', 'Baraka', 'Imani is slow with her reports.', { aboutParticipantId: 'p-imani' }),
  line('p-kito', 'Kito', 'Nakuru sold 900 crates yesterday.', { standing: 'cannot be true' }),
  line('p-kito', 'Kito', 'My own aim is 40 crates a day.', { type: 'SUCCESS_DEFINITION' }),
];

function leratosRead(answer: any) {
  const given: string[] = [];
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci-l', groundId: 'g', participantId: 'p-lerato', sessionNumber: 1, startedAt: new Date('2026-11-09T07:00:00Z'), completedAt: new Date('2026-11-09T08:00:00Z'), whatWeHave: null, sessionReport: null,
        turns: [{ id: 't1', role: 'PERSON', content: 'Kisumu stock count done and loaded into Ledgerline on Saturday.' }],
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Lerato', lastName: 'Nkosi', jobTitle: 'Operations' } }, ground: { label: 'Depot move to Ledgerline' },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: null })) },
    /* As the database answers: a line the query leaves out (theLinesThisReaderMayRead, in the query itself) is not there. */
    recordEntry: { findMany: jest.fn(async ({ where }: any) => THE_RECORD.filter((l: any) => (typeof where?.participantId === 'string' ? l.participantId === where.participantId : l.participantId !== where?.participantId?.not) && !(where?.NOT ?? []).some((n: any) =>
      (n.standing && l.standing === n.standing.equals) || (n.aboutParticipantId && l.aboutParticipantId) || (n.type && l.type === n.type)))) },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
  const anthropic = { extract: jest.fn(async (_s: string, h: any[], tool?: any) => { if (tool?.name === 'record_what_is_said_against_the_lead') return { aboutTheLead: [] }; given.push(h[0].content); return answer; }) };
  return assessTheConversation({ prisma, anthropic: anthropic as any }, 'ci-l', { howItEnded: 'finished by the person', closedAt: new Date('2026-11-09T08:00:00Z') })
    .then((a) => ({ given: given[0], assessment: a as any }));
}

const theClaim = (more: Record<string, unknown>) => ({ summary: '', claims: [{ claim: 'The Kisumu count is done and loaded.', words: 'Kisumu stock count done and loaded into Ledgerline on Saturday.', from: [1], proof: 'said', needsProof: true, proofAsked: false, ...more }] });

describe('Lerato\'s read is given what the others in the check-in said', () => {
  it('as everybody in the check-in may read it, each line with an id', async () => {
    const { given } = await leratosRead({ summary: '', nothingToRecord: [1] });
    expect(given).toContain('[o1] Kito Dube, 2026-11-11: Nakuru is live on Ledgerline since Monday.');
    expect(given).toContain('[o2] Imani Otieno, 2026-11-11: Kisumu report next week, I am waiting for the count file from Lerato.');
    /* A line about somebody, one that cannot be true as said, and a person's own aim are not anybody else's to read. */
    expect(given).not.toContain('Imani is slow');
    expect(given).not.toContain('900 crates');
    expect(given).not.toContain('40 crates');
  });

  it('and the prompt says another person\'s word is never proof, and neither mark says who is right', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('another person\'s word is never proof');
    expect(THE_ASSESSMENT_PROMPT).toContain('"says otherwise"');
    expect(THE_ASSESSMENT_PROMPT).toContain('neither mark says who is right');
    expect(THE_ASSESSMENT_PROMPT).not.toMatch(/a number someone else confirmed|"contradicts"|"confirms"/);
  });
});

describe('the line that says otherwise is put on her claim from the record', () => {
  it('Imani\'s own words, her name and her day, whatever the read wrote', async () => {
    const { assessment } = await leratosRead(theClaim({ theRecord: 'says otherwise', otherLine: 'o2' }));
    expect(assessment.claims[0].theRecord).toBe('says otherwise');
    expect(assessment.claims[0].otherLine).toEqual({ who: 'Imani Otieno', on: '2026-11-11', words: 'Kisumu report next week, I am waiting for the count file from Lerato.', saidWordForWord: true });
  });

  /* Changed 26 December (fix round 29, CB): the model's sentence about the line was kept beside a line typed word for word too, and the
     one-item check read that sentence instead of the line. It is kept now only where the line's own words cannot be said as theirs. */
  it('what the line says, as the model wrote it in the third person, goes with it only where the line is not their words as typed', async () => {
    const { assessment } = await leratosRead(theClaim({ theRecord: 'says otherwise', otherLine: 'o2', otherLineSays: 'the count file has not arrived from Lerato yet' }));
    expect(assessment.claims[0].otherLine).toEqual({ who: 'Imani Otieno', on: '2026-11-11', words: 'Kisumu report next week, I am waiting for the count file from Lerato.', saidWordForWord: true });
  });

  it('a mark that names no line on the record is not kept', async () => {
    const { assessment } = await leratosRead(theClaim({ theRecord: 'says otherwise', otherLine: 'o9' }));
    expect(assessment.claims[0].theRecord).toBeUndefined();
    expect(assessment.claims[0].otherLine).toBeUndefined();
  });
});

/*
 * THE WEIGHING FOLLOWS THE NEW LINE (group H follow-up). Lerato was read on 9 November, before Imani said she was still waiting for the
 * count file. Imani's read, on 11 November, is given Lerato's line and weighs Imani's own claim against it; two lines go against each other
 * both ways round, so the same mark is put on Lerato's claim then, with Imani's words, and Lerato's record across time is read again,
 * without Lerato speaking, without a second read and without a second list (one list since 6 December: the request had grown past its
 * limit).
 */
describe('Imani\'s read weighs Lerato\'s claim, which was read before Imani spoke', () => {
  const THE_KISUMU_COUNT = 'Kisumu stock count done and loaded into Ledgerline on Saturday.';
  const leratos = {
    kind: 'assessment', version: 1, about: { checkInId: 'ci-l', groundId: 'g', participantId: 'p-lerato', who: 'Lerato Nkosi', isTheLead: false, sessionNumber: 1, howItEnded: 'finished by the person' },
    messages: [{ n: 1, where: 'check-in', words: THE_KISUMU_COUNT }],
    claims: [{ id: 'r1.claims.0', claim: 'The Kisumu count is done and loaded.', words: THE_KISUMU_COUNT, from: [1], proof: 'said', needsProof: true, proofAsked: false, whoMaySee: 'the people in this check-in', saidWordForWord: true }],
  };

  function imanisRead(weighs: Record<string, unknown>) {
    const stored: Record<string, any> = { 'ci-l': { ...JSON.parse(JSON.stringify(leratos)) } };
    const prisma: any = {
      checkIn: {
        findUnique: jest.fn(async ({ where }: any) => (where.id === 'ci-i' ? {
          id: 'ci-i', groundId: 'g', participantId: 'p-imani', sessionNumber: 2, startedAt: new Date('2026-11-11T12:00:00Z'), completedAt: new Date('2026-11-12T00:31:00Z'), whatWeHave: null, sessionReport: null,
          turns: [{ id: 't1', role: 'PERSON', content: 'Kisumu report next week, I am waiting for the count file from Lerato.' }],
          participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Imani', lastName: 'Hassan', jobTitle: 'Finance' } }, ground: { label: 'Depot move to Ledgerline' },
        } : { sessionReport: stored[where.id] ?? null })),
        findMany: jest.fn(async ({ where }: any) => (where.participantId === 'p-lerato' ? [{ id: 'ci-l', sessionNumber: 1, completedAt: new Date('2026-11-09T08:00:00Z'), sessionReport: stored['ci-l'] }] : [])),
        update: jest.fn(async ({ where, data }: any) => { stored[where.id] = data.sessionReport; return {}; }),
      },
      ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: null })) },
      recordEntry: { findMany: jest.fn(async () => [{ ...line('p-lerato', 'Lerato', THE_KISUMU_COUNT), checkInId: 'ci-l', createdAt: new Date('2026-11-09T07:40:00Z'), participant: { nameGiven: null, user: { firstName: 'Lerato', lastName: 'Nkosi' } } }]) },
      groundObjective: { findMany: jest.fn(async () => []) },
      groundParticipant: { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null) },
      groundDocument: { findMany: jest.fn(async () => []) },
    };
    const anthropic = { extract: jest.fn(async (_s: string, _h: any[], tool?: any) => (tool?.name === 'record_what_is_said_against_the_lead' ? { aboutTheLead: [] } : { summary: '', claims: [{ claim: 'Imani is still waiting for the count file.', words: 'I am waiting for the count file from Lerato', from: [1], proof: 'said', whatItIs: 'nothing proof could show', ...weighs }] })) };
    return assessTheConversation({ prisma, anthropic: anthropic as any }, 'ci-i', { howItEnded: 'finished by the person', closedAt: new Date('2026-11-12T00:31:00Z') }).then(() => stored['ci-l']);
  }

  it('her words are put on Lerato\'s claim as saying otherwise, and Lerato\'s record across time is read again', async () => {
    const lerato = await imanisRead({ otherLine: 'o1', theRecord: 'says otherwise' });
    expect(lerato.claims[0].theRecord).toBe('says otherwise');
    expect(lerato.claims[0].otherLine).toEqual({ who: 'Imani Hassan', on: '2026-11-12', words: 'I am waiting for the count file from Lerato', saidWordForWord: true });
    expect(lerato.acrossTime.patterns.find((p: any) => p.key === 'claims-rarely-proved').instances[0].saidOtherwise.who).toBe('Imani Hassan');
  });

  it('a weighing that names no line on the record changes nothing', async () => {
    const lerato = await imanisRead({ otherLine: 'o7', theRecord: 'says otherwise' });
    expect(lerato.claims[0].theRecord).toBeUndefined();
    expect(lerato.acrossTime).toBeUndefined();
  });
});

describe('what a claim is, asked once and read back as the two marks every reader reads', () => {
  it.each([
    ['their own work done', true, true],
    ['something else proof could show', true, false],
    ['nothing proof could show', false, false],
  ])('"%s" is needsProof %p and isWork %p', async (whatItIs, needsProof, isWork) => {
    const { assessment } = await leratosRead({ summary: '', claims: [{ claim: 'x', words: 'Kisumu stock count done and loaded into Ledgerline on Saturday.', from: [1], proof: 'said', whatItIs }] });
    expect(assessment.claims[0]).toMatchObject({ needsProof, isWork });
    expect(assessment.claims[0].whatItIs).toBeUndefined();
  });
});
