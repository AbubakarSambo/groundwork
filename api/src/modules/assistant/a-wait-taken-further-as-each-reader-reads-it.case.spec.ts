import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { AssistantService } from './assistant.service';
import { WhatIsTrueService } from './what-is-true.service';
import { BoardService } from '../board/board.service';
import { STUCK_AND_RAISED_FOR_SOMEBODY_WHO_DOES_NOT_RUN_IT, WHAT_IT_ASKS } from '../detectors/who-needs-you-this-week';
import { whatIsNotPlainIn } from '../reports/a-product-sentence-is-plain';
import { Logger } from '@nestjs/common';

/* The model is off on purpose; its warning is not what is being read. */
beforeAll(() => { jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined); });

/**
 * A WAIT THAT WAS TAKEN FURTHER IS SAID TO ANYBODY WHO ASKS "WHERE AM I NEEDED" (3 October 2026; widened by decision 93, row 2).
 *
 * CHANGED ON 5 OCTOBER (decision 93, row 2): it was said to whoever runs that check-in and to nobody else, and the
 * tests below for Miriam, Tom, Femi and Grace pinned "nothing". Hafsah removed that restriction. They now pin what
 * each reads instead. The names are still said only as each reader may read them, a performance plan is still not
 * listed to somebody who is not in it (the Company page keeps its row 23), and the person it is about reads
 * their own queue only. Wairimu's tests are unchanged.
 *
 * "Where am I needed" has a group for waits that were taken further. It could never show: the waits across
 * the organisation never selected `escalatedAt`, so nothing ever reached it. And its sentence said the
 * person "has raised that they are stuck", when the stamp is Groundwork's own overnight check on a wait
 * still open after 14 days (webhooks.cron.ts). The person raised it only where they said so themselves.
 *
 * Baridi Appliances. Wairimu runs "Sales team, Q3", "Performance plan, Tom" and "Westgate review" (kept in
 * the app, so never said on WhatsApp, decision 82, item 7).
 *   - Femi waits on Miriam for the signed delivery schedule (10 September), says he cannot go on without
 *     it, and Groundwork stamped it on 24 September. This is the wait taken further.
 *   - Juma waits on the finance office for the approved budget (12 September) and said himself that he
 *     took it to the head of finance. Not stamped.
 *   - Miriam waits on Tom, in Tom's performance plan, for the handover notes (16 September), stamped
 *     30 September. Tom is never told who (decision 17).
 *   - Femi waits on the Westgate landlord for the margin figures (11 September), stamped 25 September,
 *     in the check-in kept in the app.
 *   - Femi waits on Wairimu for the new price list (20 September). Not stamped: Wairimu's own queue.
 * Miriam is a colleague in the sales check-in, Tom the person a performance plan is about, Grace an admin
 * in none of them.
 */

const ORG = 'org-baridi';
const SALES = 'Sales team, Q3';
const PIP = 'Performance plan, Tom';
const KEPT = 'Westgate review';

const PEOPLE: Record<string, any> = {
  wairimu: { id: 'pe-wairimu', externalId: 'x-wairimu', email: 'wairimu@baridi.test', linkedUserId: 'u-wairimu', role: 'LEAD' },
  femi: { id: 'pe-femi', externalId: 'x-femi', email: 'femi@baridi.test', linkedUserId: 'u-femi', role: 'MEMBER' },
  miriam: { id: 'pe-miriam', externalId: 'x-miriam', email: 'miriam@baridi.test', linkedUserId: 'u-miriam', role: 'MEMBER' },
  tom: { id: 'pe-tom', externalId: 'x-tom', email: 'tom@baridi.test', linkedUserId: 'u-tom', role: 'MEMBER' },
  grace: { id: 'pe-grace', externalId: 'x-grace', email: 'grace@baridi.test', linkedUserId: 'u-grace', role: 'ADMIN' },
  george: { id: 'pe-george', externalId: 'x-george', email: 'george@baridi.test', linkedUserId: 'u-george', role: 'MEMBER' },
  juma: { id: 'pe-juma', externalId: 'x-juma', email: 'juma@baridi.test', displayName: 'Juma Otieno', linkedUserId: null, role: null },
};

