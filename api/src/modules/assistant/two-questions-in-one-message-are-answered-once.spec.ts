/**
 * FIX ROUND 27, AD (D-18-R27-01). Kito wrote on WhatsApp "hey, can you move us onto the bigger plan? and who here is allowed to do that
 * anyway". The message was split into two asks, each read as a question and answered in full, so he read the refusal and the price list,
 * then the same again with another closing offer. Questions alone are one thing: where every part reads as a question, the whole message
 * is answered once.
 */
import { AssistantService } from './assistant.service';

const ALL = 'hey, can you move us onto the bigger plan? and who here is allowed to do that anyway';
const ANSWER = 'I cannot move your organisation onto a bigger plan, because only Amani Kibet, your admin, can change the plan. The bigger plans are Growth at $400 a month, Business at $900 a month and Scale at $1,650 a month.';

function kito(readAs: Record<string, string>) {
  const service: any = Object.create(AssistantService.prototype);
  service.readTheMessage = jest.fn(async (_o: string, _p: string, { message }: any) => ({ is: readAs[message] ?? 'question', checkInId: null, stops: false }));
  service.respondInner = jest.fn(async (_o: string, _p: string, message: string) => ({ blocks: [{ type: 'text', body: message === ALL ? ANSWER : `An answer to "${message}".` }], composedBy: 'model', lane: 'answer_from_documents' }));
  service.theSetUpLetsGo = jest.fn(async () => undefined);
  service.aSetUpIsTakenUp = jest.fn(async () => undefined);
  service.passedToWhoTheyReportTo = jest.fn(async () => null);
  return service;
}

describe('two questions in one message are answered once (fix round 27, AD)', () => {
  it('Kito reads one answer that covers who may change the plan and the prices, once', async () => {
    const service = kito({});
    const reply = await service.eachAskAnswered('o1', 'p-kito', ALL, ['Can you move us onto the bigger plan?', 'Who here is allowed to do that anyway?'], undefined, false);
    const said = reply.blocks.map((b: any) => b.body).join('\n\n');
    console.log(`WHAT KITO READS\n${said}`);
    expect(said).toBe(ANSWER);
    expect(service.respondInner).toHaveBeenCalledTimes(1);
    expect(service.respondInner).toHaveBeenCalledWith('o1', 'p-kito', ALL, undefined, false, expect.any(Date));
  });

  it('a change and a question in one message are still each answered on their own road', async () => {
    const service = kito({ 'Move the Monday check-in to Tuesday.': 'request' });
    const reply = await service.eachAskAnswered('o1', 'p-amani', 'Move the Monday check-in to Tuesday. And who has not answered?', ['Move the Monday check-in to Tuesday.', 'Who has not answered?'], undefined, false);
    expect(service.respondInner).toHaveBeenCalledTimes(2);
    expect(reply.blocks).toHaveLength(2);
  });
});
