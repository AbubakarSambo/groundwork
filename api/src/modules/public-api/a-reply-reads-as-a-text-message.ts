import type { ATable, NextStepBlock, Reply } from '../assistant/a-reply-is-a-payload-not-a-string';

/**
 * A REPLY AS ONE TEXT MESSAGE.
 *
 * The panel renders typed blocks: text, pickers, proposals, next steps. WhatsApp renders a string.
 * Pickers become a numbered list the person can answer by typing the words; a proposal keeps its
 * question, because the person's next message is the answer; a next step is done here in the chat, or
 * is a link that opens it. Nothing is dropped silently.
 */
export function asATextMessage(reply: Reply, as: 'text' | 'email' = 'text'): string {
  const parts: string[] = [];
  for (const b of reply.blocks) {
    /* By email, lines kept as a table go as one, a row on each line between bars, which the email door draws as a table (email.service, inParagraphs). */
    if (b.type === 'text') parts.push(as === 'email' && b.table ? aTableAsLines(b.table) : b.body);
    else if (b.type === 'picker') parts.push(b.options.map((o) => `- ${o.label}`).join('\n'));
    else if (b.type === 'proposal') { /* the summary is already in the text block beside it */ }
    else if (b.type === 'next_step') parts.push(aNextStepInWords(b));
    else if (b.type === 'board' || b.type === 'finding_list' || b.type === 'freshness' || b.type === 'draft') parts.push('(There is more on this in Groundwork.)');
  }
  return parts.filter(Boolean).join('\n\n').trim();
}

/**
 * A NEXT STEP, WITH NO SCREEN (31 December 2026). "Open it: open Groundwork to do this." sent somebody in a chat away to find a page, for a
 * check-in she could answer where she was. Answering a check-in and sending a file are done here, by writing or sending it; what does need the
 * app is a link to the very page.
 */
function aNextStepInWords(b: NextStepBlock): string {
  if (b.kind === 'open_a_check_in') return 'You can answer it here. Write to me when you are ready and I will ask you about it.';
  if (b.kind === 'upload_a_document') return 'You can send the file here.';
  return `You can do that at ${(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')}${b.href}`;
}

/** The same reply, for an email: a table is drawn as one. */
export const asAnEmail = (reply: Reply): string => asATextMessage(reply, 'email');

/** "| Item | How many | Where it is kept |", a row on each line; a bar inside a cell is said as a slash, so it never splits a cell. */
export function aTableAsLines(t: ATable): string {
  return [t.heads, ...t.rows].map((cells) => `| ${cells.map((c) => String(c ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()).join(' | ')} |`).join('\n');
}

/**
 * WHERE A WHATSAPP MESSAGE GOES. An open check-in takes it as an answer; anything else goes to the
 * assistant, the same lanes the panel has. Pure, so the rule can be read.
 */
export function whereThisGoes(openCheckIn: { id: string; status: string } | null): 'open-the-check-in' | 'answer-in-the-check-in' | 'the-assistant' {
  if (!openCheckIn) return 'the-assistant';
  return openCheckIn.status === 'NOT_STARTED' ? 'open-the-check-in' : 'answer-in-the-check-in';
}
