import * as crypto from 'crypto';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED } from '../grounds/a-ground-that-has-ended';
import { theRiskKeptOn, aRiskSaidInParts, theDayToActOn, theDayIn, afterTheRecordChanged } from '../board/the-risk-writer';
import { sendTheSameDay, type TheSameDayDoors, type HowItWent } from '../engagement/a-risk-told-the-same-day';
import { aRiskToldKey } from '../engagement/the-direct-morning';
import { nowToldOnce } from '../engagement/a-message-sent-once';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { understandHerAnswer, askTheModelForAnAnswer } from '../executive-onboarding/her-answer';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { whatWasDone } from './what-was-done';
import { A_MESSAGE_CARRIED_PROMPT_KEY, A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA } from './a-message-is-carried.prompt';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { theyMayReadThisRecord, theCheckInsWallFor, whoseRecordItIs } from '../board/who-may-read-a-record';
import { aboutOneOfThem, theLeadsLineAsAParticipantMayRead, theLeadsNamesOf } from '../reports/one-persons-circumstances-stay-their-own';

/**
 * A MESSAGE FOR A NAMED PERSON IS CARRIED TO THEM (Halden round 3, group 12; Hafsah's decision D2, 1 December 2026).
 *
 * WHAT HAPPENED. Four messages meant for somebody never reached them. Musa's plea to Ebele, five days before the MV Kribi Star, was answered
 * "Ebele will not see this until the report goes out". Zainab's "can you call Tunde?" got the blocker coaching line. Amal's chase of 28 October
 * was answered with a question and not passed on. Abubakar's two requests to Patience got "What would you like me to do with this?". And
 * Ebele's "Tell Musa to escalate" was said back as "ask them about escalate", with no ship, no cost and none of her words, while her share with
 * Amal ended in an untrue "forward those payment details". One cause: the team loop could only ask for an update, only a senior person could
 * give an instruction, and nothing could carry a message from a check-in to the lead.
 *
 * NOW. The one reading (who-a-message-is-for.ts) reads a message for a named person as `carry`, from anybody: the lead, a member or a reviewer.
 * The model then reads, once, who it is for among the people the sender can write to through Groundwork, the sender's own words for them, and
 * which lines of the record it is about, or names to share. It is said back in the sender's own words, with what the record holds about it (the
 * ship, its day, the cost of each day), and sent only on their yes (rule 4's fixed exception), the same day, as one message, by the one same-day
 * send path the risks use (engagement/a-risk-told-the-same-day.ts, sendTheSameDay). What they are told afterwards is made from what that send
 * returned, never before it (group 7's rule): "Nothing was sent" when nothing went.
 *
 * A SHARE is a carry of named record lines to a named person: said back line by line, with nothing else from the record, and sent on the yes of
 * the person who runs the check-in those lines are on.
 *
 * PRIVACY. A carried message holds only what the sender may already read: the person who runs a check-in reads all of its items; anybody else
 * only the items that are theirs. A message (not a share) holds only lines the person it goes to may read too, so the lead's own lines never
 * reach somebody in the check-in by being carried. A risk is said without the rule it rests on unless the team may read that rule, so the lead's
 * judgement and her private lines never travel. Bank and card numbers are hidden in the words and never said from a line. Nothing is stored with
 * the say-back but what was said back.
 *
 * It runs on the job machinery the standing instructions use: one `persistent_jobs` row of kind `carry:<id>` holds what was said back and waits
 * for the yes (state proposed, then done or stopped).
 */

export const CARRY = 'carry:';
export { A_MESSAGE_CARRIED_PROMPT_KEY, A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA };

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

export interface TheCarryDoors {
  prisma: any;
  engine: Engine;
  prompts?: Prompts;
  /** The one same-day send path (engagement/a-risk-told-the-same-day.ts). */
  send: TheSameDayDoors;
}

/** Somebody the sender can write to through Groundwork: the person who runs a check-in they are in, or somebody in a check-in with them. */
export interface APersonToCarryTo {
  name: string;
  first: string;
  userId: string | null;
  email: string | null;
  phone: string | null;
  /** The check-ins they run, among the sender's. */
  runs: string[];
  /** Their place in each of the sender's check-ins they are in, by check-in. */
  places: Record<string, string>;
  /** How they are listed for the model: "who runs “IDEC import duty exemptions”". */
  how: string;
}

