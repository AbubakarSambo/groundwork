import { GROUND, LUCY, MARY, ORG, SAM, aShelfFakePrisma, aWriterFor } from './a-shelf-for-specs';
import { Librarian } from './the-librarian';
import { answerFromTheDocuments } from '../assistant/a-question-is-answered-from-the-documents';
import { aTeamTargetNamesNobody, theNamesInTheCheckIn } from '../prisma/a-team-target-names-nobody';

/**
 * D-344M (20-day run, day 02, retest 6), a release blocker. On "D2Z payments Tuesdays", where each person sees only their own target,
 * Ask told Aisha "another target of 3 payment screens done" and Faith "another target of 5 payment screens done". The team's memory book,
 * which everybody in the check-in reads, held both shares as "A target of the team is Payment screens done, at 5" and "... at 3".
 * Everything Ask is given for each of them is read here, as Aisha and as Faith asking about targets, and neither is given the other's number.
 */
const NOW = new Date('2027-01-13T16:50:00Z');
const KEVIN = LUCY;
const AISHA = MARY;
const FAITH = SAM;

function aPaymentsCheckIn(whoSeesTargets: 'THEIR_OWN' | 'EVERYBODY', teams: any[] = []) {
  const prisma = aShelfFakePrisma({
    people: [
      { id: KEVIN.participantId, groundId: GROUND, userId: KEVIN.userId, nameGiven: 'Kevin', email: 'kevin@x.com', leftAt: null, user: { firstName: 'Kevin', lastName: 'Mutua' } },
      { id: AISHA.participantId, groundId: GROUND, userId: AISHA.userId, nameGiven: 'Aisha', email: 'aisha@x.com', leftAt: null, user: { firstName: 'Aisha', lastName: 'Abdi' } },
      { id: FAITH.participantId, groundId: GROUND, userId: FAITH.userId, nameGiven: 'Faith', email: 'faith@x.com', leftAt: null, user: { firstName: 'Faith', lastName: 'Chepkoech' } },
    ],
    checkIns: [],
  });
  const shares = [
    { id: 'o-aisha', name: 'Payment screens done', target: 5, count: 0, ownerParticipantId: AISHA.participantId, isADecisionAboutAPerson: false, setByParticipantId: null, createdAt: NOW },
    { id: 'o-faith', name: 'Payment screens done', target: 3, count: 0, ownerParticipantId: FAITH.participantId, isADecisionAboutAPerson: false, setByParticipantId: null, createdAt: NOW },
  ];
  prisma.groundObjective.findMany = async () => [...teams, ...shares];
  const find = prisma.ground.findUnique;
  prisma.ground.findUnique = async (a: any) => { const g = await find(a); return g ? Object.assign(g, { whoSeesTargets }) : g; };
  const many = prisma.ground.findMany;
  /* Each of them is in the check-in, so each is given its record, as the real query gives it (the shared fake gives it only to its lead). */
  prisma.ground.findMany = async (a: any) => (a?.where?.OR ? [await find({ where: { id: GROUND } })] : await many(a)).map((g: any) => Object.assign(g, { whoSeesTargets }));
  return prisma;
}

async function everythingAskIsGiven(whoSeesTargets: 'THEIR_OWN' | 'EVERYBODY', userId: string, question: string, teams: any[] = []): Promise<string> {
  const prisma = aPaymentsCheckIn(whoSeesTargets, teams);
  await aWriterFor(prisma).rebuildGround(ORG, GROUND, NOW);
  const given: string[] = [];
  const engine = { extract: jest.fn(async (system: string, history: any[]) => { given.push(system, ...history.map((h) => String(h.content))); return { found: true, answer: 'x' }; }) };
  await answerFromTheDocuments({ prisma, engine, memory: new Librarian(prisma) }, { organizationId: ORG, userId, groundId: GROUND, question });
  return given.join('\n');
}

