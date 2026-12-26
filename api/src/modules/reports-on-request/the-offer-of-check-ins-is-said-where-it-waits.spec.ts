import { theReportOnWhatsApp, theOfferOfCheckIns } from './the-report-files';

/**
 * THE OFFER OF CHECK-INS FOR A REPORT'S GAPS IS SAID WHERE IT WAITS FOR HER ANSWER (20-day run, D-092), AS ACHIENG READS IT ON WHATSAPP.
 *
 * The offer waited for her yes after every report with gaps, but on WhatsApp she read only "Your report ... is ready", so her next WhatsApp
 * message was read against an offer she never saw. The WhatsApp line now carries the offer, and says how many gaps there are, since they are
 * not listed above it there.
 */
const REPORT: any = {
  title: 'Freight operations report, the last four weeks to 11 January 2027',
  gaps: [
    { gap: 'No written confirmation of the January Kenya transit slots.', who: 'Musa Kiprono', recordsNeeded: 'the shipping line confirmation', beforeFinal: true },
    { gap: 'No signed January quotes on file.', who: 'Thabo Ndlovu', recordsNeeded: 'the signed quotes', beforeFinal: true },
    { gap: 'A later question.', who: 'Wairimu Kamau', recordsNeeded: 'the clearance log', beforeFinal: false },
  ],
};
const WENT = { emailedTo: 'achieng@baraka-logistics.test', sentHere: ['docx', 'xlsx'] } as any;

describe('Achieng reads the offer on WhatsApp, where her yes is read against it', () => {
  it('says how many gaps there are and makes the offer, in full sentences, after where the files went', () => {
    const said = theReportOnWhatsApp(REPORT, ['docx', 'xlsx'] as any, WENT);
    console.log(`ACHIENG READS ON WHATSAPP\n${said}`);
    expect(said).toContain('I have kept this report, so you can ask me for it again at any time.\n\nThe report lists 2 gaps your team should close before the final version. If you want, I can set up check-ins to ask the people who can close them for the updates. Tell me who should be asked, or say yes and I will start with the people named in the report.');
    expect(said).not.toContain('named above');
  });

  it('says nothing about check-ins when the report has nothing to close, and the chat keeps its own words', () => {
    expect(theReportOnWhatsApp({ ...REPORT, gaps: [] }, ['docx'] as any, WENT)).not.toMatch(/check-ins/);
    expect(theOfferOfCheckIns(REPORT, true)).toBe('If you want, I can set up check-ins to ask the people who can close these gaps for the updates. Tell me who should be asked, or say yes and I will start with the people named above.');
  });
});
