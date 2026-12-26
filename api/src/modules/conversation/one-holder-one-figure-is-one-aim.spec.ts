import { ConversationService } from './conversation.service';

/**
 * ONE HOLDER AND ONE FIGURE IS ONE AIM (20-day run, fix round 5, D-02-R4-02 and D-03-R4-02).
 *
 * Achieng's yard board (bed gw_sweep_twentyday, ground de604713) listed, as Achieng read it:
 *   "Containers stuffed and sealed at Kitengela should reach 60 for Hamid Qureshi ... 39 containers of 60"
 *   "Hamid Qureshi is aiming for 60 containers ... 47 of 60"
 * and "Achieng is aiming to keep overtime under 900 dollars a week" as her own target, beside the team's "Yard overtime a week" of 900.
 * The second and third rows were written by putOwnedTargetsOnTheRecord at 07:22 from a later chat. The reader sees the board's targets,
 * which are the rows on record: these tests read the rows the board is then given.
 */
function aBoardHolding(objectives: any[]) {
  const onRecord = objectives.map((o) => ({ ...o }));
  const prisma: any = {
    groundObjective: {
      findMany: jest.fn(async ({ where }: any) => onRecord.filter((o) => (where.ownerParticipantId === null ? !o.ownerParticipantId : !!o.ownerParticipantId))),
      createMany: jest.fn(async ({ data }: any) => { onRecord.push(...data); return { count: data.length }; }),
      update: jest.fn(async () => ({})),
    },
  };
  const svc = Object.create(ConversationService.prototype) as any;
  svc.prisma = prisma;
  svc.logger = { log: () => undefined, warn: () => undefined };
  svc.theCustomersOnRecordIfSales = async () => null;
  return { svc, onRecord };
}

const HAMID = 'p-hamid';
const ACHIENG = 'p-achieng';
const YARD = [
  { id: 'o-containers', name: 'Containers stuffed and sealed at Kitengela', target: 60, unit: 'containers', ownerParticipantId: HAMID, dueOn: null },
  { id: 'o-overtime', name: 'Yard overtime a week', target: 900, unit: 'dollars', ownerParticipantId: null, dueOn: null },
];

describe('the same holder and the same figure is the same aim', () => {
  it('"Seal 60 containers" for Hamid is his containers target, and the board holds one target of his', async () => {
    const { svc, onRecord } = aBoardHolding(YARD);
    const landed = await svc.putOwnedTargetsOnTheRecord('g-yard', [{ participantId: HAMID, name: 'Seal 60 containers', target: 60 }], ACHIENG);
    expect(landed).toEqual([]);
    expect(onRecord.filter((o) => o.ownerParticipantId === HAMID).map((o) => `${o.name} (${o.target})`)).toEqual(['Containers stuffed and sealed at Kitengela (60)']);
  });

  it('Achieng\'s "overtime under 900 dollars a week" is the team\'s overtime target, never a second one of her own', async () => {
    const { svc, onRecord } = aBoardHolding(YARD);
    await svc.putOwnedTargetsOnTheRecord('g-yard', [{ participantId: ACHIENG, name: 'Achieng is aiming to keep overtime under 900 dollars a week', target: 900 }], ACHIENG);
    expect(onRecord.map((o) => `${o.name} (${o.target})`)).toEqual(['Containers stuffed and sealed at Kitengela (60)', 'Yard overtime a week (900)']);
  });

  it('the same figure said twice in one go is written once', async () => {
    const { svc, onRecord } = aBoardHolding([]);
    await svc.putOwnedTargetsOnTheRecord('g-yard', [
      { participantId: HAMID, name: 'Seal 60 containers', target: 60 },
      { participantId: HAMID, name: 'Hamid Qureshi is aiming for 60 containers', target: 60 },
    ], ACHIENG);
    expect(onRecord.map((o) => o.name)).toEqual(['Seal 60 containers']);
  });

  it('a new figure for Hamid, or the same figure for somebody else, is still a target of its own', async () => {
    const { svc, onRecord } = aBoardHolding(YARD);
    await svc.putOwnedTargetsOnTheRecord('g-yard', [
      { participantId: HAMID, name: 'Load 12 reefers', target: 12 },
      { participantId: 'p-wanjiru', name: 'Seal 60 containers', target: 60 },
    ], ACHIENG);
    expect(onRecord.slice(2).map((o) => `${o.name} (${o.target}) for ${o.ownerParticipantId}`)).toEqual(['Load 12 reefers (12) for p-hamid', 'Seal 60 containers (60) for p-wanjiru']);
  });

  it('two different things of the same figure for one person are two aims: "2 hires" and "2 reports"', async () => {
    const { svc, onRecord } = aBoardHolding([{ id: 'o-hires', name: 'Make 2 hires for the yard', target: 2, unit: 'hires', ownerParticipantId: HAMID, dueOn: null }]);
    await svc.putOwnedTargetsOnTheRecord('g-yard', [{ participantId: HAMID, name: 'Send 2 reports to the port authority', target: 2 }], ACHIENG);
    expect(onRecord.map((o) => `${o.name} (${o.target})`)).toEqual(['Make 2 hires for the yard (2)', 'Send 2 reports to the port authority (2)']);
  });
});
