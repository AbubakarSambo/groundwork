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
    /* Changed for the 21 December demo run (F5.D5): the file just sent came in now, so the day it came is not part of its name here. */
    expect(given).toContain('[The file just sent, called "your photo of the 029 certificate"]');
    expect(given).not.toContain('wamid');
    expect(reply).not.toMatch(/The date it sets for|Is that right\?|wamid/);
  });

  it('is asked as a read a person waits on, the low thinking level and 8,192 tokens, not the model\'s own choice (R12-21)', async () => {
    const { svc, anthropic } = aCheckIn(PHOTO, [], { readBack: SAID, replaces: null });
    await svc.documentReceived('c-1', 'u-musa', 'd-029');
    expect(anthropic.extract.mock.calls[0][3]).toEqual({ fast: true });
  });

  /* Changed for the 19 December demo run (issue 11): nobody was ever asked whether what was read was right, or what a request was worth. The
     check is the model's own question, asked of their own work only, and a missing value comes after (recording 11); never a fixed closer after a list. */
  it('the model is told to say what it is and what it means in one or two sentences, never to list its dates, and to ask what is missing or check it', () => {
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('in one or two short, plain, full sentences');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('never list its dates, fields or rows one by one');
    /* Changed for the 21 December demo run (F5.E3, F5.E1): what is missing is what neither the file nor the record gives, so a value already
       kept is never asked for again, and the file is read against what is already filed. */
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('what it still needs that neither the file nor the record gives (what it is worth');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('Where it is a document already filed on one of their items, say it is the one already on record');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('say plainly that it does not show what they said');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('check with them in a few words that you have it right');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('never say a file did not come through when it is given to you');
  });

  /* Recording 11, F1.10: the check came only "otherwise", where nothing was missing, so Ngozi's bills list, with no day for the position
     paper, was asked "When is the position paper for the Senate Committee on Finance due?" and never whether it was read right. */
  it('checks their own work every time, and what is still missing is asked once they have answered', () => {
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('check with them in a few words that you have it right, as a colleague would ("Is that right?"); that is the question, and what it still needs');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('is asked once they have answered');
    expect(A_FILES_OWN_REPLY_PROMPT).not.toMatch(/Otherwise, where the file is one of their own items/);
  });

  /* D-12-R10-02 (20-day run, retest 10): Mercy's letter came with a request that Janet be reminded about her leave form; the reply read only the file. */
  it('the model is told the words that came with it are the same message, and to answer what else they ask, never only the file', () => {
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('Their words came with the file and are part of the same message.');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('Never answer only the file.');
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F5.E1. Tunde wrote that the spare parts request was approved and attached a photo of the October
   * acknowledgement, which was already filed on that request. The reply read it back as new and asked "Is that right?". The model is now
   * handed where his work stands on record, the same block his check-in reads: the request's value, and the acknowledgement filed on it.
   */
  it('is read against the record, so a letter already filed on the request is handed as filed, with the value the record holds', async () => {
    const { svc, prisma, anthropic } = aCheckIn(PHOTO, [], { readBack: SAID, replaces: null }, 'Tunde', 'The ministry approved the spare parts IDEC. The approval letter is attached.');
    prisma.ground.findUnique = jest.fn(async () => ({ id: 'g-idec', initiatorId: 'u-fatima', objectives: [], peersVisibleToEachOther: true, participants: [{ id: 'p-musa', userId: 'u-tunde', user: { firstName: 'Tunde' } }] }));
    prisma.workItem = { findMany: jest.fn(async () => [
      { id: 'w-spare', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-musa', sourceEntryId: null, fields: { 'Amount at stake': '₦185,000,000' } },
      { id: 'w-boiler', name: 'boiler parts IDEC', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-musa', sourceEntryId: null, fields: { 'What is asked': 'Request for documents on the boiler parts IDEC' } },
    ]) };
    prisma.recordEntry = { findMany: jest.fn(async () => []) };
    prisma.itemEvidence.findMany = jest.fn(async () => [{ workItemId: 'w-spare', participantId: 'p-musa', readAs: 'The acknowledgement letter', shows: 'It is the Ministry of Finance acknowledgement of 14 October 2026, under review, reply due by 30 November 2026.' }]);
    await svc.documentReceived('c-1', 'u-tunde', 'd-029');
    const given = anthropic.extract.mock.calls[anthropic.extract.mock.calls.length - 1][1][0].content as string;
    console.log(`WHAT THE FILE'S REPLY IS HANDED ABOUT TUNDE'S WORK\n${given.split('\n\n')[0]}`);
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): each fact is the account's renderer's: on whose word, the due day, and the file's own words as a sentence. */
    /* Changed 26 December (54765bbba, recording 13, F3.7): where it stands names the letter filed on it that does not show the stage. */
    /* Changed again 26 December (67cced438, fix round 29, CF): what is filed is named, and what it shows is its own fact; the stand no longer
       judges a file against the stage, since that said a checklist showing Chemka 1 had passed did not show it (D-12-R29-06). */
    expect(given).toContain('- TED/IDEC/2026/0418 sugar refinery spare parts. It is theirs. It is waiting on somebody else to act, as you said, and the acknowledgement letter is filed on it. TED/IDEC/2026/0418 sugar refinery spare parts has no due day. The record holds Amount at stake, ₦185,000,000. Filed on it: the acknowledgement letter. It is the Ministry of Finance acknowledgement of 14 October 2026, under review, reply due by 30 November 2026.');
    expect(given).toContain('- boiler parts IDEC. It is theirs. It is on record, and nobody has said since that it has moved, with nothing filed that shows it yet. Boiler parts IDEC has no due day. The record holds What is asked, Request for documents on the boiler parts IDEC.');
  });

  it('a second photo twenty seconds later is read with it, so neither is said not to have come', async () => {
    const { svc, anthropic } = aCheckIn(SECOND, [PHOTO], { readBack: 'Your photo of the 030 certificate, 3 November, shows the girth gear exemption was granted on 30 October.' });
    await svc.documentReceived('c-1', 'u-musa', 'd-030');
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('[Sent with it, called "your photo of the 029 certificate"]');
    expect(given).toContain('Certificate of import duty exemption IDEC-2026-029');
  });

  it('when the model cannot be reached, it is kept and said plainly, by its readable name', async () => {
    const { svc } = aCheckIn(PHOTO, [], null);
    expect((await svc.documentReceived('c-1', 'u-musa', 'd-029')).reply).toBe('I have kept your photo of the 029 certificate.');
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

/*
 * THE 20 DECEMBER DEMO RUN, F5.E2. Tunde emailed "The approval letter is attached." with a photo, and two minutes later forwarded the
 * ministry's letter, which has no words of his. The forward's reply began "You said you attached the approval letter".
 */
describe('a file is read against the words it came with, never words that went with an earlier file', () => {
  const T = new Date('2027-01-11T07:15:22Z');
  const HIS_PHOTO = { ...PHOTO, id: 'd-photo', participantId: 'p-tunde', createdAt: new Date(T.getTime() + 11_000), uploaderNote: 'The approval letter is attached.' };
  const THE_FORWARD = { ...PHOTO, id: 'd-fwd', participantId: 'p-tunde', fileName: 'ministry-letter-forwarded.pdf', createdAt: new Date(T.getTime() + 126_000), uploaderNote: null,
    content: 'The ministry asks for the bill of lading and pro forma invoice by 12 January 2027.', holds: { ...PHOTO.holds, called: 'forwarded letter from the ministry' } };
  it('a forward with no words of his own is not read against his last email, which went with his photo', async () => {
    const { svc, prisma, anthropic } = aCheckIn(THE_FORWARD, [HIS_PHOTO], { readBack: 'Your forwarded letter from the ministry asks for the bill of lading by 12 January.', replaces: null }, 'Tunde');
    prisma.conversationTurn.findMany = jest.fn(async () => [{ content: 'Good morning. The ministry approved the IDEC. The approval letter is attached.', createdAt: T }]);
    await svc.documentReceived('c-1', 'u-tunde', 'd-fwd');
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).not.toContain('What they said just before sending it');
    expect(given).not.toContain('approval letter');
  });

  it('the photo his words came with is still read against them, from its own note', async () => {
    const { svc, prisma, anthropic } = aCheckIn(HIS_PHOTO, [], { readBack: 'Your photo is the acknowledgement letter, not the approval.', replaces: null }, 'Tunde');
    prisma.conversationTurn.findMany = jest.fn(async () => []);
    await svc.documentReceived('c-1', 'u-tunde', 'd-photo');
    expect(anthropic.extract.mock.calls[0][1][0].content).toContain('What they said just before sending it: "The approval letter is attached."');
  });

  it('a file sent on the web after a message, with nothing in between, is still read against that message', async () => {
    const { svc, prisma, anthropic } = aCheckIn(THE_FORWARD, [HIS_PHOTO], { readBack: 'x', replaces: null }, 'Tunde');
    prisma.conversationTurn.findMany = jest.fn(async () => [{ content: 'Here is the ministry letter about the documents.', createdAt: new Date(T.getTime() + 60_000) }]);
    await svc.documentReceived('c-1', 'u-tunde', 'd-fwd');
    expect(anthropic.extract.mock.calls[0][1][0].content).toContain('What they said just before sending it: "Here is the ministry letter about the documents."');
  });
});

describe('an earlier file is never read back ahead of the next message', () => {
  it('the conversation no longer carries a document into the next turn or the opening', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toContain('theContextNotYetSaid');
    expect(src).not.toMatch(/asking: true/);
  });
});

/*
 * THE 21 DECEMBER DEMO RUN, F1.10, F4.D5 AND F5.D5. Tunde's application was read back as "your application ..., 8 January, dated 3 November
 * 2026", and the ministry's letter as "your letter from the Ministry of Finance ..., 4 January", which he corrected to the letter's own date.
 * Hajiya Fatima, who runs the check-in and has no session, was asked "Is that right?" about her hearing invitation, and her answer was read
 * as if nothing had been asked.
 */
describe('the read-back of a file is a question that waits for their answer', () => {
  const APPLICATION = { ...PHOTO, id: 'd-app', participantId: 'p-tunde', fileName: 'idec-packaging-machinery.pdf', createdAt: new Date('2027-01-08T07:56:37Z'),
    content: 'Application for an Import Duty Exemption Certificate for packaging machinery, dated 3 November 2026. Total duty value NGN 92,500,000.',
    holds: { ...PHOTO.holds, called: 'application for an Import Duty Exemption Certificate for packaging machinery', sentBy: { participantId: 'p-tunde', name: 'Tunde Adeyemi' }, sentOn: '2027-01-08T07:56:37Z' } };
  const LETTER = { ...APPLICATION, id: 'd-letter', fileName: 'photo sent on 8 January.jpeg', createdAt: new Date('2027-01-08T07:56:29Z'),
    content: 'Ministry of Finance, 14 October 2026. We acknowledge your IDEC application for sugar refinery spare parts.',
    holds: { ...APPLICATION.holds, called: 'letter from the Ministry of Finance acknowledging the IDEC application' } };
  const EARLIER = { ...APPLICATION, id: 'd-earlier', createdAt: new Date('2027-01-04T09:29:10Z'), holds: { ...APPLICATION.holds, sentOn: '2027-01-04T09:29:10Z' } };

  it('names the files just sent without the day they came, so the only date beside them is their own; a file sent on another day keeps its day', async () => {
    const { svc, anthropic } = aCheckIn(APPLICATION, [LETTER, EARLIER], { readBack: 'x', replaces: null }, 'Tunde');
    await svc.documentReceived('c-1', 'u-tunde', 'd-app');
    const given = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(given).toContain('[The file just sent, called "your application for an Import Duty Exemption Certificate for packaging machinery"]');
    expect(given).toContain('[Sent with it, called "your letter from the Ministry of Finance acknowledging the IDEC application"]');
    expect(given).not.toMatch(/called "[^"]*8 January"/);
    expect(given).toContain('- d-earlier: your application for an Import Duty Exemption Certificate for packaging machinery, 4 January');
  });

  const SAID = 'I have your invitation to the public hearing on the sugar bill on 13 January 2027 at 10am, with attendance and any memo due by 8 January 2027. Is that right?';
  const theLead = () => {
    const made = aCheckIn({ ...PHOTO, id: 'd-invite', participantId: 'p-fatima', fileName: 'public-hearing-invitation.pdf', holds: { ...PHOTO.holds, called: 'invitation to the public hearing', sentBy: { participantId: 'p-fatima', name: 'Fatima Bello' } } }, [], { readBack: SAID, replaces: null }, 'Fatima', null);
    const kept: any[] = [];
    made.prisma.groundParticipant = { findUnique: jest.fn(async () => ({ userId: 'u-fatima', ground: { organizationId: 'org-office' } })) };
    made.prisma.person = { findFirst: jest.fn(async ({ where }: any) => (where.linkedUserId === 'u-fatima' && where.organizationId === 'org-office' ? { externalId: 'x-fatima' } : null)) };
    made.prisma.assistantTurn = { create: jest.fn(async ({ data }: any) => { kept.push(data); return data; }) };
    return { ...made, kept };
  };

  it('with no session (the lead\'s own file), what she read is kept as what Ask said to her, hers alone, so her "Yes" or her correction is read against it', async () => {
    const { svc, kept, turns } = theLead();
    const { said } = await svc.aFilesOwnReply({ checkInId: null, groundId: 'g-assembly', participantId: 'p-fatima', firstName: 'Fatima' }, 'd-invite');
    expect(said).toBe(SAID);
    expect(kept).toEqual([{ organizationId: 'org-office', personExternalId: 'x-fatima', role: 'assistant', content: SAID, lane: 'a_files_own_reply', composedBy: 'model' }]);
    /* No session, so no check-in turn. */
    expect(turns).toEqual([]);
  });

  it('in a session it is the check-in\'s turn, as before, and not kept twice', async () => {
    const { svc, kept, turns } = theLead();
    await svc.documentReceived('c-1', 'u-fatima', 'd-invite');
    expect(turns.map((t) => t.content)).toEqual([SAID]);
    expect(kept).toEqual([]);
  });
});
