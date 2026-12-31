import { WhatsAppService } from './whatsapp.service';
import { WhatsAppController } from './whatsapp.controller';
import { whatTheMessageMeans } from '../assistant/what-a-message-means-at-the-door';
import { aRosterForASpec } from './a-roster-for-a-spec';
import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { whoIsWritingAsText, whoTheySaidTheyAre, theNamesOnThePhone, type SomebodyOnThePhone } from './a-phone-several-people-share';

/**
 * A PHONE SEVERAL PEOPLE SHARE (Kestrel, 3 December 2026: "We should ask people; duplicate numbers should not create usage issues").
 *
 * Amina Odhiambo and Juma Mwangi both use Kestrel's shop phone, +254 711 000 009. Wanjiru Kamau has a phone of her own. Played through
 * the one inbound handler, with the real "who is writing" lookup over Kestrel's roster, and read as the person holding the phone reads it.
 */
const KESTREL = { id: 'org-kestrel', name: 'Kestrel Pilot' };
const SHOP = '254711000009';
const WANJIRU = '254711000002';
const ASKED = 'This number is saved for more than one person here. Who is writing? Reply with the number next to your name.\n1. Amina\n2. Juma';

function kestrel() {
  const h = anInboundHarness({ open: [{ id: 'ci-week', label: 'Shop week', status: 'IN_PROGRESS' }], thread: null });
  const roster: any = aRosterForASpec({
    organisations: [KESTREL],
    people: [
      { id: 'p-amina', organizationId: KESTREL.id, linkedUserId: 'u-amina', email: 'amina@kestrel.example', givenName: 'Amina', familyName: 'Odhiambo', phone: '+254711000009' },
      { id: 'p-juma', organizationId: KESTREL.id, linkedUserId: 'u-juma', email: 'juma@kestrel.example', givenName: 'Juma', familyName: 'Mwangi', phone: '+254711000009' },
      { id: 'p-wanjiru', organizationId: KESTREL.id, linkedUserId: 'u-wanjiru', email: 'wanjiru@kestrel.example', givenName: 'Wanjiru', familyName: 'Kamau', phone: '+254711000002' },
    ],
    users: [
      { id: 'u-amina', organizationId: KESTREL.id, email: 'amina@kestrel.example', firstName: 'Amina', lastName: 'Odhiambo' },
      { id: 'u-juma', organizationId: KESTREL.id, email: 'juma@kestrel.example', firstName: 'Juma', lastName: 'Mwangi' },
      { id: 'u-wanjiru', organizationId: KESTREL.id, email: 'wanjiru@kestrel.example', firstName: 'Wanjiru', lastName: 'Kamau' },
    ],
    memberships: [{ userId: 'u-amina', organizationId: KESTREL.id }, { userId: 'u-juma', organizationId: KESTREL.id }, { userId: 'u-wanjiru', organizationId: KESTREL.id }],
  });
  /* One database: the thread the handler writes is the one the lookup reads. */
  roster.whatsAppThread = h.prisma.whatsAppThread;
  const wa = new WhatsAppService({ get: () => undefined } as any, roster);
  h.whatsapp.whoIsWritingTo = jest.fn((org: string, raw: string) => wa.whoIsWritingTo(org, raw));
  const write = async (text: string, from = SHOP) => { h.said.length = 0; await h.service.handle(KESTREL.id, h.message(text, from)); return [...h.said]; };
  const intoTheCheckIn = () => h.conversation.sendMessage.mock.calls.map((c: any[]) => ({ userId: c[1], words: c[2] }));
  return { h, wa, roster, write, intoTheCheckIn };
}

