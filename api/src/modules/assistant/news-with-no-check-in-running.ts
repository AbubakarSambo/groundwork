import { saidWithNoCheckInRunning } from './said-with-no-check-in-running';

/**
 * NEWS FROM A LEAD WHOSE CHECK-IN IS SET UP BUT NOT OPEN YET (channels month, run 12, R12-5).
 *
 * In his first week Amani wrote "Stop asking finance about the December close. It is finished." His Monday check-in was said back and waited
 * for his yes, and he read the fixed line "Thank you. You have no check-in running yet, so nobody is being asked about this.", because the
 * stop lane read running check-ins only. The set-up waiting on him is read through the one reader (aSayBackWaitingFor). What he said is kept
 * with it, in his words, so the check-in reads it when it opens, as it reads everything he said setting it up; and the model writes what he
 * reads from what he said and what that check-in will be. With no set-up waiting, the model says plainly that nothing is asking anybody.
 * Written by the one writer for somebody in no running check-in (said-with-no-check-in-running.ts, R12-17).
 */

/** What the model is told happens with it. */
export function whatHappensWithIt(setUp: string | null): string {
  return setUp
    ? `A check-in they asked you to set up has not opened yet, and waits for their yes. This is what it will be, as you said it back to them:\n${setUp}\nWhat they just told you is kept with that check-in, so once it opens it will not ask anybody about anything they have said is finished or should not be asked.`
    : 'They run no check-in yet and none is being set up, so nobody is being asked about this.';
}

/** Their words kept with the set-up that waits, as everything they said setting it up is kept (TheSetupSoFar.said). */
export async function keptWithTheSetUp(prisma: any, proposalId: string, words: string): Promise<void> {
  const row: any = await Promise.resolve(prisma.assistantProposal?.findFirst?.({ where: { id: proposalId }, select: { payload: true } })).catch(() => null);
  if (!row?.payload) return;
  const said = Array.isArray(row.payload.said) ? row.payload.said : [];
  await Promise.resolve(prisma.assistantProposal.update({ where: { id: proposalId }, data: { payload: { ...row.payload, said: [...said, { words, asked: null }] } } })).catch(() => undefined);
}

/** What they read, written by the one writer for somebody in no running check-in; the plain line only when the model call fails. */
export async function whatTheyAreToldOfNewsWithNoCheckInRunning(engine: any, message: string, setUp: string | null): Promise<string> {
  return saidWithNoCheckInRunning(engine, {
    happened: `They run their team's check-ins and told you something about the work, such as that something is finished or should no longer be asked about. ${whatHappensWithIt(setUp)}`,
    theirWords: message,
    fallback: setUp
      ? 'Thank you. Your check-in has not opened yet. I have kept what you said with it, so once it opens it will not ask about this.'
      : 'Thank you. You have no check-in running yet, so nobody is being asked about this.',
  });
}
