/**
 * A CORRECTION IS KEPT ON THE ITEM IT CORRECTS: THE ONE OWNER OF CORRECTIONS MADE (F4, 3 November 2026).
 *
 * Every correction, wherever it is made, is a step in the history of the assessment item it is about: in a check-in (the assessment's
 * own `corrections`, kept by thePreviousWithItsCorrections), and in Ask, on a line the person was shown ("That's not right"). Each step
 * says when, where, who, what the item said before, what it says now, and whether it held up. Every page reads the item as it now says
 * (theFactsIn), so a correction that held up is right everywhere and never said again; one that did not hold up is kept as unproven and
 * changes nothing anybody reads. Counted from here and nowhere else (correctionsMade).
 */
import { A_NEW_FACT_IS_TAKEN_AS_GIVEN, type AChangeWritten } from '../assistant/the-reply-to-a-correction';
import { withoutWhatTheseLinesGave } from '../account/a-detail-keeps-its-source';
import { withoutTheStagesItsLinesPut } from '../board/a-deals-stages-are-kept';
import { overWhatTheLeadSet } from '../board/what-the-lead-set-stays-set';
import { withoutTheRiskKept } from '../board/the-risk-writer';
import { theLinesThisReaderMayRead, THE_LEAD } from './who-may-read-a-line';
import { thePromisesNow, EVERY_STATE_A_PROMISE_IS_IN } from '../board/where-each-thing-stands-now';
import { theSameMeasure } from '../grounds/a-dump-is-many-things';
import { aCommitmentKey } from './what-happened-to-what-they-said';
import { theAssessmentIn, theColumnWith, THE_ITEM_SECTIONS, type AHistoryStep, type AnItem, type TheAssessment } from './the-assessment';

function theItem(a: TheAssessment, itemId: string): AnItem | null {
  for (const s of THE_ITEM_SECTIONS) for (const i of ((a as any)[s] ?? []) as AnItem[]) if (i.id === itemId) return i;
  for (const s of Object.keys((a as any).setup ?? {})) for (const i of (((a as any).setup[s] ?? []) as AnItem[])) if (i.id === itemId) return i;
  return null;
}

/** A record line a correction replaced: the row it stamped, what it said, and the row and words that took its place. */
export interface ALineReplaced { id: string; before: string; byId: string; now: string }

/**
 * Kept on its item, it returns the record lines it replaced, each as written, so whoever says what changed says only these (retest 23,
 * D-12-R23-03: Grace was told three lines had changed that a correction two days before had already replaced). Null where nothing was kept.
 * `kind`: what the new words are, read from them by the check, never the kind of the line they replace (D-03-R23-02).
 */
export async function keepTheCorrectionOnItsItem(
  prisma: any,
  c: { checkInId: string; itemId: string; nowSays: string; backed: boolean; by: string | null; on?: Date; where?: 'check-in' | 'ask'; kind?: string },
): Promise<{ replaced: ALineReplaced[] } | null> {
  const row = await prisma.checkIn.findUnique({ where: { id: c.checkInId }, select: { sessionReport: true } }).catch(() => null);
  const a = theAssessmentIn(row?.sessionReport);
  if (!a) return null;
  const copy = JSON.parse(JSON.stringify(a)) as TheAssessment;
  const item = theItem(copy, c.itemId);
  if (!item || !c.nowSays.trim()) return null;
  const before = [...(item.history ?? [])].filter((h) => h.backed).pop()?.nowSays ?? item.words ?? '';
  const step: AHistoryStep = { on: (c.on ?? new Date()).toISOString(), inCheckInId: c.checkInId, said: String(before), nowSays: c.nowSays.trim(), backed: c.backed, by: c.by, where: c.where ?? 'ask' };
  item.history = [...(item.history ?? []), step];
  await prisma.checkIn.update({ where: { id: c.checkInId }, data: { sessionReport: { ...(row?.sessionReport as object), ...theColumnWith(copy, row?.sessionReport) } as any } });
  return { replaced: c.backed ? await theLineItWroteIsReplaced(prisma, c.checkInId, String(before), c.nowSays.trim(), c.on ?? new Date(), c.kind ?? 'PROGRESS') : [] };
}