/** A line of the record the sender may read, said in full sentences that name nobody's judgement. */
export interface ALineToCarry {
  itemId: string;
  groundId: string;
  name: string;
  /** The stored owner: whoever will do the thing (group 8). */
  ownerParticipantId: string | null;
  /** The person who said the line the record came from, which is whose the record is for who may read it (board/who-may-read-a-record.ts). */
  saidByParticipantId?: string | null;
  /** False where the line the record came from is gone or disputed: the board serves it to nobody, so only whoever runs the check-in carries it. */
  stands?: boolean;
  /** The line in full sentences, as it goes: the risk's own sentence, or the one the model wrote from the line inside the carry's one reading. */
  said: string;
  /** What the model is handed for a line with no sentence of its own yet: its name and details, bank details left out. Never sent to a person. */
  facts: string;
  /** The risk kept on it, when there is one, so the lead is not told it twice. */
  riskKey: string | null;
  bankDetailsLeftOut: boolean;
}

const firstOf = (name: string | null | undefined) => String(name ?? '').trim().split(/\s+/)[0] || '';
const fullName = (u: any) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();
const LIVE = (stage: unknown) => !/^(?:done|won|lost|dropped|closed|paid|cancelled|canceled)$/i.test(String(stage ?? '').trim());
const A_BANK_FIELD = /\b(?:account|acct|a\/c|iban|nuban|sort code|swift|card|bank details|routing)\b/i;
const quoted = (t: string) => `“${String(t ?? '').replace(/\s+/g, ' ').trim().replace(/^["“”']+|["“”']+$/g, '')}”`;
const listed = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const aSentence = (t: string) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s ? (/[.!?]$/.test(s) ? s : `${s}.`) : ''; };

/* ------------------------------------------------------------------------------------------------------------------ what the sender may reach */

/** The check-ins the sender runs or is in, that are running, with the people in them. */
async function theirCheckIns(prisma: any, organizationId: string, userId: string): Promise<any[]> {
  return ((await Promise.resolve(prisma.ground?.findMany?.({
    where: { organizationId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED] }, OR: [{ initiatorId: userId }, { participants: { some: { userId, leftAt: null } } }] },
    select: {
      id: true, label: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true,
      initiator: { select: { id: true, firstName: true, lastName: true, email: true, phoneNumber: true } },
      participants: { where: { leftAt: null }, select: { id: true, userId: true, email: true, nameGiven: true, partyType: true, managingOnly: true, createdAt: true, user: { select: { firstName: true, lastName: true, email: true, phoneNumber: true } } } },
    },
  })).catch(() => [])) ?? []) as any[];
}

/**
 * The people the sender can write to through Groundwork, once each, and the sender's own place in each check-in.
 *
 * WHERE PEOPLE DO NOT SEE EACH OTHER, ONLY THE PERSON WHO RUNS IT (Halden round 3, group 12 review). In a check-in where colleagues are not named
 * to each other (reports/peers-are-named.ts, the one rule the reports, the board and the conversation read), somebody who does not run it can
 * carry a message only to the person who runs it: offering anybody else would tell them who else is in it. `withheld` says some colleagues were
 * left out this way, so a message for somebody who is not offered is offered to the person who runs it instead, without saying whether the person
 * named is there.
 */
