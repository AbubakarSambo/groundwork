import { anEmailAsRead } from '../engagement/an-email-as-it-is-read-for-specs';
import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { writeTheRisks, afterTheRecordChanged, theRisksAsThisReaderReadsThem, theRiskKeptOn, onlyTheRisksThatHold, RISK_KEPT, RISK_WRITER_VERSION, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { answeringBothReadings } from './the-risk-writers-two-readings.stand-in';
import * as theOneCount from '../reports/how-many-have-answered';
import { theDirectMorningFor, aRiskToldKey } from '../engagement/the-direct-morning';
import { everythingOutstandingFor, sendTheDirectMorningTo } from '../engagement/the-leads-daily-nudge';
import { tellTheLeadsTheSameDay } from '../engagement/a-risk-told-the-same-day';
import { RoundDigestService } from '../email/round-digest.service';
import { digestBody } from '../email/nothing-lands-at-3am';
import { buildTheOfficeItemsBoard } from './an-offices-open-items';
import { KEY } from '../engagement/a-message-sent-once';
import { theRecordTheyMayRead } from '../assistant/a-question-is-answered-from-the-documents';
import { theRisksOnTheirOwnWorkBlock, theRisksThisReaderMayRead } from './the-risk-writer';
import { makeService, theCohort, person } from '../reports/__fixtures__/a-cohort-for-the-session-report';
import { theWholeCheckIn } from '../reports/the-whole-check-in-is-read';
import { whatIsOutstandingFor } from '../engagement/the-leads-daily-nudge';
import { readFileSync } from 'fs';
import { join } from 'path';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * THE RISK WRITER READS HER RULES AND THE DATE (Halden round 3, group 11).
 *
 * Ebele Dagogo Tamuno runs Halden's Abuja office. In round 2 no risk reached her unasked in time: the Form M for the irrigation pumps expired
 * on 15 October, the MV Kribi Star came closer with ₦600,000 a day at stake, and a letter addressed to the Group President sat for fifteen
 * days, while her mornings listed who waits on whom and her "check-in is complete" emails said "Nothing is flagged for attention".
 *
 * The model here is a stand-in that reads only what the writer hands it (today's date, the items' dates and money, her rules and the history's
 * lessons) and works the date out from them, as the real one is told to. What is checked is what Ebele and Musa read.
 */

const ORG = 'org-halden';
const EBELE = { id: 'u-ebele', firstName: 'Ebele', lastName: 'Dagogo Tamuno', email: 'ebele@halden.test', phoneNumber: null, deletedAt: null, isActive: true };
const IDEC_BRIEF = 'Alert the lead when a ship arrives before its certificate, a Form M is close to expiry, or a business unit has not paid two weeks after approval.';
const FED_BRIEF = 'Routine invitations the team answers. Flag items addressed to the Group President the same day.';
const HISTORY = '## Rules agreed\n- After the Bonny Spirit demurrage in 2025, the office agreed to raise any IDEC item without a certificate 21 days before its ship\'s ETA. This is from the note on the Bonny Spirit demurrage.';

interface Ground { id: string; label: string; brief: string; items: any[]; participants: any[] }

function aRecord(grounds: Ground[], extra: { lapsed?: any[] } = {}) {
  const settings = new Map<string, any>();
  const updates: any[] = [];
  const items = () => grounds.flatMap((g) => g.items.map((i) => ({ ...i, groundId: g.id })));
  const ground = (id: string) => grounds.find((g) => g.id === id);
  const tables: Record<string, any> = {
    ground: {
      findUnique: async ({ where }: any) => {
        const g = ground(where.id);
        return g ? { id: g.id, label: g.label, organizationId: ORG, initiatorId: EBELE.id, brief: g.brief, whatACompleteAnswerHolds: null, kindOfWork: null, scenario: 'ACCOUNTABILITY_LOOP', workingDays: null, overWhatsApp: false, cadence: 'WEEKLY', cadenceDays: null, participants: g.participants } : null;
      },
      findMany: async () => grounds.map((g) => ({ id: g.id, label: g.label, organizationId: ORG, initiatorId: EBELE.id, scenario: 'ACCOUNTABILITY_LOOP', overWhatsApp: false, workingDays: [1, 2, 3, 4, 5, 6], timelineDays: null, cadence: 'WEEKLY', cadenceDays: null, workStages: null, participants: g.participants, status: 'ACTIVE' })),
    },
    workItem: {
      findMany: async ({ where }: any) => items().filter((i) => !where?.groundId || i.groundId === where.groundId),
      findUnique: async ({ where }: any) => items().find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => {
        for (const g of grounds) for (const i of g.items) if (i.id === where.id) Object.assign(i, data);
        updates.push({ id: where.id, data });
        return {};
      },
    },
    groundParticipant: {
      findMany: async ({ where }: any) => (where?.inviteToken ? (extra.lapsed ?? []).filter((p) => !p.inviteLapsedToldAt && p.groundId === where.groundId)
        : grounds.filter((g) => !where?.groundId || g.id === where.groundId).flatMap((g) => g.participants).filter((p) => !where?.userId || typeof where.userId !== 'string' || p.userId === where.userId)),
      updateMany: async ({ where, data }: any) => { for (const p of extra.lapsed ?? []) if (where.id.in.includes(p.id)) Object.assign(p, data); return {}; },
    },
    groundContextItem: { findMany: async () => [] },
    ...usersWhoBelongAtHome({ findUnique: async () => EBELE, findMany: async () => [] }),
    organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }), findMany: async () => [] },
    platformSetting: {
      findUnique: async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null),
      create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('P2002'); settings.set(data.key, data.value); return data; },
      update: async ({ where, data }: any) => { settings.set(where.key, data.value); return data; },
      /* The last morning that went is read by key, newest first (what-the-morning-said.ts). */
      findMany: async ({ where, take }: any) => [...settings.entries()].filter(([k]) => k.startsWith(where.key.startsWith) && k < where.key.lt)
        .sort(([a], [b]) => b.localeCompare(a)).slice(0, take ?? Infinity).map(([key, value]) => ({ key, value })),
    },
  };
  /* Anything else the readers ask for is empty, as it is on a check-in that holds only these items. */
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, settings, updates };
}

/**
 * THE STAND-IN MODEL. It reads only what it is given: today's date, each item's ETA, expiry, cost per day and addressee, her rules and the
 * history's lessons, and works out the latest useful date from them.
 *
 * Changed 24 December 2026 (one-source plan, step 4, part 1). The writer hands the account as JSON and each sentence says its facts as
 * pointers to it (the item's name and its details), filled in when it is read; so the stand-in reads the JSON and writes parts, and what
 * Ebele and Musa read says the item's name and each detail as the account does ("on Saturday 5 December", never the model's own "on 5
 * December"). Changed again the same day: each sentence is its facts, said by Groundwork, then the writer's own words, so the stand-in
 * writes sentences and the words around each detail now follow it.
 */
