import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { aPlaceholderFor, isAPolicyKey, takeAPolicyAnswer } from './a-leave-policy-set-up-by-talking';

/**
 * A SET-UP KEEPS ONE READING (20-day run day 01, D-137).
 *
 * Efua said "Staff get 22 days annual leave", then "Monday to Friday. Honestly that's everything I have, just go with what's normal for the
 * rest." The say-back left out her 22 days and her working week while saying "It is all in the list above": one usual choice the leave rules
 * would not keep was taken, and the say-back, which reads the policy through those rules, dropped the whole policy. Then every message after
 * it refilled the set-up with fresh usual choices over what she had said: "Wait, who approves leave now?" got "I have changed that." with five
 * rules moved.
 *
 * Proved as Grace. The pretend model gives a usual choice for every question it is shown once she has said she is done, and a different one
 * each time it is asked, as the real one does.
 */
const TOO_LONG = 'a sick note signed by a registered medical practitioner at a recognised hospital';
function aModel() {
  let asked = 0;
  const engine = {
    respond: jest.fn(async () => 'Their manager approves leave first, then the head of their team.'),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0]?.content ?? '');
      if (/is waiting on an answer from them/.test(prompt)) return { for: /Wait, who approves leave now/.test(content) ? 'ask' : 'the_check_in' };
      if (!/^You help an admin set up how/.test(prompt)) return null;
      const words = /The admin's words:\n([\s\S]*)$/.exec(content)?.[1]?.trim() ?? '';
      const mine = words === 'Make it 25 days a year.' ? [{ key: 'days', answer: '25' }] : [];
      const doneNow = /that's everything/i.test(words);
      if (!doneNow && !content.includes('The admin said earlier that they have told you all they want to.')) return { answers: mine };
      asked++;
      const keys = [...content.matchAll(/^- ([^\s:]+(?::[^\s:]+)*): /gm)].map((m) => m[1]);
      const usual = (k: string) => {
        if (k === 'kind:sick:document') return asked === 1 ? `${TOO_LONG} after 2 days` : 'no';
        if (k === 'kind:sick:days') return asked === 1 ? 'no set number' : '10 days a year';
        if (k === 'policy:carryOver') return asked === 1 ? 'up to 5 days' : 'no';
        if (k === 'escalate') return asked === 1 ? 'it goes to an admin after 2 working days' : 'it waits';
        if (k === 'policy:kinds') return 'annual, sick';
        if (k === 'policy:country') return 'Ghana';
        return isAPolicyKey(k) ? aPlaceholderFor(k) : 'no';
      };
      const filled = keys.filter((k) => k !== 'approver' && k !== 'days').map((k) => ({ key: k, answer: usual(k), about: `the ${k.replace(/:/g, ' ')} question` }));
      return { answers: doneNow ? [{ key: 'policy:week', answer: 'Monday to Friday' }] : mine, ...(doneNow ? { done: true } : {}), filled };
    }),
  };
  return theOneReadingAsTheOldFakeMeantIt(engine);
}

async function toTheSayBack() {
  const o = anOrganisationToSetUp({ engine: aModel() });
  await o.talk('u-grace', ['Set up our employee leave process', '22', 'Their manager', 'No', 'No']);
  let said = await o.says('u-grace', "Monday to Friday. Honestly that's everything I have, just go with what's normal for the rest.");
  /* The one usual choice the leave rules would not keep is asked of her, not taken. */
  if (said.startsWith('Does sick leave need a document')) said = await o.says('u-grace', 'A sick note after 2 days.');
  return { o, said };
}

describe('Efua says she is done, then asks who approves leave', () => {
  it('says back everything she said, her days and her week, and asks the one question', async () => {
    const { o, said } = await toTheSayBack();
    expect(said).toContain('Each person has 22 days of annual leave a year.');
    expect(said).toContain('People work Monday to Friday.');
    expect(said).not.toContain(TOO_LONG);
    expect(said.trim().endsWith('Shall I set it up like this? Nothing changes until you say yes.')).toBe(true);
    expect(o.writes).toEqual([]);
  });

  it('answers her question and changes nothing, however the usual choices would read now', async () => {
    const { o } = await toTheSayBack();
    const before = o.proposals.find((p) => p.state === 'PARKED' && p.kind === 'suite_setup_confirm');
    const was = JSON.stringify(before.payload);
    /* The record these specs build is thin, so the answer from it is stood in for; what matters is that nothing in the set-up moves. */
    jest.spyOn(o.assistant as any, 'aQuestionAnsweredFromTheDocuments').mockResolvedValue({ lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'In the set-up waiting for your answer, a leave request goes to the person’s manager.' }] });
    const said = await o.says('u-grace', 'Wait, who approves leave now? Your first list said the manager. This one does not say.');
    expect(said).not.toContain('I have changed that.');
    const still = o.proposals.filter((p) => p.state === 'PARKED' && p.kind === 'suite_setup_confirm');
    expect(still).toHaveLength(1);
    expect(JSON.stringify(still[0].payload)).toBe(was);
    expect(o.writes).toEqual([]);
  });

  it('changes only what she changes', async () => {
    const { o } = await toTheSayBack();
    const said = await o.says('u-grace', 'Make it 25 days a year.');
    expect(said).toMatch(/^I have changed that\. Each person has 25 days of annual leave a year\.\n\n/);
    const lead = said.split('\n\n')[0];
    expect(lead).not.toMatch(/sick|carried|waits/i);
    expect(said).toContain('Up to 5 days of annual leave that are not used can be carried into the next leave year.');
    expect(said).toContain('it goes to an admin.');
  });
});

describe('an answer the leave rules would not keep', () => {
  it('is not taken, and its question is asked again in plain words', () => {
    const policy = { kinds: [{ key: 'annual', name: 'Annual leave', per: 'year' as const }, { key: 'sick', name: 'Sick leave', per: 'year' as const }] };
    const r = takeAPolicyAnswer(policy, 'kind:sick:document', `${TOO_LONG} after 2 days`, { people: [], teams: [] });
    expect(r).toEqual({ again: 'Say which document is needed, in up to 60 letters, and after how many working days, from 0 to 60.' });
  });
});
