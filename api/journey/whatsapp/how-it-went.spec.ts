import { askedMostOften, type Message } from './how-it-went';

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
  });
});
