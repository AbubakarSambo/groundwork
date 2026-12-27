import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { A_FILES_OWN_REPLY_PROMPT } from './a-files-own-reply';
import { whatTheFileIsCalled } from '../public-api/a-whatsapp-message-is-routed';
import { aDocumentsName, aDocumentsNameToStart, theDayItCame } from '../documents/a-documents-name';

/**
 * A FILE'S OWN REPLY (Halden round 3, group 8; R2, R5, R20, R21, R31, R38, R93).
 *
 * Musa sends a photo of the 029 certificate on WhatsApp, stored as "image-wamid.in.f377295b3b194180.jpeg", and a second photo seconds
 * later. Patience sends cashbook-w10-v2.xlsx a week after the first one. What each reads back is the model's one or two sentences, by the
 * file's readable name; never "The date it sets for ...", never a fixed "Is that right?", never the stored file name, never "it did not
 * come through" about a file that came, and never an earlier file's read-back carried in front of their next message.
 */
const AT = new Date('2026-11-03T10:00:00Z');
const PHOTO = {
  id: 'd-029', groundId: 'g-idec', participantId: 'p-musa', fileName: 'image-wamid.in.f377295b3b194180.jpeg', mimeType: 'image/jpeg', createdAt: AT,
  content: 'Certificate of import duty exemption IDEC-2026-029, issued 30 October 2026. Form M expiry 31/12/2026. Request date 01/09/2026.',
  holds: { fileName: 'image-wamid.in.f377295b3b194180.jpeg', whatItIs: 'It is a photo of the 029 certificate.', called: 'photo of the 029 certificate', sentBy: { participantId: 'p-musa', name: 'Musa Bello' }, sentOn: AT.toISOString(), forOnePerson: [], forEverybody: [], unmatched: [], waiting: [], dates: [{ what: 'Request date', when: '01/09/2026' }, { what: 'Form M expiry', when: '31/12/2026' }] },
  holdsSaidAt: null, synthesis: null, uploaderNote: null,
};
const SECOND = { ...PHOTO, id: 'd-030', fileName: 'image-wamid.in.0c463c31dd223501.jpeg', createdAt: new Date(AT.getTime() + 20_000), content: 'Certificate IDEC-2026-030, girth gear, issued 30 October 2026.', holds: { ...PHOTO.holds, called: 'photo of the 030 certificate' } };
const FIRST_CASHBOOK = { ...PHOTO, id: 'd-cash-1', participantId: 'p-patience', fileName: 'cashbook-w10.xlsx', createdAt: new Date('2026-10-27T10:00:00Z'), content: 'Cash book week 10', holds: { ...PHOTO.holds, called: 'cash book for week 10', sentBy: { participantId: 'p-patience', name: 'Patience Okoro' }, sentOn: '2026-10-27T10:00:00Z' } };
const SECOND_CASHBOOK = { ...FIRST_CASHBOOK, id: 'd-cash-2', fileName: 'cashbook-w10-v2.xlsx', createdAt: AT, content: 'Cash book week 10, corrected copy', holds: { ...FIRST_CASHBOOK.holds, called: 'corrected cash book for week 10', sentOn: AT.toISOString() } };

function aCheckIn(doc: any, others: any[], answer: any, firstName = 'Musa', personSaid: string | null = 'Here is the 029 certificate.') {
  const turns: any[] = [];
  const updates: any[] = [];
  const prisma: any = {
    groundDocument: {
      findFirst: jest.fn(async () => doc),
      findMany: jest.fn(async () => others),
      update: jest.fn(async (a: any) => { updates.push(a); return a; }),
    },
    itemEvidence: { findFirst: jest.fn(async () => ({ id: 'e-already' })) },
    conversationTurn: { findMany: jest.fn(async () => (personSaid ? [{ content: personSaid }] : [])), create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) },
    ground: { findUnique: jest.fn(async () => ({ initiatorId: 'u-ebele', participants: [{ id: doc.participantId, userId: 'u-x' }] })) },
  };
  const anthropic: any = { extract: jest.fn(async () => answer), respond: jest.fn(async () => { throw new Error('not used'); }) };
  const nothing: any = { get: () => undefined, emit: jest.fn(() => Promise.resolve()) };
  const svc: any = new ConversationService(prisma, {} as any, anthropic, {} as any, nothing, nothing, nothing, nothing, nothing, nothing);
  jest.spyOn(svc, 'loadOwnedOpenCheckIn').mockResolvedValue({ id: 'c-1', groundId: doc.groundId, participantId: doc.participantId, participant: { user: { firstName } } });
  return { svc, prisma, anthropic, turns, updates };
}

