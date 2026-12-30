import { theQuestionsItAsks } from './a-question-asked-word-for-word';

/*
 * Recording 19, F1: the setup panel said "Tunde Adeyemi is asked …", and People and setup then said "Your assistant will ask everyone in it …"
 * about the same question. A question for everyone names those it asks, the people who answer it, never whoever only runs it.
 */
const aBed = (people: any[]) => ({
  groundContextItem: { findMany: jest.fn(async () => [{ id: 'q1', text: 'Did any request move today?', aboutParticipantId: null, saidAs: 'everyone', exactQuestion: 'Did any request move today?', questionConfirmedAt: new Date('2027-01-04'), confirmedByAdminNote: null }]) },
  groundParticipant: { findMany: jest.fn(async () => people) },
});
const ABUBAKAR = { id: 'p-a', nameGiven: 'Abubakar Danjuma', managingOnly: true, leftAt: null, user: { firstName: 'Abubakar', lastName: 'Danjuma' } };
const TUNDE = { id: 'p-t', nameGiven: 'Tunde Adeyemi', managingOnly: false, leftAt: null, user: null };

describe('People and setup, as Abubakar reads a question for everyone', () => {
  it('names Tunde, who answers it, and not Abubakar, who only runs it', async () => {
    const [card] = await theQuestionsItAsks(aBed([ABUBAKAR, TUNDE]), 'g');
    console.log(`ABUBAKAR READS\n${card.says}`);
    expect(card.says).toBe('Your assistant will ask Tunde Adeyemi "Did any request move today?"');
  });

  it('with nobody answering it yet, says everyone in it', async () => {
    const [card] = await theQuestionsItAsks(aBed([ABUBAKAR]), 'g');
    expect(card.says).toBe('Your assistant will ask everyone in it "Did any request move today?"');
  });
});
