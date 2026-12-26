import { ConversationService } from './conversation.service';
import { A_FILES_OWN_REPLY_PROMPT } from './a-files-own-reply';

/**
 * THE 21 DECEMBER DEMO RUN, F1.10 AND F4.D5. Tunde sent the ministry's letter, the packaging machinery application and a voice note: "There
 * is also a shipment waiting. The two 40-foot containers of sugar refinery spare parts arrived at Apapa Port on the 23rd of December ...
 * demurrage starts on the 8th of January." Each file was read back with "Is that right?"; the voice note was answered "That puts a hard
 * cost on the delay ... What is your next step with the ministry?", so what was heard was never checked with him. An instruction added to
 * the check-in turn's long prompt was lost in it. A voice note is now said back by the reader every file has (aFilesOwnReply), and their
 * words are still their answer in the check-in.
 */
const HEARD = 'There is also a shipment waiting. The two 40-foot containers of sugar refinery spare parts arrived at Apapa Port on the 23rd of December. The free storage days end on the 7th of January, so demurrage starts on the 8th of January.';
const SAID_BACK = 'From your voice note, I heard that the two 40-foot containers of sugar refinery spare parts arrived at Apapa Port on 23 December, and that demurrage starts on 8 January. Is that right?';

const checkIn = {
  id: 'c-tunde-1', groundId: 'g-federal', participantId: 'p-tunde', status: 'IN_PROGRESS', sessionNumber: 1,
  participant: { partyType: 'PARTICIPANT', userId: 'u-tunde', user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
};

function aService(readBack: string) {
  const turns: any[] = [];
  const calls: string[] = [];
  const asked: Array<{ system: string; content: string }> = [];
  const prisma: any = new Proxy({}, {
    get: (_t, model: string) => new Proxy({}, {
      get: (_t2, method: string) => async (q: any) => {
        calls.push(`${model}.${String(method)}`);
        if (model === 'conversationTurn' && method === 'create') { turns.push(q.data); return { id: `t${turns.length}`, ...q.data }; }
        if (model === 'conversationTurn' && method === 'count') return 0;
        return String(method).endsWith('Many') ? [] : null;
      },
    }),
  });
  const s = Object.create(ConversationService.prototype) as any;
  s.prisma = prisma;
  s.logger = { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
  s.anthropic = { extract: jest.fn(async (system: string, msgs: any[]) => { asked.push({ system, content: msgs[0].content }); return { readBack }; }) };
  s.aSessionUnderway = async () => checkIn;
  s.theSameAnswerAgain = async () => ({ kind: 'a new answer' });
  /* The ordinary turn: reached only when the voice note is not said back. */
  s.composeSystemPrompt = jest.fn(async () => { throw new Error('the ordinary turn'); });
  return { s, turns, calls, asked };
}

describe('a voice note in a check-in', () => {
  it('is kept as their answer, and the reply is what was heard said back to check, by the file reader, kept as the question waiting', async () => {
    const { s, turns, asked } = aService(SAID_BACK);
    const r = await s.sendMessage(checkIn.id, 'u-tunde', HEARD, { door: 'whatsapp', heard: true, alreadyJoined: true });
    expect(r).toEqual({ reply: SAID_BACK, sessionComplete: false });
    /* Their words first, as their own answer through WhatsApp, then the read-back: one reply, kept once. */
    expect(turns.map((t) => [t.role, t.content])).toEqual([['PERSON', HEARD], ['AI', SAID_BACK]]);
    expect(turns[0].door).toBe('whatsapp');
    expect(turns[1].askedFor).toBeDefined();
    /* Read by the file's own reader, from the words heard, never through the check-in turn's long prompt. */
    expect(asked).toHaveLength(1);
    expect(asked[0].system).toBe(A_FILES_OWN_REPLY_PROMPT);
    expect(asked[0].content).toContain('[The voice note just sent, in the words Groundwork heard. A name, a date or an amount may have been heard wrong.]');
    expect(asked[0].content).toContain(HEARD);
    expect(s.composeSystemPrompt).not.toHaveBeenCalled();
  });

  it('is never kept as a document, and is never filed as proof: their own words are not evidence of their work', async () => {
    const { s, calls, asked } = aService(SAID_BACK);
    await s.sendMessage(checkIn.id, 'u-tunde', HEARD, { door: 'whatsapp', heard: true, alreadyJoined: true });
    expect(calls.filter((c) => c.startsWith('groundDocument.') || c.startsWith('itemEvidence.'))).toEqual([]);
    /* No other file of theirs is read back in its place, and their words are not given as "what they said just before" a file. */
    expect(asked[0].content).not.toContain('[The file just sent');
    expect(asked[0].content).not.toContain('What they said just before sending it');
  });

  it('with nothing about their work in it, the reader gives nothing, and the check-in answers it as typed words', async () => {
    const { s, turns } = aService('');
    await expect(s.sendMessage(checkIn.id, 'u-tunde', 'Thank you.', { door: 'whatsapp', heard: true, alreadyJoined: true })).rejects.toThrow('the ordinary turn');
    expect(turns.map((t) => t.role)).toEqual(['PERSON']);
  });

  it('typed words are answered by the check-in turn, and the file reader is not asked', async () => {
    const { s, asked } = aService(SAID_BACK);
    await expect(s.sendMessage(checkIn.id, 'u-tunde', HEARD, { door: 'whatsapp', alreadyJoined: true })).rejects.toThrow('the ordinary turn');
    expect(asked).toHaveLength(0);
  });

  it('the reader is told how to say back a voice note, in the same prompt every file is read with', () => {
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('A voice note is read the same way, from the words Groundwork heard in it instead of a file');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('check with them that you have it right; that is the one question');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('leave readBack empty, and the check-in answers it');
  });
});
