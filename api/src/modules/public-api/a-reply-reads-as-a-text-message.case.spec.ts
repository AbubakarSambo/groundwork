import { asATextMessage, whereThisGoes } from './a-reply-reads-as-a-text-message';

describe('a reply reads as one text message', () => {
  it('keeps the words, lists the choices, gives a link for a step that needs the app, drops nothing silently', () => {
    const text = asATextMessage({
      lane: 'unplaced', composedBy: 'rules',
      blocks: [
        { type: 'text', body: 'I cannot answer that one yet.' },
        { type: 'picker', options: [{ key: 'a', label: 'What am I on?' }, { key: 'b', label: 'What is on my list?' }] },
        { type: 'next_step', label: 'Read it and start', href: '/grounds', kind: 'confirm_a_check_in', id: 'g1' },
      ],
    } as any);
    expect(text).toBe('I cannot answer that one yet.\n\n- What am I on?\n- What is on my list?\n\nYou can do that at http://localhost:5173/grounds');
  });

  /* 31 December 2026: "Open it: open Groundwork to do this." sent her away from the chat to do what the chat does. */
  it('a check-in to answer and a file to send are done in the chat, never in the app', () => {
    const said = (kind: string) => asATextMessage({ lane: 'x', composedBy: 'rules', blocks: [{ type: 'next_step', label: 'Open it', href: '/grounds', kind, id: 'c1' }] } as any);
    expect(said('open_a_check_in')).toBe('You can answer it here. Write to me when you are ready and I will ask you about it.');
    expect(said('upload_a_document')).toBe('You can send the file here.');
  });
});

describe('where a WhatsApp message goes', () => {
  it('an open check-in takes it; a waiting one is opened first; nothing open goes to the assistant', () => {
    expect(whereThisGoes({ id: 'c', status: 'IN_PROGRESS' })).toBe('answer-in-the-check-in');
    expect(whereThisGoes({ id: 'c', status: 'NOT_STARTED' })).toBe('open-the-check-in');
    expect(whereThisGoes(null)).toBe('the-assistant');
  });
});
