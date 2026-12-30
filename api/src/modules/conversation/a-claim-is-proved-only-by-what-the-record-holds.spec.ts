/**
 * A CLAIM IS PROVED ONLY BY WHAT THE RECORD HOLDS (decided for the client, 15 December 2026: Groundwork trusts evidence, never typed words
 * about evidence). Wairimu typed "The customs system was down again on Thursday morning; notice attached." and nothing was uploaded; every
 * board, report and pattern read it as proved. Now the read is shown what the record holds under each message, and a claim stands proved
 * only where one of its messages holds a file, a link, or (for the lead) a document she gave. Somebody who did upload keeps their proof.
 */
import { assessTheConversation } from './assess-the-conversation';
import { THE_ASSESSMENT_PROMPT, theStandingOf, withProofOnlyWhereTheRecordHoldsIt } from './the-assessment';
import { theFactsIn } from './the-facts-on-record';

const ON = new Date('2026-12-21T15:00:00Z');
const at = (min: number) => new Date(ON.getTime() + min * 60_000);

function aRead(o: { said: string; files?: any[]; desk?: any[]; lead?: boolean; proof?: string; nextStarts?: Date }) {
  const given: string[] = [];
  const within = (d: Date, w: any) => (!w?.gte || d >= w.gte) && (!w?.lt || d < w.lt);
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci-w', groundId: 'g', participantId: 'p-w', sessionNumber: 2, startedAt: at(0), completedAt: at(30), whatWeHave: null, sessionReport: null,
        turns: [
          { id: 't0', role: 'GROUNDWORK', content: 'How did the week go?', createdAt: at(1) },
          { id: 't1', role: 'PERSON', content: o.said, createdAt: at(5) },
          { id: 't2', role: 'PERSON', content: 'That is all for this week.', createdAt: at(20) },
        ],
        participant: { partyType: o.lead ? 'INITIATOR' : 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, userId: 'u-w', user: { firstName: 'Wairimu', lastName: 'Kamau', jobTitle: 'Kenya clearing' } },
        ground: { label: 'Freight operations, weekly', organizationId: 'org-baraka', initiator: { firstName: 'Achieng', lastName: 'Otieno' } },
      })),
      findFirst: jest.fn(async () => (o.nextStarts ? { startedAt: o.nextStarts } : null)),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: null })) },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundContextItem: { findMany: jest.fn(async () => []) },
    groundDocument: {
      findMany: jest.fn(async (q: any) => (q?.where?.createdAt && q.where.participantId === 'p-w' ? (o.files ?? []).filter((f) => within(f.createdAt, q.where.createdAt)) : [])),
    },
    deskDocument: { findMany: jest.fn(async (q: any) => (o.desk ?? []).filter((d) => d.organizationId === q.where.organizationId && within(d.createdAt, q.where.createdAt))) },
  };
  const answer = {
    summary: '',
    claims: [{ claim: 'The customs system was down on Thursday morning.', words: o.said, from: [1], proof: o.proof ?? 'proved', proofIs: "the revenue authority's notice", needsProof: true, proofAsked: false }],
    documents: [{ name: 'The outage notice', words: o.said, from: [1], says: 'Customs down on Thursday morning.' }, { name: 'A photo', words: '', from: [], says: 'A photo of a notice.' }],
    nothingToRecord: [2],
  };
  const anthropic = { extract: jest.fn(async (_s: string, h: any[], tool?: any) => { if (tool?.name === 'record_what_is_said_against_the_lead') return { aboutTheLead: [] }; given.push(h[0].content); return answer; }) };
  return assessTheConversation({ prisma, anthropic: anthropic as any }, 'ci-w', { howItEnded: 'finished by the person', closedAt: at(30) })
    .then((a) => ({ given: given[0], assessment: a as any }));
}

const SAID = 'The customs system was down again on Thursday morning; notice attached.';
const standing = (a: any) => theStandingOf(a.claims[0], new Set());
const aFile = (more: Record<string, unknown>) => ({ fileName: 'kra-outage-notice.pdf', visibility: 'OPEN', uploaderNote: null, createdAt: at(4), ...more });