export async function whoTheyCanCarryTo(prisma: any, organizationId: string, userId: string): Promise<{ people: APersonToCarryTo[]; grounds: any[]; mine: Record<string, string>; withheld: boolean }> {
  const grounds = await theirCheckIns(prisma, organizationId, userId);
  const people: APersonToCarryTo[] = [];
  const mine: Record<string, string> = {};
  let withheld = false;
  const same = (p: APersonToCarryTo, a: { userId: string | null; email: string | null }) => (!!a.userId && p.userId === a.userId) || (!!a.email && !!p.email && p.email.toLowerCase() === a.email.toLowerCase());
  const add = (a: { userId: string | null; email: string | null; name: string; phone: string | null; groundId: string; place: string | null; runs: boolean; label: string }) => {
    if (a.userId && a.userId === userId) return;
    let p = people.find((x) => same(x, a));
    if (!p) {
      p = { name: a.name, first: firstOf(a.name), userId: a.userId, email: a.email, phone: a.phone, runs: [], places: {}, how: '' };
      people.push(p);
    }
    if (a.runs && !p.runs.includes(a.groundId)) p.runs.push(a.groundId);
    if (a.place) p.places[a.groundId] = a.place;
    p.how = [p.runs.length ? `who runs ${listed(grounds.filter((g) => p!.runs.includes(g.id)).map((g) => quoted(g.label)))}` : '', Object.keys(p.places).filter((g) => !p!.runs.includes(g)).length ? `in ${listed(grounds.filter((g) => p!.places[g.id] && !p!.runs.includes(g.id)).map((g) => quoted(g.label)))}` : ''].filter(Boolean).join(', and ');
  };
  for (const g of grounds) {
    for (const x of g.participants ?? []) if (x.userId === userId) mine[g.id] = x.id;
    const lead = g.initiator;
    if (lead) add({ userId: lead.id ?? g.initiatorId, email: lead.email ?? null, name: fullName(lead) || 'the person who runs it', phone: lead.phoneNumber ?? null, groundId: g.id, place: (g.participants ?? []).find((x: any) => x.userId === g.initiatorId)?.id ?? null, runs: true, label: g.label });
    if (g.initiatorId !== userId && !peersAreNamedOn(g, { participantId: mine[g.id] ?? null })) {
      if ((g.participants ?? []).some((x: any) => x.userId !== userId && x.userId !== g.initiatorId)) withheld = true;
      continue;
    }
    for (const x of g.participants ?? []) {
      if (x.userId === g.initiatorId) continue;
      add({ userId: x.userId ?? null, email: x.user?.email ?? x.email ?? null, name: fullName(x.user) || String(x.nameGiven ?? '').trim() || String(x.email ?? '').trim(), phone: x.user?.phoneNumber ?? null, groundId: g.id, place: x.id, runs: false, label: g.label });
    }
  }
  return { people: people.filter((p) => p.name), grounds, mine, withheld };
}

/**
 * MAY THIS PERSON READ THIS LINE. The board's rule, through the one function every reader of a record goes through
 * (board/who-may-read-a-record.ts): a record is the person's who said it; whoever runs the check-in reads every record; where people see each
 * other anybody in it does; where they do not, a person reads their own, those with nobody's name on them, and the lead's own (theLeadsParticipantId is passed). A record whose
 * line is gone or disputed is not served by the board at all, so only whoever runs the check-in carries it. And where people do not see each
 * other, the board takes out of a line that is not the reader's own any sentence about somebody else in the check-in; a carried line goes
 * whole, so such a line does not go to them at all.
 */
function mayRead(who: { userId: string | null; runs: string[]; places: Record<string, string> }, line: Pick<ALineToCarry, 'groundId' | 'ownerParticipantId' | 'saidByParticipantId' | 'stands' | 'said' | 'facts'>, grounds: any[]): boolean {
  const g = grounds.find((x) => x.id === line.groundId);
  if (!g) return false;
  const reader = { isLead: who.runs.includes(line.groundId), participantId: who.places[line.groundId] ?? null };
  if (reader.isLead) return true;
  /* Somebody who is not in that check-in reads nothing of it. */
  if (!reader.participantId || line.stands === false) return false;
  const wall = theCheckInsWallFor(g, reader);
  const whose = whoseRecordItIs(line);
  if (!theyMayReadThisRecord(reader, { participantId: whose }, wall)) return false;
  if (wall.peersSeeEachOther || (!!whose && whose === reader.participantId)) return true;
  const others = (g.participants ?? []).filter((p: any) => p.id !== reader.participantId && p.id !== wall.theLeadsParticipantId)
    .flatMap((p: any) => [fullName(p.user) || String(p.nameGiven ?? '').trim() || null, String(p.user?.firstName ?? '').trim().length > 2 ? String(p.user.firstName).trim() : null].filter(Boolean) as string[]);
  /* The lead's own line goes through the board's wall for it, which also keeps her doubts and views of the people in it from them; it goes only whole. */
  if (!!whose && whose === wall.theLeadsParticipantId) {
    const theOthers = { names: others, lead: theLeadsNamesOf(g.participants ?? [], g.initiatorId) } as any;
    return [line.said, line.facts].filter((t): t is string => !!t && !!t.trim()).every((t) => theLeadsLineAsAParticipantMayRead(t, theOthers).whole);
  }
  return !aboutOneOfThem(`${line.said ?? ''} ${line.facts ?? ''}`, { names: others } as any, true);
}

