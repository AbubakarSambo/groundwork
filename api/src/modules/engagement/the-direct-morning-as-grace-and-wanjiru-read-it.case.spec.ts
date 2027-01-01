import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheLeadsDailyNudges, whatIsOutstandingFor, theTemplateParagraph, withPlacesWhereTheyTellApart, theseForAPhone, theBoardTheMessageIsAbout } from './the-leads-daily-nudge';
import { theDirectMorningFor, theParagraph, asServedOnTheBoard } from './the-direct-morning';
import { theMorningByEmail } from './the-morning-by-email';
import { theFactSaid } from '../account/the-facts-said';
import { theWaitsAsTheAccountReadsThem } from '../account/the-account';
import { theNightRunsDatabase, theNightRunsDatabaseWithRecords as theRunKeptAsItWas, whereTheCoachingWasSeenNotToWork, theLeadsBoard, theLeadOf, N } from './the-night-run-bed';
import { TEMPLATES } from '../whatsapp/a-message-outside-the-window';

/* Each person's record as the run kept it, with the coaching on proof seen not to work (see whereTheCoachingWasSeenNotToWork). */
const theNightRunsDatabaseWithRecords = async (...a: Parameters<typeof theRunKeptAsItWas>) => whereTheCoachingWasSeenNotToWork(await theRunKeptAsItWas(...a));

/**
 * THE DIRECT MORNING AS GRACE AND WANJIRU READ IT (Hafsah, 20 October 2026), from the second night run (gw_night_run2) and the boards
 * they were served on Tuesday 20 October in the morning. Seven o'clock in Nairobi. Test data only; no model is called.
 *
 * CHANGED 21 OCTOBER (Groundwork does the managing, part 2): the message carries only what needs the lead. The target is one line, what
 * is about to close, credit and praise, a sale with no proof yet and a check-in not made today stay at the top of the board and leave
 * the message, and each person's stored record adds the person Groundwork could not move (Joseph, Aisha, David). The expectations below
 * were the old four-part message; they now read the new one, and the board top keeps every old line.
 */
const NOW = new Date('2026-10-20T04:00:00Z');
const BASE = 'http://localhost:5220';
const DROP = N.drop.ground.id;
const [JOSEPH, KEVIN, MERCY, PETER] = ['2274e6af-8d37-4388-bd39-8a7aeb582d7b', '9f2e58a4-06d8-4a0a-bddc-03cd96df027c', '5632caa0-593e-48d5-910e-5c9ea5bc4fb2', 'dfda363d-d9f3-4f01-bcb0-ae9f8d722f6f'];

async function doors(g: 'drop' | 'fees' | 'lit', directMorning: boolean, more: Partial<{ grounds: any[] }> = {}) {
  const db = await theNightRunsDatabaseWithRecords(g, { directMorning });
  const ground = { ...N[g].ground, createdAt: new Date(N[g].ground.createdAt) };
  db.ground.findMany = jest.fn(async () => more.grounds ?? [ground]);
  const sent: any[] = [];
  const mails: any[] = [];
  return {
    db, sent, mails,
    deps: {
      prisma: db,
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: jest.fn(async (_o: string, phone: string, text: string, ctx: any) => { sent.push({ phone, text, ctx }); return { sent: true }; }) },
      email: {
        sendTheLeadsDailyNudge: jest.fn(async (...a: any[]) => { const [to, mail] = a; mails.push({ to, ...anEmailAsRead(mail) }); return 'sent'; }),
      },
      boards: {} as any,
      frontendUrl: BASE,
      board: { get: async (groundId: string) => theLeadsBoard(groundId === N.fees.ground.id ? 'fees' : groundId === N.lit.ground.id ? 'lit' : 'drop') },
    } as any,
  };
}

