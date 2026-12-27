import { EntryService } from './entry.service';
import { theKeyFactsSaid, whatSetupKnowsNow } from './what-setup-knows';
import { readReferencesAndResources } from '../grounds/references-and-resources';

/**
 * SET-UP KEEPS WHAT THE LEAD SAID, AND THE BOX OPENS WITH THE REPLY (20-day run, day 01, D-073 and D-076).
 *
 * Kevin set up "Nimbus Hosting agreement" by talking and gave its terms: "99.9% uptime each month, a credit of 10% of the monthly fee
 * for each hour below that, KES 180,000 a month, and support answers within 4 hours." The save panel did not say them back, and
 * References read "No key facts have been added yet." The reading of the conversation reads them as key facts, the panel says them back,
 * the save keeps them where References reads them, and everybody on the check-in reads them there.
 *
 * And after the first say-back the box stayed shut for 45 seconds with nothing shown as running: the reply waited for that reading.
 */
const KEVINS_TERMS = '99.9% uptime each month, a credit of 10% of the monthly fee for each hour below that, KES 180,000 a month, and support answers within 4 hours.';
const READ = [
  { label: 'Uptime', fact: 'Nimbus Hosting promises 99.9% uptime each month, with a credit of 10% of the monthly fee for each hour below that.' },
  { label: 'Price', fact: 'The hosting costs KES 180,000 a month.' },
  { label: 'Support', fact: 'Nimbus Hosting support answers within 4 hours.' },
];

describe('the setup reading keeps the key facts the lead gave', () => {
  it('keeps them from turn to turn', () => {
    const after = whatSetupKnowsNow(null, { keyFacts: READ });
    const next = whatSetupKnowsNow(after, { initial: 'Kevin checks the Nimbus agreement with Peter.' });
    expect(next.keyFacts).toEqual(READ);
  });

  it('keeps three at most, each with what it is about and a sentence, as References shows them', () => {
    expect(theKeyFactsSaid([...READ, { label: 'Extra', fact: 'A fourth.' }, { label: '', fact: 'No label.' }])).toEqual(READ);
    expect(theKeyFactsSaid('not a list')).toEqual([]);
  });
});

describe('the reply goes out before the reading of the conversation (D-076)', () => {
  it('hands the reply over while the reading is still running, and the reading comes in done', async () => {
    let finishReading: (v: any) => void = () => undefined;
    const reading = new Promise((r) => { finishReading = r; });
    const anthropic: any = { extract: jest.fn(() => reading) };
    const prisma: any = { user: { findUnique: jest.fn(async () => null) }, ground: { findMany: jest.fn(async () => []) }, groundParticipant: { findMany: jest.fn(async () => []) } };
    const service = new EntryService(anthropic, prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { active: jest.fn(async () => null) } as any);
    (service as any).guardedReplyWithClose = jest.fn(async () => ({ reply: 'What are the main terms you want to confirm with Peter before Friday?', closed: false }));
    (service as any).classifyIntent = jest.fn(async () => null);
    (service as any).whatThisLeadAlreadyHas = jest.fn(async () => null);
    const replies: any[] = [];
    const done = service.onboard(
      [{ role: 'user', content: `We are about to sign with Nimbus Hosting. The terms are ${KEVINS_TERMS}` }] as any,
      'CONTRACT_REVIEW', undefined, undefined, undefined, undefined, (r) => replies.push(r),
    );
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(replies).toEqual([{ reply: 'What are the main terms you want to confirm with Peter before Friday?', ready: false }]);
    finishReading({ mode: 'something_new', keyFacts: READ });
    const out = await done;
    expect(out.reply).toBe('What are the main terms you want to confirm with Peter before Friday?');
    expect((out.extracted as any).keyFacts).toEqual(READ);
  });
});

/*
 * NOBODY READS THE WORD "ACCOUNT" FOR WHAT SOMEBODY SAYS (user journeys, F-6). A pattern rewrote "who gives the account" in setup's reply
 * after the model wrote it, because setup's own instructions used the word a dozen times. They no longer use it, so the pattern is gone.
 * Setup's own instructions, as this file writes them (the check-in engine's shared rules are read by every check-in and are not setup's).
 */
