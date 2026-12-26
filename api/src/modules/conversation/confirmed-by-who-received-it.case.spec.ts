import { readFileSync } from 'fs';
import { join } from 'path';
import { aWaitThatConfirms, theLineToConfirm, thePrompt, namesTheSameThing, confirmTheLine } from './confirmed-by-who-received-it';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { theAssessmentIn } from './the-assessment';
import { theFactsIn, aFactAsALine } from './the-facts-on-record';
import { theEndCard, HOW } from './the-end-card';
import { ConversationService } from './conversation.service';

/**
 * CONFIRMED BY THE PERSON WHO RECEIVED IT (week 6). A colleague's line is confirmed when the person
 * who was waiting on that work says, in their own check-in, that it is no longer in their way.
 */

describe('which changes to a wait can confirm a line', () => {
  const w = { status: 'CLEARED', previousStatus: 'WAITING', fromParticipantId: 'brian', onParticipantId: 'miriam' };
  it('a wait on a colleague that goes from waiting or blocking to cleared', () => {
    expect(aWaitThatConfirms(w)).toBe(true);
    expect(aWaitThatConfirms({ ...w, previousStatus: 'BLOCKING' })).toBe(true);
  });
  it('not a wait that was already cleared, or is still open', () => {
    expect(aWaitThatConfirms({ ...w, previousStatus: 'CLEARED' })).toBe(false);
    expect(aWaitThatConfirms({ ...w, status: 'WAITING' })).toBe(false);
    expect(aWaitThatConfirms({ ...w, previousStatus: null })).toBe(false);
  });
  it('not a wait on somebody outside the check-in, and never the person themselves', () => {
    expect(aWaitThatConfirms({ ...w, onParticipantId: null })).toBe(false);
    expect(aWaitThatConfirms({ ...w, onParticipantId: 'brian' })).toBe(false);
  });
  it('and a departure, which clears waits too, never reaches this', () => {
    const departure = readFileSync(join(__dirname, '..', 'people', 'departure.service.ts'), 'utf8');
    expect(departure).not.toMatch(/confirmWhatArrived|confirmedAt/);
  });
});

describe('the line the model picks', () => {
  const lines = [
    { id: 'a', text: 'I sent the sales deck to Brian on Tuesday', confirmedAt: null, disputedAt: null },
    { id: 'b', text: 'I will finish the pricing sheet next week', confirmedAt: new Date(), disputedAt: null },
    { id: 'c', text: 'The quote went to Green Mart', confirmedAt: null, disputedAt: new Date() },
  ];
  it('is taken when it is a real, unconfirmed, undisputed line', () => {
    expect(theLineToConfirm(lines, 0, 'the sales deck')?.id).toBe('a');
  });
  it('is not taken when there is none, it is out of range, already confirmed or disputed', () => {
    expect(theLineToConfirm(lines, null, 'the sales deck')).toBeNull();
    expect(theLineToConfirm(lines, 7, 'the sales deck')).toBeNull();
    expect(theLineToConfirm(lines, 1.5, 'the sales deck')).toBeNull();
    expect(theLineToConfirm(lines, 1, 'the pricing sheet')).toBeNull();
    expect(theLineToConfirm(lines, 2, 'the quote')).toBeNull();
  });
  /* Read on the local corpus. */
  it('is not taken when it is about something else, whatever the model said', () => {
    const letter = [{ id: 'x', text: 'We received the letter outlining the nine to eleven-month process. I sent it to the COO in June.', confirmedAt: null, disputedAt: null }];
    expect(theLineToConfirm(letter, 0, "clarity on Wanjiru's project")).toBeNull();
    expect(namesTheSameThing('the lease variant signature', 'I signed the lease variant on Monday')).toBe(true);
    expect(namesTheSameThing('an answer', 'I gave them an answer')).toBe(false);
  });
  it('is asked with what was waited for and their lines, numbered', () => {
    expect(thePrompt('the sales deck', lines)).toBe("WHAT THE COLLEAGUE WAS WAITING FOR:\nthe sales deck\n\nTHIS PERSON'S RECORD LINES:\n[0] I sent the sales deck to Brian on Tuesday\n[1] I will finish the pricing sheet next week\n[2] The quote went to Green Mart");
  });
});