const theAccountGiven = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!);
function aModelThatReadsWhatItIsGiven(seen: string[]): any {
  return answeringBothReadings({
    extract: async (system: string, messages: any[]) => {
      expect(system).toBe(THE_RISK_WRITER_PROMPT);
      const content = String(messages[0].content);
      seen.push(content);
      const today = /TODAY: (\d{4}-\d{2}-\d{2})/.exec(content)![1];
      const minus = (d: string, n: number) => new Date(new Date(`${d}T12:00:00Z`).getTime() - n * 86_400_000).toISOString().slice(0, 10);
      const risks: any[] = [];
      for (const item of theAccountGiven(content).items) {
        const id = item.id;
        const owner = /^\[([^\]]+)\]/.exec(item.owner ?? '')?.[1];
        const detail = (label: string) => item.details.find((d: any) => d.label === label)?.value as string | undefined;
        const the = (label: string) => ({ fact: 'detail', ref: id, label });
        /* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the stand-in says the item's details itself, in the
           record's words, as the real writer now does, so what each reader reads is unchanged. */
        const lc = (l: string) => l.replace(/^(?![A-Z]{2,}\b)./, (c) => c.toLowerCase());
        const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
        const forIt = (labels: string[]) => `For ${item.name}, ${and(labels.map((l) => `the ${lc(l)} is ${detail(l)}`))}. `;
        /* Every day is handed to it in words, "Saturday 5 December", never in figures (R7-9), and with no year in today's year (D-03-R17-04). */
        const year = /^TODAY: (\d{4})/m.exec(content)?.[1];
        const aDay = (words?: string) => (words ? new Date(`${/\d{4}$/.test(words) ? words : `${words.replace(/^\w+day /, '')} ${year}`} 12:00 UTC`).toISOString().slice(0, 10) : undefined);
        const eta = aDay(detail('ETA'));
        const expiry = aDay(detail('Expiry'));
        const perDay = detail('Cost per day')?.replace(/[^\d]/g, '');
        if (eta && /21 days before its ship's ETA/.test(content)) {
          const says = [{ about: [...(detail('Vessel') ? [the('Vessel')] : []), the('ETA'), ...(perDay ? [the('Cost per day')] : [])], says: `${forIt([...(detail('Vessel') ? ['Vessel'] : []), 'ETA', ...(perDay ? ['Cost per day'] : [])])}Their certificate is not out, because the revalidated Form M is still with the bank.` }];
          risks.push({
            item: id, latest_useful_date: minus(eta, 21), cost: perDay ? { amount: Number(perDay), currency: '₦', per: 'day' } : undefined,
            says_to_the_lead: says, says_to_the_team: says,
            rests_on: 'history',
            rests_on_says_to_the_lead: 'After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out.',
            rests_on_says_to_the_team: 'After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out.', who_acts: owner,
          });
        } else if (expiry && expiry >= today && expiry <= minus(today, -7) && /Form M is close to expiry/.test(content)) {
          const says = [{ about: [the('Form M'), the('Expiry')], says: `${forIt(['Form M', 'Expiry'])}The application is still under review.` }];
          risks.push({
            item: id, latest_useful_date: minus(expiry, 7), says_to_the_lead: says, says_to_the_team: says,
            rests_on: 'brief',
            rests_on_says_to_the_lead: 'Your own rule is to be told when a Form M is close to expiry.',
            rests_on_says_to_the_team: 'The lead\'s own rule is to be told when a Form M is close to expiry.', who_acts: owner,
          });
        } else if (/Group President/.test(detail('Addressed to') ?? '') && /Group President the same day/.test(content)) {
          const says = [{ about: [the('From'), the('Addressed to')], says: `${forIt(['From', 'Addressed to'])}It asks for a reply about the Minister's roundtable.` }];
          risks.push({
            item: id, latest_useful_date: today, says_to_the_lead: says, says_to_the_team: says,
            rests_on: 'brief',
            rests_on_says_to_the_lead: 'Your own rule is that anything addressed to the Group President reaches you the same day.',
            rests_on_says_to_the_team: 'The lead\'s own rule is that anything addressed to the Group President reaches the lead the same day.', who_acts: 'lead',
          });
        }
      }
      return { risks };
    },
  });
}

/* What each sentence above reads, its facts filled in from the account. */
const PUMPS = 'For IDEC-2026-035 irrigation pumps, the vessel is MV Kribi Star, the ETA is Saturday 5 December and the cost per day is ₦600,000. Their certificate is not out, because the revalidated Form M is still with the bank.';
const FORM_M = 'For IDEC-2026-035 irrigation pumps, the form M is MF20260010466 and the expiry is Thursday 15 October. The application is still under review.';
const LETTER = 'For MITI invitation to the Minister\'s roundtable, the from is MITI and the addressed to is the Group President. It asks for a reply about the Minister\'s roundtable.';

