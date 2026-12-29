import { askGroundwork } from './request-92-harness';
import { onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';

/*
 * ONE YES SETTLES WHAT ONE MESSAGE HAD OFFERED (VM-01, 29 December 2026). Kevin's long message was answered with a target for Faith, his plan for the
 * board and a call to his sister, each on his yes. Each offer let the one before it go, so his "Yes" kept nothing, and he read "All set.".
 */
const OFFERS = [
  { id: 'plan', kind: 'add_commitment', summary: 'Shall I add "Send the board our plan" as something you will do by Tuesday?' },
  { id: 'call', kind: 'todo', summary: 'On your list: "call my sister" (on Friday). Yes to keep it, no to leave it.' },
  { id: 'leave', kind: 'leave_request', summary: 'I will ask for your leave on Monday 8 February. Is that right?' },
];

function kevin(read: any, offers = OFFERS) {
  const h = askGroundwork({ userId: 'kevin', role: 'MEMBER', engine: { extract: async (_p: string, _h: any, tool: any) => (tool?.name === 'what_they_do' ? read : null) } as any });
  const rows = offers.map((o, i) => ({ ...o, state: 'PARKED', payload: { offeredWith: 'plan', offeredOn: 'web' }, createdAt: new Date(2027, 1, 2, 9, i) }));
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'kevin-x', linkedUserId: 'kevin', active: true })) as any;
  h.prisma.assistantProposal.findMany = jest.fn(async () => [...rows].reverse().filter((r) => r.state === 'PARKED')) as any;
  (h.service as any).executive = { aCarry: jest.fn(async () => null) };
  const settled: [string, string][] = [];
  (h.service as any).resolveParked = async (_o: string, _p: string, _w: string, parked: any, answer: string) => { settled.push([parked.id, answer]); return { lane: 'x', composedBy: 'rules', blocks: [{ type: 'text', body: `Done with ${parked.id}.` }] }; };
  return { settled, hear: async (m: string) => { const r = await h.service.theReplyToWhatWasOfferedTogether('org', 'kevin', m); return r && asATextMessage(r); } };
}

describe('one yes settles what one message had offered', () => {
  it('keeps every one of them, and asks about the leave again on its own', async () => {
    const k = kevin({ does: 'yes' });
    const said = await k.hear('Yes please');
    expect(k.settled).toEqual([['plan', 'yes'], ['call', 'yes']]);
    expect(said).toContain('I will ask for your leave on Monday 8 February. Is that right?');
  });
  it('keeps only the ones named, and asks again about the others', async () => {
    const k = kevin({ does: 'yes', which: [2] });
    const said = await k.hear('Yes to the call');
    expect(k.settled).toEqual([['call', 'yes']]);
    expect(said).toContain('Send the board our plan');
    expect(said).toContain('your leave');
  });
  it('a change goes to the one it is about', async () => {
    const k = kevin({ does: 'changes', which: [1] });
    await k.hear('Make the plan Wednesday');
    expect(k.settled).toEqual([['plan', 'Make the plan Wednesday']]);
  });
  it('a no lets all of them go', async () => {
    const k = kevin({ does: 'no' });
    await k.hear('No, none of that');
    expect(k.settled).toEqual([['plan', 'no'], ['call', 'no'], ['leave', 'no']]);
  });
  it('a yes on WhatsApp never settles what was offered in the app', async () => {
    const k = kevin({ does: 'yes' });
    expect(await onWhatsApp(() => k.hear('Yes'))).toBeNull();
    expect(k.settled).toEqual([]);
  });
  it('leaves something else, or one thing waiting alone, to be read as any message is', async () => {
    expect(await kevin({ does: 'something_else' }).hear('Who is off today?')).toBeNull();
    expect(await kevin({ does: 'yes' }, OFFERS.slice(0, 1)).hear('Yes')).toBeNull();
  });
});
