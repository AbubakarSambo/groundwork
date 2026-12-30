import { ExecutionContext } from '@nestjs/common';
import { defer, lastValueFrom } from 'rxjs';
import { HowThisRequestSignedIn, onlyAfterAProperSignIn } from '../../common/guards/an-email-button-opens-pages-only.guard';
import { askGroundwork, textOf } from './request-92-harness';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { A_STEP_WAITING_PROMPT } from './who-a-message-is-for';
import { PEOPLE_BY_ASKING_PROMPT } from './the-people-page-by-asking';
import { GUIDE_BY_KEY } from './what-the-assistant-can-do';

/**
 * THE PEOPLE PAGE AND A CHECK-IN'S REPORT, DONE BY ASKING, ON WHATSAPP (chat is king; channels month, run 6, after R6-20).
 *
 * Amani Otieno is the admin of Tumaini Water Services and runs "Department heads, weekly". Each thing below was answered "This is done in Groundwork
 * on the web" with the People page's steps. Now each is said back, and only his yes writes it, through the service the web page calls. The model
 * is a stand-in that reads each message as Gemini would; what is checked is what Amani reads and what each service was asked to do.
 */
const ROSTER = [
  { externalId: 'amani', displayName: 'Amani Otieno', linkedUserId: 'amani-u' },
  { externalId: 'halima', displayName: 'Halima Said', linkedUserId: 'halima-u' },
  { externalId: 'joseph', displayName: 'Joseph Kirui', linkedUserId: 'joseph-u' },
];
const HEADS = { id: 'g-heads', label: 'Department heads, weekly' };

const TEAM_LIST = 'Water team. Naledi Okoro, naledi@tumaini.test, Research associate, reports to Kofi Mensah. Kofi Mensah, kofi@tumaini.test, Engagement director, reports to Amani. Zuri Ade, zuri@tumaini.test, reports to Bola.';

const READ: Record<string, { guide: string; draft: any }> = {
  'Change my number to +254 711 200 099.': { guide: 'change_your_phone_number', draft: { phone: '+254 711 200 099' } },
  'Invite faith@tumaini.test and neema@tumaini.test to Groundwork.': { guide: 'invite_someone', draft: { emails: ['faith@tumaini.test', 'neema@tumaini.test'] } },
  'Make Halima an admin.': { guide: 'change_someones_role', draft: { person: 2, role: 'ADMIN' } },
  'Let Halima Said, Joseph Kirui and Bola Ade open check-ins.': { guide: 'change_someones_role', draft: { roleFor: [2, 3], notHere: ['Bola Ade'], role: 'LEAD' } },
  'Let anyone here add people.': { guide: 'who_can_join', draft: { whoMayAddPeople: 'ANYONE' } },
  'Send the report to my team without names.': { guide: 'share_a_report', draft: { checkIn: 1, withoutNames: true } },
  'Start a review of Joseph.': { guide: 'start_a_review', draft: { person: 3 } },
  [`Here is our team. ${TEAM_LIST}`]: { guide: 'invite_someone', draft: { toACheckIn: false, people: [
    { name: 'Naledi Okoro', email: 'naledi@tumaini.test', title: 'Research associate', team: 'Water team', manager: 'Kofi Mensah' },
    { name: 'Kofi Mensah', email: 'kofi@tumaini.test', title: 'Engagement director', team: 'Water', manager: 'Amani' },
    { name: 'Zuri Ade', email: 'zuri@tumaini.test', title: 'Chief wizard', team: 'Water', manager: 'Bola' },
    { name: 'Nobody Typed', email: 'made-up@tumaini.test' },
  ] } },
  'Change my number.': { guide: 'change_your_phone_number', draft: {} },
  'I want to stop using Groundwork.': { guide: 'stop_using_groundwork', draft: {} },
};

