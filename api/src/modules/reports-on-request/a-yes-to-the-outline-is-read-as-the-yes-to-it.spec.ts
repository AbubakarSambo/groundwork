import { whatTheReportWaitsOn, theOutlineSaid } from './the-report-on-request';
import { whatTheModelReads } from '../assistant/who-a-message-is-for';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';

/**
 * THE 21 DECEMBER DEMO RUN, F4.E6. Hajiya Fatima, on WhatsApp, asked "Send me the report for October to December." and was sent an outline
 * with four sections ending "If it looks right, say so and I will write the report." She wrote "Yes." and was answered about Ngozi's bills; the
 * report was never written and the request stayed at its outline. Two things fed the one reading of her "Yes.":
 *
 *  - what waited for her answer said only what she had asked for, never that an outline had been sent and waited for her yes;
 *  - the WhatsApp door said the outline by its own road and kept no turn in Ask, so "what was said just before" was the Ask answer before it,
 *    which had offered to tell her about the three bills.
 *
 * Now the report says what it waits on from its own row (whatTheReportWaitsOn), and every door keeps the outline with Ask's turns.
 */
const SECTIONS = ['Summary', 'National Assembly', 'Federal requests', 'Office stock'].map((heading) => ({ heading, sourceIds: ['s1'] })) as any[];
const OUTLINE = theOutlineSaid(SECTIONS, true);

describe('a yes to the outline is read as the yes to it (the 21 December demo run, F4.E6)', () => {
  it('the reading is told the outline is the question waiting, with the words she was asked', () => {
    const row = { status: 'outline', asked: 'Send me the report for October to December.', outline: { lastSent: OUTLINE } };
    const line = whatTheReportWaitsOn(row);
    const read = whatTheModelReads({ message: 'Yes.', channel: 'whatsapp', open: [], waiting: [{ for: 'document', what: line }] } as any, []);
    console.log(`WHAT THE READING OF HER "Yes." IS GIVEN\n${read}`);
    expect(read).toContain('Groundwork sent them the outline of the report they asked for ("Send me the report for October to December.") and waits for their answer to it.');
    /* Whole, though the reading keeps 400 characters of each line: the question is at the end of what was sent. */
    expect(read).toContain('If it looks right, say so and I will write the report."');
  });

  it('a long ask and a long outline still end with the question, within what the reading keeps', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ heading: `A section about the work of the office, number ${i + 1}`, sourceIds: ['s1'] })) as any[];
    const line = whatTheReportWaitsOn({ status: 'outline', asked: 'Write me the annual report for 2026 for the whole office: what we did, what is still outstanding, and the naira value we unlocked for the Group.', outline: { lastSent: theOutlineSaid(many, true) } });
    expect(line.length).toBeLessThanOrEqual(400);
    expect(line.endsWith('If it looks right, say so and I will write the report."')).toBe(true);
  });

  it('before an outline is sent, it waits for their documents or their go-ahead', () => {
    expect(whatTheReportWaitsOn({ status: 'gathering', asked: 'A report on the Federal requests for December.', outline: null }))
      .toBe('A report they asked for is being made, and waits for their documents or their go-ahead: A report on the Federal requests for December.');
  });

  it('the outline said on WhatsApp is kept with what Ask said, so her next message is read after it', async () => {
    const kept: any[] = [];
    const said: string[] = [];
    const service: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    Object.assign(service, {
      prisma: {},
      reportsOnRequest: { start: async () => ({ said: OUTLINE }) },
      assistant: { keepWhatAnotherDoorSaid: async (...a: any[]) => { kept.push(a); } },
    });
    const placed = await service.whereItGoesIfNotACheckIn({ is: 'document', checkInId: null } as any, { organizationId: 'org-halden', personId: 'p-fatima', userId: 'u-fatima', text: 'Send me the report for October to December.', say: async (t: string) => { said.push(t); }, from: '+2347000000311' });
    expect(placed).toBe(true);
    expect(said.join('\n')).toBe(OUTLINE);
    expect(kept).toEqual([['org-halden', 'p-fatima', 'Send me the report for October to December.', OUTLINE, 'report_on_request']]);
  });
});