const MUSA = { id: 'p-musa', userId: 'u-musa', nameGiven: 'Musa', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', user: { firstName: 'Musa', lastName: 'Bello' } };
const CHINEDU = { id: 'p-chinedu', userId: 'u-chinedu', nameGiven: 'Chinedu', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', user: { firstName: 'Chinedu', lastName: 'Okafor' } };
const EBELES_ROW = { id: 'p-ebele', userId: EBELE.id, nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', user: { firstName: 'Ebele', lastName: 'Dagogo Tamuno' } };

const thePumps = (fields: Record<string, string>): any => ({
  id: 'i-035', kind: 'office item', name: 'IDEC-2026-035 irrigation pumps', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'p-musa', createdAt: new Date('2026-09-28T09:00:00Z'),
  fields: { 'Business unit': 'Halden Sugar', 'What is asked': 'duty exemption for the irrigation pumps', ...fields },
});
const idec = (item: any): Ground => ({ id: 'g-idec', label: 'IDEC import duty exemptions', brief: IDEC_BRIEF, items: [item], participants: [EBELES_ROW, MUSA] });
const history = async () => HISTORY;

describe('the risk writer reads her rules and the date', () => {
  it('the Kribi Star: 21 days before the ETA, from the history\'s lesson, with ₦600,000 a day, on 14 November', async () => {
    const { prisma } = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    const seen: string[] = [];
    const now = new Date('2026-11-14T06:00:00Z');
    expect(await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven(seen)), history }, 'g-idec', now)).toBe(1);
    /* What the model was given: today, the item's dates and money, her rule and the history's lesson. */
    expect(seen[0]).toContain('TODAY: 2026-11-14, Saturday 14 November 2026.');
    expect(theAccountGiven(seen[0]).items[0].details).toEqual(expect.arrayContaining([{ label: 'ETA', value: 'Saturday 5 December' }, { label: 'Cost per day', value: '₦600,000' }]));
    expect(seen[0]).not.toMatch(/2026-12-05/);
    expect(seen[0]).toContain(`[brief] ${IDEC_BRIEF}`);
    expect(seen[0]).toContain('21 days before its ship\'s ETA');
    /* Kept on the item, the one store, with no name in it. */
    const kept = theRiskKeptOn((await prisma.workItem.findUnique({ where: { id: 'i-035' } })).fields)!;
    expect(kept).toMatchObject({ actBy: '2026-11-14', cost: { minor: 60000000, currency: 'NGN', per: 'day' }, actsParticipantId: 'p-musa', restsOnShared: false, writtenWith: RISK_WRITER_VERSION });
    expect(JSON.stringify(kept)).not.toMatch(/Musa|Ebele/);
    /* What Ebele reads. */
    const [hers] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: true, participantId: null }, now);
    expect(hers.text).toBe(
      PUMPS + ' '
      + 'Today, Saturday 14 November, is the latest useful day to act. '
      + 'After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out. Musa is the one to act on it.',
    );
    /* Musa reads it on his own item, as his to act on, and not the history, which is the lead's. Chinedu, whose item it is not, reads nothing. */
    const [musas] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    expect(musas.text).toBe(PUMPS + ' Today, Saturday 14 November, is the latest useful day to act. It is yours to act on.');
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-chinedu' }, now)).toEqual([]);
  });

  it('a Form M within 7 days of expiry: on 8 October, from her own rule, said as hers to her and not to Musa', async () => {
    const { prisma } = aRecord([idec(thePumps({ 'Form M': 'MF20260010466', Expiry: '2026-10-15' }))]);
    const now = new Date('2026-10-08T06:00:00Z');
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history: async () => null }, 'g-idec', now);
    const [hers] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: true, participantId: null }, now);
    expect(hers.text).toBe(`${FORM_M} Today, Thursday 8 October, is the latest useful day to act. Your own rule is to be told when a Form M is close to expiry. Musa is the one to act on it.`);
    const [musas] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    expect(musas.text).not.toMatch(/rule|Ebele/);
    /* A day later it has passed, and says so. */
    const [later] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: true, participantId: null }, new Date('2026-10-09T06:00:00Z'));
    expect(later.text).toContain('The latest useful day to act was Thursday 8 October, so it needs acting on now.');
  });

  it('a letter to the Group President: the same day it arrived, from her own rule, hers to act on', async () => {
    const letter = { id: 'i-g3', kind: 'office item', name: 'MITI invitation to the Minister\'s roundtable', stage: 'Logged', dueAt: new Date('2026-11-24T00:00:00Z'), ownerParticipantId: 'p-chinedu', fields: { From: 'MITI', 'Addressed to': 'the Group President' } };
    const fed: Ground = { id: 'g-fed', label: 'Federal ministries', brief: FED_BRIEF, items: [letter], participants: [EBELES_ROW, CHINEDU] };
    const { prisma } = aRecord([fed]);
    const now = new Date('2026-11-04T10:00:00Z');
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history: async () => null }, 'g-fed', now);
    const [hers] = await theRisksAsThisReaderReadsThem(prisma, 'g-fed', { runsIt: true, participantId: null }, now);
    expect(hers.text).toBe(`${LETTER} Today, Wednesday 4 November, is the latest useful day to act. Your own rule is that anything addressed to the Group President reaches you the same day. It is yours to act on.`);
    /* Chinedu, whose item it is, reads it with Ebele named as the one to act, and not her private rule. */
    const [his] = await theRisksAsThisReaderReadsThem(prisma, 'g-fed', { runsIt: false, participantId: 'p-chinedu' }, now);
    expect(his.text).toBe(`${LETTER} Today, Wednesday 4 November, is the latest useful day to act. Ebele is the one to act on it.`);
  });

  it('keeps only what holds: a live item, a real day, a figure in its own currency, somebody in the check-in', () => {
    /* Changed 6 December 2026 (round 8, group E review): the team's sentences come from their own reading (theTeamsSentences), so they
       are handed in beside the lead's risks, never on them. */
    const held = onlyTheRisksThatHold([
      { item: 'i-gone', says_to_the_lead: 'x', latest_useful_date: '2026-11-14', rests_on: 'record', who_acts: 'lead' },
      { item: 'i-035', says_to_the_lead: 'x', latest_useful_date: '14 November', rests_on: 'record', who_acts: 'lead' },
      { item: 'i-035', says_to_the_lead: 'It may cost money', latest_useful_date: '2026-11-14', cost: { amount: -5, currency: '₦', per: 'day' }, rests_on: 'made-up', rests_on_says_to_the_lead: 'A rule nobody gave.', who_acts: 'p-nobody' },
    ], { itemIds: new Set(['i-035']), people: new Set(['p-musa']), rules: new Map([['brief', { shared: false }]]) }, new Date('2026-11-14T06:00:00Z'), null,
    [{ item: 'i-035', says_to_the_team: 'It may cost money', rests_on_says_to_the_team: 'A rule nobody gave.' }]);
    expect([...held.keys()]).toEqual(['i-035']);
    /* Changed 24 December 2026 (one-source plan, step 4): a sentence is kept as the sentences the model gave, its facts and its own words, and made whole when it is read. */
    expect(held.get('i-035')).toMatchObject({ says: { toTheLead: [{ about: [], says: 'It may cost money' }], toTheTeam: [{ about: [], says: 'It may cost money' }] }, cost: null, restsOn: null, actsParticipantId: null });
  });

  /* A stage that reads done is somebody's word (Msingi round 9, R9-4): the item is still read, and whether it keeps a risk is the model's reading. */
  it('reads an item that is done like any other: it keeps the risk the model reads on it, loses it when the model reads none, and keeps what it had when the model gives nothing', async () => {
    const item = thePumps({ ETA: '2026-12-05' });
    const { prisma } = aRecord([idec(item)]);
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', new Date('2026-11-10T06:00:00Z'));
    expect(item.fields[RISK_KEPT]).toBeDefined();
    expect(await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing({ extract: async () => null }), history }, 'g-idec', new Date('2026-11-11T06:00:00Z'))).toBeNull();
    expect(item.fields[RISK_KEPT]).toBeDefined();
    item.stage = 'Done';
    const seen: string[] = [];
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven(seen)), history }, 'g-idec', new Date('2026-11-12T06:00:00Z'));
    expect(theAccountGiven(seen[0]).items[0]).toMatchObject({ id: 'i-035', stands: "done, as Musa said, with nothing filed that shows it yet" });
    expect(item.fields[RISK_KEPT]).toBeDefined();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing({ extract: async () => ({ risks: [] }) as any }), history }, 'g-idec', new Date('2026-11-13T06:00:00Z'));
    expect(item.fields[RISK_KEPT]).toBeUndefined();
  });
});

