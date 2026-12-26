import type { ChatTurn } from './anthropic.service';
import { THE_WARNING_TURN } from '../whatsapp/a-check-in-left-halfway';

/**
 * WHAT THE MODEL IS GIVEN OF THE CONVERSATION SO FAR (Hafsah, 29 October 2026). Their words in full, and Groundwork's last two turns as
 * they were written, so the conversation flows. An older turn of Groundwork's is given only as the question it asked: what was asked is
 * part of the record, the way it was worded is not, and a fixed sentence of ours left in the history is a sentence the model copies.
 */
const KEPT_AS_WRITTEN = 2;

/*
 * THE CLOSING WARNING IS NOT PART OF THE CONVERSATION (channels month, run 11, R11-19). The clock writes "This check-in closes in 30 minutes"
 * as a turn of ours, so it was the last thing Groundwork had said: Zawadi was asked about the courier invoice, the warning came, her
 * "KES 74,200" read as an answer to the warning, and the courier question was dropped. The warning is the clock's notice, as theLastRealTurn
 * already reads it, so the model is given the conversation without it, and the question it asked is still the last thing it said.
 */
export function theConversationSoFar(allTurns: readonly { role: string; content: string | null }[]): ChatTurn[] {
  const turns = allTurns.filter((t) => !(t.role === 'AI' && t.content === THE_WARNING_TURN));
  const ours = turns.map((t, i) => (t.role === 'AI' ? i : -1)).filter((i) => i >= 0);
  const recent = new Set(ours.slice(-KEPT_AS_WRITTEN));
  return turns.map((t, i) => {
    if (t.role !== 'AI') return { role: 'user', content: t.content ?? '' };
    if (recent.has(i)) return { role: 'assistant', content: t.content ?? '' };
    const asked = String(t.content ?? '').split(/(?<=[.!?])\s+/).filter((x) => x.trim().endsWith('?')).join(' ');
    return { role: 'assistant', content: asked || String(t.content ?? '') };
  });
}
