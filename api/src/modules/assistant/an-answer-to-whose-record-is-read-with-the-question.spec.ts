import { AssistantService } from './assistant.service';

/**
 * 20-DAY RUN, DAY 02, RETEST 3 (D-243M). Groundwork asked Thandiwe "Whose record should I put the 22 January deadline on - Riaan Botha or Sipho
 * Dlamini?", and her answer "Riaan's. The VAT workings are his job." was read alone: it changed no goal, and a goal draft was opened named after
 * her sentence. The goal reader now reads her answer with what Groundwork had just said, and her yes is checked against the same words.
 */
const ASKED = 'Whose record should I put the 22 January deadline on - Riaan Botha or Sipho Dlamini?';
const SHE_SAID = "Riaan's. The VAT workings are his job.";

it('her answer is read with the question it answers, and the target is said back for her yes', async () => {
  const read: string[] = [];
  const created: any[] = [];
  const self: any = {
    engine: { extract: jest.fn(async (_p: string, h: any[]) => { read.push(h[0].content); return /22 January deadline/.test(h[0].content) ? { changes: true, adds: [{ checkIn: 'D2T VAT monthly', aim: 'VAT workings finished', whose: 'Riaan', because: 'The VAT workings are his job' }] } : { changes: false }; }) },
    prompts: null,
    prisma: {
      assistantTurn: { findMany: jest.fn(async () => [{ content: ASKED, createdAt: new Date() }]) },
      assistantProposal: { create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'pr-1', ...data }; }) },
    },
    /* The reader is apart from the store since B3 (D-376M), so a yes can be read again without writing a copy. */
    theGoalChangeRead: (AssistantService.prototype as any).theGoalChangeRead,
    theCheckInsSheRuns: async () => [{ id: 'g-vat', label: 'D2T VAT monthly', goals: [], people: [{ id: 'p-riaan', firstName: 'Riaan' }, { id: 'p-thandiwe', firstName: 'Thandiwe' }], leadParticipantId: 'p-thandiwe' }],
  };
  const reply = await (AssistantService.prototype as any).aGoalChangeSaidBack.call(self, 'org-o', 'x-thandiwe', 'u-thandiwe', null, SHE_SAID);
  const said = (reply?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
  console.log(`THE GOAL READER READ\n${read[0]}\n\nTHANDIWE READS\n${said}`);
  expect(read[0]).toContain(ASKED);
  expect(read[0]).toContain(SHE_SAID);
  expect(reply?.lane).toBe('set_an_objective');
  expect(said).toMatch(/Riaan/);
  expect(said).not.toMatch(/started a draft/);
  expect(created[0].payload.message).toContain(ASKED);
});
