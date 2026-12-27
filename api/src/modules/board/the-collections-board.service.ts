import { thePatternsKeptOn } from './the-patterns-in-an-offices-items';
import { theFillerFor } from '../account/the-facts-said';
import { theTargetsNow } from './where-each-thing-stands-now';
import { mayReadTheLine, EVERYBODY } from '../conversation/who-may-read-a-line';
import { theRelease3InvoicesIsOn, thePeopleWhoMayRaise, whoRaisesInvoices, theOrganisationsBills, theRaisingPattern, theInvoicesToRaise, theLeadIsToldOf, whatIsLateToRaise } from './raising-invoices-on-time';
import { withTheMilestoneEachIsFor } from './when-a-milestone-is-paid';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theCollectionsStallRuleIn } from '../grounds/collect-whats-owed';
import { theAmountWithItsCurrency } from '../principal-work/the-money';
import { buildTheCollectionsBoard, anAmount, theSumSaid, type ABillOnTheBoard, type TheCollectionsBoard } from './the-collections-board';
import { aClaimIn } from './the-persons-record';
import { BILL, LOAN_OWED, FOLLOWS_UP_ID, F, OFFICE_ITEM, OFFICE_ITEMS, aBillIsNamed, theCollectionsBoardTypeFor } from './the-collections-record';
import { buildTheOfficeItemsBoard, type AnOfficeItemOnTheBoard } from './an-offices-open-items';
import { theRisksAsThisReaderReadsThem, type ARiskForAReader } from './the-risk-writer';
import { theProofOnEachItem } from './the-proof-on-each-item';
import { theDifferencesThisReaderMaySee } from '../alignment/the-reconciliation-runs';
import { DUE_ON_AN_EVENT, MAY_BE_DUE, whatALineDoesToABill, type ALineKept } from './a-fee-note-due-on-an-event';
import { aFilesName } from '../documents/a-documents-name';
import { theSetUpIsStillBeingRead } from '../conversation/the-read-is-owed';

/**
 * THE COLLECTIONS BOARD, SERVED TO ONE READER (Release 2, pull request 2 of 3). Read only: opening a board writes nothing.
 *
 * WHO READS WHICH BILL, ENFORCED HERE, BEFORE ANYTHING IS BUILT (release plan, Release 2: "Each person sees only their own fee
 * notes; the lead sees all of them"; the B8 picture: "Each person sees their own; the partner sees all"; for loans, a borrower
 * sees only their own loan):
 *  - whoever runs the check-in (the lead, the admin who set it up, an admin of the organisation) reads every bill;
 *  - a person in it reads only the bills they follow up: the ones they said, or the ones a line put them down to follow up;
 *  - anybody else reads none.
 * The payment documents read are only those filed on a bill this reader may read, and the counts are counted from those bills.
 */

export interface ACollectionsReader {
  runsIt: boolean;
  participantId: string | null;
  /** The chief executive or finance, outside the check-in, reading it by their duty (readsByTheirDuty): every bill, and nothing that is the lead's alone. */
  byDuty?: boolean;
}

/**
 * WHO FOLLOWS A BILL UP WHERE NOBODY IS NAMED FOR IT: the person who runs the check-in, where nobody else answers in it. Faraja, who collects
 * alone, read "nobody follows it up yet, so name who will" of an invoice she sent herself. With a team, nobody is named until somebody is.
 */
async function whoRunsItAlone(prisma: any, groundId: string): Promise<string | null> {
  const people = ((await Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { groundId, leftAt: null }, select: { id: true, partyType: true, managingOnly: true } })).catch(() => [])) ?? []) as any[];
  const lead = people.find((p) => p.partyType === 'INITIATOR');
  return lead && !people.some((p) => p.id !== lead.id && !p.managingOnly) ? lead.id : null;
}

