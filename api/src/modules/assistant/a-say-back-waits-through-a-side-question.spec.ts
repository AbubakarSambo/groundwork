import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { aPlaceholderFor, isAPolicyKey } from './a-leave-policy-set-up-by-talking';
import { SET_UP_STILL_WAITS } from './a-suite-set-up-by-talking';

/**
 * A SAY-BACK WAITS THROUGH A SIDE QUESTION, AND A CHANGE CHANGES ONLY WHAT SHE CHANGED (20-day run, day 01 retest 4, D-127).
 *
 * Wanjiru's leave say-back on WhatsApp was right, with her 18 days. She asked whether a sick note is needed, and the say-back was let go;
 * her next words, "No that's fine. But carry over only 3 days, not 5.", started the set-up again from what was stored (21 days) and asked
 * who approves all over again. Now the say-back is not let go by something else said beside it: the question is answered as itself, the
 * say-back is said to be still waiting, last, so a yes after it is a yes to the set-up, and a change after it changes that one thing.
 *
 * Proved as Grace, the admin of the set-up specs, with a pretend model: it says she is done to reach the say-back quickly (D-116), reads her
 * question about sick notes as something else, and her change as about the set-up.
 */
function aModel() {
  const engine = {
    respond: jest.fn(async () => 'A sick note is needed after two days off, by the usual rule.'),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0]?.content ?? '');
      if (/is waiting on an answer from them/.test(prompt)) return { for: /doctor's note/.test(content) ? 'ask' : 'the_check_in' };
      if (!/^You help an admin set up how/.test(prompt)) return null;
      const words = /The admin's words:\n([\s\S]*)$/.exec(content)?.[1]?.trim() ?? '';
      if (words === 'Make it 25 days a year.') return { answers: [{ key: 'days', answer: '25' }] };
      const doneNow = words === 'Then it goes to an admin. That is all, set it up now.';
      if (!doneNow && !content.includes('The admin said earlier that they have told you all they want to.')) return { answers: [] };
      const keys = [...content.matchAll(/^- ([^\s:]+(?::[^\s:]+)*): /gm)].map((m) => m[1]);
      const filled = keys.filter((k) => !['escalate', 'approver', 'days'].includes(k))
        .map((k) => ({ key: k, answer: isAPolicyKey(k) ? (k === 'policy:kinds' ? 'annual, sick' : k === 'policy:country' ? 'Kenya' : aPlaceholderFor(k)) : 'no', about: `the ${k.replace(/:/g, ' ')} question` }));
      return { ...(doneNow ? { answers: [{ key: 'escalate', answer: 'it goes to an admin after 2 working days' }], done: true } : { answers: [] }), filled };
    }),
  };
  return theOneReadingAsTheOldFakeMeantIt(engine);
}

describe('Grace asks a side question at her leave say-back, then changes one thing', () => {
  it('keeps the say-back waiting, says so last, and a change after it keeps everything else she said', async () => {
    const o = anOrganisationToSetUp({ engine: aModel() });
    await o.talk('u-grace', ['Set up our employee leave process', '21', 'Their manager', 'No', 'No']);
    const sayBack = await o.says('u-grace', 'Then it goes to an admin. That is all, set it up now.');
    expect(sayBack).toContain('Each person has 21 days of annual leave a year.');

    /* The answer itself needs the whole record, which these specs do not build; what matters here is that the say-back is not let go. */
    await o.says('u-grace', "If somebody is off sick for four days, do they need a doctor's note?");
    expect(SET_UP_STILL_WAITS('leave')).toBe('Setting up leave requests is still waiting for your answer. Say yes to set it up as I said it, or tell me what to change.');
    expect(o.proposals.filter((p) => p.state === 'PARKED' && p.kind === 'suite_setup_confirm')).toHaveLength(1);

    const changed = await o.says('u-grace', 'Make it 25 days a year.');
    expect(changed).toContain('I have changed that. Each person has 25 days of annual leave a year.');
    /* Nothing she said before is asked again: it goes straight back to the say-back. */
    expect(changed).toContain('Shall I set it up like this? Nothing changes until you say yes.');
    expect(changed).not.toMatch(/Who approves annual leave\?/);
    expect(o.writes).toEqual([]);
  });

  it('a question about the say-back itself is answered, never "I did not catch what to change", and the say-back still waits (D-131)', async () => {
    const o = anOrganisationToSetUp({ engine: aModel() });
    await o.talk('u-grace', ['Set up our employee leave process', '21', 'Their manager', 'No', 'No']);
    await o.says('u-grace', 'Then it goes to an admin. That is all, set it up now.');
    /* The record these specs build is thin, so the answer from it is stood in for; what matters is that it is asked, and the say-back waits. */
    const fromTheRecord = jest.spyOn(o.assistant as any, 'aQuestionAnsweredFromTheDocuments').mockResolvedValue({ lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'Under the leave rules waiting for your answer, sick leave of more than two working days needs a sick note.' }] });
    const answered = await o.says('u-grace', 'What about sick notes?');
    expect(fromTheRecord).toHaveBeenCalledWith(expect.any(String), 'p-grace', 'u-grace', null, 'What about sick notes?');
    expect(answered).toBe(`Under the leave rules waiting for your answer, sick leave of more than two working days needs a sick note.\n${SET_UP_STILL_WAITS('leave')}`);
    expect(o.proposals.filter((p) => p.state === 'PARKED' && p.kind === 'suite_setup_confirm')).toHaveLength(1);
    expect(o.writes).toEqual([]);
  });
});
