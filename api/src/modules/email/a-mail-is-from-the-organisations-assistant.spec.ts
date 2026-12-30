import { FROM_GROUNDWORK, theAssistantsNameInAnEmail, whoItIsFrom } from './whose-email-it-is';
import { theAssistantsAddress } from './the-assistants-address';
import { thePage } from './the-email-parts';

/*
 * What the reader's mail program shows as the sender (the 21 December demo run, round 6 group C item 2). An email about the team's work is from the
 * organisation's assistant, with that organisation's logo; an email about signing in, a plan or Groundwork itself is from Groundwork.
 * Changed 30 December 2026 (every email looks right): the sender, the logo and the reply address are decided together (whoItIsFrom), by the kind of
 * email. Where no organisation is known it is "Your assistant": it no longer falls back to "Groundwork".
 */
const THE = { configuredFrom: 'Groundwork <noreply@myground.work>', frontendUrl: 'https://app.test/', publicApiUrl: 'https://api.test/' };
const KIJANI = { id: 'org-kijani', name: 'Kijani Cooling', slug: 'kijani', logoKey: 'logo-kijani' };
const HALDEN = { id: 'org-halden', name: 'Halden (demo)', slug: 'halden', logoKey: 'logo-halden' };
const A_CHECK_IN = '11111111-aaaa', ANOTHER = '22222222-bbbb', A_SESSION = '33333333-cccc';

/* Rita belongs to both: her sign-in is at Kijani Cooling, and she is also asked in a check-in at Halden. */
const aRecord = (orgs: any[] = [KIJANI, HALDEN]): any => {
  const grounds: Record<string, string> = { [A_CHECK_IN]: 'org-kijani', [ANOTHER]: 'org-halden' };
  return {
    organization: { findFirst: jest.fn(async ({ where }: any) => orgs.find((o) => (where.id ? o.id === where.id : o.slug === where.slug)) ?? null) },
    ground: { findUnique: jest.fn(async ({ where }: any) => (grounds[where.id] ? { organizationId: grounds[where.id] } : null)) },
    groundParticipant: { findUnique: jest.fn(async ({ where }: any) => ({ 'p-kijani': { groundId: A_CHECK_IN }, 'p-halden': { groundId: ANOTHER } } as any)[where.id] ?? null) },
    checkIn: { findUnique: jest.fn(async ({ where }: any) => (where.id === A_SESSION ? { groundId: ANOTHER } : null)) },
    user: { findFirst: jest.fn(async ({ where }: any) => (where.email.equals === 'rita@x.test' ? { organizationId: 'org-kijani' } : null)) },
    person: { findFirst: jest.fn(async () => null) },
  };
};
const mail = (over: Partial<{ to: string; html: string; replyTo: string }> = {}) => ({ to: 'rita@x.test', html: '<p>Hello</p>', ...over });
const from = (m: ReturnType<typeof mail>, context?: any, sender = 'sendNudge', prisma = aRecord()) => whoItIsFrom(prisma, THE, m, context, sender);