const at = (day: string) => new Date(`2026-09-${day}T09:00:00.000Z`);
const row = (id: string, email: string, partyType: string, created: string, extra: any = {}) => ({
  id, userId: extra.userId ?? null, email, partyType, managingOnly: false, createdAt: at(created), ...extra,
});
const GROUNDS: Record<string, any> = {
  'g-sales': {
    id: 'g-sales', organizationId: ORG, label: SALES, overWhatsApp: null, scenario: null, initiatorId: 'u-wairimu', peersVisibleToEachOther: true,
    participants: [
      row('gs-wairimu', 'wairimu@baridi.test', 'INITIATOR', '01', { userId: 'u-wairimu' }),
      row('gs-femi', 'femi@baridi.test', 'PARTICIPANT', '02', { userId: 'u-femi' }),
      row('gs-miriam', 'miriam@baridi.test', 'PARTICIPANT', '02', { userId: 'u-miriam' }),
      row('gs-juma', 'juma@baridi.test', 'PARTICIPANT', '03'),
    ],
  },
  'g-pip': {
    id: 'g-pip', organizationId: ORG, label: PIP, overWhatsApp: null, scenario: 'PIP', initiatorId: 'u-wairimu', peersVisibleToEachOther: true,
    participants: [
      row('gp-wairimu', 'wairimu@baridi.test', 'INITIATOR', '01', { userId: 'u-wairimu' }),
      row('gp-tom', 'tom@baridi.test', 'PARTICIPANT', '02', { userId: 'u-tom' }),
      row('gp-miriam', 'miriam@baridi.test', 'PARTICIPANT', '04', { userId: 'u-miriam' }),
    ],
  },
  /* George's only check-in, run by somebody else, with nothing waiting in it (retest 24, D-12-R24-02). */
  'g-pump': {
    id: 'g-pump', organizationId: ORG, label: 'Mto Mawe pump', overWhatsApp: null, scenario: null, initiatorId: 'u-lilian', peersVisibleToEachOther: true,
    participants: [
      row('gq-george', 'george@baridi.test', 'PARTICIPANT', '02', { userId: 'u-george' }),
    ],
  },
  'g-kept': {
    id: 'g-kept', organizationId: ORG, label: KEPT, overWhatsApp: false, scenario: null, initiatorId: 'u-wairimu', peersVisibleToEachOther: true,
    participants: [
      row('gk-wairimu', 'wairimu@baridi.test', 'INITIATOR', '01', { userId: 'u-wairimu' }),
      row('gk-femi', 'femi@baridi.test', 'PARTICIPANT', '02', { userId: 'u-femi' }),
    ],
  },
};

const SIGNED_IN: Record<string, any> = {
  'femi@baridi.test': { firstName: 'Femi', lastName: 'Ade' },
  'miriam@baridi.test': { firstName: 'Miriam', lastName: 'Njeri' },
  'tom@baridi.test': { firstName: 'Tom', lastName: 'Mwangi' },
  'wairimu@baridi.test': { firstName: 'Wairimu', lastName: 'Kamau' },
};

const asParty = (g: any, email: string) => {
  const r = g.participants.find((p: any) => p.email === email);
  return { email, userId: r.userId, partyType: r.partyType, nameGiven: null, organisationGiven: null, user: SIGNED_IN[email] ?? null };
};

function aWait(groundId: string, from: string, on: string | { label: string }, what: string, day: string, extra: { status?: string; escalated?: string; triedSaid?: string } = {}) {
  const g = GROUNDS[groundId];
  const fromRow = g.participants.find((p: any) => p.email === from);
  const onRow = typeof on === 'string' ? g.participants.find((p: any) => p.email === on) : null;
  return {
    fromParticipantId: fromRow.id, onParticipantId: onRow?.id ?? null, onLabel: typeof on === 'string' ? null : on.label,
    what, status: extra.status ?? 'WAITING', createdAt: at(day), groundId,
    escalatedAt: extra.escalated ? at(extra.escalated) : null, triedSaid: extra.triedSaid ?? null,
    /* The assessment's reading of their words (F2, 2 November 2026): taken above the person it was with. */
    takenFurther: /took it to the head of/.test(extra.triedSaid ?? ''),
    ground: g,
    fromParticipant: asParty(g, from),
    onParticipant: typeof on === 'string' ? asParty(g, on) : null,
  };
}

