import { theModelsTurn, saidBack } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/** A check-in on hold is started again by asking (channels week 1, run 5: Nafula, "restart the weekly updates from my site supervisors, same as before"). */
describe('a check-in on hold is started again by asking', () => {
  const live = [
    { id: 'g-site', label: 'Site supervisors, weekly', brief: null, cadence: 'WEEKLY', onHold: true, people: [] },
    { id: 'g-other', label: 'Office, weekly', brief: null, cadence: 'WEEKLY', onHold: false, people: [] },
  ];
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('is said back as started again, with nothing else changed', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, resume: true }] }, nothing, [], 'nafula', 'restart it', live as any);
    expect(taken?.so.changes).toEqual([expect.objectContaining({ checkInId: 'g-site', resume: true })]);
    expect(saidBack(taken!.so)).toContain('I will start "Site supervisors, weekly" again, as it was');
    expect(saidBack(taken!.so)).not.toContain('check in every week');
  });

  it('is never asked of one that is running', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 2, resume: true }] }, nothing, [], 'nafula', 'restart it', live as any);
    expect(taken?.so.changes ?? []).toEqual([]);
  });

  it('says it was started again only from what the writer returned', () => {
    expect(whatWasDone({ kind: 'started again', groundId: 'g-site', label: 'Site supervisors, weekly' })).toBe('I have started "Site supervisors, weekly" again, as it was. The people in it will be asked at its next check-in.');
    expect(whatWasDone({ kind: 'not changed', label: 'Site supervisors, weekly', why: 'It is not on hold.' })).toContain('Nothing was changed.');
  });
});