describe('the readable name', () => {
  it('is what it is, who sent it and the day; "your" to the sender; never the stored file name', () => {
    expect(aDocumentsName(PHOTO.holds)).toBe("Musa's photo of the 029 certificate, 3 November");
    expect(aDocumentsName(PHOTO.holds, { participantId: 'p-musa' })).toBe('your photo of the 029 certificate, 3 November');
    expect(aDocumentsNameToStart(PHOTO.holds, { participantId: 'p-musa' })).toBe('Your photo of the 029 certificate, 3 November');
    /* Nothing read yet: still not the file name. */
    expect(aDocumentsName({ sentBy: { name: 'Musa Bello' }, sentOn: AT })).toBe("Musa's file, 3 November");
    expect(aDocumentsName({ called: 'IDEC tracker for week 10' })).toBe('the IDEC tracker for week 10');
    expect(theDayItCame('2026-11-02T23:30:00Z', 'Africa/Lagos')).toBe('3 November');
  });

  it('WhatsApp says a photo or a document arrived, never its stored name', () => {
    expect(whatTheFileIsCalled({ what: 'photo' })).toBe('Your photo');
    expect(whatTheFileIsCalled({ what: 'document' })).toBe('Your document');
    const src = readFileSync(join(__dirname, '..', 'public-api', 'a-whatsapp-message-is-routed.ts'), 'utf8');
    expect(src.slice(src.indexOf('export function whatTheFileIsCalled'), src.indexOf('export function whatArrived'))).not.toContain('fileName');
  });
});

describe("Musa's photo of the 029 certificate, on WhatsApp", () => {
  const SAID = 'Your photo of the 029 certificate, 3 November, shows IDEC-2026-029 was granted on 30 October. That closes the 029 application.';

  it('is the model\'s sentences, by its readable name, with no dates read back one by one and no fixed closer', async () => {
    const { svc, anthropic, turns } = aCheckIn(PHOTO, [], { readBack: SAID, replaces: null });
    const { reply } = await svc.documentReceived('c-1', 'u-musa', 'd-029');
    expect(reply).toBe(SAID);
    expect(turns[0].content).toBe(SAID);
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('[The file just sent, called "your photo of the 029 certificate, 3 November"]');
    expect(given).not.toContain('wamid');
    expect(reply).not.toMatch(/The date it sets for|Is that right\?|wamid/);
  });

  it('the model is told to say what it is and what it means in one or two sentences, never to list its dates or end on "Is that right?"', () => {
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('in one or two short, plain, full sentences');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('never list its dates, fields or rows one by one');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('Never end with "Is that right?"');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('never say a file did not come through when it is given to you');
  });

  it('a second photo twenty seconds later is read with it, so neither is said not to have come', async () => {
    const { svc, anthropic } = aCheckIn(SECOND, [PHOTO], { readBack: 'Your photo of the 030 certificate, 3 November, shows the girth gear exemption was granted on 30 October.' });
    await svc.documentReceived('c-1', 'u-musa', 'd-030');
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('[Sent with it, called "your photo of the 029 certificate, 3 November"]');
    expect(given).toContain('Certificate of import duty exemption IDEC-2026-029');
  });

  it('when the model cannot be reached, it is kept and said plainly, by its readable name', async () => {
    const { svc } = aCheckIn(PHOTO, [], null);
    expect((await svc.documentReceived('c-1', 'u-musa', 'd-029')).reply).toBe('I have kept your photo of the 029 certificate, 3 November.');
  });
});

describe("Patience's corrected cash book is linked to the first one", () => {
  it('a file that says it replaces one she sent before is its new version', async () => {
    const { svc, updates, anthropic } = aCheckIn(SECOND_CASHBOOK, [FIRST_CASHBOOK], { readBack: 'Your corrected cash book for week 10, 3 November, replaces the one you sent on 27 October.', replaces: 'd-cash-1' }, 'Patience', 'Corrected one.');
    await svc.documentReceived('c-1', 'u-patience', 'd-cash-2');
    expect(anthropic.extract.mock.calls[0][1][0].content).toContain('- d-cash-1: your cash book for week 10, 27 October');
    expect(updates).toEqual(expect.arrayContaining([{ where: { id: 'd-cash-2' }, data: { replacesId: 'd-cash-1' } }]));
  });

  it('only a file she was shown can be the one it replaces', async () => {
    const { svc, updates } = aCheckIn(SECOND_CASHBOOK, [FIRST_CASHBOOK], { readBack: 'Your corrected cash book.', replaces: 'd-somebody-elses' }, 'Patience');
    await svc.documentReceived('c-1', 'u-patience', 'd-cash-2');
    expect(updates.some((u) => 'replacesId' in (u.data ?? {}))).toBe(false);
  });
});

describe('an earlier file is never read back ahead of the next message', () => {
  it('the conversation no longer carries a document into the next turn or the opening', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toContain('theContextNotYetSaid');
    expect(src).not.toMatch(/asking: true/);
  });
});
