import { withoutTheLeadsBrief, theLeadsSetupWords } from './the-leads-brief-is-never-quoted-to-them';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';
import { WHY_IT_WAS_CUT } from './nobody-is-left-looking-at-a-paragraph';
import { withoutTheAnchorBack } from './no-anchor-back-when-they-leave';
import { theLanguageTheyWroteIn } from '../public-api/the-language-they-write-in';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * REVIEWER, 14 OCTOBER (THIRD PASS): THE CLOSE READS ONLY WHAT IS THE PERSON'S OWN.
 *
 * David's close read "Understood. One thing before you go - the Kamau v Apex Ltd documents. Njeri mentioned that
 * deadlines keep slipping because you wait on each other." Njeri said "Deadlines keep slipping because we wait on each
 * other." while setting the check-in up. Kevin's read his own "Kilele Hotel, 40 units, paid today." back as a request,
 * and his thank-you came in Swahili although he writes English.
 */
const withoutComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const NJERIS_SETUP = theLeadsSetupWords({
  brief: 'Litigation team daily check-in for David Mutua and me. When asked why this matters now, the answer was taken to mean this. Deadlines keep slipping because we wait on each other.',
})!;
const DAVID_SAID = ['The Kamau v. Apex Ltd documents go to Njeri on Thursday.', 'I own all the Kamau v. Apex Ltd documents. The witness statement is ready.', 'I have to go'];

describe("the lead's setup words never reach a participant, in other pronouns or attributed", () => {
  it("David's close loses the sentence about what Njeri said", () => {
    const reply = 'Understood. One thing before you go - the Kamau v Apex Ltd documents. Njeri mentioned that deadlines keep slipping because you wait on each other.';
    const out = withoutTheLeadsBrief(reply, NJERIS_SETUP, DAVID_SAID, [], 'Njeri');
    expect(out.text).not.toMatch(/Njeri mentioned|slipping/);
    expect(out.cut).toEqual(['Njeri mentioned that deadlines keep slipping because you wait on each other.']);
  });

  it('the same words with "you" for "we", and no name, are still a quote of the setup', () => {
    expect(withoutTheLeadsBrief('Deadlines keep slipping because you wait on each other, so when is it due?', NJERIS_SETUP, DAVID_SAID, [], 'Njeri').cut).toHaveLength(1);
  });

  it('with her surname too, when the setup words are in it', () => {
    const out = withoutTheLeadsBrief('Last time Njeri Kamau said that deadlines keep slipping. What is due next?', NJERIS_SETUP, DAVID_SAID, [], 'Njeri');
    expect(out.cut).toEqual(['Last time Njeri Kamau said that deadlines keep slipping.']);
  });

  it('the lead named about something that is not the setup is left to its own rules', () => {
    expect(withoutTheLeadsBrief('Bisi says your target is 12 approved facilities.', NJERIS_SETUP, [], [], 'Bisi').cut).toEqual([]);
  });

  it('the opening never re-attributes what is on the person\'s own record', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    expect(src).toMatch(/const saidSoFar = [\s\S]{0,250}\+ await \(this\.prisma\.recordEntry\?\.count\?\.\(\{ where: \{ participantId: checkIn\.participantId \} \}\)/);
  });

  it('and what is left never points back at the sentence that went', () => {
    const out = withoutTheLeadsBrief('Njeri mentioned that deadlines keep slipping because you wait on each other. Has that moved since then? What has happened with that?', NJERIS_SETUP, [], [], 'Njeri');
    expect(out.text).not.toMatch(/Has that moved|happened with that/);
    /* Changed in the Halden round 3, group 12 review: it pinned the fixed "Thank you. That is noted." in place of the cut reply. Nothing fixed
       is put in now: the guard leaves nothing, and the turn is asked for once more where it is saved (the next test reads what David reads). */
    expect(out.text).toBe('');
    expect(out.text).not.toMatch(/slipping|wait on each other/);
  });

  it('what David reads when the whole reply quoted Njeri: the model\'s own question, asked again with the reason, never her words or fixed words', async () => {
    const quoted = 'Njeri mentioned that deadlines keep slipping because you wait on each other. Has that moved since then?';
    const { service, systems } = aCheckIn(
      [quoted, 'When do the Kamau v Apex Ltd documents go to Njeri?'],
      { brief: 'Litigation team daily check-in for David Mutua and me. When asked why this matters now, the answer was taken to mean this. Deadlines keep slipping because we wait on each other.', initiator: { firstName: 'Njeri' } },
      { user: { firstName: 'David', lastName: 'Mutua' } },
    );
    const out: any = await service.sendMessage('ci1', 'user-1', 'The witness statement is ready.');
    console.log(`WHAT DAVID READS\n${out.reply}`);
    expect(out.reply).toBe('When do the Kamau v Apex Ltd documents go to Njeri?');
    expect(out.reply).not.toMatch(/slipping|wait on each other|Thank you\. That is noted\./);
    expect(systems[systems.length - 1]).toContain(WHY_IT_WAS_CUT.theLeadsSetup);
  });

  it('what David said himself about Njeri stays', () => {
    const said = [...DAVID_SAID, 'Njeri said the filing moved to Tuesday.'];
    expect(withoutTheLeadsBrief('You said Njeri said the filing moved to Tuesday. What do you need for it?', NJERIS_SETUP, said, [], 'Njeri').cut).toEqual([]);
  });
});

describe('no "One thing before you go" when they are leaving', () => {
  it("Kevin's own words are not handed back as a request", () => {
    expect(withoutTheAnchorBack('Understood. One thing before you go - Kilele Hotel, 40 units, paid today. Even a one-liner on where that stands keeps the record current.'))
      .toBe('Understood.');
  });
  it('a reply without it is unchanged', () => {
    expect(withoutTheAnchorBack('Understood. Thank you for your answers.')).toBe('Understood. Thank you for your answers.');
  });
  it('the conversation takes it off whenever they say they are leaving', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    expect(src).toMatch(/if \(!answeringAnOffer && askedToFinish\(\[message\]\)\) \{\s*const without = withoutTheAnchorBack\(/);
  });
});

describe('the reply language follows their own messages', () => {
  const KEVIN = ['Kilele Hotel, 40 units. The owner paid today.', 'No other deals right now. I will visit two shops in Westlands tomorrow.', 'I have to go'];
  /* Changed 20 November 2026 (WhatsApp test C1): the stored one-time read and the word list are gone, so the model reads all of their words together. */
  it('reads all of Kevin\'s words together, never one early message, and nothing stored decides', async () => {
    const extract = jest.fn(async () => ({ language: 'en' }));
    expect(await theLanguageTheyWroteIn(extract as any, KEVIN)).toBe('en');
    expect((extract.mock.calls[0] as any)[1][0].content).toBe(KEVIN.join('\n'));
  });
  it('somebody who writes Swahili keeps Swahili', async () => {
    expect(await theLanguageTheyWroteIn((async () => ({ language: 'sw' })) as any, ['Leo nimeuza mifuko kumi', 'Kesho nitaenda Westlands kuona wateja'])).toBe('sw');
  });
});
