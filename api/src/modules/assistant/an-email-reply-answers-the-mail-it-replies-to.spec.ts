import { byEmail, onWhatsApp, whatWaitsBesideTheMailTheyRepliedTo } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-244M). Kwabena's email "Read it. Fine, start it." replied to "Efua asked you to lead a check-in: D2T
 * Timesheets" and was read as a yes to targets said back in another mail. The reader of a reply to something waiting is now given the mail
 * he replied to beside it, so the model reads which one his words answer.
 */
const TARGETS = 'I will add these 3 targets to “D2R Tax hours”, and the board will track them. Is that right?';
const LEAD_MAIL = 'Efua set up D2T Timesheets on Groundwork and named you to lead it. You decide when to begin.';

describe('an email reply answers the mail it replies to', () => {
  it('by email, the mail he replied to is read beside what waits', async () => {
    const read = await byEmail(async () => whatWaitsBesideTheMailTheyRepliedTo(TARGETS), LEAD_MAIL);
    console.log(`THE READER SEES\n${read}`);
    expect(read).toContain(TARGETS);
    expect(read).toContain(LEAD_MAIL);
  });
  it('on WhatsApp, what waits alone', async () => {
    expect(await onWhatsApp(async () => whatWaitsBesideTheMailTheyRepliedTo(TARGETS))).toBe(TARGETS);
  });
});
