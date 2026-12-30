/**
 * CAN THIS ORGANISATION'S PEOPLE BE REACHED ON WHATSAPP NOW (D-03-R3-01, 20-day run). Patrick was told Grace "will be invited by email and
 * on WhatsApp" while the door would have held it. One answer, read by the door and by everything that promises WhatsApp. WhatsApp is part of
 * every plan and of the free month, for a team of any size (Hafsah, 10 December 2026), so the plan's monthly limit is the only thing that
 * can say no. If the answer cannot be read, it reads as the door does when it cannot read it: the message would go.
 */
export type TheDoorsRule = { mayWeSend(organizationId: string, now?: Date): Promise<{ send: boolean }> };

export async function whatsAppReachesThem(prisma: any, organizationId: string | null | undefined, addOn?: TheDoorsRule | null): Promise<boolean> {
  if (!organizationId) return false;
  try {
    return (await (addOn ?? (await theDoorsRuleFor(prisma))).mayWeSend(organizationId)).send;
  } catch {
    return true;
  }
}

/**
 * The door's own rule, for a reader that has only the database (the email, the screens). Loaded when asked, not at start-up, because the
 * rule's service itself sends email, and the email reads this.
 */
async function theDoorsRuleFor(prisma: any): Promise<TheDoorsRule> {
  const [{ WhatsAppAddOnService }, { PricingService }] = await Promise.all([import('../billing/whatsapp-add-on.service'), import('../billing/pricing.service')]);
  return new WhatsAppAddOnService(prisma, new PricingService(prisma, undefined as any));
}
