import { answerFromTheDocuments } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * ASK READS EVERY FILE IN THE CHECK-IN, HOWEVER IT CAME (N5: D-12-R11-01, 20-day run, retest 11, day 12).
 *
 * Mercy emailed the minutes of Friday's committee meeting into her open S3-12 check-in. They were stored and read (an OPEN document that
 * looks like a meeting record, so isConversation). Ask told Lilian, twice, that the minutes "did not arrive": its document blocks held only
 * the two bank letters, because Ask left out every document read as a conversation, and its list of the files each person sent had its own
 * narrower query. Who may open a file is the one rule, documentWhereFor, and nothing else.
 */
const MINUTES = {
  id: 'd-minutes', fileName: 'committee-minutes.txt', visibility: 'OPEN', isConversation: true,
  content: 'Minutes of the Chemka water committee, Friday 15 January 2027. Present: the chair, the treasurer and Mercy Jeptoo. Agreed: the transfer form goes to the sub-county finance officer for signature before Wednesday.',
  createdAt: new Date('2027-01-16T13:24:15Z'), participantId: 'p-mercy',
  holds: { called: 'minutes of the committee meeting', sentBy: { participantId: 'p-mercy', name: 'Mercy Jeptoo' }, sentOn: '2027-01-16T13:24:15Z' },
};
const LETTER = {
  id: 'd-letter', fileName: 'account-letter.txt', visibility: 'OPEN', isConversation: false,
  content: 'Letter from Cooperative Bank confirming the Chemka account is open.',
  createdAt: new Date('2027-01-15T21:00:01Z'), participantId: 'p-mercy',
  holds: { called: 'letter from Cooperative Bank', sentBy: { participantId: 'p-mercy', name: 'Mercy Jeptoo' }, sentOn: '2027-01-15T21:00:01Z' },
};

function department(): { prisma: any; fileQueries: any[] } {
  const fileQueries: any[] = [];
  /* As the database answers: a query that asks for no conversation gets none. */
  const answer = (where: any) => [LETTER, MINUTES].filter((d) => !JSON.stringify(where ?? {}).includes('"isConversation":false') || !d.isConversation);
  return {
    fileQueries,
    prisma: {
      organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
      ground: { findMany: jest.fn(async ({ where }: any) => (where?.NOT ? [] : [{ id: 'g-s312', label: 'S3-12 Chemka water handover', initiatorId: 'u-lilian', participants: [] }])) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-mercy', groundId: 'g-s312', userId: 'u-mercy', email: 'mercy@water.test', nameGiven: null }]) },
      user: { findMany: jest.fn(async () => [{ id: 'u-mercy', firstName: 'Mercy', lastName: 'Jeptoo' }]) },
      checkIn: { findMany: jest.fn(async () => []) },
      workItem: { findMany: jest.fn(async () => []) },
      itemEvidence: { findMany: jest.fn(async () => []) },
      groundDocument: { findMany: jest.fn(async ({ where, select }: any) => { if (!select || select.content) fileQueries.push(where); return answer(where); }) },
    },
  };
}

describe('Ask reads every file in the check-in, however it came (N5: D-12-R11-01)', () => {
  it('as Lilian, who runs S3-12: Mercy’s emailed minutes are read, named among the files she sent, and said as received', async () => {
    const { prisma, fileQueries } = department();
    const asked: string[] = [];
    /* The stand-in model says the minutes did not arrive unless it was given them, as the real one did. */
    const extract = jest.fn(async (_s: string, history: any[], tool: any) => {
      const content = String(history[0].content);
      asked.push(content);
      if (tool.name === 'which_to_open') return { open: [] };
      return content.includes('Agreed: the transfer form goes to the sub-county finance officer')
        ? { found: true, lead: 'Mercy Jeptoo sent the minutes of Friday’s committee meeting. They say the transfer form goes to the sub-county finance officer for signature before Wednesday.' }
        : { found: true, lead: 'Mercy Jeptoo said the minutes were attached, but those minutes did not arrive.' };
    });
    const reads = await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-lilian', question: 'Did Mercy send the committee minutes, and what do they say?' });
    const given = asked.join('\n');
    /* Changed for the 21 December demo run, F5.E6 and F2.7: each file is said as it stands in a sentence, with its "the" (aDocumentsParts' `said`). */
    expect(given).toContain('Files Mercy Jeptoo sent here, which keep any promise to send them: the letter from Cooperative Bank (Friday 15 January 2027); the minutes of the committee meeting (Saturday 16 January 2027).');
    /* Changed for the 21 December demo run, F5.E5: the heading says the day the file came in, never as a date of what it is about. */
    expect(given).toContain('DOCUMENT the minutes of the committee meeting, a file Mercy gave Groundwork on Saturday 16 January 2027, which is the day the file came in and not a date of what it is about:');
    expect(reads).toContain('Mercy Jeptoo sent the minutes of Friday’s committee meeting.');
    expect(reads).not.toMatch(/did not arrive|have not arrived/);
    /* Who may open each file is still documentWhereFor's: every query that reads what a file says carries its OPEN clause, never a rule of Ask's
       own. The account's list of files reads no words of them, and is cut for its reader by its own filter (theAccountForThisReader). */
    expect(fileQueries.length).toBeGreaterThan(0);
    for (const where of fileQueries) expect(JSON.stringify(where)).toContain('"visibility":"OPEN"');
  });
});
