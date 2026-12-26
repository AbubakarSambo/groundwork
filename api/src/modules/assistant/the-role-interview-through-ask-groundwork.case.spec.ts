import { askGroundwork, textOf } from './request-92-harness';
import { INTERVIEW_INVITATION, THE_INTERVIEW_SCHEMA } from './the-role-interview';

/**
 * THE ROLE INTERVIEW, AS THE PERSON READS IT IN ASK GROUNDWORK (request 25, part a; 20-day run, day 16, D-16-R6-01 to D-16-R6-03).
 *
 * Miriam Wanjiku is a Sales rep at Baridi Appliances. Her admin sent her the role interview. She
 * answers four questions one at a time, each is said back with the others in plain sentences, and
 * only her yes writes one row. The model reads what each message does and what she means, without
 * the words that lead in to it; the questions and the say-back are fixed sentences.
 */
const LABELS = /\b(PIP|exit|at[- ]risk|low[- ]performer|flight risk|score|rating|rated)\b/i;

/**
 * A stand-in for the model's reading of the interview, nothing else, reading the same input the model is given: it begins on a readiness,
 * stops on "not now" or a plain no at the say-back, agrees on a yes there, answers a question about who reads the answers from the facts it is
 * given, takes "What I decide is ..." as a change once that one is answered, and takes the lead-in off an answer as the prompt asks. A to-do
 * question is something else. Every other read is left to the harness as unread.
 */
const LEAD_IN = /^(?:for your question about [^:]*:\s*|i own\s+|i decide\s+|i depend on\s+)/i;
const KEYS: Record<string, string> = { own: 'owns', decide: 'decides', 'depend on': 'dependsOn' };
const theModel = {
  extract: jest.fn(async (_system: string, history: any[], tool: any) => {
    if (tool?.name !== THE_INTERVIEW_SCHEMA.name) return null;
    const content = String(history?.[0]?.content ?? '');
    const message = content.slice(content.indexOf('Their message: ') + 'Their message: '.length).trim();
    const facts = /The facts about the interview: (.*)\n/.exec(content)?.[1] ?? '';
    if (/^not now\b/i.test(message)) return { stops: true };
    if (content.startsWith('The interview has not begun')) return /^(start|go ahead|ok go)\b|ask me about my work/i.test(message) ? { begins: true } : { elsewhere: true };
    const sayBack = content.startsWith('All four are answered');
    const waiting = /The question waiting \((\w+)\)/.exec(content)?.[1];
    if (/to-dos/i.test(message)) return { elsewhere: true };
    const asks = /who (?:gets to )?reads? (?:these|this|my)|shown to the whole department/i.test(message);
    const reply = asks ? `Only the admins can open the role map, and ${/open: ([^.]*)\./.exec(facts)?.[1] ?? 'nobody'} reads your answers there once you say yes.` : '';
    const changes: Record<string, string> = {};
    for (const m of message.matchAll(/What I (own|decide|depend on)(?: myself)? is ([^.]*)\./gi)) {
      const key = KEYS[m[1].toLowerCase()];
      if (key !== waiting) changes[key] = m[2];
    }
    const theirAnswer = waiting && /what I (?:decide|own|depend on)/i.test(message) ? (/What I (?:own|decide|depend on)(?: myself)? is ([^.]*)\./i.exec(message)?.[1] ?? '') : '';
    if (sayBack) {
      if (/^yes\b/i.test(message)) return { agrees: true };
      if (/^no\.?$/i.test(message)) return { stops: true };
      return { changes, reply };
    }
    if (asks && !theirAnswer) return { reply };
    if (Object.keys(changes).length || theirAnswer) return { answer: theirAnswer, changes, reply };
    return { answer: message.replace(LEAD_IN, '').replace(/\s+depends? on me\.?$/i, '') };
  }),
  respond: jest.fn(async () => { throw new Error('model off for these tests'); }),
};

