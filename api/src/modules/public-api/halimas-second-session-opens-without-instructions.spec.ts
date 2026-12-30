import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { sessionHeader, THE_WORDS, theirFirstSession } from './a-whatsapp-message-is-routed';

/**
 * HALIMA'S SECOND SESSION OPENS WITH ITS NAME AND HER QUESTION, NOT THE INSTRUCTIONS (channels month, run 11, R11-6).
 *
 * Halima answered her first Monday session by email. Her second, on WhatsApp, opened "..., session 2. You can write "ask" at any time to talk
 * to your assistant, "back" to come back to your check-in, and "switch" to choose another check-in." The words that switch were said once on
 * her number, and this was the first time on it. They belong in somebody's first session only; by the second she is in the middle of it.
 */
describe('the words that switch are said in somebody\'s first session only', () => {
  function theService() {
    const sends: any[] = [];
    const svc: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    svc.prisma = {
      whatsAppSend: {
        findFirst: jest.fn(async ({ where }: any) => sends.find((s) => s.organizationId === where.organizationId && s.phone === where.phone && s.kind === where.kind) ?? null),
        create: jest.fn(async ({ data }: any) => { sends.push(data); return data; }),
      },
    };
    return { svc, sends };
  }
  const ASK = 'your assistant';

  it('Halima\'s second session, her first on WhatsApp, opens with its name and the question, and no note is kept', async () => {
    const { svc, sends } = theService();
    const session2 = { label: 'Monday check-in', sessionNumber: 2 };
    const opener = `${sessionHeader(session2)}${await svc.theWordsOnce(ASK, 'org-tumaini', '+254711200002', session2)}\n\nOn the KES 2,300,000 from the county offices, what have you done yourself to move it since last Monday?`;
    console.log(`WHAT HALIMA READS\n${opener}`);
    /* The header is one plain sentence, not a label (the 21 December demo run, F1.8). */
    expect(opener).toBe('This is session 2 of your check-in for "Monday check-in".\n\nOn the KES 2,300,000 from the county offices, what have you done yourself to move it since last Monday?');
    expect(opener).not.toMatch(/write "ask"/);
    expect(sends).toHaveLength(0);
  });

  it('somebody\'s first session still gets them, once, and so does somebody joining on a later round', async () => {
    const { svc } = theService();
    expect(await svc.theWordsOnce(ASK, 'org-tumaini', '+254711200004', { sessionNumber: 1 })).toBe(` ${THE_WORDS(ASK)}`);
    expect(await svc.theWordsOnce(ASK, 'org-tumaini', '+254711200004', { sessionNumber: 1 })).toBe('');
    expect(await svc.theWordsOnce(ASK, 'org-tumaini', '+254711200005', { sessionNumber: 3, theirFirst: true })).toBe(` ${THE_WORDS(ASK)}`);
    expect(theirFirstSession({ sessionNumber: 2 })).toBe(false);
  });
});