describe('who an email is from, as the reader sees it', () => {
  it('about the team\'s work, it is the organisation\'s assistant, with its logo on top, and a reply reaches it', async () => {
    const w = await from(mail(), { kind: 'REMINDER', participantId: 'p-kijani' });
    expect(w.from).toBe('Ask Kijani Cooling <noreply@myground.work>');
    expect(w.top).toEqual({ from: 'organisation', name: 'Ask Kijani Cooling', logoUrl: 'https://api.test/api/v1/logos/logo-kijani.png' });
    expect(w.replyTo).toBe('assistant+kijani@myground.work');
  });

  it('leaves off the note in brackets after a name, and quotes a name a mail program would otherwise misread', async () => {
    expect((await from(mail({ replyTo: theAssistantsAddress({ slug: 'halden' }) }))).from).toBe('Ask Halden <noreply@myground.work>');
    expect((await from(mail(), undefined, 'sendNudge', aRecord([{ ...KIJANI, name: 'Kijani, Lagos' }]))).from).toBe('"Ask Kijani, Lagos" <noreply@myground.work>');
  });

  it('every one of Groundwork\'s own kinds stays "Groundwork", whoever it goes to, with Groundwork\'s mark and no organisation\'s name or logo', async () => {
    for (const kind of ['sendVerificationEmail', 'sendMagicLinkEmail', 'sendPasswordResetEmail', 'sendFreeMonthEndsSoon', 'sendSubscriptionConfirmed', 'sendTheDailyUsageSummary']) expect(FROM_GROUNDWORK.has(kind)).toBe(true);
    for (const kind of FROM_GROUNDWORK) {
      const w = await from(mail(), { kind: 'OTHER', organizationId: 'org-kijani' }, kind);
      expect(w.from).toBe('Groundwork <noreply@myground.work>');
      expect(w.top).toEqual({ from: 'groundwork', markUrl: 'https://app.test/groundwork-mark.png' });
      expect([w.organisation, w.replyTo]).toEqual([null, null]);
      expect(thePage('<p>Hello</p>', w.top)).not.toMatch(/Kijani|logo-/);
    }
  });

  it('somebody in two organisations reads each organisation\'s own name and logo, never the other\'s', async () => {
    const about: [any, ReturnType<typeof mail>][] = [
      [{ kind: 'REMINDER', participantId: 'p-halden' }, mail()],
      [{ kind: 'OTHER', groundId: ANOTHER }, mail()],
      [{ kind: 'OTHER', organizationId: 'org-halden' }, mail()],
      /* Nothing said beside the email: the check-in, or the session, its own button opens. */
      [undefined, mail({ html: `<a href="https://app.test/grounds/${ANOTHER}/board">Open</a>` })],
      [undefined, mail({ html: `<a href="https://app.test/checkin/${A_SESSION}">Check in</a>` })],
    ];
    for (const [context, m] of about) {
      const w = await from(m, context);
      expect(w.from).toBe('Ask Halden <noreply@myground.work>');
      expect(w.replyTo).toBe('assistant+halden@myground.work');
      const page = thePage(m.html, w.top);
      expect(page).toContain('logo-halden');
      expect(page).not.toMatch(/Kijani|logo-kijani/);
    }
    const hers = await from(mail(), { kind: 'OTHER', groundId: A_CHECK_IN });
    expect(hers.from).toBe('Ask Kijani Cooling <noreply@myground.work>');
    expect(thePage('<p>Hello</p>', hers.top)).not.toMatch(/Halden|logo-halden/);
    /* About neither, it is the one she signs in to. */
    expect((await from(mail())).from).toBe('Ask Kijani Cooling <noreply@myground.work>');
  });

  it('leaves out the marks a name was typed with by mistake', async () => {
    expect(theAssistantsNameInAnEmail('GW Admin+@')).toBe('Ask GW Admin');
    expect((await from(mail(), undefined, 'sendNudge', aRecord([{ ...KIJANI, name: 'GW Admin+@' }]))).from).toBe('Ask GW Admin <noreply@myground.work>');
  });

  it('with no real name yet it is "Your assistant"', async () => {
    for (const name of [null, '', '  ', '+@', 'My workspace', "Wanjiru's workspace"]) {
      expect((await from(mail(), undefined, 'sendNudge', aRecord([{ ...KIJANI, name }]))).from).toBe('Your assistant <noreply@myground.work>');
    }
  });

  it('a look-up that finds nothing or fails never says "Groundwork" as the sender, and never shows its mark', async () => {
    const down = () => { throw new Error('down'); };
    const failing: any = { organization: { findFirst: async () => down() }, ground: { findUnique: down }, groundParticipant: { findUnique: down }, user: { findFirst: down }, person: { findFirst: down }, checkIn: { findUnique: down } };
    for (const prisma of [failing, {}, null, aRecord([])]) {
      const w = await from(mail(), { kind: 'REMINDER', participantId: 'p-kijani' }, 'sendNudge', prisma);
      expect(w.from).toBe('Your assistant <noreply@myground.work>');
      expect(w.top).toEqual({ from: 'organisation', name: 'Your assistant', logoUrl: null });
      expect(w.replyTo).toBeNull();
    }
  });

  it('an organisation with no logo saved has its name alone', async () => {
    const w = await from(mail(), undefined, 'sendNudge', aRecord([{ ...KIJANI, logoKey: null }]));
    const page = thePage('<p>Hello</p>', w.top);
    expect(page).toContain('Ask Kijani Cooling');
    expect(page).not.toContain('<img');
  });

  it('the sending address never changes', async () => {
    const all = [await from(mail()), await from(mail(), { kind: 'OTHER', groundId: ANOTHER }), await from(mail(), undefined, 'sendMagicLinkEmail'), await from(mail(), undefined, 'sendNudge', aRecord([]))];
    for (const w of all) expect(w.from).toMatch(/ <noreply@myground\.work>$/);
    const bare = await whoItIsFrom(aRecord(), { ...THE, configuredFrom: 'noreply@myground.work' }, mail(), undefined, 'sendNudge');
    expect(bare.from).toBe('Ask Kijani Cooling <noreply@myground.work>');
  });
});