const WAITS = [
  aWait('g-sales', 'femi@baridi.test', 'miriam@baridi.test', 'the signed delivery schedule for Westgate', '10', { status: 'BLOCKING', escalated: '24' }),
  aWait('g-sales', 'juma@baridi.test', { label: 'the finance office' }, 'the approved budget for the Karen shop', '12', { triedSaid: 'I took it to the head of finance last week.' }),
  aWait('g-pip', 'miriam@baridi.test', 'tom@baridi.test', 'the handover notes for the Gigiri account', '16', { escalated: '30' }),
  aWait('g-kept', 'femi@baridi.test', { label: 'the Westgate landlord' }, 'the Westgate margin figures', '11', { escalated: '25' }),
  aWait('g-sales', 'femi@baridi.test', 'wairimu@baridi.test', 'the new price list for Kilimani', '20'),
];

function allowed(groundId: string, w: any): boolean {
  const g = w?.groundId;
  if (!g) return true;
  if (g.notIn && g.notIn.includes(groundId)) return false;
  if (g.in && !g.in.includes(groundId)) return false;
  return true;
}

function aBaridi() {
  const prompts: string[] = [];
  const prisma: any = {
    person: {
      findFirst: jest.fn(async ({ where }: any) => Object.values(PEOPLE).find((p) => (where.id ? p.id === where.id : p.externalId === where.externalId)) ?? null),
      findMany: jest.fn(async ({ where }: any) => (where?.email?.in
        ? Object.values(PEOPLE).filter((p) => where.email.in.includes(p.email))
        : [])),
    },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => ({ role: Object.values(PEOPLE).find((p) => p.linkedUserId === where.userId_organizationId.userId)?.role ?? null })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => Object.values(GROUNDS).filter((g) => g.organizationId === where.organizationId
        && (where.overWhatsApp === undefined || g.overWhatsApp === where.overWhatsApp))),
    },
    groundDependency: { findMany: jest.fn(async ({ where }: any) => WAITS.filter((w) => allowed(w.groundId, where))) },
    checkIn: { findMany: jest.fn(async () => []) },
    commitment: { findMany: jest.fn(async () => []) },
    todo: { findMany: jest.fn(async () => []) },
    subject: { findMany: jest.fn(async () => []) },
    knowledgeCard: { findMany: jest.fn(async () => []) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'pr', ...data })) },
    assistantTurn: { count: jest.fn(async () => 3), createMany: jest.fn(async () => ({ count: 2 })) },
  };
  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): the where_am_i_needed and what_next lanes are gone. "Where am I needed" is read as a
   * question and answered on Ask's one road; the week, waits taken further included, reaches the model in the 'WHERE YOU ARE NEEDED THIS WEEK'
   * block, worded for this reader. The stand-in model answers with that block's own lines, so what the reader reads is what the block says.
   */
  const given: string[] = [];
  const engine: any = {
    extract: jest.fn(async (system: string, messages: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      prompts.push(`${system}\n${messages.map((m) => m.content).join('\n')}`);
      if (tool?.name === 'what_the_message_is') return { is: 'question' };
      if (tool?.name === 'which_to_open') return { open: [] };
      if (tool?.name !== 'answer_from_the_documents') return null;
      const content = String(messages[0].content);
      given.push(content);
      const lines = (blockOf(content, 'WHERE YOU ARE NEEDED THIS WEEK') ?? '').split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2));
      return lines.length ? { found: true, lead: lines[0], points: lines.slice(1, 5) } : { found: false, lead: '', whyNot: 'Nobody needs you this week, as far as the record shows.' };
    }),
    respond: jest.fn(async (system: string, messages: any[]) => { prompts.push(`${system}\n${messages.map((m) => m.content).join('\n')}`); throw new Error('model off'); }),
  };
  const board = new BoardService(prisma, {} as any, {} as any, {} as any);
  const service = new AssistantService(
    prisma, engine, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
    board,
    {} as any, { pendingFor: async () => [] } as any, {} as any,
    new WhatIsTrueService(prisma), {} as any, {} as any, {} as any,
    { sessionReport: jest.fn(async () => { throw new Error('no reports here'); }) } as any,
  );
  const ask = async (door: 'whatsapp' | 'app', who: string, q: string) => {
    const personId = PEOPLE[who].id;
    const r: any = door === 'whatsapp' ? await service.respondOnWhatsApp(ORG, personId, q) : await service.respond(ORG, personId, q);
    return r.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
  };
  /** The words one block gave the model, for the last question asked. */
  const block = (name: string) => blockOf(given[given.length - 1] ?? '', name);
  return { ask, prompts, given, block };
}