/**
 * AND THE LINE THE ITEM WROTE IS REPLACED, AS A LATER WORD REPLACES AN EARLIER ONE (retest 21, D-12-R21-02). Daniel told Ask "it was the
 * pressure switch, not the controller", and was told "I have updated your check-in", while the record line that said "controller" stood:
 * the item's history changed, and every board, risk and report reads the lines. The line written from the item (its words, in its own
 * check-in) is stamped replaced, and a line that says what the item now says takes its place, dated now, so the readers of lines read it and
 * what was written from the old one is due again (somethingNewCameIn). The new line is the record's account, never their words as typed.
 *
 * A promise's line is never rewritten: how a promise stands is written on the promise (settleAPromiseByACorrection; fix round 27, Y: Grace's
 * "I can forward it later" was rewritten to "Withdrawn by Grace...", standing still "said", and readers read that line, D-12-R26-02).
 */
async function theLineItWroteIsReplaced(prisma: any, checkInId: string, before: string, nowSays: string, on: Date, kind: string): Promise<ALineReplaced[]> {
  if (!before.trim() || !prisma.recordEntry?.findMany) return [];
  /*
   * THE LINE THAT HOLDS THE ITEM'S WORDS (retest 22, D-12-R22-01). An item is often one sentence of a longer line: Daniel's "A shop in Eldoret
   * has one for 8,500 shillings." is one sentence of his line that goes on "Lilian, can you approve the 8,500 so I can buy it by Friday?". Read
   * by the same words only, nothing was replaced, and Ask told him it had changed the line. The line that holds the words is replaced, and the
   * new line is that line with those words said as the item now says them, so the rest of what he said stands.
   */
  const flat = (t: string) => String(t ?? '').replace(/\s+/g, ' ').trim();
  const words = flat(before).replace(/[.!?]+$/, '');
  const theirs: any[] = (await Promise.resolve(prisma.recordEntry.findMany({ where: { checkInId, disputedAt: null, type: { not: 'COMMITMENT' }, ...theLinesThisReaderMayRead(THE_LEAD) }, select: { id: true, text: true, participantId: true, checkInId: true, verifiability: true, recallBased: true, dimensionThreadKey: true, aboutParticipantId: true, standing: true } })).catch(() => [])) ?? [];
  const old = theirs
    .map((l) => ({ l, at: flat(l.text).toLowerCase().indexOf(words.toLowerCase()) }))
    .filter(({ at }) => words.length > 0 && at >= 0);
  const replaced: ALineReplaced[] = [];
  for (const { l, at } of old) {
    const was = flat(l.text);
    const text = was.toLowerCase() === flat(before).toLowerCase() || was.toLowerCase() === words.toLowerCase()
      ? nowSays
      : `${was.slice(0, at)}${nowSays.replace(/[.!?]+$/, '')}${was.slice(at + words.length)}`.replace(/\s+/g, ' ').trim();
    await prisma.recordEntry.update({ where: { id: l.id }, data: { replacedAt: on } });
    const made = await prisma.recordEntry.create({ data: {
      participantId: l.participantId, checkInId: l.checkInId, type: kind, text, verifiability: l.verifiability ?? null, recallBased: l.recallBased ?? null,
      dimensionThreadKey: l.dimensionThreadKey ?? null, aboutParticipantId: l.aboutParticipantId ?? null, standing: l.standing ?? null, saidWordForWord: false, createdAt: on,
    } });
    replaced.push({ id: String(l.id), before: was, byId: String(made?.id ?? ''), now: text });
  }
  return replaced;
}

/**
 * AND WHAT THE BOARD'S ITEMS HELD ONLY FROM THAT LINE GOES WITH IT (31 December 2026). Halima took back the 4.2 million she had made up; her line
 * was replaced, and Batch 8 kept "Amount at stake: 4,200,000" until its items were next read, and its risk kept saying it after that. Each
 * detail and stage the item has only from a line taken back is taken off now, with the risk that was written from them, which is written again
 * from what is left. What another line gave, a document shows or the lead set stays. Returns each change, as it was written.
 */
