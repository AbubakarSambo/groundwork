import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theDirectMorningFor, theParagraph, asServedOnTheBoard } from './the-direct-morning';
import { theMorningByEmail } from './the-morning-by-email';
import { theNightRunsDatabase, theNightRunsDatabaseWithRecords as theRunKeptAsItWas, whereTheCoachingWasSeenNotToWork, theLeadsBoard, theLeadOf, N } from './the-night-run-bed';
import { theRunAsADatabase, aPersonRecordTable, R2 } from '../board/the-persons-record-bed';
import { rebuildThePersonsRecords } from '../board/the-persons-record-store';

/* Each person's record as the run kept it, with the coaching on proof seen not to work (see whereTheCoachingWasSeenNotToWork). */
const theNightRunsDatabaseWithRecords = async (...a: Parameters<typeof theRunKeptAsItWas>) => whereTheCoachingWasSeenNotToWork(await theRunKeptAsItWas(...a));

/**
 * THE MORNING SAYS ONLY WHAT NEEDS THE LEAD (Groundwork does the managing, part 2; Hafsah, 21 October 2026), as Grace and Wanjiru read
 * it, from the second night run (gw_night_run2) and each person's record as the run would have kept it. Seven o'clock in Nairobi on
 * Tuesday 20 October. Test data only; no model is called.
 *
 * What the message carries: the target in one line, the decisions only she can make, and the people Groundwork could not move. Honest
 * people (Kevin, Mercy, Njeri) are never the problem in it; Joseph (overstating) and Aisha (payments only said) are, with what Groundwork
 * already tried.
 */
const NOW = new Date('2026-10-20T04:00:00Z');
const morningOf = async (g: 'drop' | 'fees' | 'lit', db: any) => theDirectMorningFor(db, { groundId: N[g].ground.id, leadUserId: theLeadOf(g).userId, board: theLeadsBoard(g), now: NOW });
const byEmail = (m: any) => anEmailAsRead(theMorningByEmail('Grace', [m], 'https://app.test/b'));
/**
 * What is asked of the lead: the template's {{2}}, and what the email says to do. Changed 30 December 2026 (every email looks right): the email
 * also says who did well and what closes this week, each in a part of its own, never among what needs her.
 */
const theMessage = (m: any) => { const { lines } = byEmail(m); const from = lines.indexOf('Do today'); const to = lines.indexOf('Closing this week'); return [theParagraph([m], 900).text, ...(from < 0 ? [] : lines.slice(from, to < 0 ? undefined : to))].join('\n'); };

/* Each thing that needs her carries its number since 19 December 2026 (the 19 December demo recording, issue 8): "number 2" opens the second. */
describe('Grace, Drop Access (test), on a normal day', () => {
  let m: any;
  beforeAll(async () => { m = await morningOf('drop', await theNightRunsDatabaseWithRecords('drop', { directMorning: true })); });

  it('reads the target in one line, her decisions, and Joseph, whom Groundwork could not move', () => {
    expect(theParagraph([m], 900).text).toBe('Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40. Needs you today: 1. Juja Hardware wants 5 units at KES 4,500 instead of 5,000, and Joseph is waiting for a yes or no from Management, so get it for Joseph. 2. Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October. 3. Peter is waiting for a list of leads for this week, since at least Monday 19 October, and nobody has been named to give it, so send it or say who will. Your team: 4. Joseph said 3 times that something was sold or paid with nothing on file, and took 2 back later. Groundwork asked for the proof and has coached Joseph since Wednesday 14 October, and nothing has changed, so call Joseph.');
  });

  it('never names Kevin or Mercy in the message: they backed what they said, so neither is the problem', () => {
    expect(theMessage(m)).not.toMatch(/\bKevin\b|\bMercy\b/);
    expect(theMessage(m)).toContain('Call Joseph');
    /* The email names Kevin only for what he did well. */
    const { lines } = byEmail(m);
    expect(lines.indexOf('Went well')).toBeLessThan(lines.indexOf('Kevin'));
    expect(lines.lastIndexOf('Kevin')).toBeLessThan(lines.indexOf('Do today'));
  });

  it('keeps what is about to close, the credit and the praise on the board, and out of the message', () => {
    const board = asServedOnTheBoard(m).parts.flatMap((p) => p.lines);
    for (const line of ['Ngong Road Minimart pays KES 25,000 for 5 units on delivery tomorrow.', 'Mercy has 2 sales with proof, so tell Mercy well done.', 'Kevin answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.']) {
      expect(board).toContain(line);
      expect(theMessage(m)).not.toContain(line);
    }
    expect(theMessage(m)).not.toMatch(/^Closing:|Closing: /m);
  });
});

describe('Grace on a day nothing needs her', () => {
  it('reads one line: the target, and that nothing needs her', async () => {
    /* The same record, with every wait on her answered, and each person's record as it was kept on Monday 12 October in the evening
       (Joseph was coached on proof that evening, and no check-in since had shown whether it worked). */
    const table = aPersonRecordTable();
    await rebuildThePersonsRecords(theRunAsADatabase('drop', { asOf: new Date('2026-10-12T17:00:00Z'), personRecord: table }), R2.drop.ground.id, new Date('2026-10-12T17:00:00Z'));
    const db = theNightRunsDatabase('drop', { directMorning: true });
    db.personRecord = table;
    db.groundDependency.findMany = jest.fn(async () => []);
    const m = await morningOf('drop', db);
    expect(theParagraph([m!], 900).text).toBe('Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40. Nothing needs you today.');
    const mail = byEmail(m);
    expect(mail.subject).toBe('Grace: 75 of 120 sold');
    expect(mail.lines).toEqual(expect.arrayContaining(['75 of 120 sold', 'Sold 40 could still come in', 'Nothing needs you today.']));
    expect(mail.lines).not.toContain('Do today');
  });
});