/** One block's own words, as the answer's prompt gave them to the model (quotedAsData). */
function blockOf(content: string, name: string): string | null {
  const after = content.split(`DOCUMENT "${name}":\n`)[1];
  return after ? (/"""\n([\s\S]*?)\n"""/.exec(after)?.[1] ?? null) : null;
}

/** The week as the model is given it, for one reader asking at one door. */
async function theWeek(door: 'whatsapp' | 'app', who: string): Promise<{ week: string; said: string; all: string }> {
  const b = aBaridi();
  const said = await b.ask(door, who, 'where am I needed');
  return { week: b.block('WHERE YOU ARE NEEDED THIS WEEK') ?? '', said, all: [said, ...b.given].join('\n') };
}

const DOORS = ['app', 'whatsapp'] as const;

const FEMI_RAISED = `- Femi Ade says they cannot go on without the signed delivery schedule for Westgate, and has been waiting on Miriam Njeri for it, in the check-in ${SALES}. Femi Ade said so on 10 September. It was still open after 14 days, so Groundwork raised it on 24 September.`;
const KEPT_RAISED = `- Femi Ade has been waiting on the Westgate landlord for the Westgate margin figures, in the check-in ${KEPT}. Femi Ade said so on 11 September. It was still open after 14 days, so Groundwork raised it on 25 September.`;
const JUMA_RAISED = `- Juma Otieno has been waiting on the finance office for the approved budget for the Karen shop, in the check-in ${SALES}. Juma Otieno said so on 12 September. They have said they took it higher.`;
const MIRIAM_RAISED = `- Miriam Njeri has been waiting on Tom Mwangi for the handover notes for the Gigiri account, in the check-in ${PIP}. Miriam Njeri said so on 16 September. It was still open after 14 days, so Groundwork raised it on 30 September.`;

function plainLines(text: string): string[] {
  return text.split('\n').map((l) => l.replace(/^- /, '').trim()).filter(Boolean)
    .flatMap((l) => whatIsNotPlainIn(l).map((f) => `${f.rule}: "${f.found}" in "${l}"`));
}

/* CHANGED 1 December 2026 (Halden round 3, group 5): each test below checks the week as the block the model is given says it to this reader, every
   need as a line of its own, and what the reader reads. Who may read whose name, and the check-in kept in the app staying off the phone, are
   unchanged. The deleted lane's fixed "Start with Femi Ade" sentence is gone; Femi's wait is still first in her week. */