export async function whatTheItemsNoLongerSay(prisma: any, lineIds: readonly string[]): Promise<AChangeWritten[]> {
  if (!lineIds.length || !prisma.workItem?.findMany) return [];
  const lines: any[] = (await Promise.resolve(prisma.recordEntry.findMany({ where: { id: { in: [...lineIds] } }, select: { createdAt: true, checkIn: { select: { groundId: true } } } })).catch(() => [])) ?? [];
  const groundIds = [...new Set(lines.map((l) => l.checkIn?.groundId).filter(Boolean))];
  if (!groundIds.length) return [];
  const saidAt = new Set(lines.map((l) => new Date(l.createdAt).toISOString()));
  const items: any[] = (await Promise.resolve(prisma.workItem.findMany({ where: { groundId: { in: groundIds } }, select: { id: true, name: true, stage: true, fields: true } })).catch(() => [])) ?? [];
  const out: AChangeWritten[] = [];
  for (const item of items) {
    const { fields, gone } = withoutWhatTheseLinesGave((item.fields ?? {}) as Record<string, unknown>, new Set(lineIds));
    const stands = withoutTheStagesItsLinesPut(fields, saidAt);
    if (!gone.length && !stands) continue;
    const left = withoutTheRiskKept(overWhatTheLeadSet((item.fields ?? {}) as Record<string, unknown>, stands?.fields ?? fields) as Record<string, unknown>);
    await prisma.workItem.update({ where: { id: item.id }, data: { fields: left, ...(stands ? { stage: stands.stage } : {}) } });
    for (const g of gone) if (left[g.label] !== g.was) out.push({ id: item.id, what: `"${item.name}", ${g.label}`, before: g.was, now: null, said: `"${g.was}" is taken off "${item.name}", where it was kept as "${g.label}".` });
    if (stands && stands.stage !== item.stage && item.stage) out.push({ id: item.id, what: `"${item.name}"`, before: null, now: null, said: `"${item.name}" is no longer kept as "${item.stage}".` });
  }
  return out;
}

/** What the reply to a correction in a check-in is told, last of all: what was written, or that nothing was, so it says only that. */
export function whatTheReplyMaySayItChanged(put: { checked: { verdict: string; found?: string | null }; written: readonly AChangeWritten[] } | null): string {
  if (!put?.written.length) {
    return [
      'THEY ARE PUTTING SOMETHING RIGHT, AND NOTHING ON THE RECORD HAS BEEN CHANGED FOR IT. What they said just now goes on the record after this reply, as everything they say does.',
      ...(put?.checked.found && put.checked.verdict !== 'backed' ? [`What the record shows about it: ${put.checked.found}`] : []),
      `${A_NEW_FACT_IS_TAKEN_AS_GIVEN} Then go on.`,
    ].join('\n');
  }
  return [
    'THEY PUT SOMETHING RIGHT, AND THE RECORD HAS BEEN CHANGED FOR IT ALREADY. This is all that was changed:',
    ...put.written.map((c) => `- ${c.said}`),
    'You may say this was done, in a few plain words of your own, never these. Say of nothing else that it was changed.',
  ].join('\n');
}

/**
 * WHAT THE PERSON WHO RUNS A CHECK-IN SAYS IS SETTLED IS KEPT ON ITS ITEM (channels month, run 11, R11-25). Amani wrote "Faith's waiver is
 * settled so no need to keep asking about it" about the Monday check-in he runs. It is his decision about his own check-in, so it is done at
 * once: the question or the claim is marked settled by him on that day, once, on the item itself, and every reader of the item (the next
 * check-in's questions, proof still wanted, the board, the morning and Ask) reads it settled from there. Returns whose record it is on.
 */
