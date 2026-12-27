/**
 * WHAT THE CHECK-INS DID NOT GET TO IS READ FROM WHAT WAS ASKED (Msingi round 7, R7-12).
 *
 * Baraka's judgement said "The check-in did not ask Kito Dube whether a technician has inspected Nakuru Depot Cold Room 1, when the
 * ordered door seal will arrive, or whether the 2.3m of dairy stock has been checked." Groundwork had asked Kito twice (n 25, n 27). The
 * judgement was given what each person said and never what they were asked. Each person's block now carries Groundwork's questions to
 * them, with the day, and the seeded instruction (the version that runs) says to read them before writing what was not asked.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { theRoom, THE_JUDGEMENT_ROOM_KEY } from './the-judgement-over-the-answers';
import { SEED_PROMPTS } from '../conversation/prompt-library';

describe('what the check-ins did not get to', () => {
  it('each person\'s block says what Groundwork asked them, with the day', () => {
    const text = theRoom([{
      who: 'Participant A', isLead: false, role: null, finding: null, patterns: [], openCommitments: [],
      record: ['11 November: Nakuru cold room is 9 to 11 with about 2.3m of dairy inside.'],
      asked: ['2026-11-11: Has a technician looked at the compressor yet, and when does the door seal arrive?'],
    }], [], 2);
    expect(text).toContain('    what Groundwork asked them:\n      2026-11-11: Has a technician looked at the compressor yet, and when does the door seal arrive?');
  });

  it('the version that runs says to read them, and never to say something asked was not', () => {
    const seeded = SEED_PROMPTS.find((s) => s.key === THE_JUDGEMENT_ROOM_KEY)!.content;
    expect(seeded).toContain('Each block says what Groundwork asked that person: read it first. Never write that the check-in did not ask somebody something it asked them');
  });

  it('the judgement is handed every person\'s questions from their own check-ins, never a set-up\'s', () => {
    const svc = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
    expect(svc).toMatch(/where: \{ role: 'AI' as any, checkIn: \{ groundId, isSetup: false \} \}/);
    expect(svc).toMatch(/asked: p\.participantId \? whatTheyWereAsked\(p\.participantId\) : \[\]/);
  });

  /* Group H, 6 December 2026: "Fatuma Bello was not asked on 13 November why cell F16..." while her check-in 2 was still open. */
  it('a check-in still open is said in the person\'s block, so what it has not asked yet is never one it failed to ask', () => {
    const svc = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
    expect(svc).toContain('Their check-in ${c.sessionNumber} is still open, so what it has not asked them yet is still to come and is never something the check-in failed to ask.');
    const text = theRoom([{ who: 'Participant A', isLead: false, role: null, finding: null, patterns: [], openCommitments: [], record: [],
      asked: ['Their check-in 2 is still open, so what it has not asked them yet is still to come and is never something the check-in failed to ask.'] }], [], 2);
    expect(text).toContain('      Their check-in 2 is still open');
  });

  /* Round 8, 11 December 2026: "On 25 November, the check-in did not ask Tobi Adeyemi for a signed job card", when it had, as a request. */
  it('every turn reaches it whole, a request with no question mark included', () => {
    const svc = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
    const asked = svc.slice(svc.indexOf('const whatTheyWereAsked'), svc.indexOf('.slice(-30)', svc.indexOf('const whatTheyWereAsked')));
    expect(asked).not.toMatch(/\\\?/);
    expect(asked).not.toContain('.slice(-400)');
  });
});