/**
 * ONE LINE OF THE RECORD, AS IT MAY GO TO ANYBODY. A risk kept on it (board/the-risk-writer.ts) is its own sentence: what it is, its latest useful
 * day (its money is in its own sentence), without the rule it rests on and without who should act. Any other line has no sentence yet: the model writes one in the
 * carry's one reading from its details (`facts`), and a line it writes none for is not carried. Field names are never strung together for a
 * person to read. Bank details are left out of what the model is handed.
 */
export function aLineOnRecord(item: { id: string; groundId: string; name: string; ownerParticipantId: string | null; saidByParticipantId?: string | null; fields: any }, today: string, theLead: string): ALineToCarry {
  const fields = item.fields && typeof item.fields === 'object' ? (item.fields as Record<string, unknown>) : {};
  const risk = theRiskKeptOn(fields);
  let bankDetailsLeftOut = false;
  let said = '';
  if (risk) {
    /* The team's sentence, which says its money only from the item's own facts: a carried line may reach somebody who does not run the check-in. */
    const { says } = aRiskSaidInParts({ ...risk, restsOn: null }, { today, reader: { runsIt: false, participantId: null }, nameOf: () => null, theLead });
    said = [says, theDayToActOn(risk.actBy, today)].filter(Boolean).join(' ');
  }
  const details = Object.entries(fields)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && String(v).trim())
    .filter(([k]) => { if (A_BANK_FIELD.test(k)) { bankDetailsLeftOut = true; return false; } return true; })
    .map(([k, v]) => `${k} ${String(v).trim()}`);
  const facts = withoutBankDetails(`${item.name}${details.length ? `. ${details.join('; ')}` : ''}`);
  const clean = withoutBankDetails(said);
  if (clean !== said) bankDetailsLeftOut = true;
  return { itemId: item.id, groundId: item.groundId, name: item.name, ownerParticipantId: item.ownerParticipantId, saidByParticipantId: item.saidByParticipantId ?? null, said: aSentence(clean), facts, riskKey: risk?.key ?? null, bankDetailsLeftOut };
}

/** Every live line the sender may read, said. */
async function theLinesTheyMayRead(prisma: any, organizationId: string, grounds: any[], sender: { userId: string; runs: string[]; places: Record<string, string> }, now: Date): Promise<ALineToCarry[]> {
  const ids = grounds.map((g) => g.id);
  if (!ids.length) return [];
  const stored: any[] = ((await Promise.resolve(prisma.workItem?.findMany?.({ where: { groundId: { in: ids } }, select: { id: true, groundId: true, name: true, stage: true, ownerParticipantId: true, sourceEntryId: true, fields: true } })).catch(() => [])) ?? []) as any[];
  /* Who said the line each record came from, read once for all of them: the board serves a record under its speaker, and not at all where the line is gone or disputed. */
  const sources = [...new Set(stored.map((i) => i.sourceEntryId).filter((x): x is string => !!x))];
  const said: any[] = sources.length ? ((await Promise.resolve(prisma.recordEntry?.findMany?.({ where: { id: { in: sources } }, select: { id: true, participantId: true, disputedAt: true } })).catch(() => [])) ?? []) as any[] : [];
  const lineOf = new Map(said.map((r) => [String(r.id), r]));
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const today = theDayIn(now, zone);
  return stored
    .filter((i) => LIVE(i.stage))
    .map((i) => {
      const line = i.sourceEntryId ? lineOf.get(String(i.sourceEntryId)) : null;
      const stands = !i.sourceEntryId || (!!line && !line.disputedAt);
      const said = aLineOnRecord({ id: String(i.id), groundId: String(i.groundId), name: String(i.name ?? ''), ownerParticipantId: i.ownerParticipantId ?? null, saidByParticipantId: line?.participantId ?? null, fields: i.fields }, today, firstOf(fullName(grounds.find((g) => g.id === i.groundId)?.initiator)) || 'The person who runs it');
      return { ...said, stands };
    })
    .filter((l) => mayRead(sender, l, grounds))
    .slice(0, 80);
}

/* ------------------------------------------------------------------------------------------------------------------ what is said */