export async function keepItSettledByTheLead(
  prisma: any,
  c: { checkInId: string; itemId: string; who: string; by: string | null; on?: Date },
): Promise<{ groundId: string; participantId: string } | null> {
  const row = await prisma.checkIn.findUnique({ where: { id: c.checkInId }, select: { sessionReport: true, groundId: true, participantId: true } }).catch(() => null);
  const a = theAssessmentIn(row?.sessionReport);
  if (!a) return null;
  const copy = JSON.parse(JSON.stringify(a)) as TheAssessment;
  const item = theItem(copy, c.itemId);
  if (!item) return null;
  if (!item.settledByTheLead) {
    item.settledByTheLead = { who: c.who, by: c.by, on: (c.on ?? new Date()).toISOString() };
    await prisma.checkIn.update({ where: { id: c.checkInId }, data: { sessionReport: { ...(row?.sessionReport as object), ...theColumnWith(copy, row?.sessionReport) } as any } });
  }
  return { groundId: row.groundId, participantId: row.participantId };
}

/**
 * A REPLY TO THE READ-BACK THAT CORRECTS A LINE IS PART OF THE CONVERSATION'S ASSESSMENT (batch 2, group 4): its message is numbered on,
 * and read as a correction of the item it names, so the assessment has read everything they said and the close keeps it, with the
 * correction on its item, rather than reading the conversation again. Pure.
 */
export function withTheReplyToTheReadBack(column: unknown, reply: { turnId: string; words: string; at: Date; itemId: string; nowSays: string; backed: boolean }): unknown {
  const a = theAssessmentIn(column);
  if (!a) return column;
  const n = Math.max(0, ...(a.messages ?? []).map((m) => m.n)) + 1;
  const correction: AnItem = {
    id: `readBack.${n}`, words: reply.words.trim(), from: [n], whoMaySee: 'the people in this check-in', saidWordForWord: true,
    shouldSay: reply.nowSays, backed: reply.backed, correctsItem: reply.itemId,
  };
  return { ...(column as object), messages: [...(a.messages ?? []), { n, turnId: reply.turnId, where: 'check-in', at: reply.at.toISOString() }], corrections: [...(a.corrections ?? []), correction] };
}

export interface ACorrectionMade { checkInId: string; itemId: string; on: string; where: 'check-in' | 'ask'; by: string | null; before: string; after: string; heldUp: boolean }

/** Every correction kept on the items of these assessments: who, which line, before, after, and whether it held up. */
export function correctionsMade(assessments: (TheAssessment | null)[]): ACorrectionMade[] {
  const out: ACorrectionMade[] = [];
  for (const a of assessments) {
    if (!a) continue;
    const items = [
      ...THE_ITEM_SECTIONS.flatMap((s) => ((a as any)[s] ?? []) as AnItem[]),
      ...Object.values((a as any).setup ?? {}).flatMap((v) => (Array.isArray(v) ? v : []) as AnItem[]),
    ];
    for (const i of items) for (const h of i.history ?? []) {
      out.push({ checkInId: a.about.checkInId, itemId: i.id, on: h.on, where: h.where ?? 'check-in', by: h.by ?? null, before: h.said, after: h.nowSays, heldUp: h.backed });
    }
  }
  return out;
}

/**
 * HOW THE WORK STANDS NOW IS A NEW LINE ABOUT IT, NEVER IN PLACE OF WHAT WAS SAID BEFORE (retest 23, D-03-R23-01, D-03-R23-02). Moses told Ask
 * he had fixed two more tanks and would miss his pace. It was written as a correction of his 16 January plan: the plan line was replaced by a
 * line in the third person that kept the plan's kind (a promise), and his promise went with the line it rested on. What he said on 16 January
 * was true then. The news is a line of its own, theirs, in the check-in it is about, of the kind its own words are; a promise it is about keeps
 * it as the latest word on it (saidSinceEntryId) and stays as it was, open or settled. Kept on no session, so no read of a session takes it
 * away. Returns the line and the check-in's name, or null where it is about nothing of theirs.
 *
 * News is how the work stands, so it is about nobody: the team reads it as it reads any fact about the work (Hafsah, 22 December, item 4).
 * Patrick's "The district has moved the water committee meeting to Friday 29 January." was kept as about Moses because it was news on Moses's
 * line, and so only Patrick and Moses could read it (retest 24, D-03-R24-02). A remark about a person is never news: the check reads it by the
 * assessment's meaning (A_REMARK_ABOUT_A_PERSON) and leaves it out, so Patrick's private "Moses is sloppy with his paperwork" is on no line
 * and no item's detail (retest 31, D-03-R31-01).
 */
