import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';
import { ReportsService } from './reports.service';

/**
 * WHAT REACHES THE SYNTHESIS, AND WHAT IT IS TOLD TO DO WITH IT.
 *
 * Blockers were recorded from both sides and never reached the report, so "he could not get pricing
 * approval" and "he did not do it" arrived looking identical to the person reading it. This is the
 * grounding that separates them - facts somebody wrote, with the explanation decided in code before
 * the model sees it.
 */
/* Comfortably behind, and stays behind however long this repository lives. */
const PAST = new Date('2020-10-30T00:00:00Z');

const svc = (over: { objectives?: any[]; blockers?: any[]; deliveries?: any[]; saidWhy?: any[]; metrics?: any[] } = {}) => {
  const s = Object.create(ReportsService.prototype) as any;
  s.logger = { warn: () => {} };
  s.prisma = {
    personObjective: { findMany: async () => over.objectives ?? [] },
    groundDependency: { findMany: async () => over.blockers ?? [] },
    delivery: { findMany: async () => over.deliveries ?? [] },
    /*
     * HONOURS THE WHERE CLAUSE rather than returning everything, because the thing worth proving
     * about this read is that it is scoped - a stub that hands back every turn regardless would
     * pass just as happily against code that had dropped `role: 'PERSON'`.
     */
    /*
     * THE VERDICT, NOT THE TRANSCRIPT. This stubbed conversation turns at first, which is how the
     * feature was originally built - and a guard on "it never shows anyone's raw answers" said the
     * shared report may not touch a transcript at all. The deciding moved into the conversation and
     * this row is what crosses over.
     */
    checkIn: { findMany: async () => over.saidWhy ?? [] },
    productMetric: { findMany: async () => (over as any).metrics ?? [] },
    /* Somebody's own account of work no system recorded - see `theirAccounts` in the service. */
    ground: { findUnique: async () => ({ organizationId: 'org1' }) },
    interaction: {
      /* Honours the where clause: the technical read and the self-reported read hit the same table
         and a stub returning everything to both would prove nothing about either. */
      findMany: async ({ where }: any) => (where?.kind
        ? (over as any).technical ?? []
        : (over as any).theirAccounts ?? []),
    },
  };
  return s;
};

/*
 * ONLY THE RECORDED LINES. The instructions below them now name every explanation, including the
 * two personal ones, so a test asserting a phrase is ABSENT has to look at what was written about
 * the people - or the prompt's own rule about a phrase satisfies a check meant to prove the phrase
 * never reached anybody's line.
 */
const recorded = (out: string) => out.slice(0, out.indexOf('USING THIS.'));

const labels = new Map([['ed', 'the engagement director'], ['ceo', 'the initiator']]);
const objective = (over: any = {}) => ({
  participantId: 'ed', text: 'Three proposals out', dueDate: PAST, dueSaid: 'end of October',
  status: 'OPEN', seenBySubject: true, awareness: 'TOLD', kind: 'TARGET', ...over,
});

describe('what the model is given', () => {
  it('the promise, the date, and what the record shows about it', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('"Three proposals out"');
    expect(out).toContain('Due 2020-10-30');
    expect(out).toContain('they said "end of October"');
    expect(out).toContain('no blocker has been recorded');
  });

  it('a blocker, from the side that recorded it', async () => {
    const out = await svc({
      objectives: [objective()],
      blockers: [{ fromParticipantId: 'ed', onParticipantId: 'ceo', onLabel: null, what: 'pricing approval', escalatedAt: null }],
    }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('pricing approval');
    expect(out).toContain('not theirs to clear alone');
    /* And the execution reading is gone, because something is in the way. */
    expect(out).not.toContain('no blocker has been recorded');
  });

  it('what somebody said themselves about why, reaching the assembled grounding', async () => {
    /*
     * Proved HERE and not only against the function, because the two explanations a person can only
     * give about themselves are worth nothing if the words never reach the prompt - and the join
     * that carries them is where that breaks.
     */
    const out = await svc({
      objectives: [objective()],
      saidWhy: [{ participantId: 'ed', saidWhy: 'SKILL' }],
    }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(recorded(out)).toContain('said themselves that they do not know how');
    expect(recorded(out)).toContain('not something to ask them to try harder at');
    /*
     * AND NOT THE SENTENCE. A shared report is read by the person's colleagues, and the site
     * promises the product never shows anyone's raw answers. The explanation travels; the words
     * stay in the conversation they were said in.
     */
    expect(out).not.toContain('I have never done one before, honestly.');
    /* And the execution reading is gone, because they answered the question. */
    expect(out).not.toContain('no blocker has been recorded');
  });

  it('never one person\'s verdict as another person\'s explanation', async () => {
    const out = await svc({
      objectives: [objective()],
      saidWhy: [{ participantId: 'ceo', saidWhy: 'CONFIDENCE' }],
    }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(recorded(out)).toContain('no blocker has been recorded');
    expect(recorded(out)).not.toContain('putting it off');
  });

  it('labels, never names, so this cannot be the one place a name reaches a stored report', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('the engagement director');
    expect(out).not.toContain('ed:');
  });

  /* Batch S (20 November 2026, run 7): this block goes into the report everybody in the check-in reads, so where each person sees only
     their own target, no person's aim is given to the writer at all. */
  it('no person\'s aim when each person sees only their own target', async () => {
    for (const who of ['OWN', null, undefined]) {
      expect(await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, who)).toBe('');
    }
  });

  it('and nothing at all when there is nothing on the record', async () => {
    expect(await svc().whatTheRecordShows('g1', labels, 'EVERYBODY')).toBe('');
  });
});