describe('Kestrel’s shop phone, shared by Amina and Juma', () => {
  it('the first message is not guessed: the phone is asked who is writing, and nothing goes into anybody’s check-in', async () => {
    const { write, intoTheCheckIn, h } = kestrel();
    expect(await write('Sold 40 bags at Gikomba today.')).toEqual([ASKED]);
    expect(intoTheCheckIn()).toEqual([]);
    expect(h.thread()).toMatchObject({ requestKind: 'who' });
  });

  it('the answer sends the held message to Juma’s check-in, as Juma', async () => {
    const { write, intoTheCheckIn } = kestrel();
    await write('Sold 40 bags at Gikomba today.');
    const said = await write('2');
    expect(said[0]).toBe('Thank you, Juma. When somebody else uses this phone, write "switch" first.');
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-juma', words: 'Sold 40 bags at Gikomba today.' }]);
  });

  it('a name is an answer too', async () => {
    const { write, intoTheCheckIn } = kestrel();
    await write('Two customers paid late.');
    expect((await write('It is Amina'))[0]).toBe('Thank you, Amina. When somebody else uses this phone, write "switch" first.');
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-amina', words: 'Two customers paid late.' }]);
  });

  it('within six hours the next message goes straight to Juma, with no question', async () => {
    const { write, intoTheCheckIn, h } = kestrel();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    (h.thread() as any).writerSeenAt = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const said = await write('The van is booked for Friday.');
    expect(said.join('\n')).not.toContain('Who is writing?');
    expect(intoTheCheckIn()[1]).toEqual({ userId: 'u-juma', words: 'The van is booked for Friday.' });
  });

  it('"switch" asks again at any time, and the next answer is Amina', async () => {
    const { write, intoTheCheckIn } = kestrel();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    expect(await write('switch')).toEqual([ASKED]);
    const said = await write('1');
    expect(said[0]).toBe('Thank you, Amina. When somebody else uses this phone, write "switch" first.');
    /* The held "switch" is then Amina's own: with one check-in open, she is told it is the one. */
    expect(said).toHaveLength(2);
    await write('Amina here: the scale is broken again.');
    expect(intoTheCheckIn().map((c: { userId: string }) => c.userId)).toEqual(['u-juma', 'u-amina']);
  });

  it('after six hours with no message from the phone, it asks again', async () => {
    const { write, intoTheCheckIn, h } = kestrel();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    (h.thread() as any).writerSeenAt = new Date(Date.now() - 7 * 60 * 60 * 1000);
    expect(await write('Good morning, the shop is open.')).toEqual([ASKED]);
    expect(intoTheCheckIn()).toHaveLength(1);
  });

  it('a reply that is neither a number on the list nor a name asks again, and keeps both messages for the answer', async () => {
    const { write, intoTheCheckIn } = kestrel();
    await write('Sold 40 bags.');
    expect(await write('Also 3 crates of eggs.')).toEqual([ASKED]);
    await write('Juma');
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-juma', words: 'Sold 40 bags.\n\nAlso 3 crates of eggs.' }]);
  });

  it('a message Groundwork writes first to the shop phone starts with the first name of the person it is for', async () => {
    const { wa, roster } = kestrel();
    roster.checkIn = { findUnique: jest.fn(async () => ({ participant: { userId: 'u-juma', email: 'juma@kestrel.example' } })) };
    const text = await (wa as any).namedForSomebodyInTwoOrganisations(KESTREL.id, '+254711000009', 'Your check-in "Shop week" is open. What moved since last time?', { kind: 'checkin-open', checkInId: 'ci-week' });
    expect(text).toBe('Juma, this message is for you. Your check-in "Shop week" is open. What moved since last time?');
    /* A reply to what somebody wrote is not started by Groundwork, and is left as it is. */
    expect(await (wa as any).namedForSomebodyInTwoOrganisations(KESTREL.id, '+254711000009', 'Thank you.', { kind: 'reply', checkInId: 'ci-week' })).toBe('Thank you.');
  });
});

describe('Wanjiru’s own phone, one person on it', () => {
  it('behaves exactly as before: no question, her message goes into her check-in', async () => {
    const { write, intoTheCheckIn, h } = kestrel();
    const said = await write('Delivered to Kariakor market.', WANJIRU);
    expect(said.join('\n')).not.toContain('Who is writing?');
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-wanjiru', words: 'Delivered to Kariakor market.' }]);
    expect((h.thread() as any)?.writerId ?? null).toBeNull();
  });

  it('and a message Groundwork writes first to her is not named', async () => {
    const { wa, roster } = kestrel();
    roster.checkIn = { findUnique: jest.fn(async () => ({ participant: { userId: 'u-wanjiru', email: 'wanjiru@kestrel.example' } })) };
    expect(await (wa as any).namedForSomebodyInTwoOrganisations(KESTREL.id, '+254711000002', 'Your check-in is open.', { kind: 'checkin-open', checkInId: 'ci-w' })).toBe('Your check-in is open.');
  });
});