/** What the sender is told before anything goes, and asked. Each sentence is what will go. */
export function theCarrySaidBack(a: { first: string; to: string; words: string | null; lines: ALineToCarry[]; share: boolean; instead?: { runs: string } | null }): string {
  const lines = a.lines.map((l) => l.said).join(' ');
  const bank = a.lines.some((l) => l.bankDetailsLeftOut) ? ' Bank details stay out of it.' : '';
  if (a.share) {
    const n = a.lines.length;
    const what = n === 1 ? 'this line' : `these ${aNumberInWords(n)} lines`;
    return `${a.first ? `${a.first}, ` : ''}I will send ${a.to} ${what} from your record today, and nothing else from it. ${lines}${bank}${a.words ? ` With ${n === 1 ? 'it' : 'them'}, your words as you wrote them. ${quoted(a.words)}` : ''} Shall I send ${n === 1 ? 'it' : 'them'}?`;
  }
  const record = a.lines.length ? ` With it, I will send what the record shows. ${lines}${bank}` : '';
  /* Offered to the person who runs their check-in instead, where colleagues do not see each other: never whether the person named is in it. */
  if (a.instead) return `${a.first ? `${a.first}, ` : ''}I can pass a message only to ${a.to}, who runs ${a.instead.runs}. I will send ${a.to} your message today, as you wrote it. ${quoted(a.words ?? '')}${record} Shall I send it?`;
  return `${a.first ? `${a.first}, ` : ''}I will send ${a.to} your message today, as you wrote it. ${quoted(a.words ?? '')}${record} Shall I send it?`;
}

/** What the person it is for receives. */
export function theCarriedMessage(a: { toFirst: string; fromFirst: string; words: string | null; lines: ALineToCarry[]; share: boolean; link: string | null }): string {
  const lines = a.lines.map((l) => l.said);
  const parts: string[] = [];
  if (a.share) {
    parts.push(`${a.toFirst ? `${a.toFirst}, ` : ''}${a.fromFirst} asked me to share ${lines.length === 1 ? 'this' : 'these'} from the record with you.`, ...lines);
    if (a.words) parts.push(`${a.fromFirst} wrote this for you. ${quoted(a.words)}`);
  } else {
    parts.push(`${a.toFirst ? `${a.toFirst}, ` : ''}${a.fromFirst} asked me to pass this to you today, as ${a.fromFirst} wrote it. ${quoted(a.words ?? '')}`);
    if (lines.length) parts.push(`Here is what the record shows about it. ${lines.join(' ')}`);
    parts.push(`To answer, write to ${a.fromFirst}, or tell me what to pass on.`);
  }
  if (a.link) parts.push(`You can see it with everything else on your board here ${a.link}`);
  return parts.join('\n\n');
}

/**
 * What the sender is told after the yes, made only from what the send returned, through the one function that says something was done
 * (what-was-done.ts, group 7): a send that went is said done; one that went nowhere ends "Nothing was changed."
 */
export function whatWasDoneWithTheCarry(how: HowItWent, a: { to: string; share: boolean; n: number }): string {
  const it = a.share ? (a.n === 1 ? 'the line' : `the ${aNumberInWords(a.n)} lines`) : 'your message';
  const rest = a.share ? ', and nothing else from your record' : '';
  const said: Record<NonNullable<HowItWent['went']>, string> = {
    whatsapp: `I have sent ${a.to} ${it} on WhatsApp${rest}.`,
    email: `I have sent ${a.to} ${it} by email${rest}.`,
    'email-held': `Nothing has reached ${a.to} yet. ${it.charAt(0).toUpperCase()}${it.slice(1)} is waiting to go by email, and goes as soon as ${a.to} can be written to.`,
  };
  return whatWasDone(how.went
    ? { kind: 'written', wrote: how.went, says: said[how.went] }
    : { kind: 'not written', why: `Nothing was sent. I could not reach ${a.to} on WhatsApp or by email, so please tell ${a.to} yourself.` });
}

export const NOTHING_SENT_ON_A_NO = (to: string) => `All right. I have not sent anything to ${to}.`;
export const WHO_IS_IT_FOR = (first: string) => `${first ? `${first}, ` : ''}I could not tell who this is for. Please send it again with the name of the person I should pass it to.`;
export const NOBODY_TO_SHARE = (first: string, to: string) => `${first ? `${first}, ` : ''}I could not find those things among what you may share from your record, so nothing will go to ${to}. Please say which items you mean.`;

