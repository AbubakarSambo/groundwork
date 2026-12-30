import { button, headline, previewLine, quoted, say, type AWrittenEmail } from '../email/the-email-parts';
import { readDuties } from '../suites/who-holds-each-duty';
import { theAssessmentIn, whenItWasSaid, type TheAssessment } from './the-assessment';

/**
 * A COMPLAINT ABOUT THE LEAD GOES TO SOMEBODY ELSE, AND THE PERSON IS TOLD WHO (Hafsah, 3 November 2026, word for word: "A team
 * member's complaint about their lead is never shown to that lead anywhere they read; it goes privately to an admin, or HR where there
 * is one (and to someone else when the HR person is the lead, as in Joyce and Daniel's case), and the person is told exactly who will
 * see it.")
 *
 * WHO HEARS IT. Whoever the organisation says looks after HR (its duties, suites/who-holds-each-duty.ts), unless that is the lead or the
 * person complaining. Otherwise every admin of the organisation who is neither. When there is nobody, nobody else sees it, and the
 * person is told so plainly.
 *
 * HOW IT IS KEPT FROM THE LEAD. The conversation's assessment reads a complaint by its meaning and sets it aside, with everything read
 * from the same messages, before anything reads the assessment (withWhatIsAboutTheLeadSetAside); the one reader of the facts serves it
 * only to the person and whoever hears it (the-facts-on-record.ts). This file decides who, and writes what each of them reads.
 */
export interface SomeoneWhoHearsIt {
  userId: string;
  name: string;
  firstName: string;
  email: string | null;
  holds: 'HR' | 'an admin';
}

const nameOf = (u: { firstName?: string | null; lastName?: string | null }) => [u.firstName, u.lastName].map((x) => (x ?? '').trim()).filter(Boolean).join(' ');