describe('the names in the question', () => {
  const p = (first: string, last: string, id: string): SomebodyOnThePhone => ({ personId: id, userId: id, externalId: null, email: null, firstName: first, fullName: `${first} ${last}` });
  const two = [p('Juma', 'Mwangi', 'a'), p('Juma', 'Otieno', 'b'), p('Amina', 'Odhiambo', 'c')];

  it('use the full name only where two share a first name', () => {
    expect(theNamesOnThePhone(two)).toEqual(['Juma Mwangi', 'Juma Otieno', 'Amina']);
    expect(whoIsWritingAsText(two)).toBe('This number is saved for more than one person here. Who is writing? Reply with the number next to your name.\n1. Juma Mwangi\n2. Juma Otieno\n3. Amina');
  });

  it('a first name two people share is not an answer; the full name or the number is', () => {
    expect(whoTheySaidTheyAre('Juma', two)).toBeNull();
    expect(whoTheySaidTheyAre('juma otieno', two)?.personId).toBe('b');
    expect(whoTheySaidTheyAre('2', two)?.personId).toBe('b');
    expect(whoTheySaidTheyAre('4', two)).toBeNull();
    expect(whoTheySaidTheyAre('Amina.', two)?.personId).toBe('c');
  });
});

/*
 * ONE PERSON WHO SIGNED UP TWICE (Hafsah, 3 December 2026: "the same person can even have 2 accounts with same number, that happens,
 * people signing up twice"). Otieno Kiprop has two sign-ins with his own number; only the second is on a check-in here. Juma signed up a
 * second time too, with the shop phone. Neither is ever asked apart from himself.
 */
describe('somebody who signed up twice with the same number', () => {
  const OTIENO = '254711000005';
  function withTwoSignIns() {
    const t = kestrel();
    const extra = [
      { id: 'u-otieno-1', organizationId: KESTREL.id, email: 'otieno@kestrel.example', firstName: 'Otieno', lastName: 'Kiprop', phoneNumber: '+254711000005', updatedAt: new Date('2026-11-02') },
      { id: 'u-otieno-2', organizationId: KESTREL.id, email: 'otieno.kiprop@kestrel.example', firstName: 'Otieno', lastName: 'Kiprop', phoneNumber: '+254711000005', updatedAt: new Date('2026-11-01') },
      { id: 'u-juma-2', organizationId: KESTREL.id, email: 'juma.mwangi@kestrel.example', firstName: 'Juma', lastName: 'Mwangi', phoneNumber: '+254711000009', updatedAt: new Date('2026-11-01') },
    ];
    const lookup = t.wa as any;
    const realOnTheNumber = lookup.whoIsOnTheNumber.bind(lookup);
    /* The two extra sign-ins are found on their numbers, as the lookup finds a sign-in with the number. */
    lookup.whoIsOnTheNumber = async (raw: string, org: string) => {
      const found = await realOnTheNumber(raw, org);
      const digits = raw.replace(/\D/g, '');
      const more = extra.filter((u) => u.phoneNumber.replace(/\D/g, '') === digits).map((u) => ({ personId: null, userId: u.id, externalId: null, organization: { id: KESTREL.id }, number: u.phoneNumber }));
      return [...found, ...more];
    };
    const realUsers = t.roster.user.findMany?.bind(t.roster.user);
    t.roster.user.findMany = async (q: any) => {
      const ids: string[] = q?.where?.id?.in ?? [];
      const known = realUsers ? await realUsers(q) : [];
      const added = extra.filter((u) => ids.includes(u.id) && !known.some((k: any) => k.id === u.id));
      return [...known.map((k: any) => ({ ...k, updatedAt: k.updatedAt ?? new Date('2026-10-01') })), ...added];
    };
    t.roster.groundParticipant = { findMany: async () => [{ id: 'gp-otieno-2', userId: 'u-otieno-2' }] };
    t.roster.checkIn = { ...(t.roster.checkIn ?? {}), groupBy: async () => [{ participantId: 'gp-otieno-2', _count: { _all: 3 } }] };
    return t;
  }

  it('his own phone is not asked who is writing, and his message goes to the sign-in that is on a check-in', async () => {
    const { write, intoTheCheckIn } = withTwoSignIns();
    const said = await write('Collected KES 12,000 from Toi market.', OTIENO);
    expect(said.join('\n')).not.toContain('Who is writing?');
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-otieno-2', words: 'Collected KES 12,000 from Toi market.' }]);
  });

  it('on the shop phone Juma is listed once, never "Juma Mwangi" twice', async () => {
    const { write } = withTwoSignIns();
    expect(await write('Sold 40 bags at Gikomba today.')).toEqual([ASKED]);
  });
});