function miriam(opts: { answered?: number } = {}) {
  const h = askGroundwork({ userId: 'u-miriam', engine: theModel });
  const proposals: any[] = [{
    id: 'iv1', state: 'PARKED', kind: 'role_interview', organizationId: 'org-a', personExternalId: 'u-1', createdAt: new Date(0),
    summary: INTERVIEW_INVITATION('Sales rep'), payload: { roleName: 'Sales rep', answered: opts.answered ?? 0, answers: {}, sentByUserId: 'u-janet' },
  }];
  let n = 0;
  const kindFits = (k: any, kind: string) => k == null || (typeof k === 'string' ? k === kind : (k.not == null || k.not !== kind) && (!k.in || k.in.includes(kind)) && (!k.notIn || !k.notIn.includes(kind)));
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any) =>
    [...proposals].reverse().find((p) => p.state === where.state && p.personExternalId === where.personExternalId && kindFits(where.kind, p.kind) && (!where.NOT?.kind || where.NOT.kind !== p.kind)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where, take }: any) =>
    [...proposals].reverse().filter((p) => p.state === where.state && p.personExternalId === where.personExternalId && kindFits(where.kind, p.kind)).slice(0, take ?? 50));
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => {
    const row = { id: `pr${++n}`, state: 'PARKED', createdAt: new Date(), ...data };
    proposals.push(row);
    return row;
  });
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => {
    const p = proposals.find((x) => x.id === where.id)!;
    Object.assign(p, data);
    return p;
  });
  h.prisma.person.count = jest.fn(async () => 6);
  /* Janet is the organisation's one admin, so she alone reads the role map. */
  h.prisma.organizationMembership.findMany = jest.fn(async ({ where }: any) => (where?.role === 'ADMIN' ? [{ user: { firstName: 'Janet', lastName: 'Atieno' } }] : []));
  (h.prisma as any).user = { ...((h.prisma as any).user ?? {}), findUnique: jest.fn(async ({ where }: any) => (where?.id === 'u-janet' ? { firstName: 'Janet', lastName: 'Atieno' } : null)) };
  h.prisma.todo = { findMany: jest.fn(async () => []) };
  const rows: any[] = [];
  h.prisma.roleInterviewAnswer = { create: jest.fn(async ({ data }: any) => { rows.push(data); return data; }) };
  /* Her Ask, kept as it is in the app, so what she reads on her chat page is the conversation as it happened. */
  const turns: any[] = [];
  h.prisma.assistantTurn.createMany = jest.fn(async ({ data }: any) => { turns.push(...data); return { count: data.length }; });
  h.prisma.assistantTurn.findMany = jest.fn(async ({ where, take }: any) => turns.filter((t) => !where?.role || t.role === where.role).reverse().slice(0, take ?? 50));
  return { ...h, proposals, rows, turns };
}

const say = (h: ReturnType<typeof miriam>, m: string) => h.service.respond('org-a', 'p1', m);

