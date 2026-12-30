import { pickedOne, whichOneAsText, whatArrived, sessionHeader, reportAsText } from './a-whatsapp-message-is-routed';
import { WRITE_IN_THEIR_LANGUAGE } from './the-language-they-write-in';

const open = [
  { id: 'c1', status: 'IN_PROGRESS', sessionNumber: 3, label: 'September sprint' },
  { id: 'c2', status: 'NOT_STARTED', sessionNumber: 1, label: 'October OKRs' },
];

describe('a number with two check-ins open is asked which', () => {
  it('lists them numbered, and a typed number or a tapped id picks one', () => {
    expect(whichOneAsText(open)).toContain('1. September sprint, session 3 (started)');
    expect(pickedOne('2', open)?.id).toBe('c2');
    expect(pickedOne('c1', open)?.id).toBe('c1');
    expect(pickedOne('hello', open)).toBeNull();
    expect(pickedOne('9', open)).toBeNull();
  });
  it('names the session on the phone', () => {
    /* A plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(sessionHeader(open[0])).toBe('This is session 3 of your check-in for "September sprint".');
  });
});

describe('what arrived', () => {
  it('reads text, a tapped row, and media with its caption', () => {
    expect(whatArrived({ type: 'text', text: { body: ' hi ' } })).toEqual({ kind: 'text', text: 'hi' });
    expect(whatArrived({ type: 'interactive', interactive: { list_reply: { id: 'c2' } } })).toEqual({ kind: 'pick', id: 'c2' });
    /* Changed in Halden round 3, group 8 (R20, R72, M20): a photo with no name is stored as what it is and the day it was sent, never under the message number. */
    expect(whatArrived({ id: 'wamid.m1', timestamp: '1793700000', type: 'image', image: { id: 'media9', mime_type: 'image/jpeg', caption: 'the rota' } })).toEqual({ kind: 'media', mediaId: 'media9', mimeType: 'image/jpeg', fileName: 'photo sent on 3 November.jpeg', caption: 'the rota', named: false, what: 'photo' });
    expect(whatArrived({ type: 'document', document: { id: 'd1', mime_type: 'application/pdf', filename: 'plan.pdf' } })).toMatchObject({ kind: 'media', fileName: 'plan.pdf' });
    expect(whatArrived({ type: 'sticker' })).toEqual({ kind: 'other' });
  });
});

describe('the report as one message, and the language line', () => {
  it('says where things stand, the reads, and the question on its own', () => {
    const t = reportAsText({ whereThingsStand: { saying: 'Two things settled, one open.' }, atAGlance: [{ label: 'Scope', value: 'Clear', sub: 'five pages named' }], theConversationWorthHaving: 'Who signs off copy.' }, 'New project');
    expect(t).toContain('Your report for New project is ready.');
    expect(t).toContain('Five pages named.');
    expect(t).toContain('Who signs off copy.');
    expect(t).not.toContain('conversation worth having');
    expect(t).not.toMatch(/Scope: Clear|Worth having:|\(five pages named\)/);
  });
  /* Changed 20 November 2026 (WhatsApp test C1): no stored language names one for the model any more; every turn is told to follow their latest message. */
  it('tells the model to follow their latest message, and names no language of its own', () => {
    expect(WRITE_IN_THEIR_LANGUAGE).toContain('THE LANGUAGE OF THEIR LATEST MESSAGE');
    expect(WRITE_IN_THEIR_LANGUAGE).not.toMatch(/SWAHILI|HAUSA/i);
  });
});