/** Every bill or loan on record for a check-in, with the payment documents filed on it and the check-ins whose lines named it. */
export async function theBillsOnRecord(prisma: any, groundId: string, now: Date = new Date()): Promise<ABillOnTheBoard[]> {
  const items = await withTheMilestoneEachIsFor(prisma, ((await Promise.resolve(prisma?.workItem?.findMany?.({
    where: { groundId, kind: { in: [BILL, LOAN_OWED] } },
    select: { id: true, kind: true, name: true, stage: true, ownerParticipantId: true, dueAt: true, fields: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[], now);
  if (!items.length) return [];
  const evidence = ((await Promise.resolve(prisma?.itemEvidence?.findMany?.({
    where: { groundId, workItemId: { in: items.map((i) => i.id) }, countsAs: 'A payment' },
    select: { workItemId: true, readAs: true, countsAs: true, shows: true, createdAt: true, participantId: true, document: { select: { fileName: true, holds: true } } },
  })).catch(() => [])) ?? []) as any[];
  const lines = ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, disputedAt: null },
    select: { id: true, text: true, checkInId: true, participantId: true, type: true, createdAt: true },
  })).catch(() => [])) ?? []) as any[];
  /* What people said in their own words, for an amount the record did not keep (final real-model check, item 9). */
  const said = ((await Promise.resolve(prisma?.conversationTurn?.findMany?.({
    where: { checkIn: { groundId }, role: 'PERSON' },
    select: { content: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  const elsewhere = await thePaymentsSaidElsewhere(prisma, groundId, items);
  const alone = await whoRunsItAlone(prisma, groundId);
  return items.map((i) => ({
    id: i.id, kind: i.kind, name: i.name, stage: i.stage ?? null, ownerParticipantId: i.ownerParticipantId ?? (i.kind === BILL ? alone : null), dueAt: i.dueAt ?? null,
    fields: withTheAmountSaid(i, items, said.map((x) => String(x.content ?? ''))),
    paidSaidElsewhere: elsewhere.get(i.id) ?? [],
    /* Who said it was paid: the person whose own line says so, never the person who first named the bill (item 9: "You marked FN-004 paid" of Wanjiru, when Njeri said it). */
    paidSaidBy: i.kind === BILL ? (lines.filter((l) => String(l.type ?? '').toUpperCase() === 'PROGRESS' && aBillIsNamed(String(l.text ?? ''), i) && aPaymentIsSaid(String(l.text ?? '')))
      .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime())[0]?.participantId ?? null) : null,
    createdAt: i.createdAt,
    /* Paid means proof: a payment document filed on this bill (proof-filed-on-its-item), never the words "I have the slip". */
    proof: evidence.filter((e) => e.workItemId === i.id && e.countsAs === 'A payment').map((e) => ({ readAs: e.readAs, name: aFilesName(e), shows: e.shows ?? null, on: e.createdAt, addedBy: e.participantId ?? null })),
    saidIn: [...new Set(lines.filter((l) => l.checkInId && (i.kind === LOAN_OWED ? l.participantId === i.ownerParticipantId : aBillIsNamed(String(l.text ?? ''), i))).map((l) => String(l.checkInId)))],
  }));
}

/**
 * A PAYMENT SAID IN ANOTHER CHECK-IN OF THE ORGANISATION REACHES THE BILL (final real-model check, item 7). Aisha said in the litigation
 * daily "Oh, and Jamii said they've cleared our fee note too", and the fee notes record never heard it. A line of another check-in in the
 * same organisation that says a payment, and names one bill by its number, or by its client where that client has only one bill here
 * and the line speaks of a bill ("fee note", "invoice", "bill"), is kept beside that bill. Who said it and the words are served only to a
 * reader who may read that check-in (withTheEventsSaid).
 */
async function thePaymentsSaidElsewhere(prisma: any, groundId: string, items: any[]): Promise<Map<string, ALineKept[]>> {
  const out = new Map<string, ALineKept[]>();
  const bills = items.filter((i) => i.kind === BILL);
  if (!bills.length) return out;
  const g = await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id: groundId }, select: { organizationId: true } })).catch(() => null) as any;
  if (!g?.organizationId) return out;
  const others = ((await Promise.resolve(prisma?.ground?.findMany?.({ where: { organizationId: g.organizationId }, select: { id: true, label: true } })).catch(() => [])) ?? []) as any[];
  const otherIds = others.map((x) => x.id).filter((id) => id !== groundId);
  if (!otherIds.length) return out;
  const lines = (((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId: { in: otherIds } }, disputedAt: null, type: 'PROGRESS' },
    select: { id: true, text: true, participantId: true, createdAt: true, aboutParticipantId: true, standing: true, replacedAt: true, participant: { select: { groundId: true } } },
  })).catch(() => [])) ?? []) as any[]).filter((l) => mayReadTheLine(l, EVERYBODY));
  const firstWord = (c: string) => String(c ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const clientOf = (b: any) => String(b.fields?.[F.client] ?? '').trim();
  for (const l of lines) {
    const text = String(l.text ?? '').replace(/\[[^\]]*\]/g, '').trim();
    if (!text || !aPaymentIsSaid(text)) continue;
    const lgid = l.participant?.groundId ?? null;
    if (!lgid || lgid === groundId || !otherIds.includes(lgid)) continue;
    const byNumber = bills.filter((b) => /\d/.test(String(b.fields?.[F.number] ?? '')) && aBillIsNamed(text, { name: '', fields: { [F.number]: b.fields?.[F.number] } }));
    let bill = byNumber.length === 1 ? byNumber[0] : null;
    if (!bill && !byNumber.length && /\b(?:fee notes?|invoices?|bills?)\b/i.test(text)) {
      const lower = ` ${text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')} `;
      const named = bills.filter((b) => firstWord(clientOf(b)).length >= 4 && lower.includes(` ${firstWord(clientOf(b))} `));
      const clients = new Set(named.map((b) => clientOf(b).toLowerCase()));
      /* One client: its one numbered fee note, beside a row for the client itself ("Jamii Clinics" beside FN-007). */
      const numbered = named.filter((b) => /\d/.test(String(b.fields?.[F.number] ?? '')));
      if (clients.size === 1) bill = named.length === 1 ? named[0] : numbered.length === 1 ? numbered[0] : null;
    }
    if (!bill) continue;
    const at = new Date(l.createdAt ?? Date.now()).toISOString();
    const kept: ALineKept = { lineId: l.id, groundId: lgid, label: String(others.find((x) => x.id === lgid)?.label ?? '').trim(), saidBy: l.participantId ?? null, text, at, day: at.slice(0, 10) };
    out.set(bill.id, [...(out.get(bill.id) ?? []), kept]);
  }
  return out;
}