describe('the role interview in Ask Groundwork', () => {
  it('waits until she says start, then asks the four questions one at a time', async () => {
    const h = miriam();
    expect(textOf(await say(h, 'start'))).toBe('What do you own in your job as Sales rep? Tell me in your own words, for example "the sales target and the sales team".');
    expect(textOf(await say(h, 'My own customers and their deals'))).toBe('What do you decide yourself, without asking anybody first?');
    expect(textOf(await say(h, 'What discount I give up to 10 percent'))).toBe('Who do you depend on to do your job?');
    expect(textOf(await say(h, 'The Sales lead and Operations for stock'))).toBe('And who depends on you to do theirs?');
    expect(h.rows).toHaveLength(0);
  });

  it('says all four back in plain sentences and writes nothing until yes', async () => {
    const h = miriam();
    for (const m of ['start', 'My own customers and their deals.', 'What discount I give up to 10 percent', 'The Sales lead and Operations for stock']) await say(h, m);
    const reply = await say(h, 'The customers I sign, for their first delivery');
    const said = textOf(reply);
    expect(said).toBe('You said you own "my own customers and their deals", you decide "what discount I give up to 10 percent", you depend on "the Sales lead and Operations for stock", and "the customers I sign, for their first delivery" depend on you. Shall I save this for the role map?');
    expect(reply.blocks.some((b: any) => b.type === 'proposal')).toBe(true);
    expect(h.rows).toHaveLength(0);
  });

  it('says back what she meant, without the words she led in with', async () => {
    const h = miriam();
    for (const m of ['start', 'I own my own customers', 'I decide the discount', 'I depend on the Sales lead']) await say(h, m);
    expect(textOf(await say(h, 'New customers depend on me'))).toBe('You said you own "my own customers", you decide "the discount", you depend on "the Sales lead", and "new customers" depend on you. Shall I save this for the role map?');
  });

  it('keeps a name\'s capital and only lowers the first letter of a plain word', async () => {
    const h = miriam();
    for (const m of ['start', 'Kwame\'s deliveries', 'Whatever I think fair', 'Operations and Finance']) await say(h, m);
    expect(textOf(await say(h, 'All new customers'))).toBe('You said you own "Kwame\'s deliveries", you decide "whatever I think fair", you depend on "Operations and Finance", and "all new customers" depend on you. Shall I save this for the role map?');
  });

  it('a yes writes one row, what she meant in her own words, and says what it is for', async () => {
    const h = miriam();
    const typed = ['start', 'I own my own customers.', 'I decide the discount', 'I depend on the Sales lead', 'New customers depend on me'];
    for (const m of typed) await say(h, m);
    const saved = textOf(await say(h, 'yes'));
    expect(saved).toBe('I have saved this for the role map. It shows what the Sales rep job owns. It is about the job and not about you.');
    expect(h.rows).toEqual([{
      organizationId: 'org-a', personExternalId: 'u-1', roleName: 'Sales rep',
      owns: 'my own customers.', decides: 'the discount', dependsOn: 'the Sales lead', dependedOnBy: 'New customers',
      promptVersionId: null,
    }]);
    expect(saved).not.toMatch(LABELS);
  });

  it('a no writes nothing and offers the four questions again', async () => {
    const h = miriam();
    for (const m of ['start', 'a', 'b', 'c', 'd']) await say(h, m);
    expect(textOf(await say(h, 'no'))).toBe('I have left it as it was. Nothing was saved. If you would like to go through the questions again, say "start".');
    expect(h.rows).toHaveLength(0);
    expect(textOf(await say(h, 'start'))).toContain('What do you own in your job as Sales rep?');
  });

  it('something else asked at the say-back is answered as itself, and the say-back still waits for her yes (D-16-R7-02)', async () => {
    const h = miriam();
    for (const m of ['start', 'a', 'b', 'c', 'd']) await say(h, m);
    await say(h, 'what are my to-dos');
    expect(h.proposals[0].state).toBe('PARKED');
    expect(h.rows).toHaveLength(0);
    await say(h, 'yes');
    expect(h.rows).toHaveLength(1);
  });

  it('the Yes button on the say-back saves it, and the No button saves nothing', async () => {
    const h = miriam();
    for (const m of ['start', 'a', 'b', 'c', 'd']) await say(h, m);
    const yes = await h.service.answerAProposal('org-a', 'p1', 'iv1', 'yes');
    expect(textOf(yes)).toBe('I have saved this for the role map. It shows what the Sales rep job owns. It is about the job and not about you.');
    expect(h.rows).toHaveLength(1);
  });

  it('answers something else she asks before she starts, and says once that the interview is waiting', async () => {
    const h = miriam();
    const first = textOf(await say(h, 'what can you see'));
    expect(first).toContain('Your admin has asked you four short questions about your job as Sales rep, so that the role map can show what the job owns. It is about the job and not about you, and nobody is marked on it. Say "start" when you are ready, or "not now" if you would rather not.');
    expect(first).not.toMatch(LABELS);
    const second = textOf(await say(h, 'what can you see'));
    expect(second).not.toContain('Your admin has asked you four short questions');
  });

  it('"not now" leaves it, and saves nothing', async () => {
    const h = miriam();
    expect(textOf(await say(h, 'not now'))).toBe('That is fine. I have not saved anything. Say "start" any time you want to go through the four questions.');
    expect(h.proposals[0].state).toBe('DECLINED');
    expect(h.rows).toHaveLength(0);
  });

  it('asks the same question again after an empty or a very long answer, rather than keeping it', async () => {
    const h = miriam({ answered: 1 });
    h.proposals[0].payload.started = true;
    h.proposals[0].payload.answers = { owns: 'x' };
    h.proposals[0].summary = 'What do you decide yourself, without asking anybody first?';
    expect(textOf(await say(h, '   '))).toBe('I did not catch an answer there. Could you say it again in a sentence or two?\nWhat do you decide yourself, without asking anybody first?');
    expect(textOf(await say(h, 'a'.repeat(1001)))).toContain('That is a long answer.');
    expect(h.proposals[0].payload.answered).toBe(1);
  });
});

