/**
 * THE NAME SHE SAID REACHES THE CARD (Halden quarter test, R68, 27 November 2026).
 *
 * A lead wrote "The check-in is called Weekly cash book" and the setup card's name was empty: the name was read only by a "Call it ..."
 * word pattern. The setup reading now takes the name however it is said, and that is what the screen is handed.
 */
import { EntryService } from './entry.service';

const SAID = "I run a small finance office. Each Friday Tolu sends me the cash book and I need to know where it doesn't match the bank statement. The check-in is called Weekly cash book. Tolu Adeyemi, tolu@fern.test, is the only one in it.";

describe('the name she said reaches the card', () => {
  const world = (extracted: any) => {
    const prisma: any = {
      platformSetting: { findUnique: jest.fn(async () => null) },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Funmi', lastName: 'Ade', jobTitle: null })) },
      ground: { findMany: jest.fn(async () => []) },
    };
    const anthropic: any = { extract: jest.fn(async () => extracted), respond: jest.fn(async () => 'Thank you.') };
    const prompts: any = { getActive: jest.fn(async () => { throw new Error('none'); }) };
    const service = new EntryService(anthropic, prisma, {} as any, {} as any, {} as any, {} as any, {} as any, prompts);
    (service as any).guardedReply = jest.fn(async () => 'Thank you.');
    return { service, anthropic };
  };
  const said = [{ role: 'user' as const, content: SAID }];

  it('the setup reading is asked for the name, and the name it heard is what the screen gets', async () => {
    const { service, anthropic } = world({ mode: 'recurring', name: 'Weekly cash book', peopleNamed: ['Tolu Adeyemi'] });
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, undefined, { userId: 'u-f', organizationId: 'o1' });
    const schema = JSON.stringify(anthropic.extract.mock.calls[0]);
    expect(schema).toMatch(/"name":\{"type":"string"/);
    expect(out.extracted.name).toBe('Weekly cash book');
  });

  it('no name is made up when the reading heard none', async () => {
    const { service } = world({ mode: 'recurring', peopleNamed: ['Tolu Adeyemi'] });
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, undefined, { userId: 'u-f', organizationId: 'o1' });
    expect(out.extracted.name).toBeUndefined();
  });
});