function amani(role = 'ADMIN', otherAdmins = 1) {
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (prompt === UNDERSTAND_PROMPT) { const r = READ[content.split('\n')[0]]; return r ? { kind: 'wants', guide: r.guide } : { kind: 'other' }; }
      if (prompt === A_STEP_WAITING_PROMPT) return { for: 'the_check_in' };
      if (prompt === PEOPLE_BY_ASKING_PROMPT) return READ[/Their message: (.*)$/.exec(content)?.[1] ?? '']?.draft ?? {};
      return null;
    }),
  };
  const h = askGroundwork({ userId: 'amani-u', role, displayName: 'Amani Otieno', engine, participants: [{ groundId: 'g-heads', partyType: 'INITIATOR' }] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => (!where?.state || r.state === where.state) && (!where?.id || r.id === where.id)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where }: any = {}) => kept.filter((r) => !where?.state || r.state === where.state));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async () => ({ count: 0 }));
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p-amani', externalId: 'amani', displayName: 'Amani Otieno', active: true, linkedUserId: 'amani-u', email: 'amani@tumaini.test', phone: '+254711200001' }));
  h.prisma.person.findMany = jest.fn(async () => ROSTER);
  h.prisma.ground.findMany = jest.fn(async () => [HEADS]);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Tumaini Water Services', guestsMayJoin: false, whoMayAddPeople: 'ANYONE', whatsappAddOnOn: true }));
  h.prisma.organizationMembership.findUnique = jest.fn(async () => ({ role }));
  h.prisma.organizationMembership.count = jest.fn(async ({ where }: any = {}) => (where?.role === 'ADMIN' ? otherAdmins : 4));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'amani' }, sessions: { value: [] } }) };
  const calls: any[] = [];
  const users = {
    update: jest.fn(async (...a: any[]) => { calls.push(['users.update', ...a]); return {}; }),
    theRoleTheyMayGive: jest.fn(async (_o: string, _u: string, r: string) => r),
    organisationName: jest.fn(async () => 'Tumaini Water Services'),
    inviteMany: jest.fn(async (...a: any[]) => { calls.push(['users.inviteMany', ...a]); return { summary: '2 people were invited.' }; }),
    setHowPeopleAreAdded: jest.fn(async (...a: any[]) => { calls.push(['users.setHowPeopleAreAdded', ...a]); return {}; }),
  };
  const auth = { updateProfile: jest.fn(async (...a: any[]) => { calls.push(['auth.updateProfile', ...a]); return { phoneNumber: '+254711200099' }; }) };
  const reviews = { startNow: jest.fn(async (...a: any[]) => { calls.push(['reviews.startNow', ...a]); return {}; }) };
  (h.service as any).moduleRef = { get: (cls: any) => ({ UsersService: users, AuthService: auth, ReviewsService: reviews } as any)[cls?.name] };
  (h.service as any).reports = { askToShare: jest.fn(async (...a: any[]) => { calls.push(['reports.askToShare', ...a]); return { sessionNumber: 2, state: 'SHARING' }; }) };
  const say = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', 'p-amani', m));
  return { say, calls, kept, users, prisma: h.prisma };
}