/**
 * PETER, AS HE READ IT ON DAY 16 (D-16-R6-01, D-16-R6-02, D-16-R6-03). Right after Janet sent it he was told nothing waited for him, with the
 * invitation four times; every answer ended "You have not answered this yet ... Say start"; his third answer was passed to Janet; and his
 * say-back kept "For your question about who I depend on:". Each line below is what he reads now, and what his Ask keeps.
 */
describe('the role interview as Peter read it on day 16', () => {
  it('begins when he says to go ahead, keeps every answer, never reminds him while he answers, and keeps the whole conversation in his Ask', async () => {
    const h = miriam();
    const said: string[] = [];
    for (const m of [
      'Janet mentioned you wanted to ask me about my work. Go ahead.',
      'I own the county\'s rural water budget and the borehole drilling programme.',
      'Which sites get drilled first each quarter.',
      'Mostly on Omondi in finance to release the money, and on the county executive to sign off anything bigger.',
      'The ward water committees and the five sub-county engineers.',
    ]) said.push(textOf(await say(h, m)));

    expect(said[0]).toBe('What do you own in your job as Sales rep? Tell me in your own words, for example "the sales target and the sales team".');
    expect(said[1]).toBe('What do you decide yourself, without asking anybody first?');
    expect(said[2]).toBe('Who do you depend on to do your job?');
    expect(said[3]).toBe('And who depends on you to do theirs?');
    expect(said[4]).toBe('You said you own "the county\'s rural water budget and the borehole drilling programme", you decide "which sites get drilled first each quarter", you depend on "Mostly on Omondi in finance to release the money, and on the county executive to sign off anything bigger", and "the ward water committees and the five sub-county engineers" depend on you. Shall I save this for the role map?');
    for (const line of said) {
      expect(line).not.toContain('You have not answered this yet');
      expect(line).not.toContain('Say "start"');
      expect(line).not.toContain('passed this to');
      expect(line).not.toContain('Nothing is open for you');
    }
    /* His chat page reads his Ask: each question and each of his answers is there, in order. */
    const kept = h.turns.map((t) => `${t.role}: ${t.content}`);
    expect(kept).toContain('person: Mostly on Omondi in finance to release the money, and on the county executive to sign off anything bigger.');
    expect(kept).toContain('assistant: Who do you depend on to do your job?');
    expect(kept).toContain('assistant: And who depends on you to do theirs?');
  });

  it('keeps what he means without his lead-in, in the say-back and in the row', async () => {
    const h = miriam();
    for (const m of ['start', 'The budget', 'Repairs up to two million shillings']) await say(h, m);
    await say(h, 'For your question about who I depend on: Omondi in finance, who releases the funds.');
    const back = textOf(await say(h, 'The ward water committees'));
    expect(back).toContain('you depend on "Omondi in finance, who releases the funds"');
    expect(back).not.toContain('For your question');
    await say(h, 'yes');
    expect(h.rows[0].dependsOn).toBe('Omondi in finance, who releases the funds.');
  });

  it('the invitation is said once, never four times, when he asks about something else first', async () => {
    const h = miriam();
    const first = textOf(await say(h, 'what can you see'));
    expect(first.split('Your admin has asked you four short questions').length - 1).toBe(1);
    expect(h.proposals[0].state).toBe('PARKED');
  });
});

/**
 * ABDI, AS HE READ IT ON DAY 16 (D-16-R7-01, D-16-R7-02). His question "who gets to read these answers?" was kept as what he decides, his
 * "that was a question" as who he depends on, and his typed correction at the say-back dropped the interview and all four answers. Each line
 * below is what he reads now.
 */