describe('the morning, Today and the "check-in is complete" email read the same stored risk', () => {
  const now = new Date('2026-11-10T06:30:00Z');
  const KRIBI = PUMPS + ' The latest useful day to act is Saturday 14 November. After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out. Musa is the one to act on it.';
  async function written(extra: { lapsed?: any[] } = {}) {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))], extra);
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', now);
    return r;
  }

  it('the morning says it first under "Needs you today", with the lapsed invitations in one line', async () => {
    const lapsed = [
      { id: 'p-amal', groundId: 'g-idec', userId: null, email: 'amal@halden.test', nameGiven: 'Amal', inviteToken: 't1', inviteTokenExpiresAt: new Date('2026-09-14T00:00:00Z'), inviteLapsedToldAt: null, leftAt: null },
      { id: 'p-abubakar', groundId: 'g-idec', userId: null, email: 'abubakar@halden.test', nameGiven: 'Abubakar', inviteToken: 't2', inviteTokenExpiresAt: new Date('2026-09-14T00:00:00Z'), inviteLapsedToldAt: null, leftAt: null },
      /* Musa joined: his invitation is not lapsed, whatever its date. */
      { id: 'p-musa-invite', groundId: 'g-idec', userId: 'u-musa', email: 'musa@halden.test', nameGiven: 'Musa', inviteToken: 't3', inviteTokenExpiresAt: new Date('2026-09-14T00:00:00Z'), inviteLapsedToldAt: null, leftAt: null },
    ];
    const { prisma } = await written({ lapsed });
    const m = (await theDirectMorningFor(prisma, { groundId: 'g-idec', leadUserId: EBELE.id, board: {}, now }))!;
    const needs = m.parts.find((p) => p.key === 'needsYou')!;
    expect(needs.lead).toBe('Needs you today:');
    expect(needs.lines[0].text).toBe(KRIBI);
    expect(needs.lines.map((l) => l.text)).toContain('The invitations to Amal and Abubakar lapsed before they joined. If you still want them in, reply "send them again" and I will.');
    expect(m.subjectAfterTheName).toBe('IDEC-2026-035 irrigation pumps needs acting on by 14 November');
    /* Recording 14, F2.6: the morning marks every risk it tells, due or not, so her close message never tells it again beside it. */
    expect(m.toldWhenItGoes?.risks).toEqual([aRiskToldKey('i-035')]);
  });

  it('Today says the same sentence, first in what needs her', async () => {
    const { prisma } = await written();
    const today = (await everythingOutstandingFor(prisma, { userId: EBELE.id, organizationId: ORG }, { boards: {} as any }, now))!;
    expect(today.needsYou[0]).toBe(KRIBI);
    expect(today.about.needsYou[0]).toMatchObject({ kind: 'risk', ids: ['i-035'] });
    /* And no wait is counted as a risk. */
    expect(today.risks.join(' ')).not.toMatch(/waiting/);
  });

  it('the "check-in is complete" email counts it, with its day, for Ebele and for Musa, and never says "Nothing is flagged"', async () => {
    /* On the day it is written (10 November), so 14 November is still to come, as it was for Ebele.
       CHANGED (recording 14, F2.6): sent in the afternoon, after the morning's hours. At half past seven, before her morning, her morning
       carries the risk and the close message says none, so the same risk never reaches her twice in one minute. */
    jest.useFakeTimers({ now: new Date('2026-11-10T13:30:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'clearImmediate', 'queueMicrotask', 'hrtime', 'performance'] });
    const { prisma } = await written();
    (prisma as any).ground.findUnique = async () => ({ organizationId: ORG, label: 'IDEC import duty exemptions', initiatorId: EBELE.id, participants: [{ id: 'p-ebele', userId: EBELE.id, email: EBELE.email, user: { firstName: 'Ebele' } }, { id: 'p-musa', userId: 'u-musa', email: 'musa@halden.test', user: { firstName: 'Musa' } }, { id: 'p-chinedu', userId: 'u-chinedu', email: 'chinedu@halden.test', user: { firstName: 'Chinedu' } }] });
    (prisma as any).person = { findFirst: async ({ where }: any) => ({ externalId: where.email, timezone: 'Africa/Lagos' }) };
    (prisma as any).emailPreference = { findUnique: async () => ({ unsubscribedAt: null, roundDigest: true, nudges: true, quietBeforeHour: 0, quietAfterHour: 23 }) };
    const sent: { to: string; body: string }[] = [];
    /* Who was asked and who answered come from the one count (howManyHaveAnswered, round 8 R7-7); here both people asked answered. */
    const count = jest.spyOn(theOneCount, 'howManyHaveAnswered').mockResolvedValue({ expected: 2, expectedIds: ['p-musa', 'p-chinedu'], answeredIds: ['p-musa', 'p-chinedu'], declinedIds: [] } as any);
    const digest = new RoundDigestService(prisma, { sendRoundDigest: async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, body: `${mail.subject}\n${anEmailAsRead(mail).words}` }); } } as any, { get: () => 'https://app.test' } as any);
    await digest.onRoundCompleted({ groundId: 'g-idec', sessionNumber: 11, participantCount: 2, accountsGiven: 2 } as any);
    count.mockRestore();
    const to = (who: string) => sent.find((s) => s.to === who)!.body;
    /* CHANGED (channels month, run 11, R11-7): the person who runs the check-in reads the risk itself, as on the board and in her weekly
       letter, and the link is an extra; the count is not said again beside it. The people now carry their first names, so Musa is named. */
    expect(to(EBELE.email)).toBe([
      'Everybody has checked in: IDEC import duty exemptions',
      'Everybody has checked in',
      '2 of 2 took part',
      'What could go wrong',
      `${PUMPS} The latest useful day to act is Saturday 14 November. After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out. Musa is the one to act on it.`,
      'See the board',
    ].join('\n'));
    /* CHANGED (channels month, run 12, R12-7): this pinned the count with the risk behind the board's link, which was the fault. Somebody who does not run the check-in now reads the risk on their own part itself, as the board says it to them; the day is the same. */
    expect(to('musa@halden.test')).toContain(`What could go wrong\n${PUMPS} The latest useful day to act is Saturday 14 November. It is yours to act on.`);
    expect(to('musa@halden.test')).not.toContain('demurrage');
    /* Chinedu has no item it is on, so he is told nothing about it, and nothing that says nothing.
       CHANGED (channels month, run 13, R13-7, commit 1fb375c7c): somebody asked in the check-in is now told their own part first, and the
       link reads "You can read all of it". This pinned the message from before that change. */
    expect(to('chinedu@halden.test')).toBe([
      'Everybody has checked in: IDEC import duty exemptions',
      'Everybody has checked in',
      '2 of 2 took part',
      'Your answer is in.',
      'See the board',
    ].join('\n'));
    expect(sent.map((s) => s.body).join(' ')).not.toMatch(/Nothing is flagged/);
    jest.useRealTimers();
  });

  /* CHANGED (20-day run, retest 12, D-12-R12-03): the office board wrote the risk as a card of its own in What needs you, and Today's share,
     drawn in the same panel, said it again. The share is the one writer now, so the board's own rows leave the item out, and the risk is on its row.
     CHANGED AGAIN 27 December 2026 (recording 22, F5.E5A): the board says it as the item's own row, named by the item, and the page leaves Today's
     copy of it out by that id, so an admin who runs the check-in without leading it reads it too, and it is still said once. */
  it('the board reads it on the item, says it once in What needs you by the item\'s id, and shows it only on Musa\'s own row for Musa', () => {
    const rows = [{ id: 'i-035', name: 'IDEC-2026-035 irrigation pumps', stage: 'Waiting on someone else', ownerParticipantId: 'p-musa', dueAt: null, fields: {}, proof: [], lastSaidOn: '2026-11-05' }] as any;
    const lead = buildTheOfficeItemsBoard({ rows, risks: new Map([['i-035', { text: KRIBI, actBy: '2026-11-14' }]]), people: [{ id: 'p-musa', firstName: 'Musa' }] as any, now, zone: 'Africa/Lagos', reader: { runsIt: true, participantId: 'p-ebele' } });
    expect(lead.needsYou.rows).toEqual([{ title: KRIBI, says: '' }]);
    expect(lead.needsYou.refs).toEqual(['item-i-035']);
    expect(lead.every.rows[0].inTheWay).toBe(KRIBI);
    const musa = buildTheOfficeItemsBoard({ rows, risks: new Map(), people: [{ id: 'p-musa', firstName: 'Musa' }] as any, now, zone: 'Africa/Lagos', reader: { runsIt: false, participantId: 'p-musa' } });
    expect(musa.needsYou.rows).toEqual([]);
  });

  it('Ask\'s standing summary reads it too: Ebele all of it, Musa his own item\'s, without her rule', async () => {
    const { prisma } = await written();
    const standing = async (userId: string) => (await theRecordTheyMayRead(prisma, { organizationId: ORG, userId }, now)).map((d) => d.standing ?? '').join('\n');
    expect(await standing(EBELE.id)).toContain(`A RISK ON THE RECORD, read against today:\n- On IDEC-2026-035 irrigation pumps: ${KRIBI}`);
    const musas = await standing('u-musa');
    expect(musas).toContain(`- On IDEC-2026-035 irrigation pumps: ${PUMPS} The latest useful day to act is Saturday 14 November. It is yours to act on.`);
    expect(musas).not.toMatch(/demurrage|office agreed/);
  });

  it('a digest with no risk on it says nothing about attention', () => {
    expect(digestBody({ groundLabel: 'Finance', sessionNumber: 3, participantCount: 1, needsAttention: 0, permalink: 'https://app.test/grounds/g' })).toBe('Everyone has checked in for check-in 3 of Finance.\n1 person took part.\nRead it on the check-in\'s board at https://app.test/grounds/g');
  });
});