describe('typed words about a file, with nothing on record, are their word', () => {
  it('the claim is said, what they said the proof was is kept, and every line written from it says it is not on record', async () => {
    const { assessment } = await aRead({ said: SAID });
    expect(standing(assessment)).toBe('said');
    expect(assessment.claims[0].proofIs).toBe("the revenue authority's notice");
    const [fact] = theFactsIn(assessment, { kind: 'everybody in the check-in' }).filter((f) => f.section === 'claims');
    expect(fact.detail).toBe("The customs system was down on Thursday morning. The revenue authority's notice did not reach the record, though the message said the proof was attached.");
  });

  it('a file read from that message with nothing on record is not kept, and one read with no message of its own is', async () => {
    const { assessment } = await aRead({ said: SAID });
    expect(assessment.documents.map((d: any) => d.name)).toEqual(['A photo']);
  });

  it('a file sent before this conversation, or after their next check-in started, is not on record for it', async () => {
    const before = await aRead({ said: SAID, files: [aFile({ createdAt: at(-60 * 24) })] });
    expect(standing(before.assessment)).toBe('said');
    const after = await aRead({ said: SAID, files: [aFile({ createdAt: at(60 * 24 * 7) })], nextStarts: at(60 * 24 * 6) });
    expect(standing(after.assessment)).toBe('said');
    expect(after.given).not.toContain('kra-outage-notice.pdf');
  });

  it('a Desk file from their other organisation is not on record here', async () => {
    const { assessment, given } = await aRead({ said: SAID, desk: [{ organizationId: 'org-elsewhere', title: 'Outage notice', forEveryone: true, createdAt: at(4) }] });
    expect(standing(assessment)).toBe('said');
    expect(given).not.toContain('Outage notice');
  });
});

describe('somebody who did upload keeps their proof', () => {
  it('a WhatsApp photo, stored before its caption, is on record under that caption, and the claim stands proved', async () => {
    const caption = 'Both customers signed; copies attached';
    const { assessment, given } = await aRead({ said: caption, files: [aFile({ fileName: 'signed-quotes.jpg', uploaderNote: caption, createdAt: at(4) })] });
    expect(given).toContain(`[1] THE PERSON: ${caption}\n    on record with [1]: the file "signed-quotes.jpg"`);
    expect(standing(assessment)).toBe('proved');
    expect(assessment.claims[0].proofNotOnRecord).toBeUndefined();
  });

  /* The 21 December demo run, F2.6 and F2.7: the read was handed the stored name, wrote it into proofIs, and Ask told Fatima of
     "idec-packaging-machinery.pdf". A file the reading has named is put to the read by what it is, as every reader names it. */
  it('a file the reading has named is on record by what it is, never by the name it was stored under', async () => {
    const caption = 'And this is our IDEC application for the packaging machinery.';
    const holds = { called: 'application for an Import Duty Exemption Certificate for packaging machinery' };
    const { given } = await aRead({ said: caption, files: [aFile({ fileName: 'idec-packaging-machinery.pdf', uploaderNote: caption, holds })] });
    expect(given).toContain(`on record with [1]: the application for an Import Duty Exemption Certificate for packaging machinery`);
    expect(given).not.toContain('idec-packaging-machinery.pdf');
  });

  it('a file sent after the conversation closed but before their next check-in counts, as sent with no message', async () => {
    const { assessment, given } = await aRead({ said: SAID, files: [aFile({ createdAt: at(60 * 24) })], nextStarts: at(60 * 24 * 6) });
    expect(given).toContain('ON RECORD FROM THIS CONVERSATION, SENT WITH NO MESSAGE:\n  - the file "kra-outage-notice.pdf"');
    expect(standing(assessment)).toBe('proved');
  });

  /* And who may open it is never put to the read, so it is never written up as something wrong (the 21 December demo run, F2.3). */
  it('a file only they may open counts, and is neither named, read out, nor said to be closed to anybody', async () => {
    const { assessment, given } = await aRead({ said: SAID, files: [aFile({ fileName: 'my-payslip.pdf', visibility: 'OWN', uploaderNote: SAID, content: 'Net pay 84,000' })] });
    expect(given).toContain('on record with [1]: a file of theirs');
    expect(given).not.toContain('payslip');
    expect(given).not.toContain('84,000');
    expect(given).not.toMatch(/may open|can open|only they|private/i);
    expect(standing(assessment)).toBe('proved');
  });

  it('a file added to their Desk in this organisation during the conversation counts', async () => {
    const { assessment } = await aRead({ said: SAID, desk: [{ organizationId: 'org-baraka', title: 'Outage notice', forEveryone: true, createdAt: at(4) }] });
    expect(standing(assessment)).toBe('proved');
  });

  it('a link they gave in the message counts', async () => {
    const { assessment, given } = await aRead({ said: 'The customs system was down on Thursday morning: https://kra.example/notices/4471' });
    expect(given).toContain('on record with [1]: the link https://kra.example/notices/4471');
    expect(standing(assessment)).toBe('proved');
  });

  it('the lead\'s file is read the same way as anybody\'s: under the message it came with', async () => {
    const withIt = await aRead({ said: SAID, lead: true, files: [aFile({ uploaderNote: SAID })] });
    expect(standing(withIt.assessment)).toBe('proved');
    const without = await aRead({ said: SAID, lead: true });
    expect(standing(without.assessment)).toBe('said');
  });

  /* Notes written by an AI never count as proof (Hafsah, 25 December 2026): the file is on record, so nobody is told it did not come. */
  it.each([[SAID], [null]])('notes written with an AI are on record and prove nothing, sent with a message or on their own (%p)', async (uploaderNote) => {
    const { assessment, given } = await aRead({ said: SAID, files: [aFile({ fileName: 'meeting-notes.txt', uploaderNote, origin: 'generated' })] });
    expect(given).toContain('the file "meeting-notes.txt", notes written with an AI, which are not proof of anything');
    expect(standing(assessment)).toBe('said');
    expect(assessment.claims[0].proofNotOnRecord).toBeUndefined();
    const [fact] = theFactsIn(assessment, { kind: 'everybody in the check-in' }).filter((f) => f.section === 'claims');
    expect(fact.detail).not.toMatch(/proof|did not reach/);
  });

  it('a real file sent with them still proves it', async () => {
    const { assessment } = await aRead({ said: SAID, files: [aFile({ uploaderNote: SAID, origin: 'generated' }), aFile({ uploaderNote: SAID, origin: 'scan' })] });
    expect(standing(assessment)).toBe('proved');
  });

  it('a claim the read marked said stays said, whatever is on record', async () => {
    const { assessment } = await aRead({ said: SAID, proof: 'said', files: [aFile({ uploaderNote: SAID })] });
    expect(standing(assessment)).toBe('said');
  });
});

