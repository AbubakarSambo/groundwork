import { DocumentsService } from './documents.service';
import { theReadsUnderWayOn } from '../conversation/the-read-is-owed';

/**
 * A FILE ADDED IN A CHECK-IN IS ANSWERED BY THE SERVER, ON EVERY DOOR (the 21 December demo run, F1.9, F1.10).
 *
 * Ngozi attached the list of bills she follows, with a note, in her web check-in. The file was kept, but nothing answered it and her note
 * was not in the conversation: the web's reply to a file was asked for by the open page after the upload came back, and the page had closed.
 * Now the server writes it, once, whether the page is open or not. WhatsApp and mail ask for the reply themselves, because they send its
 * words back, so the upload writes none for them: each file gets exactly one reply on each door.
 */
const AT = new Date('2026-12-21T09:34:51Z');
const BILLS = 'Bills we follow. Sugar bill, second reading. Ports bill, committee stage.';
const pdf = { originalname: 'bills-we-follow.pdf', mimetype: 'application/pdf', buffer: Buffer.from('x'), size: 1 } as any;

function theServer(over: { checkIn?: any; sameFile?: boolean } = {}) {
  const turns: any[] = [];
  const asked: any[] = [];
  const s = Object.create(DocumentsService.prototype) as any;
  /* The file's own reply (conversation.service documentReceived), as it writes it: one AI turn on the check-in. */
  s.conversation = {
    anchorRecordToDocuments: async () => ({ backed: 0, of: 0 }),
    documentReceived: jest.fn(async (checkInId: string, userId: string, documentId: string) => {
      asked.push({ checkInId, userId, documentId });
      turns.push({ checkInId, role: 'AI', content: 'Your list of the bills you follow shows the sugar bill at its second reading. Has any of them moved this week?' });
      return { reply: turns[turns.length - 1].content };
    }),
  };
  s.logger = { log: () => {}, warn: () => {} };
  s.assertParticipant = async () => ({ id: 'p-ngozi', organizationId: null });
  s.extractContent = async () => BILLS;
  s.decideOrigin = async () => null;
  s.readTheRestOfIt = async () => undefined;
  s.checkDescription = async () => null;
  s.anchorAfterUpload = async () => undefined;
  s.config = { get: () => true };
  s.prisma = {
    checkIn: {
      findFirst: jest.fn(async ({ where }: any) => {
        const c = over.checkIn === undefined ? { id: 'c-ngozi', participantId: 'p-ngozi', status: 'IN_PROGRESS' } : over.checkIn;
        if (!c || c.id !== where.id || c.participantId !== where.participantId || where.status.notIn.includes(c.status)) return null;
        return { id: c.id };
      }),
    },
    conversationTurn: { create: jest.fn(async ({ data }: any) => { turns.push(data); return data; }) },
    groundDocument: {
      findFirst: async () => (over.sameFile ? { id: 'd-bills-first', fileName: 'bills-we-follow.pdf', content: BILLS, createdAt: AT } : null),
      create: async (a: any) => ({ id: 'd-bills', ...a.data, createdAt: AT }),
    },
  };
  return { s, turns, asked };
}

/* The reply is written after the upload is answered, so the page's response never waits for it. */
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('a file added in a web check-in', () => {
  it('is answered once by the server, with her note kept first as what she said', async () => {
    const { s, turns, asked } = theServer();
    await s.upload('g-assembly', 'u-ngozi', pdf, false, 'Here is the list of the bills we follow, with the stage each one is at.', { checkInId: 'c-ngozi' });
    await settle();
    expect(turns.map((t) => [t.role, t.content])).toEqual([
      ['PERSON', 'Here is the list of the bills we follow, with the stage each one is at.'],
      ['AI', 'Your list of the bills you follow shows the sugar bill at its second reading. Has any of them moved this week?'],
    ]);
    expect(turns[0]).toMatchObject({ checkInId: 'c-ngozi', door: 'web' });
    expect(asked).toEqual([{ checkInId: 'c-ngozi', userId: 'u-ngozi', documentId: 'd-bills' }]);
  });

  it('with no note, is still answered once, and nothing is written in her name', async () => {
    const { s, turns } = theServer();
    await s.upload('g-assembly', 'u-ngozi', pdf, false, undefined, { checkInId: 'c-ngozi' });
    await settle();
    expect(turns.map((t) => t.role)).toEqual(['AI']);
  });

  it('the same file sent again is answered once more about the copy already kept, never stored twice', async () => {
    const { s, asked } = theServer({ sameFile: true });
    const res = await s.upload('g-assembly', 'u-ngozi', pdf, false, undefined, { checkInId: 'c-ngozi' });
    await settle();
    expect(res.alreadyHad).toBe(true);
    expect(asked).toEqual([{ checkInId: 'c-ngozi', userId: 'u-ngozi', documentId: 'd-bills-first' }]);
  });

  it('on a check-in that is not hers, or is finished, nothing is written into it', async () => {
    for (const checkIn of [{ id: 'c-ngozi', participantId: 'p-someone-else', status: 'IN_PROGRESS' }, { id: 'c-ngozi', participantId: 'p-ngozi', status: 'COMPLETED' }]) {
      const { s, turns } = theServer({ checkIn });
      await s.upload('g-assembly', 'u-ngozi', pdf, false, 'My note', { checkInId: 'c-ngozi' });
      await settle();
      expect(turns).toEqual([]);
    }
  });
});

describe('a file sent on WhatsApp or by mail during a check-in', () => {
  it('gets no reply from the upload: the door asks for it once and sends its words back', async () => {
    const { s, turns, asked } = theServer();
    await s.upload('g-assembly', 'u-ngozi', pdf, false, 'This is the list.', { sharedWithTheCheckIn: true });
    await settle();
    expect(asked).toEqual([]);
    expect(turns).toEqual([]);
  });

  it('a file added anywhere else (the Context page, a plan, Ask) gets no reply in a check-in', async () => {
    const { s, turns, asked } = theServer();
    await s.upload('g-assembly', 'u-ngozi', pdf, false, 'For the record.');
    await settle();
    expect(asked).toEqual([]);
    expect(turns).toEqual([]);
  });

  /* Recording 13, F5.E5 and F5.E6: Fatima was told a letter already read "is being read now", while its sender's lines were read against it. */
  it('is named as being read only while what it holds is read; its sender\'s lines read against it after that name no file', async () => {
    const { s } = theServer();
    let holdsRead!: () => void;
    let linesRead!: () => void;
    s.readTheRestOfIt = () => new Promise<void>((r) => { holdsRead = r; });
    s.anchorAfterUpload = () => new Promise<void>((r) => { linesRead = r; });
    await s.upload('g-assembly', 'u-ngozi', pdf, false, 'Here is the list.', { checkInId: 'c-ngozi' });
    await settle();
    const named = () => theReadsUnderWayOn('g-assembly').filter((r) => r.document).map((r) => r.document);
    const against = () => theReadsUnderWayOn('g-assembly').filter((r) => r.against).map((r) => r.against);
    expect(named()).toEqual(['bills-we-follow.pdf']);
    holdsRead();
    await settle(); await settle();
    expect(named()).toEqual([]);
    expect(against()).toEqual(['bills-we-follow.pdf']);
    linesRead();
    await settle(); await settle();
    expect(theReadsUnderWayOn('g-assembly')).toEqual([]);
  });
});