describe('a morning with nothing new that needs her is not sent', () => {
  it('goes on the first morning with the risk, and not on the next, when nothing is new', async () => {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', new Date('2026-11-09T05:00:00Z'));
    const mails: any[] = [];
    const doors: any = {
      prisma: r.prisma,
      whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false },
      email: { sendTheLeadsDailyNudge: async (_to: string, mail: { subject: string; html: string }) => { mails.push(anEmailAsRead(mail)); return 'sent'; } },
      boards: {} as any, frontendUrl: 'https://app.test',
      board: { get: async () => ({}) },
    };
    const lead = { userId: EBELE.id, organizationId: ORG, grounds: [{ id: 'g-idec', label: 'IDEC import duty exemptions', scenario: 'ACCOUNTABILITY_LOOP' }] };
    expect(await sendTheDirectMorningTo(doors, lead, EBELE, new Date('2026-11-09T06:30:00Z'))).toBe('sent');
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toMatch(/^Ebele: .*IDEC-2026-035 irrigation pumps/);
    expect(mails[0].lines[mails[0].lines.indexOf('Do today') + 1]).toMatch(/IDEC-2026-035 irrigation pumps/);
    expect(mails[0].words).toContain('MV Kribi Star');
    /* The next morning the risk is the same, word for word: nothing new needs her, so nothing goes, not even "One thing from before is still open". */
    expect(await sendTheDirectMorningTo(doors, lead, EBELE, new Date('2026-11-10T06:30:00Z'))).toBe('not-now');
    expect(mails).toHaveLength(1);
    /* The Busara run, B2.3: nor the days after, however it is worded. It goes on the day it must be acted on, once when that day has passed, and not again. */
    const went: string[] = [];
    for (const day of ['11', '12', '13', '14', '16', '17', '18']) if (await sendTheDirectMorningTo(doors, lead, EBELE, new Date(`2026-11-${day}T06:30:00Z`)) === 'sent') went.push(day);
    expect(went).toEqual(['14', '16']);
    /* Each says by which day, and the last that it has passed: without it the three emails are word for word the same. */
    expect(mails[0].words).toMatch(/(?:Saturday )?14 November/);
    expect(mails[1].words).toMatch(/Today|today/);
    expect(mails[2].words).toMatch(/14 November/);
  });
});

describe('a risk due before the next morning goes the same day, once', () => {
  it('Kribi Star, written at noon on 14 November after the morning went: one message, then never again', async () => {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    /* Her morning went at seven, before the record changed. */
    r.settings.set(KEY('direct-morning.u-ebele.2026-11-14'), { at: '2026-11-14T06:00:00Z' });
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', new Date('2026-11-14T11:00:00Z'));
    const sent: any[] = [];
    const doors = { prisma: r.prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, subject: string, mail: { subject: string; html: string }) => { sent.push([to, subject, anEmailAsRead(mail).words]); return 'sent'; } }, frontendUrl: 'https://app.test' };
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:15:00Z'))).toEqual({ told: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0][0]).toBe(EBELE.email);
    expect(sent[0][1]).toBe('Ebele: IDEC-2026-035 irrigation pumps can’t wait');
    const words = String(sent[0][2]).split('\n');
    expect(words[0]).toBe('Ebele, this one can’t wait');
    expect(words).toContain('Ask Musa about IDEC-2026-035 irrigation pumps today, then reply and tell me what they said. I’ll update your board.');
    expect(words[words.length - 1]).toBe('Open your board');
    expect(r.settings.has(KEY(aRiskToldKey('i-035')))).toBe(true);
    /* The next sweep, and the one after: told once. */
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:30:00Z'))).toEqual({ told: 0 });
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T15:00:00Z'))).toEqual({ told: 0 });
    expect(sent).toHaveLength(1);
    /* What is wrong, not only which ship and what it costs a day. */
    expect(sent[0][2]).toContain('Their certificate is not out');
  });

  it('a Monday to Friday check-in tells nothing on Saturday; Monday\'s morning carries it (the DIL recording)', async () => {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    const ground = (r.prisma as any).ground;
    const every = ground.findMany;
    ground.findMany = async (a: any) => (await every(a)).map((g: any) => ({ ...g, workingDays: [1, 2, 3, 4, 5] }));
    r.settings.set(KEY('direct-morning.u-ebele.2026-11-14'), { at: '2026-11-14T06:00:00Z' });
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', new Date('2026-11-14T11:00:00Z'));
    const sent: any[] = [];
    const doors = { prisma: r.prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, subject: string, mail: { subject: string; html: string }) => { sent.push([to, subject, anEmailAsRead(mail).words]); return 'sent'; } }, frontendUrl: 'https://app.test' };
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:15:00Z'))).toEqual({ told: 0 });
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-15T11:15:00Z'))).toEqual({ told: 0 });
    expect(sent).toHaveLength(0);
    /* Monday is a working day: what nobody told her goes, once. */
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-16T11:15:00Z'))).toEqual({ told: 1 });
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-16T11:30:00Z'))).toEqual({ told: 0 });
  });

  /*
   * THE RISKS AS THEY ARE SENT (recording 10, F4): Fatima was sent, at 12:45, that each IDEC waited "only on somebody's word, with nothing
   * filed", written before the two letters were filed on them, while the write that read them was still running. Everything that goes out
   * once reads the risks through one reader, which waits for the one write under way, at most the longest a model call may take.
   */
  async function aWriteUnderWay(theLongestCall: number) {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    const model = { ...aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), theLongestCall };
    await writeTheRisks({ prisma: r.prisma, anthropic: model, history }, 'g-idec', new Date('2026-11-14T05:00:00Z'));
    /* The record changes, and its write is held open while the sender runs: the vessel is now the MV Lagos Star. */
    let letItRun!: () => void;
    const held = new Promise<void>((go) => { letItRun = go; });
    const item = await r.prisma.workItem.findUnique({ where: { id: 'i-035' } });
    const writing = afterTheRecordChanged({ prisma: r.prisma, anthropic: model, history, first: async () => {
      await held;
      await r.prisma.workItem.update({ where: { id: 'i-035' }, data: { fields: { ...item.fields, Vessel: 'MV Lagos Star' } } });
    } } as any, 'g-idec', null, true);
    return { r, letItRun, writing };
  }
  const aMoment = () => new Promise((x) => setTimeout(x, 20));

  /* Changed for recording 11: the same-day message waited here up to the longest model call for each check-in with a write under way, and
     its cron, every 15 minutes, was held (583 of 7,529 jobs in 85 minutes). It now waits for nothing: that tick skips her, and the next
     one, after the write, sends what it kept, once. */
  it('a write under way leaves the same-day tick returning at once; the next tick sends what the write left, once', async () => {
    const { r, letItRun, writing } = await aWriteUnderWay(60_000);
    r.settings.set(KEY('direct-morning.u-ebele.2026-11-14'), { at: '2026-11-14T06:00:00Z' });
    const sent: any[] = [];
    const doors = { prisma: r.prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, subject: string, mail: { subject: string; html: string }) => { sent.push([to, subject, anEmailAsRead(mail).words]); return 'sent'; } }, frontendUrl: 'https://app.test' };
    const started = Date.now();
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:15:00Z'))).toEqual({ told: 0 });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(sent).toHaveLength(0);
    letItRun();
    await writing;
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:30:00Z'))).toEqual({ told: 1 });
    console.log(`WHAT EBELE IS SENT THE SAME DAY, AT THE TICK AFTER THE WRITE\n${sent[0][2]}`);
    expect(sent[0][2]).toContain('the vessel is MV Lagos Star');
    expect(sent[0][2]).not.toContain('MV Kribi Star');
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T11:45:00Z'))).toEqual({ told: 0 });
    expect(sent).toHaveLength(1);
  });

  const theMorningsDoors = (r: any, mails: any[]): any => ({
    prisma: r.prisma,
    whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false },
    email: { sendTheLeadsDailyNudge: async (_to: string, mail: { subject: string; html: string }) => { mails.push(anEmailAsRead(mail)); return 'sent'; } },
    boards: {} as any, frontendUrl: 'https://app.test',
    board: { get: async () => ({}) },
  });
  const ebelesCheckIns = { userId: EBELE.id, organizationId: ORG, grounds: [{ id: 'g-idec', label: 'IDEC import duty exemptions', scenario: 'ACCOUNTABILITY_LOOP' }] } as any;

  /* Changed for recording 12: the morning waited for a write under way, check-in by check-in, and held its cron. It now goes at once with
     what is kept, and the same-day message, which never waits, tells her the risk as the write left it at its next tick. */
  it('the morning goes at once while a write is under way, and the same-day message then tells her the risk the write changed', async () => {
    const { r, letItRun, writing } = await aWriteUnderWay(60_000);
    const mails: any[] = [];
    const started = Date.now();
    expect(await sendTheDirectMorningTo(theMorningsDoors(r, mails), ebelesCheckIns, EBELE, new Date('2026-11-14T06:30:00Z'))).toBe('sent');
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(mails[0].words).toContain('the vessel is MV Kribi Star');
    /* The morning told her the risk, in the facts it had then. */
    const told = [...r.settings.entries()].filter(([k]: any) => k === KEY(aRiskToldKey('i-035')));
    expect(told).toHaveLength(1);
    expect(typeof told[0][1].facts).toBe('string');
    letItRun();
    await writing;
    const sent: any[] = [];
    const doors = { prisma: r.prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, subject: string, mail: { subject: string; html: string }) => { sent.push([to, subject, anEmailAsRead(mail).words]); return 'sent'; } }, frontendUrl: 'https://app.test' };
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T06:45:00Z'))).toEqual({ told: 1 });
    console.log(`WHAT EBELE IS SENT THE SAME DAY, AFTER HER MORNING SAID THE RISK BEFORE THE WRITE\n${sent[0][2]}`);
    expect(sent[0][2]).toContain('the vessel is MV Lagos Star');
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T07:00:00Z'))).toEqual({ told: 0 });
  });

  it('waits for her morning before midday, and a risk due later rides the morning', async () => {
    const r = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000' }))]);
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatReadsWhatItIsGiven([])), history }, 'g-idec', new Date('2026-11-14T04:00:00Z'));
    const sent: any[] = [];
    const doors = { prisma: r.prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (to: string, subject: string, mail: { subject: string; html: string }) => { sent.push([to, subject, anEmailAsRead(mail).words]); return 'sent'; } }, frontendUrl: 'https://app.test' };
    /* Five in the morning in Lagos: her morning has not gone, and will carry it. */
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-14T04:15:00Z'))).toEqual({ told: 0 });
    /* On 10 November the day is still four days off: it rides the morning, never a message of its own. */
    r.settings.set(KEY('direct-morning.u-ebele.2026-11-10'), { at: '2026-11-10T06:00:00Z' });
    expect(await tellTheLeadsTheSameDay(doors, new Date('2026-11-10T13:00:00Z'))).toEqual({ told: 0 });
    expect(sent).toHaveLength(0);
  });
});

