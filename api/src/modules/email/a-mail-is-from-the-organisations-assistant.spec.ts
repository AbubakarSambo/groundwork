import { whoAMailIsFrom, theAssistantsAddress } from './the-assistants-address';

/* What the reader's mail program shows as the sender (the 21 December demo run, round 6 group C item 2): every mail said "Groundwork" while
   everything in it spoke as "Ask Halden". The address stays the same; only the name the reader sees is the organisation's assistant. */
const CONFIGURED = 'Groundwork <noreply@myground.work>';
const prismaWith = (o: { bySlug?: string | null; byPlace?: string | null; byReader?: string | null }) => ({
  organization: { findFirst: jest.fn(async () => (o.bySlug !== undefined ? { name: o.bySlug } : null)) },
  groundParticipant: { findUnique: jest.fn(async () => (o.byPlace !== undefined ? { ground: { organization: { name: o.byPlace } } } : null)) },
  ground: { findUnique: jest.fn(async () => (o.byPlace !== undefined ? { organization: { name: o.byPlace } } : null)) },
  user: { findFirst: jest.fn(async () => (o.byReader !== undefined ? { organization: { name: o.byReader } } : null)) },
});

describe('who a mail is from, as the reader sees it', () => {
  it('is the assistant of the organisation its reply reaches, with the note in brackets left off, at the same address', async () => {
    const from = await whoAMailIsFrom(prismaWith({ bySlug: 'Halden (demo)' }), CONFIGURED, { to: 'fatima@halden.test', replyTo: theAssistantsAddress({ slug: 'halden' }) });
    expect(from).toBe('Ask Halden <noreply@myground.work>');
  });

  it('is the assistant of the check-in it is about, else of the reader\'s own organisation', async () => {
    expect(await whoAMailIsFrom(prismaWith({ byPlace: 'Halden' }), CONFIGURED, { to: 'a@halden.test' }, { kind: 'REMINDER', participantId: 'p1' })).toBe('Ask Halden <noreply@myground.work>');
    expect(await whoAMailIsFrom(prismaWith({ byReader: 'Halden' }), CONFIGURED, { to: 'a@halden.test' }, { kind: 'OTHER' })).toBe('Ask Halden <noreply@myground.work>');
  });

  it('stays as configured where there is no real organisation yet, or nothing can be read', async () => {
    expect(await whoAMailIsFrom(prismaWith({}), CONFIGURED, { to: 'new@x.test' }, { kind: 'MAGIC_LINK' })).toBe(CONFIGURED);
    expect(await whoAMailIsFrom(prismaWith({ byReader: "Wanjiru's workspace" }), CONFIGURED, { to: 'w@x.test' })).toBe(CONFIGURED);
    expect(await whoAMailIsFrom({}, CONFIGURED, { to: 'w@x.test' })).toBe(CONFIGURED);
  });

  it('quotes a name a mail program would otherwise misread', async () => {
    expect(await whoAMailIsFrom(prismaWith({ byReader: 'Halden, Lagos' }), CONFIGURED, { to: 'a@halden.test' })).toBe('"Ask Halden, Lagos" <noreply@myground.work>');
  });
});