describe('setup\'s own instructions never use the word "account"', () => {
  it('in what it is told, how its say-back is read, and how a first message is opened', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'entry.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const between = (from: string) => { const i = src.indexOf(from); expect(i).toBeGreaterThan(-1); return src.slice(i, src.indexOf('`;', i)); };
    for (const block of [between('const ONBOARD_SYSTEM ='), between('const EXTRACT_SYSTEM ='), between('export const ENTRY_SESSION_ADDENDUM ='), between('export const ENTRY_REPORT_PROMPT =')]) {
      expect(block).not.toMatch(/\baccounts?\b/i);
    }
    expect(src.slice(src.indexOf('const DEFAULT_OPENER ='), src.indexOf('\n', src.indexOf('const DEFAULT_OPENER ='))).toLowerCase()).not.toContain('account');
  });
});

describe('saving keeps them as the check-in\'s key facts, and each reader reads them on References (D-073)', () => {
  /* What the save writes, held in memory, read back by the page's own reader. */
  const world = () => {
    const lines: any[] = [];
    const prisma: any = {
      user: { findUnique: jest.fn(async ({ where }: any) => (where.id === 'kevin' ? { role: 'MEMBER', firstName: 'Kevin', lastName: 'Mutua' } : { role: 'MEMBER', organizationId: 'kodi' })) },
      organization: { findUnique: jest.fn(async () => ({ whoMayOpenCheckIns: 'EVERYONE', checkInsNeedApproval: false, timeZone: 'Africa/Nairobi' })), update: jest.fn(async () => ({})) },
      groundContextItem: {
        createManyAndReturn: jest.fn(async ({ data }: any) => data.map((d: any) => { const line = { id: `l${lines.length}`, closedAt: null, aboutParticipantId: null, createdAt: new Date(), ...d }; lines.push(line); return { id: line.id, text: line.text }; })),
        findMany: jest.fn(async () => lines),
      },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-kevin' })), findMany: jest.fn(async () => []), update: jest.fn(async () => ({})) },
      checkIn: { findFirst: jest.fn(async () => ({ id: 'ci1' })), update: jest.fn(async () => ({})), findUnique: jest.fn(async () => null) },
      conversationTurn: { createMany: jest.fn(async () => ({ count: 0 })) },
      ground: { findUnique: jest.fn(async () => ({ joinToken: 'jt' })), update: jest.fn(async () => ({})), findFirst: jest.fn(async () => null) },
      entryDraft: { findUnique: jest.fn(async () => null), updateMany: jest.fn(async () => ({ count: 0 })) },
    };
    const grounds: any = { create: jest.fn(async () => ({ id: 'nimbus' })), addParticipant: jest.fn(async () => ({})), keepWhatSetupGave: jest.fn(async () => undefined) };
    const service = new EntryService({} as any, prisma, grounds, {} as any, {} as any, {} as any, {} as any);
    return { service, prisma, lines };
  };

  it('writes each fact the panel said back, for everyone, by the page\'s own rule for a key fact', async () => {
    const { service, lines } = world();
    await service.commit('kodi', 'kevin', { groundLabel: 'Nimbus Hosting agreement', scenario: 'CONTRACT_REVIEW', history: [], brief: 'Check the Nimbus agreement with Peter.', contributors: [], keyFacts: READ } as any).catch(() => undefined);
    expect(lines.map((l) => [l.kind, l.audience, l.text])).toEqual(READ.map((f) => ['KEY_FACT', 'EVERYONE', `${f.label}\n${f.fact}`]));
  });

  it('gives the setup\'s read each key fact with its id, so a line saying one again is named and not kept twice (round 4, group G part 2)', async () => {
    const { service, lines } = world();
    const assessAndThenRead = jest.fn(async () => undefined);
    (service as any).conversation = { assessAndThenRead };
    (service as any).events = { emit: () => true };
    await service.commit('kodi', 'kevin', { groundLabel: 'Nimbus Hosting agreement', scenario: 'CONTRACT_REVIEW', history: [], brief: 'Check the Nimbus agreement with Peter.', contributors: [], keyFacts: READ, leadsOwnWords: ['The terms are 99.9% uptime and support within 4 hours.'] } as any).catch(() => undefined);
    const given: string[] = (assessAndThenRead.mock.calls[0] as any)?.[1]?.setup?.given ?? [];
    for (const l of lines) expect(given).toContain(`Key fact ${l.id}, kept on the check-in for everybody: ${l.text.replace('\n', '. ')}`);
  });

  it('is what Kevin and Peter read under About this work, and nothing says no key facts were added', async () => {
    const { lines } = world();
    for (const [i, f] of READ.entries()) lines.push({ id: `l${i}`, kind: 'KEY_FACT', text: `${f.label}\n${f.fact}`, audience: 'EVERYONE', aboutParticipantId: null, closedAt: null, createdAt: new Date() });
    const ground = {
      id: 'nimbus', organizationId: 'kodi', label: 'Nimbus Hosting agreement', scenario: 'CONTRACT_REVIEW', brief: 'Check the Nimbus agreement with Peter.', initiatorId: 'kevin',
      initiator: { firstName: 'Kevin', lastName: 'Mutua' }, organization: { timeZone: 'Africa/Nairobi' },
      participants: [{ id: 'p-kevin', userId: 'kevin', partyType: 'INITIATOR', user: { firstName: 'Kevin', lastName: 'Mutua' } }, { id: 'p-peter', userId: 'peter', partyType: 'PARTICIPANT', user: { firstName: 'Peter', lastName: 'Otieno' } }],
    };
    const prisma: any = {
      ground: { findFirst: jest.fn(async () => ground) },
      user: { findUnique: jest.fn(async ({ where }: any) => ({ id: where.id, role: 'MEMBER', organizationId: 'kodi', email: `${where.id}@test` })) },
      groundContextItem: { findMany: jest.fn(async () => lines) },
      leadContextNote: { findMany: jest.fn(async () => []) },
      groundDocument: { findMany: jest.fn(async () => []) },
      itemEvidence: { findMany: jest.fn(async () => []) },
    };
    for (const reader of ['kevin', 'peter']) {
      const served: any = await readReferencesAndResources(prisma, { groundId: 'nimbus', userId: reader, contextEnabled: true }).catch((e) => ({ failed: String(e) }));
      expect(served.failed).toBeUndefined();
      expect(served.about.keyFacts.map((f: any) => [f.label, f.fact])).toEqual(READ.map((f) => [f.label, f.fact]));
    }
  });
});
