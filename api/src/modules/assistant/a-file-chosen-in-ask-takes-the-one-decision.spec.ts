import { AskService } from '../ask/ask.service';
import { anOrganisationToSetUp, ORG } from './an-organisation-to-set-up-for-specs';
import { CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';
import { whereAFileGoes, type WhereAFileCouldGo } from './what-a-file-is-for';

/**
 * A FILE CHOSEN IN ASK TAKES THE ONE DECISION WHATSAPP'S FILES TAKE (the Brightwater demo). Adam was asked "Who should be in it?" and attached the
 * workplan that answers it. The panel sent "I want to add a document for the whole organisation" first: the set-up was let go, and the next time
 * the file was dropped without a word. The file now comes with whatever was typed, and is read beside what they were just asked.
 */
const WORKPLAN = { fileName: 'Farmer Savings Study workplan.xlsx', named: true, what: 'document', caption: '', words: 'Task, Owner, Due\nSurvey tool, Zainab, 15 January\nField visits, Daniel, 5 February', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from('x') };
const nothing: WhereAFileCouldGo = { checkIn: null, receipt: null, report: false, desk: { organisation: 'Brightwater Group' }, spending: false, setUp: true, history: { organisation: 'Brightwater Group' } };

describe('a file sent while a check-in is being set up', () => {
  it('is read beside the question they were just asked', async () => {
    const extract = jest.fn(async () => ({ for: 'set-up' }));
    expect((await whereAFileGoes(extract as any, { ...nothing, settingUp: 'Who should be in it?' }, WORKPLAN)).for).toBe('set-up');
    const read = (extract.mock.calls[0] as any)[1][0].content;
    expect(read).toContain('it last asked them: "Who should be in it?"');
    expect(read).toContain('set-up (into the check-in you are setting up with me now)');
  });

  it('is for the set-up when the model cannot say, and is asked about when nothing is being set up', async () => {
    const unclear = async () => ({ for: 'unclear' });
    expect((await whereAFileGoes(unclear, { ...nothing, settingUp: 'Who should be in it?' }, WORKPLAN)).for).toBe('set-up');
    expect((await whereAFileGoes(unclear, nothing, WORKPLAN)).for).toBe('unclear');
  });

  it('carries the waiting set-up on, with the words of the file, and never lets it go', async () => {
    const seen: string[] = [];
    const engine = { respond: jest.fn(async () => ''), extract: jest.fn(async (_p: string, h: any[], tool: any) => { seen.push(`${tool?.name}: ${h.map((x) => x.content).join('\n')}`); return tool?.name === 'what_the_file_is_for' ? { for: 'set-up' } : null; }) };
    const o = anOrganisationToSetUp({ engine });
    (o.prisma as any).organization = { findUnique: jest.fn(async () => ({ name: 'Brightwater Group' })) };
    const setUp: any = { id: 'pr-1', state: 'PARKED', kind: CHECK_IN_SETUP_KIND, personExternalId: 'p-grace', summary: 'Who should be in it?', payload: { asked: 'talking', channel: 'web', newOnes: [{ label: 'Farmer Savings Study' }], said: [] }, createdAt: new Date() };
    o.proposals.push(setUp);
    (o.prisma.assistantProposal as any).findMany = jest.fn(async () => [setUp]);
    (o.prisma.assistantProposal as any).findFirst = jest.fn(async () => (setUp.state === 'PARKED' ? setUp : null));
    const turn = jest.spyOn(o.assistant as any, 'theNextSetUpTurn').mockResolvedValue({ lane: 'start_a_check_in', composedBy: 'model', blocks: [{ type: 'text', body: 'I have Zainab and Daniel from the workplan. What are their email addresses?' }] });
    const got = await o.assistant.aFileArrived(ORG, 'pid-grace', 'u-grace', WORKPLAN, { checkIn: null });
    expect(got.for).toBe('set-up');
    expect((turn.mock.calls[0] as any)[2]).toBe(setUp);
    expect((turn.mock.calls[0] as any)[3]).toContain('Survey tool, Zainab, 15 January');
    expect(setUp.state).toBe('PARKED');
    expect(seen.find((x) => x.startsWith('what_the_file_is_for'))).toContain('Who should be in it?');
  });
});

describe('a file whose place they were asked for', () => {
  it('goes on the check-in they name in their answer, and is never let go', async () => {
    const engine = { respond: jest.fn(async () => ''), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_the_file_is_for' ? { for: 'check-in 2' } : null)) };
    const o = anOrganisationToSetUp({ engine });
    const upload = jest.fn(async () => ({ id: 'doc-1' }));
    (o.assistant as any).moduleRef = { get: () => ({ upload }) };
    jest.spyOn(o.assistant as any, 'whereAFileCouldGo').mockResolvedValue({ ...nothing, theirCheckIns: [{ groundId: 'g-1', label: 'Field team' }, { groundId: 'g-2', label: 'Finance' }] });
    const parked = { id: 'pr-f', state: 'PARKED', kind: 'a_file_sent', summary: 'What is it for?', payload: { fileName: 'Invoices.xlsx', named: true, words: 'Invoice 14', purpose: null } };
    o.proposals.push(parked);
    const r = await (o.assistant as any).resolveParkedFileSent(ORG, 'pid-grace', 'p-grace', parked, 'It is for the finance one.', { userId: 'u-grace' });
    expect(upload).toHaveBeenCalledWith('g-2', 'u-grace', expect.objectContaining({ originalname: 'Invoices.xlsx', buffer: Buffer.from('Invoice 14') }), false, undefined, {});
    expect(r.blocks[0].body).toBe('“Invoices.xlsx” is on your check-in "Finance". Only you can see it until you say otherwise.');
  });
});

describe('the app sends the file and the words typed with it together', () => {
  const file: any = { originalname: 'Workplan.xlsx', size: 1, mimetype: 'application/vnd.ms-excel', buffer: Buffer.from('x') };
  const asker = { userId: 'u-adam', email: 'adam@brightwater.test', organizationId: 'org-b' };
  function world(decided: any, role = 'ADMIN') {
    const prisma: any = {
      organizationMembership: { findUnique: jest.fn(async () => ({ role })) },
      person: { findFirst: jest.fn(async () => ({ id: 'pp', externalId: 'x' })) },
      ground: { findMany: jest.fn(async () => [{ id: 'g-1', label: 'Field team', initiatorId: 'u-adam' }]), findUnique: jest.fn(async () => ({ label: 'Field team', brief: 'Lamps sold in the field' })) },
      groundParticipant: { findMany: jest.fn(async () => []) },
      organization: { findUnique: jest.fn(async () => ({ name: 'Brightwater Group' })) },
    };
    const assistant: any = { aFileArrived: jest.fn(async () => decided) };
    const documents: any = { textOutOf: jest.fn(async () => 'Survey tool, Zainab'), upload: jest.fn(async () => ({ id: 'doc-1' })) };
    return { svc: new AskService(prisma, assistant, {} as any, {} as any, documents), assistant, documents };
  }

  it('gives both to the one decision and says what it says', async () => {
    const reply = { lane: 'start_a_check_in', composedBy: 'model', blocks: [{ type: 'text', body: 'Who should be in it?' }] };
    const w = world({ for: 'set-up', reply });
    expect(await w.svc.addAFile(asker, file, { message: 'This is the plan.' })).toBe(reply);
    expect(w.assistant.aFileArrived).toHaveBeenCalledWith('org-b', 'pp', 'u-adam', expect.objectContaining({ fileName: 'Workplan.xlsx', caption: 'This is the plan.', words: 'Survey tool, Zainab' }), { checkIn: null });
    expect(w.documents.upload).not.toHaveBeenCalled();
  });

  it('on a check-in, it is kept private to them there, and said', async () => {
    const w = world({ for: 'check-in', reply: null });
    const r: any = await w.svc.addAFile(asker, file, { groundId: 'g-1' });
    expect(w.documents.upload).toHaveBeenCalledWith('g-1', 'u-adam', file, false, undefined);
    expect(r.addedTo).toEqual({ groundId: 'g-1', documentId: 'doc-1' });
    expect(r.blocks[0].body).toBe('“Workplan.xlsx” is on your check-in "Field team". Only you can see it until you say otherwise.');
  });

  it('a guest, whom the app never offers it to, is refused before it is read', async () => {
    const w = world(null, 'GUEST');
    await expect(w.svc.addAFile(asker, file, {})).rejects.toThrow(/guest here/);
    expect(w.documents.textOutOf).not.toHaveBeenCalled();
  });
});
