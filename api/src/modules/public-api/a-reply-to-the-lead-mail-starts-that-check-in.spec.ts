import { AssistantService } from '../assistant/assistant.service';
import { byEmail } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import * as door from './a-forward-from-a-team-member.service';

/* D-342M (20-day run, day 02, retest 6): Kwabena replied on its own to "Efua asked you to lead a check-in: D2Z Audit requests" ("Had a look, this
   is fine. You can start it.") and read "You have two check-ins waiting to start, D2R VAT filings and D2Z Audit requests". The check-in the mail
   was about is read in code from its subject, and only that one is offered as waiting for him. */
const WAITING = [{ id: 'g-vat', label: 'D2R VAT filings' }, { id: 'g-audit', label: 'D2Z Audit requests' }];

describe('a reply to the mail about one check-in is about that check-in', () => {
  const Service: any = Object.values(door).find((x: any) => typeof x === 'function' && x.prototype?.theCheckInTheReplyIsAbout);
  const service: any = Object.create(Service.prototype);
  service.prisma = { ground: { findMany: async () => WAITING } };

  it('reads D2Z Audit requests from the subject of the mail he replied to, and nothing from a new mail', async () => {
    expect(await service.theCheckInTheReplyIsAbout('org', 'u-kwabena', 'Re: Efua asked you to lead a check-in: D2Z Audit requests', '')).toBe('g-audit');
    expect(await service.theCheckInTheReplyIsAbout('org', 'u-kwabena', 'Quick question', '')).toBeNull();
    expect(await service.theCheckInTheReplyIsAbout('org', 'u-kwabena', 'Re: Your check-ins', '')).toBeNull();
  });

  it('only that check-in is waiting for him while the reply is read', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = {
      person: { findFirst: async () => ({ linkedUserId: 'u-kwabena', email: 'k@x.test', phone: '+233' }) },
      /* Changed 20 December 2026: a check-in waits for the person it was set up for, read from its initiatorId (the 19 December demo run, issue 5), so each row names Kwabena, as the database does. */
      ground: { findMany: async () => WAITING.map((g) => ({ ...g, status: 'AWAITING_LEAD', cadence: 'WEEKLY', initiatorId: 'u-kwabena', checkIns: [], participants: [] })) },
      organization: { findUnique: async () => null },
      user: { findUnique: async () => null },
      organizationSetting: { findUnique: async () => null },
    };
    const runs = await byEmail(() => s.whatSheRuns('org', 'x-kwabena'), null, 'g-audit');
    expect((runs as any).live.filter((c: any) => c.waitsForHer).map((c: any) => c.label)).toEqual(['D2Z Audit requests']);
    const anywhere = await s.whatSheRuns('org', 'x-kwabena');
    expect(anywhere.live.filter((c: any) => c.waitsForHer)).toHaveLength(2);
  });
});
