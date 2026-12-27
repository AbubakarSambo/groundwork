import { readFileSync } from 'fs';
import { join } from 'path';
import { howLongAgo, splitBySession, isSameSession, SESSION_GAP_MINUTES } from './what-you-told-me-before';
import { route } from './the-router-is-deterministic';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * RECALL REACHES ONE PERSON'S OWN TURNS AND NOBODY ELSE'S.
 *
 * A recall that could reach another participant's would be the product quoting one colleague to
 * another - the exact thing it exists to prevent. Driven on the running server with two people who
 * had both mentioned the same subject: each got their own sentence back and neither saw the other's.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const SRC = strip(readFileSync(join(__dirname, 'assistant.service.ts'), 'utf8'));
/* The recall query moved into the one reader of Ask questions (15 November 2026); the same assertions now read it there. */
const RECALL = strip(readFileSync(join(__dirname, 'a-persons-own-ask-turns.ts'), 'utf8'));
/* The one road's read of the record (Halden round 3, group 5). */
const ROAD = strip(readFileSync(join(__dirname, 'a-question-is-answered-from-the-documents.ts'), 'utf8'));

describe('recall is your own and nobody else’s', () => {
  it('scopes the query by person in the where clause, not afterwards', () => {
    /* A filter applied after the fact is one somebody can refactor away while the query still
       "works". The boundary belongs where the rows are chosen. */
    const q = RECALL.slice(RECALL.indexOf('FROM assistant_turns'), RECALL.indexOf('ORDER BY created_at DESC'));
    expect(q).toContain('organization_id = ');
    expect(q).toContain('person_external_id = ');
  });

  it('and there is exactly one query against that table', () => {
    /* So the guard above cannot be true of one query and false of a second added later. */
    expect([...RECALL.matchAll(/FROM assistant_turns/g)]).toHaveLength(1);
    expect([...SRC.matchAll(/FROM assistant_turns/g)]).toHaveLength(0);
  });

  it('reads only what the person themselves said, never the assistant', () => {
    /* Quoting our own earlier reply back as something they told us would be the product treating
       its own words as evidence. */
    expect(RECALL).toMatch(/role = 'person'/);
  });
});

describe('and what they said in their own check-ins is found only through their own place in each', () => {
  /*
   * User journeys, F-13. CHANGED 1 December 2026 (Halden round 3, group 5): the what_did_i_say lane and its own query of conversation_turns are
   * gone. What a person said in their check-ins reaches Ask through the one road's read of the record (theRecordTheyMayRead), and the boundary is
   * still where the rows are chosen: somebody who does not run a check-in is given only their own place in it.
   */
  it('the rows are chosen by the asker\'s own place, found from their own sign-in, unless they run the check-in', () => {
    expect(ROAD).toMatch(/OR: \[\{ initiatorId: input\.userId \}, \{ participants: \{ some: \{ userId: input\.userId \} \} \}\]/);
    /* Changed (the 20 December demo run, F2.8): whoever runs it reads everybody still in it (leftAt null), as the check-in's own report does;
       somebody who does not run it is still given only their own place. */
    expect(ROAD).toMatch(/where: \{ groundId: g\.id, \.\.\.\(isLead \? \{ leftAt: null \} : \{ userId: input\.userId \}\) \}/);
  });
  it('and no other query of conversation_turns is left in Ask', () => {
    expect([...SRC.matchAll(/FROM conversation_turns/g)]).toHaveLength(0);
  });
});

describe('their own questions are not things they told me', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the recall lane's word search and its router check are gone. Their earlier Ask turns reach
     the one road as one block, and the model is told never to take a fact from it. */
  it('their earlier turns are only there to read a follow-up as meant, never as a fact', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('"WHAT YOU ASKED BEFORE, AND WHAT GROUNDWORK SAID" is only there so a short follow-up');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Never take a fact from it');
  });
  it('and no rule on the words places "did I mention" any more', () => {
    expect(route('did I mention the vendor comparison').lane).not.toBe('what_did_i_say');
    expect(route('what am I on?').lane).toBe('what_am_i_on');
    expect(route('how do we do expenses').lane).not.toBe('unplaced');
  });
});

describe('how long ago, in words somebody would use', () => {
  const now = new Date('2026-08-28T12:00:00Z');
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

  it('says it the way a colleague would', () => {
    expect(howLongAgo(daysAgo(0), now)).toBe('earlier today');
    expect(howLongAgo(daysAgo(1), now)).toBe('yesterday');
    expect(howLongAgo(daysAgo(3), now)).toBe('3 days ago');
    expect(howLongAgo(daysAgo(9), now)).toBe('last week');
    expect(howLongAgo(daysAgo(21), now)).toBe('3 weeks ago');
    expect(howLongAgo(daysAgo(45), now)).toBe('last month');
  });

  it('never a timestamp', () => {
    for (const d of [0, 1, 5, 20, 100, 400]) {
      expect(howLongAgo(daysAgo(d), now)).not.toMatch(/\d{4}|:/);
    }
  });
});

describe('where one conversation ends and the next begins', () => {
  const now = new Date('2026-08-28T12:00:00Z');
  const minsAgo = (n: number) => new Date(now.getTime() - n * 60_000);

  it('a gap, because a panel is opened and closed constantly', () => {
    /* A session that ended when somebody navigated would make "earlier in this conversation" a lie
       roughly every time. */
    expect(isSameSession(minsAgo(5), now)).toBe(true);
    expect(isSameSession(minsAgo(SESSION_GAP_MINUTES + 1), now)).toBe(false);
  });

  it('splits newest-first turns into this conversation and before it', () => {
    const turns = [
      { createdAt: minsAgo(2) },
      { createdAt: minsAgo(10) },
      { createdAt: minsAgo(600) },
      { createdAt: minsAgo(610) },
    ];
    const { current, earlier } = splitBySession(turns, now);
    expect(current).toHaveLength(2);
    expect(earlier).toHaveLength(2);
  });

  it('walks the chain rather than measuring everything from now', () => {
    /* Four turns five minutes apart are one conversation even though the last is twenty minutes
       old - measuring each from `now` would cut it in the middle. */
    const turns = [{ createdAt: minsAgo(5) }, { createdAt: minsAgo(40) }, { createdAt: minsAgo(80) }];
    expect(splitBySession(turns, now).current).toHaveLength(3);
  });
});
