import { addAnExecutive } from './onboard-an-executive';
import { aWelcomeThatKnowsHerOffice } from './her-welcome';
import { aWorldForOnboarding, addEbele, ORG } from './a-world-for-onboarding';
import { TEMPLATES, withinTheLimit } from '../whatsapp/a-message-outside-the-window';
import { theirReportIsTheYearEndDraft } from '../year-end/her-year-end-record';
import { whoIsTheReader } from '../outstanding/a-delegate-acts-for-a-principal';

/**
 * D-025 AND D-026 (20-day run, day 01): SOMEBODY SENIOR WHO DOES NOT SIGN IN IS ADDED, AND TOLD, ONLY WHAT THE ADMIN SAID.
 *
 * Lerato added Tausi Pottery's board member, from People and from Ask. Grace was made a lead, shown as signed in, given two standing jobs
 * nobody asked for, and emailed "government engagements ... your year-end report and presentation". On WhatsApp she was then offered what
 * people were working on, and told "Sorry, I don't have the details". The whole pattern is checked as each reader reads it: the admin's
 * sentence, the email and the WhatsApp message she receives, her role, her jobs, and her own first question.
 */
const addFaith = (w: ReturnType<typeof aWorldForOnboarding>, over: Record<string, unknown> = {}) => ({
  organizationId: ORG, byUserId: 'u-grace', firstName: 'Faith', lastName: 'Njambi', email: 'faith.njambi@mailbox.test', whatsappNumber: '+254722500170',
  /* What billing says the plan includes: no limit here (group C third review: not given, she would be held for a seat). */
  role: 'board member', permissions: { messaging: true }, now: w.now, seatsIncluded: null, ...over,
});

describe('a board member added with nothing else asked for', () => {
  it('takes part and is never a lead, and no standing job is started for her', async () => {
    const w = aWorldForOnboarding();
    w.settings.whatsapp = 'accept';
    const r = await addAnExecutive(w.prisma, w.ports, addFaith(w));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(w.t.user.rows.find((u: any) => u.id === r.principalUserId).role).toBe('MEMBER');
    expect(w.t.organizationMembership.rows.find((m: any) => m.userId === r.principalUserId).role).toBe('MEMBER');
    expect(w.t.persistentJob.rows.filter((j: any) => j.principalUserId === r.principalUserId)).toEqual([]);
    expect(await theirReportIsTheYearEndDraft(w.prisma, ORG, r.principalUserId)).toBe(false);
  });

  it('the admin reads only what was done', async () => {
    const w = aWorldForOnboarding();
    w.settings.whatsapp = 'accept';
    const r = await addAnExecutive(w.prisma, w.ports, addFaith(w));
    expect(r.said).toBe('I have added Faith. Faith does not need to register or sign in to anything. The email introduction has been sent. The WhatsApp introduction has been sent.');
    expect(r.said).not.toMatch(/standing job|approval for/);
  });

  it('her email and her WhatsApp message say who added her, as what, and nothing the record does not hold', async () => {
    const w = aWorldForOnboarding();
    w.settings.whatsapp = 'accept';
    await addAnExecutive(w.prisma, w.ports, addFaith(w));
    const mail = w.sent.find((s) => s.channel === 'email' && s.to === 'faith.njambi@mailbox.test')!;
    const wa = w.sent.find((s) => s.channel === 'whatsapp' && s.to === '+254722500170')!;
    // eslint-disable-next-line no-console
    console.log(`EMAIL\nSubject: ${mail.subject}\n${mail.text}\n\nWHATSAPP\n${wa.text}`);
    /* Email wording changed 30 December 2026: the same facts, as the emails were designed. WhatsApp is unchanged. */
    expect(mail.subject).toBe('Grace has set me up to help you');
    expect(mail.text).toBe([
      'Hello Faith',
      'Grace at Halden Abuja Office has set me up to help you. You were added as a board member.',
      'You don’t need to sign up or sign in. To ask me something or send me something, reply to this email or write to me on WhatsApp.',
    ].join('\n\n'));
    expect(wa.text).toBe([
      'Hello Faith. Grace Njeri has added you to Groundwork for Halden Abuja Office, as a board member.',
      'You do not need to sign up or sign in to anything. You can write to me here whenever you want to ask me something or send me something.',
    ].join('\n\n'));
    for (const t of [mail.text, wa.text]) expect(t).not.toMatch(/government|year-end|presentation|report|outstanding|office’s work/i);
    expect(withinTheLimit(TEMPLATES['first-contact'].body, ['Halden Abuja Office', wa.text.replace(/\s+/g, ' ')])[1]).toBe(wa.text.replace(/\s+/g, ' '));
  });

  it('the admin\'s own words are quoted as written, and nothing is added to them', async () => {
    const w = aWorldForOnboarding();
    await addAnExecutive(w.prisma, w.ports, addFaith(w, { brief: 'Keep her up to date with the studio\'s orders.' }));
    const mail = w.sent.find((s) => s.channel === 'email')!;
    expect(mail.text).toContain('“Keep her up to date with the studio\'s orders.”\nGrace');
  });

  it('asked "What is this about?", she is told who added her and what she can do, and offered nothing she cannot get', async () => {
    const w = aWorldForOnboarding();
    const r = await addAnExecutive(w.prisma, w.ports, addFaith(w));
    if (!r.ok) throw new Error(r.said);
    const said = (await aWelcomeThatKnowsHerOffice(w.prisma, { organizationId: ORG, userId: r.principalUserId }))!;
    // eslint-disable-next-line no-console
    console.log(said);
    expect(said).toMatch(/^Hello, Faith\. I am the assistant Grace set up for you at Halden Abuja Office on \d{1,2} [A-Z][a-z]+\./);
    expect(said).toMatch(/\. You can reach me by email or on WhatsApp without signing in to anything, and ask me something or send me something at any time\.$/);
    expect(said).not.toMatch(/pieces of work|year-end|write to them for you|Forward me|what people are working on|the office/);
  });
});

describe('a senior person whose administrator asked for her year-end work', () => {
  it('is given both standing jobs and the customer\'s own introductions, as before', async () => {
    const w = aWorldForOnboarding();
    const r = await addAnExecutive(w.prisma, w.ports, addEbele(w));
    if (!r.ok) throw new Error(r.said);
    expect(w.t.persistentJob.rows.map((j: any) => j.kind).sort()).toEqual(['annual_report', 'outstanding_register']);
    expect(w.t.organizationMembership.rows.find((m: any) => m.userId === r.principalUserId).role).toBe('MEMBER');
    expect(r.said).toContain('I have started the two standing jobs');
    expect(w.sent.find((s) => s.channel === 'email')!.text).toContain('year-end report and presentation');
  });

  it('taking part rather than leading, she still reads her own year-end work and may name somebody to act for her', async () => {
    const w = aWorldForOnboarding();
    const r = await addAnExecutive(w.prisma, w.ports, addEbele(w));
    if (!r.ok) throw new Error(r.said);
    expect(await whoIsTheReader(w.prisma, ORG, r.principalUserId)).toEqual({ kind: 'own', principalUserId: r.principalUserId });
    expect(await theirReportIsTheYearEndDraft(w.prisma, ORG, r.principalUserId)).toBe(true);
  });
});