describe('Wairimu, who runs every check-in here', () => {
  it('reads her own queue first, then each wait taken further, longest first, saying who raised it, in the app', async () => {
    const { week } = await theWeek('app', 'wairimu');
    expect(week).toBe([
      WHAT_IT_ASKS.WAITING_ON_YOU,
      '- Femi Ade has been waiting on you for the new price list for Kilimani. Femi Ade said so on 20 September.',
      '',
      WHAT_IT_ASKS.STUCK_AND_RAISED,
      FEMI_RAISED,
      KEPT_RAISED,
      JUMA_RAISED,
      MIRIAM_RAISED,
    ].join('\n'));
  });

  it('and on WhatsApp the same, without the check-in kept in the app', async () => {
    const wa = aBaridi();
    await wa.ask('whatsapp', 'wairimu', 'where am I needed');
    expect(wa.block('WHERE YOU ARE NEEDED THIS WEEK')).toBe([
      WHAT_IT_ASKS.WAITING_ON_YOU,
      '- Femi Ade has been waiting on you for the new price list for Kilimani. Femi Ade said so on 20 September.',
      '',
      WHAT_IT_ASKS.STUCK_AND_RAISED,
      FEMI_RAISED,
      JUMA_RAISED,
      MIRIAM_RAISED,
    ].join('\n'));
    expect(wa.prompts.filter((p) => p.includes('Westgate margin') || p.includes('Westgate landlord'))).toEqual([]);
  });

  it('"what should I do next" still has her own queue first', async () => {
    for (const door of DOORS) {
      const b = aBaridi();
      const said = await b.ask(door, 'wairimu', 'what should I do next');
      expect(b.block('WHERE YOU ARE NEEDED THIS WEEK')?.split('\n').slice(0, 2)).toEqual([WHAT_IT_ASKS.WAITING_ON_YOU, '- Femi Ade has been waiting on you for the new price list for Kilimani. Femi Ade said so on 20 September.']);
      expect(said.split('\n')[0]).toBe('Femi Ade has been waiting on you for the new price list for Kilimani. Femi Ade said so on 20 September.');
    }
  });
});

const WESTGATE_RAISED_TO_A_STRANGER = `- Somebody in ${KEPT} has been waiting on the Westgate landlord for the Westgate margin figures. Somebody in ${KEPT} said so on 11 September. It was still open after 14 days, so Groundwork raised it on 25 September.`;
const HEADING_FOR_OTHERS = STUCK_AND_RAISED_FOR_SOMEBODY_WHO_DOES_NOT_RUN_IT;

describe('Miriam, the person waited on and a colleague in the sales check-in', () => {
  it('reads Femi waiting on her, and now also each wait taken further, named as she may read it', async () => {
    const app = await theWeek('app', 'miriam');
    expect(app.week).toBe([
      WHAT_IT_ASKS.WAITING_ON_YOU,
      '- Femi Ade has been waiting on you for the signed delivery schedule for Westgate. Femi Ade said so on 10 September.',
      '',
      HEADING_FOR_OTHERS,
      WESTGATE_RAISED_TO_A_STRANGER,
      JUMA_RAISED,
    ].join('\n'));
    /* Her own wait on Tom is hers, not somebody needing her, and the performance plan is hers to read only as a colleague in it. */
    expect(app.week).not.toContain('Gigiri');
    expect(app.said).not.toContain('Gigiri');
    const phone = await theWeek('whatsapp', 'miriam');
    expect(phone.week).toBe([
      WHAT_IT_ASKS.WAITING_ON_YOU,
      '- Femi Ade has been waiting on you for the signed delivery schedule for Westgate. Femi Ade said so on 10 September.',
      '',
      HEADING_FOR_OTHERS,
      JUMA_RAISED,
    ].join('\n'));
  });
});

describe('Tom, the person a performance plan is about', () => {
  it('is never told who waits on him there, and reads the waits taken further elsewhere without a colleague named', async () => {
    for (const door of DOORS) {
      const { week, said, all } = await theWeek(door, 'tom');
      expect(week).toContain([
        WHAT_IT_ASKS.WAITING_ON_YOU,
        `- Somebody in ${PIP} has been waiting on you for the handover notes for the Gigiri account. Somebody in ${PIP} said so on 16 September.`,
      ].join('\n'));
      expect(week).toContain(HEADING_FOR_OTHERS);
      expect(week).toContain(`- Somebody in ${SALES} says they cannot go on without the signed delivery schedule for Westgate, and has been waiting for it. Somebody in ${SALES} said so on 10 September. It was still open after 14 days, so Groundwork raised it on 24 September.`);
      /* CHANGED 23 December 2026 (D-12-R24-02): this pinned Juma's wait, which only Juma says he took higher, as read by Tom, who is not in
         the sales check-in. Decision 93, row 2, opened what Groundwork raised; a wait only the person raised stays with its check-in. */
      expect(all).not.toMatch(/Karen shop|finance office/);
      expect(said).toContain(`Somebody in ${PIP} has been waiting on you for the handover notes for the Gigiri account. Somebody in ${PIP} said so on 16 September.`);
      /* Nobody's name, anywhere he reads or the model is given. */
      expect(all).not.toMatch(/Miriam|Njeri|Femi|Juma/);
    }
  });
});

