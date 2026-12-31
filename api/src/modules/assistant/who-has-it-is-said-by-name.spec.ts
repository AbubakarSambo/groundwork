import { theWordsOf } from '../email/a-mail-as-it-is-read-for-specs';
import { askGroundwork } from './request-92-harness';
import { whoHasItSaid } from './what-somebody-in-no-check-in-sends';
import { whereAFileGoes, whatIsItFor, type WhereAFileCouldGo } from './what-a-file-is-for';
import { whatWeSayToSomeoneNobodyAdded } from '../email/a-forward-from-a-team-member';

/**
 * THE 21 DECEMBER DEMO RUN, F4.E1 TO F4.E3. Tunde and Ngozi, in no check-in, wrote to the office's WhatsApp number. Every update was answered
 * "I have passed this on to the people who run Groundwork at Halden Abuja (WhatsApp demo)", which named nobody, and their files were asked "What is
 * it for? It can go with the history of Halden Abuja", the one place an IDEC application still waiting for a reply is not for. Now who has it is
 * said by name on every road (whoHasItSaid), and a file from somebody in no check-in goes where their messages go, to the same people.
 */
const ORG = 'Halden Abuja';
const PATIENCE = { first: 'Patience', name: 'Patience Okafor', email: 'patience@halden.test' };
const ABUBAKAR = { first: 'Abubakar', name: 'Abubakar Sani', email: 'abubakar@halden.test' };

describe('who has it is said by name', () => {
  it('one person by name, several admins by name and as the admins, and the admins alone only with no name on record', () => {
    expect(whoHasItSaid([PATIENCE], ORG)).toBe('Patience Okafor');
    expect(whoHasItSaid([PATIENCE, ABUBAKAR], ORG)).toBe('Patience Okafor and Abubakar Sani, the admins of Halden Abuja');
    expect(whoHasItSaid([PATIENCE, ABUBAKAR, { first: 'Chidi', name: 'Chidi Obi', email: 'c@halden.test' }], ORG)).toBe('Patience Okafor, Abubakar Sani and Chidi Obi, the admins of Halden Abuja');
    expect(whoHasItSaid([], ORG)).toBe('the admins of Halden Abuja');
    for (const to of [[PATIENCE], [PATIENCE, ABUBAKAR], []]) expect(whoHasItSaid(to, ORG)).not.toMatch(/people who run Groundwork/);
  });

  it('by email, somebody on the list reads who has it by name', () => {
    const said = whatWeSayToSomeoneNobodyAdded(ORG, 'Tunde', null, ['Patience Okafor', 'Abubakar Sani']);
    console.log(`WHAT TUNDE READS BY EMAIL\n${said}`);
    expect(said).toContain('I have passed this to Patience Okafor and Abubakar Sani, the admins of Halden Abuja.');
    expect(said).not.toMatch(/people who run Groundwork/);
  });

  it('on WhatsApp, his update is passed to the admins and he reads their names', async () => {
    const h = askGroundwork();
    const p: any = h.prisma;
    p.person.findFirst = jest.fn(async () => ({ id: 'p-tunde', externalId: 'tunde', displayName: 'Tunde Adeyemi', email: 'tunde@halden.test', phone: '+2347000000414', linkedUserId: 'u-tunde', managerExternalId: null }));
    p.user.findMany = jest.fn(async () => [{ id: 'u-patience', firstName: 'Patience', lastName: 'Okafor', email: PATIENCE.email }, { id: 'u-abubakar', firstName: 'Abubakar', lastName: 'Sani', email: ABUBAKAR.email }]);
    p.organization.findUnique = jest.fn(async () => ({ slug: 'halden-abuja', name: ORG }));
    const kept: any[] = [];
    p.inboundForward = { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => { kept.push(data); return data; }) };
    const mailed: string[] = [];
    (h.service as any).email = { sendTheAssistantsReply: jest.fn(async (to: string) => { mailed.push(to); }) };
    const said = await (h.service as any).passedToWhoTheyReportTo('org-h', 'p-tunde', 'The ministry approved the IDEC for the sugar refinery spare parts today.');
    console.log(`WHAT TUNDE READS ON WHATSAPP\n${said}`);
    expect(said).toBe('Thank you. You are not in a check-in that is running, so I have passed this to Patience Okafor and Abubakar Sani, the admins of Halden Abuja.');
    await new Promise((r) => setTimeout(r, 0));
    expect(mailed.sort()).toEqual([ABUBAKAR.email, PATIENCE.email]);
    expect(kept[0].body).toBe('The ministry approved the IDEC for the sugar refinery spare parts today.');
  });
});

