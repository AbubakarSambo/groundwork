import { askGroundwork, textOf } from './request-92-harness';

/*
 * D-15-03: "Put 13 hours on Volta Cement Ltd for Tuesday 12 January" holds no word on the hours rule's list, so the model's reading, which
 * named giving hours, went to drafting the week from the record, and she read "I could not find anything on your record for this week to
 * draft your hours from". Hours she gives are said back as she gave them; only a message that gives none is drafted from the week.
 */
describe('hours given in words the rule does not know', () => {
  beforeAll(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }); jest.setSystemTime(new Date('2027-01-14T10:00:00Z')); });
  afterAll(() => jest.useRealTimers());

  const asNanaAma = () => {
    const engine = { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'wants', guide: 'give_your_hours' } : null)) };
    const h = askGroundwork({ userId: 'u-nana', role: 'MEMBER', engine });
    h.prisma.organizationSuite = { findMany: jest.fn(async () => [{ suite: 'time', isOn: true }]), findUnique: jest.fn(async () => ({ isOn: true })) };
    const draftAWeek = jest.fn(async () => ({ weekOf: '2027-01-11', entries: [], found: [] }));
    (h.service as any).timeSheets = { forChat: jest.fn(async () => ({ clients: ['Volta Cement Ltd', 'Lumen Telecom Ghana'], approverFirstName: 'Kwabena' })), draftAWeek };
    return { ...h, draftAWeek, say: async (m: string) => textOf(await h.service.respond('org-a', 'p1', m)) };
  };

  it('Nana Ama reads her 13 hours said back for the day she named, and nothing is drafted from the week', async () => {
    const n = asNanaAma();
    expect(await n.say('Put 13 hours on Volta Cement Ltd for Tuesday 12 January')).toBe('Shall I log 13 hours on Volta Cement Ltd for Tuesday 12 January and send it to Kwabena to approve?');
    expect(n.draftAWeek).not.toHaveBeenCalled();
  });
});
