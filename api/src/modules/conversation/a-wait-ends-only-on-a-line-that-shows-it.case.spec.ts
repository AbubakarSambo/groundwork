import * as fs from 'fs';
import * as path from 'path';
import { PartyType } from '@prisma/client';
import { boardAs, person, answered, handoff, type Setup } from '../board/the-switchboards-sections-harness';
import { theWitnessesFor, theWaitsAsked, theWaitsMovedMadeSafe, WAIT_OVER_PROMPT, type AWaitToJudge, type AWitness } from './a-wait-is-over-from-what-it-means';

/**
 * A WAIT ENDS ONLY ON A LINE THAT SHOWS IT WAS DONE OR ANSWERED (fix plan 15, U2). Before, three word rules ran when the model was out,
 * and the reading of a conversation could write a wait as over: Musa's promise to forward the insurance PDF ended Achieng's wait on it
 * (D-02-R14-05), and Mercy's wait for Peter's re-inspection of Chemka 2 was written over at the moment it was raised (S3-12, 881cc1b7).
 * The word rules are deleted (this file was a-wait-said-done-is-cleared.case.spec, which tested them). The cases they held are kept here
 * as what the one reading is handed: the line that ends each wait reaches the model, with how the wait was raised.
 */
const at = (s: string) => new Date(s);
const witness = (id: string, who: string, kind: string, text: string, on: string, byUserId: string, checkInId: string): AWitness =>
  ({ id, who, kind, where: 'Sales team', on: at(on), text, byUserId, checkInId });

describe('the line that ends each wait reaches the one reading', () => {
  it('Mercy\'s wait on Joseph for the sample units: her "Joseph finally brought the samples today" and his "I brought Mercy her samples"', () => {
    const units: AWaitToJudge = { id: 'd-units', groundId: 'g', fromParticipantId: 'p-mercy', onParticipantId: 'p-joseph', onLabel: null, what: 'the sample units', createdAt: at('2026-10-13T15:05:28Z'), sourceCheckInId: 'c2-mercy' };
    const ids = theWitnessesFor([{ w: units, names: ['Mercy Wairimu', 'Joseph Kariuki'], userIds: ['u-mercy', 'u-joseph'], waiterUserId: 'u-mercy' }], [
      witness('m4', 'Mercy Wairimu', 'what happened', 'Joseph finally brought the samples today, so I showed them to Peter at Tuskys Westgate.', '2026-10-15T15:05:36Z', 'u-mercy', 'c4-mercy'),
      witness('j4', 'Joseph Kariuki', 'what happened', 'I brought Mercy her samples today, as promised.', '2026-10-15T15:07:35Z', 'u-joseph', 'c4-joseph'),
    ]).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['m4', 'j4']));
  });

  it('Brian\'s wait on the court for a hearing date: David\'s "the hearing date is set for November 12th", in another check-in', () => {
    const court: AWaitToJudge = { id: 'd-court', groundId: 'g-lit', fromParticipantId: 'p-brian', onParticipantId: null, onLabel: 'the court', what: 'a hearing date for Kasarani Foods v. Tumaini Traders', createdAt: at('2026-10-12T09:00:00Z'), sourceCheckInId: 'c-brian' };
    const ids = theWitnessesFor([{ w: court, names: ['Brian Otieno', 'the court'], userIds: ['u-brian'], waiterUserId: 'u-brian' }], [
      witness('l-date', 'David Mwangi', 'what happened', 'In Kasarani Foods v. Tumaini Traders, the hearing date is set for November 12th.', '2026-10-14T09:04:00Z', 'u-david', 'c-david'),
    ]).map((x) => x.id);
    expect(ids).toContain('l-date');
  });

  it('Hamid\'s wait on Achieng is shown with how he raised it, so her yes to the 21st can be read as the answer (D-02-R14-03)', () => {
    const plugs: AWaitToJudge = { id: 'w-plugs', groundId: 'g', fromParticipantId: 'p-hamid', onParticipantId: 'p-achieng', onLabel: null, what: 'the second check on the east row reefer plugs', createdAt: at('2027-01-17T00:16:32Z'), sourceCheckInId: 'c-hamid', dueSaid: 'on the 21st' };
    const asked = theWaitsAsked([{ w: plugs, waiting: 'Hamid Qureshi', on: 'Achieng Oduya', where: 'D2U2 Kitengela yard', raisedAs: ['The reefer plugs on the east row need the second check on the 21st, I asked Achieng for that'] }], []);
    expect(asked).toContain('w-plugs: Hamid Qureshi is waiting on Achieng Oduya for "the second check on the east row reefer plugs", due "on the 21st", since 2027-01-17, in D2U2 Kitengela yard, raised as "The reefer plugs on the east row need the second check on the 21st, I asked Achieng for that"');
    expect(WAIT_OVER_PROMPT).toMatch(/When what was asked was somebody's answer, yes or agreement, it is over when they gave it/);
    expect(WAIT_OVER_PROMPT).toMatch(/never on a promise|only shows a promise/);
    /* On the scratch copy: Lilian's "I got it. I will have the form retyped for 45,000 on Monday" ended Mercy's wait for the form (S3-12), and
       Musa's "Yes, Achieng gets the PDF from me at the handover on Tuesday" ended Achieng's wait for the PDF (D2U2, D-02-R14-05). */
    expect(WAIT_OVER_PROMPT).toContain('a yes is only a promise and the wait stays open until a line shows the thing was done');
    /* Retest 29, D-02-R29-06: Hamid's word that the electrician came ended Wairimu's wait, though she said that morning he had not come. */
    expect(WAIT_OVER_PROMPT).toContain('one person\'s word never ends a wait another person is in when the one waiting has said otherwise that same day or later');
    expect(WAIT_OVER_PROMPT).toContain('the difference between them is raised in the check-in, never settled by one of them');
  });
});