describe('Femi, whose own waits were taken further', () => {
  it('is not told about his own wait as somebody needing him, and reads the one that is not his', async () => {
    for (const door of DOORS) {
      const { week, said } = await theWeek(door, 'femi');
      expect(week).toBe([HEADING_FOR_OTHERS, JUMA_RAISED].join('\n'));
      /* The stand-in's lead is the block's first line, kept whole, every sentence of it (D-047: the lead was cut to its first sentence). */
      expect(said).toBe(`Juma Otieno has been waiting on the finance office for the approved budget for the Karen shop, in the check-in ${SALES}. Juma Otieno said so on 12 September. They have said they took it higher.`);
      expect(week).not.toMatch(/Westgate margin|signed delivery|Gigiri/);
    }
  });
});

describe('Grace, an admin who runs none of these check-ins', () => {
  it('reads each wait taken further by name, except the performance plan she is not in', async () => {
    for (const door of DOORS) {
      const { week, all } = await theWeek(door, 'grace');
      expect(week).toContain(HEADING_FOR_OTHERS);
      expect(week).toContain(FEMI_RAISED);
      /* CHANGED 23 December 2026 (D-12-R24-02): this pinned JUMA_RAISED here. Grace is in none of these check-ins, and only Juma says he took
         his wait higher; Groundwork did not raise it. */
      expect(all).not.toMatch(/Karen shop|finance office/);
      expect(all).not.toMatch(/Gigiri|Tom Mwangi/);
      expect(all.includes('Westgate margin')).toBe(door === 'app');
    }
  });
});

describe('George, a member who is only in another check-in (retest 24, D-12-R24-02)', () => {
  it('is never told a wait somebody says they took higher in a check-in he is not in, nor whom it is on, and reads what Groundwork raised without a name', async () => {
    for (const door of DOORS) {
      const { week, all } = await theWeek(door, 'george');
      /* Juma's wait on the finance office: said in the sales check-in, raised only by Juma's own words. */
      expect(all).not.toMatch(/Karen shop|finance office|Juma/);
      /* What Groundwork raised reaches everybody who asks (decision 93, row 2), with nobody in it named to him. */
      expect(week).toContain(`- Somebody in ${SALES} says they cannot go on without the signed delivery schedule for Westgate, and has been waiting for it. Somebody in ${SALES} said so on 10 September. It was still open after 14 days, so Groundwork raised it on 24 September.`);
      expect(all).not.toMatch(/Femi|Miriam|Njeri|Gigiri/);
    }
  });
});

describe('for every reader, at either door', () => {
  it('never says the person raised what Groundwork raised, never an address, and only plain sentences', async () => {
    for (const who of Object.keys(PEOPLE)) {
      for (const door of DOORS) {
        const { week, said } = await theWeek(door, who);
        for (const text of [week, said]) {
          expect(text).not.toMatch(/has raised that they are stuck/);
          expect(text).not.toMatch(/@/);
          expect(plainLines(text)).toEqual([]);
        }
      }
    }
  });
});

describe('the same wait said twice', () => {
  it('keeps the stamp and the words that say it was taken further, whichever mention carries them', () => {
    const { whatThePlaceIsWaitingOn } = jest.requireActual('../board/what-the-whole-place-is-waiting-on');
    const base = { fromParticipantId: 'p1', onParticipantId: null, onLabel: 'the finance office', status: 'WAITING', groundId: 'g', groundLabel: SALES, fromPersonKey: 'femi@baridi.test', onPersonKey: null };
    const [w] = whatThePlaceIsWaitingOn([
      { ...base, what: 'the approved budget for the Karen shop', createdAt: at('10'), escalatedAt: null, triedSaid: 'I emailed them.' },
      { ...base, what: 'the approved budget for the Karen shop', createdAt: at('20'), escalatedAt: at('25'), triedSaid: 'I took it to the head of finance.', takenFurther: true },
    ], at('30'));
    expect(w.escalatedAt).toEqual(at('25'));
    expect(w.triedSaid).toBe('I took it to the head of finance.');
    expect(w.createdAt).toEqual(at('10'));
  });
});
