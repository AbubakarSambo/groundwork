/**
 * Found live, not by reading. Two parties completed a check-in, each said 123
 * characters, and the served report opened with "One person's record is not
 * present" - while the engagement payload in the same response said both had
 * contributed. The roster line was the cause: it described somebody who answered
 * and somebody who never opened their check-in with the same words.
 */
import { readFileSync } from 'fs';
import { theThinRecordNote } from './a-record-can-be-thin-for-everybody';
import { join } from 'path';
import { whatTheRosterSaysAbout } from './a-party-who-spoke-is-not-absent';

const source = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
const spoke = { label: 'the initiator', leads: true, recordEntries: 0, charsSaid: 123 };
const silent = { label: 'Participant B', leads: false, recordEntries: 0, charsSaid: 0 };
const contributed = { label: 'Participant A', leads: false, recordEntries: 3, charsSaid: 900 };

describe('a party whose answers produced no distinct claim', () => {
  it('is never described as missing, absent or not provided', () => {
    const line = whatTheRosterSaysAbout(spoke).toLowerCase();
    for (const forbidden of ['record is not present', 'no record entries', 'has not checked in']) {
      expect(line).not.toContain(forbidden);
    }
  });

  it('is said to have taken part, because they did', () => {
    expect(whatTheRosterSaysAbout(spoke)).toMatch(/took part in this check-in and answered/);
  });

  it('and the reason is named as brevity, not absence', () => {
    expect(whatTheRosterSaysAbout(spoke)).toMatch(/too brief to compare/);
  });

  it('and the wording that caused the wrong sentence is forbidden out loud', () => {
    expect(whatTheRosterSaysAbout(spoke)).toMatch(/NEVER write that their record is missing/);
  });
});

describe('a party who has not checked in', () => {
  it('is still described as not yet heard from - absence is a real state', () => {
    expect(whatTheRosterSaysAbout(silent)).toMatch(/has not checked in yet/);
  });

  it('and is not confused with somebody who answered briefly', () => {
    expect(whatTheRosterSaysAbout(silent)).not.toMatch(/took part/);
  });

  it('so the two cases do not read the same, which was the whole defect', () => {
    expect(whatTheRosterSaysAbout(spoke)).not.toBe(whatTheRosterSaysAbout(silent));
  });
});

/* Msingi round 7, R7-12: Baraka leads a pulse check and only manages, and his report said "You have not checked in yet on the move of the
   4 depots" and "You need to check in with ownership and dates". A lead who checks in only when they choose is never one not heard from. */
describe('the lead, who checks in only when they choose', () => {
  const baraka = { label: 'the initiator', leads: true, recordEntries: 0, charsSaid: 0, checksInWhenTheyChoose: true };
  it('is handed to the model as running the check-in, and nothing about an absence at all (group H, 6 December 2026)', () => {
    /* The line used to name the absence in order to forbid it ("NEVER write that they have not checked in"). Nothing absent is sent now,
       so there is nothing to forbid. */
    expect(whatTheRosterSaysAbout(baraka)).toBe('- the initiator [leads this ground and the other parties on it]: runs this check-in.');
    expect(whatTheRosterSaysAbout(baraka)).not.toMatch(/NEVER|checked in|absen|missing|answer/i);
  });

  it('and the note of who did not contribute leaves the lead out by the same rule', () => {
    expect(source).toMatch(/const absent = onTheGround\.filter\(\(p\) => [^\n]*owesThisSession\(p, parties as any\[\]\)\)/);
  });

  it('and the per-person facts and the judgement\'s people take the lead only when they have said something (group H, 6 December 2026)', () => {
    /* The spend report told Baraka "You did not add a check-in during check-in 1 or check-in 2 to confirm the KES 286,950": he was handed
       in as a person with no words. A lead with words of their own is still read. */
    expect(source).toMatch(/const isReadAsAPerson = \(p: any\): boolean => owesThisSession\(p, parties as any\[\]\) \|\| records\.some\(\(r\) => r\.participant\.id === p\.id\);/);
    expect(source).toMatch(/const theFacts = parties\s*\.filter\(\(p: any\) => [^\n]*isReadAsAPerson\(p\)\)/);
    expect(source).toMatch(/people: \(parties as any\[\]\)\.filter\(\(p\) => [^\n]*isReadAsAPerson\(p\)\)/);
  });

  /* Changed 7 December 2026 (the final review, item 5): it matched the source with a regex. It now reads the note the writer is handed. */
  it('and the writer is never told the lead\'s record is thin, so it never asks the lead for "a further session" (group H, 6 December 2026)', () => {
    /* The spend report's still-open list read "The initiator did not check in yet to confirm the logged Week 1 depot spend". */
    const handed = theThinRecordNote([
      { label: 'Participant A', charCount: 2_400, owes: true },
      { label: 'The initiator', charCount: 40, owes: false },
    ]);
    expect(handed).toBe('');
    /* Somebody the check-in waits on who said little is still named, as before. */
    const withAThinParticipant = theThinRecordNote([
      { label: 'Participant A', charCount: 2_400, owes: true },
      { label: 'Participant B', charCount: 60, owes: true },
      { label: 'The initiator', charCount: 40, owes: false },
    ]);
    expect(withAThinParticipant).toBe("NOTE: Participant B's record contains significantly fewer exchanges. A further session from that party would strengthen the cross-reference.\n\n");
    expect(withAThinParticipant).not.toContain('The initiator');
  });

  it('and the roster decides it by the rule the one count reads, in every situation, not only a team update', () => {
    expect(source).toMatch(/checksInWhenTheyChoose: checksInOnlyWhenTheyChoose\(p/);
    expect(source).not.toMatch(/THE_LEAD_ONLY_ASKS/);
  });
});

describe('a party who contributed', () => {
  it('is counted, singular and plural', () => {
    expect(whatTheRosterSaysAbout(contributed)).toMatch(/contributed 3 record entries \(shown below\)/);
    expect(whatTheRosterSaysAbout({ ...contributed, recordEntries: 1 })).toMatch(/1 record entry/);
  });

  it('and a party who leads says so, because the leadership rules match on it', () => {
    expect(whatTheRosterSaysAbout(spoke)).toContain('[leads this ground');
    expect(whatTheRosterSaysAbout(contributed)).not.toContain('[leads this ground');
  });
});

describe('the corpus actually uses it', () => {
  /**
   * The function can be perfect and reach nobody. This is the wire: the roster the
   * model is handed must be built from it, and the measurement it depends on must
   * be computed before the roster rather than after - which is where it used to sit.
   */
  const source = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8').replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    '',
  );

  it('builds the roster through it', () => {
    /* Batch S: the roster is the people on the ground now (somebody who has left is not in it). */
    expect(source).toMatch(/rosterLines = onTheGround\.map\(\(p\) => \{[\s\S]{0,400}whatTheRosterSaysAbout\(\{/);
  });

  it('and measures what each party said before the roster needs it', () => {
    expect(source.indexOf('const turnCounts =')).toBeGreaterThan(-1);
    expect(source.indexOf('const turnCounts =')).toBeLessThan(source.indexOf('const rosterLines ='));
  });
});