/*
 * A SHARED PHONE THAT IS ALSO IN ANOTHER ORGANISATION (31 December 2026). Asked "Who is writing? 1. Amina 2. Juma", a "1" was read as the first
 * organisation on the list before it, and the phone's messages moved to that company. Played through the door every message on Groundwork's
 * number comes in by, with the one reading there. The model stands in as it answered on the day: any number is the organisation at that number.
 */
describe('Kestrel’s shop phone, also on Acme’s list', () => {
  const ORGS = [{ id: 'org-acme', name: 'Acme' }, KESTREL];
  function atTheDoor() {
    const k = kestrel();
    let kept: any = null;
    k.h.prisma.whatsAppOrganisationPick = {
      findUnique: jest.fn(async () => kept),
      update: jest.fn(async (q: any) => { kept = { ...kept, ...q.data }; return kept; }),
      upsert: jest.fn(async (q: any) => { kept = { ...kept, ...(kept ? q.update : q.create) }; return kept; }),
    };
    k.h.whatsapp.isEnabled = jest.fn(async () => true);
    k.h.whatsapp.verifySignature = jest.fn();
    k.h.whatsapp.whichOrganisations = jest.fn(async () => ORGS);
    const engine = { extract: jest.fn(async (_p: string, [{ content }]: any[]) => {
      const words = String(content).split('Their message: ')[1].trim();
      if (/^switch$/i.test(words)) return { means: 'switch_organisation' };
      return /^\d+$/.test(words) ? { means: 'switch_organisation', organisationId: ORGS[Number(words) - 1]?.id } : { means: 'the_check_in' };
    }) };
    k.h.assistant.whatItMeans = (words: string, where: any) => whatTheMessageMeans(engine as any, null, words, where);
    const elsewhere = jest.fn(async () => undefined);
    const inbound: any = {
      whatItMeans: (words: string, where: any) => k.h.service.whatItMeans(words, where),
      openCheckInsFor: async () => [],
      handle: (org: string, body: any, via: any) => (org === KESTREL.id ? k.h.service.handle(org, body, via) : elsewhere()),
    };
    const door = new WhatsAppController({ get: () => undefined } as any, k.h.prisma, k.h.whatsapp, inbound);
    const write = async (text: string) => { k.h.said.length = 0; await door.receive({ rawBody: Buffer.from('{}'), headers: {}, body: k.h.message(text, SHOP) } as any); return [...k.h.said]; };
    return { ...k, write, elsewhere, goesTo: () => kept?.organizationId };
  }

  it('"1" says who is writing, and the messages stay with the organisation they chose', async () => {
    const { write, elsewhere, goesTo, intoTheCheckIn } = atTheDoor();
    expect((await write('Sold 40 bags at Gikomba today.'))[0]).toContain('You are in two organisations on Groundwork.');
    expect(await write('2')).toEqual(['Thank you. Your messages now go to Kestrel Pilot. To change it, write "switch".', ASKED]);
    expect((await write('1'))[0]).toBe('Thank you, Amina. When somebody else uses this phone, write "switch" first.');
    expect(goesTo()).toBe(KESTREL.id);
    expect(elsewhere).not.toHaveBeenCalled();
    expect(intoTheCheckIn()).toEqual([{ userId: 'u-amina', words: 'Sold 40 bags at Gikomba today.' }]);
  });

  it('a number in answer to a check-in’s question is their answer, and moves nothing', async () => {
    const { write, elsewhere, intoTheCheckIn } = atTheDoor();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    await write('1');
    await write('1');
    expect(elsewhere).not.toHaveBeenCalled();
    expect(intoTheCheckIn()[1]).toEqual({ userId: 'u-amina', words: '1' });
  });

  it('a list of organisations they wrote past is no longer what a number answers', async () => {
    const { write, elsewhere, goesTo } = atTheDoor();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    expect((await write('switch'))[0]).toContain('You are in two organisations on Groundwork.');
    expect(await write('The van is booked for Friday.')).toEqual([ASKED]);
    expect((await write('1'))[0]).toBe('Thank you, Amina. When somebody else uses this phone, write "switch" first.');
    expect(goesTo()).toBe(KESTREL.id);
    expect(elsewhere).not.toHaveBeenCalled();
  });

  it('"switch" and then a number still moves them', async () => {
    const { write, elsewhere, goesTo } = atTheDoor();
    await write('Sold 40 bags at Gikomba today.');
    await write('2');
    await write('switch');
    expect(await write('1')).toEqual(['Thank you. Your messages now go to Acme. To change it, write "switch".']);
    expect(goesTo()).toBe('org-acme');
    expect(elsewhere).toHaveBeenCalled();
  });
});
