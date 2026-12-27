import * as fs from 'fs';
import * as path from 'path';
import { aWaitIsStillWaitedFor } from '../account/a-wait-is-open';

/**
 * A THING ABOUT A WAIT READS THE WAIT WHEN IT IS SERVED (the 21 December demo run, F2.3).
 *
 * Fatima's Federal requests board showed the spare parts as "said to be done, and nothing shows it yet", and under it, in the same "What
 * needs you" box, "Decide what to do about approval of the IDEC for the sugar refinery spare parts. Tunde Adeyemi cannot move until it is
 * settled, and it is waiting on the Ministry of Finance. In Federal requests." That row was the weekly report's list of what only she can
 * settle, kept as it stood when the week was built, before the wait ended. What she is handed now reads one state of each wait.
 */
describe('one reading of whether a wait is still waited for', () => {
  it('a wait is waited for while it is open and its item is not done; ended, or its item said done, it is not', () => {
    expect(aWaitIsStillWaitedFor({ status: 'WAITING', workItem: { stage: 'Waiting on someone else' } })).toBe(true);
    expect(aWaitIsStillWaitedFor({ status: 'BLOCKING', workItem: null })).toBe(true);
    expect(aWaitIsStillWaitedFor({ status: 'CLEARED', workItem: { stage: 'Waiting on someone else' } })).toBe(false);
    /* Done on somebody's word alone leaves nothing to decide: the item says it is said to be done, and nothing shows it yet. */
    expect(aWaitIsStillWaitedFor({ status: 'WAITING', workItem: { stage: 'Done' } })).toBe(false);
  });

  /* Changed 24 December 2026 (one-source plan, step 4): theWaitsEndedAmong, the week's own read of these ids when it was opened, is gone. The
     week is built from the check-in's account, whose open is this one reading, and built again when the record changes. The same rows are
     read here through that one reading. */
  it('of the waits a thing is about, only the ones still waited for stay; ended, or with the item said done, they do not', () => {
    const rows = [
      { id: 'w-spares', status: 'CLEARED', workItem: { stage: 'Done' } },
      { id: 'w-packaging', status: 'WAITING', workItem: { stage: 'Done' } },
      { id: 'w-boiler', status: 'WAITING', workItem: { stage: 'Waiting on someone else' } },
    ];
    expect(rows.filter((r) => !aWaitIsStillWaitedFor(r)).map((r) => r.id).sort()).toEqual(['w-packaging', 'w-spares']);
  });

  it('what only the lead can settle today and the week she is served both read that one reading', () => {
    const today = fs.readFileSync(path.join(__dirname, 'what-today-reads-from-the-record.ts'), 'utf8');
    /* Changed 23 December 2026 (one-source plan, step 1): Today reads its waits from the check-in's account, whose open is that one reading. */
    /* Changed in fix round 26 (K): a week gone reads the same account as it stood at its end (asOf), so the line names both reads. */
    /* Changed in fix round 27 (D-02-R27-01): open is always the account as it is now; a week gone keeps only the waits raised by its end. */
    /* And the account is kept beside them, so each wait is said by its one sentence (fix round 27, D-08-R26-01). */
    expect(today).toMatch(/const account = await theAccountOf\(prisma, groundId\);\s*const waits = account\.waits\.filter\(\(w\) => !asOf \|\| new Date\(w\.createdAt\) <= asOf\);/);
    expect(today).toMatch(/\.filter\(\(d\) => d\.open &&/);
    expect(today).not.toMatch(/const stillWaited =/);
    const week = fs.readFileSync(path.join(__dirname, 'the-weekly-report.service.ts'), 'utf8');
    /* Changed 24 December 2026 (one-source plan, step 4): the week reads its waits from the account as the week stood, and is built again
       when the record changes, so opening it reads no wait of its own. */
    expect(week).toMatch(/const account = await theAccountOf\(this\.prisma, groundId, at, \{ asOf: at \}\);/);
    expect(week).not.toMatch(/theWaitsEndedAmong/);
    expect(week).toMatch(/out\.forNextWeek = \[\.\.\.ranked, \.\.\.kept, \.\.\.stalled\]/);
    /* Fix round 25, D-12-R25-06: a week gone never reads Today as it is now. Changed in fix round 26 (K): it reads it as it stood at the
       week's end (asOf), so a week built again keeps what the lead had to settle then, instead of nothing. */
    expect(week).toMatch(/asOf: week\.end\.getTime\(\) > Date\.now\(\) \? null : at/);
    const listener = fs.readFileSync(path.join(__dirname, 'reports.listener.ts'), 'utf8');
    /* Changed in fix round 26 (K, D-12-R25-06): every week kept is built again, not only the week now. */
    expect(listener).toMatch(/@OnEvent\(GroundworkEvents\.RECORD_CHANGED\)[\s\S]*?this\.weekly\?\.buildEveryWeek\(groundId\)/);
  });
});