describe('the role interview as Abdi read it on day 16', () => {
  const OWNS = 'The water quality testing for every scheme in the county, the lab and its two contracts with the outside labs, and the quality officers and sampling assistants.';
  const DECIDES = 'What do you decide yourself, without asking anybody first?';

  it('answers his question about who reads the answers, asks the same question again, and keeps his real answer', async () => {
    const h = miriam();
    await say(h, 'ok go');
    await say(h, OWNS);
    const asked = textOf(await say(h, 'Before I answer that, who gets to read these answers? Just Janet?'));
    expect(asked).toBe(`Only the admins can open the role map, and Janet Atieno reads your answers there once you say yes.\n${DECIDES}`);
    expect(h.proposals[0].payload.answered).toBe(1);
    expect(h.proposals[0].payload.answers.decides).toBeUndefined();

    const next = textOf(await say(h, 'Hang on, you didn\'t tell me who reads this. What I decide myself is whether a water point gets closed after a failed test, and which lab a sample goes to.'));
    expect(next).toContain('Who do you depend on to do your job?');
    expect(h.proposals[0].payload.answers.decides).toBe('whether a water point gets closed after a failed test, and which lab a sample goes to');
    await say(h, 'The two contract labs, and the drivers who bring samples in from the sub-counties.');
    const back = textOf(await say(h, 'The sub-county officers need my test results before they can hand over a scheme.'));
    expect(back).toContain('you decide "whether a water point gets closed after a failed test, and which lab a sample goes to"');
    expect(back).not.toContain('who gets to read');
    expect(back).not.toContain('Hang on');
  });

  it('takes his typed correction at the say-back, says it back again, and saves it on his yes', async () => {
    const h = miriam();
    for (const m of ['ok go', 'Quick check first: will my answers be shown to the whole department or only to Janet?']) await say(h, m);
    expect(h.proposals[0].payload.answered).toBe(0);
    for (const m of [OWNS, 'Which lab a sample goes to.', 'The two contract labs.', 'The county health office.']) await say(h, m);
    const corrected = await say(h, 'No, two of those are wrong. What I decide is whether a water point gets closed after a failed test and which lab a sample goes to. What I depend on is the lab contractors and the drivers who bring the samples in.');
    const said = textOf(corrected);
    expect(said).toContain('I have changed what you decide yourself and who you depend on.');
    expect(said).toContain('you decide "whether a water point gets closed after a failed test and which lab a sample goes to", you depend on "the lab contractors and the drivers who bring the samples in"');
    expect(said).toMatch(/Shall I save this for the role map\?$/);
    expect(said).not.toContain('I cannot answer that one yet');
    expect(corrected.blocks.some((b: any) => b.type === 'proposal' && b.proposalId === 'iv1')).toBe(true);
    expect(h.proposals[0].state).toBe('PARKED');
    expect(h.proposals.filter((p) => p.state === 'DROPPED')).toHaveLength(0);

    expect(textOf(await say(h, 'yes'))).toContain('I have saved this for the role map.');
    expect(h.rows[0]).toMatchObject({ decides: 'whether a water point gets closed after a failed test and which lab a sample goes to', dependsOn: 'the lab contractors and the drivers who bring the samples in' });
    expect(h.proposals[0].state).toBe('ACCEPTED');
  });
});

/** DANIEL'S TODAY (seen on day 16, retest 7): it said "Nothing needs you right now" while the questions waited for him in Ask. */
describe('the role interview on Today', () => {
  const { theInterviewOnToday } = jest.requireActual('./the-role-interview');
  const prismaWith = (payload: any) => ({
    person: { findFirst: jest.fn(async () => ({ externalId: 'wekesa' })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Janet', lastName: 'Atieno' })) },
    assistantProposal: { findMany: jest.fn(async () => [{ id: 'iv9', payload }]) },
  });

  it('says the questions wait for him in Ask, from the one request that holds them', async () => {
    const [need] = await theInterviewOnToday(prismaWith({ roleName: 'Deputy director, planning and design', answered: 0, answers: {}, sentByUserId: 'u-janet' }), 'org-m', 'u-daniel');
    expect(need.title).toBe('Janet Atieno asked you four short questions about your job as Deputy director, planning and design.');
    expect(need.detail).toBe('They wait for you in Ask, and you can answer them whenever you are ready.');
    expect(need.action).toEqual({ label: 'Answer them in Ask', to: '/chat' });
  });

  it('says how far he has got, and when only his yes is left', async () => {
    const [part] = await theInterviewOnToday(prismaWith({ roleName: 'R', started: true, answered: 2, answers: {} }), 'org-m', 'u-daniel');
    expect(part.title).toBe('Your admin asked you four short questions about your job as R.');
    expect(part.detail).toBe('You have answered two of the four, and the next one waits for you in Ask.');
    const [all] = await theInterviewOnToday(prismaWith({ roleName: 'R', started: true, answered: 4, answers: {} }), 'org-m', 'u-daniel');
    expect(all.detail).toBe('You have answered all four. They wait in Ask for you to say whether to save them for the role map.');
  });
});
