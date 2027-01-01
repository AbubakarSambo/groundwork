import * as crypto from 'crypto';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, howACheckInStands } from '../grounds/a-ground-that-has-ended';
import { theRecordChanged, theItemsAreReadAgainIn } from '../account/the-record-changed';
import { aRiskSaidInParts, theDayToActOn, theDayIn, theRisksOn, theRisksThisReaderMayRead, type ARiskKept } from '../board/the-risk-writer';
import { sendTheSameDay, type TheSameDayDoors, type HowItWent } from '../engagement/a-risk-told-the-same-day';
import { aRiskToldKey, theFactsUnder } from '../engagement/the-direct-morning';
import { nowToldOnce } from '../engagement/a-message-sent-once';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { readsTheOrganisationByDuty } from '../suites/who-holds-each-duty';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { whatTheyDoWithTheSayBack, type TheirReplyToASayBack } from './who-a-message-is-for';
import { theChannel, byEmail, onWhatsApp, whatWaitsBesideTheMailTheyRepliedTo } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { theWordsTheyWrote } from './the-reading-of-this-message';
import { aNumberInWords } from '../engagement/a-number-in-words';
import { whatWasDone } from './what-was-done';
import { CARRY, whenTheNightIsOver, whatHappenedToIt } from '../conversation/what-was-sent-through-groundwork';
import { aWordOnTheWork, theWorkAskedFor, workIsAskedFor, type AnAsk } from './the-work-asked-for';
import { clearTheWaitsTheRecordEnds } from '../conversation/a-wait-is-over-from-what-it-means';
import { A_MESSAGE_CARRIED_PROMPT_KEY, A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA } from './a-message-is-carried.prompt';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { theyMayReadThisRecord, theCheckInsWallFor, whoseRecordItIs } from '../board/who-may-read-a-record';
import { theFillerFor } from '../account/the-facts-said';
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

export { CARRY } from '../conversation/what-was-sent-through-groundwork';
export { A_MESSAGE_CARRIED_PROMPT_KEY, A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA };

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