describe('Wanjiru, Muchemi & Co (test)', () => {
  it('on fee notes reads what is owed, her decisions, and Aisha, whose payments are only said; never Njeri', async () => {
    const m = await morningOf('fees', await theNightRunsDatabaseWithRecords('fees', { directMorning: true }));
    expect(theParagraph([m!], 900).text).toBe('Target: KES 850,000 is owed on 6 fee notes, and 2 of them have no amount on record. 3 of them are marked paid on somebody’s word, with no slip or message on file. Nothing is paid with proof yet. Needs you today: 1. Nyota Logistics disputes FN-008, saying the contract review was billed twice, and Brian follows it up, so decide whether to correct it. 2. Brian is waiting on you for guidance on how to proceed with the double-billing claim, since at least Monday 12 October. Your team: 3. Aisha said 4 times that a client had paid with nothing on file, and took 1 back later. Groundwork asked for the proof and has coached Aisha since Monday 19 October, and nothing has changed, so call Aisha.');
    expect(theMessage(m)).not.toMatch(/\bNjeri\b/);
  });

  /*
   * Changed 22 November. The coaching David was given after his Wednesday check-in, "name the item, what changed and the day", is judged
   * only on that since run 7 (landed 20 November), never on whether he was on time, and a check-in he missed is not proof it failed (fix
   * plan 16 November, group 5). One of his three check-ins up to Wednesday did it, and one of the two he did since did, so it got better:
   * Wanjiru is not told to call him, and nothing else in the team part needs her today. Brian's missed check-ins stay on the board.
   */
  it('on the litigation team, David\'s coaching got better, so he is not in it, and a check-in not made since Friday stays on the board', async () => {
    const m = await morningOf('lit', await theNightRunsDatabaseWithRecords('lit', { directMorning: true }));
    expect(m!.parts.filter((p) => p.lines.some((l) => !l.boardOnly)).map((p) => p.key)).toEqual(['needsYou']);
    expect(theMessage(m)).not.toMatch(/call David/i);
    expect(byEmail(m).words).not.toMatch(/\bDavid\b/);
    expect(asServedOnTheBoard(m!).parts.find((p) => p.key === 'team')!.lines).toContain("Brian hasn't checked in since Friday.");
  });
});

describe('Wanjiru’s two check-ins in one WhatsApp message', () => {
  it('when there is no room for everything, Aisha is kept with the decisions only Wanjiru can make', async () => {
    /* Brian said the days himself (2 January 2027): a wait with no day given reads "since at least", and nine more letters a wait change what fits. What this checks is which lines are kept. */
    const withTheDaysSaid = async (g: 'fees' | 'lit') => {
      const db: any = await theNightRunsDatabaseWithRecords(g, { directMorning: true });
      const findMany = db.groundDependency.findMany;
      db.groundDependency.findMany = async (q: any) => (await findMany(q)).map((w: any) => ({ ...w, waitingSince: w.waitingSince ?? w.createdAt }));
      return db;
    };
    const fees = await morningOf('fees', await withTheDaysSaid('fees'));
    const lit = await morningOf('lit', await withTheDaysSaid('lit'));
    /* The room lead_daily_summary leaves for {{2}}: 1,024 characters, less the template's own words, her name and the link. */
    const body = 'Good morning {{1}}. Here is today\'s summary of your check-ins. {{2}} You can open your board for the full picture here {{3}} If you would rather not hear from us here again today, reply "not now".';
    const room = 1024 - body.replace(/\{\{\d+\}\}/g, '').length - 'Wanjiru'.length - `https://myground.work/grounds/${N.fees.ground.id}/board`.length - 4;
    const text = theParagraph([fees!, lit!], room).text;
    /* Changed 20 December (the demo re-record, F4.E4): only a target's first line is always kept, so the litigation team's first line, Brian's
       wait for the court's portal (nothing Wanjiru does), no longer stays ahead of Brian waiting on her since 12 October. */
    expect(text).toContain('2. Brian is waiting on you for guidance on how to proceed with the double-billing claim, since Monday 12 October');
    expect(text).toContain('Your team: 3. Aisha said 4 times that a client had paid with nothing on file, and took 1 back later.');
    expect(text).toContain('4. Brian is waiting on you about the Nyota Logistics fee dispute, since Thursday 15 October');
    expect(text).not.toContain('e-filing portal');
    expect(text).toContain('Nyota Logistics disputes FN-008');
    expect(text.length).toBeLessThanOrEqual(room);
  });
});

describe('the switches', () => {
  it('with judgements of a person off, no record is read and nobody is named for it: the rest is the same', async () => {
    const m = await morningOf('drop', await theNightRunsDatabaseWithRecords('drop', { directMorning: true, judgements: false }));
    expect(theParagraph([m!], 900).text).toBe('Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40. Needs you today: 1. Juja Hardware wants 5 units at KES 4,500 instead of 5,000, and Joseph is waiting for a yes or no from Management, so get it for Joseph. 2. Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October. 3. Peter is waiting for a list of leads for this week, since at least Monday 19 October, and nobody has been named to give it, so send it or say who will.');
    expect(theMessage(m)).not.toMatch(/coached|Groundwork asked/);
  });

  it('even with a record kept, judgements off reads none of it', async () => {
    const db = await theNightRunsDatabaseWithRecords('fees', { directMorning: true });
    db.organization.findUnique = jest.fn(async () => ({ ...(N.org as any[]).find((o) => o.id === N.fees.ground.organizationId), directMorningOn: true, personJudgementsOn: false }));
    const m = await morningOf('fees', db);
    expect(theMessage(m)).not.toMatch(/\bAisha said\b|coached/);
  });

});