/* ------------------------------------------------------------------------------------------------------------------ the waiting say-back */

/** The carry said back and waiting for this sender's yes, newest first. */
export async function theCarryWaiting(prisma: any, organizationId: string, userId: string): Promise<any | null> {
  const rows: any[] = ((await Promise.resolve(prisma.persistentJob?.findMany?.({ where: { organizationId, principalUserId: userId, state: 'proposed', kind: { startsWith: CARRY } } })).catch(() => [])) ?? []) as any[];
  return rows.filter((j) => String(j.kind).startsWith(CARRY)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null;
}

/** For the one reading: a carry waiting for their yes, so a short reply is read as an answer to it. */
export async function aCarryWaitingForTheReading(prisma: any, organizationId: string, userId: string | null): Promise<{ for: 'carry'; what: string } | null> {
  if (!userId) return null;
  const job = await theCarryWaiting(prisma, organizationId, userId).catch(() => null);
  return job ? { for: 'carry', what: `Groundwork said back a message to pass on and is waiting for their yes: ${String(job.details?.question ?? job.title ?? '')}` } : null;
}

/* ------------------------------------------------------------------------------------------------------------------ the one entry */

/**
 * A MESSAGE THE ONE READING SAID IS A CARRY. Their answer to a carry waiting is read first (their yes sends it, their no lets it go); otherwise
 * the message is read for who it is for and what it is about, said back, and kept waiting for their yes. Returns what they read, or null when it
 * cannot be carried (nobody to carry to), so the caller hands it on as before.
 */
/**
 * THEIR ANSWER TO THE CARRY WAITING FOR IT: their yes sends it, their no lets it go. Null where nothing waits, or where what they wrote is not a
 * yes or a no, so the caller reads it as anything else. Every door hears it here first, so a "yes" after a say-back is never read as an answer
 * to a check-in.
 */
export async function answerTheCarryWaiting(doors: TheCarryDoors, a: { organizationId: string; userId: string | null; message: string; now?: Date }): Promise<{ said: string; waiting: any } | { said: null; waiting: any | null }> {
  const { prisma } = doors;
  if (!a.userId || !String(a.message ?? '').trim()) return { said: null, waiting: null };
  const waiting = await theCarryWaiting(prisma, a.organizationId, a.userId).catch(() => null);
  if (!waiting) return { said: null, waiting: null };
  const reader = { readAnAnswer: (q: { question: string; text: string }) => askTheModelForAnAnswer(doors.engine as any, doors.prompts as any, q) };
  const answer = await understandHerAnswer(reader, { question: String(waiting.details?.question ?? ''), text: a.message });
  if (answer === 'no') {
    await prisma.persistentJob.update({ where: { id: waiting.id }, data: { state: 'stopped', nextAction: 'The answer was no.' } });
    return { said: NOTHING_SENT_ON_A_NO(String(waiting.details?.toFirst ?? 'them')), waiting };
  }
  if (answer === 'yes') {
    const me: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: a.userId }, select: { firstName: true } })).catch(() => null);
    return { said: await carryIt(doors, waiting, firstOf(me?.firstName) || '', a.now ?? new Date()), waiting };
  }
  return { said: null, waiting };
}

