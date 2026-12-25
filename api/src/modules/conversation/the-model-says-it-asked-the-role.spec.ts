import { TurnRole } from '@prisma/client';
import { ConversationService } from './conversation.service';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';
import { ASKED_THE_ROLE_MARKER, stripCloseMarker, theModelSaidItAskedTheRole } from './prompt-library';
import { forHumans } from '../presentation/outbound';
import { RoleFunction } from '../board/role-maps';
import { roleConfirmationQuestion } from '../board/function-detection';

/**
 * THE MODEL SAYS IT ASKED THE ROLE; NOTHING MATCHES ITS WORDS (N-ROLE-ASKED, Msingi round 3).
 *
 * Lerato was asked about her role in the model's own words: "From what you tell me, most of your work looks like running operations.
 * Would you put it that way, or describe it another way?" The close looked only for the exact sentence it had offered, so nothing knew she
 * had been asked: the turn was never marked, the cooldown never started, her answer was never read, and the question could come again in a
 * later check-in. A second weakness: the old mark lived in `askedFor`, which a turn with an evidence stamp already filled, so even the exact
 * words could go unmarked.
 *
 * Now the model writes [[ASKED_THE_ROLE]] on the turn it asks, the turn is marked as it is saved (askedTheRole, a column of its own), and the
 * cooldown and the read after the close both read that mark. The mark never reaches a person, streamed or not.
 */
const LERATO_IS_ASKED = 'From what you tell me, most of your work looks like running operations. Would you put it that way, or describe it another way?';
const HER_ANSWER = 'Mostly, yes. I run the depots and the stock counts.';

/** What sendMessage saved for the AI turn: the data it was created with, and any update after. */
function theSavedTurn(service: ConversationService): any {
  const prisma: any = (service as any).prisma;
  const created = prisma.conversationTurn.create.mock.calls.map((c: any[]) => c[0].data).filter((d: any) => d.role === TurnRole.AI);
  const last = created[created.length - 1];
  for (const c of prisma.conversationTurn.update.mock.calls) Object.assign(last, c[0].data);
  return last;
}

describe('the mark is machinery: read before it is stripped, and stripped on every path', () => {
  it('is read in any bracketing, and never by the question\'s words', () => {
    expect(theModelSaidItAskedTheRole(`${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER}`)).toBe(true);
    expect(theModelSaidItAskedTheRole(`${LERATO_IS_ASKED} <<ASKED_THE_ROLE>>`)).toBe(true);
    expect(theModelSaidItAskedTheRole(roleConfirmationQuestion(RoleFunction.OPS))).toBe(false);
  });

  it('never reaches what a person reads, in any bracketing, beside the close marker too', () => {
    for (const raw of [
      `${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER}`,
      `${LERATO_IS_ASKED} <<ASKED_THE_ROLE>>`,
      `${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER} [[SESSION_COMPLETE]]`,
    ]) {
      expect(forHumans(raw)).toBe(LERATO_IS_ASKED);
      expect(stripCloseMarker(raw).text).not.toMatch(/ASKED_THE_ROLE/);
    }
  });
});

