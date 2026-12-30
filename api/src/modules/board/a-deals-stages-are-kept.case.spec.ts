import { theHighestStageMet, theStagesMet } from './a-deals-four-criteria';
import { theSalesStages } from './a-sales-aim-is-counted-from-the-deals';
import { THE_DEAL_STAGES } from './the-kind-of-work';
import { theReferencesTemplateFor } from '../grounds/the-references-template';
import { withTheStageKept, theStagesKept, theStagesOnRecord, theMovesBetween, theDayItWasWon, theStagesToKeep, withoutTheStagesItsLinesPut, whereItStands } from './a-deals-stages-are-kept';
import { plainFields } from './the-kind-of-work';
import { aLineNamesTheCustomer } from './one-deal-per-customer';
import { notAnsweringSince } from './a-deal-that-has-stalled';

/**
 * EACH STAGE A DEAL IS PUT AT IS KEPT, WITH ITS DAY (Drop Access, 17 October 2026), so the weekly report can say how many deals
 * moved stage this week, and never makes a move up.
 */
const MON = new Date('2026-10-12T15:00:00Z');
const WED = new Date('2026-10-14T15:00:00Z');
const FRI = new Date('2026-10-16T15:00:00Z');

describe('a deal\'s stages, kept with their days', () => {
  it('keeps a stage only when the deal was not already at it', () => {
    let f = withTheStageKept({ Units: '6' }, 'Contacted', MON, 'check-in');
    f = withTheStageKept(f, 'contacted', WED, 'check-in');
    f = withTheStageKept(f, 'Quoted', WED, 'board');
    expect(theStagesKept(f).map((s) => `${s.stage} ${s.by}`)).toEqual(['Contacted check-in', 'Quoted board']);
  });

  it('is never served as one of the deal\'s details', () => {
    const f = withTheStageKept({ Units: '6', Contact: 'Jane' }, 'Quoted', WED, 'check-in');
    expect(plainFields(f)).toEqual({ Units: '6', Contact: 'Jane' });
  });

  it('a deal kept before its stages were is kept first at where it stood, so the move from it counts', () => {
    const f = withTheStageKept({}, 'Quoted', WED, 'check-in', { stage: 'Contacted', since: MON });
    const stages = theStagesKept(f);
    expect(stages.map((s) => s.stage)).toEqual(['Contacted', 'Quoted']);
    expect(stages[0].asOf).toBe(true);
    expect(theMovesBetween(stages, MON, FRI)).toHaveLength(1);
  });

  it('a deal with no stages kept has no move on record, only where it stands', () => {
    const stages = theStagesOnRecord({ stage: 'Won', stagesKept: [], stageSaidOn: WED, firstOnRecordAt: MON });
    expect(theMovesBetween(stages, MON, FRI)).toEqual([]);
    expect(theDayItWasWon(stages, 'Won')).toEqual(WED);
  });

  it('the day a deal was won is the first day the record shows it at the last stage', () => {
    let f = withTheStageKept({}, 'Quoted', MON, 'check-in');
    f = withTheStageKept(f, 'Won', WED, 'check-in');
    expect(theDayItWasWon(theStagesKept(f), 'Won')).toEqual(WED);
    expect(theDayItWasWon(theStagesKept(withTheStageKept(f, 'Quoted', FRI, 'board')), 'Won')).toBeNull();
  });

  it('is carried over when the deal\'s details are written again', () => {
    const f = withTheStageKept({ Units: '6' }, 'Quoted', WED, 'check-in');
    expect({ Units: '7', ...theStagesToKeep(f) }).toEqual({ Units: '7', _stages: theStagesKept(f) });
  });
});

describe('a short name is not another customer whose name starts the same way', () => {
  it('"Mama Pima" is not Mama Mboga Mart, and "Kilele M-Pesa" is still Kilele Hotel', () => {
    expect(aLineNamesTheCustomer('Mama Pima hasn\'t replied since Monday.', 'Mama Mboga Mart')).toBe(false);
    expect(aLineNamesTheCustomer('Mama Pima hasn\'t replied since Monday.', 'Mama Pima Stores')).toBe(true);
    expect(aLineNamesTheCustomer('Kilele M-Pesa came in for 200,000.', 'Kilele Hotel')).toBe(true);
    expect(aLineNamesTheCustomer('Kilele 40 units, paid.', 'Kilele Hotel')).toBe(true);
  });

  it('so Mama Mboga Mart has not stalled because Mama Pima did not answer', () => {
    const lines = [{ text: 'Mama Pima hasn\'t replied since Monday.', createdAt: new Date('2026-10-13T15:00:00Z') }];
    expect(notAnsweringSince('Mama Mboga Mart', lines)).toBeNull();
    expect(notAnsweringSince('Mama Pima Stores', lines)).not.toBeNull();
  });
});