describe('when a later line moves the time a wait is due, the time follows it (D-02-R15-02)', () => {
  const amaka: AWaitToJudge = { id: 'w-amaka', groundId: 'g', fromParticipantId: 'p-achieng', onParticipantId: null, onLabel: 'Amaka', what: 'written confirmation of the KES 412,000 lost stock valuation', createdAt: at('2027-01-16T08:51:10Z'), dueSaid: 'on Tuesday' };
  const fix = witness('l-fix', 'Achieng Oduya', 'what happened', 'One fix on Amaka: finance now signs the valuation on Wednesday, not Tuesday.', '2027-01-16T13:29:23Z', 'u-achieng', 'c-6');
  it('Wednesday, in her own words, on the day she said it', () => {
    expect(theWaitsMovedMadeSafe({ over: [], moved: [{ waitId: 'w-amaka', shownBy: 'l-fix', when: 'on Wednesday' }] }, [amaka], [fix], [])).toEqual([
      { id: 'w-amaka', dueSaid: 'on Wednesday', saidOn: at('2027-01-16T13:29:23Z'), witnessId: 'l-fix' },
    ]);
  });
  it('never words the line does not hold, a line it was not handed, the same time again, or a wait it ended', () => {
    expect(theWaitsMovedMadeSafe({ moved: [{ waitId: 'w-amaka', shownBy: 'l-fix', when: 'on Thursday' }] }, [amaka], [fix], [])).toEqual([]);
    expect(theWaitsMovedMadeSafe({ moved: [{ waitId: 'w-amaka', shownBy: 'l-other', when: 'on Wednesday' }] }, [amaka], [fix], [])).toEqual([]);
    expect(theWaitsMovedMadeSafe({ moved: [{ waitId: 'w-amaka', shownBy: 'l-fix', when: 'on Tuesday' }] }, [amaka], [fix], [])).toEqual([]);
    expect(theWaitsMovedMadeSafe({ moved: [{ waitId: 'w-amaka', shownBy: 'l-fix', when: 'on Wednesday' }] }, [amaka], [fix], [{ id: 'w-amaka', clearedAt: new Date(), witnessId: 'l-fix' }])).toEqual([]);
  });
});

describe('nothing but the one reading ends a wait', () => {
  const src = (f: string) => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  it('the reading of a conversation writes a wait as blocking or waiting, never as over', () => {
    const c = src('./conversation.service.ts');
    const writer = c.slice(c.indexOf('async extractDependencies('), c.indexOf('private async theSameWaitOnRecord('));
    expect(writer.length).toBeGreaterThan(1000);
    expect(writer).not.toMatch(/clearedAt:(?!\s*(?:null|true)\b)/);
    expect(writer).not.toMatch(/status:\s*DependencyStatus\.CLEARED|'CLEARED' as/);
  });
  it('a correction in Ask ends a wait through the reading, not by naming it', () => {
    const a = src('../assistant/assistant.service.ts');
    expect(a).not.toMatch(/waitsOver/);
  });
});

/* What Grace and Mercy read once it is cleared: the row as the writer leaves it. */
const PEOPLE = [
  person('p-grace', 'u-grace', 'Grace', 'Njoroge', PartyType.INITIATOR),
  person('p-mercy', 'u-mercy', 'Mercy', 'Wairimu'),
  person('p-joseph', 'u-joseph', 'Joseph', 'Kariuki'),
];
const run = (clearedAt: Date | null): Setup => ({
  people: PEOPLE,
  initiatorId: 'u-grace',
  kindOfWork: 'sales team',
  releaseOneSalesBoard: true,
  clock: { now: at('2026-10-19T08:00:00Z') },
  checkIns: [answered('p-mercy', 4, '2026-10-15T15:05:49Z'), answered('p-joseph', 4, '2026-10-15T15:07:40Z')],
  dependencies: [handoff('d-units', 'p-mercy', 'the sample units', {
    onParticipantId: 'p-joseph', status: clearedAt ? 'CLEARED' : 'WAITING', clearedAt, dueOn: '2026-10-15', dueSaid: 'by Thursday',
    sourceCheckInId: 'c2-p-mercy', createdAt: at('2026-10-13T15:05:28Z'),
  })],
  commitments: [],
});

describe('once it is cleared, as each reader reads it', () => {
  it('Grace reads no blocker for the samples and the wait as cleared on 15 October', async () => {
    const b = await boardAs(run(at('2026-10-15T15:05:36Z')), 'u-grace', 'MEMBER');
    expect((b.blockers ?? []).map((x: any) => x.name)).not.toContain('the sample units');
    expect((b.whoWaitedOnWhom ?? []).map((x: any) => x.says)).toEqual([
      /* Changed 18 October (Hafsah's answer 5): the kit's sales board has no "Not backed:" note, so the sentence ends here. */
      'Mercy Wairimu said the work was waiting on Joseph Kariuki for the sample units from 13 October until it was cleared on 15 October.',
    ]);
    expect(JSON.stringify(b)).not.toMatch(/days late/);
  });

  it('Mercy reads the same about her own wait', async () => {
    const b = await boardAs(run(at('2026-10-15T15:05:36Z')), 'u-mercy', 'MEMBER');
    expect((b.blockers ?? []).map((x: any) => x.name)).not.toContain('the sample units');
    expect((b.whoWaitedOnWhom ?? []).map((x: any) => x.says)).toEqual([
      'You said the work was waiting on Joseph Kariuki for the sample units from 13 October until it was cleared on 15 October.',
    ]);
  });
});