describe('what Lerato reads, and what is kept, when the model asks her role in its own words', () => {
  it('plain route: she reads the question without the mark, and the saved turn says it asked the role', async () => {
    const { service, saved } = aCheckIn([`${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER}`], {}, { user: { firstName: 'Lerato', lastName: 'Mokoena' } });
    const out: any = await service.sendMessage('ci1', 'user-1', 'The Kisumu count sheet is attached to the report.');
    console.log(`WHAT LERATO READS\n${out.reply}`);
    expect(out.reply).toContain('Would you put it that way, or describe it another way?');
    expect(out.reply).not.toMatch(/ASKED_THE_ROLE|\[\[|<</);
    expect(saved[saved.length - 1].content).not.toMatch(/ASKED_THE_ROLE/);
    expect(theSavedTurn(service).askedTheRole).toBe(true);
  });

  it('streamed route: nothing streamed to her, and nothing in the last word, carries the mark', async () => {
    const { service, saved } = aCheckIn([`${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER}`], {}, { user: { firstName: 'Lerato', lastName: 'Mokoena' } });
    (service as any).anthropic.respondStream = async function* () {
      /* Cut where a stream can cut: inside the mark. */
      for (const piece of ['From what you tell me, most of your work looks like running operations. ', 'Would you put it that way, or describe it another way? [[ASK', 'ED_THE_ROLE]]']) yield piece;
    };
    const events: any[] = [];
    for await (const e of service.sendMessageStream('ci1', 'user-1', 'The Kisumu count sheet is attached to the report.')) events.push(e);
    const streamed = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
    const done = events.find((e) => e.type === 'done');
    console.log(`WHAT LERATO SEES STREAMED\n${streamed}\nTHE LAST WORD\n${done.reply}`);
    expect(streamed).toContain('Would you put it that way, or describe it another way?');
    expect(streamed).not.toMatch(/ASK|\[/);
    expect(done.reply).not.toMatch(/ASKED_THE_ROLE|\[/);
    expect(saved[saved.length - 1].content).not.toMatch(/ASKED_THE_ROLE/);
    expect(theSavedTurn(service).askedTheRole).toBe(true);
  });

  it('a turn that also asks for proof keeps its evidence stamp AND still says it asked the role', async () => {
    const asked = `Thank you. The count sheet shows how many lines were counted in Kisumu. ${LERATO_IS_ASKED} ${ASKED_THE_ROLE_MARKER}`;
    const { service } = aCheckIn([asked], {}, { user: { firstName: 'Lerato', lastName: 'Mokoena' } });
    const out: any = await service.sendMessage('ci1', 'user-1', 'The Kisumu count sheet is attached to the report.');
    console.log(`WHAT LERATO READS\n${out.reply}`);
    const turn = theSavedTurn(service);
    expect(turn.askedFor).toBe('evidence');
    expect(turn.askedTheRole).toBe(true);
    expect(out.reply).not.toMatch(/ASKED_THE_ROLE/);
  });

  it('the exact offered words WITHOUT the mark no longer count: no words are matched', async () => {
    const { service } = aCheckIn([roleConfirmationQuestion(RoleFunction.OPS)], {}, { user: { firstName: 'Lerato', lastName: 'Mokoena' } });
    await service.sendMessage('ci1', 'user-1', 'The Kisumu count sheet is attached to the report.');
    expect(theSavedTurn(service).askedTheRole).toBe(false);
  });
});

/** The read after the close, with the turns of one check-in as they were saved. */
function theReadAfterTheClose(turns: { role: TurnRole; content: string; askedFor?: string | null; askedTheRole?: boolean }[]) {
  const extract = jest.fn(async () => ({ verdict: 'confirmed' }));
  const groundParticipantUpdate = jest.fn(async () => ({}));
  const turnUpdate = jest.fn(async () => ({}));
  const s: any = Object.create(ConversationService.prototype);
  s.logger = { warn: () => {}, log: () => {} };
  s.anthropic = { extract };
  s.prisma = {
    groundParticipant: {
      findUnique: async () => ({ userId: 'u-lerato', detectedFunction: 'OPS', detectedFunctionConfidence: 0.6, detectedFunctionConfirmedAt: null }),
      update: groundParticipantUpdate,
    },
    user: { update: jest.fn(async () => ({})) },
    conversationTurn: {
      findMany: async () => turns.map((t, i) => ({ id: `t${i}`, role: t.role, content: t.content, askedFor: t.askedFor ?? null, askedTheRole: !!t.askedTheRole })),
      update: turnUpdate,
    },
  };
  return { s, extract, groundParticipantUpdate, turnUpdate };
}

describe('after the close, her answer is read from the turn after the one that says it asked', () => {
  it('a reworded question carrying the mark gets her answer read, and the question as she read it goes with it', async () => {
    const { s, extract, groundParticipantUpdate, turnUpdate } = theReadAfterTheClose([
      { role: TurnRole.AI, content: LERATO_IS_ASKED, askedTheRole: true },
      { role: TurnRole.PERSON, content: HER_ANSWER },
    ]);
    await s.extractRoleConfirmation({ id: 'ci1', participantId: 'p-lerato' });
    expect(extract).toHaveBeenCalledTimes(1);
    expect((extract.mock.calls[0] as any[])[1][0].content).toBe(`QUESTION THEY WERE ASKED: ${LERATO_IS_ASKED}\nTHEIR REPLY: ${HER_ANSWER}`);
    expect(groundParticipantUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ detectedFunctionConfirmedBy: 'u-lerato' }) }));
    /* Nothing is stamped afterwards: the turn already says it asked. */
    expect(turnUpdate).not.toHaveBeenCalled();
  });

  it('a turn with an evidence stamp that asked the role still counts as asked', async () => {
    const { s, extract } = theReadAfterTheClose([
      { role: TurnRole.AI, content: `How many lines were counted? ${LERATO_IS_ASKED}`, askedFor: 'evidence', askedTheRole: true },
      { role: TurnRole.PERSON, content: HER_ANSWER },
    ]);
    await s.extractRoleConfirmation({ id: 'ci1', participantId: 'p-lerato' });
    expect(extract).toHaveBeenCalledTimes(1);
  });

  it('the exact offered words on a turn that does not say it asked are not read: no words are matched', async () => {
    const { s, extract, groundParticipantUpdate, turnUpdate } = theReadAfterTheClose([
      { role: TurnRole.AI, content: roleConfirmationQuestion(RoleFunction.OPS) },
      { role: TurnRole.PERSON, content: HER_ANSWER },
    ]);
    await s.extractRoleConfirmation({ id: 'ci1', participantId: 'p-lerato' });
    expect(extract).not.toHaveBeenCalled();
    expect(groundParticipantUpdate).not.toHaveBeenCalled();
    expect(turnUpdate).not.toHaveBeenCalled();
  });
});

