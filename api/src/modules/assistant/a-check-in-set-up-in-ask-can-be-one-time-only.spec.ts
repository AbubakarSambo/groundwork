/**
 * A CHECK-IN SET UP IN ASK CAN BE ONE TIME ONLY (20-day run, D-044).
 *
 * The set-up by talking offered the model only every day, every week, every two weeks or every month, so a lead who said "one time only,
 * before we sign on Friday" could not have it: the reading had no word for it and the rhythm stayed whatever it was. The setup reading is
 * the one owner of the rhythm, as it is on the start page since D-039 (b07d3696a): it can now say ONE_TIME, it is told a rhythm in the
 * terms of an agreement is not the check-in's, and what it hears is kept, said back and opened.
 */
import { CHECK_IN_SETUP_PROMPT, CHECK_IN_SETUP_SCHEMA, NOTHING_YET, theModelsTurn, saidBack, theBriefOf } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

const LERATO = 'x-lerato';
const roster = [{ externalId: 'x-joseph', displayName: 'Joseph Mrema', email: 'joseph@claysupply.test', phone: '+255700000111' }] as any[];

describe('one time only, set up by talking', () => {
  it('the reading is offered ONE_TIME and told what does not count as the rhythm', () => {
    const fields = (CHECK_IN_SETUP_SCHEMA as any).input_schema.properties;
    expect(fields.newCheckIns.items.properties.cadence.enum).toContain('ONE_TIME');
    expect(fields.changes.items.properties.cadence.enum).toContain('ONE_TIME');
    expect(CHECK_IN_SETUP_PROMPT).toContain('every month, or one time only');
    expect(CHECK_IN_SETUP_PROMPT).toContain('"delivery every two weeks" in an agreement');
  });

  it('Lerato\'s "one time only" is kept over the delivery rhythm she named, and she reads it said back', () => {
    const said = 'Yes. It is one time only, before we sign on Friday. The delivery every two weeks is part of the agreement, not how often we check in.';
    const first = theModelsTurn({
      reply: 'How often should it run?',
      newCheckIns: [{ name: 'Clay supply agreement', updatesOn: 'what each side thinks the terms mean', people: [{ id: 'x-joseph', name: 'Joseph Mrema' }], cadence: 'FORTNIGHTLY' }],
    }, NOTHING_YET, roster, LERATO, 'A check-in with Joseph on the clay supply agreement.')!;
    const turn = theModelsTurn({
      reply: 'Thank you.',
      newCheckIns: [{ name: 'Clay supply agreement', updatesOn: 'what each side thinks the terms mean', people: [{ id: 'x-joseph', name: 'Joseph Mrema' }], cadence: 'ONE_TIME' }],
    }, first.so, roster, LERATO, said)!;
    expect(turn.so.newOnes[0].cadence).toBe('ONE_TIME');
    const back = saidBack(turn.so);
    console.log(`WHAT LERATO READS\n${back}`);
    expect(back).toContain('They will check in one time only.');
    expect(back).not.toContain('every two weeks.');
  });

  it('a check-in she runs changed to one time only says so plainly', () => {
    expect(whatWasDone({ kind: 'changed', groundId: 'g1', label: 'Glaze orders', brief: false, cadence: 'ONE_TIME' } as any)).toContain('The people in "Glaze orders" now check in one time only.');
    expect(theBriefOf({ cadence: 'ONE_TIME', updatesOn: 'the terms' })).toBe('You check in one time only with your updates on the terms.');
  });
});
