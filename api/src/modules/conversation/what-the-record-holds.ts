import { theKindsOfClaimInAnything } from './a-claim-the-record-does-not-hold';
import { whatTheRecordHoldsForClaims } from './what-the-record-holds-for-claims';
import { whatTheRecordHoldsForBlame } from './a-colleagues-fault-is-the-speakers-account';
import type { WhatTheRecordHolds } from './the-final-check';

/**
 * WHAT ONE CHECK-IN'S RECORD HOLDS, FOR THE FINAL CHECK (the-final-check). One lookup for every place Groundwork's own words are stored
 * or served: a report before it is stored, coaching, Today and You lines, the daily message and the weekly letter.
 *
 *   the claims       a reminder, an escalation (what-the-record-holds-for-claims), only for the kinds the text makes.
 *   the people       everybody in the check-in and each person's own lines (whatTheRecordHoldsForBlame), with the labels a report is stored in.
 *   the texts        each person's lines, the lead's setup, and WHAT THE CODE ITSELF WROTE beside the text (`codeWrote`): a name the
 *                    product worked out from the record is the record's value, so it is never cut.
 *   their own words  each person's lines, and the code's own lines, so credit the record or the code holds stands.
 *
 * Nothing read here is shown to anybody. A lookup that fails is left out, so the check never cuts on a lookup that failed.
 */
export async function whatTheRecordHolds(
  prisma: any,
  input: {
    groundId: string;
    /** The text, or stored value, about to be checked: only the claims it makes are looked up. */
    value: unknown;
    /** Strings and numbers the product worked out itself and serves beside the text. */
    codeWrote?: unknown;
    asLabels?: boolean;
    reader?: { participantId?: string | null; name?: string | null } | null;
  },
): Promise<WhatTheRecordHolds> {
  const { groundId } = input;
  if (!groundId) return {};
  const strings = (v: unknown, out: string[] = []): string[] => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
    else if (v && typeof v === 'object' && !(v instanceof Date)) Object.values(v as Record<string, unknown>).forEach((x) => strings(x, out));
    return out;
  };
  const code = strings(input.codeWrote);
  const kinds = theKindsOfClaimInAnything(input.value);
  const claims: WhatTheRecordHolds = kinds.size ? await whatTheRecordHoldsForClaims(prisma, { groundId, kinds }).catch(() => ({})) : {};
  const blame = await whatTheRecordHoldsForBlame(prisma, groundId, {
    asLabels: !!input.asLabels,
    speakerParticipantId: input.reader?.participantId ?? null,
    speakerIsTheReader: !!input.reader?.participantId,
  }).catch(() => null);
  let setup: string[] = [];
  try {
    const ground = await prisma.ground?.findUnique?.({
      where: { id: groundId },
      select: { brief: true, label: true, participants: { select: { roleAsDescribed: true, remitAsGiven: true } }, objectives: { select: { name: true, target: true } } },
    });
    setup = [
      ground?.brief ?? '', ground?.label ?? '',
      ...((ground?.participants ?? []) as any[]).flatMap((p) => [p?.roleAsDescribed ?? '', p?.remitAsGiven ?? '']),
      ...((ground?.objectives ?? []) as any[]).map((o) => `${o?.target ?? ''} ${o?.name ?? ''}`),
    ];
  } catch { /* not read */ }
  /* The people were not read: the record was not read either, so nothing but the claims is checked. */
  if (!blame?.people.length) return claims;
  const ownWords = blame.theirOwnWords ?? [];
  return {
    ...claims,
    texts: [...ownWords.map((w) => w.text), ...setup, ...code].filter(Boolean),
    theirOwnWords: [...ownWords, ...code.map((text) => ({ name: 'the record', text }))],
    people: [...blame.people],
    reader: input.reader?.name ?? null,
  };
}
