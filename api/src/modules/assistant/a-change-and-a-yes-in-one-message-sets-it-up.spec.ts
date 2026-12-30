import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { aPlaceholderFor, isAPolicyKey } from './a-leave-policy-set-up-by-talking';
import { whoApprovesSaid } from './your-own-requests-asked-about';

/**
 * A CHANGE AND A YES IN ONE MESSAGE, AND WHOSE LEAVE A QUESTION IS ABOUT (20-day run day 02, retest 2, D-234).
 *
 * Efua wrote "To be clear, no head of team in between, it comes straight to me after the manager. Yes, set it up." and read "I have changed
 * that" with the say-back again: the yes was not acted on. A change with a yes now applies the change and sets it up, said in one line, and a
 * clarification that changes nothing is set up as it was said back. "If Kojo asks for leave, who approves it now?" was answered about her own
 * leave; it is answered about Kojo's.
 */
function aModel(reads: Record<string, { does: string; andYes?: boolean }>) {
  const engine = {
    respond: jest.fn(async () => ''),
    extract: jest.fn(async (prompt: string, h: any[], tool: any) => {
      const content = String(h[0]?.content ?? '');
      if (tool?.name === 'what_they_do') return reads[content.slice(content.lastIndexOf('Their message: ') + 'Their message: '.length)] ?? null;
      if (!/^You help an admin set up how/.test(prompt)) return null;
      const words = /The admin's words:\n([\s\S]*)$/.exec(content)?.[1]?.trim() ?? '';
      if (words.startsWith('Make it 25 days a year.')) return { answers: [{ key: 'days', answer: '25' }] };
      if (words.startsWith('To be clear, 21 days.')) return { answers: [{ key: 'days', answer: '21' }] };
      const doneNow = words === 'Then it goes to an admin. That is all, set it up now.';
      if (!doneNow) return { answers: [] };
      const keys = [...content.matchAll(/^- ([^\s:]+(?::[^\s:]+)*): /gm)].map((m) => m[1]);
      const filled = keys.filter((k) => !['escalate', 'approver', 'days'].includes(k))
        .map((k) => ({ key: k, answer: isAPolicyKey(k) ? (k === 'policy:kinds' ? 'annual, sick' : k === 'policy:country' ? 'Kenya' : aPlaceholderFor(k)) : 'no', about: `the ${k.replace(/:/g, ' ')} question` }));
      return { answers: [{ key: 'escalate', answer: 'it goes to an admin after 2 working days' }], done: true, filled };
    }),
  };
  return theOneReadingAsTheOldFakeMeantIt(engine);
}

const START = ['Set up our employee leave process', '21', 'Their manager', 'No', 'No'];

describe('a change and a yes in one message', () => {
  it('applies the change and sets it up, said in one line', async () => {
    const o = anOrganisationToSetUp({ engine: aModel({ 'Make it 25 days a year. Yes, set it up.': { does: 'changes', andYes: true } }) });
    await o.talk('u-grace', START);
    await o.says('u-grace', 'Then it goes to an admin. That is all, set it up now.');
    const done = await o.says('u-grace', 'Make it 25 days a year. Yes, set it up.');
    expect(done).toMatch(/^I have changed that and set it up, and leave requests are switched on\./);
    expect(done).toContain('Each person has 25 days of annual leave a year.');
    expect(done).not.toContain('Shall I set it up like this?');
  });

  it('a clarification that changes nothing, with a yes, sets it up as it was said back', async () => {
    const o = anOrganisationToSetUp({ engine: aModel({ 'To be clear, 21 days. Yes, set it up.': { does: 'changes', andYes: true } }) });
    await o.talk('u-grace', START);
    await o.says('u-grace', 'Then it goes to an admin. That is all, set it up now.');
    const done = await o.says('u-grace', 'To be clear, 21 days. Yes, set it up.');
    expect(done).toMatch(/^I have set it up, and leave requests are switched on\./);
    expect(done).toContain('Each person has 21 days of annual leave a year.');
  });

  it('a change without a yes is said back and waits', async () => {
    const o = anOrganisationToSetUp({ engine: aModel({ 'Make it 25 days a year.': { does: 'changes' } }) });
    await o.talk('u-grace', START);
    await o.says('u-grace', 'Then it goes to an admin. That is all, set it up now.');
    const changed = await o.says('u-grace', 'Make it 25 days a year.');
    expect(changed).toContain('I have changed that. Each person has 25 days of annual leave a year.');
    expect(changed).toContain('Shall I set it up like this? Nothing changes until you say yes.');
  });
});

describe('who approves, for the person the question is about', () => {
  it('says Kojo\'s approver, not the reader\'s', () => {
    expect(whoApprovesSaid({ suite: 'leave', firstName: 'Ama', whose: 'Kojo' })).toBe('Kojo’s leave requests go to Ama to approve.');
    expect(whoApprovesSaid({ suite: 'leave', firstName: null, whose: 'Kojo', readerIsAdmin: true }))
      .toBe('Kojo’s leave requests go to an admin to approve, because nobody is set as the person who approves them for Kojo. You are an admin, so they come to you.');
    expect(whoApprovesSaid({ suite: 'leave', firstName: null, readerIsAdmin: true }))
      .toBe('Your leave requests go to an admin to approve, because nobody is set as the person who approves them for you, and you are an admin yourself.');
  });
});