export async function aLineOfNewsWritten(
  prisma: any,
  n: { about: string; says: string; kind: string; userId: string | null; on: Date },
): Promise<{ id: string; checkIn: string } | null> {
  if (!n.userId || !n.says.trim()) return null;
  /* About a promise in any state: the same correction may have just called it off, and the new aim said in place of it was lost (retest 32, D-03-R32-01). */
  const [promise] = await thePromisesNow<{ id: string; groundId: string; participantId: string | null }>(prisma, { id: n.about, status: { in: EVERY_STATE_A_PROMISE_IS_IN } }, { select: { id: true, groundId: true, participantId: true } }).catch(() => []);
  const line = promise ? null : await Promise.resolve(prisma.recordEntry?.findUnique?.({ where: { id: n.about }, select: { participantId: true, participant: { select: { groundId: true } } } })).catch(() => null);
  const session = promise || line || !n.about.includes('#') ? null : await Promise.resolve(prisma.checkIn?.findUnique?.({ where: { id: n.about.split('#')[0] }, select: { groundId: true, participantId: true } })).catch(() => null);
  const item = promise || line || session ? null : await Promise.resolve(prisma.workItem?.findUnique?.({ where: { id: n.about }, select: { groundId: true } })).catch(() => null);
  const groundId = promise?.groundId ?? line?.participant?.groundId ?? session?.groundId ?? item?.groundId ?? null;
  if (!groundId) return null;
  const me = await Promise.resolve(prisma.groundParticipant?.findFirst?.({ where: { groundId, userId: n.userId }, select: { id: true, ground: { select: { label: true } } } })).catch(() => null);
  if (!me?.id) return null;
  const made = await prisma.recordEntry.create({ data: {
    participantId: me.id, checkInId: null, type: n.kind, text: n.says.trim(), aboutParticipantId: null, saidWordForWord: false, createdAt: n.on,
  } });
  if (!made?.id) return null;
  if (promise) await prisma.groundCommitment.update({ where: { id: promise.id }, data: { saidSinceEntryId: made.id } }).catch(() => undefined);
  return { id: String(made.id), checkIn: String(me.ground?.label ?? 'your check-in') };
}

const sameWords = (t: unknown): string => String(t ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:!?\s]+$/, '').trim();

/**
 * A PROMISE MOVED OUTSIDE ITS CHECK-IN IS MOVED IN THAT CHECK-IN'S READING TOO (retest 44, D-03-R43-01; Hafsah, 28 December: "the move
 * corrects its line"). Moses moved his ladder from Wednesday to Thursday in Chat; when his check-in was read again on WhatsApp, its reading
 * still held "on Wednesday", and the ladder was kept a second time with the old day. The move is a step in the history of the promise it
 * moves, in the reading of each of their check-ins in this check-in that holds it, with the new words and day on it, so every later reading
 * carries it (withTheCorrectionsKept) and the promise writer finds the promise as it now stands.
 */
/**
 * THE SAME PROMISE, ONE RULE (retest 45, D-03-R45-02). Whether a promise kept and a promise a reading holds are one promise: the rule the
 * check-in's promise writer keeps a promise once by, and the rule a move or a fold finds the promise in a reading by, so a change made in
 * Chat lands on the very item the writer will read next time.
 */
export function theSamePromise(kept: { text: string | null; whenSaid?: string | null }, read: { action: string; when?: string | null }): boolean {
  const key = aCommitmentKey(read.action, read.when ?? null);
  return theSameMeasure(kept.text ?? '', read.action) || (!!key && aCommitmentKey(kept.text ?? '', kept.whenSaid ?? null) === key);
}

