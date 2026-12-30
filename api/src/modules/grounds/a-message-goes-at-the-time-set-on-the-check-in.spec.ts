import { Cadence } from '@prisma/client';
import { whenTheNextSessionOpens } from './the-check-ins-own-schedule';
import { theOpeningsGoToANumberJustSaved } from './the-lead-adds-a-whatsapp-number';
import { nothingChangedSince, type APreparedOpening, type WhatItRestsOn } from '../conversation/the-opening-prepared-in-advance';
import { theParagraph, type TheDirectMorning } from '../engagement/the-direct-morning';

/**
 * The 19 December demo recording, issues 1, 2 and 9. Federal requests runs every weekday in Lagos, at 10am once Patience moved it. Tunde's
 * Monday session closed at midnight where the office is, and his Tuesday one opened a minute later, so its message was held for the night and
 * went at seven. Abubakar chose "invite later", and Tunde was sent "your check-in is open" the moment his number was saved. Fatima's morning
 * had room for one risk in full, and "Four more things need you" stood for the shipment at risk of demurrage.
 */
const LAGOS = 'Africa/Lagos';
const FEDERAL = { cadence: Cadence.DAILY, workingDays: [1, 2, 3, 4, 5], startedAt: new Date('2027-01-04T09:04:30Z'), zone: LAGOS };

describe('a message goes at the time and with the invitation set on the check-in', () => {
  it('a session closed at midnight opens the next one at the check-in\'s own time that day, not at once', () => {
    const closedAt = new Date('2027-01-04T23:02:17Z'); /* 00:02 on Tuesday 5 January in Lagos */
    expect(whenTheNextSessionOpens({ ...FEDERAL, opensAt: '10:00' }, new Date('2027-01-04T09:04:42Z'), closedAt).toISOString()).toBe('2027-01-05T09:00:00.000Z');
    expect(whenTheNextSessionOpens(FEDERAL, new Date('2027-01-04T09:04:42Z'), closedAt).toISOString()).toBe('2027-01-05T07:00:00.000Z');
  });

  it('once the time has passed that day, or a whole round was missed, it opens straight away', () => {
    const later = new Date('2027-01-05T13:00:00Z');
    expect(whenTheNextSessionOpens({ ...FEDERAL, opensAt: '10:00' }, new Date('2027-01-04T09:04:42Z'), later).toISOString()).toBe(later.toISOString());
    const twoDaysOn = new Date('2027-01-07T08:00:00Z');
    expect(whenTheNextSessionOpens({ ...FEDERAL, opensAt: '10:00' }, new Date('2027-01-04T09:04:42Z'), twoDaysOn).toISOString()).toBe(twoDaysOn.toISOString());
  });

  it('a number saved for somebody whose invitation is held sends nothing; the invitation carries it', async () => {
    let asked: any = null;
    const prisma: any = {
      organization: { findUnique: async () => ({ whatsappAddOnOn: true }), findMany: async () => [{ id: 'org', whatsappAddOnOn: true }] },
      platformSetting: { findUnique: async () => null },
      groundParticipant: { findMany: async (q: any) => { asked = q; return []; } },
    };
    const whatsapp: any = { sendFor: jest.fn(), isEnabled: async () => true };
    await theOpeningsGoToANumberJustSaved(prisma, whatsapp, { organizationId: 'org', phone: '+2347000000114', participantIds: ['tunde'] });
    expect(asked?.where?.NOT).toEqual({ invitedAt: null, inviteToken: { not: null } });
    expect(whatsapp.sendFor).not.toHaveBeenCalled();
  });

  it('an opener prepared the day before is prepared again on the day, so a reply due today is asked about today', () => {
    const restsOn: WhatItRestsOn = { day: '2027-01-04', line: 'Hi Tunde.', asks: null, things: [], facts: [], lastLeadDecisionAt: null };
    const prepared: APreparedOpening = { line: 'Hi Tunde.', question: 'What moved on the spare parts?', preparedAt: '2027-01-04T23:15:00Z', basedOn: '', restsOn };
    expect(nothingChangedSince(prepared, { ...restsOn })).toBe(true);
    expect(nothingChangedSince(prepared, { ...restsOn, day: '2027-01-05' })).toBe(false);
  });

  it('the morning lists every thing that needs her, each by its first sentence, and its number keeps the whole of it', () => {
    const risk = (what: string, n: number) => ({
      text: `${what}. That has ₦${n},000,000 at stake, and without a reply nobody can tell whether it will be granted. The latest useful day to act was Tuesday 5 January, so it needs acting on now. Tunde is the one to act on it`,
      rank: 1, ref: `risk-${n}`,
    });
    const morning = (label: string, lines: any[]): TheDirectMorning => ({
      groundId: label, label, kind: 'matter', subjectAfterTheName: '',
      parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines }],
    } as any);
    const mornings = [
      morning('Federal requests', [
        risk('The Ministry of Finance was expected to reply on the packaging machinery certificate by Tuesday 5 January, and no reply has been reported', 92),
        risk('Free storage on the two containers of sugar refinery spare parts at Apapa Port ends today, and demurrage starts on Friday 8 January', 185),
      ]),
      morning('National Assembly', [
        risk('The memo on the sugar bill is due at the public hearing on Monday 11 January', 1),
        risk('Comments on the Customs and Excise Tariff Bill are due in two weeks', 2),
      ]),
    ];
    const said = theParagraph(mornings, 800);
    expect(said.text).not.toMatch(/more things? needs? you/);
    expect(said.items).toHaveLength(4);
    expect(said.text).toContain('2. Free storage on the two containers of sugar refinery spare parts at Apapa Port ends today, and demurrage starts on Friday 8 January.');
    expect(said.text).not.toContain('Tunde is the one to act on it');
    expect(said.items[1]).toContain('Tunde is the one to act on it');
    expect(said.listed).toContain('\n2. Free storage');
  });
});
