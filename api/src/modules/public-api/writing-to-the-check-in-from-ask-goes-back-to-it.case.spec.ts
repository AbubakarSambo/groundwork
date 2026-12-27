import { isAGreetingOrARequestToStart } from './a-whatsapp-message-is-routed';

const wish = { test: isAGreetingOrARequestToStart };

/** B-143: 'Hi', 'I want to do my check-in' and 'START' were answered "I cannot answer that one yet" while in Ask. */
describe('words that mean "take me to my check-in"', () => {
  it.each(['Hi', 'hello!', 'START', 'start', 'Hi, I want to do my check-in', 'I want to do my check-in', 'continue my check-in', 'let me finish my check-in please'])('%s', (t) => expect(wish.test(t)).toBe(true));
  it.each(['That was meant for me only, not for the check-in. Please keep it as my own private note: Aisha\'s receipts are often late.', 'When is my next check-in?', 'what did I say in my check-in', 'How many leave days do I have left?', 'approve', 'who needs me this week', 'Nudge Tomas about the Friday finance check-in please.'])('%s stays with Ask', (t) => expect(wish.test(t)).toBe(false));
});
