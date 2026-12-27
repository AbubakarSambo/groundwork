/**
 * THE REPLY TO A CORRECTION IS WRITTEN FROM WHAT WAS WRITTEN (retest 22, D-02-R21-01, D-02-R22-01, D-12-R22-01, D-12-R22-02).
 *
 * The check of a correction used to write Ask's reply in the same breath as it decided what to change, before anything was written, and was
 * then told what the writes did so it could patch its words. It still said "I have noted your update", "marked as settled", "I changed the
 * remaining line" and "I have ended the wait" where nothing was written. Now the order is fixed:
 *
 * 1. the check decides what to write, and says what it found in the record (a-correction-is-checked-like-a-claim.ts);
 * 2. the writes run, and each returns what it actually changed, the row, and what it said before and says now;
 * 3. the reply is written here, afterwards, by the model, from only the person's words, the changes written, and what the check found that was
 *    not written and why.
 *
 * Where nothing was written, the reply's input holds no change, so it has nothing to claim.
 */

import type { TheCorrectionChecked, WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { theDetailsWithTheirSources } from '../account/a-detail-keeps-its-source';

/** One row a write changed: which, and what it said before and says now. `said` is the same change in a plain sentence, for when the model is not reached. */
/*
 * ONLY WORDS ARE QUOTED (20-day run, D-02-R26-04). `before` and `now` are words a line or a name said and says, and nothing else. A change that
 * rewrote no words (a promise marked done, an item taken off, a wait that ended, a stage) says nothing
 * now, and is handed as what moved, its `said` sentence. Handed as "Now it says "taken off"", Achieng's reply read "I changed the gate book ... to taken off".
 */
export interface AChangeWritten { id: string; what: string; before: string | null; now: string | null; said: string }

/** An item as the record keeps it, for what a read of it changed: its name, its check-in, its stage and each detail. */
export interface AnItemAsKept { id: string; name: string; stage: string | null; fields: unknown; ground?: { label?: string | null } | null }

/**
 * WHAT THE READ OF THE ITEMS CHANGED, AS CHANGES WRITTEN (fix round 26, cause M: D-03-R26-01). The items are read again from what the person
 * said, and Moses was told "I have not changed anything" while that read was still running; five minutes later his tanks said five. The reply
 * is written once the read is over, from each detail and stage it changed, as it read before and reads now.
 *
 * ONLY WHAT IS THEIRS (fix round 27, AD: D-12-R27-01). The read also moves items from other people's lines: Ruth restated her dropped photo
 * and was told the Training schedule now said what Grace had said of Mr Rotich. A change is said where the item is one the correction was
 * about (`about`: an item it moved or news it is about), or where the detail that moved rests on a line this correction wrote (`since`: when
 * it began), as Moses's tanks rested on his news. A detail that moved now on a line said before it is the read catching up, not their change:
 * Grace was told four Training notes had changed, from her 19 January line, after a correction about a quote (retest 31, D-12-R31-02).
 */
export function whatTheReadOfTheItemsChanged(before: readonly AnItemAsKept[], after: readonly AnItemAsKept[], theirs: { about: ReadonlySet<string>; since: Date }): AChangeWritten[] {
  return after.flatMap((i) => {
    const was = before.find((b) => b.id === i.id);
    if (!was) return [];
    const about = theirs.about.has(i.id);
    const it = `"${i.name}" in ${i.ground?.label ?? 'your check-in'}`;
    const wasSaid = new Map(theDetailsWithTheirSources(was.fields).map((d) => [d.label, d.value]));
    const stage = about && (was.stage ?? null) !== (i.stage ?? null) && i.stage ? [{ id: i.id, what: it, before: null, now: null, said: `${it} is now at ${i.stage}.` }] : [];
    const moved = theDetailsWithTheirSources(i.fields).filter((d) => wasSaid.get(d.label) !== d.value && (about || new Date(d.from?.on ?? 0).getTime() >= theirs.since.getTime()))
      .map((d) => ({ id: i.id, what: `${it}, ${d.label}`, before: wasSaid.get(d.label) ?? null, now: d.value, said: `${it} now says "${d.value}"` }));
    return [...stage, ...moved];
  });
}

/** Something the check found that was not written, and why, in a plain sentence. */
export interface NotWritten { says: string }

const WHY_NOTHING: Record<TheCorrectionChecked['verdict'], string | null> = {
  backed: null,
  needs_proof: 'Nothing on your record shows it yet, so I have not changed anything. Once you add what shows it, I can put it right.',
  contradicted: 'Your record says otherwise, so I have not changed anything. Tell me what is true now, and what shows it.',
  already_held: 'Your record already says this, so I have not changed anything.',
  unclear: 'I could not tell which line or number you mean, so I have not changed anything. Which one is it?',
};

/**
 * What the check found that was not written, and why: its verdict where that changes nothing, each id it named that is not on the record,
 * and each thing it named whose write changed nothing.
 */
export function whatTheCheckFoundAndDidNotWrite(checked: TheCorrectionChecked, written: AChangeWritten[], record?: WhatTheRecordHolds): NotWritten[] {
  const out: NotWritten[] = [];
  if (checked.notOnRecord.length) out.push({ says: 'Some of what you said is about something I cannot find on your record, so I have not changed it.' });
  const done = new Set(written.map((c) => c.id));
  const named: { id: string; name: string }[] = [
    ...checked.promises.map((p) => { const x = record?.promises.find((y) => y.id === p.id); return { id: p.id, name: x ? `${x.who ? `${x.who}'s promise` : 'your promise'} "${x.text}"` : 'a promise' }; }),
    ...checked.lines.map((l) => ({ id: l.id, name: `the line "${(record?.facts ?? []).find((f) => f.id === l.id)?.says ?? l.nowSays}"` })),
    ...checked.items.map((i) => ({ id: i.id, name: `"${(record?.items ?? []).find((x) => x.id === i.id)?.name ?? 'the item'}"` })),
    ...checked.settled.map((id) => ({ id, name: `the open point "${(record?.asks ?? []).find((a) => a.id === id)?.says ?? ''}"` })),
    ...checked.received.map((id) => ({ id, name: `the line "${(record?.received ?? []).find((l) => l.id === id)?.says ?? ''}"` })),
    ...(checked.news ?? []).map((n) => ({ id: `news:${n.about}`, name: `your record by adding "${n.says}"` })),
  ];
  for (const n of named) if (!done.has(n.id)) out.push({ says: `I tried to change ${n.name}, and it did not change on the record.` });
  /* A line is taken off only while it still stands, so one not taken off was already gone (fix round 27, AD: D-12-R27-01). */
  for (const id of checked.linesOff) if (!done.has(id)) out.push({ says: `Your line "${record?.lines.find((l) => l.id === id)?.text ?? ''}" is already off the record.` });
  return out;
}

export const CORRECTION_REPLY_PROMPT_KEY = 'ask.say-what-a-correction-changed';
export const CORRECTION_REPLY_PROMPT = `Somebody has told Groundwork, a work assistant, that something on the record is wrong, or how their work, or their team's work, stands now. Groundwork has already checked it against the record and already done everything it is going to do. You write what Groundwork says back to them.

You are given their words, what the check found in the record, every change that was written (each with the words it said before and says now, or, where it rewrote no words, what moved), and what the check found that was not changed, with why.

Say what was written once for each thing they told you, naming the check-in it went into: a detail of an item that moved because of what they said is part of that same thing, never a change of its own. Say it to them as "you", in your own words, never quoting a line that calls them by name ("Moses says he will ring" is "you will ring"). Say nothing else changed. Say each from the change as written, never from what the check found: what the check found is what it read on the record, and never says anything changed. A new line added beside what they said before changes nothing they said before: never say an earlier line, plan or promise was changed, replaced, closed or taken back because of it. Never say anything was noted, marked, settled, ended, updated, kept, closed or put right unless it is one of the changes written. A wait that was reworded is still open: say what it is for now, and never that it ended.
When no change was written, say plainly that you have not changed anything, and why, from what was not changed: ask, in one sentence, for the thing that would show it (the payment message, the signed order, the email, the photo), or which line they mean, or say what the record already says and where it came from.

Write to them as "you", in short, plain, full sentences that people with basic English understand. Use names. No lists, no colons, no work jargon. Never thank them for an instruction of their own. One sentence for each thing they told you, and one for anything you need from them.`;

export const CORRECTION_REPLY_SCHEMA = {
  name: 'the_reply_to_a_correction',
  description: 'What Groundwork says back to the person, from the changes written and what was not changed.',
  input_schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] },
};

/** What the model is handed: their words, what the check found, the changes written, and what was not written. Nothing else. */
export function theReplyAsked(a: { firstName: string; message: string; verdict: TheCorrectionChecked['verdict']; found: string; written: AChangeWritten[]; notWritten: NotWritten[] }): string {
  const written = a.written.length
    ? a.written.map((c) => (c.now != null ? `- ${c.what}. ${c.before ? `Before, it said "${c.before}". ` : ''}Now it says "${c.now}".` : `- ${c.said}`)).join('\n')
    : '- None. Nothing was changed.';
  const why = WHY_NOTHING[a.verdict];
  const notWritten = [...(why ? [{ says: why }] : []), ...a.notWritten].map((n) => `- ${n.says}`).join('\n') || '- Nothing.';
  return `${a.firstName} wrote: "${String(a.message).slice(0, 1200)}"

What the check found in the record, said to them:
${a.found.trim() || 'Nothing more than what is below.'}

The changes that were written:
${written}

What the check found that was not changed, and why:
${notWritten}`;
}

/**
 * The same thing in plain sentences, when the model is not reached: from the writes and the verdict alone, never from the check's own words,
 * which were written before anything was.
 */
export function theReplyWithoutTheModel(a: { verdict: TheCorrectionChecked['verdict']; written: AChangeWritten[]; notWritten: NotWritten[] }): string {
  /* A sentence that ends on a quotation that already ends one keeps that stop: "now says "two are done."", not "two are done."." */
  return [...(a.written.length ? a.written.map((c) => c.said) : [WHY_NOTHING[a.verdict] ?? 'I have not changed anything.']), ...a.notWritten.map((n) => n.says)]
    .filter(Boolean).map((x) => x.replace(/([.!?])(["”])\.$/, '$1$2')).filter((x, i, xs) => xs.indexOf(x) === i).join(' ');
}

export async function theReplyToACorrection(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  a: { firstName: string; message: string; verdict: TheCorrectionChecked['verdict']; found: string; written: AChangeWritten[]; notWritten: NotWritten[] },
): Promise<string> {
  const version = await prompts?.getActive(CORRECTION_REPLY_PROMPT_KEY).catch(() => null);
  const raw = await engine?.extract(version?.content ?? CORRECTION_REPLY_PROMPT, [{ role: 'user', content: theReplyAsked(a) }], CORRECTION_REPLY_SCHEMA, { fast: true, anAnswer: true }).catch(() => null);
  const reply = typeof raw?.reply === 'string' ? raw.reply.replace(/\s+/g, ' ').trim() : '';
  return reply || theReplyWithoutTheModel(a);
}