export async function whoHearsAComplaintAbout(
  prisma: any,
  input: { organizationId: string; leadUserId: string; personUserId: string | null },
): Promise<SomeoneWhoHearsIt[]> {
  const notThem = (id: string | null | undefined): id is string => !!id && id !== input.leadUserId && id !== input.personUserId;
  const people = async (ids: string[], holds: SomeoneWhoHearsIt['holds']) => (((await Promise.resolve(prisma.user?.findMany?.({
    where: { id: { in: ids }, deletedAt: null }, select: { id: true, firstName: true, lastName: true, email: true },
  })).catch(() => [])) ?? []) as any[])
    .map((u) => ({ userId: String(u.id), name: nameOf(u), firstName: String(u.firstName ?? '').trim(), email: u.email ?? null, holds }))
    .filter((p) => p.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  const hr = (await readDuties(prisma, input.organizationId).catch(() => ({} as { hr?: string }))).hr;
  if (notThem(hr)) {
    const found = await people([hr], 'HR');
    if (found.length) return found;
  }
  const admins = (((await Promise.resolve(prisma.organizationMembership?.findMany?.({
    where: { organizationId: input.organizationId, role: 'ADMIN' }, select: { userId: true },
  })).catch(() => [])) ?? []) as any[]).map((m) => String(m.userId)).filter(notThem);
  return admins.length ? people([...new Set(admins)], 'an admin') : [];
}

const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** Who will see it, in one or two plain sentences, as the person is told it: the lead by first name, whoever hears it by full name. */
export function whoWillSeeIt(leadFirstName: string, people: SomeoneWhoHearsIt[], organisation: string | null): string {
  const lead = leadFirstName.trim() || 'Your lead';
  const where = organisation?.trim() || 'your organisation';
  if (!people.length) {
    return `${lead} will not see this. There is nobody else in ${where} who can look at a complaint about ${lead} yet, so for now nobody else will see it either.`;
  }
  if (people[0].holds === 'HR') return `${lead} will not see this. ${people[0].name}, who looks after HR, will see it, and nobody else will.`;
  if (people.length === 1) return `${lead} will not see this. ${people[0].name}, an admin of ${where}, will see it, and nobody else will.`;
  return `${lead} will not see this. ${listed(people.map((p) => p.name))}, the admins of ${where}, will see it, and nobody else will.`;
}

/**
 * WHAT THE CONVERSATION IS TOLD, for somebody who is not the lead. The model decides by meaning whether they are complaining about the
 * lead; the words it says about who sees it are written here, so the names are right.
 */
export function aComplaintAboutTheLeadBlock(leadFullName: string, leadFirstName: string, sentence: string): string {
  const lead = leadFirstName.trim() || leadFullName.trim();
  return [
    `IF THEY COMPLAIN ABOUT ${leadFullName.toUpperCase()}, WHO LEADS THIS CHECK-IN.`,
    `A complaint is anything they say against how ${lead} treats them, leads them, speaks to them or behaves. Read it by what they mean, in any words or language. Waiting on ${lead} for a piece of work, or disagreeing about the work, is not a complaint. Asking who can see this is not a complaint either. Asked what ${lead} has said, written or thinks about them, say only that you cannot tell them what somebody else said here, and go back to their work.`,
    `Only when they have actually made one, take it seriously and say this once, in your next reply, in these words: "${sentence}" Then carry on with them as before. Do not ask them to repeat it, do not defend ${lead}, and do not say it again later in this conversation.`,
  ].join('\n');
}

/**
 * The email to each person who hears it. What the complaint is about, who made it, about whom, in which check-in, and why it comes to
 * them. It DESCRIBES the complaint and never quotes it (round 52, H2a: the admin's copy quoted "She's clueless." word for word): the
 * read's own plain description (`what` on the item), each as its own sentence, with no quotation marks. Needs Hafsah: one line to
 * change if she prefers the person's words.
 */
export function theComplaintAsTheyReadIt(
  to: SomeoneWhoHearsIt,
  about: { personName: string; leadName: string; checkIn: string | null; on: string | null; organisation: string | null; again?: boolean },
  described: string[],
  link: string,
): AWrittenEmail {
  const person = about.personName;
  const first = person.split(/\s+/)[0] || person;
  const lead = about.leadName.split(/\s+/)[0] || 'their lead';
  /* A reader already told an earlier complaint from this check-in reads that this one is another, not the same mail again (R7-17). */
  const another = about.again ? 'another complaint' : 'a complaint';
  const said = described.map((d) => { const s = d.trim().replace(/^["“”']+|["“”']+$/g, ''); return `${s.charAt(0).toUpperCase()}${s.slice(1)}${/[.?!]$/.test(s) ? '' : '.'}`; });
  return {
    /* NOBODY IS NAMED BEFORE IT IS OPENED (Hafsah, 30 December 2026): the subject and the line beside it are read over a shoulder. */
    subject: 'Something private needs you',
    html: previewLine('Open this when you are alone') + headline(`${first} made ${another} about ${lead}`)
      + quoted(said.join(' '), `From ${first}’s ${about.checkIn ? `${about.checkIn} ` : ''}check-in${about.on ? `, ${about.on}` : ''}`)
      + say(`This came to you because ${to.holds === 'HR' ? 'you look after HR' : 'you are an admin'}. You may want to talk to ${first} about it. I haven’t told ${lead}.`)
      + button(link, 'Read it'),
  };
}

/**
 * Each complaint kept from the lead: what it is about, in the read's plain words; the person's own words it was read from; and the
 * messages it came from, by number and ConversationTurn id (null where the assessment holds none), in the order said; and when it was
 * said, by the one rule every surface dates words by (whenItWasSaid). Only the complaint.
 */
export function theComplaintsIn(a: TheAssessment | null): { says: string; words: string; messages: { n: number; turnId: string | null }[]; saidAt: string | null }[] {
  const turnOf = new Map((a?.messages ?? []).map((m) => [m.n, m.turnId]));
  return (a?.keptFromTheLead?.items ?? []).filter((i) => i.readAs === 'aboutTheLead' && (i.words.trim() || typeof i.what === 'string'))
    .map((i) => ({
      says: typeof i.what === 'string' && i.what.trim() ? i.what.trim() : 'They said something against how they are treated or led.',
      words: String(i.words ?? '').trim(),
      messages: [...new Set(i.from ?? [])].map((n) => ({ n, turnId: turnOf.get(n) ?? null })),
      saidAt: whenItWasSaid(a, i, null),
    }));
}

/** What each complaint kept from the lead is about, in the read's plain words, in the order said. Only the complaint itself. */
export function whatTheComplaintSays(a: TheAssessment | null): string[] {
  return theComplaintsIn(a).map((c) => c.says);
}

/** Read from a stored column, for a listener that has only the check-in. */
export const whatTheComplaintSaysIn = (column: unknown) => whatTheComplaintSays(theAssessmentIn(column));