describe('a wait that still stands, against a word that the thing is done (Msingi rounds 5 to 7, R5-14 and U9)', () => {
  /* Lerato said the Kisumu count was done and loaded; Imani was still waiting on her for the count file, and the report said nobody sees
     anything differently. The wait reaches the writer with the day it was raised and that it still stands, and the writer is told that a
     word from the person it waits on that the thing is done is a difference, in any week. */
  const kisumu = new Map([['imani', 'Participant D'], ['lerato', 'Participant B']]);
  /* Patrick's photo wait (retest 22, D-03-R22-01): raised late on 18 January UTC, which was 19 January in Kampala, due "Wednesday at the earliest". */
  it('says the day a wait was raised in the organisation\'s own day, and when it comes in the words it was given', async () => {
    /* Run in the organisation's own day, as every writer is (inTheOrganisationsOwnDay). */
    const out = await inTheOrganisationsDay('Africa/Kampala', () => svc({ blockers: [{ fromParticipantId: 'imani', onParticipantId: 'lerato', what: 'the photo of the Kigulya fridge logger', createdAt: new Date('2027-01-18T22:23:42Z'), dueSaid: 'Wednesday at the earliest' }] })
      .whatTheRecordShows('g1', kisumu, 'EVERYBODY'));
    expect(recorded(out)).toContain('Raised on Tuesday 19 January 2027, and still waiting now. They said "Wednesday at the earliest" for when it comes, so say it that way and never as a firmer day.');
  });

  it('says when the wait was raised and that it still stands, and what a word that it is done against it is', async () => {
    const out = await svc({ blockers: [{ fromParticipantId: 'imani', onParticipantId: 'lerato', what: 'the Kisumu count file', createdAt: new Date('2026-11-11T09:00:00Z') }] })
      .whatTheRecordShows('g1', kisumu, 'EVERYBODY');
    /* Changed in retest 22 (D-03-R22-01): the day is said in the organisation's own day by its one owner, not as a UTC date. */
    expect(recorded(out)).toMatch(/Raised on Wednesday 11 November( 2026)?, and still waiting now\./); /* the year only when it is not this one */
    expect(out).toContain('A WAIT THAT STILL STANDS IS TRUE NOW.');
    expect(out).toContain('that is a divergence, whichever was said first');
  });
});

describe('which waits stand is the wait owner\'s (fix plan 24, DD5)', () => {
  /* Only status WAITING was read as open, so a wait marked BLOCKING never reached the writer; and a wait whose item is done was neither open
     nor ended. Every wait is read once, and aWaitIsStillWaitedFor, the rule the board and Today read, says which stands. */
  const both = new Map([['imani', 'Participant D'], ['lerato', 'Participant B']]);
  it('a BLOCKING wait is open, and one whose item is done has ended', async () => {
    const out = await svc({ blockers: [
      { id: 'w1', status: 'BLOCKING', fromParticipantId: 'imani', onParticipantId: 'lerato', what: 'the Kisumu count file', createdAt: new Date('2026-11-11T09:00:00Z') },
      { id: 'w2', status: 'WAITING', workItem: { stage: 'Done' }, fromParticipantId: 'imani', onParticipantId: 'lerato', what: 'the fridge logger photo', createdAt: new Date('2026-11-10T09:00:00Z'), updatedAt: new Date('2026-11-12T09:00:00Z') },
    ] }).whatTheRecordShows('g1', both, 'EVERYBODY');
    expect(out).toContain('the Kisumu count file');
    expect(out).toMatch(/still waiting now/);
    expect(out).toContain('was waiting on Participant B for the fridge logger photo. That wait ended');
  });
});

