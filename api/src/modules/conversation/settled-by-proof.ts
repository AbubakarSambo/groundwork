import { COUNTS_AS_A_SOURCE } from '../documents/what-kind-of-thing-a-document-is';

/**
 * PROOF CAN SETTLE A COMMITMENT (week 9 of docs/weekly-plan.md, decision 12: "systems first, then
 * proof, and until then they are the person's word").
 *
 * The first step settles a commitment from what the person says happened to it (what-happened-to-
 * what-they-said.ts). This is the second: a commitment is marked done when a record line in the same
 * check-in, by anybody, says it was delivered, and that line is
 *
 * BY ANYBODY (Halden round 3, group 8; scoring-c 1.4, M18). It was only the same person's own line, so
 * Zainab's promise to reply to the MITI invitation stayed open for eleven weeks after Chinedu reported
 * "Zainab sent the MITI RSVP on 8th", with the desk officer's reply attached, and Ask told Ebele the
 * promise went unmentioned. Proof closes a promise whoever sent it; what counts as proof is unchanged.
 *
 *   PROVEN     backed by a document its speaker added themselves (not generated notes, not the lead's
 *              plan, not somebody else's file: the same rule as the "Proven" mark, reports/how-a-line-
 *              is-known.ts), and the line is a thing that happened (PROGRESS), not a plan; or
 *   CONFIRMED  confirmed by the colleague who was waiting on it (conversation/confirmed-by-who-
 *              received-it.ts), which already means the line says it was delivered.
 *
 * and the model reads that the line delivers that very promise, and the line was written after the
 * commitment was made. A line from before the promise cannot keep it.
 *
 * WHICH PROMISE A LINE DELIVERS IS READ BY ITS MEANING, NEVER BY SHARED WORDS (Msingi round 2, M18). Code
 * kept a pair only when the line and the promise shared a word, so Imani's "486 of 486, file attached",
 * with the count sheet behind it, never kept her promise of the Kisumu count: not one word is the same.
 * The model pairs them; code checks only the ids, the proof, the order and that each is used once.
 *
 * HOW IT WAS SETTLED IS KEPT (`settledBy`: SAID, PROVEN or CONFIRMED) so a screen can show the mark.
 * A commitment settled DONE on the person's word can be moved up to PROVEN or CONFIRMED by proof that
 * comes later; its status and the date it was settled stay as they were.
 *
 * NEVER "NOT DONE" FROM PROOF. A document can show something was done; nothing here reads the lack of
 * one as a miss. And it is careful the other way too: a wrong "done" tells a lead something nobody
 * showed, so which line matches which commitment is asked of the model, and code checks every pair it
 * gives. When in doubt it stays as it was.
 */

export type HowItWasSettled = 'SAID' | 'PROVEN' | 'CONFIRMED';

export interface ACommitmentProofMaySettle {
  id: string;
  participantId: string | null;
  text: string;
  status: string;
  settledBy?: string | null;
  createdAt: Date | string;
}

export interface ALineThatMayProveIt {
  id: string;
  participantId: string;
  type: string;
  text: string;
  recallBased?: boolean | null;
  anchoredDocumentId?: string | null;
  anchoredOrigin?: string | null;
  confirmedAt?: Date | string | null;
  disputedAt?: Date | string | null;
  createdAt: Date | string;
}

/**
 * What a line can settle a commitment by, or null. `whoAdded` maps each backing document to whoever
 * added it: a document that cannot be found does not count here, unlike on the marks, because a
 * wrong "done" is worse than a line left as their word.
 */
export function whatThisLineProves(line: ALineThatMayProveIt, whoAdded: Map<string, string | null>): 'PROVEN' | 'CONFIRMED' | null {
  if (line.disputedAt) return null;
  const doc = line.anchoredDocumentId ?? null;
  const theirOwnDocument = !!doc && whoAdded.has(doc) && whoAdded.get(doc) === line.participantId;
  const aSource = line.anchoredOrigin == null || COUNTS_AS_A_SOURCE.has(line.anchoredOrigin);
  if (line.recallBased === false && theirOwnDocument && aSource && String(line.type) === 'PROGRESS') return 'PROVEN';
  if (line.confirmedAt) return 'CONFIRMED';
  return null;
}

