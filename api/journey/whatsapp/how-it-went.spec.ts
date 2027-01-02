import { askedMostOften, knownAndSaid, saidTheyDoNotKnow, type Message } from './how-it-went';

/** HOW THE SIMULATION COUNTS A QUESTION ASKED TWICE. The chats are the invented officers'. */
const asked = (...questions: string[]): Message[] => questions.flatMap((text) => [{ ours: true, text }, { ours: false, text: 'I do not know.' }]);

describe('a question asked twice, as the simulation counts it', () => {
  /* Counted as one question asked three times, because "revalidation" was taken to mean the Kanem Sugar one. */
  it('the same words about three files are three questions, whatever kind of application is named in them', () => {
    const chat = asked(
      'On Kanem Fertilizer Batch 2 (FMF-901-21), is it a new application or a revalidation?',
      'On Kanem Cement Batch 7 (FMF-902-34), is it a new application or a revalidation?',
      'On Kanem Cement Batch 8 (FMF-902-35), is it a new application or a revalidation?',
    );
    expect(askedMostOften(chat).times).toBe(1);
  });

  it('the same words about one file are one question, asked twice', () => {
    expect(askedMostOften(asked('On Kanem Cement Batch 7, is it a new application or a revalidation?', 'And on Kanem Cement Batch 7, is it a new application or a revalidation?')).times).toBe(2);
    expect(askedMostOften(asked('For the Kanem Sugar revalidation, whose desk is it on?', 'For the revalidation, whose desk is it on now?')).times).toBe(2);
  });

  it('two things asked about one file are two questions', () => {
    expect(askedMostOften(asked('For the Kanem Sugar revalidation, what is it for?', 'For the Kanem Sugar revalidation, what is the next step?')).times).toBe(1);
    expect(askedMostOften(asked('For Kanem Cement Batch 7 (FMF-902-34), since when has it been with the Assistant Director?', 'For Kanem Cement Batch 7 (FMF-902-34), what has been done so far to follow up with the Assistant Director?')).times).toBe(1);
  });

  it('one thing asked about one file in other words is one question, asked twice', () => {
    expect(askedMostOften(asked('For Kanem Cement Batch 7 (FMF-902-34), since when has it been with the Assistant Director?', 'For Kanem Cement Batch 7, FMF-902-34, how long has it been with the Assistant Director?')).times).toBe(2);
    expect(askedMostOften(asked('For the Kanem Fertilizer Batch 2 invoice, what is the latest date the payment can arrive?', 'For the Kanem Fertilizer Batch 2 invoice, what date do you need payment by?')).times).toBe(2);
  });
});

it('a date brought out is counted however it is written', () => {
  const chat = (words: string): Message[] => [{ ours: false, text: 'Start' }, { ours: true, text: 'Since when?' }, { ours: false, text: words }];
  for (const words of ['Since 17 December, and the other since 21 December.', 'Since December 17, and the other since Dec 21.']) {
    expect(knownAndSaid('Musa Bello', chat(words)).said).toEqual(['Batch 7 since 17 December', 'Batch 8 since 21 December']);
  }
});

it('counts each answer that they do not know, and not the other answers', () => {
  const said = (...answers: string[]): Message[] => answers.flatMap((text) => [{ ours: true, text: 'I do not know whose desk it is on. Do you?' }, { ours: false, text }]);
  expect(saidTheyDoNotKnow(said('I do not know.', "Sorry, I don't know that one.", 'It is with the Director.', 'I do not know. That is not my work.'))).toBe(3);
});
