/**
 * WHO MAY READ A RECORD LINE, THE ONE PLACE EVERY READER OF COLLEAGUES' LINES TAKES (Hafsah, batch 2, item 1: "Anything a lead says about
 * a named person's work, figures or performance, in setup or in her own check-ins, is seen only by the lead and that person, never by
 * the rest of the team. This holds in reports, the board, My work and Ask.").
 *
 * Whom a line is about is decided once, by the assessment (whoMaySee in the-assessment.ts), and written on the line by its one writer
 * (`aboutParticipantId`, the-record-from-the-assessment.ts). Every read of record_entries that serves lines to somebody other than the
 * lead and the person who said them narrows its where-clause here, so no page decides it for itself:
 *   - the lead (and an admin who runs the check-in) reads every line;
 *   - a person reads the lines everybody may read, and the ones about them;
 *   - what is shared with everybody in the check-in (the team report, the team's picture, a colleague's check-in) holds no line about
 *     anybody.
 * And a line the assessment read as cannot be true as said (`standing`, theStandingOf) is read by the lead alone, as what was said
 * (Hafsah, 4 November 2026; round 52, I4a and M1a), never offered to anybody else as fact.
 * And A LINE ITS PERSON LATER REPLACED is read by nobody as now (fix plan 14, T5): when a later word of theirs corrects it or brings it up to
 * date, the record's writer stamps it (`replacedAt`), and every reader is given each person's current word. Joy's "The signed timesheets I
 * handed finance on Friday" stood beside her "I gave the sheets to finance on Thursday the 14th" for Ask, and the report set Achieng's old
 * "Hamid is on 58 containers." against Hamid's 60 after she had said "Hamid has hit all 60 containers." The line stays on the record.
 * The same rule for the assessments' facts is mayRead in the-facts-on-record.ts.
 */
const CANNOT_BE_TRUE = 'cannot be true';
export type ALineReader = { kind: 'the lead' } | { kind: 'the person'; participantId: string } | { kind: 'everybody in the check-in' };

export const EVERYBODY: ALineReader = { kind: 'everybody in the check-in' };
export const THE_LEAD: ALineReader = { kind: 'the lead' };
export const thePerson = (participantId: string | null | undefined): ALineReader => (participantId ? { kind: 'the person', participantId } : EVERYBODY);
/** The lead when they run the check-in, otherwise the person reading (or everybody, when the reader is on no check-in). */
export const theReader = (runsIt: boolean, participantId?: string | null): ALineReader => (runsIt ? THE_LEAD : thePerson(participantId));

/**
 * A LINE ITS OWN PERSON TOOK BACK (retest 21, D-12-R20-01; one owner since retest 22, D-12-R20-01 and D-12-R21-02). Replaced by a later word of
 * theirs, or withdrawn by them through a correction (a dispute on their own line, one about nobody else). Nobody reads it as now: the report's
 * synthesis read Mercy's withdrawn bank letters and Daniel's withdrawn controller as "disputed, neither overrules the other", and wrote both as
 * standing. A dispute on a line about somebody else (`aboutParticipantId`) is two accounts, and stays.
 */
export const THE_LINES_TAKEN_BACK = [{ replacedAt: { not: null } }, { disputedAt: { not: null }, aboutParticipantId: null }];
export const wasTakenBack = (l: { replacedAt?: Date | string | null; disputedAt?: Date | string | null; aboutParticipantId?: string | null }): boolean =>
  !!l.replacedAt || (!!l.disputedAt && !l.aboutParticipantId);

/**
 * The where-clause fragment on record_entries for what this reader may read, spread into the reader's own clause. It holds both parts of
 * the one rule: no line about somebody else, and, where each person sees only their own target (`whoSeesTargets` THEIR_OWN, Hafsah,
 * 4 November 2026), no colleague's words about their target.
 */
export function theLinesThisReaderMayRead(reader: ALineReader, whoSeesTargets?: string | null): { replacedAt: null; NOT?: object[] } {
  if (reader.kind === 'the lead') return { replacedAt: null };
  const pid = reader.kind === 'the person' ? reader.participantId : null;
  return {
    replacedAt: null,
    NOT: [
      { standing: { not: null, equals: CANNOT_BE_TRUE } },
      pid ? { aboutParticipantId: { not: null, notIn: [pid] }, participantId: { not: pid } } : { aboutParticipantId: { not: null } },
      ...(whoSeesTargets === 'EVERYBODY' ? [] : [{ type: 'SUCCESS_DEFINITION', ...(pid ? { participantId: { not: pid } } : {}) }]),
    ],
  };
}