/* Changed 19 December 2026 (the 19 December demo run, F1.6): an invitation by asking goes as People sends it, signed by whoever asked and sending a held check-in invitation. */
describe('each is said back on WhatsApp, never pointed at the web, and only his yes writes it', () => {
  it.each([
    ['Change my number to +254 711 200 099.', 'I will change your WhatsApp number to +254 711 200 099, and Groundwork will write to you there. Shall I change it?', 'Your WhatsApp number is now +254 711 200 099.', ['auth.updateProfile', 'amani-u', { phoneNumber: '+254 711 200 099' }]],
    ['Invite faith@tumaini.test and neema@tumaini.test to Groundwork.', 'I will invite faith@tumaini.test and neema@tumaini.test to Tumaini Water Services, to take part. Each gets an email with a link to join. Shall I send the invitations?', '2 people were invited.', ['users.inviteMany', 'org-a', 'Tumaini Water Services', 'faith@tumaini.test\nneema@tumaini.test', false, 'MEMBER', null, true, { who: expect.any(Function), send: expect.any(Function) }, { userId: 'amani-u' }]],
    ['Make Halima an admin.', 'I will make Halima Said an admin. Shall I make this change?', 'Halima Said is now an admin.', ['users.update', 'halima-u', 'org-a', { role: 'ADMIN' }, 'amani-u']],
    ['Let anyone here add people.', 'From now on, anyone here can add people. Shall I make this change?', 'Done. From now on, anyone here can add people.', ['users.setHowPeopleAreAdded', 'org-a', 'amani-u', { guestsMayJoin: undefined, whoMayAddPeople: 'ANYONE' }]],
    ['Send the report to my team without names.', 'I will send this round\'s report of "Department heads, weekly" to everyone who answered and asked for it, without names. Shall I send it?', 'I am sharing the report of check-in 2 of "Department heads, weekly" now. It is not finished yet, and the check-in’s Report page will say when it is shared.', ['reports.askToShare', 'g-heads', 'amani-u', 'org-a', { as: 'ANONYMOUS' }]],
    ['Start a review of Joseph.', 'I will start a review of Joseph Kirui today, written first from their check-ins and their record. Shall I start it?', 'I have started a review of Joseph Kirui. It is written first from their check-ins and their record, and it waits for you to read and finish.', ['reviews.startNow', { userId: 'amani-u', organizationId: 'org-a' }, 'joseph']],
  ])('"%s"', async (asked, saidBack, done, call) => {
    const a = amani();
    const back = await a.say(asked);
    expect(back).toBe(saidBack);
    expect(back).not.toMatch(/on the web|Open People|Open Settings/);
    expect(a.calls).toEqual([]);
    expect(await a.say('Yes')).toBe(done);
    expect(a.calls).toEqual([call]);
  });

  it('everybody named is changed on one yes, and a name not here is said', async () => {
    const a = amani();
    expect(await a.say('Let Halima Said, Joseph Kirui and Bola Ade open check-ins.'))
      .toBe('I will make Halima Said and Joseph Kirui people who can open check-ins. I could not find a sign-in here for Bola Ade, so I have left that name out. Shall I make these changes?');
    expect(a.calls).toEqual([]);
    a.users.update.mockImplementationOnce(async () => { throw new Error('down'); });
    expect(await a.say('Yes')).toBe('Joseph Kirui is now somebody who can open check-ins. I could not change Halima Said. Something went wrong on our side.');
    expect(a.calls).toEqual([['users.update', 'joseph-u', 'org-a', { role: 'LEAD' }, 'amani-u']]);
  });

  /* A forwarded email signs in whoever opens its button first, so asking in words is no way round the page's own refusal. */
  it('from a button in an email, the writer\'s refusal is said, and he is told to sign in', async () => {
    const a = amani();
    await a.say('Make Halima an admin.');
    a.users.update.mockImplementationOnce(async () => { onlyAfterAProperSignIn(); return {}; });
    const request = { switchToHttp: () => ({ getRequest: () => ({ user: { signedInVia: 'email-button' } }) }) } as unknown as ExecutionContext;
    expect(await lastValueFrom(new HowThisRequestSignedIn().intercept(request, { handle: () => defer(() => a.say('Yes')) }))).toBe('I could not do that. You came in from a button in an email, so sign in first, then do this again. Nothing has changed.');
    expect(a.calls).toEqual([]);
  });

  it('a no changes nothing', async () => {
    const a = amani();
    await a.say('Make Halima an admin.');
    expect(await a.say('No')).toBe('All right. I have not changed anything.');
    expect(a.calls).toEqual([]);
  });

  it('what is missing is asked for in words he can say back, and nothing is said back yet', async () => {
    const a = amani();
    expect(await a.say('Change my number.')).toBe('Which number should it be? Write it with the country code, for example "Change my number to +254 712 345 678".');
  });
});