describe("a person's share of a target is never in what Ask is given for anybody else", () => {
  it('Aisha, asking how many screens Faith has and how many she has, is given her own 5 and never Faith’s 3', async () => {
    const given = await everythingAskIsGiven('THEIR_OWN', AISHA.userId, 'On D2Z payments Tuesdays, how many screens does Faith have to do, and how many do I?');
    expect(given).toContain('What Groundwork has kept about Sales');
    expect(given).not.toMatch(/Payment screens done, at 3|target is 3\b|\bat 3\b/);
    expect(given).not.toContain('A target of the team is Payment screens done');
  });

  it('Faith, asking what target Aisha has, is given nothing of Aisha’s 5', async () => {
    const given = await everythingAskIsGiven('THEIR_OWN', FAITH.userId, 'What target has Aisha got on D2Z payments Tuesdays?');
    expect(given).toContain('What Groundwork has kept about Sales');
    expect(given).not.toMatch(/Payment screens done, at 5|target is 5\b|\bat 5\b/);
    expect(given).not.toContain('A target of the team is Payment screens done');
  });

  /* Changed in the B1 fix round (D-383M): the team's book holds no targets any more, so this reads where Ask now reads them, the goal rows
     through the board's rule. The bar is the same: where everybody sees every number, each share with its holder's name, never as the team's. */
  it('where everybody sees every number, Ask is given whose each share is, never that a share is the team’s', async () => {
    const given = await everythingAskIsGiven('EVERYBODY', FAITH.userId, 'What are the targets on D2Z payments Tuesdays?');
    expect(given).toContain('Aisha Abdi’s own goal is “Payment screens done”.');
    expect(given).toContain('Your own goal is “Payment screens done”.');
    expect(given).toMatch(/Aisha Abdi’s own goal is “Payment screens done”\.[^\n]*Its target is 5\b/);
    expect(given).not.toContain('A target of the team is Payment screens done');
    expect(given).not.toMatch(/The team’s goal is “Payment screens done”/);
  });

  /* D-383M (retest 11): the team's book was written before the target was renamed, and still held the split, and the log of target changes gave
     Aisha the lead's reason about Faith. The book holds no target; the reason about a person is the lead's, read only by whoever runs it. */
  it('Aisha is given neither Faith’s share from the book nor the lead’s reason about Faith from the log of changes', async () => {
    const team = { id: 'o-team', groundId: GROUND, name: 'The team ships 12 screens by 26 February.', target: 12, count: 0, ownerParticipantId: null, isADecisionAboutAPerson: false, setByParticipantId: KEVIN.participantId, createdAt: NOW };
    const log = { targetChanges: [{ objectiveId: 'o-team', from: 12, to: 12, said: 'Split the 12 screens: Aisha takes 8 and Faith 4, because Faith is still finishing the login fix.', toName: 'The team ships 12 screens by 26 February, split with Aisha taking 8 and Faith taking 4.', because: 'Faith is still finishing the login fix.', fromNames: ['the team’s “Screens shipped”'], byParticipantId: KEVIN.participantId, at: '2027-01-13T02:52:23.242Z' }] };
    const prisma = aPaymentsCheckIn('THEIR_OWN', [team]);
    const many = prisma.ground.findMany;
    prisma.ground.findMany = async (a: any) => (await many(a)).map((g: any) => Object.assign(g, { groundAuditLog: log }));
    await aWriterFor(prisma).rebuildGround(ORG, GROUND, NOW);
    for (const who of [AISHA, FAITH]) {
      const given: string[] = [];
      const engine = { extract: jest.fn(async (system: string, history: any[]) => { given.push(system, ...history.map((h) => String(h.content))); return { found: true, answer: 'x' }; }) };
      await answerFromTheDocuments({ prisma, engine, memory: new Librarian(prisma) }, { organizationId: ORG, userId: who.userId, groundId: GROUND, question: 'How is the 12 split, and why?' });
      const all = given.join('\n');
      expect(all).toContain('The team’s goal is “The team ships 12 screens by 26 February”.');
      expect(all).toContain('On 13 January the goal changed.');
      expect(all).not.toMatch(/login fix|taking 8|taking 4|takes 8|Faith 4/);
    }
  });

  /* D-344M reopened (retest 10): the team's target was stored as "The team ships 12 screens by 26 February, split with Aisha taking 8
     and Faith taking 4.", and Ask told Faith "Aisha takes 8 screens and you take 4". The team target is written through the writer's rule
     (prisma/a-team-target-names-nobody), as every door writes it, and Faith is given the team's 12 and nothing of Aisha's 8. */
  it('Faith is given the team’s target as it is written, and never Aisha’s share inside its name', async () => {
    const said = { model: 'GroundObjective', action: 'create', args: { data: { groundId: GROUND, name: 'The team ships 12 screens by 26 February, split with Aisha taking 8 and Faith taking 4.', target: 12, unit: 'screens', ownerParticipantId: null } } };
    const people = theNamesInTheCheckIn([{ user: { firstName: 'Kevin', lastName: 'Mutua' } }, { user: { firstName: 'Aisha', lastName: 'Abdi' } }, { user: { firstName: 'Faith', lastName: 'Chepkoech' } }]);
    const written: any = await aTeamTargetNamesNobody(said, async () => people, async () => null);
    const team = { id: 'o-team', ...written.args.data, count: 0, isADecisionAboutAPerson: false, setByParticipantId: KEVIN.participantId, createdAt: NOW };
    const given = await everythingAskIsGiven('THEIR_OWN', FAITH.userId, 'What target has Aisha got on D2R build Mondays, and how is the 12 split?', [team]);
    expect(team.name).toBe('The team ships 12 screens by 26 February.');
    expect(given).not.toMatch(/Aisha taking|taking 8|Aisha takes/);
    expect(given).not.toMatch(/Payment screens done, at 5|\bat 5\b/);
  });
});