describe('the one step, on its own', () => {
  it('keeps proof only on a claim one of whose messages holds something', () => {
    const parts = withProofOnlyWhereTheRecordHoldsIt({
      claims: [
        { id: 'c.0', words: 'a', from: [1], proof: 'proved', proofIs: 'x' } as any,
        { id: 'c.1', words: 'b', from: [2, 3], proof: 'proved' } as any,
      ],
      documents: [{ id: 'd.0', words: 'a', from: [1] } as any, { id: 'd.1', words: 'b', from: [3] } as any, { id: 'd.2', words: '', from: [] } as any],
    }, (n) => n === 3);
    expect(parts.claims!.map((c) => [c.proof, (c as any).proofNotOnRecord ?? false])).toEqual([['said', true], ['proved', false]]);
    expect(parts.documents!.map((d) => d.id)).toEqual(['d.1', 'd.2']);
  });

  /* Round 4, group G part 2: Wairimu's "notice attached" was read as their word with nothing sent, so the read never marked proof that was
     said and is not on record, and the team report wrote "attached the revenue authority's notice". What they said the proof is, with
     nothing held, is marked the same way whether the read took it as proved or as their word. */
  it('a claim read as their word that names its proof, with nothing on record, is marked as proof said and not on record', () => {
    const parts = withProofOnlyWhereTheRecordHoldsIt({
      claims: [
        { id: 'c.0', words: 'notice attached', from: [1], proof: 'said', proofIs: "the revenue authority's notice" } as any,
        { id: 'c.1', words: 'We cleared 19.', from: [1], proof: 'said' } as any,
        { id: 'c.2', words: 'copies attached', from: [3], proof: 'said', proofIs: 'the signed quotes' } as any,
      ],
    }, (n) => n === 3);
    expect(parts.claims!.map((c) => (c as any).proofNotOnRecord ?? false)).toEqual([true, false, false]);
    const [fact] = theFactsIn({ about: { participantId: 'p', groundId: 'g', checkInId: 'c', who: 'Wairimu Kamau', isTheLead: false, sessionNumber: 1 }, messages: [], claims: [{ ...parts.claims![0], claim: 'The notice is attached.', whoMaySee: 'the people in this check-in' }] } as any, { kind: 'everybody in the check-in' });
    expect(fact.detail).toBe("The notice is attached. The revenue authority's notice did not reach the record, though the message said the proof was attached.");
    /* Proof named in the plural reads right too: "Copies of the signed January quotes was said to be attached" was written (round 4, group G part 2). */
    const [plural] = theFactsIn({ about: { participantId: 'p', groundId: 'g', checkInId: 'c', who: 'Thabo Ndlovu', isTheLead: false, sessionNumber: 4 }, messages: [], claims: [{ id: 'c.9', words: 'copies attached', from: [1], proof: 'said', proofNotOnRecord: true, proofIs: 'copies of the signed January quotes', claim: 'Both customers signed the January quotes.', whoMaySee: 'the people in this check-in' }] } as any, { kind: 'everybody in the check-in' });
    expect(plural.detail).toBe('Both customers signed the January quotes. Copies of the signed January quotes did not reach the record, though the message said the proof was attached.');
  });

  it('and the prompt says typed words about a file are their word', () => {
    expect(THE_ASSESSMENT_PROMPT.replace(/\s+/g, ' ')).toContain('a message that says a file is attached, with nothing on record under it, is their word');
  });
});

