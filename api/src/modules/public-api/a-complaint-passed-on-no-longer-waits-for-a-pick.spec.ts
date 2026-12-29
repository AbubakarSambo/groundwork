import { theChannel } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';

/**
 * D-257A, DAY 01 RETEST 11, AS MERCY ON WHATSAPP. "Tomas still has not paid my December commission, he is always slow." was kept while she
 * chose a check-in. "It is not about the check-ins. Tomas has not paid me. Can Wanjiru know please" was read as a message for Wanjiru and
 * passed on, and the choice still waited in her WhatsApp thread. Placed as a message to pass on, the words held for the choice are dealt with,
 * and the choice no longer waits.
 */
describe('a complaint passed on no longer waits for her to choose a check-in (D-257A)', () => {
  it('the carry is said, and the held words and the choice are let go', async () => {
    const thread: any = { organizationId: 'org-kodi', phone: '+254711300007', requestKind: 'which', requestWords: 'Tomas still has not paid my December commission, he is always slow.', pickPendingAt: new Date(), requestAskedAt: new Date() };
    const service: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    Object.assign(service, {
      prisma: { whatsAppThread: { updateMany: async ({ where, data }: any) => { if (where.phone === thread.phone && where.requestKind === thread.requestKind) Object.assign(thread, data); return { count: 1 }; } } },
      executive: { aCarry: async () => 'Mercy, I will send Wanjiru your message today, as you wrote it. “Tomas has not paid me.” Shall I send it?' },
    });
    const said: string[] = [];
    const placed = await service.whereItGoesIfNotACheckIn({ is: 'carry', checkInId: null } as any, { organizationId: 'org-kodi', personId: 'p-mercy', userId: 'u-mercy', text: 'It is not about the check-ins. Tomas has not paid me. Can Wanjiru know please', say: async (t: string) => { said.push(t); }, from: '+254711300007' });
    expect(placed).toBe(true);
    expect(said.join(' ')).toContain('Shall I send it?');
    expect(thread).toMatchObject({ requestKind: null, requestWords: null, pickPendingAt: null });
  });

  /*
   * D-243M, day 02 retest 4, Thandiwe on WhatsApp: "Please tell Riaan the fixed asset register reconciliation is late and I need it by 25
   * January. Put the 25th on his record as his deadline too." The message went to Riaan at once, and the deadline beside it was read again as
   * a message to pass on ("Is this for Riaan Botha or for Sipho Dlamini?"). Now what else she asked goes to Ask, by its own road, and is
   * taken off the carry, so it is answered once.
   */
  it('what else she asked beside a message that went at once is answered by Ask, once (D-243M)', async () => {
    const jobs: any[] = [{ id: 'job-1', kind: 'carry:1', principalUserId: 'u-thandiwe', organizationId: 'org-orion', createdAt: new Date(), state: 'done', details: { atOnce: true, rest: 'Put the 25th on his record as his deadline too.' } }];
    const asked: string[] = [];
    const service: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    Object.assign(service, {
      prisma: {
        whatsAppThread: { updateMany: async () => ({ count: 0 }) },
        persistentJob: { findMany: async () => jobs, update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data) },
      },
      executive: { aCarry: async () => 'I have sent Riaan this on WhatsApp, in your words. The fixed asset register reconciliation is late and I need it by 25 January.' },
      assistant: { respondOnWhatsApp: async (_o: string, _p: string, m: string) => { asked.push(m); return { lane: 'set_an_objective', blocks: [{ type: 'text', body: 'I will add this target to “D2T VAT monthly”, and the board will track it. Is that right?' }] }; } },
    });
    const said: string[] = [];
    await service.whereItGoesIfNotACheckIn({ is: 'carry', checkInId: null } as any, { organizationId: 'org-orion', personId: 'p-thandiwe', userId: 'u-thandiwe', text: 'Please tell Riaan the fixed asset register reconciliation is late and I need it by 25 January. Put the 25th on his record as his deadline too.', say: async (t: string) => { said.push(t); }, from: '+27825000001' });
    console.log(`WHAT THANDIWE READS (D-243M)\n${said.join('\n')}`);
    expect(asked).toEqual(['Put the 25th on his record as his deadline too.']);
    expect(said.join(' ')).not.toMatch(/Riaan Botha or for Sipho Dlamini/);
    expect(jobs[0].details.rest).toBeNull();
    /* D-243M, day 02 retest 7 (Kwabena): the answer goes in the same reply as what was sent, never as a second message. */
    expect(said).toEqual(['I have sent Riaan this on WhatsApp, in your words. The fixed asset register reconciliation is late and I need it by 25 January.\n\nI will add this target to “D2T VAT monthly”, and the board will track it. Is that right?']);
  });
});

