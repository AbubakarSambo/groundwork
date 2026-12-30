import { setTimeout as waitFor } from 'timers/promises';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { thisSuiteIsOff } from './a-suite-that-is-off-says-what-to-do';
import { PrismaService } from '../prisma/prisma.service';
import { leadsACheckInHere } from '../grounds/a-ground-that-has-ended';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { aCorrectionSaid, aMoveSaid, aNameWithoutItsUnit, aPlaceAsListed, stockSaidForAsk, WHAT_THE_STOCK_LIST_KEEPS, type AStockChange, type AStockChangeDone, type AStockItem } from './the-stock-said';

/** The words the server says when it refuses, in plain full sentences. */
export const STOCK_REFUSED = {
  notOn: thisSuiteIsOff('The stock list'),
  onlyTheKeeper: 'Only an admin, somebody who leads a check-in here, or the person who keeps the stock list can open it.',
  onlyTheKeeperChanges: 'Only an admin, or the person who keeps the stock list, can change it.',
  notFound: 'That item was not found.',
  badName: 'Give the item a name.',
  alreadyThere: 'There is already an item with that name.',
  badCount: 'Give how many there are as a whole number, or leave it empty.',
  badRecords: 'Choose at least one thing each item records.',
};

/**
 * WHAT EACH ITEM CAN RECORD. Its name always; then what the keeper chooses: the four below, and details of her own, each by the name she
 * gives it ("Supplier"). Until she chooses, each item records how many there are, what they are counted in and where they are kept.
 */
export const THE_DETAILS = [
  { id: 'count', label: 'How many there are' },
  { id: 'unit', label: 'What they are counted in' },
  { id: 'place', label: 'Where they are kept' },
  { id: 'lowAt', label: 'When it is running low' },
] as const;
export type AKnownDetail = (typeof THE_DETAILS)[number]['id'];
export const WHAT_EACH_ITEM_RECORDS_AT_FIRST: string[] = ['count', 'unit', 'place'];
const isKnown = (d: string): d is AKnownDetail => THE_DETAILS.some((x) => x.id === d);

export interface Reader { userId: string; organizationId: string }

export interface StockBoard {
  items: { id: string; name: string; count: number | null; unit: string | null; place: string | null; lowAt: number | null; low: boolean; details: Record<string, string> }[];
  /** What each item records, in the keeper's order: one of the four by its id, or a detail of her own by its name. */
  records: { id: string; label: string; own: boolean }[];
  /** The four she can choose from. */
  choices: { id: string; label: string }[];
  /** The moves of stock, newest first, each in one plain sentence with who and when. */
  moves: { id: string; said: string; at: string }[];
  /** Whether this reader may change it: its keeper and the admins. A lead reads it and its history, and changes nothing. */
  mayChange: boolean;
}

type Change = { count?: number | string | null; unit?: string | null; place?: string | null; lowAt?: number | string | null; details?: Record<string, unknown> | null };

/**
 * A STOCK SHEET OR PHOTO BEING READ INTO THE LIST NOW, by organisation: who sent it, since when, and the promise that settles once its list is
 * written. Kept in this process, as a document's reading is (documents/what-a-document-says.ts), because the reading is.
 */
const SHEETS_BEING_READ = new Map<string, { byUserId: string | null; since: Date; read: Promise<void> }>();
/** The readings of each organisation's list waiting their turn, one after another (StockService.inTurn). */
const TURNS = new Map<string, Promise<void>>();
/**
 * MESSAGES FROM THE LIST'S KEEPER THAT THE OFFICE HAS RECEIVED AND NOT YET READ, by organisation (StockService.aKeepersMessageCameIn; the 21
 * December demo run, F5.I5). Marked as each arrives, before it waits its turn behind the keeper's earlier messages, and cleared once it is read.
 */
const NOT_YET_READ = new Map<string, Set<{ byUserId: string; read: Promise<void> }>>();
/** How long a reader of the list waits for a sheet being read before saying the list as it stands, and that the sheet is still being read. */
export const A_SHEET_IS_WAITED_FOR_MS = 90_000;

