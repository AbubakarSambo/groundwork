import { peopleSaidDifferentThingsAbout } from '../reports/what-people-said-differently-about';
import { theAssessmentIn } from '../conversation/the-assessment';
import { theyHaveAnsweredAndItIsBeingRead } from '../conversation/the-read-is-owed';
import { theLinesThisReaderMayRead, type ALineReader } from '../conversation/who-may-read-a-line';

/**
 * THE TWO SIDES OF AN AGREEMENT, EACH AS ITSELF (20-day run, D-040; decided for the client on 17 December 2026 from Hafsah's decision of
 * 14 December that the other side joins as guests).
 *
 * Kevin's office cleaning agreement listed Halima Juma of Safi Cleaners only under "Who checked in", and nothing named either side, its
 * people, or how it reads the terms. Each side is named here: the lead's organisation, and the other company by the name its guests'
 * own organisation holds, or "The other side" where none is known (a company name is never guessed). Under each are its people and its
 * reading, which is what its own people committed to in their check-ins. Neither reading is written as the agreed terms. Where the two
 * differ, the difference is said plainly.
 *
 * A side's reading is read from the one source "What each side promised" uses (the board's obligations, from the work plan), so once
 * Halima sets out her side's terms, both sections say so (D-040, retest 12). Built from what this reader is already served (obligations
 * and Where people differ, after every wall and after an admin outside the check-in is given Groundwork's own words), so it adds no way
 * to read anything the board does not already give this reader.
 */
export interface ASideOfTheAgreement {
  name: string;
  /** The reader's own side. */
  yours: boolean;
  people: string[];
  /** What this side's people said, one full sentence each. */
  reading: string[];
  /** Who on this side has answered while Groundwork is still reading it, in one sentence; null when nobody is (D-320A, D-01-R1-02). */
  beingRead: string | null;
}

export interface TheTwoSides {
  sides: ASideOfTheAgreement[];
  /** Each difference between the two readings, said plainly; or the one sentence that none has been found. */
  differences: string[];
}

interface APerson { participantId: string; name: string; theirs: boolean }