export async function keepAMoveOnItsPromise(
  prisma: any,
  m: { groundId: string; participantId: string; promiseId: string; was: { text: string; whenSaid: string | null }; says: string; when: string | null; by: string | null; on: Date },
): Promise<number> {
  const rows: any[] = (await Promise.resolve(prisma.checkIn?.findMany?.({ where: { groundId: m.groundId, participantId: m.participantId }, select: { id: true, sessionReport: true } })).catch(() => [])) ?? [];
  let moved = 0;
  for (const row of rows) {
    const a = theAssessmentIn(row.sessionReport);
    if (!a) continue;
    const copy = JSON.parse(JSON.stringify(a)) as TheAssessment;
    /* Every item that is this promise: said twice in one check-in, both are it. */
    const items = ((copy.promises ?? []) as AnItem[]).filter((p) => [p.action, p.clear, p.words].some((w) => sameWords(w) && sameWords(w) === sameWords(m.was.text))
      || theSamePromise(m.was, { action: String(p.action ?? p.words ?? ''), when: (p.when as string | null) ?? null }));
    if (!items.length) continue;
    for (const item of items) {
      const before = String(item.action ?? item.words ?? '');
      item.history = [...(item.history ?? []), { on: m.on.toISOString(), inCheckInId: row.id, said: before, nowSays: m.says, backed: true, by: m.by, where: 'ask' }];
      /* And which promise it now is, so no later reading decides that again (retest 51, D-03-R49-01: a fold came back). */
      Object.assign(item, { action: m.says, clear: m.says, when: m.when, sameAs: `c:${m.promiseId}` });
    }
    await prisma.checkIn.update({ where: { id: row.id }, data: { sessionReport: { ...(row.sessionReport as object), ...theColumnWith(copy, row.sessionReport) } as any } });
    moved += 1;
  }
  return moved;
}

/**
 * ONCE FIXED, IT STAYS FIXED, WHEN THE CHECK-IN IS READ AGAIN (the first principle). A reading is made afresh from the messages, so a
 * correction made in Ask on one of its items was lost the next time the check-in was read: the item came back as first said. Each item the
 * reading before held a correction made in Ask on is matched in the new reading by the person's own words, which a new reading does not
 * change, and keeps that history; a promise keeps the words and day it was moved to. Two promises made in one sentence have the same words
 * ("I will drop the ladder on Wednesday and ring the clinic on Friday"), so there the one corrected is the one it first said.
 */
export function withTheCorrectionsKept(a: TheAssessment, before: TheAssessment | null): TheAssessment {
  if (!before) return a;
  for (const s of THE_ITEM_SECTIONS) {
    const corrected = (((before as any)[s] ?? []) as AnItem[]).filter((i) => (i.history ?? []).some((h) => h.where === 'ask'));
    if (!corrected.length) continue;
    const now = ((a as any)[s] ?? []) as AnItem[];
    const inOneSentence = (i: AnItem) => [now, (before as any)[s] as AnItem[]].some((read) => read.filter((x) => sameWords(x.words) === sameWords(i.words)).length > 1);
    const firstSaid = (c: AnItem) => ({ text: (c.history ?? []).find((h) => h.where === 'ask')?.said ?? null });
    for (const i of now) {
      const was = corrected.find((c) => sameWords(c.words) && sameWords(c.words) === sameWords(i.words)
        && (s !== 'promises' || !inOneSentence(i) || theSamePromise(firstSaid(c), { action: String(i.action ?? i.words ?? '') })));
      if (!was) continue;
      const asks = (was.history ?? []).filter((h) => h.where === 'ask');
      i.history = [...(i.history ?? []), ...asks.filter((h) => !(i.history ?? []).some((x) => x.on === h.on && x.nowSays === h.nowSays))];
      if (s === 'promises') for (const k of ['action', 'clear', 'when', 'sameAs'] as const) if ((was as any)[k] !== undefined) (i as any)[k] = (was as any)[k];
    }
  }
  return a;
}
