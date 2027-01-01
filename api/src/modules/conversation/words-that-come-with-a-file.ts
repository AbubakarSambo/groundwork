/**
 * WORDS OF THEIRS THAT CAME WITH A FILE, KEPT AND READ BY THE ONE PATH (recording 22, National Assembly). Ngozi's WhatsApp caption "clerk just
 * share the sugar bill for the hearing, full text. pls go through it" was written as her turn straight into the check-in, and nothing asked for
 * it to be read: the read already under way held only her first message, and every page said her check-in was still being read, for good. A
 * typed answer is read once they go quiet (ConversationService.readTheOpenRoundSoon); a caption, a note on an upload and the words of a
 * forwarded mail are kept here, so they are read the same way and nothing is counted as owed that no read will take.
 */
export async function keepWhatTheySaid(
  prisma: { conversationTurn: { create: (args: any) => Promise<unknown> } },
  conversation: { readTheOpenRoundSoon?: (checkInId: string) => void } | null | undefined,
  checkInId: string,
  content: string,
  door: string,
  cameAt?: Date,
): Promise<void> {
  await prisma.conversationTurn.create({ data: { checkInId, role: 'PERSON' as any, content, door, ...(cameAt ? { createdAt: cameAt } : {}) } });
  try { conversation?.readTheOpenRoundSoon?.(checkInId); } catch { /* a read of the open round is never why their words are not kept */ }
}
