/** The name of whoever an address belongs to, so a line about them is never sent to them. Null where nobody is found. */
export async function whoThisAddressIs(prisma: any, email: string): Promise<{ firstName: string | null; lastName: string | null } | null> {
  const address = String(email ?? '').trim();
  if (!address) return null;
  const at = { email: { equals: address, mode: 'insensitive' } };
  const read = async (q: any) => Promise.resolve(q).catch(() => null);
  const user: any = await read(prisma?.user?.findFirst?.({ where: at, select: { firstName: true, lastName: true } }));
  if (user?.firstName) return { firstName: user.firstName, lastName: user.lastName ?? null };
  /* Somebody invited for the first time may have only the name the lead gave them. */
  const row: any = await read(prisma?.groundParticipant?.findFirst?.({ where: { ...at, nameGiven: { not: null } }, select: { nameGiven: true } }));
  const [firstName, ...rest] = String(row?.nameGiven ?? '').trim().split(/\s+/);
  return firstName ? { firstName, lastName: rest.join(' ') || null } : null;
}
