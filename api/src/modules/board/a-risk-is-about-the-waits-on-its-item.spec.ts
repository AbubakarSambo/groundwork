import { onlyTheRisksThatHold, everythingARiskIsAbout } from './the-risk-writer';
import { theLinesSaidOnce } from '../grounds/what-needs-you-said-once';

/**
 * A RISK IS ABOUT THE WAITS ON ITS ITEM (recording 14, F4.E4). On Thursday 7 January Hajiya Fatima's summary said Tunde's spare parts IDEC
 * twice: "1. The reply from the Ministry of Finance ... on TED/IDEC/2026/0418 sugar refinery spare parts was due on Monday 30 November 2026"
 * and "2. Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts, since Wednesday 14 October
 * 2026". The wait is on that item in the record (its workItemId); the risk writer did not name it, so the summary did not know the two were
 * one thing. A risk is about every wait the record ties to its item, whatever the writer names.
 */
const ITEM = 'cab3873e';
const WAIT = '38b54488';
const reading: any = {
  itemIds: new Set([ITEM]),
  people: new Set(['p-tunde']),
  rules: new Map(),
  differenceIds: new Set(),
  waitIds: new Set([WAIT]),
  account: { waits: [{ id: WAIT, workItemId: ITEM, open: true }], items: [], people: [], documents: [] },
};
const RISK = 'The reply from the Ministry of Finance on TED/IDEC/2026/0418 sugar refinery spare parts was due on Monday 30 November 2026.';
const THE_WAIT = 'Tunde is waiting on the Ministry of Finance for approval of the IDEC for the sugar refinery spare parts, since Wednesday 14 October 2026.';

describe('a risk is about the waits on its item (recording 14, F4.E4)', () => {
  it('the wait on the item is one of the things its risk is about, though the writer named no wait', () => {
    const kept = onlyTheRisksThatHold([{ item: ITEM, says_to_the_lead: RISK, latest_useful_date: '2026-11-30', rests_on: 'record', who_acts: 'p-tunde' }], reading, new Date('2027-01-07T08:50:00Z'));
    const risk = kept.get(ITEM)!;
    expect(risk.aboutWaits).toEqual([WAIT]);
    expect(everythingARiskIsAbout(ITEM, risk)).toEqual([ITEM, WAIT]);
  });

  it('so Fatima\'s summary says the IDEC once', () => {
    const risk = onlyTheRisksThatHold([{ item: ITEM, says_to_the_lead: RISK, latest_useful_date: '2026-11-30', rests_on: 'record', who_acts: 'p-tunde' }], reading, new Date('2027-01-07T08:50:00Z')).get(ITEM)!;
    const lines = [
      { text: RISK, about: { kind: 'risk', ids: everythingARiskIsAbout(ITEM, risk) } },
      { text: THE_WAIT, about: { kind: 'wait', ids: [WAIT] } },
    ];
    const said = theLinesSaidOnce(lines, (l) => ({ text: l.text, records: l.about.ids, aRisk: l.about.kind === 'risk' }));
    expect(said.map((l) => l.text)).toEqual([RISK]);
  });
});
