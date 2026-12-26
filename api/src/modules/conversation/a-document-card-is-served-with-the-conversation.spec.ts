import { ForbiddenException } from '@nestjs/common';
import { TurnRole } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { theDocumentCards } from './the-document-cards';
import { aFileIsBeingAnswered } from '../documents/what-a-document-says';

/**
 * THE DOCUMENT CARD COMES WITH THE CONVERSATION, FROM THE READING ON RECORD (recording 11, F1.10).
 *
 * Ngozi sent her bills list in her web check-in. Its reading landed after the file's own reply, and the page that was waiting for it had
 * been reloaded, so "What this suggests", "That's right" and "Not right? Correct this" never appeared. Her transcript now carries the card,
 * after the reply, on every load. Only her own files from this session are read: Tunde's file on the same check-in and her own file from
 * before the session are not, and somebody who is not Ngozi is refused the transcript outright.
 */
const T0 = new Date('2027-01-04T09:23:55Z');
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const READ = { suggests: ['The memo for the National Sugar Development Council (Amendment) Bill 2026 is due by 8 January, ahead of the 13 January 2027 hearing.'], willDo: ['Keep it with your National Assembly check-in.'] };
const turns = [
  { id: 't1', role: TurnRole.AI, content: 'What papers do you already have on those three bills?', createdAt: at(0) },
  { id: 't2', role: TurnRole.PERSON, content: 'Here is the list of the bills we follow, with the stage each one is at.', createdAt: at(345) },
  { id: 't3', role: TurnRole.AI, content: 'I have your list of National Assembly bills followed as at 4 January 2027. Is that right?', createdAt: at(423) },
];
const docs = [
  { id: 'd-ngozi', groundId: 'g1', participantId: 'p-ngozi', fileName: 'bills-we-follow.pdf', createdAt: at(353), assessment: READ },
  { id: 'd-tunde', groundId: 'g1', participantId: 'p-tunde', fileName: 'idec-application.pdf', createdAt: at(360), assessment: { suggests: ['TUNDE-ONLY'], willDo: [] } },
  { id: 'd-earlier', groundId: 'g1', participantId: 'p-ngozi', fileName: 'last-years-list.pdf', createdAt: at(-86_400), assessment: { suggests: ['FROM-BEFORE'], willDo: [] } },
  { id: 'd-unread', groundId: 'g1', participantId: 'p-ngozi', fileName: 'still-being-read.pdf', createdAt: at(400), assessment: null },
];

function transcriptAs(userId: string) {
  const prisma: any = {
    checkIn: { findUnique: jest.fn(async () => ({ id: 'ci1', groundId: 'g1', participantId: 'p-ngozi', sessionNumber: 1, isSelfCorrection: false, status: 'IN_PROGRESS', completedAt: null, participant: { id: 'p-ngozi', userId: 'u-ngozi', partyType: 'PARTICIPANT', user: { firstName: 'Ngozi', lastName: 'Eze' } } })) },
    conversationTurn: { findMany: jest.fn(async () => turns) },
    ground: { findUnique: jest.fn(async () => ({ id: 'g1', label: 'National Assembly', scenario: 'NEW_PROJECT' })) },
    /* As the database reads it: the where clause decides what comes back. */
    groundDocument: { findMany: jest.fn(async ({ where }: any) => docs.filter((d) => d.groundId === where.groundId && d.participantId === where.participantId && d.createdAt >= where.createdAt.gte)) },
  };
  const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
  const service: any = new ConversationService(prisma, {} as any, { extract: jest.fn() } as any, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
  service.loadOwnedCheckIn = jest.fn(async () => {
    const row = await prisma.checkIn.findUnique();
    if (row.participant.userId !== userId) throw new ForbiddenException('That check-in is not yours to open, so go back to your own check-ins.');
    return row;
  });
  service.briefFor = () => null;
  service.whoIsReadingIt = () => 'participant';
  service.connectWhatsAppOn = async () => null;
  service.untoldGoalsOn = async () => [];
  return service.getTranscript('ci1', userId);
}

describe("Ngozi's bills list, after a reload", () => {
  it('her transcript carries the card from its reading on record, after the file\'s own reply', async () => {
    const out = await transcriptAs('u-ngozi');
    expect(out.documentCards).toEqual([{ docId: 'd-ngozi', docName: 'bills-we-follow.pdf', assessment: READ, afterTurnId: 't3' }]);
    console.log(`WHAT NGOZI'S CARD SAYS AFTER A RELOAD\n${out.documentCards[0].docName}\nWhat this suggests\n- ${READ.suggests[0]}\nWhat I will do with it\n- ${READ.willDo[0]}\nThat’s right | Not right? Correct this`);
  });

  it("never another person's file, her file from before this session, or a file not read yet", async () => {
    const wire = JSON.stringify((await transcriptAs('u-ngozi')).documentCards);
    expect(wire).not.toMatch(/TUNDE-ONLY|FROM-BEFORE|still-being-read/);
  });

  it('somebody who is not Ngozi is refused her transcript, card and all', async () => {
    await expect(transcriptAs('u-tunde')).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('where a card stands', () => {
  it('at the end while the file\'s own reply is not written yet, so it is never lost', () => {
    /* Changed for recording 17: the cards come with whether one is still being written. */
    expect(theDocumentCards([docs[0]], turns.slice(0, 2)).documentCards).toEqual([expect.objectContaining({ docId: 'd-ngozi', afterTurnId: 't2' })]);
  });
});

/* Recording 17, F1.9 and F1.10: the page was opened again after the file's own reply and before the card was written, read the reply,
   stopped waiting, and never drew the card. The transcript says a card is still coming while it is written, and stops saying so once it is. */
describe('a file still being answered', () => {
  it('is said to be coming while its reply or its reading is written, and not once both are done or given up', async () => {
    const card = aFileIsBeingAnswered('d-unread');
    const reply = aFileIsBeingAnswered('d-unread');
    expect((await transcriptAs('u-ngozi')).cardsStillComing).toBe(true);
    reply();
    reply();
    expect((await transcriptAs('u-ngozi')).cardsStillComing).toBe(true);
    card();
    expect((await transcriptAs('u-ngozi')).cardsStillComing).toBe(false);
  });

  it('a file with no reading and nothing writing one is not waited for', async () => {
    expect((await transcriptAs('u-ngozi')).cardsStillComing).toBe(false);
  });
});
