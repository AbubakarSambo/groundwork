import { aWorldForMail } from './a-world-for-mail-to-the-assistant';

/**
 * WHAT IS PASSED ON IS ANSWERED FROM WHAT THEY SENT (channels month, run 11, R11-21), AS HALIMA READS IT BY EMAIL.
 *
 * Halima is on Tumaini's list and in no check-in that is running. She emailed this week's billing expenditure with its sheet, and read the
 * one fixed sentence everybody read, "Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.", whatever
 * they had sent. Who it goes to is still the fixed rule. The words she reads are now written by the model that already reads her email for
 * Amani, in the same call, from what she sent: it is told who has it, by name. With no model, the plain line is said.
 */
const org = { id: 'org-t', name: 'Tumaini Water Services', slug: 'tumaini' };
const b64 = (s: string) => Buffer.from(s).toString('base64');
const BILLING = { email_id: 'em-billing-1', subject: 'Billing expenditure', text: 'Hi,\n\nHere is the billing expenditure for this week. About 45,000 in total.\n\nHalima', attachments: [{ id: 'a1', filename: 'billing-week-2.csv', content_type: 'text/csv', content: b64('item,amount\nPaper,45000\n') }] };
const WRITTEN = 'Thank you for this week\'s billing expenditure of about 45,000 and the sheet with it. I have passed it to Amani Otieno.';

function tumaini(model?: (system: string, content: string, schema: any) => any) {
  return aWorldForMail({
    org,
    people: [
      { id: 'p-amani', organizationId: org.id, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', active: true, linkedUserId: 'u-amani' },
      { id: 'p-halima', organizationId: org.id, externalId: 'halima', displayName: 'Halima Said', givenName: 'Halima', email: 'halima@tumaini.test', active: true, linkedUserId: null, managerExternalId: 'amani' },
    ],
    users: [{ id: 'u-amani', organizationId: org.id, email: 'amani@tumaini.test', firstName: 'Amani', lastName: 'Otieno', role: 'ADMIN', deletedAt: null }],
    checkIns: [],
    model,
  });
}

describe('Halima emails her billing expenditure while in no check-in', () => {
  it('reads a reply written from what she sent, naming Amani, and the model was told who has it', async () => {
    const w = tumaini((_s, content, schema) => (schema?.name === 'what_an_outside_email_means'
      ? { forTheLead: 'Halima sent this week\'s billing expenditure, about 45,000.', somethingAtStake: false, aColleague: true, ...(content.includes('passed on to Amani Otieno') ? { passed_on: WRITTEN } : {}) }
      : null));
    await w.mail('Halima Said <halima@tumaini.test>', BILLING);
    const toHalima = w.sent.filter((m) => m.to === 'halima@tumaini.test').map((m) => m.text);
    console.log(`WHAT HALIMA READS\n${toHalima[0]}`);
    expect(toHalima).toEqual([`Hello Halima,\n\n${WRITTEN}`]);
    expect(w.sent.filter((m) => m.to === 'amani@tumaini.test')).toHaveLength(1);
  });

  it('with no model, she reads the plain line, and it still goes to Amani', async () => {
    const w = tumaini();
    await w.mail('Halima Said <halima@tumaini.test>', BILLING);
    expect(w.sent.filter((m) => m.to === 'halima@tumaini.test').map((m) => m.text)).toEqual(['Hello Halima,\n\nThank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.']);
    expect(w.sent.filter((m) => m.to === 'amani@tumaini.test')).toHaveLength(1);
  });
});
