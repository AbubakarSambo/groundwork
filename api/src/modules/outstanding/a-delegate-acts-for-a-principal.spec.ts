import { anOrganisationForAnExecutive, ORG } from './an-organisation-for-an-executive';
import { forThePrincipal, grantADelegate, readWhoItIsAbout, revokeADelegate, whatMyDelegatesDid, whoIsTheReader } from './a-delegate-acts-for-a-principal';
import { buildTheRegister } from './the-outstanding-register';
import { whatIsOutstandingSaid } from './the-register-in-plain-words';
import { route } from '../assistant/the-router-is-deterministic';

const NOW = new Date('2026-11-10T09:00:00Z');
beforeEach(() => {
  /* Only the date is held still: the conversation itself runs on real promises. */
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

const QUESTIONS = ['What is outstanding?', 'What needs my decision?', 'Which items can the team close this week?'];

/*
 * CHANGED 1 December 2026 (Halden round 3, group 5): the three register lanes (what_is_outstanding, what_needs_my_decision, what_can_the_team_close)
 * are gone. A question is answered on Ask's one road, and the register reaches the model as the 'WHAT IS OUTSTANDING AND WAITING FOR A DECISION'
 * block, built for the person it belongs to, or for the one person a delegate acts for, with what the delegate read written down for her. The
 * stand-in model gives no reading of the message (so the rules still place a delegate's grant and its yes) and answers questions with the first
 * line of the register block; `given` keeps what it was handed, which is what the privacy checks read.
 */
function withAStandInModel(o: { assistant: any }) {
  const given: string[] = [];
  (o.assistant as any).engine.extract = jest.fn(async (_s: string, history: any[], tool: any) => {
    if (tool?.name === 'is_it_theirs_to_hear') return { notTheirs: false };
    if (tool?.name !== 'answer_from_the_documents') return null;
    const content = String(history[0].content);
    given.push(content);
    const register = theBlock(content, 'WHAT IS OUTSTANDING AND WAITING FOR A DECISION');
    const first = register?.split('\n').find((l) => l.trim()) ?? '';
    return first ? { found: true, lead: first } : { found: false, lead: '', whyNot: 'There is no list of what is outstanding for you to read.' };
  });
  return { given, register: () => theBlock(given[given.length - 1] ?? '', 'WHAT IS OUTSTANDING AND WAITING FOR A DECISION') };
}
function theBlock(content: string, name: string): string | null {
  const after = content.split(`DOCUMENT "${name}":\n`)[1];
  return after ? (/"""\n([\s\S]*?)\n"""/.exec(after)?.[1] ?? null) : null;
}

describe('naming somebody to act for you is done by talking, said back first, and written only on a yes', () => {
  it('the whole conversation, as Ebele reads it', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    const back = await o.says('u-ebele', 'My EA is Amina Yusuf, Amina can do things for me.');
    expect(back).toBe('I will let Amina Yusuf act for you. Amina Yusuf will be able to read what is outstanding and what needs your decision, and nothing that you could not read yourself. Amina Yusuf can prepare and change things for you, but cannot approve anything for you, because only your own word approves. Amina Yusuf receives the final version of your year-end report only if you name Amina Yusuf to receive it. Everything Amina Yusuf does will be written down as "Amina Yusuf for Ebele". You never have to sign in, and you can end this by telling me. Shall I do that?');
    expect(o.tables.delegate.rows).toHaveLength(0);

    expect(await o.says('u-ebele', 'yes')).toBe('Done. Amina Yusuf can now act for you. Amina Yusuf can prepare and change things for you, but cannot approve anything for you, because only your own word approves. Amina Yusuf receives the final version of your year-end report only if you name Amina Yusuf to receive it. To end it, tell me that Amina Yusuf can no longer act for you.');
    expect(o.tables.delegate.rows).toHaveLength(1);
    expect(o.tables.delegate.rows[0]).toMatchObject({ principalUserId: 'u-ebele', delegateEmail: 'amina@example.com', createdVia: 'chat', revokedAt: null });
    /* Changed 22 November 2026 (release test of 21 November, Ask #71): asking Ask, or letting somebody act for you, never makes the two standing jobs. Only an admin adding a senior person does (executive-onboarding/onboard-an-executive.ts), so a lead who names an assistant is never sent a year-end report. */
    expect(o.tables.persistentJob.rows).toEqual([]);
  });

  it('a no leaves everything as it was', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    await o.says('u-ebele', 'my executive assistant is Amina Yusuf');
    expect(await o.says('u-ebele', 'no')).toBe('I have left it as it was. Nobody was given the right to act for you.');
    expect(o.tables.delegate.rows).toHaveLength(0);
  });

  it('taking it back is the same: said back, and written only on a yes', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    await o.says('u-ebele', 'my EA is Amina Yusuf');
    await o.says('u-ebele', 'yes');
    expect(await o.says('u-ebele', 'Amina can no longer act for me')).toBe('I will stop Amina Yusuf acting for you. From then on Amina Yusuf cannot read or do anything for you. What Amina Yusuf did before stays on the record. Shall I do that?');
    expect(o.tables.delegate.rows[0].revokedAt).toBeNull();
    expect(await o.says('u-ebele', 'yes')).toBe('Done. Amina Yusuf can no longer act for you. What Amina Yusuf did before is still on the record.');
    expect(o.tables.delegate.rows[0].revokedAt).toBeInstanceOf(Date);
  });

  it('only somebody with a standing of their own can give it, and a delegate cannot pass it on', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    const notYours = 'Only a lead or an administrator can name somebody to act for them. Ask the person you work for to tell me who should act for them.';
    expect(await o.says('u-ibrahim', 'my EA is Amina Yusuf')).toBe(notYours);
    await o.says('u-ebele', 'my EA is Amina Yusuf');
    await o.says('u-ebele', 'yes');
    expect(await o.says('u-amina', 'my EA is Ibrahim Sule')).toBe(notYours);
    expect(o.tables.delegate.rows).toHaveLength(1);
  });

  it('asks who, when the name is not on the list, and which, when two match', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    expect(await o.says('u-ebele', 'my EA is Zainab Lawal')).toBe('I cannot find Zainab Lawal on your People list. If you give me their email address I will use that.');
    expect(await o.says('u-ebele', 'my EA is amina@example.com')).toContain('I will let Amina Yusuf act for you.');
    expect(readWhoItIsAbout('my EA is Amina Yusuf, Amina can do things for me.')).toEqual({ name: 'Amina Yusuf', email: null });
    expect(readWhoItIsAbout('Amina can no longer act for me')).toEqual({ name: 'Amina', email: null });
  });

  it('is routed ahead of the to-do and commitment lanes, stopping before starting', () => {
    expect(route('My EA is Amina Yusuf, Amina can do things for me.').lane).toBe('set_up_a_delegate');
    expect(route('Amina can no longer act for me').lane).toBe('stop_a_delegate');
    expect(route('remind me to call my assistant').lane).toBe('add_a_to_do');
  });
});

