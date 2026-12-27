import { whyItHasNotOpened } from './one-count-for-the-sessions';

describe('the lead who is to accept a check-in reads "you" (D-327W)', () => {
  it('Thabo reads "you have not accepted it yet", and Achieng reads his name', () => {
    expect(whyItHasNotOpened('AWAITING_LEAD', 'you')).toBe('you have not accepted it yet');
    expect(whyItHasNotOpened('AWAITING_LEAD', 'Thabo')).toBe('Thabo has not accepted it yet');
  });
});
