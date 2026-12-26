import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';

/**
 * AN ANSWER THE SET-UP CANNOT TAKE IS NEVER MET WITH THE SAME QUESTION AGAIN (20-day run, round 4, group F; D-099).
 *
 * Wanjiru, chief executive and head of Operations, said "Same as before, it comes to me" when the leave set-up asked what happens when the
 * head of a team does not answer, was asked which of her two jobs she approves it as, and answered "No.". She got the same question back,
 * word for word, twelve times in a row, with no way out. The model reads every answer to the set-up's questions (readIntoTheSetUp), and
 * when the set-up cannot take what was said, what she reads is the model's reply to it, written beside what Groundwork said to her last.
 * Proved as Grace, the admin of the set-up specs, who holds no job yet and so is asked which job she does. The model here is pretend: it
 * writes a reply of its own for each answer the set-up cannot take, and reads nothing else.
 */

const WHICH_JOB = 'I set who approves by their job, not by name, so it keeps working when people change jobs. Which job do you do here? For example, do you head a team, hold a team’s budget, look after HR, look after finance, or are you the chief executive?';

/** The model's own reply to each answer the set-up cannot take, as the pretend model writes it. */
const REPLIES: Record<string, string> = {
  'No.': 'I take it you do not want to name a job. I still need to know which job you do, because I send late requests to a job, not a name. Tell me your job, or say stop and I will leave leave requests as they are.',
  "I don't know": 'That is all right. If you are the one who runs the company, say you are the chief executive. If you would rather stop here, say stop and nothing will change.',
};

function aModel() {
  const shown: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0]?.content ?? '');
      if (/is waiting on an answer from them/.test(prompt)) return { for: 'the_check_in' };
      if (/^You help an admin set up how/.test(prompt)) {
        shown.push(content);
        const words = /The admin's words:\n([\s\S]*)$/.exec(content)?.[1]?.trim() ?? '';
        /* "It comes to me" is written with her own full name, as the prompt asks. */
        if (words === 'It comes to me.') return { answers: [{ key: 'escalate', answer: 'it goes to Grace Achieng after 2 working days' }] };
        return { answers: [], ...(REPLIES[words] ? { not_read: REPLIES[words] } : {}) };
      }
      return null;
    }),
  };
  return { engine: theOneReadingAsTheOldFakeMeantIt(engine), shown };
}

describe('Grace answers the question of which job she does with words the set-up cannot take', () => {
  async function toTheJobQuestion() {
    const m = aModel();
    const o = anOrganisationToSetUp({ engine: m.engine });
    await o.talk('u-grace', ['Set up our employee leave process', '21', 'Their manager', 'No', 'No']);
    expect(await o.says('u-grace', 'It comes to me.')).toBe(WHICH_JOB);
    return { m, o };
  }

  it('"No." and then "I don\'t know" are each answered in their own words, never the same question again', async () => {
    const { m, o } = await toTheJobQuestion();
    const no = await o.says('u-grace', 'No.');
    const dontKnow = await o.says('u-grace', "I don't know");
    expect([no, dontKnow]).toEqual([REPLIES['No.'], REPLIES["I don't know"]]);
    /* The model is shown what Groundwork said to her last: the question for her "No.", and its own reply for her "I don't know". */
    expect(m.shown[m.shown.length - 2]).toContain(`What Groundwork said to them last: "${WHICH_JOB}"`);
    expect(m.shown[m.shown.length - 1]).toContain(`What Groundwork said to them last: "${REPLIES['No.']}"`);
    /* Nothing is written, and the set-up still waits for her answer. */
    expect(o.writes).toEqual([]);
    expect(o.proposals.filter((p) => p.state === 'PARKED')).toHaveLength(1);
  });

  it('an answer the set-up can take carries it on, after the replies', async () => {
    const { o } = await toTheJobQuestion();
    await o.talk('u-grace', ['No.', "I don't know"]);
    const next = await o.says('u-grace', 'I look after HR.');
    expect(next).not.toBe(WHICH_JOB);
    expect(next).not.toBe(REPLIES["I don't know"]);
    expect(o.writes).toEqual([]);
  });
});
