import { readFileSync } from 'fs';
import { join } from 'path';
import {
  doTheyAgree, theNumbersIn, canFinish, sayContention, REQUIRED_TO_FINISH, CONTESTABLE_FIELDS,
} from './it-does-not-average-and-it-does-not-defer';

/**
 * IF THE INITIATOR SAYS FOURTEEN DAYS AND A CONTRIBUTOR SAYS THAT WAS NEVER ACHIEVABLE.
 *
 * Three things a system could do and two of them are wrong. Average them, and you get a number
 * nobody argued for which both will be measured against. Let the first one stand, and the objection
 * becomes a comment nobody reads - which is what happens in a planning meeting and is the reason
 * objectives miss quietly. Hold it open, and the two people have to say which it is.
 */
const SERVICE = readFileSync(join(__dirname, 'drafts.service.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/*
 * Import lines dropped as well as comments. The rule below refuses the word "average", and this
 * file's own module is called it-does-not-average - so the import naming it matched, and the guard
 * failed on the thing it was guarding. Same shape as the comment-stripping rule, one step further.
 */
const BODY = SERVICE.split('\n')
  /* Any line carrying a module path, not just one starting with `import` - this file's import is
     multi-line, so the continuation `} from './it-does-not-average...'` slipped through the first
     version and the guard failed on the thing it guards. */
  .filter((l) => !/from '/.test(l) && !/^import /.test(l.trim()))
  .join('\n');

const shape = (o: any = {}) => ({
  state: 'GATHERING' as const, proposedMeasure: 'median days', proposedTarget: '14 days',
  openContentionFields: [] as string[], ...o,
});

describe('it does not average and it does not defer', () => {
  it('never computes a middle', () => {
    /* Eleven days is a number nobody argued for, and both would be measured against it. */
    /*
     * `\/ 2` with a space was the first version, and `(a + b)/2` walked straight past it - the
     * exact expression the rule exists to forbid, written the way anybody would actually write it.
     * Whitespace optional now.
     */
    expect(BODY).not.toMatch(/average|midpoint|\bmean\b|\/\s*2\b/i);
  });

  it('the initiator’s own proposal is a position like any other', () => {
    /*
     * Leaving it out would be exactly the deference this refuses - their version would never be
     * the one contested, because it would never be compared.
     */
    expect(SERVICE).toMatch(/positions\.push\(\{ personExternalId: draft\.initiatorExternalId/);
  });

  /* The model reads whether two answers are the same answer (D-100); here it is a stand-in that records what it was given. */
  const aModel = (agree: boolean | null | 'throws') => {
    const asked: string[] = [];
    return {
      asked,
      extract: jest.fn(async (_system: string, history: { content: string }[]) => {
        asked.push(history[0].content);
        if (agree === 'throws') throw new Error('the engine is down');
        return agree === null ? null : { agree, whatDiffers: agree ? '' : 'The number differs.' };
      }),
    };
  };
  const kodi = [
    { personExternalId: 'wanjiru', body: '2,000 weekly active users by 31 March' },
    { personExternalId: 'kevin', body: '1,200 weekly active users by 31 March' },
  ];

  it('hands the model each answer with its numbers as numbers, and holds the draft when it reads two answers', async () => {
    const model = aModel(false);
    expect(await doTheyAgree(model, 'target', kodi)).toBe(false);
    expect(model.asked[0]).toContain('The numbers in it: 2000, 31.');
    expect(model.asked[0]).toContain('The numbers in it: 1200, 31.');
  });

  it('and agrees where the model reads the same answer in other words', async () => {
    expect(await doTheyAgree(aModel(true), 'measure', [
      { personExternalId: 'a', body: 'median days from signature to first login' },
      { personExternalId: 'b', body: 'the median number of days between signature and first login' },
    ])).toBe(true);
  });

  it('the record has to show agreement, so a model that cannot be asked holds it', async () => {
    expect(await doTheyAgree(aModel('throws'), 'target', kodi)).toBe(false);
    expect(await doTheyAgree(aModel(null), 'target', kodi)).toBe(false);
    expect(await doTheyAgree(null, 'target', kodi)).toBe(false);
  });

  it('one person cannot contest themselves, and the same words need no reading', async () => {
    const model = aModel(false);
    expect(await doTheyAgree(model, 'target', [
      { personExternalId: 'a', body: '14 days' },
      { personExternalId: 'a', body: 'actually 25 days' },
    ])).toBe(true);
    expect(await doTheyAgree(model, 'target', [
      { personExternalId: 'a', body: '14 days' },
      { personExternalId: 'b', body: '14 Days' },
    ])).toBe(true);
    expect(model.extract).not.toHaveBeenCalled();
  });

  it('reads a number with its thousands comma and its decimal point as one number', () => {
    expect(theNumbersIn('2,000 weekly active users by 31 March')).toEqual([2000, 31]);
    expect(theNumbersIn('a 4.5% rise, Q1.')).toEqual([4.5, 1]);
    expect(theNumbersIn('no number here')).toEqual([]);
  });
});

describe('a contested draft cannot become an objective', () => {
  it('is refused while a required field is disputed, with the reason', () => {
    /*
     * The rule that makes the whole mechanism worth having. There is no flag to skip it: somebody
     * wanting past this has to go and agree with a colleague.
     */
    const r = canFinish(shape({ openContentionFields: ['target'] }));
    expect(r.ready).toBe(false);
    expect((r as any).because).toMatch(/do not yet agree on the target/);
  });

  it('but a disputed TITLE does not block it', () => {
    /* A working title everybody understands is enough to seed with, and holding a draft hostage
       over wording is how the mechanism gets a reputation for pedantry. */
    expect(canFinish(shape({ openContentionFields: ['title'] })).ready).toBe(true);
    expect(REQUIRED_TO_FINISH).not.toContain('title');
  });

  it('refuses a draft with no measure or no target, and says which', () => {
    /* An objective without them is a wish. */
    expect((canFinish(shape({ proposedMeasure: null })) as any).because).toMatch(/no measure/i);
    expect((canFinish(shape({ proposedTarget: '  ' })) as any).because).toMatch(/no target/i);
  });

  it('and the reason is always there, because the reader is usually who could fix it', () => {
    for (const s of [
      shape({ state: 'SEEDED' }), shape({ state: 'ABANDONED' }),
      shape({ openContentionFields: ['measure'] }), shape({ proposedTarget: null }),
    ]) {
      const r = canFinish(s);
      expect(r.ready).toBe(false);
      expect((r as any).because.length).toBeGreaterThan(10);
    }
  });

  it('the seed path checks it and does not take a flag', () => {
    expect(SERVICE).toMatch(/if \(!s\.ready\) throw new BadRequestException\(s\.because\)/);
    expect(SERVICE).not.toMatch(/force|skipContention|override/i);
  });
});

describe('what a contention says', () => {
  it('names the field, not the people', () => {
    /* Turning it into a disagreement between two named colleagues is how a useful mechanism
       becomes an argument nobody wants to have in writing. */
    const line = sayContention('target', [
      { personExternalId: 'u-naomi', body: '14 days' },
      { personExternalId: 'u-tom', body: '25 days' },
    ]);
    expect(line).toContain('target');
    expect(line).not.toContain('u-naomi');
    expect(line).not.toContain('u-tom');
  });

  it('quotes both and prefers neither', () => {
    const line = sayContention('target', [
      { personExternalId: 'a', body: '14 days' }, { personExternalId: 'b', body: '25 days' },
    ]);
    expect(line).toContain('14 days');
    expect(line).toContain('25 days');
    expect(line).toMatch(/not be settled by whoever wrote it first/i);
  });
});

describe('a settled disagreement is applied, not just marked settled', () => {
  /* Agreeing and then not applying it is the ordinary way a decision made in a conversation evaporates. This read the source for
     `proposedTarget: resolution.trim()`; the settle is now read by the model, so it is checked on what the draft holds (D-133). */
  it('and a resolution has to say what it is', () => {
    expect(SERVICE).toMatch(/Say what it is, rather than only that it is settled/);
  });
});

describe('what is seeded is known to have been agreed', () => {
  it('is authored as self rather than imported', () => {
    /*
     * Everybody on the draft was demonstrably in the conversation - the one case where work
     * arriving in the system is known to have been agreed rather than assigned. An objective people
     * agreed to must never render the same as one that appeared on their list.
     */
    expect(SERVICE).toMatch(/authoredBy: 'self'/);
    expect(SERVICE).not.toMatch(/authoredBy: 'imported'/);
  });

  it('and carries the evidence it was built from', () => {
    /* "Why is the target fourteen days" needs an answer six months from now, when the findings may
       be resolved, superseded or closed. */
    expect(SERVICE).toMatch(/groundedOnFindingIds: grounded\.map/);
  });
});

describe('every contestable field is one somebody could actually disagree about', () => {
  it('and general remarks are not one of them', () => {
    /* A comment is not a competing answer, and treating it as one would contest a draft because
       somebody said "sounds good". */
    expect(CONTESTABLE_FIELDS).not.toContain('general');
    expect(SERVICE).toMatch(/if \(f === 'general'\) return \{ recorded: true, contention: null \}/);
  });
});

describe('the draft from day 1 retest 4 (D-100)', () => {
  /* A small in-memory record, enough for the service to answer, contribute, read status and refuse a seed. */
  const aRecord = () => {
    const draft: any = { id: 'd1', organizationId: 'org', initiatorExternalId: 'wanjiru', workingTitle: 'Q1 app adoption', state: 'GATHERING',
      proposedMeasure: 'Weekly active users of the Kodi app', proposedTarget: null, proposedJustification: 'It is the number the board reads.',
      proposedApproach: 'Ship payments first.', proposedDueDate: null, groundedOnFindingIds: [] };
    const contributions: any[] = [];
    const contentions: any[] = [];
    let t = 0;
    const prisma: any = {
      objectiveDraft: {
        findFirst: jest.fn(async () => draft),
        findUniqueOrThrow: jest.fn(async () => draft),
        update: jest.fn(async ({ data }: any) => Object.assign(draft, data)),
      },
      draftContribution: {
        create: jest.fn(async ({ data }: any) => { contributions.push({ ...data, createdAt: new Date(++t) }); }),
        findMany: jest.fn(async ({ where }: any) => contributions.filter((c) => c.field === where.field)),
      },
      draftParticipant: { updateMany: jest.fn() },
      draftContention: {
        findFirst: jest.fn(async ({ where }: any) => contentions.find((c) => c.field === where.field && (where.resolvedAt === null ? !c.resolvedAt : !!c.resolvedAt)) ?? null),
        findMany: jest.fn(async () => contentions),
        create: jest.fn(async ({ data }: any) => { const c = { id: `c${contentions.length + 1}`, resolvedAt: null, ...data }; contentions.push(c); return c; }),
        update: jest.fn(),
      },
    };
    return { prisma, contentions };
  };

  it('Kevin saying 1,200 where Wanjiru said 2,000 is held, and the draft cannot be seeded', async () => {
    const { DraftsService } = await import('./drafts.service');
    const { prisma } = aRecord();
    const model = { extract: jest.fn(async () => ({ agree: false, whatDiffers: 'The number differs.' })) };
    const s = new DraftsService(prisma, model as any);
    await s.answer('org', 'd1', 'wanjiru', 'target', '2,000 weekly active users by 31 March');
    const kevin = await s.contribute('org', 'd1', 'kevin', 'target', '1,200 weekly active users by 31 March');
    expect(kevin.contention?.says).toBe('There are two answers to the target here: "2,000 weekly active users by 31 March" and "1,200 weekly active users by 31 March". This cannot be settled by averaging them, and it should not be settled by whoever wrote it first. Worth agreeing which it is now, while it is still cheap.');
    const status = await s.status('org', 'd1');
    expect(status.ready).toBe(false);
    expect((status as any).because).toBe('People do not yet agree on the target. That has to be settled here rather than after it is set.');
    await expect(s.seed('org', 'd1', 'kodi-1', 'api')).rejects.toThrow('People do not yet agree on the target.');
  });

  it('and the same order the other way round is held too', async () => {
    const { DraftsService } = await import('./drafts.service');
    const { prisma, contentions } = aRecord();
    const model = { extract: jest.fn(async () => ({ agree: false, whatDiffers: 'The number differs.' })) };
    const s = new DraftsService(prisma, model as any);
    await s.contribute('org', 'd1', 'kevin', 'target', '1,200 weekly active users by 31 March');
    const wanjiru = await s.answer('org', 'd1', 'wanjiru', 'target', '2,000 weekly active users by 31 March');
    expect(wanjiru.contention?.field).toBe('target');
    expect(contentions).toHaveLength(1);
  });

  it('lists each person once, with what they said (D-133)', async () => {
    const { DraftsService } = await import('./drafts.service');
    const { prisma, contentions } = aRecord();
    const model = { extract: jest.fn(async () => ({ agree: false, whatDiffers: 'The number differs.' })) };
    const s = new DraftsService(prisma, model as any);
    await s.answer('org', 'd1', 'wanjiru', 'target', '2,000 weekly active users by 31 March');
    await s.contribute('org', 'd1', 'kevin', 'target', '1,200 weekly active users by 31 March');
    expect(contentions[0].positions).toEqual([
      { personExternalId: 'wanjiru', body: '2,000 weekly active users by 31 March' },
      { personExternalId: 'kevin', body: '1,200 weekly active users by 31 March' },
    ]);
  });

  it('a settle sentence sets the settled value, and a reason written for the losing number is asked for again (D-133)', async () => {
    const { DraftsService } = await import('./drafts.service');
    const { prisma, contentions } = aRecord();
    const model = { extract: jest.fn(async (system: string) => (system.includes('have now said how they settled it')
      ? { value: '1,500 weekly active users by 31 March', reasonStillHolds: false }
      : { agree: false, whatDiffers: 'The number differs.' })) };
    const s = new DraftsService(prisma, model as any);
    await s.answer('org', 'd1', 'wanjiru', 'target', '2,000 weekly active users by 31 March');
    await s.contribute('org', 'd1', 'kevin', 'target', '1,200 weekly active users by 31 March');
    prisma.draftContention.findFirst = jest.fn(async () => contentions[0]);
    prisma.draftContention.count = jest.fn(async () => 0);
    const r = await s.resolveContention('org', 'd1', 'c1', 'Wanjiru and Kevin settled on 1,500 weekly active users by 31 March.');
    expect(r).toEqual({ resolved: true, stillOpen: 0 });
    const draft = await prisma.objectiveDraft.findFirst();
    expect(draft.proposedTarget).toBe('1,500 weekly active users by 31 March');
    expect(draft.proposedJustification).toBeNull();
    expect(prisma.draftContention.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ resolution: '1,500 weekly active users by 31 March' }) }));
  });

  it('where the model cannot be asked, the settle is kept as the people wrote it and the reason stays', async () => {
    const { DraftsService } = await import('./drafts.service');
    const { prisma, contentions } = aRecord();
    contentions.push({ id: 'c1', field: 'target', resolvedAt: null, positions: [] });
    prisma.draftContention.findFirst = jest.fn(async () => contentions[0]);
    prisma.draftContention.count = jest.fn(async () => 0);
    const s = new DraftsService(prisma);
    await s.resolveContention('org', 'd1', 'c1', '1,500 weekly active users by 31 March');
    const draft = await prisma.objectiveDraft.findFirst();
    expect(draft.proposedTarget).toBe('1,500 weekly active users by 31 March');
    expect(draft.proposedJustification).toBe('It is the number the board reads.');
  });
});
