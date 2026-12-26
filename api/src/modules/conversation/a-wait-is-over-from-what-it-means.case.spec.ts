import * as fs from 'fs';
import * as path from 'path';
import { clearTheWaitsTheRecordEnds, theWaitsOverMadeSafe, theWitnessesFor, theWaitsAsked, type AWaitToJudge, type AWitness } from './a-wait-is-over-from-what-it-means';

/**
 * A WAIT IS OVER FROM WHAT THE RECORD MEANS (Hafsah, 29 October 2026; two-week check). Aisha waited on Njeri for "confirmation that FN-007
 * has been raised"; Njeri said more than twenty times, in other words, that Jamii Clinics paid FN-007 on 16 October, and the wait was still
 * read to her on 19 January. The model reads the meaning; these tests hold what the product does with what it says: only a wait it was
 * handed, only with a line it was handed and a reason, on the later day, everywhere in the organisation, and the word rules only when the
 * model cannot be reached. The real model's reading of all 89 waits left open by the quarter test is in ~/Desktop/quarter-test/waits/.
 */
const at = (d: string) => new Date(`${d}T09:00:00Z`);
const FN007: AWaitToJudge = { id: 'w-fn007', groundId: 'g-lit', fromParticipantId: 'p-aisha-lit', onParticipantId: 'p-njeri-lit', onLabel: null, what: 'confirmation that FN-007 has been raised', createdAt: at('2026-10-19') };
const FN006: AWaitToJudge = { id: 'w-fn006', groundId: 'g-fees', fromParticipantId: 'p-aisha-fees', onParticipantId: 'p-njeri-fees', onLabel: null, what: 'confirmation of payment for FN-006', createdAt: at('2026-10-12') };
const PAID: AWitness = { id: 'l-paid', who: 'Njeri Wambui', kind: 'what happened', where: 'Fee notes', on: at('2026-10-16'), text: 'It confirms Jamii Clinics paid FN-007, KES 180,000, into the bank today.', byUserId: 'u-njeri' };
const OTHER: AWitness = { id: 'l-other', who: 'Brian Otieno', kind: 'what happened', where: 'Litigation team daily', on: at('2026-10-20'), text: 'The reply in Kasarani Foods v. Tumaini Traders was filed today.', byUserId: 'u-brian' };

describe('what the model says is made safe', () => {
  it('a wait it was handed, a line it was handed and a reason: cleared, on the later of the wait and the line', () => {
    const over = theWaitsOverMadeSafe({ over: [{ waitId: 'w-fn007', shownBy: 'l-paid', why: 'A fee note paid was raised.' }] }, [FN007], [PAID]);
    expect(over).toEqual([{ id: 'w-fn007', clearedAt: at('2026-10-19'), witnessId: 'l-paid' }]);
  });

  it('an id it was not handed, a line it was not handed, or no reason: nothing is cleared', () => {
    expect(theWaitsOverMadeSafe({ over: [{ waitId: 'w-made-up', shownBy: 'l-paid', why: 'x' }] }, [FN007], [PAID])).toEqual([]);
    expect(theWaitsOverMadeSafe({ over: [{ waitId: 'w-fn007', shownBy: 'l-made-up', why: 'x' }] }, [FN007], [PAID])).toEqual([]);
    expect(theWaitsOverMadeSafe({ over: [{ waitId: 'w-fn007', shownBy: 'l-paid', why: ' ' }] }, [FN007], [PAID])).toEqual([]);
    expect(theWaitsOverMadeSafe(null, [FN007], [PAID])).toBeNull();
  });
});

