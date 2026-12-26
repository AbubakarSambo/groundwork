/**
 * WE RENAMED OUR OWN WORD AND TOOK THE CUSTOMER'S WITH IT.
 *
 * "Sprint" is engineering vocabulary for a two-week iteration, and the ops
 * system was using it for a dated list of companies — so it was renamed there,
 * correctly, with a script.
 *
 * The script reached the product. `when-words-mean-a-date.ts` recognises the
 * things people say instead of a date, and one of them is "next sprint" — said
 * by a customer, about their own two-week iteration, which is exactly what the
 * word means to them. Renaming it meant the product stopped recognising one of
 * the most common vague promises there is, and nothing failed: the tests were
 * renamed in the same pass.
 *
 * Caught by reading the diff of a rename, not by a test. So this is the test.
 *
 * OUR VOCABULARY IS NOT THEIRS. What we call our own list has no bearing on the
 * words a person types into a check-in, and a rename on our side must never
 * reach the engine that reads theirs.
 */
import { askWhenTheyMean } from './when-words-mean-a-date';
import { theDayTheyMeant } from '../grounds/when-a-handoff-is-due';

const A_MONDAY = new Date('2026-09-07T09:00:00Z');

describe('a person who says "next sprint"', () => {
  it('is not given a date, because the product does not have their calendar', () => {
    expect(theDayTheyMeant('next sprint', A_MONDAY)).toBeNull();
    expect(theDayTheyMeant('this sprint', A_MONDAY)).toBeNull();
  });

  it('is asked when they mean, rather than passing silently', () => {
    expect(askWhenTheyMean('next sprint')).toBeTruthy();
  });

  it('still gets a real date when they give one, so the guard is not passing on everything', () => {
    expect(theDayTheyMeant('friday', A_MONDAY)).not.toBeNull();
  });
});

/*
 * THE LIST OF THINGS THAT ARE NOT DATES IS GONE (one-source audit R6). The second date parser kept a list of words that refuse a date, and
 * this checked that "next sprint" stayed on it. The one day reader names a day only where the words name one, so it needs no list: "next
 * sprint" names no day, which the first describe checks against the reader itself.
 */
