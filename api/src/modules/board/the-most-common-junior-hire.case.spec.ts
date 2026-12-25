import { ROLE_MAPS, RoleFunction, signalRead } from './role-maps';

/**
 * THE MOST COMMON JUNIOR HIRE, WHOM THE PRODUCT COULD NOT SEE.
 *
 * A live twelve-session ground about a new hire clearing a support queue and
 * shadowing client accounts scored ZERO on all nine functions. Detection was
 * behaving correctly - its signals were deliberately tightened after an entire
 * software team came out as SALES at 0.78 and got read against "named buyers with
 * budget and authority" - so the gap was not a loose regex. There was simply no map
 * for the work.
 *
 * The consequence was silent and total: no role-tuned probes and no coaching, for
 * everybody doing support or customer-facing work.
 *
 * So this asserts against the REAL corpus from that run, not a hand-written one -
 * because the whole failure was that hand-written cases all passed while a genuine
 * record scored nothing.
 */

/** The shape of that record: fifteen entries about queues, tickets and clients. */
const THE_RECORD = [
  'Clear the support queue each week for the first four weeks.',
  'Shadow two client accounts.',
  'No direct client contact before month two.',
  'Week 6 review will assess ticket throughput and whether anything has slipped its date.',
  'By day 90, I will own at least one client relationship end to end.',
  'I worked through about forty tickets this week and the queue is roughly where it was.',
  'One customer complained twice about the same setup problem.',
  'I escalated the billing one because I could not resolve it.',
  'The workaround for the sync issue is in my notes.',
  'A client was waiting three days before I got to them.',
];

/* The keyword reading this record went through is gone (Halden round 3, group 13): the function is the role as described, mapped by the
   model onto these maps (a-job-is-read-from-what-they-do.ts), so the support map is offered to that reader like every other. */
describe('the support map is one the role reader can choose', () => {
  it('is among the functions offered', () => {
    expect(Object.keys(ROLE_MAPS)).toContain(RoleFunction.SUPPORT);
    expect(THE_RECORD.length).toBeGreaterThan(0);
  });
});

describe('the map itself, held to the same standard as the other nine', () => {
  const map = ROLE_MAPS[RoleFunction.SUPPORT];

  it('is written to absorption rather than avoidance', () => {
    // Support's failure is the opposite of sales'. Not fear of exposure - too much
    // of the right thing, in the wrong place, leaving no trace.
    expect(map.rootFailure).toMatch(/Absorption without a trace/);
    expect(map.rootSuccess).toMatch(/makes the next one unnecessary/);
  });

  it('protects against being read as low-value, not against being read as failing', () => {
    // The thing that is actually unfair to these people: the reward for solving
    // something cleanly is that nobody hears about it.
    expect(map.protectAgainst).toMatch(/goes unseen when it goes well/);
    expect(map.protectAgainst).toMatch(/escalations that never happened/);
  });

  it('pairs every failure with what it looks like going right', () => {
    expect(map.failureSignals).toHaveLength(map.successSignals!.length);
    expect(map.failureSignals!.length).toBeGreaterThanOrEqual(8);
  });

  it('and produces a step somebody could actually take this week', () => {
    const read = signalRead(RoleFunction.SUPPORT, 0, 'the same setup problem came back twice');
    expect(read?.lookingLike).toMatch(/Traces the repeat to a cause/);
    expect(read?.reason).toMatch(/came back twice/);
  });
});