describe('what the model is handed', () => {
  it('for the FN-007 wait, Njeri’s line that it was paid, though it never says "raised", and from another check-in', () => {
    const chosen = theWitnessesFor([{ w: FN007, names: ['Aisha Kamau', 'Njeri Wambui'], userIds: ['u-aisha', 'u-njeri'] }], [PAID, OTHER]);
    expect(chosen.map((x) => x.id)).toContain('l-paid');
    expect(chosen.map((x) => x.id)).not.toContain('l-other');
    const asked = theWaitsAsked([{ w: FN007, waiting: 'Aisha Kamau', on: 'Njeri Wambui', where: 'Litigation team daily' }], chosen);
    expect(asked).toMatch(/w-fn007: Aisha Kamau is waiting on Njeri Wambui for "confirmation that FN-007 has been raised"/);
    expect(asked).toMatch(/l-paid: Njeri Wambui, what happened, in Fee notes, on 2026-10-16: "It confirms Jamii Clinics paid FN-007/);
  });
});

/* Release test, 21 November 2026, bugs 35 and 40: Wairimu's wait for delivery slots was ended the moment it was raised, by her own words in
   the same check-in. The conversation that raised a wait is never handed back as what ends it. */
describe('nothing from the conversation that raised a wait ends it', () => {
  const SLOTS: AWaitToJudge = { id: 'w-slots', groundId: 'g-sales', fromParticipantId: 'p-wairimu', onParticipantId: null, onLabel: 'operations', what: 'delivery slots', createdAt: at('2026-11-22'), sourceCheckInId: 'c-wairimu-3' };
  const SAME: AWitness = { id: 'l-run', who: 'Wairimu Njoroge', kind: 'a time they gave', where: 'Sales team, Q4', on: at('2026-11-22'), text: 'a second Kilimani run is possible from 1 December, so the delivery slots ease', byUserId: 'u-wairimu', checkInId: 'c-wairimu-3' };
  const LATER: AWitness = { id: 'l-slots', who: 'Wairimu Njoroge', kind: 'what happened', where: 'Sales team, Q4', on: at('2026-11-29'), text: 'Operations gave us the extra delivery slots on Monday.', byUserId: 'u-wairimu', checkInId: 'c-wairimu-4' };
  it('her own words beside it are not handed to the model; what she says in a later check-in is', () => {
    const ids = theWitnessesFor([{ w: SLOTS, names: ['Wairimu Njoroge', 'operations'], userIds: ['u-wairimu'] }], [SAME, LATER]).map((x) => x.id);
    expect(ids).not.toContain('l-run');
    expect(ids).toContain('l-slots');
  });

  /* The 21 December demo run, F2.3: a wait carried into a new check-in is that check-in's row, and what is said there after it was raised
     is later. Tunde's "the ministry approved it" was left out, so the board said the spare parts were done and still waiting on the ministry. */
  const CARRIED: AWaitToJudge = { id: 'w-idec', groundId: 'g-federal', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance', what: 'approval of the IDEC for the sugar refinery spare parts', createdAt: at('2027-01-04'), sourceCheckInId: 'c-tunde-2' };
  const SAID_BEFORE: AWitness = { id: 'l-before', who: 'Tunde Adeyemi', kind: 'a worry', where: 'Federal requests', on: at('2027-01-04'), text: 'The containers cannot be cleared until the ministry approves the IDEC for the spare parts.', byUserId: 'u-tunde', checkInId: 'c-tunde-2' };
  const APPROVED: AWitness = { id: 'l-approved', who: 'Tunde Adeyemi', kind: 'what happened', where: 'Federal requests', on: at('2027-01-05'), text: 'The ministry approved the IDEC for the sugar refinery spare parts today. It is worth ₦185,000,000.', byUserId: 'u-tunde', checkInId: 'c-tunde-2' };
  it('what is said in the same check-in after the wait was raised is handed to the model; what was said up to then is not', () => {
    const ids = theWitnessesFor([{ w: CARRIED, names: ['Tunde Adeyemi', 'the Ministry of Finance'], userIds: ['u-tunde'] }], [SAID_BEFORE, APPROVED]).map((x) => x.id);
    expect(ids).toContain('l-approved');
    expect(ids).not.toContain('l-before');
  });
});

/* Retest 14, D-02-R14-03 and D-02-R14-05 (D2U2). Hamid said he asked Achieng for the second plug check, and a minute later in the same check-in
   "Achieng said yes to the 21st": that later line is handed to the model. Achieng said the certificate had landed, then, three hours later,
   that she was waiting for Musa to forward the PDF on Tuesday: what she knew when she raised the wait is not handed back as its end. */
describe('what was said after a wait was raised may end it; what the one waiting knew when they raised it never does', () => {
  const t = (iso: string) => new Date(iso);
  const PLUGS: AWaitToJudge = { id: 'w-plugs', groundId: 'g-d2u2', fromParticipantId: 'p-hamid', onParticipantId: 'p-achieng', onLabel: null, what: 'the second check on the east row reefer plugs', createdAt: t('2027-01-17T00:16:32Z'), sourceCheckInId: 'c-hamid' };
  const ASKED: AWitness = { id: 'l-asked', who: 'Hamid Qureshi', kind: 'a worry', where: 'D2U2 Kitengela yard', on: t('2027-01-17T00:16:32Z'), text: 'The reefer plugs on the east row need the second check on the 21st, I asked Achieng for that', byUserId: 'u-hamid', checkInId: 'c-hamid' };
  const YES: AWitness = { id: 'l-yes', who: 'Hamid Qureshi', kind: 'what happened', where: 'D2U2 Kitengela yard', on: t('2027-01-17T00:17:04Z'), text: 'Achieng said yes to the 21st when I asked her on Saturday the 16th, by phone.', byUserId: 'u-hamid', checkInId: 'c-hamid' };
  it('Hamid’s later "Achieng said yes" in the same check-in is handed to the model; the words that raised the wait are not', () => {
    const ids = theWitnessesFor([{ w: PLUGS, names: ['Hamid Qureshi', 'Achieng Oduya'], userIds: ['u-hamid', 'u-achieng'], waiterUserId: 'u-hamid' }], [ASKED, YES]).map((x) => x.id);
    expect(ids).toContain('l-yes');
    expect(ids).not.toContain('l-asked');
  });
  const PDF: AWaitToJudge = { id: 'w-pdf', groundId: 'g-d2u2', fromParticipantId: 'p-achieng', onParticipantId: null, onLabel: 'Musa Kiprono', what: 'the renewed Kitengela yard insurance certificate PDF', createdAt: t('2027-01-16T05:05:38Z'), sourceCheckInId: 'c-achieng-6' };
  const LANDED: AWitness = { id: 'l-landed', who: 'Achieng Oduya', kind: 'what happened', where: 'D2U2 Kitengela yard', on: t('2027-01-16T01:44:10Z'), text: 'The certificate itself landed yesterday afternoon, Friday, so that one is closed.', byUserId: 'u-achieng', checkInId: 'c-achieng-5' };
  const SENT: AWitness = { id: 'l-sent', who: 'Musa Kiprono', kind: 'what happened', where: 'D2U2 Kitengela yard', on: t('2027-01-19T08:00:00Z'), text: 'I forwarded Achieng the renewed yard insurance certificate PDF this morning.', byUserId: 'u-musa', checkInId: 'c-musa-7' };
  it('Achieng’s own earlier "the certificate landed" is not handed to the model for her later wait for the PDF; Musa’s later "I forwarded it" is', () => {
    const ids = theWitnessesFor([{ w: PDF, names: ['Achieng Oduya', 'Musa Kiprono'], userIds: ['u-achieng'], waiterUserId: 'u-achieng' }], [LANDED, SENT]).map((x) => x.id);
    expect(ids).not.toContain('l-landed');
    expect(ids).toContain('l-sent');
  });
});

describe('the waits the record ends are cleared across the organisation', () => {
  function aBed() {
    const updated: { id: string; clearedAt: Date }[] = [];
    const prisma: any = {
      ground: {
        findUnique: jest.fn(async () => ({ organizationId: 'org-muchemi' })),
        findMany: jest.fn(async () => [{ id: 'g-lit', scenario: 'TEAM_CHECKIN', label: 'Litigation team daily' }, { id: 'g-fees', scenario: 'TEAM_CHECKIN', label: 'Fee notes' }]),
      },
      groundDependency: {
        findMany: jest.fn(async () => [FN007, FN006]),
        updateMany: jest.fn(async ({ where, data }: any) => { updated.push({ id: where.id, clearedAt: data.clearedAt }); return { count: 1 }; }),
      },
      groundParticipant: {
        findMany: jest.fn(async () => [
          { id: 'p-aisha-lit', groundId: 'g-lit', userId: 'u-aisha', user: { firstName: 'Aisha', lastName: 'Kamau' } },
          { id: 'p-njeri-lit', groundId: 'g-lit', userId: 'u-njeri', user: { firstName: 'Njeri', lastName: 'Wambui' } },
          { id: 'p-aisha-fees', groundId: 'g-fees', userId: 'u-aisha', user: { firstName: 'Aisha', lastName: 'Kamau' } },
          { id: 'p-njeri-fees', groundId: 'g-fees', userId: 'u-njeri', user: { firstName: 'Njeri', lastName: 'Wambui' } },
        ]),
      },
      recordEntry: {
        findMany: jest.fn(async () => [
          { id: 'l-paid', participantId: 'p-njeri-fees', type: 'PROGRESS', text: PAID.text, createdAt: at('2026-10-16'), participant: { groundId: 'g-fees', userId: 'u-njeri' } },
          { id: 'l-six', participantId: 'p-njeri-fees', type: 'PROGRESS', text: 'For FN-006 and FN-007, they have been paid.', createdAt: at('2027-01-11'), participant: { groundId: 'g-fees', userId: 'u-njeri' } },
        ]),
      },
      workItem: { findMany: jest.fn(async () => []) },
    };
    return { prisma, updated };
  }

  it('the model ends both FN waits, in two check-ins, from lines that never say "raised" or "confirmation"', async () => {
    const bed = aBed();
    const engine = { extract: jest.fn(async () => ({ over: [
      { waitId: 'w-fn007', shownBy: 'l-paid', why: 'FN-007 was paid, so it had been raised.' },
      { waitId: 'w-fn006', shownBy: 'l-six', why: 'Njeri says FN-006 has been paid.' },
    ] })) };
    const over = await clearTheWaitsTheRecordEnds(bed.prisma, engine, null, 'g-lit');
    expect(over?.map((o) => o.id).sort()).toEqual(['w-fn006', 'w-fn007']);
    /* Part of the read an answer waits for, so it goes ahead of every report waiting (the 21 December demo run, sixth recording, F5.E6). */
    expect(engine.extract.mock.calls.every((c: any[]) => c[3]?.theRecord === true)).toBe(true);
    expect(bed.updated).toEqual(expect.arrayContaining([{ id: 'w-fn007', clearedAt: at('2026-10-19') }, { id: 'w-fn006', clearedAt: at('2027-01-11') }]));
  });

  it('when the model cannot be reached, null, so the word rules run instead and nothing is lost', async () => {
    const bed = aBed();
    expect(await clearTheWaitsTheRecordEnds(bed.prisma, { extract: jest.fn(async () => null) }, null, 'g-lit')).toBeNull();
    expect(await clearTheWaitsTheRecordEnds(bed.prisma, null, null, 'g-lit')).toBeNull();
    expect(bed.updated).toEqual([]);
  });

  it('a backed correction is read as one more line, and only by the waits it bears on', async () => {
    const bed = aBed();
    const engine = { extract: jest.fn(async (_p: string, h: any[]) => {
      expect(h[0].content).toMatch(/correction, in a correction checked against the record/);
      return { over: [{ waitId: 'w-fn007', shownBy: 'correction', why: 'The correction, backed by the record, says FN-007 was paid.' }] };
    }) };
    const over = await clearTheWaitsTheRecordEnds(bed.prisma, engine, null, 'g-lit', [{ id: 'correction', who: 'Njeri', kind: 'correction', where: 'a correction checked against the record', on: at('2027-01-20'), text: 'That is wrong, FN-007 was paid on 16 October.', byUserId: 'u-njeri' }]);
    expect(over?.map((o) => o.id)).toEqual(['w-fn007']);
  });
});

describe('the model decides first, everywhere a wait can end', () => {
  const src = (f: string) => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  /* Changed 21 December (fix plan 15, U2): the word rules that ran when the model was out are deleted. A wait ends on this reading only. */
  it('after every check-in, the model reads the waits, and nothing else ends one', () => {
    const c = src('./conversation.service.ts');
    expect(c.indexOf('clearTheWaitsTheRecordEnds(this.prisma')).toBeGreaterThan(-1);
    expect(c).not.toMatch(/clearTheWaitsSaidDone|clearTheWaitsAnEventEnded|clearTheWaitsOverAcrossTheOrganisation/);
  });

  /* Changed 22 December (retest 21, D-02-R21-01): what a lead tells Ask goes through the wait's one reading as a check-in's words do, awaited.
     Changed again 22 December (BB4, D-02-R22-01): after the check decides, as one of the writes, and the reply is written after every write from
     the rows each changed, so the check is no longer told which waits ended. */
  it('what somebody tells Ask, an update or a correction, goes through the one reading of waits, as one of the writes, before the reply', () => {
    const a = src('../assistant/assistant.service.ts');
    const check = a.indexOf('await checkTheCorrection(');
    const waits = a.indexOf('await this.theWaitsACorrectionChanges(organizationId, userId, message)');
    expect(check).toBeGreaterThan(-1);
    expect(waits).toBeGreaterThan(check);
    expect(a.indexOf('await theReplyToACorrection(')).toBeGreaterThan(waits);
    expect(a).toMatch(/clearTheWaitsTheRecordEnds\(db, this\.engine/);
  });
});