export interface TheCarryDoors {
  prisma: any;
  engine: Engine;
  prompts?: Prompts;
  /** The one same-day send path (engagement/a-risk-told-the-same-day.ts). */
  send: TheSameDayDoors;
  /** Reads what the whole message changes in the work, before it is read as a message to pass on (what-a-message-changes-in-the-work.ts). */
  theWork?: (a: { organizationId: string; userId: string; message: string; now: Date }) => Promise<{ said: string } | null>;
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
/* Quote marks only around the sender's exact words; words I changed are said plainly, as mine (channels month, run 14, R14-4). */
const asSent = (t: string, exact?: boolean) => (exact ? quoted(t) : aSentence(String(t ?? '').replace(/^["“”']+|["“”']+$/g, '')));
const listed = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const aSentence = (t: string) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s ? (/[.!?]$/.test(s) ? s : `${s}.`) : ''; };

/* ------------------------------------------------------------------------------------------------------------------ what the sender may reach */

/** The check-ins the sender runs or is in, that are running, with the people in them. */
async function theirCheckIns(prisma: any, organizationId: string, userId: string): Promise<any[]> {
  return ((await Promise.resolve(prisma.ground?.findMany?.({
    where: { organizationId, status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED] }, OR: [{ initiatorId: userId }, { participants: { some: { userId, leftAt: null } } }] },
    select: {
      id: true, label: true, status: true, initiatorId: true, scenario: true, peersVisibleToEachOther: true,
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
  /*
   * AND THE PEOPLE ON THE ROSTER THEY ARE RESPONSIBLE FOR, IN A CHECK-IN OR NOT (channels month, run 9, R9-9). Groundwork passes what somebody
   * in no check-in sends to whoever runs the organisation, so the way back is open too: Amani's "Tell Faith yes, waive the reconnection fee"
   * was refused because Faith was in none of his check-ins. An admin reaches anybody on the organisation's list, as People shows it to them;
   * anybody else reaches the people who report to them. Still said back, and sent only on their yes.
   */
  const membership: any = await Promise.resolve().then(() => prisma.organizationMembership?.findUnique?.({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } })).catch(() => null);
  const me: any = await Promise.resolve().then(() => prisma.person?.findFirst?.({ where: { organizationId, linkedUserId: userId }, select: { externalId: true, managerExternalId: true } })).catch(() => null);
  /* Whoever reads the organisation by their duty reaches everybody on its list too: finance reads an invoice that is late, and asks who runs it to follow up (Busara demo, B4.4). */
  const readsEveryone = membership?.role === 'ADMIN' || await readsTheOrganisationByDuty(prisma, userId, organizationId);
  const onTheList = readsEveryone ? { organizationId, active: true } : me?.externalId ? { organizationId, active: true, managerExternalId: me.externalId } : null;
  const roster: any[] = onTheList ? ((await Promise.resolve().then(() => prisma.person?.findMany?.({ where: onTheList, select: { displayName: true, givenName: true, familyName: true, email: true, phone: true, linkedUserId: true, managerExternalId: true }, take: 200 })).catch(() => [])) ?? []) : [];
  /* And the person they report to, so "send it to Wanjiru, she is my manager" reaches her, in a check-in together or not (D-211). */
  const theirManager: any = me?.managerExternalId ? await Promise.resolve().then(() => prisma.person?.findFirst?.({ where: { organizationId, active: true, externalId: me.managerExternalId }, select: { displayName: true, givenName: true, familyName: true, email: true, phone: true, linkedUserId: true } })).catch(() => null) : null;
  const reportsToThem = (r: any) => !!me?.externalId && r.managerExternalId === me.externalId;
  for (const r of [...roster, ...(theirManager ? [{ ...theirManager, reportsTo: true }] : [])]) {
    const a = { userId: r.linkedUserId ?? null, email: r.email ?? null };
    if ((a.userId && a.userId === userId) || people.some((p) => same(p, a))) continue;
    const name = String(r.displayName || [r.givenName, r.familyName].filter(Boolean).join(' ')).trim();
    if (name && (a.email || r.phone)) people.push({ name, first: firstOf(r.givenName || name), userId: a.userId, email: a.email, phone: r.phone ?? null, runs: [], places: {}, how: r.reportsTo ? 'who you report to' : reportsToThem(r) && membership?.role !== 'ADMIN' ? 'who reports to you' : 'on your organisation\'s list' });
  }
  /* And whoever they named to act for them, so what Groundwork cannot do itself can be put to their own assistant (31 December 2026: a flight nobody was asked to book). */
  const assistants: any[] = (await Promise.resolve().then(() => prisma.delegate?.findMany?.({ where: { organizationId, principalUserId: userId, revokedAt: null } })).catch(() => [])) ?? [];
  for (const d of assistants) {
    const known = people.find((p) => same(p, { userId: d.delegateUserId ?? null, email: d.delegateEmail ?? null }));
    if (known) known.how = `your assistant${known.how ? `, ${known.how}` : ''}`;
    else if (d.delegateName && d.delegateEmail) people.push({ name: d.delegateName, first: firstOf(d.delegateName), userId: d.delegateUserId ?? null, email: d.delegateEmail, phone: null, runs: [], places: {}, how: 'your assistant' });
  }
  /* A first name two of them share is said in full wherever it is said, so a say-back names the one meant ("Musa Kiprono", D-194). */
  const named = people.filter((p) => p.name);
  const firsts = named.map((p) => p.first.toLowerCase());
  named.forEach((p, i) => { if (firsts.some((f, j) => j !== i && f === firsts[i])) p.first = p.name; });
  return { people: named, grounds, mine, withheld };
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
export function aLineOnRecord(
  item: { id: string; groundId: string; name: string; ownerParticipantId: string | null; saidByParticipantId?: string | null; fields: any }, today: string, theLead: string,
  /* The risk kept on it, only where the sender may read it, through the store's own reader wall (theRisksThisReaderMayRead). */
  risk: ARiskKept | null,
): ALineToCarry {
  const fields = item.fields && typeof item.fields === 'object' ? (item.fields as Record<string, unknown>) : {};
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
  /* Each risk the sender may read, from the one store through its own reader wall (one-source audit, R5): whoever runs the check-in reads every
     one, anybody else only those on their own records with words written for the team, never one read off an item's fields. */
  const riskOf = new Map<string, ARiskKept>();
  for (const g of grounds) {
    const reader = { runsIt: sender.runs.includes(g.id), participantId: sender.places[g.id] ?? null };
    if (!reader.runsIt && !reader.participantId) continue;
    const wall = theCheckInsWallFor(g, { participantId: reader.participantId, isLead: reader.runsIt });
    const risks = theRisksThisReaderMayRead(await theRisksOn(prisma, g.id).catch(() => []), reader, wall);
    /* The team's sentence, its facts filled as the person whose record it is reads them, the one it was written for (theFillerFor). */
    const fill = risks.length ? await theFillerFor(prisma, g.id, now) : null;
    for (const { itemId, risk, ...r } of risks) riskOf.set(itemId, { ...risk, says: { ...risk.says, toTheTeam: fill && risk.says.toTheTeam ? fill({ participantId: whoseRecordItIs(r), runsIt: false }, risk.says.toTheTeam) : risk.says.toTheTeam } });
  }
  return stored
    .filter((i) => LIVE(i.stage))
    .map((i) => {
      const line = i.sourceEntryId ? lineOf.get(String(i.sourceEntryId)) : null;
      const stands = !i.sourceEntryId || (!!line && !line.disputedAt);
      const said = aLineOnRecord({ id: String(i.id), groundId: String(i.groundId), name: String(i.name ?? ''), ownerParticipantId: i.ownerParticipantId ?? null, saidByParticipantId: line?.participantId ?? null, fields: i.fields }, today, firstOf(fullName(grounds.find((g) => g.id === i.groundId)?.initiator)) || 'The person who runs it', riskOf.get(String(i.id)) ?? null);
      return { ...said, stands };
    })
    .filter((l) => mayRead(sender, l, grounds))
    .slice(0, 80);
}

/* ------------------------------------------------------------------------------------------------------------------ what is said */

/**
 * WHETHER THE WORDS THAT GO ARE THE SENDER'S OWN, WORD FOR WORD (channels month, run 13, R13-8). Amani read "I have sent Zawadi your message by
 * email, as you wrote it. “Approve the 84,000 for the pickup. You can pay it today.”" He wrote "Zawadi can pay it today": the words were
 * turned to speak to her. A sent message says "as you wrote it" only when it is so, read from the words themselves, never from the model's say.
 */
export function wordForWord(words: string | null | undefined, message: string): boolean {
  const squashed = (t: string) => t.replace(/\s+/g, ' ').trim();
  return !!words && !!squashed(words) && squashed(message).includes(squashed(words));
}

/** What the sender is told before anything goes, and asked: their words as they go, and what the record shows about, by name. */
export function theCarrySaidBack(a: { first: string; to: string; words: string | null; lines: ALineToCarry[]; share: boolean; instead?: { runs: string } | null; exact?: boolean }): string {
  const lines = a.lines.map((l) => l.said).join(' ');
  const bank = a.lines.some((l) => l.bankDetailsLeftOut) ? ' Bank details stay out of it.' : '';
  if (a.share) {
    const n = a.lines.length;
    const what = n === 1 ? 'this line' : `these ${aNumberInWords(n)} lines`;
    return `${a.first ? `${a.first}, ` : ''}I will send ${a.to} ${what} from your record, and nothing else from it. ${lines}${bank}${a.words ? ` With ${n === 1 ? 'it' : 'them'}, ${a.exact ? 'your words as you wrote them' : 'this summary of your message'}. ${asSent(a.words, a.exact)}` : ''} Shall I send ${n === 1 ? 'it' : 'them'}?`;
  }
  /*
   * THEIR WORDS, OR A SUMMARY SAID TO BE ONE, AND NO "TODAY" (20-day run, retest 16, D-12-R16-06, D-08-R16-02). Grace read "I will send Lilian
   * this today, in your words. Grace Chelimo says ...": the model's version, in the third person, called her words, and "today" for a message
   * the night then held to 7am Monday. What goes is called her words only when it is word for word (wordForWord); otherwise it is called a
   * summary. When it goes is said only after the yes, from the send itself (whatWasDoneWithTheCarry).
   * Offered to the person who runs their check-in instead, where colleagues do not see each other: never whether the person named is in it.
   */
  const message = a.exact ? 'your message, as you wrote it.' : 'this summary of your message.';
  if (a.instead) return `${a.first ? `${a.first}, ` : ''}I can pass a message only to ${a.to}, who runs ${a.instead.runs}. I will send ${a.to} ${message} ${asSent(a.words ?? '', a.exact)} Shall I send it?`;
  return `${a.first ? `${a.first}, ` : ''}I will send ${a.to} ${message} ${asSent(a.words ?? '', a.exact)} Shall I send it?`;
}

/** What the person it is for receives. */
export function theCarriedMessage(a: { toFirst: string; fromFirst: string; words: string | null; lines: ALineToCarry[]; share: boolean; link: string | null; exact?: boolean; /** It asks for work, which stays on their list until it is done. */ asks?: boolean }): string {
  const lines = a.lines.map((l) => l.said);
  const parts: string[] = [];
  /* Whose words they are, so an "I" in them reads as the sender (D-348M), and a summary is said to be one (D-12-R16-06). */
  if (a.share) {
    parts.push(`${a.toFirst ? `${a.toFirst}, ` : ''}${a.fromFirst} asked me to share ${lines.length === 1 ? 'this' : 'these'} from the record with you.`, ...lines);
    if (a.words) parts.push(`${a.fromFirst} ${a.exact ? 'wrote this for you' : `asked me to tell you this, and it is my summary of what ${a.fromFirst} said`}. ${asSent(a.words, a.exact)}`);
  } else {
    parts.push(`${a.toFirst ? `${a.toFirst}, ` : ''}${a.fromFirst} asked me to pass this to you${a.exact ? `, as ${a.fromFirst} wrote it` : `. This is my summary of what ${a.fromFirst} said`}. ${asSent(a.words ?? '', a.exact)}`);
    parts.push(a.asks ? `Tell me here how it goes, or if anything is in your way, and I will keep ${a.fromFirst} informed.` : `To answer, write to ${a.fromFirst}, or tell me what to pass on.`);
  }
  if (a.link) parts.push(`You can see it with everything else on your board here ${a.link}`);
  return parts.join('\n\n');
}

/** A time as a person says it, in the organisation's day: "7am on Thursday 14 January". */
/**
 * What the sender is told after the yes, made only from what the send returned, through the one function that says something was done
 * (what-was-done.ts, group 7): a send that went is said done; one that went nowhere ends "Nothing was changed."
 */
export function whatWasDoneWithTheCarry(how: HowItWent, a: { to: string; share: boolean; n: number; words?: string | null; exact?: boolean; goesAt?: Date | null; zone?: string; now?: Date }): string {
  /* Changed and agreed to in one reply, with no say-back of the changed words, so they read what went: their words where they are word for word, otherwise "this", what went. */
  const it = a.share ? (a.n === 1 ? 'the line' : `the ${aNumberInWords(a.n)} lines`) : a.words && !a.exact ? 'this summary of your message' : 'your message';
  const rest = a.share ? ', and nothing else from your record.' : a.words ? `${a.exact ? ', as you wrote it' : ''}. ${asSent(a.words, a.exact)}` : '.';
  const said: Record<NonNullable<HowItWent['went']>, string> = {
    whatsapp: `I have sent ${a.to} ${it} on WhatsApp${rest}`,
    email: `I have sent ${a.to} ${it} by email${rest}`,
    'email-held': `Nothing has reached ${a.to} yet. ${whatHappenedToIt({ went: 'email-held', on: a.now ?? new Date(), goesAt: a.goesAt ?? null }, a.to, a.zone ?? THE_PRODUCTS_OWN_ZONE, a.now ?? new Date())}`,
  };
  return whatWasDone(how.went
    ? { kind: 'written', wrote: how.went, says: said[how.went] }
    : { kind: 'not written', why: `Nothing was sent. I could not reach ${a.to} on WhatsApp or by email, so please tell ${a.to} yourself.` });
}

/* Only that message: another one may have gone to them already (D-309A: "I have not sent anything to Wanjiru" after her commission message went). */
export const NOTHING_SENT_ON_A_NO = (...to: string[]) => `All right. I have not sent ${to.length > 1 ? 'those messages' : 'that message'} to ${listed([...new Set(to)])}.`;
export const NOBODY_TO_SHARE = (first: string, to: string) => `${first ? `${first}, ` : ''}I could not find those things among what you may share from your record, so nothing will go to ${to}. Please say which items you mean.`;

/* ------------------------------------------------------------------------------------------------------------------ the waiting say-back */

/**
 * EVERY MESSAGE SAID BACK AND WAITING FOR THIS SENDER'S YES, newest first. One message of theirs may ask for several to be passed on, to several
 * people; all of them said back in one reply wait together, and one yes sends them all. A newer one used to take the place of the one before.
 */
export async function theCarriesWaiting(prisma: any, organizationId: string, userId: string, anyChannel = false): Promise<any[]> {
  const rows: any[] = ((await Promise.resolve(prisma.persistentJob?.findMany?.({ where: { organizationId, principalUserId: userId, state: 'proposed', kind: { startsWith: CARRY } } })).catch(() => [])) ?? []) as any[];
  /* A message waiting for a yes waits on the channel it was said back on, as a say-back does (waitingHere): Mercy's email say-back was let go by
     a WhatsApp message about a taxi, so her email "Yes, send it." found nothing waiting and was asked who it was for (D-243M). */
  const jobs = rows.filter((j) => String(j.kind).startsWith(CARRY)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const channel = anyChannel ? jobs[0]?.details?.channel ?? theChannel() : theChannel();
  const waiting: any[] = [];
  /*
   * AN OFFER WAITS THROUGH ONE SIDE QUESTION, as a decision does (aDecisionWaitsThroughOneSideQuestion), and then lapses, so a message never waits
   * on for days (D-12-R29-01: Grace's old offer to Lilian was sent by "Okay. Then what is left for me to do on the Chemka 2 pump?"). It used to
   * lapse at the first thing said after it, so a lead who asked "What is overdue this week?" and then wrote "Yes, send it" was asked again and
   * nothing went (31 December 2026). A newer offer takes its place at once. What was said since goes with it (`since`), so it is read beside it.
   */
  for (const job of jobs.filter((j) => (j.details?.channel ?? theChannel()) === channel)) {
    const since = await whatWasSaidSince(prisma, organizationId, userId, job);
    if (since.length > 1 || since.some((s) => waiting.some((newer) => holds(s, newer)))) await letGo(prisma, [job], LAPSED);
    else waiting.push({ ...job, since: since[0] ?? null });
  }
  return waiting;
}

/** The newest of them, for a caller that only needs to know one waits. */
export async function theCarryWaiting(prisma: any, organizationId: string, userId: string, anyChannel = false): Promise<any | null> {
  return (await theCarriesWaiting(prisma, organizationId, userId, anyChannel))[0] ?? null;
}

/** What they were asked about the messages waiting, as one text; numbered when there are several, so their reply can be about some of them. */
export function whatTheyWereAsked(waiting: any[]): string {
  const asked = waiting.map((j) => String(j.details?.question ?? ''));
  const since = waiting.find((j) => j.since)?.since;
  return `${asked.length > 1 ? asked.map((q, i) => `${i + 1}. ${q}`).join('\n') : asked[0] ?? ''}${since ? `\n\n(Groundwork has said this to them since: "${String(since).replace(/\s+/g, ' ').trim().slice(-600)}" A yes or a no on its own answers any question in that. It answers what waits above only when their words say so, as "Yes, send it" does.)` : ''}`;
}

async function letGo(prisma: any, jobs: any[], nextAction: string): Promise<void> {
  for (const job of jobs) await Promise.resolve(prisma.persistentJob.update({ where: { id: job.id }, data: { state: 'stopped', nextAction } })).catch(() => undefined);
}

const LAPSED = 'Their next reply did not take it up.';

/** Their newest message to carry, where it lapsed unanswered; null where a newer one was made or it ended any other way. */
async function theOfferThatLapsed(prisma: any, organizationId: string, userId: string): Promise<any | null> {
  const rows: any[] = ((await Promise.resolve(prisma.persistentJob?.findMany?.({ where: { organizationId, principalUserId: userId, kind: { startsWith: CARRY } } })).catch(() => [])) ?? []) as any[];
  const job = rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  return job?.state === 'stopped' && job?.nextAction === LAPSED ? job : null;
}

/** Whether what was said holds this offer, whatever its quote marks became when it was kept. */
const holds = (said: string, job: any): boolean => {
  const bare = (t: unknown) => String(t ?? '').replace(/[^\p{L}\p{N}]+/gu, '');
  return bare(said).includes(bare(job.details?.question));
};

/**
 * What Groundwork has said to them since this offer, in Ask or in a check-in, other than the offer itself. Since the offer and up to now: two turns
 * dated later than the reply being read let Adam's offer go, so his "Yes, send it" was offered back to him and nothing went (31 December 2026).
 */
async function whatWasSaidSince(prisma: any, organizationId: string, userId: string, job: any): Promise<string[]> {
  const createdAt = { gt: new Date(job.createdAt), lte: new Date() };
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId, linkedUserId: userId }, select: { externalId: true } })).catch(() => null);
  const inAsk: any[] = me?.externalId ? ((await Promise.resolve(prisma.assistantTurn?.findMany?.({ where: { organizationId, personExternalId: me.externalId, role: 'assistant', createdAt }, select: { content: true } })).catch(() => [])) ?? []) as any[] : [];
  const inACheckIn: any[] = ((await Promise.resolve(prisma.conversationTurn?.findMany?.({ where: { role: 'AI', createdAt, checkIn: { participant: { userId, ground: { organizationId } } } }, select: { content: true } })).catch(() => [])) ?? []) as any[];
  return [...inAsk, ...inACheckIn].map((t) => String(t.content ?? '')).filter((said) => said.trim() && !holds(said, job));
}

/**
 * WHAT ELSE THEY ASKED BESIDE A MESSAGE THAT WENT AT ONCE (D-243M, day 02 retest 4). Thandiwe's "Please tell Riaan the fixed asset register
 * reconciliation is late and I need it by 25 January. Put the 25th on his record as his deadline too." went to Riaan at once, and the deadline,
 * kept on the carry as `rest`, was read again as a message to pass on: "Is this for Riaan Botha or for Sipho Dlamini?", then her answer was
 * made into a message to Riaan. The rest is handed back once, to be answered by Ask's own road, and taken off the carry.
 */
export async function theRestOfWhatWentAtOnce(prisma: any, organizationId: string, userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const rows: any[] = ((await Promise.resolve(prisma.persistentJob?.findMany?.({ where: { organizationId, principalUserId: userId, kind: { startsWith: CARRY } } })).catch(() => [])) ?? []) as any[];
  const job = rows.filter((j) => String(j.kind).startsWith(CARRY)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const rest = String(job?.details?.rest ?? '').trim();
  if (!rest) return null;
  await Promise.resolve(prisma.persistentJob.update({ where: { id: job.id }, data: { details: { ...job.details, rest: null } } })).catch(() => undefined);
  return rest;
}

/** A message said back, and their reply about something else: it lapses with that reply, so they are told once that it did not go (R11-5, D-12-R29-01). */
export function theCarryStillWaits(job: any): string {
  const to = String(job?.details?.toFirst ?? job?.details?.to?.first ?? '').trim();
  return `I have not sent your message${to ? ` to ${to}` : ''}. Ask me again if you still want it sent.`;
}

/** For the one reading: a carry waiting for their yes, so a short reply is read as an answer to it. */
export async function aCarryWaitingForTheReading(prisma: any, organizationId: string, userId: string | null): Promise<{ for: 'carry'; what: string } | null> {
  if (!userId) return null;
  const waiting = await theCarriesWaiting(prisma, organizationId, userId).catch(() => []);
  const job = waiting[0];
  return job ? { for: 'carry', what: waiting.length === 1 && job.details?.asksWho ? `Groundwork asked who their message is for and is waiting for their answer: ${String(job.details.question ?? '')} Their message: ${String(job.title ?? '')}` : `Groundwork said back ${waiting.length > 1 ? 'messages' : 'a message'} to pass on and is waiting for their yes: ${whatTheyWereAsked(waiting)}` } : null;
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
/** Their reply, already read beside everything offered with these messages (theReplyToWhatWasOfferedTogether), which asks again itself about the rest. */
export type TheirReplyReadAlready = { ids: string[]; does: 'yes' | 'no' | 'changes'; andYes?: boolean };

export async function answerTheCarryWaiting(doors: TheCarryDoors, a: { organizationId: string; userId: string | null; message: string; now?: Date; about?: TheirReplyReadAlready }): Promise<{ said: string; waiting: any; besides?: string } | { said: null; waiting: any | null; change?: { andYes: boolean }; still?: any[] }> {
  const { prisma } = doors;
  if (!a.userId || !String(a.message ?? '').trim()) return { said: null, waiting: null };
  const here = await theCarriesWaiting(prisma, a.organizationId, a.userId).catch(() => []);
  /*
   * A YES TO A MESSAGE SAID BACK ON ANOTHER CHANNEL IS ITS YES, AND NEVER A MESSAGE OF ITS OWN (day 01 retest 13, D-309A). Mercy's message was said
   * back by email and her "Yes please." came in the app, where nothing waited, so it was offered as the message: "I will send Wanjiru your message
   * today, as you wrote it. “Yes please.”". A message waiting elsewhere is read for her yes only; anything else leaves it waiting there, as it was.
   */
  const all = here.length ? here : await theCarriesWaiting(prisma, a.organizationId, a.userId, true).catch(() => []);
  if (!all.length) return { said: null, waiting: null };
  /* The one reader of every say-back (whatTheyDoWithTheSayBack): a yes with something else beside it is a yes, so "Yes send it. Also ..." sends
     it, and never stops it as if replaced (D-212, D-178). What was said beside it is the caller's to answer. Unread, nothing waiting is settled. */
  /* By email, beside the mail they replied to, so the model reads whether their words answer this offer or that mail (D-244M, D-12-R15-01). */
  /* Only the model's read of their reply as a yes sends it (D-12-R29-01): unread, nothing goes. */
  const read: TheirReplyToASayBack | null = a.about ? { does: a.about.does, andYes: a.about.andYes }
    : await whatTheyDoWithTheSayBack(doors.engine as any, doors.prompts as any, { message: a.message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(whatTheyWereAsked(all)) });
  if (!here.length && read?.does !== 'yes') return { said: null, waiting: null };
  /* Asked who one is for: what they say, other than a yes or a no to the others, answers that, and is read with what they first wrote; nothing is sent on it. */
  const unsure = all.find((j) => j.details?.asksWho && (!a.about || a.about.ids.includes(String(j.id))));
  if (unsure && read?.does !== 'no' && !(read?.does === 'yes' && all.length > 1)) return { said: null, waiting: unsure, change: { andYes: false }, still: a.about ? [] : all.filter((j) => j !== unsure) };
  /* The ones they mean: all of them, or those they named. One nobody can be sent to yet, because who it is for is still asked, waits on. */
  const named = all.filter((j, i) => (a.about ? a.about.ids.includes(String(j.id)) : read?.which?.includes(i + 1)));
  const meant = (named.length ? named : all).filter((j) => read?.does !== 'yes' || !j.details?.asksWho);
  const still = a.about ? [] : all.filter((j) => !meant.includes(j));
  const waiting = meant[0] ?? all[0];
  if (read?.does === 'no') {
    await letGo(prisma, meant, 'The answer was no.');
    return { said: andWhatStillWaits(NOTHING_SENT_ON_A_NO(...meant.map((j) => String(j.details?.toFirst ?? 'them'))), still), waiting };
  }
  if (read?.does === 'yes') {
    const me: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: a.userId }, select: { firstName: true } })).catch(() => null);
    const said: string[] = [];
    for (const job of [...meant].reverse()) said.push(await carryIt(doors, job, firstOf(me?.firstName) || '', a.now ?? new Date()));
    /* What they said beside the yes, kept on the newest message, so every door hands it on once to be answered with the yes (theRestOfWhatWentAtOnce):
       Mercy's "when is my next check-in?" beside her message to Wanjiru was answered only when she asked again, on WhatsApp and by email (D-243M). */
    if (read.besides) {
      const row: any = await Promise.resolve(prisma.persistentJob?.findUnique?.({ where: { id: all[0].id }, select: { details: true } })).catch(() => null);
      await Promise.resolve(prisma.persistentJob?.update?.({ where: { id: all[0].id }, data: { details: { ...(row?.details ?? all[0].details ?? {}), rest: read.besides } } })).catch(() => undefined);
    }
    return { said: andWhatStillWaits(said.join(' '), still), waiting, ...(read.besides ? { besides: read.besides } : {}) };
  }
  /* A change to what was said back is read with it, for the same person; with a yes beside it, it goes changed (D-228, D-235). */
  if (read?.does === 'changes') return { said: null, waiting, change: { andYes: read.andYes === true }, still: a.about ? [] : all.filter((j) => j !== waiting) };
  return { said: null, waiting };
}

/** What was done, and then the messages they have not answered yet, asked again as they were, so none is let go by a reply about another. */
function andWhatStillWaits(said: string, still: any[]): string {
  return [said, ...still.map((j) => String(j.details?.question ?? ''))].filter(Boolean).join('\n\n');
}

export async function hearACarry(doors: TheCarryDoors, a: { organizationId: string; userId: string | null; message: string; checkInId?: string | null; now?: Date; oneOfSeveral?: boolean; about?: TheirReplyReadAlready }): Promise<string | null> {
  const now = a.now ?? new Date();
  if (!a.userId || !String(a.message ?? '').trim()) return null;
  /* For one of several things they asked in one message, a carry waiting is left as it is. */
  const answered = a.oneOfSeveral ? { said: null, waiting: null } : await answerTheCarryWaiting(doors, { ...a, now });
  /* A yes with something else beside it: the yes went, and the rest is Ask's to answer by its own road (withWhatElseTheySaid), never put back
     through this reader as a message to pass on (D-256A: "How many leave days have I got left" came back as "Who should I pass that on to"). */
  if (answered.said !== null) return answered.said;
  const theirWork = doors.theWork && !answered.waiting && !a.oneOfSeveral ? await doors.theWork({ organizationId: a.organizationId, userId: a.userId, message: a.message, now }) : null;
  if (theirWork?.said) return theirWork.said;
  const said = await theMessageToCarry(doors, { ...a, userId: a.userId, now }, answered);
  return said && 'still' in answered && answered.still?.length ? andWhatStillWaits(said, answered.still) : said;
}

/** One message to pass on: who it is for, what they will read, and said back for a yes. */
async function theMessageToCarry(doors: TheCarryDoors, a: { organizationId: string; userId: string; message: string; checkInId?: string | null; now: Date; oneOfSeveral?: boolean }, answered: { waiting: any | null; change?: { andYes: boolean } }): Promise<string | null> {
  const { prisma } = doors;
  const now = a.now;
  const me: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: a.userId }, select: { firstName: true, lastName: true } })).catch(() => null);
  const first = firstOf(me?.firstName) || '';
  /* Not a yes or a no: a new message to carry, which replaces the one waiting. */
  if (answered.waiting) await prisma.persistentJob.update({ where: { id: answered.waiting.id }, data: { state: 'stopped', nextAction: 'Replaced by a newer message.' } }).catch(() => undefined);
  /* A change to the message waiting: read with what they first wrote, for the person already settled, and sent at once when they said yes with it. */
  const change = answered.waiting ? answered.change ?? null : null;
  /* AN OFFER THAT LAPSED KEEPS WHOM IT NAMED (retest 31, D-12-R31-03). Grace's offer to tell Lilian lapsed when she asked about her next check-in
     first; her "Okay." was then read as a new message, and she was asked who it was for. Where nothing waits, or something was said since, their
     words are read against that offer alone, by the one reader of a say-back: one that takes it up is said back again for the same person, never sent on it. */
  const lapsed = answered.waiting?.since ? answered.waiting : answered.waiting || a.oneOfSeveral ? null : await theOfferThatLapsed(prisma, a.organizationId, a.userId);
  const takenUp = lapsed ? await whatTheyDoWithTheSayBack(doors.engine as any, doors.prompts as any, { message: a.message, sayBack: String(lapsed.details?.question ?? '') }) : null;
  if (lapsed && takenUp?.does === 'no') return NOTHING_SENT_ON_A_NO(String(lapsed.details?.toFirst ?? 'them'));
  const was: any = change ? answered.waiting : takenUp?.does === 'yes' || takenUp?.does === 'changes' ? lapsed : null;
  const before: any = was ? was.details ?? {} : null;

  const { people, grounds, mine, withheld } = await whoTheyCanCarryTo(prisma, a.organizationId, a.userId);
  if (!people.length || typeof doors.engine?.extract !== 'function') return null;
  const sender = { userId: a.userId, runs: grounds.filter((g) => g.initiatorId === a.userId).map((g) => g.id), places: mine };
  const lines = await theLinesTheyMayRead(prisma, a.organizationId, grounds, sender, now);
  const fromGround: any = a.checkInId ? await Promise.resolve(prisma.checkIn?.findUnique?.({ where: { id: a.checkInId }, select: { groundId: true } })).catch(() => null) : null;
  const cameFrom: string | null = grounds.find((g) => g.id === fromGround?.groundId)?.label ?? null;
  /* A change is read with the waiting message's own words, never its title, which is what they wrote before it was put to that person. */
  const words = withoutBankDetails(before ? `${String(before.words || was.title || '')}\nThen they said, about the message to ${before.toFirst ?? 'them'}: ${a.message}` : String(a.message));
  /* What they wrote themselves, the one thing "as you wrote it" is checked against: this message whole, and what they first wrote where this changes it. */
  const theirOwn = withoutBankDetails([before ? String(was.title ?? '') : '', theWordsTheyWrote(String(a.message))].filter(Boolean).join('\n'));
  /* What the message is called wherever it is listed: one of several is called by its own words, not by how the whole message began. */
  const title = (a.oneOfSeveral ? words : theirOwn).replace(/\s+/g, ' ').trim().slice(0, 140);
  const content = [
    `Who wrote: ${fullName(me) || 'somebody'}.`,
    '',
    'The people they can write to through Groundwork:',
    ...people.map((p, i) => `${i + 1}. ${p.name}${p.how ? `, ${p.how}` : ''}`),
    '',
    /* How each of their check-ins stands, from the one owner, so a note for people in one waiting for an admin is said as waiting for them all (D-188). */
    'Their check-ins:',
    ...grounds.map((g, i) => `${i + 1}. ${quoted(g.label)}${howACheckInStands(g.status)}.`),
    '',
    'The things on record they may read:',
    ...(lines.length ? lines.map((l, i) => `${i + 1}. ${l.name} (in ${quoted(grounds.find((g) => g.id === l.groundId)?.label ?? '')}). ${l.said ? `Said already: ${l.said}` : `Its details: ${l.facts}`}`) : ['None.']),
    '',
    /* Where they wrote it: a name two people share is read first as the one in that check-in (D-194: "Musa" in Achieng's own check-in, with
       Musa Kiprono in it, was asked as "Musa Kiprono or Musa Ibe?"). */
    ...(cameFrom ? [`They wrote this in their check-in ${quoted(cameFrom)}.`, ''] : []),
    `Their message: ${words}`,
  ].join('\n');
  const version = await doors.prompts?.getActive(A_MESSAGE_CARRIED_PROMPT_KEY).catch(() => null);
  const read: any = await doors.engine.extract(version?.content ?? A_MESSAGE_CARRIED_PROMPT, [{ role: 'user', content }], A_MESSAGE_CARRIED_SCHEMA, { fast: true }).catch(() => null);
  /*
   * A NOTE FOR EVERYONE IN ONE CHECK-IN (D-188: Patrick's "Let everyone in D2R Field plan know ..." was carried to one person, or offered one at a time).
   * Only the person who runs it sends to everyone in it. Said back with each name before anything goes; one message each on the yes. A check-in nobody
   * has been invited to yet is said plainly, and nothing is sent or kept.
   */
  const e = Number(read?.everyone);
  const forAll = Number.isInteger(e) && e >= 1 && e <= grounds.length ? grounds[e - 1] : null;
  if (forAll && sender.runs.includes(forAll.id)) {
    const each = people.filter((p) => p.places[forAll.id] && p.userId !== a.userId);
    const names = listed(each.map((p) => p.first));
    const note = typeof read?.words === 'string' && read.words.trim() ? withoutBankDetails(read.words.trim()) : words.trim();
    if (!each.length) return `${first ? `${first}, there` : 'There'} is nobody in ${quoted(forAll.label)} besides you yet, so there is nobody to send this to.`;
    if (['AWAITING_APPROVAL', 'AWAITING_LEAD'].includes(String(forAll.status))) {
      return `${first ? `${first}, nobody` : 'Nobody'} has been invited to ${quoted(forAll.label)} yet${howACheckInStands(forAll.status).replace(/^, and it is/, ', because it is').replace(/, so nobody has been invited to it yet$/, '')}. I have not sent or kept your note. Once ${each.length === 1 ? `${names} is` : `${names} are`} invited, tell me again and I will send it to ${each.length === 1 ? 'them' : 'each of them'}.`;
    }
    const exactAll = wordForWord(note, theirOwn);
    const question = `${first ? `${first}, ` : ''}I will send this to everyone in ${quoted(forAll.label)}, which is ${names}, as one message each${exactAll ? ', as you wrote it' : ''}.${exactAll ? '' : ' It is my summary of your message.'} ${asSent(note, exactAll)} Shall I send it?`;
    await prisma.persistentJob.create({
      data: {
        organizationId: a.organizationId, principalUserId: a.userId, kind: `${CARRY}${crypto.randomUUID()}`, title, state: 'proposed',
        nextAction: 'Waiting for the yes.', authorisedActorUserId: a.userId,
        details: {
          question, share: false, words: note, exact: exactAll, lines: [], fromFirst: first, toFirst: names, groundId: forAll.id, proposedAt: now.toISOString(), channel: theChannel(),
          toEach: each.map((p) => ({ name: p.name, first: p.first, userId: p.userId, email: p.email, phone: p.phone, runs: p.runs })),
        },
      },
    });
    return question;
  }
  const n = Number(read?.to);
  /* Nobody is picked for somebody who is not listed: "tell Musa" was offered to Sani. */
  const named = read?.listed !== false && Number.isInteger(n) && n >= 1 && n <= people.length ? people[n - 1] : null;
  /* Where colleagues were left out because they do not see each other, a message for somebody not offered is offered to the one person who runs their check-in. */
  const runsTheirs = withheld && !named ? people.filter((p) => p.runs.length) : [];
  const kept = before?.to ? people.find((p) => (!!before.to.userId && p.userId === before.to.userId) || (!!before.to.email && p.email === before.to.email) || (!!before.to.phone && p.phone === before.to.phone) || (!p.userId && !p.email && p.name === before.to.name)) ?? null : null;
  const to = named ?? kept ?? (runsTheirs.length === 1 ? runsTheirs[0] : null);
  /*
   * NOT SURE WHO IT IS FOR (channels month, run 12, R12-9). Amani's "Approve the 84,000 for the pickup. Zawadi can pay it today." was answered
   * "I could not tell who this is for. Please send it again with the name of the person I should pass it to.", though he had named her. Nobody
   * is asked to send again what they sent: the model asks about the one thing it is unsure of, in its own words, and where it wrote nothing,
   * the message is handed back as before.
   */
  if (!to) {
    const ask = typeof read?.ask === 'string' ? aSentence(read.ask.trim()) : '';
    /* The question waits with what they wrote, so their answer ("Kiprono.") is read with it, as a change to it, and never asked again (D-194:
       Achieng's "Kiprono." was read alone, and "Is this for Musa Kiprono or for Musa Ibe?" came back). Nothing goes before a say-back and a yes. */
    if (ask) {
      await prisma.persistentJob.create({
        data: {
          organizationId: a.organizationId, principalUserId: a.userId, kind: `${CARRY}${crypto.randomUUID()}`, title, state: 'proposed',
          nextAction: 'Waiting to know who it is for.', authorisedActorUserId: a.userId,
          details: { question: ask, asksWho: true, words, fromFirst: first, proposedAt: now.toISOString(), channel: theChannel() },
        },
      }).catch(() => undefined);
    }
    return ask || null;
  }
  const instead = named || kept ? null : { runs: listed(grounds.filter((g) => to.runs.includes(g.id)).map((g) => quoted(g.label))) };
  const share = read?.share === true;
  /* Each line goes as its own sentence: the risk's, or the one the model wrote from its details. A line with neither is not carried. */
  const written = new Map<number, string>();
  for (const w of Array.isArray(read?.said) ? read.said : []) {
    const k = Number(w?.line);
    const t = aSentence(withoutBankDetails(String(w?.says ?? '')));
    if (Number.isInteger(k) && t) written.set(k, t);
  }
  const chosen = (Array.isArray(read?.lines) ? read.lines : []).map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x >= 1 && x <= lines.length)
    .map((x: number) => ({ ...lines[x - 1], said: lines[x - 1].said || written.get(x) || '' }))
    .filter((l: ALineToCarry) => !!l.said);
  /* Each sentence goes once: two items read from the same line say the same thing, and Amani read "Ask Baraka to go back ..." twice (D-08-R11-02). */
  const unique = chosen.filter((l: ALineToCarry, i: number) => chosen.findIndex((c: ALineToCarry) => c.itemId === l.itemId || c.said === l.said) === i);
  /* Offered to somebody else instead, the message goes whole, as they wrote it. */
  const theirWords = !instead && typeof read?.words === 'string' && read.words.trim() ? withoutBankDetails(read.words.trim()) : share ? null : words.trim();
  /*
   * EVERY MESSAGE TO SOMEBODY ELSE IS SAID BACK FIRST (30 December 2026). A lead's words to somebody they lead went at once when the model called
   * them "as written", so "Tell Hauwa that I have approved the travel money" went out while the same kind of message to Daniel was said back: the
   * sender could not know which would happen, and a judgement about wording decided what was sent. A message goes only on a yes. The one here is
   * the yes that came with a change to the message already said back.
   */
  const theySaidYes = change?.andYes === true;
  /* A share widens who reads lines, so only the person who runs their check-in may make one.
   * A MESSAGE CARRIES THE SENDER'S WORDS AND NOTHING THAT CAN CONTRADICT THEM (20-day run, retest 14, D-12-R14-01). It went with "what the record
   * shows about it", read from where things stood before the sender's own words were read: Lilian read Mercy's "Peter passed Chemka 2 today."
   * and then "Peter Langat still has to inspect it again before it can be counted." The message is the sender's; where things stand is on the
   * board of whoever runs the check-in, read after the sender's words, so a message goes alone. A share is lines by choice, and goes as before. */
  const carried: ALineToCarry[] = share && !theySaidYes ? unique.filter((l: ALineToCarry) => sender.runs.includes(l.groundId)) : [];
  if (share && !carried.length) return NOBODY_TO_SHARE(first, to.first);
  const exact = wordForWord(theirWords, theirOwn);
  /*
   * THE SENDER READS THE VERY WORDS THAT GO (20-day run, D-02-R15-03). A second wording for the sender (toTheSender, D-350M) read to Otieno as
   * an order to him, "Ask Achieng to send you the electrician's number", while Achieng was sent "Please send Otieno the electrician's number".
   * One wording now: the sender reads what the person it is for will read, after "I will send Achieng this summary of your message.", and
   * the person it is for reads "This is my summary of what Otieno said.", so both say whose message it is and that it is not word for word.
   */
  const question = theCarrySaidBack({ first, to: to.first, words: theirWords, lines: carried, share, instead, exact });
  const checkIn: any = a.checkInId ? await Promise.resolve(prisma.checkIn?.findUnique?.({ where: { id: a.checkInId }, select: { groundId: true, participantId: true } })).catch(() => null) : null;
  const job = await prisma.persistentJob.create({
    data: {
      organizationId: a.organizationId, principalUserId: a.userId, kind: `${CARRY}${crypto.randomUUID()}`, title, state: 'proposed',
      nextAction: 'Waiting for the yes.', authorisedActorUserId: a.userId,
      details: {
        question, share, words: theirWords, exact, lines: carried.map(({ facts: _f, ...l }) => l), fromFirst: first, channel: theChannel(),
        to: { name: to.name, first: to.first, userId: to.userId, email: to.email, phone: to.phone, runs: to.runs },
        toFirst: to.first, proposedAt: now.toISOString(),
        ...(checkIn?.groundId ? { groundId: checkIn.groundId, participantId: checkIn.participantId ?? null } : {}),
        ...(theySaidYes ? { atOnce: true } : {}),
      },
    },
  });
  if (!theySaidYes) return question;
  return carryIt(doors, job, first, now);
}