describe('the report, the probe in Musa\'s check-in, and Today read the same store, walled for each reader', () => {
  const now = new Date('2026-11-10T06:30:00Z');
  const KRIBI_RISK = { key: 'k-kribi', says: { toTheLead: 'The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out.', toTheTeam: 'The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out.' }, actBy: '2026-11-14', cost: { minor: 60000000, currency: 'NGN', per: 'day' }, restsOn: 'After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out.', restsOnShared: false, actsParticipantId: 'p-musa', writtenOn: '2026-11-10T03:00:00Z', writtenWith: 'test' };
  const GP_RISK = { key: 'k-gp', says: { toTheLead: 'The MITI letter of 4 November is addressed to the Group President.', toTheTeam: 'The MITI letter of 4 November is addressed to the Group President.' }, actBy: '2026-11-04', cost: null, restsOn: { toTheLead: 'Your own rule is that anything addressed to the Group President reaches you the same day.', toTheTeam: 'The lead\'s own rule is that anything addressed to the Group President reaches the lead the same day.' }, restsOnShared: false, actsParticipantId: null, writtenOn: '2026-11-04T10:00:00Z', writtenWith: 'test' };
  const ITEMS = [
    { id: 'i-035', kind: 'office item', name: 'IDEC-2026-035 irrigation pumps', stage: 'Waiting on someone else', ownerParticipantId: 'p-musa', fields: { ETA: '2026-12-05', _risk: KRIBI_RISK } },
    { id: 'i-g3', kind: 'office item', name: 'MITI invitation to the Minister\'s roundtable', stage: 'Logged', ownerParticipantId: 'p-chinedu', fields: { 'Addressed to': 'the Group President', _risk: GP_RISK } },
  ];

  it('the report\'s served risks: Ebele reads every one, Musa only his own, and Chinedu only his', async () => {
    const ground = { ...theCohort(), id: 'g1', initiatorId: 'u-ebele', participants: [
      person('p-ebele', 'u-ebele', 'INITIATOR', 'Ebele', 'Dagogo Tamuno', 0), person('p-musa', 'u-musa', 'PARTICIPANT', 'Musa', 'Bello', 1), person('p-chinedu', 'u-chinedu', 'PARTICIPANT', 'Chinedu', 'Okafor', 2),
    ] };
    const served = async (userId: string) => {
      const svc: any = makeService(ground);
      svc.prisma.workItem.findMany = jest.fn(async () => structuredClone(ITEMS));
      return (await svc.sessionReport('g1', 1, userId, 'org-1')).risks;
    };
    const RISKS_FOR_EBELE = await served('u-ebele');
    expect(RISKS_FOR_EBELE.map((r: any) => r.item)).toEqual(['MITI invitation to the Minister\'s roundtable', 'IDEC-2026-035 irrigation pumps']);
    expect(RISKS_FOR_EBELE[1].says).toContain('Musa is the one to act on it.');
    expect(RISKS_FOR_EBELE[0].says).toContain('Your own rule is that anything addressed to the Group President reaches you the same day.');
    const musas = await served('u-musa');
    expect(musas.map((r: any) => r.item)).toEqual(['IDEC-2026-035 irrigation pumps']);
    expect(musas[0].says).toContain('It is yours to act on.');
    expect(JSON.stringify(musas)).not.toMatch(/Group President|demurrage/);
    expect((await served('u-chinedu')).map((r: any) => r.item)).toEqual(['MITI invitation to the Minister\'s roundtable']);
  });

  it('the shared synthesis holds no risk: the items go to it without what is kept under _risk, and the report service never puts one in', () => {
    const corpus = theWholeCheckIn(ITEMS.map((i) => ({ kind: i.kind, name: i.name, stage: i.stage, dueAt: null, fields: i.fields, ownerLabel: null, stands: null })), { brief: null }, 11);
    expect(corpus).toContain('IDEC-2026-035 irrigation pumps');
    expect(corpus).not.toMatch(/Kribi|certificate is not out|Group President reaches|latest useful/);
    const service = readFileSync(join(__dirname, '..', 'reports', 'reports.service.ts'), 'utf8');
    const synthesis = service.slice(service.indexOf('const theWholeCheckInSays = theWholeCheckIn('), service.indexOf('const corpus ='));
    expect(synthesis).not.toMatch(/risk/i);
  });

  it('the probe in Musa\'s own check-in asks about his risk first, with its day and figure, and nothing of Chinedu\'s or her rule', async () => {
    const { prisma } = aRecord([{ id: 'g-idec', label: 'IDEC import duty exemptions', brief: IDEC_BRIEF, items: ITEMS.map((i) => ({ ...i, fields: structuredClone(i.fields) })), participants: [EBELES_ROW, MUSA, CHINEDU] }]);
    const block = await theRisksOnTheirOwnWorkBlock(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    expect(block).toBe(
      'A RISK ON THEIR OWN WORK, READ FROM THE RECORD AGAINST TODAY. Ask about it first, before anything else the check-in needs, in your own words: where it stands now, and what is being done before the day given. Say the day and the figures as they are given here. Never say anybody is at fault, and never put a label on anybody.\n'
      + '- On IDEC-2026-035 irrigation pumps: The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out. The latest useful day to act is Saturday 14 November. It is yours to act on.',
    );
    /* Somebody with no risk on their own items is asked nothing about one. */
    expect(await theRisksOnTheirOwnWorkBlock(prisma, 'g-idec', { runsIt: false, participantId: 'p-nobody' }, now)).toBe('');
    /* And the conversation puts it in front of the model for the person in the check-in, as themselves. */
    const conv = readFileSync(join(__dirname, '..', 'conversation', 'conversation.service.ts'), 'utf8');
    expect(conv).toMatch(/theRisksOnTheirOwnWorkBlock\(this\.prisma, checkIn\.groundId, \{ runsIt: \(ground as any\)\.initiatorId === checkIn\.participant\.userId, participantId: checkIn\.participantId \}/);
  });

  it('the wall goes through the one rule for a number with a name on it, at its narrow default', () => {
    const rows = ITEMS.map((i) => ({ itemId: i.id, ownerParticipantId: i.ownerParticipantId, risk: i.fields._risk as any }));
    const seeEachOther = { peersSeeEachOther: true, theLeadsParticipantId: 'p-ebele' };
    expect(theRisksThisReaderMayRead(rows, { runsIt: true, participantId: null }, seeEachOther).map((r) => r.itemId)).toEqual(['i-035', 'i-g3']);
    expect(theRisksThisReaderMayRead(rows, { runsIt: false, participantId: 'p-musa' }, seeEachOther).map((r) => r.itemId)).toEqual(['i-035']);
    expect(theRisksThisReaderMayRead([...rows, { itemId: 'i-nobodys', ownerParticipantId: null, risk: GP_RISK as any }], { runsIt: false, participantId: 'p-musa' }, seeEachOther).map((r) => r.itemId)).toEqual(['i-035']);
    expect(theRisksThisReaderMayRead(rows, { runsIt: false, participantId: null }, seeEachOther)).toEqual([]);
  });
});

describe('the lapsed invitations on Today and in the 9am summary', () => {
  const now = new Date('2026-11-10T08:00:00Z');
  const invite = (id: string, name: string, over: Record<string, any> = {}) => ({ id, groundId: 'g-idec', userId: null, email: `${name.toLowerCase()}@halden.test`, nameGiven: name, inviteToken: `t-${id}`, inviteTokenExpiresAt: new Date('2026-09-14T00:00:00Z'), inviteLapsedToldAt: null, leftAt: null, ...over });

  it('Today says one line for the ones that lapsed, chosen by the invitation\'s state, never somebody who joined, is not lapsed yet, or was told', async () => {
    const lapsed = [
      invite('p-amal', 'Amal'), invite('p-abubakar', 'Abubakar'),
      invite('p-joined', 'Patience', { userId: 'u-patience' }),
      invite('p-fresh', 'Ibrahim', { inviteTokenExpiresAt: new Date('2026-11-20T00:00:00Z') }),
      invite('p-told', 'Zainab', { inviteLapsedToldAt: new Date('2026-09-15T07:00:00Z') }),
    ];
    const { prisma } = aRecord([idec(thePumps({}))], { lapsed });
    /* A loose read that hands back every row: the state decides, not the query alone. */
    prisma.groundParticipant.findMany = async ({ where }: any) => (where?.inviteToken ? lapsed : [EBELES_ROW, MUSA]);
    const today = (await everythingOutstandingFor(prisma, { userId: EBELE.id, organizationId: ORG }, { boards: {} as any }, now))!;
    expect(today.needsYou).toContain('The invitations to Amal and Abubakar lapsed before they joined. If you still want them in, reply "send them again" and I will.');
    expect(today.about.needsYou.find((a: any) => a.kind === 'lapsed-invitations')).toMatchObject({ ids: ['p-amal', 'p-abubakar'] });
    expect(today.needsYou.join(' ')).not.toMatch(/Patience|Ibrahim|Zainab/);
  });

  it('the 9am summary says it once, and marks it told when it goes', async () => {
    const lapsed = [invite('p-amal', 'Amal')];
    const { prisma } = aRecord([idec(thePumps({}))], { lapsed });
    const lead = { userId: EBELE.id, organizationId: ORG, grounds: [{ id: 'g-idec', label: 'IDEC import duty exemptions', scenario: 'ACCOUNTABILITY_LOOP', overWhatsApp: false, timelineDays: null, cadence: 'WEEKLY' }] };
    const o = await whatIsOutstandingFor(prisma, lead as any, { boards: {} as any, release: null }, now);
    expect(o.needsYou.map((t) => t.text)).toEqual(['The invitation to Amal lapsed before they joined. If you still want them in, reply "send it again" and I will.']);
    const mails: any[] = [];
    const { sendTheLeadsDailyNudges } = await import('../engagement/the-leads-daily-nudge');
    const doors: any = { prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheLeadsDailyNudge: async (_to: string, mail: { subject: string; html: string }) => { mails.push(anEmailAsRead(mail)); return 'sent'; } }, boards: {} as any, frontendUrl: 'https://app.test' };
    prisma.ground.findMany = async () => [{ ...lead.grounds[0], organizationId: ORG, initiatorId: EBELE.id, workingDays: null, workStages: null }];
    await sendTheLeadsDailyNudges(doors, now);
    expect(mails).toHaveLength(1);
    expect(mails[0].lines.slice(1, 4).join(' ')).toMatch(/^Needs you .*Amal/);
    expect(mails[0].words).toMatch(/send it again/);
    expect(lapsed[0].inviteLapsedToldAt).toEqual(now);
    expect((await whatIsOutstandingFor(prisma, lead as any, { boards: {} as any, release: null }, now)).needsYou).toEqual([]);
  });
});

/**
 * WHAT A PERSON IN THE CHECK-IN READS OF A RISK (review of groups 8 and 11). The model is handed Ebele's brief and the history, so the
 * sentence it writes to her may carry them, as it should; Musa reads only the sentence written for the team from the item's own facts
 * (`says.toTheTeam`), the rule only where the team may read it, and the cost only where the item's own details hold it. A risk is walled by
 * whose record the board says it is (the speaker of its line), and a colleague is named to him only where people see each other.
 */
describe('what a person in the check-in reads of a risk', () => {
  const now = new Date('2026-11-14T06:00:00Z');
  /* Changed 24 December 2026 (one-source plan, step 4): the sentences say the item's facts as pointers, and no figure in their own words, so
     the history's year and cost are no longer in hers; the wall is still proven by her rule, the Atlantic Pearl and the slipped cost. */
  const arrive = [{ fact: 'detail', ref: 'i-035', label: 'Vessel' }, { fact: 'detail', ref: 'i-035', label: 'ETA' }];
  const TO_EBELE = [{ about: arrive, says: 'For IDEC-2026-035 irrigation pumps, the vessel is MV Kribi Star and the ETA is Saturday 5 December. They would land without their certificate, which breaks your own rule that a ship never lands before its certificate, as the Atlantic Pearl\'s demurrage did.' }];
  const TO_THE_TEAM = [{ about: arrive, says: 'For IDEC-2026-035 irrigation pumps, the vessel is MV Kribi Star and the ETA is Saturday 5 December. Their certificate is not out.' }];
  const EBELE_READS = 'For IDEC-2026-035 irrigation pumps, the vessel is MV Kribi Star and the ETA is Saturday 5 December. They would land without their certificate, which breaks your own rule that a ship never lands before its certificate, as the Atlantic Pearl\'s demurrage did.';
  /* A model that writes the history's cost as the item's own, against what it is told: the wall must hold even then. */
  const aModelThatSlips: any = answeringBothReadings({
    extract: async () => ({ risks: [{
      item: 'i-035', latest_useful_date: '2026-11-14', cost: { amount: 105_000_000, currency: '₦', per: 'once' },
      says_to_the_lead: TO_EBELE, says_to_the_team: TO_THE_TEAM,
      rests_on: 'history',
      rests_on_says_to_the_lead: 'After the Atlantic Pearl demurrage in 2025, you agreed to raise a ship 21 days before its ETA.',
      rests_on_says_to_the_team: 'After the Atlantic Pearl demurrage in 2025, the lead agreed to raise a ship 21 days before its ETA.',
      who_acts: 'p-musa',
    }] }),
  });

  /* Changed 6 December 2026 (round 8, group E review): the team's sentence has its own prompt and its own reading, so the wall is what it is handed. */
  it('the team\'s sentence is written in its own call, from what it is given there alone, and the cost from the item alone', () => {
    /* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): about lists what a sentence is about. */
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('from what you are given here alone, each listing in about the things it is about: the item, and any wait, file or line it speaks of.');
    expect(THE_RISK_WRITER_PROMPT).toContain('You write for the lead alone: what you write here is never shown to anybody else.');
    expect(THE_RISK_WRITER_PROMPT).toContain('Never a figure from the history, a document kept for the lead or another item.');
  });

  it('where Ebele\'s sentence carries her rule, the Atlantic Pearl and its ₦105m, Musa reads none of it, and Ebele reads it all', async () => {
    const { prisma } = aRecord([idec(thePumps({ Vessel: 'MV Kribi Star', ETA: '2026-12-05' }))]);
    await writeTheRisks({ prisma, anthropic: aModelThatSlips, history }, 'g-idec', now);
    const [musas] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    console.log(`WHAT MUSA READS\n${musas.text}`);
    expect(musas.text).toBe('For IDEC-2026-035 irrigation pumps, the vessel is MV Kribi Star and the ETA is Saturday 5 December. Their certificate is not out. Today, Saturday 14 November, is the latest useful day to act. It is yours to act on.');
    expect(musas.text).not.toMatch(/rule|Atlantic Pearl|demurrage|2025|105/);
    /* The probe in his own check-in, and Ask's risk lines, read the same. */
    expect(await theRisksOnTheirOwnWorkBlock(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now)).not.toMatch(/rule|Atlantic Pearl|demurrage|105/);
    const [hers] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: true, participantId: null }, now);
    console.log(`WHAT EBELE READS\n${hers.text}`);
    expect(hers.text).toBe(
      `${EBELE_READS} Today, Saturday 14 November, is the latest useful day to act. `
      + 'After the Atlantic Pearl demurrage in 2025, you agreed to raise a ship 21 days before its ETA. Musa is the one to act on it.',
    );
  });

  it('a risk kept with one sentence, before both were written, is read by whoever runs the check-in only', async () => {
    const OLD = { key: 'k-old', says: EBELE_READS, actBy: '2026-11-14', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-musa', writtenOn: '2026-11-01T03:00:00Z', writtenWith: 'test' };
    const { prisma } = aRecord([idec(thePumps({ ETA: '2026-12-05', _risk: OLD as any }))]);
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now)).toEqual([]);
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: true, participantId: null }, now)).toHaveLength(1);
  });

  it('a record is whose the board says it is: Musa said "Hajiya has the draft", so Musa reads the risk on it and Hajiya does not', async () => {
    const HAJIYA = { id: 'p-hajiya', userId: 'u-hajiya', nameGiven: 'Hajiya', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', user: { firstName: 'Hajiya', lastName: 'Sani' } };
    const SAID = 'The waiver draft is due at the ministry on 16 November.';
    const RISK = { key: 'k-draft', says: { toTheLead: SAID, toTheTeam: SAID }, actBy: '2026-11-14', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-hajiya', writtenOn: '2026-11-14T03:00:00Z', writtenWith: 'test' };
    const draft = { id: 'i-draft', kind: 'office item', name: 'waiver draft', stage: 'In progress', ownerParticipantId: 'p-hajiya', sourceEntryId: 'e-musa', fields: { _risk: RISK } };
    const { prisma } = aRecord([{ id: 'g-idec', label: 'IDEC import duty exemptions', brief: IDEC_BRIEF, items: [draft], participants: [EBELES_ROW, MUSA, HAJIYA] }]);
    (prisma as any).recordEntry = { findMany: async () => [{ id: 'e-musa', participantId: 'p-musa', disputedAt: null }] };
    const [musas] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    expect(musas.text).toBe('The waiver draft is due at the ministry on 16 November. Today, Saturday 14 November, is the latest useful day to act. Hajiya is the one to act on it.');
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-hajiya' }, now)).toEqual([]);
    expect(await theRisksOnTheirOwnWorkBlock(prisma, 'g-idec', { runsIt: false, participantId: 'p-hajiya' }, now)).toBe('');
    /* Where people do not see each other, Musa reads no colleague's name: somebody else is the one to act. */
    const findUnique = prisma.ground.findUnique;
    prisma.ground.findUnique = async (a: any) => ({ ...(await findUnique(a)), peersVisibleToEachOther: false });
    const [walled] = await theRisksAsThisReaderReadsThem(prisma, 'g-idec', { runsIt: false, participantId: 'p-musa' }, now);
    expect(walled.text).toBe('The waiver draft is due at the ministry on 16 November. Today, Saturday 14 November, is the latest useful day to act. Someone else on the check-in is the one to act on it.');
    expect(walled.text).not.toContain('Hajiya');
  });

  it('the "check-in is complete" email counts the risk for whose record it is, by the same rule', () => {
    const SAID = 'The waiver draft is due on 16 November.';
    const RISK = { key: 'k-draft', says: { toTheLead: SAID, toTheTeam: SAID }, actBy: '2026-11-14', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-hajiya', writtenOn: '2026-11-14T03:00:00Z', writtenWith: 'test' };
    const rows = [{ itemId: 'i-draft', ownerParticipantId: 'p-hajiya', saidByParticipantId: 'p-musa', risk: RISK as any }];
    const wall = { peersSeeEachOther: false, theLeadsParticipantId: 'p-ebele' };
    expect(theRisksThisReaderMayRead(rows, { runsIt: false, participantId: 'p-musa' }, wall)).toHaveLength(1);
    expect(theRisksThisReaderMayRead(rows, { runsIt: false, participantId: 'p-hajiya' }, wall)).toEqual([]);
    expect(theRisksThisReaderMayRead(rows, { runsIt: true, participantId: 'p-ebele' }, wall)).toHaveLength(1);
  });
});