describe('when the waiter says it arrived', () => {
  function aService(answer: number | null) {
    const prisma: any = {
      recordEntry: {
        findMany: jest.fn(async () => [{ id: 'a', text: 'I sent the sales deck to Brian on Tuesday', confirmedAt: null, disputedAt: null }]),
        update: jest.fn(async () => ({})),
      },
    };
    const anthropic: any = { extract: jest.fn(async () => ({ line: answer })) };
    const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
    const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
    return { svc, prisma, anthropic };
  }
  it('marks the colleague\'s line, with who received it', async () => {
    const { svc, prisma, anthropic } = aService(0);
    await svc.confirmWhatArrived('miriam', 'the sales deck', 'brian');
    expect(prisma.recordEntry.findMany.mock.calls[0][0].where).toEqual({ participantId: 'miriam', disputedAt: null, confirmedAt: null });
    expect(anthropic.extract.mock.calls[0][1][0].content).toContain('the sales deck');
    /* The confirmation also sets how the line stands (D-04-R3-01). */
    expect(prisma.recordEntry.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { confirmedAt: expect.any(Date), confirmedByParticipantId: 'brian', standing: 'proved' }, select: expect.objectContaining({ text: true, checkInId: true }) });
  });
  it('marks nothing when no line says it was delivered', async () => {
    const { svc, prisma } = aService(null);
    await svc.confirmWhatArrived('miriam', 'the sales deck', 'brian');
    expect(prisma.recordEntry.update).not.toHaveBeenCalled();
  });
  /* Changed 21 December (fix plan 15, U2): a wait now ends only on the line that shows it, so the confirmation is asked when the waiter's own line ends it. */
  it('is asked only when the waiter\'s own line ends a wait on a colleague', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).toContain('if (!wait || over.saidBy !== wait.fromParticipantId) return;');
    expect(src).toContain("if (aWaitThatConfirms({ status: 'CLEARED', previousStatus: 'WAITING', fromParticipantId: wait.fromParticipantId, onParticipantId: wait.onParticipantId })) {");
    expect(src.match(/this\.confirmWhatArrived\(/g)).toHaveLength(1);
  });
});

describe('on the end card', () => {
  it('a confirmed line says so, in a sentence', () => {
    const card = theEndCard([{ type: 'PROGRESS', text: 'I sent the sales deck to Brian on Tuesday', confirmedAt: new Date() }])!;
    /* Ends as a sentence since task 2.7's review. */
    expect(card.inYourRecord![0]).toEqual({ says: 'I sent the sales deck to Brian on Tuesday.', how: HOW.confirmed, mark: 'confirmed' });
    expect(HOW.confirmed).toBe('The person who received it confirmed it.');
    expect(card.next).toBeUndefined();
  });
  it('a document still comes first', () => {
    const card = theEndCard([{ type: 'PROGRESS', text: 'I sent the sales deck', confirmedAt: new Date(), recallBased: false, anchoredDocumentId: 'd' }])!;
    expect(card.inYourRecord![0].mark).toBe('proven');
  });
});

/*
 * D-04-R3-01 (20-day run, retest 3). Harriet confirmed Daniel's yield sheet. The line was stamped confirmed and still stood "said", and the
 * item of his assessment still read "said", so Ask told her she had backed up his line and, in the same answer, that it "still shows as only
 * his word". What the lead reads about the line, from the one reader Ask, the board and the reports share, now says it is proven.
 */
