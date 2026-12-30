import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { AComplaintIsToldListener } from './a-complaint-is-told.listener';
import { THE_ASSESSMENT_KIND } from './the-assessment';

/**
 * A COMPLAINT IS MAILED ONCE, HOWEVER OFTEN THE CONVERSATION IS READ (R7-1 follow-up; Hafsah's standard: no change to the notification cadence).
 *
 * Joyce finished her check-in, then wrote three more answers in the same session, opened again. Each answer is read into the record when
 * it is said, so the conversation's assessment is written again after each one, and the read words her complaint a little differently each
 * time. The complaint mail was keyed on the mail's words, so each read mailed Amina again. Now each complaint claims its own key in the one
 * outbox (the check-in and the message it was first said in, with no day), and Amina reads it once. A new complaint, said later, still goes.
 */
const assessment = (items: { what: string; from: number[] }[]) => ({
  kind: THE_ASSESSMENT_KIND, version: 1,
  keptFromTheLead: {
    items: items.map((i, n) => ({ id: `k${n}`, words: 'Daniel shouts at me in front of customers.', from: i.from, whoMaySee: 'the person and who hears a complaint', saidWordForWord: true, readAs: 'aboutTheLead', what: i.what })),
    messages: [...new Set(items.flatMap((i) => i.from))],
  },
});

function amina() {
  let report: any = null;
  const claims = new Set<string>();
  const prisma: any = {
    checkIn: { findUnique: jest.fn(async () => ({
      sessionReport: report, completedAt: new Date('2026-11-03T08:10:00Z'),
      participant: { userId: 'u-joyce', nameGiven: null, user: { firstName: 'Joyce', lastName: 'Mwangi' } },
      ground: { label: 'Sales team', initiatorId: 'u-daniel', organizationId: 'org', initiator: { firstName: 'Daniel', lastName: 'Otieno' }, organization: { name: 'Baridi Appliances' } },
    })) },
    organizationSuite: { findUnique: jest.fn(() => ({ catch: () => Promise.resolve({ answers: { hr: 'u-daniel' } }) })) },
    organizationMembership: { findMany: jest.fn(async () => [{ userId: 'u-daniel' }, { userId: 'u-amina' }]) },
    user: { findMany: jest.fn(async ({ where }: any) => [{ id: 'u-amina', firstName: 'Amina', lastName: 'Yusuf', email: 'amina@baridi.test' }].filter((u) => where.id.in.includes(u.id))) },
    outboxClaim: {
      /* Updated 15 December 2026 (group C eighth review): a claim is one insert that skips a key already held (ON CONFLICT DO NOTHING), as the database does it. */
      createMany: jest.fn(async ({ data }: any) => { if (claims.has(data[0].key)) return { count: 0 }; claims.add(data[0].key); return { count: 1 }; }),
      deleteMany: jest.fn(async ({ where }: any) => { claims.delete(where.key); return { count: 1 }; }),
      /* The listener now reads a mark before it sends and writes it only after the send went (R7-16, second try; R7-17), so a mail that
         never went is never marked and is told at the next read. Reading needs findUnique, which the real OutboxClaim table has; without
         it the outbox cannot be read, and the listener sends rather than risk losing the complaint. Added here for that reason only. */
      findUnique: jest.fn(async ({ where }: any) => (claims.has(where.key) ? { key: where.key, createdAt: new Date() } : null)),
    },
  };
  const mails: string[][] = [];
  const email: any = { sendAnAppealOrAComplaint: jest.fn(async (_to: string, mail: { subject: string; html: string }) => { mails.push(theLinesOf(mail)); return { sent: true }; }) };
  const listener = new AComplaintIsToldListener(prisma, email, undefined);
  const readAgain = (a: any) => { report = a; return listener.onAssessmentReady({ checkInId: 'ci-j', groundId: 'g', participantId: 'p-joyce', sessionNumber: 1, howItEnded: 'finished by the person' }); };
  return { readAgain, mails, email };
}

describe('a complaint in a session opened again, read after each of three answers', () => {
  it('Amina is mailed once, and a new complaint said later is mailed once more, with only itself', async () => {
    const { readAgain, mails } = amina();
    await readAgain(assessment([{ what: 'Daniel shouts at her in front of customers.', from: [2] }]));
    await readAgain(assessment([{ what: 'Daniel raises his voice at her in front of customers.', from: [2] }]));
    await readAgain(assessment([{ what: 'Daniel shouts at her when customers are there.', from: [2, 4] }]));
    await readAgain(assessment([{ what: 'Daniel shouts at her in front of customers.', from: [2] }]));
    console.log(`WHAT AMINA READS\n${mails.map((m) => m.join('\n')).join('\n---\n')}`);
    expect(mails).toHaveLength(1);
    expect(mails[0]).toContain('Daniel shouts at her in front of customers.');

    await readAgain(assessment([
      { what: 'Daniel shouts at her in front of customers.', from: [2] },
      { what: 'Daniel took her name off the Westgate deal she closed.', from: [6] },
    ]));
    expect(mails).toHaveLength(2);
    expect(mails[1]).toContain('Daniel took her name off the Westgate deal she closed.');
    expect(mails[1].join(' ')).not.toContain('shouts');
  });

  it('a mail the service could not send gives its key back, so the next read tells her', async () => {
    const { readAgain, mails, email } = amina();
    email.sendAnAppealOrAComplaint.mockImplementationOnce(async () => ({ sent: false }));
    await readAgain(assessment([{ what: 'Daniel shouts at her in front of customers.', from: [2] }]));
    await readAgain(assessment([{ what: 'Daniel shouts at her in front of customers.', from: [2] }]));
    expect(email.sendAnAppealOrAComplaint).toHaveBeenCalledTimes(2);
    expect(mails).toHaveLength(1);
  });
});