describe('what a delegate reads is what the principal could read, and never more', () => {
  async function withAmina() {
    const o = anOrganisationForAnExecutive(NOW);
    await o.says('u-ebele', 'my EA is Amina Yusuf');
    await o.says('u-ebele', 'yes');
    return { ...o, model: withAStandInModel(o) };
  }

  it('Amina is given Ebele’s register, with her name where "you" would be, and reads the answer made from it', async () => {
    const o = await withAmina();
    for (const q of QUESTIONS) {
      const said = await o.says('u-amina', q);
      const register = o.model.register()!;
      /* Whose matters these are is said, so Amina is never answered as if they were hers. */
      expect(register).toContain('Ebele');
      expect(register).not.toMatch(/\bYou have it\b/);
      expect(register).toContain('Get the ministry’s reply on the budget. Amina Yusuf has it, and it has been waiting on the ministry since Monday 2 November.');
      expect(register).toContain('Circulate the committee minutes.');
      expect(register).toContain('Chase the audit letter.');
      expect(said).toContain(register.split('\n').find((l) => l.trim())!.trim());
    }
    expect(o.model.given.join('\n')).not.toMatch(/retirement|severance/i);
  });

  it('is never given Ebele’s private to-do list, nor another lead’s check-in, for any of the three questions', async () => {
    const o = await withAmina();
    for (const q of QUESTIONS) {
      const forEbele = await o.says('u-ebele', q);
      const ebeleGiven = o.model.given[o.model.given.length - 1];
      const forAmina = await o.says('u-amina', q);
      const aminaGiven = o.model.given[o.model.given.length - 1];
      for (const text of [forAmina, aminaGiven]) {
        expect(text).not.toMatch(/retirement/i);
        expect(text).not.toMatch(/severance/i);
      }
      for (const text of [forEbele, ebeleGiven]) expect(text).not.toMatch(/severance/i);
    }
    /* Her own list is hers to read. */
    await o.says('u-ebele', 'What is outstanding?');
    expect(o.model.register()).toContain('Think about my own retirement date.');
  });

  /*
   * Changed on 22 November 2026, by Hafsah's decision ("great do you recommendation"): what Ebele or her assistant forwards is read into
   * Ebele's own list, and only she and her assistant see it. So the delegate's register now asks her list for the forwarded items only, in
   * the query itself, and still never reads the rest of her list. Before, it asked her list for nothing at all (spy not called).
   */
  it('the register is built for a delegate without her private list at all, not with it taken out afterwards: only what was forwarded is asked for', async () => {
    const o = await withAmina();
    await o.prisma.todo.create({ data: { id: 't-forwarded', organizationId: ORG, personExternalId: 'p-ebele', text: 'Reply to the Ministry on the Kano visit', dueSaid: null, dueAt: null, state: 'OPEN', source: 'forward', createdAt: NOW, doneAt: null } });
    const spy = jest.spyOn(o.prisma.todo, 'findMany');
    const reg = await buildTheRegister(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', now: NOW, forADelegate: true });
    for (const [args] of spy.mock.calls as any[]) expect(args.where.source).toBe('forward');
    expect(reg.rows.flatMap((r) => r.sources.filter((s) => s.kind === 'todo').map((s) => s.id))).toEqual(['t-forwarded']);
    expect(whatIsOutstandingSaid(reg, { forName: 'Ebele', now: NOW })).not.toContain('retirement');
    expect(whatIsOutstandingSaid(reg, { forName: 'Ebele', now: NOW })).toContain('Reply to the Ministry on the Kano visit');
  });

  it('a delegate of Ebele is given nothing of what Tunde runs, even when asking by his name: only Ebele’s register', async () => {
    const o = await withAmina();
    const said = await o.says('u-amina', 'What is outstanding for Tunde?');
    for (const text of [said, ...o.model.given]) expect(text).not.toMatch(/severance/i);
    /* The register given is Ebele's own. */
    expect(o.model.register()).toContain('Circulate the committee minutes.');
  });

  it('a person who was never named is given nothing of the register', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    const model = withAStandInModel(o);
    const said = await o.says('u-ibrahim', 'Which items can the team close this week?');
    expect(model.register()).toBeNull();
    /* CHANGED 1 December 2026 (Halden round 3, group 5): Ibrahim is now given what he himself said he would do ("circulate the committee minutes" is
       his own promise, gp-ibrahim), as "what is due" says it to him. Nothing of Ebele's register is: not the audit letter, the ministry or her retirement. */
    for (const text of [said, ...model.given]) expect(text).not.toMatch(/audit letter|ministry|retirement|WHAT IS OUTSTANDING AND WAITING FOR A DECISION/i);
    expect(await whoIsTheReader(o.prisma, ORG, 'u-ibrahim')).toEqual({ kind: 'nobody' });
  });

  it('a revoked delegate loses everything on the next question', async () => {
    const o = await withAmina();
    await o.says('u-amina', 'Which items can the team close this week?');
    expect(o.model.register()).toContain('Circulate the committee minutes.');
    await o.says('u-ebele', 'Amina can no longer act for me');
    await o.says('u-ebele', 'yes');
    expect(await whoIsTheReader(o.prisma, ORG, 'u-amina')).toEqual({ kind: 'nobody' });
    for (const q of ['Which items can the team close this week?', 'What is outstanding?']) {
      const said = await o.says('u-amina', q);
      expect(o.model.register()).toBeNull();
      /* Her own check-in's record is still hers to read; Ebele's register is not, and nothing of it is said. */
      expect(said).not.toMatch(/committee minutes|audit letter|ministry/i);
      expect(o.model.given[o.model.given.length - 1]).not.toMatch(/committee minutes|audit letter/i);
    }
  });

  it('a grant by an administrator works the same, and is marked as the administrator’s', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    await grantADelegate(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', delegateEmail: 'AMINA@example.com', delegateName: 'Amina Yusuf', via: 'admin' });
    expect(o.tables.delegate.rows[0]).toMatchObject({ createdVia: 'admin', delegateEmail: 'amina@example.com' });
    expect(await whoIsTheReader(o.prisma, ORG, 'u-amina')).toMatchObject({ kind: 'delegate', principalUserId: 'u-ebele', principalFirstName: 'Ebele' });
    expect(await revokeADelegate(o.prisma, { organizationId: ORG, principalUserId: 'u-ebele', delegateEmail: 'amina@example.com', via: 'admin' })).toBe(1);
    expect(await whoIsTheReader(o.prisma, ORG, 'u-amina')).toEqual({ kind: 'nobody' });
  });

  it('the principal never has to sign in for anything to be kept: the grant stands without her', async () => {
    const o = await withAmina();
    /* Amina alone asks, three times; Ebele asks nothing. */
    for (const q of QUESTIONS) expect(await o.says('u-amina', q)).not.toBe('');
    expect(o.tables.delegateAction.rows).toHaveLength(3);
  });
});