/*
 * A CONCLUSION IS WRITTEN AFTER WHAT IT IS DRAWN FROM (round 4 review). Ask's heading "Freight volumes stayed steady over four weeks" sat
 * over a table of 22, 19, 12 and 18, and the judgement's soWhat could be written before its standing. The schemas say the order, and the
 * order reaches the model.
 */
describe('the order a schema says its parts are written in reaches the model', () => {
  const { AnthropicService } = require('./anthropic.service');
  const { WRITE_A_SECTION_SCHEMA } = require('../reports-on-request/writing-the-report');
  const { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } = require('../reports/the-judgement-over-the-answers');
  const svc = Object.create(AnthropicService.prototype) as any;

  it('a section\'s heading is drawn from its blocks, and a heading or a table title is a claim that stands as its lines stand', () => {
    const sent = svc.convertSchema(WRITE_A_SECTION_SCHEMA.input_schema);
    expect(sent.properties.heading.description).toContain('the point of the blocks, drawn from their figures and how each stands');
    const { A_CLAIM_STANDS_ON_THE_RECORD, THE_USUAL_WAY_A_REPORT_READS } = require('../reports/the-report-style');
    expect(A_CLAIM_STANDS_ON_THE_RECORD).toContain('A heading or the title of a table is a claim too, and stands as the lines under it stand');
    expect(THE_USUAL_WAY_A_REPORT_READS).toContain('Each heading and title is a claim, said as rule 5 says.');
  });

  it('each judgement item is written says, then standing, then soWhat', () => {
    for (const schema of [THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA]) {
      const item = svc.convertSchema(schema.input_schema).properties.whatTheNumbersSay.items;
      expect(item.propertyOrdering).toEqual(['fieldId', 'says', 'standing', 'soWhat']);
      expect(Object.keys(item.properties).sort()).toEqual([...item.propertyOrdering].sort());
    }
  });

  it('and the agreements of every report schema are said as their lines stand', () => {
    const lib = require('./prompt-library');
    for (const s of [lib.NEW_STARTING_REPORT_SCHEMA, lib.RECOGNITION_REPORT_SCHEMA, lib.DRIFT_REPORT_SCHEMA]) {
      expect(s.input_schema.properties.agreements).toBe(lib.WHAT_EVERYBODY_AGREES);
    }
    expect(lib.WHAT_EVERYBODY_AGREES.items.properties.agreement.description).toContain('what a person said, unless their line is marked proven');
  });
});