describe('a file from somebody in no check-in goes where their messages go', () => {
  const could: WhereAFileCouldGo = { checkIn: null, theirCheckIns: [], receipt: null, report: false, desk: null, spending: false, history: { organisation: ORG }, passOn: { to: 'Patience Okafor and Abubakar Sani, the admins of Halden Abuja' } };
  const IDEC = { fileName: 'idec-packaging-machinery.pdf', named: true, what: 'document', caption: '', words: 'Application for an import duty exemption certificate for packaging machinery, value 92,500,000 naira, submitted 15 December. Reply awaited.' };

  it('is placed with them when the model says so, and when it cannot say', async () => {
    const said = async () => ({ for: 'pass-on' });
    const unclear = async () => ({ for: 'unclear' });
    expect((await whereAFileGoes(said as any, could, IDEC)).for).toBe('pass-on');
    expect((await whereAFileGoes(unclear as any, could, IDEC)).for).toBe('pass-on');
    expect((await whereAFileGoes(undefined, could, { ...IDEC, words: '' })).for).toBe('pass-on');
  });

  it('a report or a request waiting for a file still comes first, and the question names who would have it', async () => {
    const waiting = { ...could, report: true };
    /* The report asked for a file, so it takes one nothing else says where to put. */
    expect((await whereAFileGoes(async () => ({ for: 'unclear' }) as any, waiting, IDEC)).for).toBe('report');
    const asked = whatIsItFor(IDEC, waiting);
    console.log(`WHAT SHE READS WHEN A REPORT ALSO WAITS\n${asked}`);
    expect(asked).toBe('“idec-packaging-machinery.pdf” is here. What is it for? It can go in the report you asked for, to Patience Okafor and Abubakar Sani, the admins of Halden Abuja or with the history of Halden Abuja. Tell me which, in your own words.');
  });

  it('on WhatsApp, Tunde reads who has his file by name, and its words reach them', async () => {
    const h = askGroundwork();
    const p: any = h.prisma;
    p.person.findFirst = jest.fn(async () => ({ id: 'p-tunde', externalId: 'tunde', displayName: 'Tunde Adeyemi', email: 'tunde@halden.test', phone: '+2347000000414', linkedUserId: 'u-tunde', managerExternalId: null }));
    p.user.findMany = jest.fn(async () => [{ id: 'u-patience', firstName: 'Patience', lastName: 'Okafor', email: PATIENCE.email }, { id: 'u-abubakar', firstName: 'Abubakar', lastName: 'Sani', email: ABUBAKAR.email }]);
    p.organization.findUnique = jest.fn(async () => ({ slug: 'halden-abuja', name: ORG }));
    const kept: any[] = [];
    p.inboundForward = { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => { kept.push(data); return data; }) };
    const mails: any[] = [];
    (h.service as any).email = { sendTheAssistantsReply: jest.fn(async (...a: any[]) => { mails.push(a); }) };
    (h.service as any).whereAFileCouldGo = async () => could;
    (h.service as any).engine = { extract: async (system: string) => (/what_the_file_is_for|Say what the file is for/.test(system) ? { for: 'pass-on' } : { says: 'Tunde sent the IDEC application for the packaging machinery.' }) };
    const out = await (h.service as any).aFileArrived('org-h', 'p-tunde', 'u-tunde', { ...IDEC, mimeType: 'application/pdf', buffer: null }, { checkIn: null });
    const said = out.reply.blocks.map((b: any) => b.body).filter(Boolean).join(' ');
    console.log(`WHAT TUNDE READS AFTER HIS FILE\n${said}`);
    expect(out.for).toBe('pass-on');
    expect(said).toBe('You are not in a check-in that is running, so nobody has been told this. Shall I send it to Patience Okafor and Abubakar Sani, the admins of Halden Abuja?');
    expect(said).not.toMatch(/What is it for|history/);
    /* Nobody has it until his yes (31 December 2026); then its name and its words go with it. */
    expect(kept).toEqual([]);
    const waits = p.assistantProposal.create.mock.calls.pop()[0].data;
    await (h.service as any).passedToWhoTheyReportTo('org-h', 'p-tunde', waits.payload.message, waits.payload.files);
    expect(kept[0]).toMatchObject({ status: 'NO_CHECK_IN', attachments: [{ fileName: 'idec-packaging-machinery.pdf' }] });
    expect(kept[0].body).toContain('92,500,000 naira');
    await new Promise((r) => setTimeout(r, 0));
    expect(mails.map((m) => m[0]).sort()).toEqual([ABUBAKAR.email, PATIENCE.email]);
    expect(theWordsOf(mails[0][2])).toContain('idec-packaging-machinery.pdf');
  });
});
