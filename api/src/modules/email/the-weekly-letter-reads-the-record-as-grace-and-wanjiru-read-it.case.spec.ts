/* Changed 22 November 2026 (release test): "handoffs" in what a lead reads is work jargon, so the mails say "people are still waiting on two things" and the like; the expectations below follow the new words. */
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';
import { sendTheLeadsWeeklyLetters } from './the-leads-weekly-letter';
import { theRunRebuiltEachEvening, theRunAsADatabase, aPersonRecordTable, R2, THE_END_OF_THE_RUN } from '../board/the-persons-record-bed';
import { rebuildThePersonsRecords } from '../board/the-persons-record-store';
import { theLeadsBoard, whereTheCoachingWasSeenNotToWork } from '../engagement/the-night-run-bed';

/**
 * THE LEAD'S WEEKLY LETTER READS THE RECORD (Groundwork does the managing, part 2; Hafsah, 21 October 2026), as Grace and Wanjiru read
 * it, from the second night run (gw_night_run2) with each person's record as the run would have kept it, for the week to Tuesday 20
 * October in the morning. The same letter, sent at the same time: with the direct morning on it adds where the target stands, what moved
 * with proof, and who needs her with the evidence. Off, it is the letter as it was. Test data only; no model is called.
 */
async function theLetterOf(g: 'drop' | 'fees' | 'lit', o: { directMorning: boolean; judgements?: boolean }) {
  /* Since Halden round 3, group 14 (647743ff2) a coaching line is given only once the thing is a pattern, in two different check-ins, so
     no check-in in the run shows yet whether it worked. "Who needs you" is about the people Groundwork could not move, so the open
     coaching on proof is marked followed up and unchanged, as the engagement specs do (whereTheCoachingWasSeenNotToWork). */
  const table = o.judgements === false ? aPersonRecordTable() : whereTheCoachingWasSeenNotToWork({ personRecord: await theRunRebuiltEachEvening(g, rebuildThePersonsRecords) }).personRecord;
  const db: any = theRunAsADatabase(g, { directMorning: o.directMorning, judgements: o.judgements ?? true, personRecord: table });
  /* As the run's organisations had it: Muchemi & Co's fee notes are a "collect what's owed" check-in, its bills called fee notes. */
  const org = await db.organization.findUnique();
  db.organization.findUnique = jest.fn(async () => ({ ...org, release2CollectionsOn: true, billWord: g === 'drop' ? null : 'fee note' }));
  db.user = { findUnique: jest.fn(async () => ({ email: 'lead@test', deletedAt: null })) };
  db.ground.findMany = jest.fn(async () => [{ ...R2[g].ground }]);
  const sent: any[] = [];
  await sendTheLeadsWeeklyLetters({
    prisma: db, frontendUrl: 'http://localhost:5220',
    email: { sendTheLeadsWeeklyLetter: async (...a: any[]) => { sent.push(a); } },
    everyCheckIn: { anchorIsOn: true, weeklyReport: async () => null },
    board: { get: async () => theLeadsBoard(g) },
  }, THE_END_OF_THE_RUN);
  return { subject: sent[0]?.[1]?.subject as string, lines: sent[0] ? theLinesOf(sent[0][1]) : [] };
}

