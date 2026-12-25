import { peersAreNamedOn } from '../reports/peers-are-named';

/**
 * WHO MAY READ A RECORD (Halden round 3, review of groups 8 and 11). One rule, with one owner, for every reader of an item on record: the
 * board, the risks kept on the items, the probe in a person's own check-in, Ask's risk lines and the "check-in is complete" email.
 *
 * WHY THERE IS ONE. Group 8 made an item's stored owner whoever will do it (`WorkItem.ownerParticipantId`), so Musa's "Hajiya has the draft"
 * moved the item to Hajiya. The board still serves a record under the person who SAID the line it came from (run-26), and Hafsah has not
 * decided whether to change that. The risks and the probe walled by the stored owner instead, so a risk on Musa's line became one Hajiya
 * read, while the board did not serve her the item. Two rules for one record. Until Hafsah decides, every reader reads a record the way the
 * board does, through this file.
 *
 * THE RULE, AS THE BOARD HAS ALWAYS KEPT IT (board.service.ts, "THE LEAD'S OWN ROWS, FOR A PARTICIPANT WHERE PEOPLE DO NOT SEE EACH OTHER"):
 * - A record is the speaker's: the person who said the line it came from, or, for one added on the board, its stored owner (whoseRecordItIs).
 * - Whoever runs the check-in reads every record.
 * - Where people in the check-in see each other, anybody in it reads every record.
 * - Where they do not, a person reads their own records and those with nobody's name on them, and also the lead's own records where the
 *   caller says which place in the check-in is the lead's (the board then takes out of the lead's row any sentence about somebody else).
 */

/** Whose record it is, as the board serves it: the speaker of its line, or, for one added on the board, its stored owner. */
export function whoseRecordItIs(record: { saidByParticipantId?: string | null; ownerParticipantId?: string | null }): string | null {
  return record.saidByParticipantId ?? record.ownerParticipantId ?? null;
}

/**
 * Whether this reader may read this record at all. `record.participantId` is whose record it is (whoseRecordItIs). `isLead` is whoever runs
 * the check-in: its lead, the admin who set it up, or an admin who stands for her. `theLeadsParticipantId` is optional: where it is given, a
 * person also reads the lead's own records, as the board serves them; where it is not, they do not.
 */
export function theyMayReadThisRecord(
  reader: { participantId: string | null; isLead: boolean },
  record: { participantId: string | null },
  ground: { peersSeeEachOther: boolean; theLeadsParticipantId?: string | null },
): boolean {
  if (reader.isLead || ground.peersSeeEachOther) return true;
  const whose = record.participantId;
  if (!whose) return true;
  if (reader.participantId && whose === reader.participantId) return true;
  return !!ground.theLeadsParticipantId && whose === ground.theLeadsParticipantId;
}

/**
 * Whether this reader may read this person's name: the same rule, for a person. The lead reads every name, and so does anybody where people
 * see each other; where they do not, a person reads their own name and the lead's, and never a colleague's.
 */
export function theyMayReadThisName(
  reader: { participantId: string | null; isLead: boolean },
  participantId: string,
  ground: { peersSeeEachOther: boolean; theLeadsParticipantId?: string | null },
): boolean {
  return theyMayReadThisRecord(reader, { participantId }, ground);
}

/** The check-in's wall for this reader, worked out from the check-in itself through the one rule for whether peers are named. */
export function theCheckInsWallFor(
  ground: { scenario?: unknown; peersVisibleToEachOther?: boolean | null; initiatorId?: string | null; participants?: readonly any[] | null } | null | undefined,
  reader: { participantId: string | null; isLead: boolean },
): { peersSeeEachOther: boolean; theLeadsParticipantId: string | null } {
  const people = (ground?.participants ?? []) as any[];
  const theLeadsParticipantId = people.find((p) => !!ground?.initiatorId && p.userId === ground.initiatorId)?.id ?? null;
  return { peersSeeEachOther: peersAreNamedOn(ground as any, { participantId: reader.participantId }), theLeadsParticipantId };
}
