import { theCheckInsWallFor, theyMayReadThisRecord } from '../board/who-may-read-a-record';
import { mayReadTheLine, thePerson } from '../conversation/who-may-read-a-line';
import { whatPlannedItIs } from '../board/what-the-lead-set-stays-set';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from '../board/whose-number-is-whose-business';
import type { TheAccount, AnItemsAccount, ADetail } from './the-account';
import { DETAILS_FROM } from './a-detail-keeps-its-source';

/**
 * THE ACCOUNT, CUT FOR ONE READER: THE ONE FILTER (one-source plan, step 1, 23 December 2026).
 *
 * The account is built whole on the server, and this is the only place that cuts it for whoever reads it. It changes no privacy rule: it
 * applies the rules that exist, each from its own owner, in one place.
 *   - Which items a reader may read at all: the check-in's wall (theCheckInsWallFor, theyMayReadThisRecord), as the board reads it.
 *   - Which lines: mayReadTheLine (a line about somebody else, a line that cannot be true as said, a colleague's own aim where each person
 *     sees only their own, and a line taken back).
 *   - What a file shows: whoever runs the check-in, and the person who filed it (mayReadWhatAFileShows, below). Anybody else reads its name.
 *   - Which targets: targetsFor (a hidden target, and a decision the lead has to make about somebody, stay hers), and never a goal she
 *     has not told its person about yet (notToldYet, marked on the account by withoutWhatTheLeadHasNotToldThemAbout).
 *   - A claim that an item is somebody's is put to the lead, and read by her alone.
 *   - A waiting person is named to the people in the same check-in (Hafsah, 22 December): everybody in it reads its waits, who waits on
 *     whom and for what, as Ask has said them since. A page that lists only the handoffs a person is in (the board's) narrows that itself.
 *   - Ask reads a person only the items they own (onlyTheirOwn), as it always has; the board reads them the wall's.
 *   - Each person's own record (their promises and claims, their check-ins made, the documents they sent, and what they sent that is not read yet) is read by them and the lead; anybody else reads only who
 *     waits on whom, and only where people see each other.
 *   - An admin who is not in the check-in reads its round and who answered, and never anybody's words (Hafsah, 22 December), nor any
 *     writer's: what a model wrote is never served from their cut, only what code says (the-facts-said.ts, theFactsFilledIn).
 *   - The chief executive and finance, reading by their duty (readsByTheirDuty), read what everybody in the check-in may read of the work, and
 *     the report's sentences, but never a line's words and never a pattern: a line is only known to be there, so a sentence about it stands.
 */
export interface AnAccountsReader {
  participantId: string | null;
  /** Whoever runs the check-in: its lead, the admin who set it up, or an admin who stands for her. */
  runsIt: boolean;
  /** An admin reading a check-in they are not in. */
  outside?: boolean;
  /** Somebody outside it who reads it by their duty (readsByTheirDuty, grounds/who-may-read-this-check-in.ts). */
  byDuty?: boolean;
  /** Only the items this person owns, whatever the wall would let them read (Ask). */
  onlyTheirOwn?: boolean;
}

/** What a filed file shows is read by whoever runs the check-in and by the person who filed it. The one rule, for every reader of a filing. */
export const mayReadWhatAFileShows = (reader: { runsIt: boolean; participantId?: string | null }, filedBy: string | null | undefined): boolean =>
  reader.runsIt || (!!reader.participantId && filedBy === reader.participantId);

/** The item as it is kept, carrying its details as the account says them for this reader and no sources: a page that reads the stored row (Today
    reads its fields) never reads a detail the cut took away (retest 31, D-03-R31-01: Patrick's private remark in the Verification detail). */
export const asKept = (r: Record<string, any>, details: readonly ADetail[]): Record<string, any> => ({ ...r, fields: { ...Object.fromEntries(Object.entries(r.fields ?? {}).filter(([k, v]) => k !== DETAILS_FROM && (k.startsWith('_') || typeof v !== 'string'))), ...Object.fromEntries(details.map((d) => [d.label, d.value])) } });

