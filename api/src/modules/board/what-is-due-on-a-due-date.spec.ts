import { onlyRecordsTheLinesSay, THE_RECORDS_SCHEMA } from './the-kind-of-work';
import { theDayAThingIsDue, whenEachThingIsDueSaid } from './where-each-thing-stands-now';
import { theDueDaySaid, theDueSentence } from '../account/the-account';
import { DUE_FOR } from './what-is-due-on-a-due-date';
import { theBoardForThisKind } from './each-kind-gets-its-own-board';

/**
 * WHAT IS DUE ON AN ITEM'S DUE DATE (recording 18, F4.E1). Ngozi read that the sugar bill "is still only written down, as the record shows,
 * and is due on Friday 8 January". The day was the memo's, from the hearing invitation: the bill itself is not due. The reading gives what
 * is due, it is kept with its day, and every reader of the item's due day says it.
 */
const NGOZI = 'p-ngozi';
const LINE = { id: 'e-memo', text: 'The committee wants a written memo on the National Sugar Development Council (Amendment) Bill by Friday 8 January.', participantId: NGOZI, createdAt: new Date('2027-01-07T08:37:42Z') };
const NOW = new Date('2027-01-07T12:00:00Z');

describe('what is due on an item\'s due date (recording 18, F4.E1)', () => {
  it('the reading keeps what is due with its day, and the account says the memo is due, never the bill', () => {
    expect((THE_RECORDS_SCHEMA.input_schema.properties.records.items.properties as any).dueFor).toBeDefined();
    const [bill] = onlyRecordsTheLinesSay("an office's open items", [{ lineId: 'e-memo', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill', due: '2027-01-08', dueFor: 'the memo' } as any], [LINE], null);
    expect(bill.fields[DUE_FOR]).toEqual({ day: '2027-01-08', what: 'the memo' });
    const due = theDayAThingIsDue({ dueAt: bill.dueAt, fields: bill.fields }, []);
    expect(theDueSentence('the sugar bill', due, NOW)).toBe('The memo for the sugar bill is due on Friday 8 January');
    expect(whenEachThingIsDueSaid([{ id: 'w-bill', name: 'the sugar bill' }], new Map([['w-bill', due!]]), (d) => d)).toContain('- the sugar bill: the memo on it is due on 2027-01-08.');
  });

  it('a day a later line moves never carries what the old day was for', () => {
    const fields = { [DUE_FOR]: { day: '2027-01-08', what: 'the memo' } };
    const due = theDayAThingIsDue({ dueAt: new Date('2027-01-13T00:00:00Z'), fields }, []);
    expect(due?.what).toBeUndefined();
    expect(theDueDaySaid(due, NOW)).toBe('is due on Wednesday 13 January');
  });

  it('an item that is itself due is said as before', () => {
    const [bill] = onlyRecordsTheLinesSay("an office's open items", [{ lineId: 'e-memo', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill', due: '2027-01-08' } as any], [LINE], null);
    expect(bill.fields[DUE_FOR]).toBeUndefined();
    expect(theDueDaySaid(theDayAThingIsDue({ dueAt: bill.dueAt, fields: bill.fields }, []), NOW)).toBe('is due on Friday 8 January');
  });

  /* Retest 34, D-17-R34-01: George's promise of a photo of the voucher made its day the payment's, and the S12 board read "the payment is due on Monday 25 January". */
  it('a day given for something else in a line that is a promise is the promise\'s, never the item\'s', () => {
    const GEORGE = { id: 'e-voucher', text: "I'll get a photo of the voucher on Monday morning.", participantId: 'p-george', createdAt: new Date('2027-01-22T13:48:02Z'), type: 'COMMITMENT' };
    const offered = { lineId: 'e-voucher', kind: 'office item', name: 'the payment', sameAs: 'w-payment', stage: 'Waiting on someone else', due: '2027-01-25', dueFor: 'a photo of the voucher' };
    const [payment] = onlyRecordsTheLinesSay("an office's open items", [offered as any], [GEORGE], null, [], [], [{ id: 'w-payment', kind: 'office item', name: 'the payment' }]);
    expect(payment.dueAt).toBeNull();
    expect(payment.fields[DUE_FOR]).toBeUndefined();
    expect(theDueDaySaid(theDayAThingIsDue({ dueAt: payment.dueAt, fields: payment.fields }, []), NOW)).toBeNull();
    /* The other side asking for something on the item by a day is still the item's due day, with what is due said (the memo, above). */
    const [bill] = onlyRecordsTheLinesSay("an office's open items", [{ lineId: 'e-memo', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill', due: '2027-01-08', dueFor: 'the memo' } as any], [{ ...LINE, type: 'WORRY' }], null);
    expect(bill.fields[DUE_FOR]).toEqual({ day: '2027-01-08', what: 'the memo' });
  });

  it('the matter board\'s Timeline says it from the same owner: the memo is due, never the bill', () => {
    const due = theDayAThingIsDue({ dueAt: new Date('2027-01-08T00:00:00Z'), fields: { [DUE_FOR]: { day: '2027-01-08', what: 'the memo' } } }, [])!;
    const board = { workRecords: [{ section: 'Timeline', rows: [{ id: 'w-bill', kind: 'deadline', name: 'the National Sugar Development Council (Amendment) Bill', due: due.day, dueWhat: due.what }] }] };
    const b = theBoardForThisKind({ kind: 'a law firm matter', board, people: [], readerRunsIt: true, readerIsTheLead: true, metrics: [], documentSaysOf: new Map(), now: NOW });
    expect(b.whereTheMatterStands.says[0]).toBe('The memo for the National Sugar Development Council (Amendment) Bill is due on Friday 8 January.');
  });
});
