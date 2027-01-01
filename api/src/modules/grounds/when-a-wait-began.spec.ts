import { DependencyStatus } from '@prisma/client';
import { whatIsInTheWay } from './what-a-manager-needs-at-a-glance';
import { theDayItBegan, whenAWaitBegan } from './when-a-wait-began';
import { THE_ASSESSMENT_PROMPT } from '../conversation/the-assessment';

/* D-315A, day 01 retest 16: Pieter said on 13 January he had waited on Harriet since 4 January. The switchboard said 4 January; the
   glance said "waiting since 13 January". Both read one owner now. */
describe('when a wait began', () => {
  const wait = {
    id: 'd1', fromParticipantId: 'p-pieter', onParticipantId: 'p-harriet', onLabel: null, what: 'the drilling contractor selection',
    status: DependencyStatus.WAITING, createdAt: new Date('2027-01-13T10:00:00Z'), waitingSince: new Date('2027-01-04T09:00:00Z'),
  } as any;

  it('is the day they said it began, and the row\'s own moment only where they said none', () => {
    expect(whenAWaitBegan(wait)!.toISOString()).toBe('2027-01-04T09:00:00.000Z');
    expect(whenAWaitBegan({ ...wait, waitingSince: null })!.toISOString()).toBe('2027-01-13T10:00:00.000Z');
  });

  it('the glance says the wait has stood since 4 January, as the switchboard does', () => {
    const way = whatIsInTheWay([wait], new Date('2027-01-14T09:00:00Z'));
    expect(way.sinceSays).toBe('since 4 January');
  });

  /* A lead read "has been waiting since 17 December 2020" of files her officer had named on 1 January 2027 without a year. */
  it('is in the year it was, whatever year the model gave', () => {
    const said = new Date('2027-01-01T09:30:00Z');
    const began = (day: string, words: string, on = said) => theDayItBegan(day, words, on)?.toISOString().slice(0, 10) ?? null;
    expect(began('2020-12-17', 'since 17 December')).toBe('2026-12-17');
    expect(began('2026-12-17', 'since 17 December')).toBe('2026-12-17');
    expect(began('2025-01-04', 'since 4 January')).toBe('2026-01-04');
    expect(began('2027-01-04', 'since 4 January', new Date('2027-01-13T10:00:00Z'))).toBe('2027-01-04');
    /* A year they said, or a document shows, is theirs. */
    expect(began('2024-10-14', 'the acknowledgement of 14 October 2024')).toBe('2024-10-14');
    /* A day after it was said, a day that is not one, and none. */
    expect(began('2027-01-04', 'since 4 January')).toBeNull();
    expect(began('2026-02-31', 'since February')).toBeNull();
    expect(began('', '')).toBeNull();
    /* 29 February is in a year that has one. */
    expect(began('2024-02-29', 'since 29 February')).toBe('2024-02-29');
  });
});

/*
 * THE DAY A WAIT BEGAN IS THE DAY IT WAS ASKED FOR (the 21 December demo run, F4.E4). Tunde's letter from the Ministry of Finance acknowledged his
 * 14 October application for the spare parts; in a voice note he said the containers arrived at Apapa on 23 December. The wait was dated from the
 * moment he said it (Hajiya Fatima read "since 7 January", then "since yesterday"), and the day the assessment read was the containers' arrival.
 *
 * CHANGED IN THE MERGE INTO ONE-SOURCE: the assessment's instructions are one-source's, which say the same in their own sentence (the day they
 * first asked the one holding it, never the day the problem began or something fell due). This checks that sentence.
 */
describe('the day a wait began, as the assessment is told to read it', () => {
  it('is when it was asked for, never something that happened while they waited', () => {
    /* Changed 24 December 2026 (recording 9, F4.E4): Thursday's morning still said "since Thursday 7 January", the day the letter came in. The
       sentence now reads the documents they send with a wait as well as their words, so the acknowledgement's own date is the day it began. */
    expect(THE_ASSESSMENT_PROMPT).toContain('`since` is when the wait began, as they said it or as a document they sent shows it: the day they first asked the one holding it for the thing, or first said they were waiting on them');
    expect(THE_ASSESSMENT_PROMPT).toContain('a ministry\'s acknowledgement of their application, dated 14 October, that they send with the wait is 14 October, never the day they sent it');
    expect(THE_ASSESSMENT_PROMPT).toContain('It is never the day the problem itself began ("the paper ran out on Thursday") and never the day something fell due ("the service was due on Wednesday").');
    expect(THE_ASSESSMENT_PROMPT).not.toContain('`since` is when it started, as they said it');
  });
});