describe('how far the technical records reach', () => {
  it('states the furthest state, and what nothing can see beyond it', async () => {
    const out = await svc({
      objectives: [objective()],
      technical: [{ kind: 'MERGE' }, { kind: 'DEPLOY' }],
    } as any).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(recorded(out)).toContain('HOW FAR THE TECHNICAL RECORDS REACH');
    expect(recorded(out)).toContain('deployed');
    /* The sentence that stops deployment quietly becoming the meaning of done. */
    expect(recorded(out)).toContain('working end to end');
  });

  it('says nothing at all when no technical record exists', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).not.toContain('HOW FAR THE TECHNICAL RECORDS REACH');
  });

  it('tells the model the three shipping rules', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    const flat = out.replace(/\s+/g, ' ');
    expect(flat).toContain('A merge is not a deployment');
    expect(flat).toContain('most work is unrecorded');
    expect(flat).toContain('never as a claim that somebody is overstating');
  });
});

describe('numbers from their own systems', () => {
  const metric = { key: 'crash_rate', says: 'sessions that ended in a crash', value: 8, unit: 'percent', asOf: new Date('2026-08-20T00:00:00Z'), sourceSystem: 'sentry' }

  it('states them with what they count, dated and attributed', async () => {
    const out = await svc({ objectives: [objective()], metrics: [metric] } as any).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(recorded(out)).toContain('sessions that ended in a crash: 8 percent');
    expect(recorded(out)).toContain('from sentry');
  });

  it('and never without the sentences that keep them evidence rather than an ambush', async () => {
    const out = await svc({ objectives: [objective()], metrics: [metric] } as any).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(recorded(out)).toContain('nobody here has checked them');
    expect(recorded(out)).toContain('is not proof they were wrong');
    expect(recorded(out)).toContain('Nothing here says whether a number is good');
  });

  it('says nothing at all when there are no numbers', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).not.toContain('NUMBERS FROM THEIR OWN SYSTEMS');
  });

  it('tells the model what a number cannot settle', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    const flat = out.replace(/\s+/g, ' ');
    expect(flat).toContain('cannot tell you that somebody was wrong');
    expect(flat).toContain('never rank or score anybody using one');
  });
});

describe('what the model is forbidden', () => {
  it('inventing a seventh explanation', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('Do not invent a different explanation');
    expect(out).toContain('only six');
  });

  it('reaching the two personal explanations from anything but the person\'s own words', async () => {
    /*
     * The rule that keeps two new explanations from becoming a model's read on somebody's nerve.
     * It went in with them: the prompt said "the only four" for a while after there were six, which
     * is the kind of drift that has a model quietly discarding a real explanation it was handed.
     */
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('only ever there because THEY said so');
    expect(out.replace(/\s+/g, ' ')).toContain('Their actual sentence is deliberately NOT given to you');
  });

  it('turning a blocker into a complaint about the person it names', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('A blocker is a reason, not an excuse');
  });

  it('saying anybody failed', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('Never write that somebody failed');
  });
});

describe('where a system and a person disagree', () => {
  const theirAccount = {
    personExternalId: 'p-sam', counterpartyExternalId: null, kind: 'CALL',
    happenedAt: new Date('2026-11-03T00:00:00Z'), note: 'Called her from my own phone',
  };

  it('both sides are stated and neither settles the other', async () => {
    const out = await svc({ objectives: [objective()], theirAccounts: [theirAccount] } as any)
      .whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('OWN ACCOUNT IS THE ONLY RECORD');
    expect(out).toContain('Called her from my own phone');
    expect(out).toContain('not in any connected system');
  });

  it('and a missing record is never called evidence that nothing happened', async () => {
    const out = await svc({ objectives: [objective()], theirAccounts: [theirAccount] } as any)
      .whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('a missing record is not evidence it did not happen');
  });

  it('with nothing added when every account is corroborated', async () => {
    const out = await svc({ objectives: [objective()] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).not.toContain('OWN ACCOUNT IS THE ONLY RECORD');
  });
});

describe('the fair readings', () => {
  it('an expectation nobody showed them is never read as not doing it', async () => {
    const out = await svc({ objectives: [objective({ seenBySubject: false })] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('not been shown to the person it is about');
    expect(out).not.toContain('no blocker has been recorded');
  });

  it('a promise with no date is said to be undateable, not late', async () => {
    const out = await svc({ objectives: [objective({ dueDate: null, dueSaid: 'soon' })] }).whatTheRecordShows('g1', labels, 'EVERYBODY');
    expect(out).toContain('which is not a date');
    expect(out).toContain('cannot be late');
  });
});
