/**
 * ROUND 10, READ FROM THE REAL MODEL (R9-6, R9-7, R9-8). Local only, no database: the record is in memory and only the model is called.
 * Run from a folder that has credentials/service-account.json:
 *   cd <checkout>/api && GEMINI_MODEL=gemini-4-neon npx ts-node -T <this file>
 * Each turn is asked with the rule and with it taken out, so the two can be read side by side.
 */
import { ConversationService } from '../../src/modules/conversation/conversation.service';
import { ConversationContextService } from '../../src/modules/conversation/context.service';
import { AnthropicService } from '../../src/modules/conversation/anthropic.service';
import { SEED_PROMPTS } from '../../src/modules/conversation/prompt-library';
import { theFrameFrom } from '../../src/modules/conversation/what-a-complete-answer-holds';
import { WHAT_THEY_JUST_SAID_COMES_FIRST } from '../../src/modules/conversation/what-they-just-said-comes-first';
import { THE_TELLING_PROMPT, theTellingHolds } from '../../src/modules/grounds/what-a-participant-is-told-about-this';

const TIMES = Number(process.env.TIMES ?? 3);
const model = new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? process.env.GEMINI_MODEL : k === 'gemini.projectId' ? process.env.GEMINI_PROJECT_ID : undefined) } as any);
const who = (id: string, first: string, last: string, role: string, partyType: string) => ({
  id, groundId: 'g1', partyType, managingOnly: false, roleAsDescribed: role, createdAt: new Date('2026-11-02'), nameGiven: null,
  email: `${first.toLowerCase()}@msingi.test`, userId: `u-${id}`, user: { firstName: first, lastName: last },
});
const PEOPLE = [who('p0', 'Baraka', 'Mutua', 'Operations lead', 'INITIATOR'), who('p1', 'Imani', 'Hassan', 'Stock analyst', 'PARTICIPANT'), who('p2', 'Lerato', 'Nkosi', 'Depot manager', 'PARTICIPANT'), who('p3', 'Tobi', 'Adeyemi', 'Field engineer', 'PARTICIPANT')];
const FRAME = theFrameFrom({
  fields: [
    { id: 'depots-covered', asks: 'Which of the four depots do you cover in this move?', shape: 'PLACE', matters: 'see who covers which depot' },
    { id: 'variance', asks: 'What is the stock variance so far?', shape: 'QUANTITY', matters: 'size the gap' },
    { id: 'blockers', asks: 'What is holding the move up?', shape: 'THING', matters: 'see what is in the way' },
  ],
} as any);

async function thePrompt(me: any, said: string) {
  const ground = {
    id: 'g1', organizationId: 'org1', scenario: 'GOAL_ALIGNMENT', moment: 'STARTING', label: 'Ledgerline stock system move', mode: 'SHARED', timelineDays: 60, cadence: 'WEEKLY',
    startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, resolutionState: null, initiatorId: 'p0', peersVisibleToEachOther: true, expectThemToUnblock: true,
    brief: 'We are moving the four depots, Nairobi, Nakuru, Kisumu and Mombasa, onto Ledgerline. I want to know where each depot stands.',
    participantsHearTheLeadsExpectation: false, objectives: [], report: null, leadContextNotes: [], participants: PEOPLE,
  };
  const seed: any = {
    ground: { findUnique: async () => ground, findFirst: async () => ground },
    conversationTurn: { findMany: async (a: any) => (a?.where?.checkInId === 'ci2' ? [{ role: 'PERSON', content: said, createdAt: new Date() }] : []) },
  };
  const prisma: any = new Proxy(seed, { get: (t: any, m: string) => new Proxy(t[m] ?? {}, { get: (x: any, f: string) => x[f] ?? (async () => (f.endsWith('Many') || f === 'groupBy' ? [] : null)) }) });
  const none: any = { get: () => undefined };
  const svc: any = new ConversationService(prisma, { getActiveContent: async (k: string) => SEED_PROMPTS.find((p) => p.key === k)?.content ?? null } as any,
    { respond: async () => '', extract: async () => null } as any, new ConversationContextService(prisma), none, none, none, none, none, none);
  svc.theFrameFor = async () => FRAME;
  return svc.composeSystemPrompt({ id: 'ci2', groundId: 'g1', participantId: me.id, sessionNumber: 2, participant: me }, said) as Promise<string>;
}

async function main() {
  for (const [me, said] of [
    [PEOPLE[1], 'Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for the count file from Lerato.'],
    [PEOPLE[2], 'Kisumu is running. Mombasa waiting for scanners.'],
    [PEOPLE[1], 'Hello, I am ready.'],
    /* A real request to pass something on, which is still answered with the offer. */
    ...(process.env.ASKS ? [[PEOPLE[3], process.env.ASKS]] : []),
    /* R9-17: Tobi's email of 16 November, answered "I can pass this straight to Baraka" and "what date did the compressor fail?" */
    [PEOPLE[3], 'Baraka,\n\nNakuru cold room compressor failed overnight, room is at 14. I am on my way. Kito is moving the dairy into a Kifaru reefer.\n\nTobi'],
  ] as [any, string][]) {
    if (process.env.ONLY && me.user.firstName !== process.env.ONLY) continue;
    const prompt = await thePrompt(me, said);
    if (process.env.SHOW) { const i = prompt.indexOf('WHAT THEY HAVE NOT SAID YET'); console.log(prompt.slice(i < 0 ? -6000 : i)); process.exit(0); }
    console.log(`\n#### ${me.user.firstName}: ${said}\n(rule in the prompt: ${prompt.includes(WHAT_THEY_JUST_SAID_COMES_FIRST)}, ${prompt.length} characters)`);
    for (const [name, p] of [['WITHOUT', prompt.replace(WHAT_THEY_JUST_SAID_COMES_FIRST, '')], ['WITH', prompt]] as const) {
      for (let i = 0; i < TIMES; i += 1) console.log(`${name} ${i + 1}: ${await model.respond(p, [{ role: 'user', content: said }] as any).catch((e: any) => `FAILED ${e?.message}`)}`);
    }
  }
  const about = "Fatuma Bello sends the depots' weekly spend and her sheet every Friday.";
  console.log('\n#### Fatuma\'s telling');
  for (let i = 0; i < TIMES; i += 1) {
    const t = Date.now();
    const raw = await model.respond(THE_TELLING_PROMPT, [{ role: 'user', content: `What this check-in is called: Depots' spend\nHow many times these people will be asked: 4 times\n\nWhat the person who set it up wrote:\n${about}` }] as any).catch((e: any) => `FAILED ${e?.message}`);
    console.log(`${i + 1} (${Date.now() - t} ms) RAW: ${raw}\n   KEPT: ${theTellingHolds(raw, { otherNames: ['Fatuma', 'Bello', 'Baraka', 'Mutua'], about: `Depots' spend ${about}`, rounds: 4 })}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
