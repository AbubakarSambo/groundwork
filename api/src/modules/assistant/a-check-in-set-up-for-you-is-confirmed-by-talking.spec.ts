import { theModelsTurn, saidBack, itIsHersAlone, theTurnForTheModel } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/**
 * A CHECK-IN SET UP FOR YOU IS CONFIRMED BY TALKING (20-day run day 02, D-202). Brian wrote in Ask "I have read D2R release check ... go
 * ahead and start it." and read "D2R release check is already running every two weeks ... You have joined", while it waited for him and
 * nobody was invited. Now the set-up reads that it waits for him, says back that his yes starts it, and the yes goes through confirmLead.
 */
describe('Brian confirms the check-in Wanjiru set up for him', () => {
  const live = [
    { id: 'g-release', label: 'D2R release check', brief: null, cadence: 'FORTNIGHTLY', waitsForHer: true, people: [{ participantId: 'p-faith', name: 'Faith Wanjala', email: 'faith@demo.test', joined: false, isHer: false }] },
    { id: 'g-other', label: 'Release board', brief: null, cadence: 'WEEKLY', people: [] },
  ];
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('the model is told it waits for him and nobody is invited, never that it runs', () => {
    const turn = theTurnForTheModel(nothing, [], 'brian', 'go ahead and start it', { live: live as any, herNumberIsMissing: false });
    expect(turn).toContain('"D2R release check", every two weeks, set up for them to run and waiting for them to confirm it, so nobody in it has been invited or asked anything yet');
  });

  /* Changed for D-361M (day 02, retest 8): Kwabena's "Had a look, that is fine. Please start it." was answered "You confirm ... so I will start it
     now ... Shall I make this change?", a second question for the yes he had just given. A confirm is the yes he was asked for, so where his
     words plainly ask for it (read by the model), it is done at once; the say-back below stays for a confirm that is not plainly asked. */
  it('is said back when not plainly asked, and a plain start needs no second yes', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, confirm: true }] }, nothing, [], 'brian', 'go ahead and start it', live as any);
    expect(taken?.so.changes).toEqual([expect.objectContaining({ checkInId: 'g-release', confirm: true })]);
    expect(saidBack(taken!.so)).toBe('You confirm "D2R release check" as it is, so I will start it now and send the people in it their invitations. Shall I make this change?');
    expect(itIsHersAlone(taken!.so)).toBe(true);
  });

  it('is never asked of one that does not wait for him', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 2, confirm: true }] }, nothing, [], 'brian', 'start it', live as any);
    expect(taken?.so.changes ?? []).toEqual([]);
  });

  it('says it started only from what confirmLead returned', () => {
    expect(whatWasDone({ kind: 'confirmed', groundId: 'g-release', label: 'D2R release check' })).toBe('You have confirmed "D2R release check", so it has started and the people in it are sent their invitations now.');
  });

  /* D-365M (retest 9, mail 318): Kwabena read "the people in it are sent their invitations now" at night in Accra, while the WhatsApp ones were held until 7. */
  it('at night, says the WhatsApp invitations go at 7 in the morning', () => {
    expect(whatWasDone({ kind: 'confirmed', groundId: 'g-tax', label: 'D2V2 Tax clearance', whatsAppWaits: true })).toBe('You have confirmed "D2V2 Tax clearance", so it has started. The invitations by email go now, and any on WhatsApp go at 7 in the morning.');
  });

  /* "I confirm the Mavuno project. Please add Amani Chebarus and Kito Wendari to it.": both on one yes, the people by name from People. */
  it('confirmed with people added is one change, said back once, with each person found by name', () => {
    const project = [{ id: 'g-savings', label: 'Savings groups', brief: null, cadence: 'WEEKLY', waitsForHer: true, client: 'Mavuno Demo Trust', people: [{ participantId: 'p1', name: 'Rafiki Odenyo', email: 'rafiki@demo.test', joined: true, isHer: true, runsIt: true }] }];
    const people = [
      { externalId: 'amani', displayName: 'Amani Chebarus', email: 'amani@demo.test' },
      { externalId: 'kito', displayName: 'Kito Wendari', email: 'kito@demo.test' },
    ] as any;
    const words = 'I confirm the Mavuno project. Please add Amani Chebarus and Kito Wendari to it.';
    expect(theTurnForTheModel(nothing, people, 'rafiki', words, { live: project as any, herNumberIsMissing: false })).toContain('1. "Savings groups", for the client Mavuno Demo Trust, every week, set up for them to run and waiting for them to confirm it');
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, confirm: true, addPeople: [{ id: 'amani', name: 'Amani' }, { id: 'kito', name: 'Kito' }] }] }, nothing, people, 'rafiki', words, project as any);
    expect(taken!.so.changes).toHaveLength(1);
    expect(taken!.so.changes[0]).toMatchObject({ confirm: true, add: [{ email: 'amani@demo.test' }, { email: 'kito@demo.test' }] });
    /* How each will be reached is worked out by the sender before the say-back (howTheInvitationGoes). */
    for (const p of taken!.so.changes[0].add) p.invited = { byEmail: true, onWhatsApp: false };
    expect(saidBack(taken!.so)).toBe('You confirm "Savings groups" as it is, so I will start it now. I will add Amani Chebarus (amani@demo.test) and Kito Wendari (kito@demo.test) to "Savings groups", and each of them will be invited by email. Shall I make this change?');
    expect(itIsHersAlone(taken!.so)).toBe(false);
    expect(whatWasDone({ kind: 'confirmed', groundId: 'g-savings', label: 'Savings groups', nobodyInItYet: true })).toBe('You have confirmed "Savings groups", so it has started.');
  });
});
