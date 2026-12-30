import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT } from './settled-by-proof';
import { aCommitmentSaid } from '../reports/what-the-record-shows-over-time';
import { closeAPromiseOnProof } from '../assistant/a-commitment-has-one-writer';

/**
 * A COLLEAGUE'S PROOF CLOSES THE PROMISE (Halden round 3, group 8; scoring-c 1.4, M18).
 *
 * Zainab said on 4 September she would reply to the MITI invitation. On 10 September Chinedu, in the same Federal check-in, said "Zainab
 * sent the MITI RSVP on 8th", with a screenshot of the desk officer's reply that he added himself. The promise was closed only on its
 * owner's own words, so it stayed open, and Ebele was told in Ask on 30 November that the promise went unmentioned through 23 November.
 * Proof in the record now closes it, whoever sent it, through the one writer of commitments. Read as Ebele reads the promise afterwards.
 */
const SAID = new Date('2026-09-04T10:00:00Z');
const PROOF_DAY = new Date('2026-09-10T10:00:00Z');

const ZAINABS_PROMISE = { id: 'k-miti', participantId: 'p-zainab', text: 'Reply to the MITI invitation', status: 'UNKNOWN', settledBy: null, createdAt: SAID };
const CHINEDUS_LINE = {
  id: 'e-miti', participantId: 'p-chinedu', type: 'PROGRESS', text: 'Zainab sent the MITI RSVP on 8th. Screenshot of the desk officer\'s reply attached.',
  recallBased: false, anchoredDocumentId: 'd-screenshot', anchoredOrigin: 'screenshot', confirmedAt: null, disputedAt: null, createdAt: PROOF_DAY,
};

function theFederalCheckIn(lines: any[], pairs: any[]) {
  const prisma: any = {
    groundParticipant: {
      findUnique: jest.fn(async () => ({ groundId: 'g-federal' })),
      findMany: jest.fn(async () => [
        { id: 'p-zainab', nameGiven: null, user: { firstName: 'Zainab' } },
        { id: 'p-chinedu', nameGiven: null, user: { firstName: 'Chinedu' } },
      ]),
    },
    groundCommitment: { findMany: jest.fn(async () => [ZAINABS_PROMISE]), updateMany: jest.fn(async () => ({ count: 1 })) },
    recordEntry: { findMany: jest.fn(async () => lines) },
    groundDocument: { findMany: jest.fn(async () => [{ id: 'd-screenshot', participantId: 'p-chinedu' }]) },
  };
  const anthropic: any = { extract: jest.fn(async () => ({ pairs })) };
  const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
  return { svc: new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing) as any, prisma, anthropic };
}

describe("Chinedu's proof closes Zainab's promise", () => {
  it('reads the whole check-in when Chinedu\'s line is backed, and closes her promise as proven', async () => {
    const { svc, prisma, anthropic } = theFederalCheckIn([CHINEDUS_LINE], [{ commitment: 1, line: 'A' }]);
    expect(await svc.settleByProof('p-chinedu')).toBe(1);
    /* Every open promise of the check-in, not only Chinedu's own, and every backed line in it. */
    expect(prisma.groundCommitment.findMany.mock.calls[0][0].where.groundId).toBe('g-federal');
    expect(prisma.recordEntry.findMany.mock.calls[0][0].where.participant).toEqual({ groundId: 'g-federal' });
    const asked = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(asked).toContain('1. Zainab said they would Reply to the MITI invitation');
    expect(asked).toContain('A. Chinedu said Zainab sent the MITI RSVP on 8th.');
    expect(prisma.groundCommitment.updateMany.mock.calls[0][0]).toEqual({
      where: { id: 'k-miti', status: 'UNKNOWN' }, data: { status: 'DONE', settledAt: expect.any(Date), settledInCheckInId: null, settledBy: 'PROVEN' },
    });
  });

  it('the model is told a line by anybody can keep a promise', () => {
    expect(WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT).toContain('A line by anybody can keep a promise');
    expect(WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT).toContain('When in doubt, leave it out.');
  });

  it('Chinedu saying so with nothing behind it does not close it', async () => {
    const { svc, prisma, anthropic } = theFederalCheckIn([{ ...CHINEDUS_LINE, recallBased: true, anchoredDocumentId: null }], [{ commitment: 1, line: 'A' }]);
    expect(await svc.settleByProof('p-chinedu')).toBe(0);
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(prisma.groundCommitment.updateMany).not.toHaveBeenCalled();
  });

  it('a line about something else, or from before the promise, leaves it open', async () => {
    /* Changed in Msingi round 2, M18: the model reads the NCS line as about something else and gives no pair; no word match overrules a pair. */
    const other = theFederalCheckIn([{ ...CHINEDUS_LINE, text: 'I sent the NCS forum RSVP on 8th.' }], []);
    expect(await other.svc.settleByProof('p-chinedu')).toBe(0);
    const before = theFederalCheckIn([{ ...CHINEDUS_LINE, createdAt: new Date('2026-09-01T10:00:00Z') }], [{ commitment: 1, line: 'A' }]);
    expect(await before.svc.settleByProof('p-chinedu')).toBe(0);
  });

  it('is written through the one writer of commitments, and never as not done', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    const body = src.slice(src.indexOf('async settleByProof('), src.indexOf('async settleWhatTheySaidTheyWouldDo('));
    expect(body).toContain('closeAPromiseOnProof(');
    expect(body).not.toContain('groundCommitment.updateMany');
    expect(body).not.toContain("'NOT_DONE'");
  });

  it('a hand that moved it meanwhile wins', async () => {
    const prisma: any = { groundCommitment: { updateMany: jest.fn(async () => ({ count: 0 })) } };
    expect(await closeAPromiseOnProof(prisma, { id: 'k-miti', settledBy: 'PROVEN', wasOpen: true })).toBe(0);
  });
});

describe('what Ebele reads about the promise afterwards', () => {
  const promise = { who: 'Zainab', what: 'reply to the MITI invitation', when: null, statedInSession: 1, restatedIn: [], theySaidIt: true, saidWordForWord: false };

  it('says a document on record shows it was done, and never that nobody said whether it happened', () => {
    const said = aCommitmentSaid({ ...promise, status: 'DONE', settledBy: 'PROVEN' }, 12);
    expect(said).toContain('A document on record shows it was done.');
    expect(said).not.toMatch(/Nobody has said|nobody has said|open for/);
    /* Not "a document Zainab added": Chinedu sent it. */
    expect(said).not.toMatch(/Zainab added/);
  });

  it('before the proof, it read as open and unmentioned, which is what Ebele was told for eleven weeks', () => {
    expect(aCommitmentSaid({ ...promise, status: 'UNKNOWN' }, 12)).toMatch(/nobody has said whether it happened/);
  });
});