describe('the turn that says it asked is what stops the question', () => {
  function aBlockFor(askedAtSession: number | null) {
    const findFirst = jest.fn(async () => (askedAtSession == null ? null : { checkIn: { sessionNumber: askedAtSession } }));
    const s: any = Object.create(ConversationService.prototype);
    s.prisma = {
      groundParticipant: { findUnique: async () => ({ detectedFunctionConfirmedAt: null, ground: { kindOfWork: null } }) },
      conversationTurn: { findFirst },
    };
    return { s, findFirst };
  }

  it('reads the turn\'s own mark, never a stamp in askedFor', async () => {
    const { s, findFirst } = aBlockFor(null);
    await s.roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 3);
    const where = (findFirst.mock.calls[0] as any[])[0].where;
    expect(where.askedTheRole).toBe(true);
    expect(where.askedFor).toBeUndefined();
  });

  /* The last line used to expect the question again two check-ins later, once the cooldown had passed. The cooldown is gone (Msingi R5-12):
     a turn that says it asked means the question is never put to her again. */
  it('once asked in this check-in, the rest of it is not told to ask again; nor any later check-in', async () => {
    expect(await aBlockFor(3).s.roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 3)).toBe('');
    expect(await aBlockFor(3).s.roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 4)).toBe('');
    expect(await aBlockFor(1).s.roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 3)).toBe('');
  });

  it('the model is told to write the mark on the turn it asks, that its own words are fine, and still to ask about a claim first', async () => {
    const block: string = await aBlockFor(null).s.roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 3);
    console.log(`WHAT THE MODEL IS TOLD\n${block}`);
    expect(block).toContain(`On the turn you ask it, write ${ASKED_THE_ROLE_MARKER} at the very end of your reply.`);
    expect(block).toContain('Your own words are fine;');
    expect(block).toContain('This waits behind what they have just told you.');
    expect(block).toContain('While something they said still needs asking about (a claim that something is done, a date, a number, or proof the record does not hold yet), ask about that, and leave this for a later turn of this check-in.');
  });
});
