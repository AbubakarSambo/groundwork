import * as setupModule from './setup-is-the-first-check-in';
import { SETUP_IS_DONE, SETUP_IS_DONE_AND_WAITS, THE_FIRST_UPDATE_TOO } from './setup-is-the-first-check-in';
import { WHAT_SAVING_THIS_MAKES } from './what-setup-knows';
import { HOW_SETUP_ENDS } from '../conversation/a-short-day';
import { EntryService } from './entry.service';

/**
 * THE LEAD'S SETUP IS THEIR FIRST CHECK-IN (Hafsah, 26 October 2026). Grace sets up a sales team in Kisumu.
 *
 * Changed 3 November 2026 (Hafsah: no question limits and no forced close). Setup no longer asks a scripted "Anything else I should
 * know?", counts two follow-ups, or ends on the product's own goodbye. The model offers to wrap up in its own words, reads back what it
 * set up, and finishes with [[SESSION_COMPLETE]] (HOW_SETUP_ENDS); setup is ready when it does.
 */
describe('how setup ends', () => {
  it('the scripted end is gone', () => {
    for (const gone of ['whereSetupEnds', 'whatToSayAboutTheEndOfSetup', 'THE_BOARD_IS_COVERED', 'THEY_ADDED_SOMETHING_IN_SETUP']) {
      expect(Object.keys(setupModule)).not.toContain(gone);
    }
  });
  /* Changed in F5 (the approved journey, stage 5): nothing is saved yet, so the last line no longer says the board is ready or points below. */
  it('the last line says only what is true before anything is sent', () => {
    expect(SETUP_IS_DONE).toBe('Send the invitations when you are ready.');
    expect(SETUP_IS_DONE).not.toMatch(/Done:|board is ready|below/);
  });
});

describe('the setup conversation itself', () => {
  const world = (reply: string, closed = false) => {
    const anthropic: any = { extract: jest.fn(async () => ({ mode: 'something_new', initial: 'Solar lamp sales in Kisumu', decision: 'sell 200 lamps', peopleNamed: ['Otieno'] })) };
    const prisma: any = { user: { findUnique: jest.fn(async () => null) }, ground: { findMany: jest.fn(async () => []) }, groundParticipant: { findMany: jest.fn(async () => []) } };
    const service = new EntryService(anthropic, prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { active: jest.fn(async () => null) } as any);
    const asked = jest.fn(async () => ({ reply, closed }));
    (service as any).guardedReplyWithClose = asked;
    (service as any).classifyIntent = jest.fn(async () => null);
    (service as any).whatThisLeadAlreadyHas = jest.fn(async () => null);
    return { service, asked };
  };
  const soFar = { mode: 'something_new', initial: 'Solar lamp sales in Kisumu', decision: 'sell 200 lamps' };
  const said = [
    { role: 'user', content: 'A daily check-in for my sales team in Kisumu, 200 lamps by 30 November.' },
    { role: 'assistant', content: 'Who is on the team?' },
    { role: 'user', content: 'Otieno, Akinyi and Wekesa.' },
  ];

  it('the model is told how setup ends, last of all, and no "Anything else I should know?" is put to it', async () => {
    const { service, asked } = world('Where do things stand today, and what is open?');
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, soFar as any);
    expect(out.ready).toBe(false);
    const prompt = String((asked.mock.calls[0] as any[])[0]);
    expect(prompt.trim().endsWith(HOW_SETUP_ENDS)).toBe(true);
    expect(prompt).not.toContain('Anything else I should know?');
  });

  it('while the model keeps asking, setup carries on, whatever the count', async () => {
    const { service } = world('When does Wekesa come back from leave?');
    const long = [...said, ...Array.from({ length: 6 }, (_, i) => [
      { role: 'assistant', content: `Question ${i + 1}?` },
      { role: 'user', content: `Answer number ${i + 1} about the shops in Kisumu.` },
    ]).flat()];
    const out: any = await service.onboard(long as any, undefined, undefined, undefined, soFar as any);
    expect(out.ready).toBe(false);
  });

  it('a lead named from "Thabo\'s team" is Thabo, so the say-back reads "for Thabo to run" (D-248W)', async () => {
    const { service } = world('Who else is in it?');
    (service as any).anthropic.extract = jest.fn(async () => ({ mode: 'something_new', initial: 'Durban stock counts', leadName: 'Thabo’s', peopleNamed: ["Thabo's", 'Sophie', 'Kelechi'] }));
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, soFar as any);
    expect(out.extracted.leadName).toBe('Thabo');
    expect(out.extracted.peopleNamed).toEqual(expect.arrayContaining(['Thabo', 'Sophie', 'Kelechi']));
    expect(JSON.stringify(out.extracted)).not.toMatch(/Thabo['’]s/);
  });

  it('when the model finishes, setup is ready and ends on the board line', async () => {
    const { service } = world('That is everything set up. Thank you, Grace.', true);
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, soFar as any);
    expect(out.ready).toBe(true);
    expect(out.reply.trim().endsWith(SETUP_IS_DONE)).toBe(true);
  });

  /* 20-day run, D-158: Kwabena read "Send the invitations when you are ready." above "Send it to an admin to approve". */
  it('where new check-ins wait for an admin, the last line names the button that is there', async () => {
    const { service } = world('That is everything set up. Thank you, Kwabena.', true);
    (service as any).grounds = { mayOpenHere: jest.fn(async () => ({ may: true, waits: true })) };
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, soFar as any, { userId: 'u-kwabena', organizationId: 'o-mba' });
    expect(out.reply.trim().endsWith('Send it to an admin to approve when you are ready, and the invitations go once they say yes.')).toBe(true);
    expect(out.reply).not.toContain('Send the invitations when you are ready');
    expect(SETUP_IS_DONE_AND_WAITS).toContain('Send it to an admin to approve');
  });

  it('where nothing waits, the last line is the invitations line, as before', async () => {
    const { service } = world('That is everything set up. Thank you, Grace.', true);
    (service as any).grounds = { mayOpenHere: jest.fn(async () => ({ may: true, waits: false })) };
    const out: any = await service.onboard(said as any, undefined, undefined, undefined, soFar as any, { userId: 'u-grace', organizationId: 'o-k' });
    expect(out.reply.trim().endsWith(SETUP_IS_DONE)).toBe(true);
  });
});

/* 20-day run, D-158 and D-153. */
describe('what the setup model is told about the lead and the panel', () => {
  it('a lead setting it up to hear from the team is still asked about their own part', () => {
    expect(THE_FIRST_UPDATE_TOO).toContain('ask instead about their own part');
    expect(THE_FIRST_UPDATE_TOO).not.toContain('do not ask them it at all');
  });
  it('a single yes to the say-back is not the lead\'s own part, and wrap-up waits for it (D-158 retest 3)', () => {
    expect(THE_FIRST_UPDATE_TOO).toContain('do not offer to wrap up until you have asked it once');
    expect(THE_FIRST_UPDATE_TOO).toContain('A yes to what you said back is not their own part.');
  });
  it('the lead is never told to fix the panel themselves', () => {
    expect(WHAT_SAVING_THIS_MAKES.join(' ')).toContain('never tell them to change the panel themselves');
  });
});
