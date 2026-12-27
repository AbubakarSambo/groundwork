import * as fs from 'fs';
import * as path from 'path';
import { aClaimNothingShowsYet } from './asking-for-proof-kindly';
import * as PROOF from './asking-for-proof-kindly';

describe('asking for proof kindly', () => {
  const t = (role: string, content: string) => ({ role, content });

  it('finds the last thing they said was done, when nothing shows it', () => {
    expect(aClaimNothingShowsYet([
      t('AI', 'What moved this week?'),
      t('PERSON', 'Busy week. Kariuki Butchery paid on Monday. I also visited three shops.'),
    ])).toBe('Kariuki Butchery paid on Monday.');
  });

  it('asks nothing where they already said what shows it, or it was asked already', () => {
    expect(aClaimNothingShowsYet([t('PERSON', 'We signed Fresh Foods. The contract is attached.')])).toBeNull();
    expect(aClaimNothingShowsYet([t('AI', 'Could you send a photo of it?'), t('PERSON', 'We signed Fresh Foods.')])).toBeNull();
  });

  it('asks nothing about what did not happen', () => {
    expect(aClaimNothingShowsYet([t('PERSON', 'The approval was not signed.')])).toBeNull();
  });

  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the standing note on a thing said done is gone. Where each thing stands, on whose
     word and with what filed, is now the account's fact, handed every turn in where-the-check-ins-work-stands.ts, with what they said in this
     conversation beside it. Nothing tells the person a thing "counts as proven". */
  it('asks kindly, and never says a thing counts as proven', () => {
    expect((PROOF as any).A_THING_SAID_DONE_IS_THEIR_WORD).toBeUndefined();
    const lean = fs.readFileSync(path.join(__dirname, 'the-lean-conversation.ts'), 'utf8');
    expect(lean).toContain('When something can be shown, ask for it kindly. "A photo of the order is enough."');
    expect(lean).not.toContain('counts as proven');
  });
});

/*
 * A THING SAID DONE IS THEIR WORD, IN ANY WORDS (the 21 December demo run, F5.E4). Tunde's first message named the letter it attached, so the
 * word list was silent for the rest of the session, and "Done. The ministry has replied on the packaging machinery." matched none of its
 * words anyway: the reply said "That clears the wait". The whole pattern: any words, after proof was named once, every turn but the opener.
 */
describe('a thing said done is their word until something shows it, read by the model every turn', () => {
  const SRC = fs.readFileSync(path.join(__dirname, 'conversation.service.ts'), 'utf8');

  it('the word list would have said nothing to Tunde, so it no longer decides whether the model is told', () => {
    const t = (role: string, content: string) => ({ role, content });
    expect(aClaimNothingShowsYet([
      t('PERSON', 'Good morning. The ministry approved the IDEC for the sugar refinery spare parts yesterday. The approval letter is attached.'),
      t('AI', 'Could you send the approval letter instead?'),
      t('PERSON', 'Done. The ministry has replied on the packaging machinery.'),
    ])).toBeNull();
    expect(SRC).not.toMatch(/A_THING_SAID_DONE_IS_THEIR_WORD|proofKindly/);
    expect(SRC).not.toMatch(/askForProofKindly|aClaimNothingShowsYet\(turnsThisSession/);
  });

  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the standing note on a thing said done is gone. Where each thing stands, on whose
     word and with what filed, is now the account's fact, handed every turn in where-the-check-ins-work-stands.ts, with what they said in this
     conversation beside it. */
  it('a thing said done is handed as theirs and never as settled: where it stands, on their word, with nothing that shows it yet', async () => {
    const { whereTheCheckInsWorkStands } = await import('./where-the-check-ins-work-stands');
    const item = { id: 'i-pack', groundId: 'g', kind: 'office item', name: 'packaging machinery IDEC', stage: 'Done', ownerParticipantId: 'p-tunde', fields: {}, createdAt: new Date('2027-01-04T09:00:00Z'), dueAt: null, sourceEntryId: null };
    const db: any = {
      ground: { findUnique: async () => ({ id: 'g', initiatorId: 'u-fatima', peersVisibleToEachOther: true, participants: [{ id: 'p-tunde', userId: 'u-tunde', user: { firstName: 'Tunde' } }, { id: 'p-fatima', userId: 'u-fatima', user: { firstName: 'Fatima' } }] }) },
      workItem: { findMany: async () => [item] },
    };
    const block = await whereTheCheckInsWorkStands(db, { groundId: 'g', participantId: 'p-tunde' }, false, undefined, new Date('2027-01-11T09:00:00Z'));
    expect(block).toContain('- packaging machinery IDEC. It is theirs. It is done, as you said, with nothing filed that shows it yet.');
    expect(block).toContain('the proof it does not hold yet');
  });

  it('a standing rule is not a question handed, so it never sets off "what they just said comes first" on its own', () => {
    expect(SRC).toMatch(/newsComesBeforeTheQuestionsHanded\(\[theHole, heldBack, leadsQuestions,/);
  });
});
