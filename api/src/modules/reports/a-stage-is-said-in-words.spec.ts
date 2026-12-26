import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';
import { theFactSaid } from '../account/the-facts-said';

/**
 * A STAGE IS SAID IN WORDS (Msingi round 9, R9-16). Baraka's letter of 13 November: "Nakuru stands at Done on what Kito said", "both ... stand
 * at Logged", "Mombasa scanners stand at Waiting on someone else". The report's writers were handed the board's column names.
 *
 * Changed in the one-source plan, step 4, part 6: where an item stands is handed to the report as the check-in's account says it to every
 * reader (theFactSaid, 'stands'), with how it is known, and no longer in the report's own wording with the stage before it.
 */
const ACCOUNT = (stage: string, known: 'their word' | 'shown by a file' = 'their word', files: any[] = []) => ({
  /* Changed 26 December: the stage beside its sentence, as the account always carries it; the stand is said from the stage (8c8bd0c2a). */
  items: [{ id: 'i', stage, standsSaid: whereItStandsInWords(stage), known, whose: 'p-a', files }],
}) as any;
const theAccountSays = (stage: string, known?: 'their word' | 'shown by a file', files?: any[]) =>
  theFactSaid({ fact: 'stands', ref: 'i' }, ACCOUNT(stage, known, files), new Map([['p-a', 'Participant A']]))!;
const item = (name: string, stage: string) => ({ id: name, kind: 'office item', name, stage, stands: theAccountSays(stage), dueAt: null, ownerLabel: 'Participant A', fields: {} });
const ITEMS = [item('Nakuru', 'Done'), item('Cold room', 'Logged'), item('Mombasa scanners', 'Waiting on someone else')];

describe('the report is handed what a stage means, never the name of a column', () => {
  it('for every item on the board', () => {
    const block = theWholeCheckIn(ITEMS as any, { brief: null }, 2);
    const items = block.split('\n').filter((l) => l.startsWith('- '));
    expect(items).toEqual([
      "- [Nakuru] office item: Nakuru, Participant A's, done, as Participant A said, with nothing filed that shows it yet, no due day given",
      "- [Cold room] office item: Cold room, Participant A's, written down, and nobody has said since that it has moved, with nothing filed that shows it yet, no due day given",
      "- [Mombasa scanners] office item: Mombasa scanners, Participant A's, waiting on somebody else to act, as Participant A said, with nothing filed that shows it yet, no due day given",
    ]);
  });
  it('a stage people already use is said as what was last said, and how it is known', () => {
    expect(theAccountSays('Paid', 'shown by a file', [{ name: 'the bank receipt', isProof: true, takenBack: false }])).toBe('last said to be paid, and the bank receipt shows it');
  });
  /*
   * The seventh recording of the 21 December demo run (F2.1, F4.E1): Ngozi's memo, written down from her list ("sending a memo by 8 January"),
   * was read to the report as "no work reported yet" and to the risk writer as "Logged", and she was told work on it "has not started yet".
   * Every reader of a stage now says it in the one wording Ask and the check-in already use, which never says what nobody said.
   */
  it('one wording of a stage for the report, the check-in and Ask, and none says work has not started', () => {
    for (const stage of ['Logged', 'In progress', 'Waiting on someone else', 'Done', 'Quoted']) {
      const said = theAccountSays(stage);
      expect(said.startsWith(whereItStandsInWords(stage).replace(/^(?:last )?said to be /, ''))).toBe(true);
      expect(said).not.toMatch(/no work|not started|not under ?way|Logged/i);
    }
  });
  it('the synthesis hands each item as the account says it', () => {
    const service = require('fs').readFileSync(require('path').join(__dirname, 'reports.service.ts'), 'utf8');
    expect(service).toContain("const standsOf = (id: unknown) => theFactSaid({ fact: 'stands', ref: String(id) }, account, labelById);");
    expect(service).toContain('stands: standsOf(i.id)');
  });
});
