import { theModelsTurn, saidBack, NOTHING_YET, CHECK_IN_SETUP_PROMPT, type ALiveCheckIn } from './a-check-in-set-up-by-talking';

/**
 * THE 21 DECEMBER DEMO RUN, F5.D1. Patience emailed the four people to set the office up with, Hajiya Fatima among them, "Head of Office,
 * lead on both check-ins". The say-back named what it would do for Tunde, Ngozi and Comfort and said nothing of Fatima, who already ran both
 * check-ins, so Patience could not tell whether her line had been read. The say-back holds only changes; whoever she named for whom nothing
 * changes is said with it, in the model's own sentence, from the check-ins it was given (who runs each).
 */
describe('a set-up says who was named for something already so', () => {
  const fatima = { participantId: 'p-fatima', email: 'fatima@halden.test', joined: true, isHer: false, held: false, runsIt: true, name: 'Fatima Bello' };
  const live: ALiveCheckIn[] = [
    { id: 'g1', label: 'Federal requests', brief: null, cadence: 'DAILY', people: [fatima] },
    { id: 'g2', label: 'National Assembly', brief: null, cadence: 'DAILY', people: [{ ...fatima, participantId: 'p-fatima-2' }] },
  ] as any;
  const HER_MESSAGE = 'Please invite our team: Comfort Adaji, comfort@halden.test, inventory. Fatima Bello, fatima@halden.test, Head of Office, lead on both check-ins.';

  it('the model is asked for it, and Patience reads it in the say-back before the question her yes answers', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('- alreadySo: everybody they have named in this set-up for whom nothing changes because it is already so');
    const read = theModelsTurn({
      reply: 'ok', plainlyAsked: true,
      invitePeople: [{ name: 'Comfort Adaji', email: 'comfort@halden.test', department: 'inventory' }],
      alreadySo: 'Fatima Bello already runs "Federal requests" and "National Assembly", so nothing changes for her.',
    }, NOTHING_YET, [], 'me', HER_MESSAGE, live);
    const says = saidBack(read!.so);
    console.log(`WHAT PATIENCE READS\n${says}`);
    /* How Comfort's welcome goes is settled by the service before it is said back (invited); here, only what was read. */
    expect(says).toMatch(/^I will invite Comfort Adaji \(comfort@halden\.test\) to join, in no check-in for now, and Comfort will get a welcome from you .+\. Fatima Bello already runs "Federal requests" and "National Assembly", so nothing changes for her\. Shall I make this change\?$/);
  });

  it('it is read again on every turn, so a sentence from an earlier message is never said after it stops being true', () => {
    const first = theModelsTurn({ reply: 'ok', alreadySo: 'Fatima Bello already runs both check-ins.' }, NOTHING_YET, [], 'me', HER_MESSAGE, live);
    expect(first?.so.alreadySo).toBe('Fatima Bello already runs both check-ins.');
    expect(theModelsTurn({ reply: 'ok' }, first!.so, [], 'me', 'Yes.', live)?.so.alreadySo).toBeUndefined();
  });
});
