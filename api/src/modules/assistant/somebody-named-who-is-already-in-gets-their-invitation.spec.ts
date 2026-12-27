import { theModelsTurn, saidBack, theTurnForTheModel, CHECK_IN_SETUP_PROMPT, NOTHING_YET } from './a-check-in-set-up-by-talking';
import { anAddressForANumberOnly } from '../entry/an-unclaimed-address';

/**
 * SOMEBODY NAMED WHO IS ALREADY IN A CHECK-IN GETS THEIR INVITATION (the 20 December demo run, F4.D1, and again in the 21 December demo run).
 * The setup team put Tunde and Ngozi on their check-ins with their invitations held; Patience then named all four people on WhatsApp, each with
 * a number ("Tunde Adeyemi, +2347000000314, Federal liaison"). The model read them as "has not joined yet", asked "Shall I send Tunde's and
 * Ngozi's invitations again as well, or just go ahead with Comfort?", and her "Yes." invited Comfort alone.
 *
 * The whole pattern: held and named by number, held and named by email, put in by the model through addPeople or through invitePeople,
 * somebody who has joined (no invitation), and what the model reads about a held invitation.
 */
describe('Patience names Tunde, Ngozi, Comfort and Fatima on WhatsApp', () => {
  const ngoziHeldAt = anAddressForANumberOnly('+2347000000315');
  const roster = [
    { externalId: 'p-tunde', displayName: 'Tunde Adeyemi', email: 'tunde@example.test', phone: '+2347000000314' },
    /* Known only by her number: held under the address that is never written to. */
    { externalId: 'p-ngozi', displayName: 'Ngozi Eze', email: null, phone: '+2347000000315' },
    { externalId: 'p-fatima', displayName: 'Fatima Bello', email: 'fatima@example.test', phone: '+2347000000311' },
  ];
  const live = [
    { id: 'g-fed', label: 'Federal requests', brief: null, cadence: 'DAILY', people: [
      { participantId: 'pp-fatima', name: 'Fatima Bello', email: 'fatima@example.test', joined: true, isHer: false, runsIt: true },
      { participantId: 'pp-tunde', name: 'Tunde Adeyemi', email: 'tunde@example.test', joined: false, isHer: false, held: true },
      { participantId: 'pp-joined', name: 'Somebody Joined', email: 'joined@example.test', joined: true, isHer: false },
      { participantId: 'pp-sent', name: 'Sent Before', email: 'sent@example.test', joined: false, isHer: false },
    ] },
    { id: 'g-nass', label: 'National Assembly', brief: null, cadence: 'DAILY', people: [
      { participantId: 'pp-ngozi', name: 'Ngozi Eze', email: ngoziHeldAt, joined: false, isHer: false, held: true },
    ] },
  ];
  const her = 'Comfort Adaji, +2347000000313, inventory\nTunde Adeyemi, +2347000000314, Federal liaison\nNgozi Eze, +2347000000315, National Assembly\nFatima Bello, +2347000000311, Head of Office\nsomebody joined, joined@example.test';
  const turn = (raw: any) => theModelsTurn({ reply: 'x', ...raw }, NOTHING_YET, roster as any, 'patience', her, live as any);

  it('reads to the model that a held invitation was never sent, never only "not joined yet", so it is never offered "again"', () => {
    const shown = theTurnForTheModel(NOTHING_YET, roster as any, 'patience', her, { live: live as any, herNumberIsMissing: false });
    expect(shown).toContain('2. Tunde Adeyemi, not joined yet, and never sent an invitation, which is held until somebody sends it');
    expect(shown).toContain('1. Ngozi Eze, not joined yet, and never sent an invitation, which is held until somebody sends it');
    expect(shown).toContain('3. Somebody Joined, joined');
    /* Somebody whose invitation went and who has not joined is still only "not joined yet". */
    expect(shown).toContain('4. Sent Before, not joined yet');
    expect(shown).not.toContain('Sent Before, not joined yet, and never sent');
    expect(CHECK_IN_SETUP_PROMPT).toContain('Somebody marked as never sent an invitation goes in here as soon as they name them: that is what naming them asks for, so never ask whether to.');
    expect(CHECK_IN_SETUP_PROMPT).toContain('never a choice between two plans');
  });

  it('sends the held invitations when the model puts them in invitePeople, by number alone, and invites only Comfort to the organisation', () => {
    const taken = turn({ invitePeople: [
      { name: 'Comfort Adaji', phone: '+2347000000313', department: 'inventory' },
      { name: 'Tunde Adeyemi', phone: '+2347000000314' },
      { name: 'Ngozi Eze', phone: '+2347000000315' },
    ] })!;
    expect(taken.so.invite!.map((p) => p.name)).toEqual(['Comfort Adaji']);
    expect(taken.so.changes.map((c) => [c.label, c.add, c.sendAgain])).toEqual([
      ['Federal requests', [], [{ participantId: 'pp-tunde', name: 'Tunde Adeyemi', before: false }]],
      ['National Assembly', [], [{ participantId: 'pp-ngozi', name: 'Ngozi Eze', before: false }]],
    ]);
    const said = saidBack(taken.so);
    expect(said).toContain('I will send Tunde Adeyemi the invitation to "Federal requests", and Tunde will get it');
    expect(said).toContain('I will send Ngozi Eze the invitation to "National Assembly", and Ngozi will get it');
    expect(said).toContain('Comfort Adaji');
    expect(said).not.toMatch(/\bagain\b/);
    /* One plan, one yes-or-no question at its end. */
    expect(said.trim().endsWith('Shall I do all of this?')).toBe(true);
    expect(said).not.toMatch(/\bor just\b/);
  });

  it('sends the held invitation when the model puts them in addPeople on their check-in, named by number with no id', () => {
    const taken = turn({ changes: [{ checkIn: 1, addPeople: [{ name: 'Tunde', phone: '+2347000000314' }] }, { checkIn: 2, addPeople: [{ name: 'Ngozi Eze', phone: '+2347000000315' }] }] })!;
    expect(taken.so.changes.map((c) => [c.add, c.sendAgain])).toEqual([
      [[], [{ participantId: 'pp-tunde', name: 'Tunde Adeyemi', before: false }]],
      [[], [{ participantId: 'pp-ngozi', name: 'Ngozi Eze', before: false }]],
    ]);
    expect(saidBack(taken.so)).toContain('I will send Tunde Adeyemi the invitation to "Federal requests"');
  });

  it('sends the held invitation when the model names them by email, through either path', () => {
    const byEmail = turn({ invitePeople: [{ name: 'Tunde Adeyemi', email: 'TUNDE@example.test' }] })!;
    expect(byEmail.so.invite).toEqual([]);
    expect(byEmail.so.changes[0].sendAgain).toEqual([{ participantId: 'pp-tunde', name: 'Tunde Adeyemi', before: false }]);
    const added = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, addPeople: [{ id: 'p-tunde', name: 'Tunde Adeyemi' }] }] }, NOTHING_YET, roster as any, 'patience', 'Add Tunde to Federal requests', live as any)!;
    expect(added.so.changes[0].sendAgain).toEqual([{ participantId: 'pp-tunde', name: 'Tunde Adeyemi', before: false }]);
  });

  it('merges a held invitation into a change already asked for that check-in, once', () => {
    const taken = turn({ changes: [{ checkIn: 1, opensAt: '09:00' }], invitePeople: [{ name: 'Tunde Adeyemi', phone: '+2347000000314' }, { name: 'Tunde Adeyemi', email: 'tunde@example.test' }] })!;
    expect(taken.so.changes).toHaveLength(1);
    expect(taken.so.changes[0].opensAt?.to).toBe('09:00');
    expect(taken.so.changes[0].sendAgain).toEqual([{ participantId: 'pp-tunde', name: 'Tunde Adeyemi', before: false }]);
  });

  it('never sends an invitation to somebody who has joined, only a held one is sent on naming, and an invitation that went before is said as going again', () => {
    const joined = turn({ changes: [{ checkIn: 1, addPeople: [{ name: 'Somebody Joined', email: 'joined@example.test' }] }] })!;
    expect(joined.so.changes?.[0]?.sendAgain ?? []).toEqual([]);
    const fatima = turn({ invitePeople: [{ name: 'Fatima Bello', phone: '+2347000000311' }] })!;
    expect(fatima.so.changes).toEqual([]);
    /* Named again, not held: nothing goes unless asked for (53131981f). */
    const named = turn({ changes: [{ checkIn: 1, addPeople: [{ name: 'Sent Before', email: 'sent@example.test' }] }] })!;
    expect(named.so.changes?.[0]?.sendAgain ?? []).toEqual([]);
    const sent = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, sendAgain: [4] }] }, NOTHING_YET, roster as any, 'patience', 'Sent never got it, send it again', live as any)!;
    expect(sent.so.changes[0].sendAgain).toEqual([{ participantId: 'pp-sent', name: 'Sent Before', before: true }]);
    expect(saidBack(sent.so)).toContain('I will send Sent Before the invitation to "Federal requests" again');
  });
});