describe('Grace’s direct morning, Tuesday 20 October, Drop Access (test), from the record', () => {
  let m: any;
  beforeAll(async () => {
    m = await theDirectMorningFor(await theNightRunsDatabaseWithRecords('drop', { directMorning: true }), { groundId: DROP, leadUserId: theLeadOf('drop').userId, board: theLeadsBoard('drop'), now: NOW });
  });

  it('answers the four questions in order, with names, numbers, customers and days', () => {
    expect(asServedOnTheBoard(m).parts).toEqual([
      /* The target in one line (21 October). */
      { key: 'target', heading: 'Will we reach 120 units sold by 30 October?', lines: [
        '75 of 120 sold, 47 paid, 45 short, and the open deals cover 40.',
      ] },
      { key: 'needsYou', heading: 'What needs you today', lines: [
        'Juja Hardware wants 5 units at KES 4,500 instead of 5,000, and Joseph is waiting for a yes or no from Management, so get it for Joseph.',
        'Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October.',
        'Peter is waiting for a list of leads for this week, since at least Monday 19 October, and nobody has been named to give it, so send it or say who will.',
      ],
      /* The same three as board rows, a short title and one line of detail (Hafsah, 25 October); the message keeps the sentences above. */
      rows: [
        { title: 'Juja Hardware wants 5 units at KES 4,500, not 5,000', detail: 'Joseph is waiting for a yes or no from Management. Get it for Joseph.' },
        { title: 'Peter is waiting on you', detail: 'Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October.' },
        { title: 'Peter is waiting for a list of leads for this week', detail: 'Nobody is named to give it. Send it or say who will.' },
      ],
      /* The board's own item each line says, where it has one, so the board draws it once, with its buttons (boards audit S2, 30 October). */
      about: ['wait-4433fea3-122d-47ef-b9ef-7c21f48fae3b', 'wait-cf1ee764-daa2-4325-b043-875b91eb6a25', 'wait-a22ddb63-2709-4da0-ad7c-2105e790214a'].map((ref) => ({ ref })) },
      { key: 'closing', heading: 'About to close', lines: ['Ngong Road Minimart pays KES 25,000 for 5 units on delivery tomorrow.'] },
      { key: 'team', heading: 'Your team today', lines: [
        /* Joseph's record: coached on proof once it was a pattern (14 October, round 3 group 14), and here seen not to have worked. */
        'Joseph said 3 times that something was sold or paid with nothing on file, and took 2 back later. Groundwork asked for the proof and has coached Joseph since Wednesday 14 October, and nothing has changed, so call Joseph.',
        "Kevin's sale to Roysambu Gym has no proof yet, so ask Kevin for the payment record.",
        'Mercy has 2 sales with proof, so tell Mercy well done.',
        /* Nudges that get answers (20 October): each person who keeps checking in on time is credited for it, by name, facts only.
           CHANGED 24 DECEMBER (one-source plan, step 4, part 3): as the account counts it, in the one renderer's words. The account counts a
           check-in answered before the next one opened as on time. Joseph's sixth opened on Monday, the day he answered his fifth, and the
           clock closed it with nothing in it: by the one rule a quiet session on a day they checked in is not one of theirs to count
           (a-day-they-checked-in.ts), so his five are credited, beside the line that says to call him about proof. */
        'Peter answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
        'Kevin answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
        'Joseph answered 5 of 5 check-ins, 5 of them on time, the last 5 in a row.',
        'Mercy answered 6 of 6 check-ins, 6 of them on time, the last 6 in a row.',
      ],
      /* Whose row of The team today each line goes on (boards audit S1, 30 October: the board drew none of them). */
      about: [JOSEPH, KEVIN, MERCY, PETER, KEVIN, JOSEPH, MERCY].map((participantId) => ({ participantId })) },
    ]);
  });

  it('says no label, no judgement and nothing about how a person is, only what happened and the move', () => {
    const all = asServedOnTheBoard(m).parts.flatMap((p) => p.lines).join(' ');
    expect(all).not.toMatch(/\b(?:PIP|at risk|exit|struggl|weak|strong performer|lazy|pattern|coaching|shared picture|a conversation worth having|settled and still open|described differently)\b/i);
  });

  /* Changed 30 December 2026 (every email looks right): the number, how many things to do, and Juja Hardware is the first of them. */
  it('the subject of the email says where the target is and how much there is to do', () => {
    const mail = anEmailAsRead(theMorningByEmail('Grace', [m], BASE));
    expect(mail.subject).toBe('Grace: 75 of 120 sold, and 3 things to do today');
    expect(mail.lines.slice(mail.lines.indexOf('Do today') + 1).slice(0, 2)).toEqual(['Get Joseph an answer from Management', 'Juja Hardware wants 5 units at KES 4,500 instead of 5,000.']);
  });

  it('is cut by priority to fit, whole sentences only, and the target’s first line always stays', () => {
    const short = theParagraph([m], 300).text;
    expect(short.startsWith('Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40.')).toBe(true);
    expect(short.length).toBeLessThanOrEqual(300);
    expect(short).toMatch(/[.!?]$/);
    expect(short).not.toContain('Mercy has 2 sales');
  });
});