const aSentence = (s: string) => (/[.!?]["”]?$/.test(s) ? s : `${s}.`);

function aLineOfTheirs(name: string, text: string): string {
  const t = String(text ?? '').trim();
  if (!t) return '';
  /* A line already said in Groundwork's words names its person ("Halima Juma has reported progress."), so it is said as it is. */
  if (name && t.toLowerCase().startsWith(name.toLowerCase())) return aSentence(t);
  return `${name} said, "${aSentence(t)}"`;
}

const inWords = (n: number) => (['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n));

export function theTwoSides(input: {
  ourName: string | null | undefined;
  theirName: string | null | undefined;
  people: APerson[];
  /** The reader's own row, when they take part, so "yours" is their side whichever side they are on. */
  readerParticipantId?: string | null;
  /** What each side promised, as the board serves it to this reader. */
  obligations?: { participantId?: string | null; who?: string | null; promised?: string[] | null }[] | null;
  divergence?: { items?: { topic?: string | null; positions?: { who?: string | null; participantLabel?: string | null; view?: string | null }[] }[] } | null;
  /** The terms each person set out, as this reader may read them: their words, or only Groundwork's summary (theTermsEachPersonSetOut). */
  terms?: { participantId: string; words: string | null; summary: string }[] | null;
  /** The people whose answers are given and still being read (conversation/the-read-is-owed.ts theAnswersStillBeingRead). */
  beingRead?: Set<string> | null;
}): TheTwoSides | null {
  const theirs = input.people.filter((p) => p.theirs);
  const ours = input.people.filter((p) => !p.theirs);
  if (!theirs.length) return null;
  const ourName = String(input.ourName ?? '').trim() || 'Your side';
  const theirName = String(input.theirName ?? '').trim() || 'The other side';
  const readingOf = (side: APerson[]) => side.flatMap((p) => {
    /* Their terms as they set them out, one sentence each (D-040): never a promise's whole paragraph quoted inside a quote. */
    const terms = (input.terms ?? []).filter((t) => t.participantId === p.participantId);
    /* A reader who does not read their words reads the summary, or that a term was set out where the record keeps no summary (D-238). */
    if (terms.length) {
      /* Several terms read in one summary are that summary once, never three times (D-325A, retest 16). The read writes each summary as
         one whole sentence naming who (the assessment's `areas.item`, D-354W), so it is said as written. */
      const said = [...new Set(terms.filter((t) => t.words || t.summary.trim()).map((t) => (t.words ? `${p.name} said, "${aSentence(t.words.trim().replace(/"/g, '\u201d'))}"` : aSentence(t.summary.trim().charAt(0).toUpperCase() + t.summary.trim().slice(1)))))];
      /* Terms with no summary are counted once, never "Halima Juma set out a term." seven times (D-040, retest 15), and only where nothing
         else says what they set out: "set out one more term" under three summaries told the reader nothing (D-325A). */
      const unsummarised = terms.filter((t) => !t.words && !t.summary.trim()).length;
      return unsummarised && !said.length ? [`${p.name} set out ${unsummarised === 1 ? 'a term' : `${inWords(unsummarised)} terms`}.`] : said;
    }
    const row = (input.obligations ?? []).find((r) => r?.participantId === p.participantId);
    const name = String(row?.who ?? p.name);
    return (row?.promised ?? []).map((line) => aLineOfTheirs(name, String(line ?? ''))).filter(Boolean);
  });
  const sideOf = (who: string | null | undefined): 'ours' | 'theirs' | null => {
    const w = String(who ?? '').trim().toLowerCase();
    if (!w) return null;
    const p = input.people.find((x) => x.name.trim().toLowerCase() === w || (w === 'you' && x.name === 'You'));
    return p ? (p.theirs ? 'theirs' : 'ours') : null;
  };
  const differences = (input.divergence?.items ?? [])
    .filter((d) => {
      const sides = new Set((d?.positions ?? []).map((s) => sideOf(s?.who ?? s?.participantLabel)).filter(Boolean));
      return sides.has('ours') && sides.has('theirs');
    })
    .map((d) => peopleSaidDifferentThingsAbout(String(d?.topic ?? ''), `${ourName} and ${theirName}`, (d?.positions ?? []).map((s: any) => ({ who: s?.who ?? s?.participantLabel, view: s?.view }))));
  /* Somebody on a side who has answered is never said to have said nothing while their answers are read (D-320A, D-01-R1-02). */
  const beingReadOn = (side: APerson[]) => theyHaveAnsweredAndItIsBeingRead(side.filter((p) => input.beingRead?.has(p.participantId)).map((p) => p.name));
  const readerIsTheirs = !!input.readerParticipantId && theirs.some((p) => p.participantId === input.readerParticipantId);
  return {
    sides: [
      { name: ourName, yours: !readerIsTheirs, people: ours.map((p) => p.name), reading: readingOf(ours), beingRead: beingReadOn(ours) },
      { name: theirName, yours: readerIsTheirs, people: theirs.map((p) => p.name), reading: readingOf(theirs), beingRead: beingReadOn(theirs) },
    ],
    differences: differences.length ? differences : ['No difference between the two readings has been found so far.'],
  };
}

/**
 * The other company's name, never a guess: the organisation the record says they answer for (GroundParticipant.organisationGiven), where
 * every one of them gives the same one; else the one organisation their sign-ins belong to. Halima Juma of Safi Cleaners has only her
 * guest membership here, so without a name given the side is "The other side", never the role they hold here (D-258A).
 */
export async function theOtherCompanysName(prisma: any, organizationId: string, guests: { userId?: string | null; organisationGiven?: string | null }[]): Promise<string | null> {
  const oneOf = (names: string[]) => { const u = [...new Set(names.map((n) => n.trim()).filter(Boolean))]; return u.length === 1 ? u[0] : null; };
  const given = oneOf(guests.map((g) => String(g.organisationGiven ?? '')));
  if (given) return given;
  const guestUserIds = guests.map((g) => g.userId).filter((x): x is string => !!x);
  if (!guestUserIds.length) return null;
  const rows: any[] = (await Promise.resolve(prisma.organizationMembership?.findMany?.({
    where: { userId: { in: guestUserIds }, organizationId: { not: organizationId }, role: { not: 'GUEST' } },
    select: { organization: { select: { name: true } } },
  })).catch(() => [])) ?? [];
  return oneOf(rows.map((r) => String(r?.organization?.name ?? '')));
}

/**
 * THE TERMS EACH PERSON SET OUT IN THEIR CHECK-INS (D-040). Each item of their own read, with their words and Groundwork's short summary
 * of it, from every finished check-in on this agreement, latest last, whatever kind the record gave each line (D-341A). Halima Juma's KES 12,000 a month, her Saturdays, her 6 February
 * start and her KES 1,000 late fee are each one. Whoever runs the agreement reads every side's terms; a person reads their own, from the
 * lines they may read (who-may-read-a-line.ts).
 */
export async function theTermsEachPersonSetOut(prisma: any, groundId: string, reader: ALineReader, whoSeesTargets?: string | null): Promise<{ participantId: string; words: string | null; summary: string }[]> {
  const rows: any[] = (await Promise.resolve(prisma.checkIn?.findMany?.({
    where: { groundId, status: 'COMPLETED', ...(reader.kind === 'the lead' ? {} : { participantId: reader.kind === 'the person' ? reader.participantId : '__nobody__' }) },
    select: { id: true, participantId: true, sessionReport: true, completedAt: true },
    orderBy: { completedAt: 'asc' },
  })).catch(() => [])) ?? [];
  /* Every line the record keeps from their check-in, whatever kind the read gave it, with the summary the same read wrote (D-238). A side's
     terms are what its people said in answer to the agreement's questions: "We can start Saturday 6 February if Kevin says yes" filed as
     an intent and "we have insurance for that" filed as progress are terms all the same, and left the board when only TERM was read
     (D-341A, D-01-R1-03). A check-in with no lines gives each item of its read instead, as before. */
  const kept: any[] = (await Promise.resolve(prisma.recordEntry?.findMany?.({
    where: { checkInId: { in: rows.map((r) => r.id).filter(Boolean) }, disputedAt: null, ...theLinesThisReaderMayRead(reader, whoSeesTargets) },
    select: { checkInId: true, participantId: true, text: true, summary: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? [];
  return rows.flatMap((r) => {
    const terms = kept.filter((t) => t.checkInId === r.id && String(t.text ?? '').trim());
    if (terms.length) return terms.map((t) => ({ participantId: r.participantId, words: String(t.text).trim(), summary: String(t.summary ?? '').trim() }));
    return ((theAssessmentIn(r.sessionReport) as any)?.areas ?? [])
      .filter((a: any) => String(a?.item ?? '').trim())
      .map((a: any) => ({ participantId: r.participantId, words: String(a.words ?? '').trim() || null, summary: String(a.item).trim() }));
  });
}
