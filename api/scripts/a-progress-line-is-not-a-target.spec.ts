import { whatHangsOnIt } from './a-progress-line-is-not-a-target';

/** D-03-R4-02: a progress line kept as a target is taken off only where nothing hangs on it. */
describe('what hangs on a progress line kept as a target', () => {
  const bare = { count: 0, prevCount: 0, suggestedCount: null, said: 0, snapshots: 0, versions: 0 };
  it('nothing hangs on a bare one, so it may go', () => expect(whatHangsOnIt(bare)).toEqual([]));
  it('a count, a count waiting for a yes, something said, a snapshot or a goal version keeps it, and is named', () => {
    expect(whatHangsOnIt({ ...bare, count: 4200 })).toEqual(['a count']);
    expect(whatHangsOnIt({ ...bare, suggestedCount: 4200, said: 1, snapshots: 2, versions: 1 })).toEqual(['a count waiting for a yes', 'something said against it', 'a snapshot', 'a goal version']);
  });
});
