import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { aPlaceholderFor, isAPolicyKey } from './a-leave-policy-set-up-by-talking';

/**
 * A SET-UP HEARS THAT SHE IS DONE (20-day run, day 01 retest 4, D-116).
 *
 * Efua, the admin of Mensah Boateng Advisory, said "That's everything." and then "That is all we have, please set it up now." in her leave
 * set-up, and each time got another question: eleven after her first message, and never the say-back. The model reads every answer
 * (readIntoTheSetUp); it now also reads that she is done, and gives the usual choice for each question left that a wrong guess would not
 * hurt, with a few words on what it is about. Those go through the set-up's own reading like any answer, the say-back names them so she can
 * change them, and a question only she can answer is still asked. Nothing is stored until her yes.
 *
 * Proved as Grace, the admin of the set-up specs. The model here is pretend: when her words say she is done, or it is told she said so
 * earlier, it gives the usual choice for every question listed except the ones it is told to leave to her.
 */
function aModel(leftToHer: string[] = []) {
  const shown: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0]?.content ?? '');
      if (/is waiting on an answer from them/.test(prompt)) return { for: 'the_check_in' };
      if (!/^You help an admin set up how/.test(prompt)) return null;
      shown.push(content);
      const words = /The admin's words:\n([\s\S]*)$/.exec(content)?.[1]?.trim() ?? '';
      const doneNow = words === 'Then it goes to an admin. I have told you all I have, set it up now.';
      const doneBefore = content.includes('The admin said earlier that they have told you all they want to.');
      if (!doneNow && !doneBefore) return { answers: [] };
      const herAnswer = words === 'Ghana.' ? [{ key: 'policy:country', answer: 'Ghana' }] : [];
      const keys = [...content.matchAll(/^- ([^\s:]+(?::[^\s:]+)*): /gm)].map((m) => m[1]);
      const filled = keys
        .filter((k) => k !== 'escalate' && k !== 'approver' && k !== 'days' && !leftToHer.includes(k))
        .map((k) => ({ key: k, answer: isAPolicyKey(k) ? (k === 'policy:kinds' ? 'annual, sick' : k === 'policy:country' ? 'Ghana' : aPlaceholderFor(k)) : 'no', about: k === 'policy:kinds' ? 'which types of leave you have' : k === 'policy:week' ? 'which days people work' : `the ${k.replace(/[:]/g, ' ')} question` }));
      return { ...(doneNow ? { answers: [{ key: 'escalate', answer: 'it goes to an admin after 2 working days' }], done: true } : { answers: herAnswer }), filled };
    }),
  };
  return { engine: theOneReadingAsTheOldFakeMeantIt(engine), shown };
}

async function toTheLastAnswer(leftToHer: string[] = []) {
  const m = aModel(leftToHer);
  const o = anOrganisationToSetUp({ engine: m.engine });
  await o.talk('u-grace', ['Set up our employee leave process', '21', 'Their manager', 'No', 'No']);
  const said = await o.says('u-grace', 'Then it goes to an admin. I have told you all I have, set it up now.');
  return { m, o, said };
}

describe('Grace says she has told it all she has, in the middle of her leave set-up', () => {
  it('goes to the say-back, with what she did not say filled in and named, and stores nothing', async () => {
    const { o, said } = await toTheLastAnswer();
    expect(said).toContain('Here is how leave requests will work.');
    expect(said).toMatch(/You did not say which types of leave you have, .+ which days people work, .+ so I have used what most organisations do\. It is all in the list above, and you can change any of it before you say yes\./);
    expect(said.trim().endsWith('Shall I set it up like this? Nothing changes until you say yes.')).toBe(true);
    /* What she said herself is kept as she said it. */
    expect(said).toContain('21 days');
    expect(o.writes).toEqual([]);
    expect(o.proposals.filter((p) => p.state === 'PARKED' && p.kind === 'suite_setup_confirm')).toHaveLength(1);
  });

  it('still asks what only she can answer, and then goes to the say-back without asking anything else', async () => {
    const { o, said } = await toTheLastAnswer(['policy:country']);
    expect(said).toBe('Which country is your organisation in?');
    const next = await o.says('u-grace', 'Ghana.');
    expect(next).toContain('Shall I set it up like this? Nothing changes until you say yes.');
    expect(next).toMatch(/You did not say which types of leave you have/);
    expect(o.writes).toEqual([]);
  });
});