/*
 * D-300A, day 01 retest 12, Mercy on WhatsApp. "Yes. Say it is my December commission." sent her message to Wanjiru by this door's own road,
 * which kept no turn in Ask, so "Thanks. Did she get it?" was read beside her spending request two messages before and answered with her list
 * of requests. What was carried is kept with Ask's turns, so her next message is read with it.
 */
describe('a message carried on WhatsApp is kept with what Ask said (D-300A)', () => {
  it('her words and what she read are kept for the next message to be read with', async () => {
    const kept: any[] = [];
    const service: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    Object.assign(service, {
      prisma: { whatsAppThread: { updateMany: async () => ({ count: 0 }) }, persistentJob: { findMany: async () => [] } },
      executive: { aCarry: async () => 'I have sent Wanjiru this on WhatsApp, in your words. Mercy says Tomas has not paid her December commission.' },
      assistant: { keepWhatAnotherDoorSaid: async (...a: any[]) => { kept.push(a); } },
    });
    await service.whereItGoesIfNotACheckIn({ is: 'carry', checkInId: null } as any, { organizationId: 'org-kodi', personId: 'p-mercy', userId: 'u-mercy', text: 'Yes. Say it is my December commission.', say: async () => undefined, from: '+254711300007' });
    expect(kept).toEqual([['org-kodi', 'p-mercy', 'Yes. Say it is my December commission.', 'I have sent Wanjiru this on WhatsApp, in your words. Mercy says Tomas has not paid her December commission.', 'a_message_carried']]);
  });
});

/*
 * AN INSTRUCTION OFFERED ON WHATSAPP HEARS ITS YES THERE (29 December 2026). Halima's three messages to a team were offered by this door outside
 * WhatsApp's own setting and never kept with the conversation, so the "Yes" that came next read "All set." and nobody was written to.
 */
describe('an instruction said back on WhatsApp waits there for its yes', () => {
  it('is offered as WhatsApp, and kept with the conversation the yes is read with', async () => {
    const kept: any[] = [];
    let offeredOn = '';
    const service: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    Object.assign(service, {
      prisma: { whatsAppThread: { updateMany: async () => ({ count: 0 }) }, persistentJob: { findMany: async () => [], update: async () => ({}) } },
      executive: { anInstruction: async () => { offeredOn = theChannel(); return 'I will send Tomas this. Please tell me what is outstanding. Shall I send it?'; } },
      assistant: { keepWhatAnotherDoorSaid: async (...a: any[]) => { kept.push(a); } },
    });
    const said: string[] = [];
    await service.whereItGoesIfNotACheckIn({ is: 'instruction', checkInId: null } as any, { organizationId: 'org', personId: 'p-halima', userId: 'u-halima', text: 'Find out what is outstanding from Tomas', say: async (t: string) => { said.push(t); } });
    expect(offeredOn).toBe('whatsapp');
    expect(kept).toHaveLength(1);
    expect(said).toEqual(['I will send Tomas this. Please tell me what is outstanding. Shall I send it?']);
  });
});