export async function hearACarry(doors: TheCarryDoors, a: { organizationId: string; userId: string | null; message: string; checkInId?: string | null; now?: Date }): Promise<string | null> {
  const { prisma } = doors;
  const now = a.now ?? new Date();
  if (!a.userId || !String(a.message ?? '').trim()) return null;
  const me: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: a.userId }, select: { firstName: true, lastName: true } })).catch(() => null);
  const first = firstOf(me?.firstName) || '';

  const answered = await answerTheCarryWaiting(doors, { ...a, now });
  if (answered.said !== null) return answered.said;
  /* Not a yes or a no: a new message to carry, which replaces the one waiting. */
  if (answered.waiting) await prisma.persistentJob.update({ where: { id: answered.waiting.id }, data: { state: 'stopped', nextAction: 'Replaced by a newer message.' } }).catch(() => undefined);

  const { people, grounds, mine, withheld } = await whoTheyCanCarryTo(prisma, a.organizationId, a.userId);
  if (!people.length || typeof doors.engine?.extract !== 'function') return null;
  const sender = { userId: a.userId, runs: grounds.filter((g) => g.initiatorId === a.userId).map((g) => g.id), places: mine };
  const lines = await theLinesTheyMayRead(prisma, a.organizationId, grounds, sender, now);
  const words = withoutBankDetails(String(a.message));
  const content = [
    `Who wrote: ${fullName(me) || 'somebody'}.`,
    '',
    'The people they can write to through Groundwork:',
    ...people.map((p, i) => `${i + 1}. ${p.name}${p.how ? `, ${p.how}` : ''}`),
    '',
    'The things on record they may read:',
    ...(lines.length ? lines.map((l, i) => `${i + 1}. ${l.name} (in ${quoted(grounds.find((g) => g.id === l.groundId)?.label ?? '')}). ${l.said ? `Said already: ${l.said}` : `Its details: ${l.facts}`}`) : ['None.']),
    '',
    `Their message: ${words.slice(0, 2000)}`,
  ].join('\n');
  const version = await doors.prompts?.getActive(A_MESSAGE_CARRIED_PROMPT_KEY).catch(() => null);
  const read: any = await doors.engine.extract(version?.content ?? A_MESSAGE_CARRIED_PROMPT, [{ role: 'user', content }], A_MESSAGE_CARRIED_SCHEMA, { fast: true }).catch(() => null);
  const n = Number(read?.to);
  const named = Number.isInteger(n) && n >= 1 && n <= people.length ? people[n - 1] : null;
  /* Where colleagues were left out because they do not see each other, a message for somebody not offered is offered to the one person who runs their check-in. */
  const runsTheirs = withheld && !named ? people.filter((p) => p.runs.length) : [];
  const to = named ?? (runsTheirs.length === 1 ? runsTheirs[0] : null);
  if (!to) return WHO_IS_IT_FOR(first);
  const instead = named ? null : { runs: listed(grounds.filter((g) => to.runs.includes(g.id)).map((g) => quoted(g.label))) };
  const share = read?.share === true;
  /* Each line goes as its own sentence: the risk's, or the one the model wrote from its details. A line with neither is not carried. */
  const written = new Map<number, string>();
  for (const w of Array.isArray(read?.said) ? read.said : []) {
    const k = Number(w?.line);
    const t = aSentence(withoutBankDetails(String(w?.says ?? '')).slice(0, 600));
    if (Number.isInteger(k) && t) written.set(k, t);
  }
  const chosen = (Array.isArray(read?.lines) ? read.lines : []).map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x >= 1 && x <= lines.length)
    .map((x: number) => ({ ...lines[x - 1], said: lines[x - 1].said || written.get(x) || '' }))
    .filter((l: ALineToCarry) => !!l.said);
  const unique = chosen.filter((l: ALineToCarry, i: number) => chosen.findIndex((c: ALineToCarry) => c.itemId === l.itemId) === i);
  /* A share widens who reads lines, so only the person who runs their check-in may make one; a message carries only what its reader may read too. */
  const carried: ALineToCarry[] = share ? unique.filter((l: ALineToCarry) => sender.runs.includes(l.groundId)) : unique.filter((l: ALineToCarry) => mayRead(to, l, grounds));
  if (share && !carried.length) return NOBODY_TO_SHARE(first, to.first);
  /* Offered to somebody else instead, the message goes whole, as they wrote it. */
  const theirWords = !instead && typeof read?.words === 'string' && read.words.trim() ? withoutBankDetails(read.words.trim()).slice(0, 1200) : share ? null : words.trim().slice(0, 1200);
  const question = theCarrySaidBack({ first, to: to.first, words: theirWords, lines: carried, share, instead });
  const checkIn: any = a.checkInId ? await Promise.resolve(prisma.checkIn?.findUnique?.({ where: { id: a.checkInId }, select: { groundId: true, participantId: true } })).catch(() => null) : null;
  await prisma.persistentJob.create({
    data: {
      organizationId: a.organizationId, principalUserId: a.userId, kind: `${CARRY}${crypto.randomUUID()}`, title: words.replace(/\s+/g, ' ').trim().slice(0, 140), state: 'proposed',
      nextAction: 'Waiting for the yes.', authorisedActorUserId: a.userId,
      details: {
        question, share, words: theirWords, lines: carried.map(({ facts: _f, ...l }) => l), fromFirst: first,
        to: { name: to.name, first: to.first, userId: to.userId, email: to.email, phone: to.phone, runs: to.runs },
        toFirst: to.first, proposedAt: now.toISOString(),
        ...(checkIn?.groundId ? { groundId: checkIn.groundId, participantId: checkIn.participantId ?? null } : {}),
      },
    },
  });
  return question;
}

