/**
 * THE THINGS A FILE LISTS ARE THE CHECK-IN'S OPEN ITEMS (the 19 December demo recording, issue 6).
 *
 * Ngozi sent the list of bills she follows before the Assembly. It was kept as a file and nothing more: no bill was on the record, so her
 * check-in never asked what happened to any of them. A file sent to a check-in is now read the way the check-in's own lines are read (the
 * board's one reading of the records, board.listener.ts), and each thing it lists that is not on record yet becomes one of the check-in's
 * items, at the stage the file gives it. Every page and the check-in itself read those items (where-the-check-ins-work-stands), so the
 * officer is asked about each one at its own stage. The model reads the file; nothing here matches words.
 *
 * WHAT THE LEAD LISTED AT SET-UP IS READ THE SAME WAY (the 19 December demo run, F1.3, F4.F1.3, F5.F1.3). The three bills to watch, with
 * their stages and what the office is doing on each, were understood at set-up and kept only as key facts, so the watchlist had no place
 * of its own and the lead typed it again into his own private notes. What the lead wrote while setting the check-in up is now one line of
 * the lead's, read by the same reader, so each thing to follow is an item from the first day, at the stage given.
 *
 * The documents part has no board of its own, so the board's reader is handed here when it starts, the way the risk writer is.
 */
export interface AFileOnACheckIn {
  id: string;
  groundId: string;
  participantId: string;
  fileName: string;
  /** The file's words, as every reader reads them (what-a-document-says, theWordsToRead). */
  words: string;
  at: Date;
}

type TheReader = (file: AFileOnACheckIn) => Promise<string[] | null>;

let reader: TheReader | null = null;

export function theItemsAFileListsAreReadBy(read: TheReader): void {
  reader = read;
}

/** The ids of the items the file put on record, or null where nothing was read. Never throws. */
export async function keepTheItemsAFileLists(file: AFileOnACheckIn): Promise<string[] | null> {
  if (!reader || !file.words.trim()) return null;
  return reader(file).catch(() => null);
}
