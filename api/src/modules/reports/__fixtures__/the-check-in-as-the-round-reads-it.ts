/**
 * THE CHECK-IN AS THE DATABASE GIVES IT TO THE ROUND'S ONE OWNER (theRoundOn, grounds/this-sessions-count.ts): its people and every row
 * of theirs, each row carrying whose it is. A bed whose people carry their own rows as `checkIns` answers ground.findUnique with this, as
 * the database does; a row with no session of its own is in `session`, the one the bed's people were asked about.
 */
export function theCheckInAsTheRoundReadsIt(ground: Record<string, unknown>, people: any[], session = 1): Record<string, unknown> {
  return {
    ...ground,
    participants: people.map(({ checkIns: _theirRows, ...p }) => p),
    checkIns: people.flatMap((p) => ((p.checkIns ?? []) as any[]).map((c, i) => ({ id: `${p.id}-${i}`, sessionNumber: session, ...c, participantId: p.id }))),
  };
}