describe('Grace’s letter, Drop Access (test)', () => {
  it('says where the target stands, what moved with proof, and who needs her, with the evidence', async () => {
    const { lines } = await theLetterOf('drop', { directMorning: true });
    /* Changed 22 November: what moved with proof is the newest four. The letter took the first four of the newest five, which dropped the newest
       (Savannah Cafe's Friday balance in round 15), so Mercy's Friday sale gives way to her Monday line about it. */
    /* Changed 2 December (round 3 whole suite): since the group 15 review (5bb29f4b7), the weekly letter's body carries findings and risks,
       not counts (section 15). It names only who did not check in, and all five people checked in this week, so no line says anybody missed. */
    expect(lines.join(' ')).not.toMatch(/did not check in|missed .* check-ins|checked in\.|said what they will do next|were done|still waiting on \d+ things/);
    expect(lines).toEqual([
      /* Changed 30 December 2026 (every email looks right): the same facts, each under its own heading, with the count at the top. */
      'Your team’s week',
      '5 of 5 checked in',
      '75 of 120 sold, 47 paid, 45 short, and the open deals cover 40.',
      'What moved',
      'On Monday 19 October Kevin said “Jane paid the remaining KES 15,000 balance for the 6 Savannah Cafe units. The M-Pesa confirmation code is RCD8M1LS4W.” The M-Pesa code RCD8M1LS4W shows it.',
      'On Monday 19 October Mercy said “We have the signed purchase order.” A document Mercy added shows it.',
      'On Monday 19 October Mercy said “It confirms the order for 25 units from Greenfield Supermarket at KES 125,000, and it\'s signed.” A document Mercy added shows it.',
      'On Monday 19 October Mercy said “Mama Rose\'s Kiosk already paid for her unit last Friday.” A document Mercy added shows it.',
      'Needs you',
      'Joseph said 3 times that something was sold or paid with nothing on file, and took 2 back later. Groundwork asked for the proof and has coached Joseph since Wednesday 14 October, and nothing has changed, so call Joseph',
      'On Wednesday 14 October Joseph said “Mama Pima paid a deposit.” On Friday 16 October Joseph said “The Mama Pima deposit hasn\'t actually come through yet, she\'s still choosing.” On Monday 12 October Joseph said “That 10-unit deal for Mama Pima is definitely part of my 30-unit target. It\'s basically closed.” On Monday 12 October Joseph said 10 units for Mama Pima Stores, and on Tuesday 13 October Joseph said “Mama Pima is 15 units now, she\'s expanding.”',
      expect.stringMatching(/^See the week \(http:\/\/localhost:5220\/grounds\/[0-9a-f-]+\/board\)$/),
    ]);
  });

  it('Kevin and Mercy appear only for what they proved; Joseph is the one who needs her', async () => {
    const { lines } = await theLetterOf('drop', { directMorning: true });
    const needs = lines.slice(lines.indexOf('Needs you') + 1, -1).join(' ');
    expect(needs).toMatch(/\bJoseph\b/);
    expect(needs).not.toMatch(/\bKevin\b|\bMercy\b|\bPeter\b/);
    const moved = lines.slice(lines.indexOf('What moved') + 1, lines.indexOf('Needs you')).join(' ');
    expect(moved).toMatch(/\bKevin\b.*\bMercy\b/);
    expect(moved).not.toMatch(/Joseph/);
  });

  it('with judgements of a person off, the target stays and nothing read from a person’s record is said', async () => {
    const { lines } = await theLetterOf('drop', { directMorning: true, judgements: false });
    expect(lines).toContain('75 of 120 sold, 47 paid, 45 short, and the open deals cover 40.');
    expect(lines.join(' ')).not.toMatch(/Needs you|What moved|coached|shows it/);
  });
});

describe('Wanjiru’s letters, Muchemi & Co (test)', () => {
  it('on fee notes: what is owed, and Aisha, whose payments are only said, in her own words with the days', async () => {
    const { lines } = await theLetterOf('fees', { directMorning: true });
    expect(lines).toContain(/* Changed 21 October (final real-model check, item 9): FN-004, FN-006 and FN-007 are marked paid only on somebody's word, so they are owed. */
      'KES 850,000 is owed on 6 fee notes, and 2 of them have no amount on record. 3 of them are marked paid on somebody’s word, with no slip or message on file. Nothing is paid with proof yet.');
    expect(lines).toContain('Aisha said 4 times that a client had paid with nothing on file, and took 1 back later. Groundwork asked for the proof and has coached Aisha since Monday 19 October, and nothing has changed, so call Aisha');
    expect(lines).toContain('On Monday 19 October Aisha said “FN-006 for Baraka Hardware has been paid.” Nothing on file shows it yet. On Monday 12 October Aisha said “the bursar at Upendo Schools confirmed it\'s sorted.” Nothing on file shows it yet. On Monday 12 October Aisha said “I think they\'ve paid, I believe it went through on Friday.” On Monday 19 October Aisha said “I was mistaken; Jamii Clinics hasn\'t actually paid yet.”');
    expect(lines.join(' ')).not.toMatch(/Needs you.*\bNjeri\b/);
  });

  /*
   * Changed 22 November: since run 7 (landed 20 November) the coaching "name the item, what changed and the day" is judged only on that, never on being on time, and a check-in he missed is not proof it failed (fix plan 16 November, group 5). One of his three check-ins up to Wednesday did it, and one of the two he did since did, so it got better. Wanjiru's letter does not tell her to call David.
   */
  it('on the litigation team, David\'s coaching got better since it was given, so the letter does not tell Wanjiru to call him', async () => {
    const { lines } = await theLetterOf('lit', { directMorning: true });
    const said = lines.join(' ');
    expect(said).not.toMatch(/so call David/);
    expect(said).not.toMatch(/more than a day after it opened/);
  });
});
