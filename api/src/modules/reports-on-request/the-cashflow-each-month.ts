/**
 * THE CASHFLOW REPORT COMES EVERY MONTH, WITH NOBODY ASKING (the Busara brief, B4.5: "The CEO and finance get the monthly cashflow report"). It came
 * only to somebody who knew to ask. Whoever holds the chief executive or finance duty has one set up for them, as a report that comes again
 * (reports-on-request.service.ts), once their organisation has a payment expected or a request to spend on record.
 *
 * SET UP ONCE FOR A PERSON, EVER, so one they stop or change stays as they left it. Somebody who already has a monthly cashflow report of their own keeps
 * that one. When the duty passes to somebody else, theirs stops, because nobody else may read the organisation's money (readsTheOrganisationByDuty).
 */
import { thePaymentsExpected } from '../board/when-a-milestone-is-paid';
import { KEY } from '../engagement/a-message-sent-once';
import { anybodyHasAskedToSpend } from '../suites/a-request-to-spend-on-a-project';
import { DUTIES_ROW, readsTheOrganisationByDuty, type Duties } from '../suites/who-holds-each-duty';

export const THE_CASHFLOW_ASKED = 'Prepare my monthly cashflow report: the payments expected and when, the payments at risk, what was spent, and the likely deals.';
export const THE_CASHFLOW_IS = 'cashflow report';
/** Said at the end of the email, because they did not ask for it: why it came, and how to stop it. */
export const WHY_THE_CASHFLOW_CAME = 'I write this for you every month, because you look after finance or are the chief executive. To change it or stop it, tell me so in Ask or on WhatsApp.';

const itsKey = (organizationId: string, userId: string) => KEY(`cashflow-each-month.${organizationId}.${userId}`);

/** The people it is to be set up for now, each claimed as it is given, so two copies of the API never set up two. */
export async function whoseCashflowToSetUp(prisma: any, now: Date): Promise<{ organizationId: string; userId: string }[]> {
  const rows: any[] = (await Promise.resolve(prisma?.organizationSuite?.findMany?.({ where: { suite: DUTIES_ROW }, select: { organizationId: true, answers: true } })).catch(() => [])) ?? [];
  const out: { organizationId: string; userId: string }[] = [];
  for (const { organizationId, answers } of rows) {
    const duties = (answers ?? {}) as Duties;
    for (const userId of new Set([duties.chiefExecutive, duties.finance].filter((x): x is string => typeof x === 'string' && !!x))) {
      const key = itsKey(organizationId, userId);
      /* An unreadable record sets nothing up: it is read again in an hour. */
      const before = await Promise.resolve(prisma.platformSetting.findUnique({ where: { key } })).catch(() => true);
      if (before || !(await readsTheOrganisationByDuty(prisma, userId, organizationId)) || !(await thereIsMoneyToRead(prisma, organizationId, now))) continue;
      const theirs: any[] = (await Promise.resolve(prisma.reportOnRequest.findMany({ where: { organizationId, userId, status: 'scheduled' } })).catch(() => [])) ?? [];
      if (theirs.some((r) => r.outline?.every === 'month' && /cash\s?-?flow/i.test(`${r.outline?.about ?? ''} ${r.asked ?? ''}`))) continue;
      const claimed = await Promise.resolve(prisma.platformSetting.create({ data: { key, value: { at: now.toISOString() }, updatedBy: 'reports' } })).then(() => true, () => false);
      if (claimed) out.push({ organizationId, userId });
    }
  }
  return out;
}

/** The duty it comes to them for. The chief executive's own, where one person holds both. */
export async function whichDutyTheyHold(prisma: any, organizationId: string, userId: string): Promise<'finance' | 'chief executive'> {
  const row: any = await Promise.resolve(prisma?.organizationSuite?.findFirst?.({ where: { organizationId, suite: DUTIES_ROW }, select: { answers: true } })).catch(() => null);
  return (row?.answers as Duties | undefined)?.chiefExecutive === userId ? 'chief executive' : 'finance';
}

async function thereIsMoneyToRead(prisma: any, organizationId: string, now: Date): Promise<boolean> {
  if ((await Promise.resolve(thePaymentsExpected(prisma, organizationId, now)).catch(() => [])).length) return true;
  return anybodyHasAskedToSpend(prisma, organizationId);
}

/** Let go of, so it is set up again: it could not be kept, or the duty passed on and may come back. */
export async function theirCashflowMayBeSetUpAgain(prisma: any, who: { organizationId: string; userId: string }): Promise<void> {
  const key = itsKey(who.organizationId, who.userId);
  await Promise.resolve(prisma.platformSetting.delete({ where: { key } })).catch(() => undefined);
}