/** Whether a commitment is one proof may still settle, or move up from their word. */
export function mayBeSettledByProof(c: ACommitmentProofMaySettle): boolean {
  if (c.status === 'UNKNOWN') return true;
  return c.status === 'DONE' && (c.settledBy == null || c.settledBy === 'SAID');
}

export const WHICH_COMMITMENT_A_LINE_KEEPS_PROMPT = `You are given the things people in one check-in said they would do, numbered, each with who said it, and record lines from the same check-in, lettered, each with who said it. Each line is something that happened, backed by a document or by the colleague who received it.

A line by anybody can keep a promise: "Amara sent the reply to the trade fair invitation on the 8th", said by a colleague with the organiser's answer attached, keeps Amara's promise to reply to that invitation. Pair a line with a thing somebody said they would do ONLY when the line says that very thing was done, delivered, sent or finished. Read what each means, not whether they share words: "all 120 invoices checked, list attached", with the list behind it, delivers a promise to go through the invoices, though no word is the same. A line about something else, a line that only plans it, or a line that says it is partly done or in progress is not a pair. Each thing and each line may be used at most once. When in doubt, leave it out. Most of the time there will be few pairs, or none.`;

export const WHICH_COMMITMENT_A_LINE_KEEPS_SCHEMA = {
  name: 'emit_commitments_kept',
  description: 'Each record line that says one of the numbered things was done, with the thing it did.',
  input_schema: {
    type: 'object',
    properties: {
      pairs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            commitment: { type: 'integer', description: 'The number of the thing they said they would do, as given.' },
            line: { type: 'string', description: 'The letter of the line that says it was done, as given.' },
          },
          required: ['commitment', 'line'],
        },
      },
    },
    required: ['pairs'],
  },
} as const;

const letter = (i: number) => String.fromCharCode(65 + i);

/** `who` names a person by their participant id, as the people in the check-in are called; somebody it cannot name is "Somebody". */
export function thePrompt(commitments: readonly { text: string; participantId?: string | null }[], lines: readonly { text: string; participantId?: string | null }[], who: (participantId: string | null | undefined) => string = () => 'Somebody'): string {
  return `WHAT PEOPLE SAID THEY WOULD DO:\n${commitments.map((c, i) => `${i + 1}. ${who(c.participantId)} said they would ${c.text}`).join('\n')}\n\nWHAT HAPPENED, BACKED:\n${lines.map((l, i) => `${letter(i)}. ${who(l.participantId)} said ${l.text}`).join('\n')}`;
}

const at = (d: Date | string) => new Date(d).getTime();

/**
 * The settlements to write, from the model's pairs, each checked here: the commitment may still be
 * settled by proof, the line proves something, it came after the promise, and it names the same thing.
 * Whose line it is does not matter (the owner-only close is gone, Halden round 3, group 8). One line
 * keeps one commitment, and a commitment is settled once.
 */
export function theProofSettlements(
  commitments: readonly ACommitmentProofMaySettle[],
  lines: readonly ALineThatMayProveIt[],
  whoAdded: Map<string, string | null>,
  pairs: readonly { commitment?: unknown; line?: unknown }[] | null | undefined,
): { id: string; settledBy: 'PROVEN' | 'CONFIRMED'; lineId: string; wasOpen: boolean }[] {
  const out: { id: string; settledBy: 'PROVEN' | 'CONFIRMED'; lineId: string; wasOpen: boolean }[] = [];
  const usedC = new Set<string>();
  const usedL = new Set<string>();
  for (const p of pairs ?? []) {
    const n = typeof p?.commitment === 'number' && Number.isInteger(p.commitment) ? p.commitment : NaN;
    const c = commitments[n - 1];
    const li = typeof p?.line === 'string' && /^[A-Z]$/.test(p.line.trim().toUpperCase()) ? p.line.trim().toUpperCase().charCodeAt(0) - 65 : -1;
    const l = lines[li];
    if (!c || !l || usedC.has(c.id) || usedL.has(l.id)) continue;
    if (!mayBeSettledByProof(c) || !c.participantId) continue;
    if (!(at(l.createdAt) > at(c.createdAt))) continue;
    const proves = whatThisLineProves(l, whoAdded);
    if (!proves) continue;
    usedC.add(c.id);
    usedL.add(l.id);
    out.push({ id: c.id, settledBy: proves, lineId: l.id, wasOpen: c.status === 'UNKNOWN' });
  }
  return out;
}