/* A PASTED TEAM LIST (the Busara brief, B1.3): only the addresses were kept, so the names, titles, teams and managers were lost. */
describe('a pasted team list is invited with each title, team and manager', () => {
  const listed = (role = 'ADMIN') => {
    const a = amani(role);
    const ids: Record<string, string> = { 'naledi@tumaini.test': 'u-n', 'kofi@tumaini.test': 'u-k', 'zuri@tumaini.test': 'u-z' };
    a.prisma.organizationMembership.findMany = jest.fn(async () => Object.entries(ids).map(([email, userId]) => ({ userId, user: { email } })));
    a.prisma.user.updateMany = jest.fn(async (x: any) => { a.calls.push(['title', x.where.id, x.data.jobTitle]); return { count: 1 }; });
    (a.users as any).setWhereTheySit = jest.fn(async (...x: any[]) => { a.calls.push(['sits', ...x.slice(1)]); return {}; });
    return a;
  };

  it('an admin reads each one said back, only as typed, and his yes keeps them', async () => {
    const a = listed();
    expect(await a.say(`Here is our team. ${TEAM_LIST}`)).toBe([
      'I will invite Naledi Okoro, Kofi Mensah and Zuri Ade to Tumaini Water Services, to take part. Each gets an email with a link to join.',
      'Naledi Okoro, Research associate, will be on the Water team and will report to Kofi Mensah.\nKofi Mensah, Engagement director, will be on the Water team and will report to Amani.\nZuri Ade will be on the Water team.',
      'I could not find Bola on your list or among your people, so I have left that manager out. You can tell me who they are afterwards.',
      'Shall I send the invitations?',
    ].join('\n\n'));
    expect(a.calls).toEqual([]);
    expect(await a.say('Yes')).toBe('2 people were invited. I have also kept the titles, teams and managers you gave.');
    expect(a.calls[0][3]).toBe('Naledi Okoro, naledi@tumaini.test\nKofi Mensah, kofi@tumaini.test\nZuri Ade, zuri@tumaini.test');
    expect(a.calls.slice(1)).toEqual([
      ['title', 'u-n', 'Research associate'], ['sits', 'u-n', { team: 'Water', reportsToUserId: 'u-k' }],
      ['title', 'u-k', 'Engagement director'], ['sits', 'u-k', { team: 'Water', reportsToUserId: 'amani-u' }],
      ['sits', 'u-z', { team: 'Water' }],
    ]);
  });

  it('somebody who may invite but is no admin arranges nobody, and is told so', async () => {
    const a = listed('LEAD');
    await a.say(`Here is our team. ${TEAM_LIST}`);
    expect(await a.say('Yes')).toBe('2 people were invited. Only an admin can set titles, teams and managers, so I have not set those.');
    expect(a.calls).toHaveLength(1);
  });
});

/*
 * THE ONLY ADMIN ASKS TO LEAVE (channels month, run 12, R12-3). Grace was told "make them an admin on the People page before you leave". Now she is
 * offered it in the chat, and who she names is said back and made an admin on her yes, while leaving waits for her to ask again.
 */
describe('the only admin who asks to leave is offered somebody made an admin in the chat, and it is done on her yes', () => {
  it('reads the offer, names Halima, and Halima is made an admin, and nobody has left', async () => {
    const a = amani('ADMIN', 0);
    const asked = await a.say('I want to stop using Groundwork.');
    expect(asked).toBe([
      /* Changed 27 December 2026 (Hafsah): the only admin cannot leave until somebody else is one, so nobody asks if she is sure. */
      'You are the only admin of Tumaini Water Services, so you cannot leave it yet.',
      "Once you leave, nobody there would be able to add people, change the organisation's settings or make somebody else an admin.",
      'Make somebody else an admin first, and then you can leave.',
      'If somebody should take over, tell me who, and I will make them an admin.',
    ].join(' '));
    expect(asked).not.toMatch(/People page|on the web/);
    expect(await a.say('Make Halima an admin.')).toBe('I will make Halima Said an admin. Shall I make this change?');
    expect(a.calls).toEqual([]);
    expect(await a.say('Yes')).toBe('Halima Said is now an admin.');
    expect(a.calls).toEqual([['users.update', 'halima-u', 'org-a', { role: 'ADMIN' }, 'amani-u']]);
    expect(a.kept.find((r) => r.kind === 'leave_groundwork')?.state).not.toBe('ACCEPTED');
  });
});

describe('the guide sends nobody to the web for what Ask does', () => {
  it.each(['change_your_phone_number', 'invite_someone', 'change_someones_role', 'who_can_join', 'share_a_report', 'start_a_review', 'add_to_a_check_in'])('%s has no web steps, and is done by telling me', (key) => {
    const g = GUIDE_BY_KEY.get(key)!;
    expect(g.onScreen).toBeUndefined();
    expect(g.doneByTellingMe).toBe(true);
  });
  it('adding a document or a rule to a check-in goes to the conversation that adds it', () => {
    expect(GUIDE_BY_KEY.get('add_to_a_check_in')!.lane).toBe('add_context');
  });
});
