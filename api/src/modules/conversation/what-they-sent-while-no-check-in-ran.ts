import { whatYouSentThatNoCheckInHeld } from '../assistant/what-somebody-in-no-check-in-sends';

/**
 * WHAT THEY SENT WHILE NO CHECK-IN RAN FOR THEM, IN THEIR OWN CHECK-IN (channels month, run 12, R12-13). Juma wrote in his check-in "Last
 * week Mtwapa 6 routes done. This week Kisauni. Gate problem same, estate office not answering." and was asked "Was a sixth Mtwapa route
 * added?". The locked gate was the fourth time, and it was now holding up Kisauni, but every earlier time he had said it on WhatsApp while no
 * check-in was running, so the check-in never saw that "same" meant the same problem again. Those messages are on the record already, read by
 * Ask and by what is passed on (R11-22) through whatYouSentThatNoCheckInHeld; the check-in reads them there too, his own only, so the model
 * can weigh a problem that keeps coming back above a small difference in a figure. Empty when there is nothing.
 */
export async function whatTheySentWhileNoCheckInRan(prisma: any, a: { organizationId: string | null | undefined; userId: string | null | undefined }): Promise<string> {
  if (!a.organizationId || !a.userId) return '';
  const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId: a.organizationId, linkedUserId: a.userId }, select: { id: true } })).catch(() => null);
  const said = me?.id ? await whatYouSentThatNoCheckInHeld(prisma, a.organizationId, me.id).catch(() => null) : null;
  return said
    ? `WHAT THIS PERSON SENT EARLIER WHILE NO CHECK-IN WAS RUNNING FOR THEM, newest first, as they would be told it ("you" is them). Read what they say now against it: where they raise the same problem again, it has come back, and it counts for more than anything new and small.\n${said}`
    : '';
}
