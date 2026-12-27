/**
 * WHATSAPP IS ON FOR EVERY ORGANISATION WHILE THE PLATFORM HAS IT ON (Hafsah, 10 December 2026: WhatsApp is part of every
 * plan). There is no switch of an organisation's own any more, so the morning reminder, the reminder before a check-in opens,
 * the lead's daily summary and the rest ask only the platform's switch. Asked once for the whole list.
 */
export async function organisationsWhereWhatsAppIsOn(
  whatsapp: { isEnabled(): Promise<boolean> },
  organizationIds: string[],
): Promise<Set<string>> {
  const ids = [...new Set(organizationIds.filter(Boolean))];
  if (!ids.length) return new Set();
  if (!(await whatsapp.isEnabled().catch(() => false))) return new Set();
  return new Set(ids);
}