export function theAccountForThisReader(a: TheAccount, reader: AnAccountsReader): TheAccount {
  if (reader.runsIt && !reader.outside) return a;
  const byDuty = !!reader.outside && !!reader.byDuty;
  if (reader.outside && !byDuty) {
    return {
      ...a,
      targets: [], items: [], waits: [], lines: [], promises: [], documents: [],
      people: a.people.map((p) => ({ participantId: p.participantId, promises: { kept: [], late: [], notDone: [], calledOff: [], open: [] }, claims: { said: 0, shown: 0 }, checkIns: p.checkIns, notReadYet: [], waitsOn: [], waitedOnBy: [] })),
      checkIn: { ...a.checkIn, stillOpen: { items: [], waits: [], promises: [] }, corrections: [] },
      readByAnAdminOutside: true,
    };
  }
  const me = reader.participantId;
  const wall = theCheckInsWallFor({ ...a.wall, participants: a.wall.participants }, { participantId: me, isLead: false });
  const lineReader = thePerson(me);
  const mayReadALine = (l: Parameters<typeof mayReadTheLine>[0] | null | undefined) => !!l && mayReadTheLine(l, lineReader, a.wall.whoSeesTargets);
  const lines = a.lines.filter(mayReadALine).map((l) => (byDuty ? { ...l, text: '' } : l));
  const readable = new Set(lines.map((l) => l.id));
  const targets = (targetsFor(a.targets.filter((t) => !t.notToldYet) as any, me, a.wall.whoSeesTargets === 'EVERYBODY' ? 'everybody' : UNLESS_SOMEBODY_SAYS, { isLead: false }).shown as unknown as TheAccount['targets'])
    .map((t) => ({ ...t, reported: byDuty ? [] : (t.reported ?? []).filter((r) => readable.has(r.lineId)) }));
  const targetIds = new Set(targets.map((t) => t.id));
  const inIt = (pid: string | null | undefined) => !!me && pid === me;
  /* A planned item carries its goal's name, so a colleague's goes with that goal's rule: until somebody speaks of it, and wherever the goal has a
     number, only a reader of the goal reads it. */
  const thePlanIsReadable = (i: AnItemsAccount): boolean => {
    const goal = whatPlannedItIs(i.record?.fields);
    return !goal || inIt(i.ownerParticipantId) || targetIds.has(goal) || (!!i.record?.sourceEntryId && a.targets.find((t) => t.id === goal)?.target == null);
  };
  const fromALine = (f: ADetail['from']) => !f?.entryId || readable.has(f.entryId);
  const aDetailTheyMayRead = (d: ADetail): ADetail | null => (fromALine(d.from) ? { ...d, alsoSaid: d.alsoSaid.filter((x) => fromALine(x.from)) } : null);
  const items: AnItemsAccount[] = a.items
    .filter((i) => (reader.onlyTheirOwn ? inIt(i.ownerParticipantId) : theyMayReadThisRecord({ participantId: me, isLead: false }, { participantId: i.whose }, wall)) && thePlanIsReadable(i))
    .map((i) => ({ i, details: i.details.map(aDetailTheyMayRead).filter((d): d is ADetail => !!d) }))
    .map(({ i, details }) => ({
      ...i,
      claimedBy: null,
      due: i.due && i.due.targetId && !targetIds.has(i.due.targetId) ? { ...i.due, fromTarget: null, targetId: null } : i.due,
      details,
      record: asKept(i.record, details),
      files: i.files.map((f) => (mayReadWhatAFileShows(reader, f.filedBy) ? f : { ...f, shows: null })),
      proof: i.proof.map((p) => (mayReadWhatAFileShows(reader, p.addedBy) ? p : { ...p, shows: null })),
      cameFrom: !byDuty && mayReadALine(i.cameFrom) ? i.cameFrom : null,
      saidSince: byDuty ? [] : i.saidSince.filter(mayReadALine),
      patterns: byDuty ? [] : i.patterns,
    }));
  const itemIds = new Set(items.map((i) => i.id));
  const people = a.people
    .filter((p) => inIt(p.participantId) || wall.peersSeeEachOther)
    .map((p) => (inIt(p.participantId) ? p : {
      participantId: p.participantId, promises: { kept: [], late: [], notDone: [], calledOff: [], open: [] }, claims: { said: 0, shown: 0 }, checkIns: { due: 0, made: 0, started: 0, missed: 0, onTime: 0, onTimeInARow: 0 }, notReadYet: [],
      waitsOn: p.waitsOn, waitedOnBy: p.waitedOnBy,
    }));
  const mine = a.people.find((p) => inIt(p.participantId));
  return {
    ...a,
    targets, items, lines, people,
    promises: a.promises.filter((p) => inIt(p.participantId)).map((p) => (byDuty || !mayReadALine(p.saidHappened) ? { ...p, saidHappened: null } : p)),
    documents: a.documents.filter((d) => inIt(d.participantId)).map((d) => (mayReadWhatAFileShows(reader, d.participantId) ? d : { ...d, shows: null })),
    checkIn: {
      ...a.checkIn,
      answered: wall.peersSeeEachOther ? a.checkIn.answered : a.checkIn.answered.filter(inIt),
      stillOpen: {
        items: a.checkIn.stillOpen.items.filter((id) => itemIds.has(id)),
        waits: a.checkIn.stillOpen.waits,
        promises: mine?.promises.open ?? [],
      },
      corrections: a.checkIn.corrections.filter((c) => inIt(c.participantId)),
    },
  };
}
