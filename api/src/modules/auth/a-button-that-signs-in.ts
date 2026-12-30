import { randomBytes } from 'crypto';
import { TokenType } from '@prisma/client';
import { aPathInThisApp } from '../../common/a-path-in-this-app';
import { hashed } from './a-token-is-stored-as-its-hash';
import { expiresAtFor } from './how-long-a-link-lasts';

/**
 * THE BUTTON IN AN EMAIL SIGNS ITS READER IN AND OPENS ITS PAGE. Seven days, and only in the first browser that opens it: the
 * row keeps the hash of a random key that browser holds, so a forwarded email opens nothing for whoever it was sent to.
 * The start of the raw token is how the page knows this link from an ordinary sign-in link without asking.
 */
export const AN_EMAIL_BUTTON_STARTS = 'eb-';

/** A fresh link from the same button is sent at most this often. */
const BETWEEN_FRESH_LINKS_MS = 2 * 60 * 1000;

const mayBeSignedIn = (u: { isActive?: boolean; deletedAt?: Date | null } | null | undefined) => !!u && u.isActive !== false && !u.deletedAt;

/** The raw token for a button that opens `next`, or null where nobody signs in with that address. */
export async function aSignInLinkFor(prisma: any, a: { email: string; next: string; organizationId?: string | null }): Promise<string | null> {
  const email = (a.email ?? '').trim();
  if (!email) return null;
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, isActive: true, deletedAt: null }, select: { id: true } });
  if (!user) return null;
  const raw = AN_EMAIL_BUTTON_STARTS + randomBytes(32).toString('hex');
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id, token: hashed(raw), type: TokenType.EMAIL_BUTTON, next: aPathInThisApp(a.next),
      organizationId: a.organizationId ?? null, expiresAt: expiresAtFor('open a page from an email button'),
    },
  });
  return raw;
}

export type WhatAButtonOpens =
  /** Sign them in here. */
  | { kind: 'sign-in'; userId: string; organizationId: string | null; next: string }
  /** The same person is already signed in here. */
  | { kind: 'already-here'; organizationId: string | null; next: string }
  /** Somebody else is signed in here. Nothing has changed. */
  | { kind: 'somebody-else'; firstName: string | null }
  /** Opened first in another browser, or its seven days are over. */
  | { kind: 'not-here'; firstName: string | null }
  | { kind: 'unknown' };

/** What pressing the button does in this browser. Only 'sign-in' and 'already-here' keep the button for this browser. */
export async function whatAButtonOpens(prisma: any, a: { token: string; browserKey: string; signedInUserId?: string | null; switchPerson?: boolean }, now = new Date()): Promise<WhatAButtonOpens> {
  const row = await prisma.emailVerificationToken.findUnique({ where: { token: hashed(a.token) }, include: { user: { select: { id: true, firstName: true, isActive: true, deletedAt: true } } } });
  if (!row || row.type !== TokenType.EMAIL_BUTTON || !mayBeSignedIn(row.user)) return { kind: 'unknown' };
  const firstName = row.user.firstName?.trim() || null;
  const next = aPathInThisApp(row.next) ?? '/today';
  const key = hashed(a.browserKey);
  const live = row.expiresAt > now;
  const itsBrowser = !row.browserKeyHash || row.browserKeyHash === key;
  const themselves = a.signedInUserId === row.userId;

  if (!themselves) {
    if (!live || !itsBrowser) return { kind: 'not-here', firstName };
    if (a.signedInUserId && !a.switchPerson) return { kind: 'somebody-else', firstName };
  }
  /* One write decides which browser was first, so two that open it together cannot both have it. */
  const kept = live && itsBrowser
    ? await prisma.emailVerificationToken.updateMany({ where: { id: row.id, OR: [{ browserKeyHash: null }, { browserKeyHash: key }] }, data: { browserKeyHash: key } })
    : { count: 0 };
  if (themselves) return { kind: 'already-here', organizationId: row.organizationId, next };
  return kept.count ? { kind: 'sign-in', userId: row.userId, organizationId: row.organizationId, next } : { kind: 'not-here', firstName };
}

/** A fresh button for the same page, for the same person's inbox, or null where none is to be sent. */
export async function aFreshButtonFrom(prisma: any, token: string, now = new Date()): Promise<{ email: string; firstName: string; token: string } | null> {
  const row = await prisma.emailVerificationToken.findUnique({ where: { token: hashed(token) }, include: { user: { select: { email: true, firstName: true, isActive: true, deletedAt: true } } } });
  if (!row || row.type !== TokenType.EMAIL_BUTTON || !mayBeSignedIn(row.user)) return null;
  const asked = await prisma.emailVerificationToken.updateMany({
    where: { id: row.id, OR: [{ freshAskedAt: null }, { freshAskedAt: { lt: new Date(now.getTime() - BETWEEN_FRESH_LINKS_MS) } }] },
    data: { freshAskedAt: now },
  });
  if (!asked.count) return null;
  const raw = await aSignInLinkFor(prisma, { email: row.user.email, next: row.next ?? '/today', organizationId: row.organizationId });
  return raw ? { email: row.user.email, firstName: row.user.firstName ?? '', token: raw } : null;
}