/**
 * HOW THE RECORD OF WHAT WENT IN AND OUT READS (recording 22, F3.7). The snapshot report read "Comfort took 2 boxes of A4 printer paper out
 * to the front desk" as paper that should now be counted at the front desk and was missing, called her recount of the visitor badges and her
 * corrected toner line unexplained, and told Hajiya Fatima to "ask Comfort Adaji to account for the missing badges and paper". Every reader
 * of the list (Ask and every report) is told, with the record, what its moves mean, so nobody honest is flagged by a misreading.
 */
export const HOW_THE_STOCK_RECORD_READS = 'WHAT WENT IN AND OUT OF THE STOCK, newest first. This is the record of what was used. Stock taken out, to a place or for a purpose ("out to the front desk", "for the big printer"), was given out or used there: it has left the list, and is never stock that should be counted somewhere else. A count the keeper set is a recount: it is what is there now, and its difference from the count before is not a loss on its own. A move that was corrected was put right by whoever gave it. Where a change gives no reason, you may say plainly that no reason is on record. Say that something is missing, or ask somebody to account for it, only where a count, a document or somebody\'s words show that something is missing.';

/**
 * THE OFFICE STOCK LIST (#/suite/stock; the 19 December demo run, issues 10 and 12). A suite of its own, kept by the admins and by whoever
 * they named as its keeper, who need not be an admin. Anybody else is refused the board and every change, whatever the screen shows, and
 * nobody reads it while the suite is off.
 *
 * Each item has a name and what the keeper chose it records. The count has one writer, `applyStock`, which keeps every move in or out with
 * who and when; the web's own count change goes through it too. Told to Groundwork on WhatsApp, by email or in Ask, the model reads what
 * changes (the-stock-said.ts) and `applyStock` writes it. Ask and the reports read it as it stands (`theStockListSaid`).
 */