/*
 * WHERE AN ITEM STANDS HAS ONE OWNER, READING THE LINES AND THE FILES TOGETHER (the 21 December demo run, recording 9, F5.E1). The spare parts
 * IDEC's own stages from the recording: Tunde's "approved" at 07:15:22 put it at Done, the 14 October acknowledgement he sent with it, read at
 * 07:15:42, put it at Waiting, and the check-in read again at 07:27 put Done on again, last in the list.
 */
describe('the stage of an item, from the lines and the files in the order they happened', () => {
  const SAID = new Date('2027-01-11T07:15:22.582Z');
  const LETTER = new Date('2027-01-11T07:15:42.116Z');
  const asRecordedOn11January = {
    _stages: [
      { by: 'check-in', on: '2027-01-08T07:57:41.053Z', stage: 'Waiting on someone else' },
      { by: 'check-in', on: SAID.toISOString(), stage: 'Done' },
      { by: 'document', on: LETTER.toISOString(), stage: 'Waiting on someone else' },
      { by: 'check-in', on: SAID.toISOString(), stage: 'Done' },
    ],
  };

  it('the letter read after his word puts the spare parts back at waiting, and the stored list reads so', () => {
    expect(whereItStands(asRecordedOn11January)).toBe('Waiting on someone else');
    expect(theStagesKept(asRecordedOn11January).map((s) => `${s.stage} ${s.by}`)).toEqual(['Waiting on someone else check-in', 'Done check-in', 'Waiting on someone else document']);
  });

  it('a re-read of his check-in takes off and puts back his Done, and the letter still stands', () => {
    let f: Record<string, unknown> = withTheStageKept({}, 'Waiting on someone else', new Date('2027-01-08T07:57:41.053Z'), 'check-in');
    f = withTheStageKept(f, 'Done', SAID, 'check-in');
    f = withTheStageKept(f, 'Waiting on someone else', LETTER, 'document');
    expect(whereItStands(f)).toBe('Waiting on someone else');
    const reread = withoutTheStagesItsLinesPut(f, new Set([SAID.toISOString()]))!;
    expect(reread.stage).toBe('Waiting on someone else');
    expect(whereItStands(withTheStageKept(reread.fields, 'Done', SAID, 'check-in'))).toBe('Waiting on someone else');
  });

  it('words said after a letter that shows waiting move it on, and a Done a document shows stands over words alone', () => {
    const waiting = withTheStageKept({}, 'Waiting on someone else', LETTER, 'document');
    expect(whereItStands(withTheStageKept(waiting, 'Done', new Date('2027-01-12T09:00:00Z'), 'check-in'))).toBe('Done');
    const certificate = withTheStageKept({}, 'Done', LETTER, 'document');
    expect(whereItStands(withTheStageKept(certificate, 'Waiting on someone else', new Date('2027-01-12T09:00:00Z'), 'check-in'))).toBe('Done');
    expect(whereItStands(withTheStageKept(certificate, 'Waiting on someone else', new Date('2027-01-12T09:00:00Z'), 'board'))).toBe('Waiting on someone else');
  });
});

/* The 27 December Busara recording: "We are now negotiating the price and the dates" left the deal at Quoted, because no stage said it. */
describe('a deal being negotiated has a stage of its own, and every reader counts by the one list', () => {
  const deal = (stage: string, shown: boolean) => theStagesMet({ stage, fields: {}, buyingDate: null, contactOnRecord: true, shown, paymentRecord: false }, null);

  it('sits between Quoted and Won on the board, and in what Ask and the set-up read', () => {
    expect(theSalesStages(null)).toEqual([...THE_DEAL_STAGES]);
    expect(THE_DEAL_STAGES.slice(-3)).toEqual(['Quoted', 'Negotiating', 'Won']);
    expect(theReferencesTemplateFor('sales team').stages).toEqual([...THE_DEAL_STAGES]);
  });

  it('rests on the proof its quote rests on, and is never proof of a sale', () => {
    expect(theHighestStageMet(deal('Negotiating', true))).toBe('Negotiating');
    expect(theHighestStageMet(deal('Negotiating', false))).toBe('Contacted');
    expect(deal('Negotiating', true).has('Won')).toBe(false);
  });
});