describe('a confirmation sets how the line stands, wherever it is read', () => {
  function daniels() {
    const a: any = anAssessmentHolding();
    a.about = { ...a.about, checkInId: 'ci-daniel', participantId: 'p-daniel', who: 'Daniel Opio' };
    const claim = (i: number, words: string) => ({ id: `r1.claims.${i}`, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, words, proof: 'said', needsProof: true });
    a.claims = [claim(0, 'Boreholes 1 and 2 are tested, yields 1.8 and 2.4 cubic metres an hour.'), claim(1, 'I emailed Harriet the yield sheet for both on Tuesday 12 January.')];
    a.dates = [{ id: 'r1.dates.0', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, words: 'I emailed Harriet the yield sheet for both on Tuesday 12 January.' }];
    return a;
  }
  function aBed() {
    let stored: any = { sessionReport: daniels() };
    const prisma: any = {
      recordEntry: { update: jest.fn(async () => ({ text: 'I emailed Harriet the yield sheet for both on Tuesday 12 January.', checkInId: 'ci-daniel', participant: { groundId: 'g-boreholes' }, checkIn: { sessionNumber: 2 } })) },
      checkIn: {
        findUnique: jest.fn(async () => stored),
        update: jest.fn(async (x: any) => { stored = { sessionReport: x.data.sessionReport }; return stored; }),
      },
    };
    return { prisma, read: () => theAssessmentIn(stored.sessionReport)! };
  }
  const asTheLeadReadsIt = (a: any) => theFactsIn(a, { kind: 'the lead', judgements: true }).map((f) => aFactAsALine(f, () => 'never asked', 'Daniel Opio'));

  it('the confirmed line reads proven to the lead, and his other line is still his word', async () => {
    const bed = aBed();
    expect(asTheLeadReadsIt(bed.read()).join('\n')).toContain('their word: I emailed Harriet the yield sheet');
    await confirmTheLine(bed.prisma, { lineId: 'line-1', byParticipantId: 'p-harriet' });
    const lines = asTheLeadReadsIt(bed.read());
    expect(lines).toEqual([
      '- undated, Daniel Opio said, claims, their word: Boreholes 1 and 2 are tested, yields 1.8 and 2.4 cubic metres an hour.',
      '- undated, Daniel Opio said, claims and dates, proven: I emailed Harriet the yield sheet for both on Tuesday 12 January. (proof confirmed by the person who received it)',
    ]);
  });

  it('the line itself is stamped, by who received it, and stands proved', async () => {
    const bed = aBed();
    await confirmTheLine(bed.prisma, { lineId: 'line-1', byParticipantId: 'p-harriet' });
    expect(bed.prisma.recordEntry.update.mock.calls[0][0]).toMatchObject({ where: { id: 'line-1' }, data: { confirmedByParticipantId: 'p-harriet', standing: 'proved' } });
  });

  /*
   * D-12-R6-01 (20-day run, retest 6). Mercy emailed the bank's account-opening letter; Ask read it as settling the account and her lines
   * stayed "said". A line a document states is proved by the same owner, and the lead reads it proven, by the document, not by a person.
   */
  it('a line a document states is proved by the same owner, and the lead reads it as shown by the document', async () => {
    const bed = aBed();
    await confirmTheLine(bed.prisma, { lineId: 'line-1', byDocument: { id: 'd-letter', passage: 'opened a group current account', origin: 'typed' } });
    expect(bed.prisma.recordEntry.update.mock.calls[0][0]).toMatchObject({ where: { id: 'line-1' }, data: { recallBased: false, anchoredDocumentId: 'd-letter', standing: 'proved' } });
    expect(bed.prisma.recordEntry.update.mock.calls[0][0].data.confirmedByParticipantId).toBeUndefined();
    expect(asTheLeadReadsIt(bed.read())).toContain(
      '- undated, Daniel Opio said, claims and dates, proven: I emailed Harriet the yield sheet for both on Tuesday 12 January. (proof shown by a document they sent)',
    );
  });

  /*
   * AND A LINE PROVED IS SOMETHING NEW (20-day run, retest 7, D-12-R6-01). Mercy's stamped letter proved her line, and Lilian's board and
   * report kept "no copy of that letter has been sent yet" until a manual rebuild. Every road to proof says it once, on the path a figure
   * landing takes, so the report, What needs you and the person's record are written again.
   *
   * Changed 24 December (one-source plan, step 3): that path is the one "the record changed" event now, told through its one owner
   * (account/the-record-changed.ts), not a "figures landed" event handed in by each caller.
   */
  it.each([
    ['a document they sent', { byDocument: { id: 'd-letter', passage: null, origin: 'typed' } }],
    ['the person who received it', { byParticipantId: 'p-harriet' }],
  ])('proved by %s, the report and the board are asked to be written again', async (_how, by) => {
    const bed = aBed();
    const emitAsync = jest.fn(async () => []);
    require('../account/the-record-changed').theRecordChangedIsToldBy({ emitAsync });
    await confirmTheLine(bed.prisma, { lineId: 'line-1', ...by });
    expect(emitAsync).toHaveBeenCalledWith('record.changed', { groundId: 'g-boreholes', heard: null });
  });
});