@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  async board(reader: Reader): Promise<StockBoard> {
    await this.suiteOn(reader.organizationId);
    const mayChange = await this.mayKeep(reader.organizationId, reader.userId);
    if (!mayChange && !(await this.mayRead(reader.organizationId, reader.userId))) throw new ForbiddenException(STOCK_REFUSED.onlyTheKeeper);
    return this.read(reader.organizationId, mayChange);
  }

  async add(reader: Reader, input: { name?: unknown } & Change): Promise<StockBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader, true);
    const name = aNameWithoutItsUnit(typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ').slice(0, 120) : '', typeof input.unit === 'string' ? input.unit : null);
    if (!name) throw new BadRequestException(STOCK_REFUSED.badName);
    const org = reader.organizationId;
    if (await this.prisma.stockItem.findFirst({ where: { organizationId: org, name: { equals: name, mode: 'insensitive' } }, select: { id: true } })) {
      throw new BadRequestException(STOCK_REFUSED.alreadyThere);
    }
    const { count, ...data } = this.checked(input);
    const made = await this.prisma.stockItem.create({ data: { organizationId: org, name, ...data, details: (data.details ?? {}) as never, updatedById: reader.userId }, select: { id: true } });
    if (typeof count === 'number') await this.applyStock(org, reader.userId, [{ id: made.id, how: 'count', amount: count }]);
    return this.read(org);
  }

  async change(reader: Reader, id: string, input: Change): Promise<StockBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader, true);
    const item = await this.prisma.stockItem.findUnique({ where: { id }, select: { id: true, organizationId: true, details: true } });
    if (!item || item.organizationId !== reader.organizationId) throw new NotFoundException(STOCK_REFUSED.notFound);
    const { count, details, ...data } = this.checked(input);
    await this.prisma.stockItem.update({ where: { id }, data: { ...data, ...(details ? { details: { ...((item.details as Record<string, string>) ?? {}), ...details } as never } : {}), updatedById: reader.userId } });
    /* A count changed on the web is a move like any other, with who and when (one writer of the count). */
    if (typeof count === 'number') await this.applyStock(reader.organizationId, reader.userId, [{ id, how: 'count', amount: count }]);
    return this.read(reader.organizationId);
  }

  /** The keeper chooses what each item records, on the web or by telling Groundwork. Kept on the suite's answers beside the keeper. */
  async chooseWhatEachItemRecords(reader: Reader, records: unknown): Promise<StockBoard> {
    await this.suiteOn(reader.organizationId);
    await this.admitKeeper(reader, true);
    await this.keepWhatEachItemRecords(reader.organizationId, reader.userId, records);
    return this.read(reader.organizationId);
  }

  /** The one writer of what each item records. Returns the list kept, or refuses an empty one. */
  async keepWhatEachItemRecords(organizationId: string, userId: string, records: unknown): Promise<string[]> {
    /* The same detail said twice in another case is one, kept as first said. */
    const said = (Array.isArray(records) ? records : []).map((r) => (typeof r === 'string' ? r.replace(/\s+/g, ' ').trim().slice(0, 60) : '')).filter(Boolean);
    const wanted = said.filter((r, i) => said.findIndex((x) => x.toLowerCase() === r.toLowerCase()) === i).slice(0, 12);
    if (!wanted.length) throw new BadRequestException(STOCK_REFUSED.badRecords);
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'stock' } }, select: { answers: true } });
    await this.prisma.organizationSuite.update({
      where: { organizationId_suite: { organizationId, suite: 'stock' } },
      data: { answers: { ...((suite?.answers as Record<string, unknown>) ?? {}), records: wanted } as never, changedById: userId },
    });
    return wanted;
  }

  /** What each item records now: the keeper's choice, or the first three. */
  async whatEachItemRecords(organizationId: string): Promise<string[]> {
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'stock' } }, select: { answers: true } }).catch(() => null);
    const chosen = (suite?.answers as Record<string, unknown> | undefined)?.records;
    return Array.isArray(chosen) && chosen.length ? chosen.filter((x): x is string => typeof x === 'string') : WHAT_EACH_ITEM_RECORDS_AT_FIRST;
  }

  /** Whether the keeper has said what each item records yet. */
  async hasChosenWhatEachItemRecords(organizationId: string): Promise<boolean> {
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'stock' } }, select: { answers: true } }).catch(() => null);
    const chosen = (suite?.answers as Record<string, unknown> | undefined)?.records;
    return Array.isArray(chosen) && chosen.length > 0;
  }

  /**
   * WHAT THE KEEPER IS ASKED ABOUT THE LIST, the same wherever she is asked: when she is handed it, by email and on WhatsApp, and when she
   * writes about setting it up. Until she has said what each item records, that is the question; then her list (the 20 December demo run, F5.I1).
   */
  async whatTheKeeperIsAsked(organizationId: string): Promise<string> {
    const [list, records, chosen] = await Promise.all([this.theStock(organizationId), this.whatEachItemRecords(organizationId), this.hasChosenWhatEachItemRecords(organizationId)]);
    return WHAT_THE_STOCK_LIST_KEEPS(list.length, chosen ? records : null);
  }

  // ---------------------------------------------------------------------------------------------

  private checked(input: Change): { count?: number; unit?: string | null; place?: string | null; lowAt?: number | null; details?: Record<string, string> } {
    const out: { count?: number; unit?: string | null; place?: string | null; lowAt?: number | null; details?: Record<string, string> } = {};
    const whole = (v: unknown) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new BadRequestException(STOCK_REFUSED.badCount);
      return n;
    };
    if (input.count !== undefined && input.count !== null && String(input.count).trim() !== '') out.count = whole(input.count);
    if (input.unit !== undefined) out.unit = typeof input.unit === 'string' ? input.unit.trim().slice(0, 40) || null : null;
    if (input.place !== undefined) out.place = typeof input.place === 'string' ? input.place.trim().slice(0, 120) || null : null;
    if (input.lowAt !== undefined) out.lowAt = input.lowAt === null || String(input.lowAt).trim() === '' ? null : whole(input.lowAt);
    if (input.details && typeof input.details === 'object') {
      out.details = Object.fromEntries(Object.entries(input.details)
        .map(([k, v]) => [k.replace(/\s+/g, ' ').trim().slice(0, 60), typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, 200) : ''])
        .filter(([k]) => k));
    }
    return out;
  }

  /** The list as it stands; everybody it is served to after a change keeps it, so may change it, unless said otherwise. */
  private async read(organizationId: string, mayChange = true): Promise<StockBoard> {
    const [items, moves, records] = await Promise.all([
      this.prisma.stockItem.findMany({ where: { organizationId }, select: { id: true, name: true, count: true, unit: true, place: true, lowAt: true, details: true }, orderBy: { name: 'asc' } }),
      /* The whole history, newest first; the page shows the newest and "Show more" for the rest (recording 21, F3.6A: only the latest ten were
         served, so Comfort's first counts dropped off with no way to see them). */
      this.theNewestMoves(organizationId, 1000),
      this.whatEachItemRecords(organizationId),
    ]);
    return {
      mayChange,
      items: items.map((i) => ({
        id: i.id, name: i.name, count: i.count ?? null, unit: i.unit ?? null, place: aPlaceAsListed(i.place), lowAt: i.lowAt ?? null,
        low: i.lowAt !== null && i.count !== null && i.count <= i.lowAt,
        details: Object.fromEntries(Object.entries((i.details as Record<string, unknown>) ?? {}).filter(([, v]) => typeof v === 'string' && v)) as Record<string, string>,
      })),
      records: records.map((r) => (isKnown(r) ? { id: r, label: THE_DETAILS.find((d) => d.id === r)!.label, own: false } : { id: r, label: r, own: true })),
      choices: THE_DETAILS.map((d) => ({ id: d.id, label: d.label })),
      moves: moves.map((m) => ({ id: m.id, said: m.said, at: m.at.toISOString() })),
    };
  }

  // ---------------------------------------------------------------------------------------------
  // WHO KEEPS IT, THE LIST AS IT STANDS, AND ITS ONE WRITER.

  /** Whoever the admin named as the keeper of the stock list: their sign-in and name, or null. */
  async keeperOf(organizationId: string): Promise<{ userId: string; name: string } | null> {
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'stock' } }, select: { answers: true } }).catch(() => null);
    const id = (suite?.answers as Record<string, unknown> | undefined)?.keeper;
    if (typeof id !== 'string') return null;
    const u = await this.prisma.user.findUnique({ where: { id }, select: { firstName: true, lastName: true } }).catch(() => null);
    return u ? { userId: id, name: [u.firstName, u.lastName].filter(Boolean).join(' ').trim() } : null;
  }

  /** Whether this person keeps the list: an admin here, or the named keeper. Never a guest. */
  async mayKeep(organizationId: string, userId: string | null): Promise<boolean> {
    if (!userId) return false;
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    if (!m?.role || m.role === 'GUEST') return false;
    return m.role === 'ADMIN' || (await this.keeperOf(organizationId))?.userId === userId;
  }

  /**
   * Whether this person may open and read the list and what came in and went out: whoever keeps it, and whoever leads a check-in here (Hafsah,
   * 26 December 2026: Fatima leads the office's check-ins and is not an admin). Never a guest. Changing it stays with its keeper (mayKeep).
   */
  async mayRead(organizationId: string, userId: string | null): Promise<boolean> {
    if (await this.mayKeep(organizationId, userId)) return true;
    if (!userId) return false;
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    return !!m?.role && m.role !== 'GUEST' && (await leadsACheckInHere(this.prisma, organizationId, userId));
  }

  /**
   * WHERE ITS KEEPER STANDS WITH THE LIST, for what is said to them when nothing of theirs is running (said-with-no-check-in-running.ts): that
   * they keep it, whether they have said what each item records, and the list as it stands. The 21 December demo run, F3.3: Comfort, who had
   * chosen what each item records and emailed her spreadsheet, said "Hi" on WhatsApp and was asked for both again, because the writer read
   * only the welcome that had asked for them. Null for anybody who does not keep it, or while it is off.
   */
  async whereItsKeeperStands(organizationId: string, userId: string | null): Promise<string | null> {
    if (!userId || (await this.keeperOf(organizationId))?.userId !== userId || !(await this.isOn(organizationId))) return null;
    const chosen = await this.hasChosenWhatEachItemRecords(organizationId);
    return [
      `They keep the office stock list. ${chosen ? 'They have already said what each item on it records.' : 'They have not said yet what each item on it records.'}`,
      await this.theStockListSaid(organizationId, userId),
    ].filter(Boolean).join('\n');
  }

  /** Whether the suite is on, without refusing. */
  async isOn(organizationId: string): Promise<boolean> {
    return this.suiteOn(organizationId).then(() => true, () => false);
  }

  /** The list as it stands, for the model and for what is said back. */
  async theStock(organizationId: string): Promise<AStockItem[]> {
    const rows = await this.prisma.stockItem.findMany({ where: { organizationId }, select: { id: true, name: true, count: true, unit: true, oneSaid: true, place: true, lowAt: true, details: true }, orderBy: { name: 'asc' } });
    return rows.map((r) => ({ ...r, details: (r.details as Record<string, string>) ?? {} }));
  }

  /** The last move of each item, for Ask: when, who, and what. */
  async theLastMoves(organizationId: string): Promise<Map<string, { at: Date; by: string | null; kind: string; change: number; countAfter: number; note: string | null; correctedFrom: number | null }>> {
    const rows = await this.prisma.stockMove.findMany({ where: { organizationId }, orderBy: { at: 'desc' }, take: 500, select: { itemId: true, at: true, byUserId: true, kind: true, change: true, countAfter: true, note: true, correctedFrom: true } });
    const names = await this.namesOf(rows.map((r) => r.byUserId));
    const out = new Map<string, { at: Date; by: string | null; kind: string; change: number; countAfter: number; note: string | null; correctedFrom: number | null }>();
    for (const r of rows) if (!out.has(r.itemId)) out.set(r.itemId, { at: r.at, by: r.byUserId ? names.get(r.byUserId) ?? null : null, kind: r.kind, change: r.change, countAfter: r.countAfter, note: r.note, correctedFrom: r.correctedFrom });
    return out;
  }

  /**
   * THE STOCK LIST AS IT STANDS, SAID ONCE, for everybody here who is not a guest, while it is on: Ask reads it with every question, and a
   * report is written from it (the 19 December demo run, F3.7: the right count in Ask, and nothing about stock in any report). It is said
   * while the list is still empty too, with who keeps it, so a question about the stock is never told nothing about it has come in (the 21
   * December demo run, F5.I5). While a sheet is being read into it, it waits for the sheet, up to `waitMs`, and says it is still being read
   * if it is; a reader nobody waits on (a report written in the background) waits until it is read, with `waitMs` Infinity. Null when it is
   * off or the reader may not read it.
   */
  async theStockListSaid(organizationId: string, userId: string | null, waitMs = A_SHEET_IS_WAITED_FOR_MS): Promise<string | null> {
    if (!userId) return null;
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    if (!m?.role || m.role === 'GUEST' || !(await this.isOn(organizationId))) return null;
    const sheet = SHEETS_BEING_READ.get(organizationId);
    /* And every message from the keeper that has come in and is not read yet, but never the asker's own, so a keeper never waits on herself. */
    const unread = [...(NOT_YET_READ.get(organizationId) ?? [])].filter((m) => m.byUserId !== userId).map((m) => m.read);
    /* The wait does not hold the server open once the sheet is read (ref: false), so it needs no clearing. */
    if ((sheet || unread.length) && waitMs > 0) await Promise.race([Promise.all([sheet?.read, ...unread]), ...(Number.isFinite(waitMs) ? [waitFor(waitMs, undefined, { ref: false })] : [])]);
    const still = SHEETS_BEING_READ.get(organizationId) ?? null;
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const keeper = await this.keeperOf(organizationId);
    const by = still?.byUserId ? (await this.namesOf([still.byUserId])).get(still.byUserId) ?? null : null;
    /* The counts stand as the last move left them, so that is the time they are said at, never the time they were read (the 21 December demo
       run, F3.7: a report said "as it stood at 4:12pm", the minute it was written, of counts last changed that morning). */
    const moves = await this.theLastMoves(organizationId);
    const last = [...moves.values()].reduce<Date | null>((at, m) => (!at || m.at > at ? m.at : at), null);
    const list = stockSaidForAsk(await this.theStock(organizationId), moves, zone, { keeper: keeper?.name || null, beingRead: still ? { by, since: still.since } : null, at: last });
    /* And what went in and out, which is what was used (recording 21, F3.13: the emailed report said "no usage records are on file" and
       asked Comfort for them, while the toner and paper she logged going out were on record). */
    const history = await this.theNewestMoves(organizationId, 60).catch(() => []);
    return history.length ? `${list}\n\n${HOW_THE_STOCK_RECORD_READS}\n${history.map((h) => `- ${h.said}`).join('\n')}` : list;
  }

  /**
   * A MESSAGE FROM THE KEEPER HAS COME IN, from now until the function returned is called once it has been read (the 21 December demo run,
   * F5.I5). Comfort's "5 boxes of printer paper in" waited behind her spreadsheet, and Hajiya Fatima, asking after it was sent, was told 12 boxes
   * 28 seconds before it was read. Called where a message arrives, before it waits its turn; a message from anybody but the keeper marks nothing,
   * so only an answer about the stock waits, and only on her. `from` is the email address or the phone number it came from.
   */
  async aKeepersMessageCameIn(office: { id?: string | null; slug?: string | null }, from: string): Promise<() => void> {
    const nothing = () => undefined;
    const org = office.id ? { id: office.id } : office.slug ? await this.prisma.organization.findUnique({ where: { slug: office.slug }, select: { id: true } }).catch(() => null) : null;
    if (!org || !(await this.isOn(org.id))) return nothing;
    const keeper = await this.keeperOf(org.id);
    if (!keeper) return nothing;
    const user = await this.prisma.user.findUnique({ where: { id: keeper.userId }, select: { email: true } }).catch(() => null);
    const people = await this.prisma.person.findMany({ where: { organizationId: org.id, linkedUserId: keeper.userId }, select: { email: true, phone: true } }).catch(() => []);
    const said = (x: string | null | undefined) => (String(x ?? '').includes('@') ? String(x).trim().toLowerCase() : String(x ?? '').replace(/\D/g, ''));
    const hers = new Set([user?.email, ...people.flatMap((p) => [p.email, p.phone])].map(said).filter(Boolean));
    if (!hers.has(said(from))) return nothing;
    let done: () => void = nothing;
    const mark = { byUserId: keeper.userId, read: new Promise<void>((go) => { done = go; }) };
    const marks = NOT_YET_READ.get(org.id) ?? new Set();
    marks.add(mark);
    NOT_YET_READ.set(org.id, marks);
    return () => {
      marks.delete(mark);
      if (!marks.size && NOT_YET_READ.get(org.id) === marks) NOT_YET_READ.delete(org.id);
      done();
    };
  }

  /**
   * A SHEET OR A PHOTO IS BEING READ INTO THE LIST, from now until the function returned is called, which the reader of what was sent calls once
   * its list is written or it turned out to be something else (assistant.service.ts theStockList).
   */
  aSheetIsBeingRead(organizationId: string, byUserId: string | null): () => void {
    let done: () => void = () => undefined;
    const read = new Promise<void>((go) => { done = go; });
    const sheet = { byUserId, since: new Date(), read };
    SHEETS_BEING_READ.set(organizationId, sheet);
    return () => {
      if (SHEETS_BEING_READ.get(organizationId) === sheet) SHEETS_BEING_READ.delete(organizationId);
      done();
    };
  }

  /**
   * ONE READING OF THE LIST AT A TIME, by organisation (the 21 December demo run, F3.3). Comfort's spreadsheet came by email and her photo of the
   * paper list on WhatsApp a minute later, while the spreadsheet was still being read. The photo was read beside the list as it stood before the
   * spreadsheet was written, so the model rightly found none of its lines there, and the same stock in other words ("Printer paper (A4)" beside
   * "A4 printer paper") became new rows. Read one after another, each reading sees the list the one before it wrote, and the model says by
   * meaning which item each line is. Kept in this process, as a sheet being read is.
   */
  async inTurn<T>(organizationId: string, read: () => Promise<T>): Promise<T> {
    const mine = (TURNS.get(organizationId) ?? Promise.resolve()).then(read);
    const after = mine.then(() => undefined, () => undefined);
    TURNS.set(organizationId, after);
    try {
      return await mine;
    } finally {
      if (TURNS.get(organizationId) === after) TURNS.delete(organizationId);
    }
  }

  /**
   * THE ONE WRITER OF THE COUNT. Each change is an item on the list (by id) or a new one by name: items in,
   * items out, or the count set. Written with the move, who and when, in one transaction per item. Out never takes a count below nothing;
   * that line is not written, and is said. Returns what was done, for the sentences said back (the-stock-said.ts).
   */
  async applyStock(
    organizationId: string,
    userId: string,
    changes: (Partial<AStockChange> & { how: 'in' | 'out' | 'count'; amount: number })[],
  ): Promise<{ done: AStockChangeDone[]; list: AStockItem[] }> {
    await this.suiteOn(organizationId);
    const before = await this.theStock(organizationId);
    const done: AStockChangeDone[] = [];
    const select = { id: true, name: true, count: true, unit: true, oneSaid: true, place: true, lowAt: true, details: true } as const;
    for (const told of changes) {
      /* An item is named without its unit, which has its own field (aNameWithoutItsUnit). */
      const c = told.name ? { ...told, name: aNameWithoutItsUnit(told.name, told.unit) } : told;
      const known = c.id ? before.find((i) => i.id === c.id) : before.find((i) => !!c.name && i.name.toLowerCase() === c.name.toLowerCase());
      if (!known && (c.how === 'out' || !c.name)) continue;
      const was = known?.count ?? null;
      /*
       * A MOVE PUT RIGHT (recording 21, F3.6A). Comfort logged 4 toner used, then said "2 we use, not 4": the count went right, but the history
       * kept "took 4 toner out" beside a new "set the count to 4", so a reader believed 4 were used. A correction changes the move it corrects:
       * it says the right amount and what was first said, the count after it and after every later move of the item moves by the difference,
       * and so does the item's count. Only an amount in or out is put right this way; a count they correct is a count.
       */
      const fixing = c.corrects && known && c.how !== 'count'
        ? await this.prisma.stockMove.findFirst({ where: { id: c.corrects, organizationId, itemId: known.id, kind: c.how }, select: { id: true, kind: true, change: true, at: true, note: true, correctedFrom: true } })
        : null;
      if (fixing && known) {
        const given = Math.abs(fixing.change);
        const right = fixing.kind === 'in' ? c.amount : -c.amount;
        const by = right - fixing.change;
        const now = (was ?? 0) + by;
        if (now < 0) { done.push({ done: 'not enough', item: known, amount: c.amount }); continue; }
        const row = await this.prisma.$transaction(async (tx) => {
          await tx.stockMove.update({ where: { id: fixing.id }, data: { change: right, correctedFrom: fixing.correctedFrom ?? given, countAfter: { increment: by } } });
          await tx.stockMove.updateMany({ where: { itemId: known.id, at: { gt: fixing.at } }, data: { countAfter: { increment: by } } });
          return tx.stockItem.update({ where: { id: known.id }, data: { count: now, updatedById: userId }, select });
        });
        done.push({ done: 'corrected', item: { ...row, details: (row.details as Record<string, string>) ?? {} }, amount: c.amount, before: given, note: fixing.note, kind: fixing.kind as 'in' | 'out' });
        continue;
      }
      if (c.how === 'out' && (was ?? 0) < c.amount) { done.push({ done: 'not enough', item: known!, amount: c.amount }); continue; }
      const now = c.how === 'count' ? c.amount : (was ?? 0) + (c.how === 'in' ? c.amount : -c.amount);
      const details = {
        ...(c.unit ? { unit: c.unit } : {}), ...(c.one ? { oneSaid: c.one } : {}), ...(c.place ? { place: c.place } : {}), ...(typeof c.lowAt === 'number' ? { lowAt: c.lowAt } : {}),
        ...(c.details && Object.keys(c.details).length ? { details: { ...(known?.details ?? {}), ...c.details } as never } : {}),
      };
      const row = await this.prisma.$transaction(async (tx) => {
        const r = known
          ? await tx.stockItem.update({ where: { id: known.id }, data: { count: now, ...details, updatedById: userId }, select })
          : await tx.stockItem.upsert({
            where: { organizationId_name: { organizationId, name: c.name! } },
            create: { organizationId, name: c.name!, count: now, ...details, updatedById: userId },
            update: { count: now, ...details, updatedById: userId },
            select,
          });
        /*
         * A MOVE IS WRITTEN ONLY WHERE THE COUNT MOVED (the 20 December demo re-record, F3.4). A spreadsheet and a photo of the paper list holding
         * the same counts were two lists, and each wrote a count for every line, so "What came in and went out" said every count twice, and Ask
         * read "it last changed" on a day nothing changed. A count that is what the list already holds changes nothing and is not a move.
         */
        if (now !== was) await tx.stockMove.create({ data: { organizationId, itemId: r.id, kind: c.how, change: c.how === 'count' ? now - (was ?? 0) : c.how === 'in' ? c.amount : -c.amount, countAfter: now, note: c.note ?? null, byUserId: userId } });
        return r;
      });
      const item = { ...row, details: (row.details as Record<string, string>) ?? {} };
      done.push({ done: c.how, item, amount: c.amount, before: was, note: c.note ?? null, isNew: !known });
    }
    return { done, list: await this.theStock(organizationId) };
  }

  /** The newest moves, each in one sentence with its day and time: "Comfort Adaji took 2 boxes of A4 printer paper out to the front desk on Friday 18 December at 8:56am." */
  async theNewestMoves(organizationId: string, take: number): Promise<{ id: string; said: string; at: Date }[]> {
    const rows = await Promise.resolve(this.prisma.stockMove?.findMany?.({ where: { organizationId }, orderBy: { at: 'desc' }, take, select: { id: true, kind: true, change: true, countAfter: true, note: true, correctedFrom: true, byUserId: true, at: true, item: { select: { name: true, unit: true, oneSaid: true } } } })).catch(() => null) ?? [];
    const names = await this.namesOf(rows.map((r) => r.byUserId));
    const zone = rows.length ? (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE : THE_PRODUCTS_OWN_ZONE;
    return rows.map((r) => {
      const by = (r.byUserId && names.get(r.byUserId)) || 'Somebody';
      const day = `${r.at.toLocaleDateString('en-GB', { weekday: 'long', timeZone: zone })} ${r.at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: zone })}`;
      /* Its time as well as its day: a list told several moves in one morning read them all as one day (recording 21, F3.6A). */
      const time = r.at.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: zone }).replace(/\s/g, '');
      return { id: r.id, said: `${aMoveSaid(r, r.item, by)} on ${day} at ${time}.${aCorrectionSaid(r)}`, at: r.at };
    });
  }

  private async namesOf(ids: (string | null)[]): Promise<Map<string, string>> {
    const wanted = [...new Set(ids.filter((x): x is string => !!x))];
    if (!wanted.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, firstName: true, lastName: true } }).catch(() => []);
    return new Map(users.map((u) => [u.id, [u.firstName, u.lastName].filter(Boolean).join(' ').trim()]));
  }

  private async suiteOn(organizationId: string): Promise<void> {
    const suite = await this.prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: 'stock' } }, select: { isOn: true } });
    if (!suite?.isOn) throw new NotFoundException(STOCK_REFUSED.notOn);
  }

  private async admitKeeper(reader: Reader, toChange = false): Promise<void> {
    if (!(await this.mayKeep(reader.organizationId, reader.userId))) throw new ForbiddenException(toChange ? STOCK_REFUSED.onlyTheKeeperChanges : STOCK_REFUSED.onlyTheKeeper);
  }
}
