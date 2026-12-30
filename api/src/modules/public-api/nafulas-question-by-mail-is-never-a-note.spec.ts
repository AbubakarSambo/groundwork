import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { itIsNewsForTheRecord } from '../assistant/who-a-message-is-for';

/**
 * NAFULA'S QUESTION BY MAIL IS ANSWERED, NOT OFFERED AS A NOTE (channels month, run 11, R11-9).
 *
 * Nafula runs "Site supervisors, weekly" and has no session of her own open. She emailed "The updates have started again, thank you. Who is in it
 * now? One of my supervisors has left and I want him off." and read "Shall I add "Hi, The updates have started again ..." to “Site supervisors,
 * weekly” as a note? Everybody in that check-in will read it." The mail door made anything from somebody who runs a check-in a note, whatever the
 * model read it as. WhatsApp already asked the model's reading; both doors now ask the same rule (itIsNewsForTheRecord).
 */
const HER_WORDS = 'Hi,\n\nThe updates have started again, thank you. Who is in it now? One of my supervisors has left and I want him off.\n\nNafula';
const ASKS_ANSWER = 'The people in it right now are you, Wanjiku Kamau, Ochieng Otieno and Muthoni Wambui. Which one of them should I take off?';

function theMailDoor(reading: any) {
  const persons = [{ id: 'p-nafula', organizationId: 'org-1', email: 'nafula@example.com', givenName: 'Nafula', active: true, linkedUserId: 'u-nafula' }];
  const matches = (row: any, where: any) => Object.entries(where).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'equals' in v ? String(row[k] ?? '').toLowerCase() === String(v.equals).toLowerCase() : row[k] === v));
  const forwards: any[] = [];
  const prisma: any = {
    organization: { findUnique: async () => ({ id: 'org-1', name: 'Bidii Builders', slug: 'acme' }) },
    person: { findMany: async ({ where }: any) => persons.filter((p) => matches(p, where)), findFirst: async ({ where }: any) => persons.find((p) => matches(p, where)) ?? null },
    user: { findMany: async () => [], findFirst: async ({ where }: any) => (where.id ? { id: where.id } : null) },
    groundParticipant: { findMany: async () => [], findFirst: async () => null },
    checkIn: { findUnique: async () => null },
    inboundForward: {
      findUnique: async () => null, findFirst: async () => null,
      create: async ({ data }: any) => { const r = { id: `f${forwards.length + 1}`, ...data }; forwards.push(r); return r; },
      update: async ({ where, data }: any) => Object.assign(forwards.find((r) => r.id === where.id), data),
    },
    voiceNote: { create: async ({ data }: any) => data },
  };
  const sent: any[] = [];
  const email: any = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; }) };
  const whatsapp: any = {
    openCheckInsFor: jest.fn(async () => []), acceptTheInvitationsWaiting: jest.fn(async () => null), theirSessionsNow: jest.fn(async () => []),
    whatAMessageIs: jest.fn(async () => reading),
    theCheckInsTheyRun: jest.fn(async () => [{ id: 'g-site', label: 'Site supervisors, weekly' }]),
  };
  const assistant: any = {
    aNoteForTheRecord: jest.fn(async () => ({ blocks: [{ type: 'text', body: `Shall I add "${HER_WORDS}" to “Site supervisors, weekly” as a note? Everybody in that check-in will read it.` }] })),
    respondByEmail: jest.fn(async () => ({ lane: 'start_a_check_in', blocks: [{ type: 'text', body: ASKS_ANSWER }] })),
  };
  const service = new AForwardFromATeamMemberService(prisma, email, {} as any, {} as any, whatsapp, { attachment: async () => null, body: async () => null } as any, undefined, undefined, undefined, undefined, undefined, assistant);
  return { service, sent, assistant };
}

const herMail = { type: 'email.received', data: { email_id: 'em-nafula', from: 'Nafula Wekesa <nafula@example.com>', to: ['assistant+acme@myground.work'], subject: 'Re: Do you want to keep using Groundwork?', text: HER_WORDS, created_at: '2027-01-27T06:00:00Z' } };

describe('a lead\'s question by mail, with no session of her own open, goes to Ask', () => {
  it('Nafula is told who is in it and asked which one to take off; nothing is offered as a note', async () => {
    const w = theMailDoor({ is: 'answer', checkInId: null, stops: false, means: { kind: 'question' } });
    await w.service.handle(herMail as any);
    console.log(`WHAT NAFULA READS\n${w.sent[0]?.text}`);
    expect(w.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].text).toContain(ASKS_ANSWER);
    expect(w.sent[0].text).not.toMatch(/as a note|Everybody in that check-in will read it/);
  });

  /* Changed 18 December 2026 (retest 2, D-04-R2-01, D-02-R2-01): a lead's news is Ask's on every door, which checks a confirmation or a reason
     first and keeps a note when she asks for one; the door no longer offers a note by rule. */
  it('news about her work goes to Ask, by mail as on WhatsApp', async () => {
    const w = theMailDoor({ is: 'note', checkInId: null, stops: false, means: { kind: 'update' } });
    await w.service.handle({ ...herMail, data: { ...herMail.data, text: 'The slab on block C was poured on Monday.' } } as any);
    expect(w.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    expect(w.assistant.respondByEmail).toHaveBeenCalled();
  });

  it('the one rule, as the model read it', () => {
    expect(itIsNewsForTheRecord({ is: 'answer', checkInId: null, stops: false, means: { kind: 'question' } as any })).toBe(false);
    expect(itIsNewsForTheRecord({ is: 'answer', checkInId: null, stops: false, means: { kind: 'wants' } as any })).toBe(false);
    expect(itIsNewsForTheRecord({ is: 'note', checkInId: null, stops: false })).toBe(true);
    expect(itIsNewsForTheRecord({ is: 'unread' })).toBe(false);
  });
});

/* D-02-R28-11: Achieng's mail "Kitengela yard, KEBS form" was kept in her open D2S Q1 border plan check-in because it was the one open. News the
   reading ties to no check-in is Ask's, by mail as on WhatsApp; only an answer falls to the one check-in open. */
describe('news by mail with one check-in open that it is not about', () => {
  it('goes to Ask, not into the check-in that happens to be open', async () => {
    const w = theMailDoor({ is: 'note', checkInId: null, stops: false, means: { kind: 'update' } });
    const keep = jest.spyOn(w.service as any, 'keep').mockResolvedValue('kept');
    (w.service as any).whatsapp.openCheckInsFor = jest.fn(async () => [{ id: 'c-d2s', groundId: 'g-d2s', label: 'D2S Q1 border plan' }]);
    await w.service.handle({ ...herMail, data: { ...herMail.data, subject: 'Kitengela yard, KEBS form', text: 'The KEBS form for the Kitengela yard is signed and filed.' } } as any);
    expect(keep).not.toHaveBeenCalled();
    expect(w.assistant.respondByEmail).toHaveBeenCalled();
  });
});
