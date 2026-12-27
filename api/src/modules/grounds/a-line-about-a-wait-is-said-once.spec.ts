import { whatNeedsYouSaidOnce } from './what-needs-you-said-once';
import { whatTheBoardAsksOfTheLead } from './what-the-board-asks-of-the-lead';
import { theDifferencesThatStand, ABOUT_ONE_RECORD } from '../reports/a-difference-is-two-people-disagreeing';
import { REPORT_SCHEMA } from '../reports/reports.service';

/**
 * FIX PLAN 15, U7 (D-03-R14-01, D-12-R14-06, D-02-R14-08). Patrick's What needs you on R9-03 said the one iron-sheets request twice:
 * "Approval from you for 20 extra iron sheets requested on Saturday 16 January is still pending." (the report's still-open line) and
 * "You need to get back to Florence Akello, who is waiting on you ..." (her wait). The line carried an item id or none, never the wait's.
 * The report writer now says which wait, promise or item a still-open line or a difference is about, by id, and the one list says it once.
 * Read here as the text Patrick sees.
 *
 * Changed 24 December 2026 (the 21 December demo run, E): the report keeps no still-open lines of its own, so the cases are of a
 * difference about a wait, and of a difference about no record on file.
 */
const WAIT = 'w-sheets';
const IDS = new Set(['item-latrines', WAIT]);

function patricksToday(report: { divergences: unknown[] }) {
  const sorted = theDifferencesThatStand(report.divergences, IDS);
  const board = {
    decisions: [
      { source: 'blocker', ref: `wait-${WAIT}`, question: 'Florence Akello is waiting on you for approval of 20 extra iron sheets.', why: 'They cannot move until it comes.' },
      ...sorted.divergences.map((d: any) => ({ source: 'divergence', ref: 'difference-d1', question: d.topic, ...(d.about ? { about: [d.about] } : {}) })),
    ],
  };
  const needs = whatNeedsYouSaidOnce({ organizationId: 'o', first: [], needs: whatTheBoardAsksOfTheLead(board, { id: 'g', organizationId: 'o', label: 'Latrines' }), outstanding: null, forTheLead: null });
  return needs.map((n) => n.title);
}

describe('a line about a wait is said once on What needs you', () => {
  it('the schema asks every report writer which item, wait or promise a difference is about', () => {
    expect((REPORT_SCHEMA as any).input_schema.properties.divergences.items.properties.about).toBe(ABOUT_ONE_RECORD);
    expect(ABOUT_ONE_RECORD.description).toContain('item, wait or promise');
  });

  it('a difference about the same wait goes too', () => {
    const difference = { topic: 'Florence says the sheets were asked for on Saturday and Patrick says nothing came to him.', about: WAIT, positions: [{ participantLabel: 'Participant A', view: 'Participant A said she asked.' }, { participantLabel: 'the initiator', view: 'The initiator said nothing came.' }] };
    expect(patricksToday({ divergences: [difference] })).toEqual(['Florence Akello is waiting on you for approval of 20 extra iron sheets.']);
  });

  it('an id that is not on record is not kept, so the line stays as its own thing', () => {
    const difference = { topic: 'Florence says the latrine blocks are signed off and Patrick says nobody signed them.', about: 'w-gone', positions: [{ participantLabel: 'Participant A', view: 'Participant A said they were signed.' }, { participantLabel: 'the initiator', view: 'The initiator said nobody signed.' }] };
    const titles = patricksToday({ divergences: [difference] });
    expect(titles).toHaveLength(2);
  });
});
