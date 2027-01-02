import { theMatterDirectMorning, theNeedsYouLines } from './the-direct-morning';
import { theThingsThatMatter, theOpeningFrom } from '../conversation/the-one-thing-today';
import { whatThePlaceIsWaitingOn } from '../board/what-the-whole-place-is-waiting-on';
import { theWaitsAsTheAccountReadsThem } from '../account/the-account';

/*
 * EVERY "SINCE" A WAIT IS SAID WITH READS THE DAY IT BEGAN, FROM THE ONE OWNER (the 21 December demo run, F1.10; rebuilt on r11).
 *
 * Tunde said on 4 January that the containers had waited on the ministry since 23 December, and the record kept that day on the wait
 * (waitingSince). Hajiya Fatima's morning summary that same morning read the moment the wait was written down and said he "has been waiting on
 * the Ministry of Finance since 4 January". The board, the glance and the switchboard already read whenAWaitBegan; the lead's morning, the
 * person's own opening, and the place-wide list that Ask's who-is-waiting answer reads now read it too.
 */

const MONDAY = new Date('2027-01-04T09:45:00Z');
const THE_MINISTRY = {
  id: 'w-idec', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance',
  what: 'approval of the IDEC for the sugar refinery spare parts', status: 'BLOCKING',
  createdAt: new Date('2027-01-04T09:36:04Z'), waitingSince: new Date('2026-12-23T00:00:00Z'),
};
/* The check-in's account as the lead reads it, holding only these waits (one-source plan, step 4, part 3: the morning reads the account). */
const anAccount = (waits: any[]) => ({ waits: theWaitsAsTheAccountReadsThem(waits), items: [], people: [], asOf: MONDAY }) as any;
const fatimasMorning = (waits: any[]) => theMatterDirectMorning({
  groundId: 'g-federal', label: 'Federal requests', board: {},
  people: [{ id: 'p-tunde', name: 'Tunde Adeyemi' }, { id: 'p-fatima', name: 'Fatima Bello' }] as any, hers: new Set(['p-fatima']),
  account: anAccount(waits), lastCheckIn: {}, firstOpened: {}, workingDays: null, now: MONDAY, zone: 'Africa/Lagos',
}).parts.flatMap((p) => p.lines.map((l) => l.text));

describe("the lead's morning reads the day a wait began, never the day it was written down", () => {
  it('says the day Tunde said it began, 23 December', () => {
    const lines = fatimasMorning([THE_MINISTRY]);
    const line = lines.find((l) => /Ministry of Finance/.test(l));
    console.log(`WHAT HAJIYA FATIMA READS\n${line}`);
    /* In the one renderer's words since 24 December (one-source plan, step 4, part 3), with the day in full. */
    expect(line).toBe('Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts, since Wednesday 23 December 2026.');
    expect(lines.join('\n')).not.toContain('since 4 January');
  });

  it('a wait nobody gave a first day for is said with no day in the morning, never the day it was written down', () => {
    const lines = fatimasMorning([{ ...THE_MINISTRY, waitingSince: null }]);
    expect(lines).toContain('Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts.');
    expect(lines.join('\n')).not.toContain('4 January');
  });

  it('a wait on the lead herself reads the day it began too, in the sales morning', () => {
    const onHer = { ...THE_MINISTRY, onParticipantId: 'p-fatima', onLabel: null, what: 'the signed cover letter', waitingSince: new Date('2026-12-28T00:00:00Z') };
    const { lines } = theNeedsYouLines({ account: anAccount([onHer]), people: [{ id: 'p-tunde', name: 'Tunde Adeyemi' }, { id: 'p-fatima', name: 'Fatima Bello' }], hers: new Set(['p-fatima']), now: MONDAY, zone: 'Africa/Lagos', deals: [], board: {} } as any, (pid) => (pid === 'p-tunde' ? 'Tunde' : null));
    expect(lines.map((l) => l.text)).toContain('Tunde is waiting on you for the signed cover letter, since Monday 28 December 2026.');
  });
});

describe('the person waited on, and the place-wide list, read the same day', () => {
  it("Fatima's own opening says since 28 December", () => {
    const things = theThingsThatMatter({
      participantId: 'p-fatima', firstName: 'Fatima', callThem: (id) => (id === 'p-tunde' ? 'Tunde' : null),
      waits: [{ id: 'w1', fromParticipantId: 'p-tunde', onParticipantId: 'p-fatima', what: 'the signed cover letter', status: 'WAITING', open: true, began: new Date('2026-12-28T00:00:00Z'), createdAt: new Date('2027-01-04T09:36:04Z'), waitingSince: new Date('2026-12-28T00:00:00Z') }],
      carriedWaitIds: new Set(), deals: [], silentSince: new Map(), bills: null, billWord: 'invoice', now: MONDAY, zone: 'Africa/Lagos',
    });
    const opening = theOpeningFrom('Fatima', things, false, 'Federal requests')?.text;
    console.log(`WHAT FATIMA READS\n${opening}`);
    expect(opening).toContain('since 28 December');
  });

  it('counts the days from the day it began', () => {
    const [w] = whatThePlaceIsWaitingOn([{ ...THE_MINISTRY, what: 'approval of the IDEC', fromPersonKey: 'tunde', onPersonKey: null, onParticipantId: null } as any], MONDAY);
    expect(w.waitingDays).toBe(12);
  });
});
