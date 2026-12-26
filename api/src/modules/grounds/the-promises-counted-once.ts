import { thePromisesNow } from '../board/where-each-thing-stands-now';
import { onePromiseOneState, type APromiseAndItsState } from './your-board';

/**
 * A PERSON'S PROMISES, READ AND COUNTED ONCE, FOR EVERY PAGE (fix plan, pattern 1; quarter test, 28 October 2026).
 *
 * Joseph's My work read "17 of 18 promises kept" and his You page, the same day, "You said you would do 17 things. 4 done, 1 not done,
 * 12 still open." Mercy read "7 of 9" and "2 done, 2 not done". My work read the promises the record keeps (said done is done, a
 * commitment and the to-do they wrote for it are one promise), and the You page re-read the raw commitment rows on its own. Both, and
 * the self-review draft, now read the promises here, and count them with `thePromisesCounted`, so a promise has one state and a count
 * has one number wherever it is shown.
 *
 * Only the participants handed in are read, and they are the reader's own, or the person whose page a lead may read.
 */
export async function thePromisesOf(
  prisma: any,
  participantIds: readonly string[],
  labelOf: (groundId: string) => string,
  opts: { groundId?: string; now?: Date } = {},
): Promise<APromiseAndItsState[]> {
  if (!participantIds.length) return [];
  const inThem = { participantId: participantIds.length === 1 ? participantIds[0] : { in: [...participantIds] }, ...(opts.groundId ? { groundId: opts.groundId } : {}) };
  const [commitments, ownToDos] = await Promise.all([
    /*
     * THE PROMISES, AND ONLY THE PROMISES (fix round 28, BB: D-12-R26-02). A record line is never read as a promise: a promise keeps the line it
     * was made from by its id (recordEntryId), and its state, action and words are the promise's own. Grace called off "I can forward it later"
     * on 19 January; the correction had written a new line, "Withdrawn by Grace. She is not forwarding the fundi's WhatsApp quote.", which no
     * promise was made from, and the read of "commitments kept only as record lines" listed it as one more open promise of hers, in Ask and in
     * the correction's own list of her other promises. A promise called off stands in none of the states read here, so it is listed nowhere.
     */
    thePromisesNow(prisma, inThem, { orderBy: { createdAt: 'asc' } }),
    Promise.resolve(prisma.personObjective?.findMany?.({
      where: { ...inThem, authoredBy: 'self', kind: { in: ['COMMITMENT', 'TODO'] } },
      select: { id: true, groundId: true, participantId: true, text: true, kind: true, status: true, statusChangedAt: true, authoredBy: true, dueSaid: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    })).catch(() => []),
  ]);
  /*
   * Each promise's state is its row's, as its one writer settled it (assistant/a-commitment-has-one-writer.ts), which the board reads too.
   * No reading of the lines here decides a promise is done (retest 24, D-03-R21-01: Moses's open promise read "Done on 16 January" on My
   * work, from a served matching of his 16 January lines, while the row and the board said open).
   */
  return onePromiseOneState(((commitments as any[]) ?? []) as any, ((ownToDos as any[]) ?? []) as any, labelOf, opts.now ?? new Date()).sort((a, b) => a.t - b.t);
}

export interface PromisesCounted {
  /** Every promise they made themselves: a line the lead asked for is not theirs to count. */
  said: number;
  kept: number;
  notDone: number;
  open: number;
}

/** The one count of promises: what My work's tile, the You page's line and the self-review draft all say. */
export function thePromisesCounted(promises: readonly { status: string; explicit?: boolean | null }[]): PromisesCounted {
  const theirs = promises.filter((p) => p.explicit !== false);
  const kept = theirs.filter((p) => p.status === 'DONE').length;
  const notDone = theirs.filter((p) => p.status === 'NOT_DONE').length;
  return { said: theirs.length, kept, notDone, open: theirs.length - kept - notDone };
}

/**
 * WHAT HAPPENED TO WHAT THEY SAID THEY WOULD DO, IN ONE PLAIN SENTENCE (plan round 32: Brian's own My work read "0/2 promises kept this
 * month", a score on a person, from a count of its own). Said from the one count, everywhere it is said: My work and the You page.
 * "You said you would do 6 things. 2 were not done, and 4 are still open."
 */
export function whatHappenedToThePromises(c: PromisesCounted): string {
  if (!c.said) return 'You have not said you would do anything yet.';
  const parts = [
    c.kept ? (c.kept === c.said ? (c.said === 1 ? 'It is done' : 'All of them are done') : `${c.kept} ${c.kept === 1 ? 'is' : 'are'} done`) : '',
    c.notDone ? `${c.notDone} ${c.notDone === 1 ? 'was' : 'were'} not done` : '',
    c.open ? (c.open === c.said ? (c.said === 1 ? 'It is still open' : 'All of them are still open') : `${c.open} ${c.open === 1 ? 'is' : 'are'} still open`) : '',
  ].filter(Boolean);
  const joined = parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `You said you would do ${c.said === 1 ? 'one thing' : `${c.said} things`}. ${joined}.`;
}