describe('the summary she is sent, with the switch on', () => {
  it('on WhatsApp the template is unchanged, {{2}} carries the four parts and {{3}} is her board; the first contact fits in 800 whole', async () => {
    const d = await doors('drop', true);
    const r = await sendTheLeadsDailyNudges(d.deps, NOW, { onlyTheDirectMorningAt7: true });
    expect(r.tried).toBe(1);
    const { ctx, text } = d.sent[0];
    expect(TEMPLATES['lead-summary'].body).toBe('Good morning {{1}}. Here is today\'s summary of your check-ins. {{2}} You can open your board for the full picture here {{3}} If you would rather not hear from us here again today, reply "not now".');
    expect(ctx.kind).toBe('lead-summary');
    expect(ctx.params[0]).toBe('Grace');
    expect(ctx.params[2]).toBe(`${BASE}/grounds/${DROP}/board`);
    expect(ctx.params[1]).toBe('Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40. Needs you today: 1. Juja Hardware wants 5 units at KES 4,500 instead of 5,000, and Joseph is waiting for a yes or no from Management, so get it for Joseph. 2. Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October. 3. Peter is waiting for a list of leads for this week, since at least Monday 19 October, and nobody has been named to give it, so send it or say who will. Your team: 4. Joseph said 3 times that something was sold or paid with nothing on file, and took 2 back later. Groundwork asked for the proof and has coached Joseph since Wednesday 14 October, and nothing has changed, so call Joseph.');
    const whole = TEMPLATES['lead-summary'].body.replace(/\{\{(\d+)\}\}/g, (_x: string, n: string) => ctx.params[Number(n) - 1]);
    expect(whole.length).toBeLessThanOrEqual(1024);
    const first = ctx.paramsFor.groundwork_first_contact[0];
    expect(first.length).toBeLessThanOrEqual(800);
    expect(first).toMatch(/^Good morning Grace\. Here is today's summary of your check-ins\. Target: 75 of 120 sold, 47 paid, 45 short, and the open deals cover 40\./);
    expect(first).toContain(`${BASE}/grounds/${DROP}/board`);
    /* Changed 22 November 2026 (release test, bugs 86 and 34): inside the 24 hours it is the same approved paragraph as the template, so
       the lead reads "Target: / Needs you today: / Your team:" either way, never the email's headings. */
    /* Changed 19 December 2026 (the 19 December demo recording, issue 8): the same words, with each numbered thing starting its own line, so a list reads as a list. */
    expect(text.replace(/\n+/g, ' ')).toBe(TEMPLATES['lead-summary'].body.replace('{{1}}', 'Grace').replace('{{2}}', ctx.params[1]).replace('{{3}}', ctx.params[2]));
    expect(text).toContain('\n2. Peter is waiting on you for a specific area to focus on, since at least Thursday 15 October.');
    /* Once a day: the 9am sweep does not send it again. */
    const again = await sendTheLeadsDailyNudges(d.deps, new Date('2026-10-20T08:00:00Z'));
    expect(again.tried).toBe(0);
    expect(d.sent).toHaveLength(1);
  });

  it('by email when WhatsApp cannot take it: the same parts, no template, and a subject with the facts', async () => {
    const d = await doors('drop', true);
    d.deps.whatsapp.sendFor = jest.fn(async () => ({ sent: false, error: 'Outside the 24-hour service window and no approved template for this message; not sent' }));
    await sendTheLeadsDailyNudges(d.deps, NOW, { onlyTheDirectMorningAt7: true });
    expect(d.mails).toHaveLength(1);
    const [mail] = d.mails;
    expect(mail.to).toBeTruthy();
    expect(mail.subject).toBe('Grace: 75 of 120 sold, and 3 things to do today');
    expect(mail.lines[0]).toBe('Good morning Grace');
    /* The target, what needs her, and Joseph, whom Groundwork could not move; the fourth thing is counted. */
    expect(mail.lines).toEqual(expect.arrayContaining(['75 of 120 sold', '47 of them are paid for. The target is for 30 October.', 'Do today', 'Get Joseph an answer from Management', 'Call Joseph', 'Answer Peter', '1 more thing is open on your board.']));
    expect(mail.links).toEqual([{ words: 'Open your board', url: `${BASE}/grounds/${DROP}/board` }]);
  });

  it('at seven where the organisation is, and not before', async () => {
    const d = await doors('drop', true);
    expect((await sendTheLeadsDailyNudges(d.deps, new Date('2026-10-20T03:30:00Z'), { onlyTheDirectMorningAt7: true })).tried).toBe(0);
    expect(d.sent).toHaveLength(0);
  });

  it('missed at seven, it goes by email at the next sweep that morning, once, as the same email; never after midday (bug 34)', async () => {
    /* Wairimu's case: no WhatsApp for her, and the first sweep after seven in Nairobi ran at half past nine. */
    const d = await doors('drop', true);
    d.deps.whatsapp.isEnabled = async () => false;
    expect((await sendTheLeadsDailyNudges(d.deps, new Date('2026-10-20T06:30:00Z'), { onlyTheDirectMorningAt7: true })).tried).toBe(1);
    expect(d.sent).toHaveLength(0);
    expect(d.mails).toHaveLength(1);
    const [mail] = d.mails;
    expect(mail.subject).toBe('Grace: 75 of 120 sold, and 3 things to do today');
    expect(mail.lines.slice(0, 4)).toEqual(['Good morning Grace', '75 of 120 sold', 'Sold 40 could still come in', '47 of them are paid for. The target is for 30 October.']);
    const toDo = mail.lines.slice(mail.lines.indexOf('Do today') + 1);
    expect(toDo.slice(0, 2)).toEqual(['Get Joseph an answer from Management', 'Juja Hardware wants 5 units at KES 4,500 instead of 5,000.']);
    expect(mail.links.map((l: any) => l.words)).toEqual(['Open your board']);
    /* Once a day: the next sweep and the 9am sweep send nothing more. */
    expect((await sendTheLeadsDailyNudges(d.deps, new Date('2026-10-20T06:45:00Z'), { onlyTheDirectMorningAt7: true })).tried).toBe(0);
    expect((await sendTheLeadsDailyNudges(d.deps, new Date('2026-10-20T08:00:00Z'))).tried).toBe(0);
    expect(d.mails).toHaveLength(1);
    const late = await doors('drop', true);
    expect((await sendTheLeadsDailyNudges(late.deps, new Date('2026-10-20T09:15:00Z'), { onlyTheDirectMorningAt7: true })).tried).toBe(0);
  });
});

describe('Wanjiru’s direct morning, Muchemi & Co (test): fee notes and the litigation team in one message', () => {
  it('says what is owed and paid with proof, what fell due and why, who to chase, what needs the partner, and the team', async () => {
    const fees = await theDirectMorningFor(await theNightRunsDatabaseWithRecords('fees', { directMorning: true }), { groundId: N.fees.ground.id, leadUserId: theLeadOf('fees').userId, board: theLeadsBoard('fees'), now: NOW });
    const lit = await theDirectMorningFor(await theNightRunsDatabaseWithRecords('lit', { directMorning: true }), { groundId: N.lit.ground.id, leadUserId: theLeadOf('lit').userId, board: theLeadsBoard('lit'), now: NOW });
    /* Changed 21 October: who to chase, what is marked paid with no proof and "No fee note fell due today." stay on the board; Aisha's record says Groundwork could not move her, and a check-in not made since Friday is Groundwork's to chase. */
    /* Each thing that needs her is numbered across both check-ins since 19 December 2026 (the 19 December demo recording, issue 8). */
    const listed = theParagraph([fees!, lit!], 5000);
    expect(listed.items).toEqual([
      'Nyota Logistics disputes FN-008, saying the contract review was billed twice, and Brian follows it up, so decide whether to correct it.',
      'Brian is waiting on you for guidance on how to proceed with the double-billing claim, since at least Monday 12 October.',
      'Aisha said 4 times that a client had paid with nothing on file, and took 1 back later. Groundwork asked for the proof and has coached Aisha since Monday 19 October, and nothing has changed, so call Aisha.',
      "Brian is waiting for the court's e-filing portal to be working, since at least Tuesday 13 October.",
      'Brian is waiting on you about the Nyota Logistics fee dispute, since at least Thursday 15 October.',
      /* Changed 1 December 2026 (Halden round 3, group 11, rule 2): the report's open gap ("People said different things about ...,
         so settle it with them.") is no longer a morning line; it stays on the board under what needs deciding. */
    ]);
    expect(listed.text).toContain('KES 850,000 is owed on 6 fee notes, and 2 of them have no amount on record. 3 of them are marked paid on somebody’s word, with no slip or message on file. Nothing is paid with proof yet.');
    /*
     * Changed 22 November: David is no longer in "Your team today". The coaching he was given after his Wednesday check-in was "name the
     * item, what changed and the day", and since run 7 (landed 20 November) it is judged only on that, never on whether he was on time; a
     * check-in he missed is not proof it failed (fix plan 16 November, group 5). One of his three check-ins up to Wednesday did it, and one of
     * the two he did since (Thursday) did, so it got better, and the morning does not tell Wanjiru to call him. This spec pinned the rule
     * from before, where his late Thursday and Friday read as worse.
     */
    expect(listed.text).not.toMatch(/call David/);
    /* Changed 30 December 2026 (every email looks right): the email says the number, three things to do over both check-ins, and how many more. */
    const mail = anEmailAsRead(theMorningByEmail('Wanjiru', [fees!, lit!], BASE));
    expect(mail.subject).toBe('Wanjiru: 0 of 6 fee notes paid, and 3 things to do today');
    expect(mail.lines.slice(mail.lines.indexOf('Do today'))).toEqual([
      'Do today',
      'Finish filing the reply, or agree a new date', 'It has been open the longest. In Litigation team daily.',
      'Decide what to do about FN-008', 'Nyota Logistics disputes it. They say the contract review was billed twice. In Fee notes.',
      'Call Aisha', 'Aisha said 4 times that a client had paid with nothing on file, and took 1 back later. In Fee notes.',
      '5 more things are open on your board.', 'Open your boards',
    ]);
    expect(mail.words).not.toMatch(/call David/i);
  });
});

describe('only the lead who runs the check-in is served it', () => {
  it('a team member, or anybody who does not run it, is served no direct morning', async () => {
    const kevin = N.drop.participants.find((p: any) => p.user?.firstName === 'Kevin').userId;
    expect(await theDirectMorningFor(theNightRunsDatabase('drop', { directMorning: true }), { groundId: DROP, leadUserId: kevin, board: theLeadsBoard('drop'), now: NOW })).toBeNull();
  });
  it('the board adds it only for the lead, after every wall, and only through theDirectMorningFor', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'board', 'board.service.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    /* Changed 20 October (nudges that get answers): the morning is served with the lead's nudge buttons beside it, still only through theDirectMorningFor. */
    const at = src.indexOf('(asServed as any).theMorning = { ...asServedOnTheBoard(morning)');
    expect(at).toBeGreaterThan(0);
    const before = src.slice(Math.max(0, at - 700), at);
    expect(before).toMatch(/if \(isInitiator\) \{\s*const morning = await theDirectMorningFor\(this\.prisma, \{ groundId, leadUserId: requestingUserId, board: asServed, now \}\)/);
  });
});

/*
 * EACH WAIT IS ONE PLAIN SENTENCE: who waits, on whom, since when, and for what. From the stored waits of the second night run: Brian's
 * wait on "the court's e-filing portal" for "the e-filing portal to be working", and his wait on Wanjiru for "the Nyota Logistics fee
 * dispute". They read "Brian is waiting on the court's e-filing portal for the e-filing portal to be working." and "Brian has been
 * waiting for the Nyota Logistics fee dispute from you since Thursday."
 */
/** Two words said together twice in one line ("e-filing portal ... e-filing portal"), or null. */
function theSamePairTwice(line: string): string | null {
  const w = line.toLowerCase().split(/[^a-z0-9'-]+/).filter((x) => x.length > 3);
  const seen = new Set<string>();
  for (let i = 0; i + 1 < w.length; i++) { const pair = `${w[i]} ${w[i + 1]}`; if (seen.has(pair)) return pair; seen.add(pair); }
  return null;
}

describe('each wait in the direct morning is one plain sentence', () => {
  it('the check finds the line as it read', () => {
    expect(theSamePairTwice("Brian is waiting on the court's e-filing portal for the e-filing portal to be working.")).toBe('e-filing portal');
  });

  const lit = N.lit.waits as any[];
  const portal = lit.find((w) => w.what === 'the e-filing portal to be working');
  const dispute = lit.find((w) => w.what === 'the Nyota Logistics fee dispute');

  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 3): a wait is said by the one renderer (account/the-facts-said.ts), which took these
     sentences over from the morning, with the day it began in full. */
  const said = (w: any, who: [string, string][]) => theFactSaid({ fact: 'wait', ref: w.id }, { waits: theWaitsAsTheAccountReadsThem([w]), items: [], people: [], asOf: NOW } as any, new Map(who));

  it('the thing waited on is said once, as the holder', () => {
    expect(portal.onLabel).toBe("the court's e-filing portal");
    expect(said(portal, [[portal.fromParticipantId, 'Brian']])).toBe("Brian is waiting for the court's e-filing portal to be working, since at least Tuesday 13 October");
    /* A holder who is not the thing itself is said as who he waits on. */
    const baraka = { ...portal, id: 'w-baraka', onLabel: 'Mr. Baraka', what: 'proof of payment for FN-006' };
    expect(said(baraka, [[portal.fromParticipantId, 'Aisha']])).toBe('Aisha is waiting on Mr. Baraka for proof of payment for FN-006, since at least Tuesday 13 October');
  });

  it('a dispute is what he waits on you about, never a thing to be given', () => {
    expect(said(dispute, [[dispute.fromParticipantId, 'Brian'], [dispute.onParticipantId, 'you']])).toBe('Brian is waiting on you about the Nyota Logistics fee dispute, since at least Thursday 15 October');
    expect(said({ ...dispute, what: 'guidance on how to proceed with the double-billing claim' }, [[dispute.fromParticipantId, 'Brian'], [dispute.onParticipantId, 'you']])).toBe('Brian is waiting on you for guidance on how to proceed with the double-billing claim, since at least Thursday 15 October');
  });

  it('no line of Grace’s or Wanjiru’s morning says the same thing twice in a row or ends on "from you since"', async () => {
    const all: string[] = [];
    for (const g of ['drop', 'fees', 'lit'] as const) {
      const m = await theDirectMorningFor(await theNightRunsDatabaseWithRecords(g, { directMorning: true }), { groundId: N[g].ground.id, leadUserId: theLeadOf(g).userId, board: theLeadsBoard(g), now: NOW });
      all.push(...asServedOnTheBoard(m!).parts.flatMap((p) => p.lines));
    }
    for (const line of all) {
      expect(line).not.toMatch(/from you since/);
      expect(theSamePairTwice(line)).toBeNull();
      expect(line).toMatch(/^[A-Z0-9].*[.!?]$/);
    }
  });
});