describe('everything a delegate does is written down as "Amina Yusuf for Ebele", and stays', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): each question a delegate asks reads the register once on Ask's one road, and is written
     down once as that, whichever question it was. */
  it('records each question, none for Ebele herself, and keeps them after the grant ends', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    withAStandInModel(o);
    await o.says('u-ebele', 'my EA is Amina Yusuf');
    await o.says('u-ebele', 'yes');
    await o.says('u-ebele', 'What is outstanding?');
    await o.says('u-amina', 'What is outstanding?');
    await o.says('u-amina', 'What needs my decision?');
    await o.says('u-amina', 'Which items can the team close this week?');
    const lines = (await whatMyDelegatesDid(o.prisma, ORG, 'u-ebele')).map((l) => l.summary);
    expect(lines).toEqual([
      'Amina Yusuf for Ebele: asked a question that read what is outstanding.',
      'Amina Yusuf for Ebele: asked a question that read what is outstanding.',
      'Amina Yusuf for Ebele: asked a question that read what is outstanding.',
    ]);
    expect(forThePrincipal('Amina Yusuf', 'Ebele')).toBe('Amina Yusuf for Ebele');
    await o.says('u-ebele', 'Amina can no longer act for me');
    await o.says('u-ebele', 'yes');
    expect(await whatMyDelegatesDid(o.prisma, ORG, 'u-ebele')).toHaveLength(3);
  });
});

describe('somebody with no register keeps the answers they had', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the onboarding lane's fixed sentence is gone. An ordinary member with no role and no
     register is given neither to the model, so nothing is made up about either. */
  it('"what is outstanding" gives an ordinary member no register and no role that is not theirs', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    const model = withAStandInModel(o);
    await o.says('u-ibrahim', 'What is outstanding?');
    expect(model.register()).toBeNull();
    expect(model.given[model.given.length - 1]).not.toContain('DOCUMENT "YOUR ROLE"');
  });
});