/** A message no read of its check-in holds yet, kept in the account as its person's own words (the-read-is-owed.ts, theWordsNoReadHoldsYet). */
export const SAID_AND_NOT_READ_YET = 'SAID_AND_NOT_READ_YET';

/**
 * The same rule over rows already read: the lead, the person who said it and the person it is about read a line about somebody.
 * And, where each person sees only their own target (the default), a person's own aim (`SUCCESS_DEFINITION`) is read by them and the lead
 * alone, the same as `theLinesThisReaderMayRead` says for a where-clause: it is ONE rule, so a report written for the whole check-in never
 * held "Mary Wanjiku has stated a personal sales target higher than the team's" (run 7). A row read without its `type` is not narrowed.
 */
export function mayReadTheLine(line: { aboutParticipantId?: string | null; participantId?: string | null; standing?: string | null; type?: string | null; replacedAt?: Date | string | null; disputedAt?: Date | string | null }, reader: ALineReader, whoSeesTargets?: string | null): boolean {
  if (wasTakenBack(line)) return false;
  if (reader.kind === 'the lead') return true;
  if (line.standing === CANNOT_BE_TRUE) return false;
  if (line.type === 'SUCCESS_DEFINITION' && whoSeesTargets !== 'EVERYBODY' && !(reader.kind === 'the person' && reader.participantId === line.participantId)) return false;
  /* Words no read holds yet (theWordsNoReadHoldsYet) are read by whoever said them and the lead, until the read says whom they are about. */
  if (line.type === SAID_AND_NOT_READ_YET) return reader.kind === 'the person' && reader.participantId === line.participantId;
  if (!line.aboutParticipantId) return true;
  return reader.kind === 'the person' && (reader.participantId === line.aboutParticipantId || reader.participantId === line.participantId);
}

/**
 * A person's own lines, across every check-in they are in, as they may read them in each: they are the lead where they run it and the
 * person everywhere else. For a reader who is a different participant in each check-in (their weekly email, what Ask checks a correction
 * against), spread into the where-clause beside nothing else about whose lines they are.
 */
export function theirOwnLinesWhereverTheyAre(places: { participantId: string; runsIt?: boolean }[]): { OR: object[] } {
  return { OR: places.map((p) => ({ participantId: p.participantId, ...theLinesThisReaderMayRead(theReader(!!p.runsIt, p.participantId)) })) };
}

/** THE MODEL'S READ, for a text kept as plain words (a round, a summary) to point at the lines it was written from: every line
 * of a check-in group said up to a moment, put right or taken back since or not, with its person as the text names them. Nothing here
 * is served; what is served is filled through the reader's own account. Every line of a check-in group said up to a moment, put right or taken back since or not, with its person as the text names them. */
export async function theLinesAKeptTextWasWrittenFrom(prisma: any, groundId: string, upTo: Date, whoIs: (participantId: string) => string, participantId?: string): Promise<{ id: string; who: string; on: Date; text: string; takenBack: boolean }[]> {
  const rows: any[] = (await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, ...(participantId ? { participantId } : {}), createdAt: { lte: upTo } },
    select: { id: true, text: true, participantId: true, createdAt: true, replacedAt: true, disputedAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? [];
  return rows.filter((r) => String(r.text ?? '').trim()).map((r) => ({
    id: String(r.id), who: whoIs(String(r.participantId)), on: new Date(r.createdAt), text: String(r.text), takenBack: !!(r.replacedAt || r.disputedAt),
  }));
}

/** THE MODEL'S READ, for a day a wait began to be read again: each line a person's own later word replaced, with its words, its check-in
 * and the moment it was replaced. Nothing here is served; the words now in their place are read from the account. */
export async function theLinesALaterWordReplaced(prisma: any, groundId: string): Promise<{ id: string; participantId: string; checkInId: string | null; on: Date; replacedAt: Date; text: string }[]> {
  const rows: any[] = (await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, replacedAt: { not: null } },
    select: { id: true, text: true, participantId: true, checkInId: true, createdAt: true, replacedAt: true },
  })).catch(() => [])) ?? [];
  return rows.map((r) => ({ id: String(r.id), participantId: String(r.participantId), checkInId: r.checkInId ?? null, on: new Date(r.createdAt), replacedAt: new Date(r.replacedAt), text: String(r.text ?? '') }));
}