/** On the yes: one message, the same day, by the one send path. What they read after is made from what it returned. */
async function carryIt(doors: TheCarryDoors, job: any, senderFirst: string, now: Date): Promise<string> {
  const { prisma } = doors;
  const d = job.details ?? {};
  /* A note for everyone in a check-in goes as one message to each, by the same road, and they read what went to each (D-188). */
  if (Array.isArray(d.toEach)) {
    const said: string[] = [];
    for (const [i, to] of d.toEach.entries()) said.push(await carryIt(doors, { ...job, kind: `${job.kind}:${i + 1}`, details: { ...d, toEach: undefined, to, toFirst: to.first } }, senderFirst, now));
    const went = !said.every((x) => /^Nothing was sent/.test(x));
    await prisma.persistentJob.update({ where: { id: job.id }, data: { state: went ? 'done' : 'stopped', nextAction: went ? 'Carried.' : 'It could not be sent.', lastMeaningfulContactAt: now } }).catch(() => undefined);
    return said.join(' ');
  }
  const to = d.to ?? {};
  const lines: ALineToCarry[] = Array.isArray(d.lines) ? d.lines : [];
  const toFirst = String(to.first ?? d.toFirst ?? 'them');
  const runs: string[] = Array.isArray(to.runs) ? to.runs : [];
  const onTheirBoard = lines.find((l) => runs.includes(l.groundId));
  const base = String(doors.send.frontendUrl ?? '').replace(/\/$/, '');
  const link = onTheirBoard && base ? `${base}/grounds/${onTheirBoard.groundId}/board` : null;
  const fromFirst = String(d.fromFirst ?? senderFirst ?? '') || 'Somebody';
  const text = theCarriedMessage({ toFirst, fromFirst, words: d.words ?? null, lines, share: !!d.share, link, exact: d.exact === true, asks: !!(d.asks?.length || d.works?.length) });
  const entry = to.userId ? await theirRosterEntry(prisma, job.organizationId, to.userId, { phone: true }).catch(() => null) : null;
  const how = await sendTheSameDay(doors.send, {
    organizationId: job.organizationId, phone: entry?.phone ?? to.phone ?? null, email: to.email ?? null, text,
    subject: d.share ? `${fromFirst} shared something with you` : `A message from ${fromFirst}`, link, linkLabel: link ? 'Open your board' : null,
    kind: 'carried', mayGoToAPhone: true, emailWhenThePhoneHoldsIt: true, oneMessageKey: String(job.kind),
  }).catch(() => ({ went: null, heldOnThePhone: false } as HowItWent));
  const went = how.went !== null;
  const zone = (await theOrganisationsZone(prisma, job.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const goesAt = how.went === 'email-held' ? whenTheNightIsOver(now, zone) : null;
  await prisma.persistentJob.update({
    where: { id: job.id },
    data: { state: went ? 'done' : 'stopped', details: { ...d, confirmedAt: now.toISOString(), went: how.went, ...(goesAt ? { goesAt: goesAt.toISOString() } : {}) }, nextAction: went ? 'Carried.' : 'It could not be sent.', lastMeaningfulContactAt: now },
  }).catch(() => undefined);
  if (went) {
    await theWorkGoesWithIt(prisma, job, d, to, now).catch(() => undefined);
    /* The lead told of a risk here is not told it again by the same-day sweep or her morning: one message. */
    for (const l of lines) if (l.riskKey && runs.includes(l.groundId)) await nowToldOnce(prisma, aRiskToldKey(l.itemId), 'sent', null, Object.values(await theFactsUnder(prisma, l.groundId, [{ itemId: l.itemId }]))[0]).catch(() => undefined);
    if (d.words && doors.engine?.extract) void whatTheWordsSentChange(doors, job, d, now).catch(() => undefined);
  }
  return whatWasDoneWithTheCarry(how, { to: toFirst, share: !!d.share, n: lines.length, words: d.atOnce ? d.words ?? null : null, exact: d.exact === true, goesAt, zone, now });
}

/**
 * THE WORK GOES WITH THE MESSAGE THAT ASKS FOR IT (the-work-asked-for.ts). Once it has gone, what it asks for is on that person's list with who
 * asked and by when, and open work it hands over is theirs from now on. Nothing is put on anybody's list by a message that was never sent.
 */
async function theWorkGoesWithIt(prisma: any, job: any, d: any, to: any, now: Date): Promise<void> {
  if (!d.asks?.length && !d.works?.length) return;
  const onTheRoster = async (where: any) => (await prisma.person.findFirst({ where: { organizationId: job.organizationId, active: true, ...where }, select: { externalId: true, displayName: true } }))?.externalId as string | undefined;
  const askedBy = await onTheRoster({ linkedUserId: job.principalUserId });
  const doer = await onTheRoster(to.userId ? { linkedUserId: to.userId } : { email: to.email });
  if (!askedBy || !doer) return;
  await workIsAskedFor(prisma, { organizationId: job.organizationId, askedBy, doer, asks: (d.asks ?? []).map((x: any) => ({ ...x, due: x.due ? new Date(x.due) : null })), on: now });
  const works = (await theWorkAskedFor(prisma, job.organizationId, { of: askedBy, openOnly: true })).filter((w) => d.works?.includes(w.id));
  for (const w of works) await aWordOnTheWork(prisma, w, { on: now.toISOString(), by: askedBy, says: `${w.doer === doer ? 'Written to about this' : 'Given to somebody else to do, and written to about it'}: ${String(d.words ?? '')}` }, w.doer === doer ? {} : { doer });
}

/**
 * ONE MESSAGE THAT THE READING OF THEIR WORDS WROTE FOR SOMEBODY (what-a-message-changes-in-the-work.ts), said back and waiting for a yes like
 * any message passed on, with the work it asks for.
 */
export async function theMessageOffered(doors: Pick<TheCarryDoors, 'prisma'>, a: { organizationId: string; userId: string; from: string; to: APersonToCarryTo; words: string; title: string; now: Date; channel: string; asks: AnAsk[]; works: string[] }): Promise<string> {
  const words = aSentence(withoutBankDetails(a.words));
  const exact = wordForWord(a.words, a.title);
  const question = `I will send ${a.to.first} this. ${words}`;
  await doors.prisma.persistentJob.create({
    data: {
      organizationId: a.organizationId, principalUserId: a.userId, kind: `${CARRY}${crypto.randomUUID()}`, title: a.title.replace(/\s+/g, ' ').trim().slice(0, 140), state: 'proposed',
      nextAction: 'Waiting for the yes.', authorisedActorUserId: a.userId,
      details: {
        question, share: false, words, exact, lines: [], fromFirst: a.from, toFirst: a.to.first, proposedAt: a.now.toISOString(), channel: a.channel,
        to: { name: a.to.name, first: a.to.first, userId: a.to.userId, email: a.to.email, phone: a.to.phone, runs: a.to.runs }, asks: a.asks, works: a.works,
      },
    },
  });
  return question;
}

/**
 * WHAT THE WORDS SENT CHANGE ON THE RECORD (R11-13, R12-6). The words are kept on the carry's own row, which the readers of the record read
 * (what-was-sent-through-groundwork.ts). Once they went, the waits are read again first, so Amani's yes to Faith ends her wait for it, the
 * one record the summary, the morning, Today, the board and Ask read "waiting on you" from; then the risk writer reads again what the risks
 * rest on, with the wait already ended. Said in a check-in, that check-in, with the words heard; said in Ask, every running
 * check-in the two of them share.
 */
async function whatTheWordsSentChange(doors: TheCarryDoors, job: any, d: any, now: Date): Promise<void> {
  const { prisma } = doors;
  const to = d.to ?? {};
  /* The check-in it was said in, and each one the two of them share: a wait of either on the other is held there. A wait on an item ends in its
     item's reading, which reads what the two of them sent each other, so their items are read first. */
  const shared: any[] = to.userId ? ((await Promise.resolve(prisma.ground?.findMany?.({
    where: { organizationId: job.organizationId, closedAt: null, participants: { some: { userId: to.userId, leftAt: null } }, OR: [{ initiatorId: job.principalUserId }, { participants: { some: { userId: job.principalUserId, leftAt: null } } }] },
    select: { id: true },
  })).catch(() => [])) ?? []) : [];
  const theirs = [...new Set([d.groundId, ...shared.map((g) => g.id)].filter(Boolean).map(String))];
  for (const g of theirs) await theItemsAreReadAgainIn(g);
  /* Then each hears that the record changed, whoever runs it, so its report is written again too: Adam approved Daniel's order in Ask, in a
     check-in neither of them runs, and its report still said Daniel waited on him (31 December 2026). Its follower reads the waits first
     (afterTheRecordChanged). With no check-in of theirs, any check-in of the organisation names it to the reader of waits. */
  if (!theirs.length) {
    const anyOfTheirs = (await Promise.resolve(prisma.ground?.findFirst?.({ where: { organizationId: job.organizationId }, select: { id: true } })).catch(() => null))?.id;
    if (anyOfTheirs) await clearTheWaitsTheRecordEnds(prisma, doors.engine as any, doors.prompts as any, String(anyOfTheirs)).catch(() => null);
  }
  for (const g of theirs) await theRecordChanged(g, g === d.groundId ? { participantId: d.participantId ?? null, words: String(d.words), on: now } : undefined);
}

/* ------------------------------------------------------------------------------------------------------------------ the check-in in the app */

/**
 * THE CHECK-IN IN THE APP IS A DOOR LIKE THE OTHERS (Halden round 3, group 12). A request for the lead typed in a check-in in the app is carried
 * the same day, by the same road as on WhatsApp and by email: the one reading, then the one carry (ExecutiveOnboardingService.aCarry). The
 * service that owns that road hands it here when it starts, so the conversation asks it without depending on it. Null where it is not a
 * message to carry, or nothing is registered (a test that builds the conversation alone), and the check-in carries on as before.
 */
/* `offered`: the check-in was asked to pass it on (theModelSaidPassItOn), so it is the carry's to say back, with no reading of what it is. */
type ACheckInsCarry = (a: { checkInId: string; message: string; offered?: boolean }) => Promise<string | null>;
let theCheckInsCarry: ACheckInsCarry | null = null;
export function aCheckInCarriesWith(carry: ACheckInsCarry | null): void {
  theCheckInsCarry = carry;
}
export async function carriedFromTheCheckIn(a: { checkInId: string; message: string; offered?: boolean; door?: string }): Promise<string | null> {
  const carry = theCheckInsCarry;
  if (!carry || !String(a.message ?? '').trim()) return null;
  /* Kept on the door the check-in was answered on, so their yes there finds it waiting (theCarryWaiting reads its own channel). */
  const said = () => carry({ checkInId: a.checkInId, message: a.message, offered: a.offered });
  return (a.door === 'email' ? byEmail(said) : a.door === 'whatsapp' ? onWhatsApp(said) : said()).catch(() => null);
}

/* WHAT IS SAID IN A CHECK-IN IS HEARD FOR THE WORK THEY WERE ASKED TO DO TOO (29 December 2026): the check-in answers it, and the work it is about
   learns how it stands, so whoever asked for it is never told "nothing yet" of something said there. Found by the same late wiring as above. */
type WhatIsHeard = (a: { checkInId: string; message: string }) => Promise<unknown>;
let heardBy: WhatIsHeard | null = null;
export function whatIsSaidInACheckInIsHeardBy(hear: WhatIsHeard | null): void {
  heardBy = hear;
}
export function theWorkHearsWhatWasSaid(a: { checkInId: string; message: string }): void {
  if (heardBy && String(a.message ?? '').trim()) void heardBy(a).catch(() => undefined);
}