/* A payment said, in the past, with nothing in the sentence that says it is not so (the person's record reads it the same way). */
const aPaymentIsSaid = (text: string) => String(text ?? '').split(/(?<=[.!?])\s+/).some((x) => aClaimIn(x) === 'payment');

/**
 * THE AMOUNT SAID, WHERE THE RECORD KEPT NONE (final real-model check, item 9). Wanjiru said "FN-005 for Kasarani Foods, also KES 250,000,
 * and FN-008 for Nyota Logistics, which is KES 90,000", and Brian said "FN-008 for Nyota Logistics is KES 90,000", but neither amount was
 * kept, and her morning said "KES 70,000 is owed on 3 fee notes, and 2 of them have no amount on record." A bill with no amount takes the
 * amount said straight after its own number, before any other bill's number, in somebody's own words; a paid one, the amount paid. Where
 * two amounts were said for it, none is taken.
 */
export function withTheAmountSaid(i: { kind: string; name: string; fields: unknown }, all: { kind: string; name: string; fields: unknown }[], said: string[]): Record<string, unknown> {
  const fields = { ...((i.fields && typeof i.fields === 'object' ? i.fields : {}) as Record<string, unknown>) };
  if (i.kind !== BILL || String(fields[F.amount] ?? '').trim()) return fields;
  const paid = String(fields[F.paid] ?? '').trim();
  if (/\d/.test(paid)) { fields[F.amount] = paid; return fields; }
  const number = String(fields[F.number] ?? '').trim();
  if (!/\d/.test(number)) return fields;
  const others = all.filter((x) => x !== i && x.kind === BILL).map((x) => String(((x.fields ?? {}) as any)[F.number] ?? '').trim()).filter((x) => /\d/.test(x));
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '[\\s-]?');
  const amounts = new Set<string>();
  for (const text of said) {
    for (const m of text.matchAll(new RegExp(`(?<![A-Za-z0-9])${esc(number)}(?![0-9])`, 'gi'))) {
      let rest = text.slice((m.index ?? 0) + m[0].length);
      for (const o of others) { const at = rest.search(new RegExp(`(?<![A-Za-z0-9])${esc(o)}(?![0-9])`, 'i')); if (at >= 0) rest = rest.slice(0, at); }
      rest = rest.split(/(?<=[.!?])\s/)[0];
      const amount = theAmountWithItsCurrency(rest);
      if (amount && !/\b(?:don['’]?t|do not|no|not)\b[^.]*\bamount\b/i.test(rest)) amounts.add(theSumSaid([anAmount(amount)]));
    }
  }
  if (amounts.size === 1) fields[F.amount] = [...amounts][0];
  return fields;
}

/** The bills this reader may read: every one to whoever runs it; to a person, the ones they follow up or owe. */
export function theBillsThisReaderMayRead<T extends { ownerParticipantId: string | null; fields: Record<string, unknown> | null }>(rows: T[], reader: ACollectionsReader): T[] {
  if (reader.runsIt) return rows;
  if (!reader.participantId) return [];
  return rows.filter((r) => r.ownerParticipantId === reader.participantId || String((r.fields ?? {})[FOLLOWS_UP_ID] ?? '') === reader.participantId);
}

/**
 * AN OFFICE'S OPEN ITEMS ON RECORD (an-offices-open-items.ts): each item, the documents filed on it that show a step of it, the check-ins
 * whose lines named it, and the last day a line named it. A line names an item where its words hold the item's name.
 */
export async function theOfficeItemsOnRecord(prisma: any, groundId: string, zone: string): Promise<AnOfficeItemOnTheBoard[]> {
  const items = ((await Promise.resolve(prisma?.workItem?.findMany?.({
    where: { groundId, kind: OFFICE_ITEM },
    select: { id: true, kind: true, name: true, stage: true, ownerParticipantId: true, dueAt: true, fields: true, createdAt: true, sourceEntryId: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  if (!items.length) return [];
  /* What proves each item, from the one owner of proof (the-proof-on-each-item.ts): the proved lines, and what is filed by the fixed rules. */
  const proofOn = await theProofOnEachItem(prisma, groundId, items);
  const lines = ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId }, disputedAt: null },
    select: { id: true, text: true, checkInId: true, createdAt: true },
  })).catch(() => [])) ?? []) as any[];
  const squash = (x: unknown) => String(x ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const dayOf = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return items.map((i) => {
    /* A line names it where its words hold its name, or where the reading wrote the item from it ("Petition adjourned again" moved the petition on; R49). */
    const naming = lines.filter((l) => l.id === i.sourceEntryId || squash(l.text).includes(squash(i.name)));
    const last = naming.map((l) => new Date(l.createdAt ?? 0)).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    return {
      id: i.id, kind: i.kind, name: i.name, stage: i.stage ?? null, ownerParticipantId: i.ownerParticipantId ?? null, dueAt: i.dueAt ?? null,
      fields: (i.fields && typeof i.fields === 'object' ? i.fields : {}) as Record<string, unknown>,
      createdAt: i.createdAt,
      proof: proofOn.get(String(i.id)) ?? [],
      saidIn: [...new Set(naming.map((l) => l.checkInId).filter(Boolean).map(String))],
      lastSaidOn: last ? dayOf(last) : null,
    };
  });
}

/**
 * THE CHECK-IN'S OWN GOALS ARE ITEMS ON IT (20-day run, D-11-01). Thandiwe's D2T VAT monthly board said "No item is on record yet" and
 * "Nothing needs you" while Ask named Riaan Botha's two goals, due on 27 and 29 January, from ground_objectives. The open-items board read
 * work items only. Each goal the lead set is an item with its owner and its day, read from the one store every other page reads; only
 * whoever runs the check-in reads them here, as they read every goal on it. A goal an item already names is not listed twice.
 *
 * A TARGET WITH A FIGURE IS A TARGET, NOT AN ITEM (D-06-R3-02). Sipho's "Days a payment is held" (at most 5) and "Held payments total" (at
 * most 2,000,000 rand) were drawn as items, "Nobody, Not said yet", with no figure. A goal with a figure is drawn with its figure among the
 * targets, as on every board; only a goal that is a thing to get done (no figure) is an item.
 */
export async function theCheckInsGoalsAsItems(prisma: any, groundId: string): Promise<AnOfficeItemOnTheBoard[]> {
  const goals: any[] = await theTargetsNow(prisma, { groundId, isADecisionAboutAPerson: false }, {
    select: { id: true, name: true, target: true, ownerParticipantId: true, dueOn: true, createdAt: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return goals.filter((g) => String(g.name ?? '').trim() && typeof g.target !== 'number').map((g) => ({
    id: `goal-${g.id}`, kind: OFFICE_ITEM, name: String(g.name).trim().replace(/\.$/, ''),
    stage: null,
    ownerParticipantId: g.ownerParticipantId ?? null, dueAt: g.dueOn ?? null, fields: {}, createdAt: g.createdAt ?? new Date(0),
    proof: [], saidIn: [], lastSaidOn: null,
  })) as AnOfficeItemOnTheBoard[];
}

const theCheckInTracksAFigure = async (prisma: any, groundId: string): Promise<boolean> =>
  (await theTargetsNow(prisma, { groundId, isADecisionAboutAPerson: false, target: { not: null } }, { select: { id: true }, take: 1 })).length > 0;

const theGoalsNoItemNames = (goals: AnOfficeItemOnTheBoard[], items: AnOfficeItemOnTheBoard[]) => {
  const squash = (x: unknown) => String(x ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return goals.filter((g) => !items.some((i) => squash(i.name) === squash(g.name)));
};

/** The collections board for this reader, or null where this is not a collections check-in with Release 2 on. */
export async function theCollectionsBoardFor(prisma: any, groundId: string, reader: ACollectionsReader, now: Date = new Date()): Promise<TheCollectionsBoard | null> {
  if (reader.byDuty && !reader.runsIt) {
    const whole = await theCollectionsBoardFor(prisma, groundId, { runsIt: true, participantId: null }, now);
    return whole && { ...whole, needsYou: { heading: whole.needsYou.heading, rows: [], empty: null }, patterns: { ...whole.patterns, rows: [], empty: null, foot: null }, followUp: null, heading: null };
  }
  const board = await theCollectionsBoardTypeFor(prisma, groundId);
  if (!board) return null;
  const ground = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: groundId },
    select: { organizationId: true, initiatorId: true, participants: { select: { id: true, userId: true, nameGiven: true, partyType: true, user: { select: { firstName: true } } } } },
  })).catch(() => null) as any;
  if (!ground) return null;
  const zone = (await theOrganisationsZone(prisma, ground.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const people = ((ground.participants ?? []) as any[]).map((p) => ({
    id: p.id,
    firstName: String(p.user?.firstName ?? p.nameGiven ?? '').trim().split(/\s+/)[0] || '',
    isTheLead: p.partyType === 'INITIATOR' || (!!ground.initiatorId && p.userId === ground.initiatorId),
  }));
  /* An office's open items: the same wall, the same shape, in the words of an item. */
  if (board.type === OFFICE_ITEMS) {
    /* The open differences (the cash book against the bank statement, a document's own figures), under the same wall as the items (rule 3). */
    const differences = await theDifferencesThisReaderMaySee(prisma, groundId, reader);
    /* The risks, from the risk writer's one store, under the same wall: whoever runs it reads all, a person only those on their own items. */
    const risks = new Map((await theRisksAsThisReaderReadsThem(prisma, groundId, reader, now).catch(() => [] as ARiskForAReader[])).map((r) => [r.itemId, { text: r.text, actBy: r.risk.actBy, says: r.says, because: r.because }]));
    const items = await theOfficeItemsOnRecord(prisma, groundId, zone);
    const goals = reader.runsIt ? theGoalsNoItemNames(await theCheckInsGoalsAsItems(prisma, groundId), items) : [];
    const rows = [...theBillsThisReaderMayRead(items, reader), ...goals];
    /*
     * NO ITEM, AND TARGETS WITH FIGURES: THE TARGETS ARE THE BOARD (D-06-R3-02, D-06-R4-01). Sipho's check-in tracks two targets, days a
     * payment is held and the held total, and no item; it opened on an empty open-items board and the targets were a tap away. With no item
     * to show, this board is not served, so the board that draws the targets is the one that opens.
     */
    if (!rows.length && !differences.length && await theCheckInTracksAFigure(prisma, groundId)) return null;
    const filler = rows.some((r) => thePatternsKeptOn(r.fields, 'as kept').length) ? await theFillerFor(prisma, groundId, now) : null; /* each pattern's facts, as this reader's cut holds them */
    /* Nothing on it yet while the things given at set-up are still being read in: the board says that, not that there are none (F4.F1.3).
       Only where set-up gave things to list, which its key facts are on the record: Federal requests was set up with questions only, and the
       board said its items were being put on (recording 19, F1.2). */
    const stillReadingTheSetUp = !rows.length && reader.runsIt
      && !!(await Promise.resolve(prisma.groundContextItem?.count?.({ where: { groundId, kind: 'KEY_FACT', source: 'LEAD' } })).catch(() => 0))
      && await theSetUpIsStillBeingRead(prisma, groundId, ground.initiatorId ?? null);
    return buildTheOfficeItemsBoard({ rows, differences, risks, people, now, zone, reader, stillReadingTheSetUp, said: (s) => filler?.(reader, s) ?? (typeof s === 'string' ? s : '') });
  }
  const it = { type: board.type, billWord: board.billWord };
  const readerUserId = ((ground.participants ?? []) as any[]).find((p) => p.id === reader.participantId)?.userId ?? null;
  const isTheLead = !!readerUserId && readerUserId === ground.initiatorId;
  const rows = await withTheEventsSaid(prisma, theBillsThisReaderMayRead(await theBillsOnRecord(prisma, groundId, now), reader), { userId: readerUserId, isTheLead }, zone);
  /* The latest check-in each person made: only the people whose bills this reader reads. */
  const whose = new Set(rows.map((r) => r.ownerParticipantId).filter(Boolean) as string[]);
  const done = whose.size ? (((await Promise.resolve(prisma?.checkIn?.findMany?.({
    where: { groundId, status: 'COMPLETED', isSetup: false, participantId: { in: [...whose] } },
    select: { participantId: true, completedAt: true },
  })).catch(() => [])) ?? []) as any[]) : [];
  const lastCheckIn: Record<string, Date | null> = {};
  for (const c of done) {
    const at = c.completedAt ? new Date(c.completedAt) : null;
    if (at && (!lastCheckIn[c.participantId] || at > (lastCheckIn[c.participantId] as Date))) lastCheckIn[c.participantId] = at;
  }
  const ways = ((await Promise.resolve(prisma?.groundContextItem?.findMany?.({ where: { groundId, kind: 'WAY_OF_WORKING' }, select: { text: true, kind: true, closedAt: true } })).catch(() => [])) ?? []) as any[];
  /* Release 3, where it is on: who raises the invoices here, and their pattern when they raise late (raising-invoices-on-time). */
  let raising: { raiser: string | null; pattern: { says: string; instances: string[] } | null; lateLines?: { billId: string; says: string }[] } | undefined;
  if (await theRelease3InvoicesIsOn(prisma, ground.organizationId)) {
    const mayRaise = await thePeopleWhoMayRaise(prisma, groundId);
    const raiserId = whoRaisesInvoices(mayRaise, null);
    const raiser = mayRaise.find((p) => p.id === raiserId) ?? null;
    const theirName = raiser ? (raiser.id === reader.participantId ? 'You' : raiser.firstName) : null;
    const allHere = (await theOrganisationsBills(prisma, ground.organizationId, now)).filter((b) => b.groundId === groundId);
    const today = now.toISOString().slice(0, 10);
    const lateLines = theInvoicesToRaise(allHere, today).filter(theLeadIsToldOf).map((i) => ({ billId: i.billId, says: whatIsLateToRaise(i, it.billWord, raiser && !raiser.isTheLead ? raiser.firstName : null) }));
    raising = { raiser: theirName, pattern: raiser ? theRaisingPattern(allHere, raiser.firstName, it.billWord) : null, lateLines };
  }
  return buildTheCollectionsBoard({
    type: it.type, billWord: it.billWord, rows, people, lastCheckIn, now, zone, reader,
    stallRuleSet: theCollectionsStallRuleIn(ways).set,
    groundId,
    ...(raising ? { raising } : {}),
  });
}

/**
 * THE EVENTS SAID IN A MATTER CHECK-IN, ON THE BILLS THIS READER READS (a-fee-note-due-on-an-event). A bill that fell due on an event
 * carries the line that said it; where a line came close, the lead is asked. What people say in a check-in is shown word for word only
 * to the people in that check-in (and whoever runs it): a reader who is not in the matter check-in reads that it was reported there,
 * and on which day, never the words or who said them. The lines that came close are given to the lead of this check-in only.
 */
export async function withTheEventsSaid<T extends ABillOnTheBoard>(prisma: any, rows: T[], reader: { userId: string | null; isTheLead: boolean }, zone: string): Promise<T[]> {
  const kept = (r: T) => [(r.fields ?? {})[DUE_ON_AN_EVENT], ...(reader.isTheLead && Array.isArray((r.fields ?? {})[MAY_BE_DUE]) ? ((r.fields ?? {})[MAY_BE_DUE] as any[]) : []), ...((r as any).paidSaidElsewhere ?? [])].filter(Boolean) as ALineKept[];
  const groundIds = [...new Set(rows.flatMap((r) => kept(r).map((k) => k.groundId)).filter(Boolean))];
  if (!groundIds.length) return rows;
  const grounds = new Map<string, any>();
  for (const id of groundIds) {
    const g = await Promise.resolve(prisma?.ground?.findUnique?.({ where: { id }, select: { id: true, label: true, initiatorId: true, participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } } } })).catch(() => null);
    if (g) grounds.set(id, g);
  }
  const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const asSaid = (k: ALineKept, event: string) => {
    const g = grounds.get(k.groundId);
    const inIt = !!g && !!reader.userId && (g.initiatorId === reader.userId || ((g.participants ?? []) as any[]).some((p) => p.userId === reader.userId));
    const p = ((g?.participants ?? []) as any[]).find((x) => x.id === k.saidBy);
    const by = !inIt ? null : p?.userId && p.userId === reader.userId ? 'You' : (String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || 'Somebody');
    return { day: k.day, event, from: String(k.label || g?.label || 'another check-in').trim(), saidOn: dayOf(k.at), by, said: inIt ? k.text : null };
  };
  return rows.map((r) => {
    const f = (r.fields ?? {}) as any;
    const event = String(f[F.dueWhen] ?? '').trim();
    const due = f[DUE_ON_AN_EVENT] as ALineKept | undefined;
    /* A line kept to ask about is asked only while today's reading still asks about it: Wanjiru's "The most likely thing to stop the
       reply from being filed this week is ..." was kept by the earlier reading and is never asked now (final real-model check, item 9). */
    const asWaiting = { id: r.id, groundId: '', stage: r.stage, client: String(f[F.client] ?? ''), matter: String(f[F.matter] ?? '') || null, dueWhen: event, notDueFrom: [] as string[] };
    const close = (reader.isTheLead && Array.isArray(f[MAY_BE_DUE]) ? (f[MAY_BE_DUE] as ALineKept[]) : [])
      .filter((c) => whatALineDoesToABill({ id: c.lineId, text: c.text, saidOn: c.day }, asWaiting, [asWaiting]).does !== 'nothing');
    const elsewhere = ((r as any).paidSaidElsewhere ?? []) as ALineKept[];
    return {
      ...r,
      ...(elsewhere.length ? { paidElsewhere: elsewhere.map((k) => asSaid(k, 'it is paid')) } : {}),
      ...(due && event ? { event: asSaid(due, event) } : {}),
      ...(close.length && event ? { toConfirm: close.map((c) => ({ ...asSaid(c, event), lineId: c.lineId })) } : {}),
    };
  });
}
