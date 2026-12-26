import { aWaitSaid, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';

/**
 * A GUEST'S QUESTION THE ROUTER CANNOT PLACE, READ BY THE MODEL FROM THEIR OWN RECORD (fix round 27, AC). A guest may already read what they
 * said in their own check-in and whether it reached the person it was for; asked in words the guest router does not know, they were handed the
 * list of what they could ask. The model reads the question and answers from the record the guest's own cut holds (whatTheRecordHoldsFor with
 * their own key: their own check-ins, their own lines, promises, files and waits, and the lines Groundwork showed them), and nothing else. A
 * message that asks nothing gets no reply, so the list of what can be asked is said only then.
 */
export const A_GUEST_ASKS_PROMPT_KEY = 'ask.a-guest-asks-about-their-own-record';
export const A_GUEST_ASKS_PROMPT = `A guest from another organisation has written to Groundwork, a work assistant, in a check-in they take part in. You are handed their own record and nothing else: what they said in their check-ins, what they promised, what they sent, the waits they are in, and the lines Groundwork showed them.

Answer what they ask from that record alone, the way a good colleague would: plainly, in short full sentences, to "you", with the day where it matters. When they ask whether something reached somebody, say what the record shows about it, such as a wait that ended or a promise settled, and when it does not show it, say so plainly.

When the record does not hold the answer, say so plainly and say what it holds that comes closest. Never guess. Never say anything about anybody else's work, about their organisation, or about other check-ins.

When the message asks nothing (a greeting, thanks), or asks Groundwork to do something for them rather than asking what their record holds, give no reply.`;

/* A tool as extract() takes every tool, with its name (D-12-R28-03): written as a bare schema, it had none, so every guest question failed and
   fell back to the refusal or the list of what can be asked. */
export const A_GUEST_ASKS_SCHEMA = {
  name: 'the_answer_to_the_guest',
  description: 'The answer to the guest, from their own record, or null when the message asks nothing.',
  input_schema: { type: 'object', properties: { reply: { type: ['string', 'null'] } }, required: ['reply'] },
};

/** Their own record, as the model is handed it. */
export function theGuestsQuestionAsked(message: string, r: WhatTheRecordHolds): string {
  const list = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- none');
  return `${r.today ? `Today is ${r.today}.\n\n` : ''}${r.firstName} asked: "${String(message).slice(0, 1200)}"

What they said in their check-ins:
${list(r.lines.map((l) => `"${l.text}", in ${l.checkIn} on ${l.on}${l.proof ? ', with a document' : ''}`))}

What they promised:
${list(r.promises.map((p) => `"${p.text}", said in ${p.checkIn} on ${p.madeOn}, now ${p.status === 'DONE' ? 'done' : p.status === 'NOT_DONE' ? 'not done' : 'open'}${p.settledOn ? `, settled on ${p.settledOn}` : ''}`))}

What they sent:
${list(r.documents.map((d) => `${d.name}, which came on ${d.on}`))}

The waits they are in:
${list((r.waits ?? []).map(aWaitSaid))}

Lines Groundwork showed them:
${list((r.facts ?? []).map((f) => `${f.who} said "${f.says}"${f.checkIn ? ` in ${f.checkIn}` : ''} on ${f.on}`))}`;
}

export async function theGuestsQuestionAnswered(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  record: WhatTheRecordHolds,
): Promise<string | null> {
  const version = await prompts?.getActive(A_GUEST_ASKS_PROMPT_KEY).catch(() => null);
  const raw = await engine?.extract(version?.content ?? A_GUEST_ASKS_PROMPT, [{ role: 'user', content: theGuestsQuestionAsked(message, record) }], A_GUEST_ASKS_SCHEMA, { fast: true, anAnswer: true }).catch(() => null);
  const reply = typeof raw?.reply === 'string' ? raw.reply.replace(/\s+/g, ' ').trim() : '';
  return reply || null;
}