/** On the yes: one message, the same day, by the one send path. What they read after is made from what it returned. */
async function carryIt(doors: TheCarryDoors, job: any, senderFirst: string, now: Date): Promise<string> {
  const { prisma } = doors;
  const d = job.details ?? {};
  const to = d.to ?? {};
  const lines: ALineToCarry[] = Array.isArray(d.lines) ? d.lines : [];
  const toFirst = String(to.first ?? d.toFirst ?? 'them');
  const runs: string[] = Array.isArray(to.runs) ? to.runs : [];
  const onTheirBoard = lines.find((l) => runs.includes(l.groundId));
  const base = String(doors.send.frontendUrl ?? '').replace(/\/$/, '');
  const link = onTheirBoard && base ? `${base}/grounds/${onTheirBoard.groundId}/board` : null;
  const fromFirst = String(d.fromFirst ?? senderFirst ?? '') || 'Somebody';
  const text = theCarriedMessage({ toFirst, fromFirst, words: d.words ?? null, lines, share: !!d.share, link });
  const entry = to.userId ? await theirRosterEntry(prisma, job.organizationId, to.userId, { phone: true }).catch(() => null) : null;
  const how = await sendTheSameDay(doors.send, {
    organizationId: job.organizationId, phone: entry?.phone ?? to.phone ?? null, email: to.email ?? null, text,
    subject: d.share ? `${fromFirst} shared something with you` : `A message from ${fromFirst}`, link, linkLabel: link ? 'Open your board' : null,
    kind: 'carried', mayGoToAPhone: true, emailWhenThePhoneHoldsIt: true, oneMessageKey: String(job.kind),
  }).catch(() => ({ went: null, heldOnThePhone: false } as HowItWent));
  const went = how.went !== null;
  await prisma.persistentJob.update({
    where: { id: job.id },
    data: { state: went ? 'done' : 'stopped', details: { ...d, confirmedAt: now.toISOString(), went: how.went }, nextAction: went ? 'Carried.' : 'It could not be sent.', lastMeaningfulContactAt: now },
  }).catch(() => undefined);
  if (went) {
    /* The lead told of a risk here is not told it again by the same-day sweep or her morning: one message. */
    for (const l of lines) if (l.riskKey && runs.includes(l.groundId)) await nowToldOnce(prisma, aRiskToldKey(l.itemId, l.riskKey), 'sent').catch(() => undefined);
    /* Said in a check-in, the words are read by the risk writer against the record, so what they change reaches the lead (group 11). */
    if (d.groundId && d.words && doors.engine?.extract) void afterTheRecordChanged({ prisma, anthropic: doors.engine as any }, d.groundId, { participantId: d.participantId ?? null, words: String(d.words), on: now });
  }
  return whatWasDoneWithTheCarry(how, { to: toFirst, share: !!d.share, n: lines.length });
}

/* ------------------------------------------------------------------------------------------------------------------ the check-in in the app */

/**
 * THE CHECK-IN IN THE APP IS A DOOR LIKE THE OTHERS (Halden round 3, group 12). A request for the lead typed in a check-in in the app is carried
 * the same day, by the same road as on WhatsApp and by email: the one reading, then the one carry (ExecutiveOnboardingService.aCarry). The
 * service that owns that road hands it here when it starts, so the conversation asks it without depending on it. Null where it is not a
 * message to carry, or nothing is registered (a test that builds the conversation alone), and the check-in carries on as before.
 */
type ACheckInsCarry = (a: { checkInId: string; message: string }) => Promise<string | null>;
let theCheckInsCarry: ACheckInsCarry | null = null;
export function aCheckInCarriesWith(carry: ACheckInsCarry | null): void {
  theCheckInsCarry = carry;
}
export async function carriedFromTheCheckIn(a: { checkInId: string; message: string }): Promise<string | null> {
  if (!theCheckInsCarry || !String(a.message ?? '').trim()) return null;
  return theCheckInsCarry(a).catch(() => null);
}
