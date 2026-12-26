import { saysWhatTheySaid, forHumans } from './outbound';

/**
 * "Never write account in Groundwork copy a person reads." Said on 8 September, written into the
 * prompt, and broken this week in the first sentence of a live report: "Your account describes a
 * goal of hitting 270 units." A rule that lives only in a prompt is a rule the model may keep.
 */
describe('the possessive forms, which are unambiguously ours', () => {
  it('turns the sentence a live report actually opened with', () => {
    expect(saysWhatTheySaid('Your account describes a goal of hitting 270 units this year.'))
      .toBe('What you said describes a goal of hitting 270 units this year.');
  });

  it('handles the others', () => {
    expect(saysWhatTheySaid('their account of the week')).toBe('what they said of the week');
    expect(saysWhatTheySaid('Compare the accounts.')).toBe('Compare what people said.');
    expect(saysWhatTheySaid('all three accounts agree')).toBe('what people said agree');
  });

  it('keeps the capital where the phrase started the sentence', () => {
    expect(saysWhatTheySaid('Their account is on the record.')).toMatch(/^What they said/);
  });
});

describe('and leaves ordinary English alone', () => {
  /*
   * THE REASON THIS IS NARROW. This text quotes people. A wrong replacement does not read oddly,
   * it puts words in somebody's mouth inside their own record - the same rule that keeps
   * `oneWordForTheThing` to determiner-governed "ground".
   */
  it('does not touch a bare account', () => {
    for (const said of [
      'That does not account for the delay.',
      'The account was settled in March.',
      'She opened an account with the supplier.',
      'On no account should this go out.',
    ]) expect(saysWhatTheySaid(said)).toBe(said);
  });

  it('and accounting is a different word entirely', () => {
    expect(saysWhatTheySaid('accounting for the shortfall')).toBe('accounting for the shortfall');
  });
});

describe('a noun that starts with "account" is their word, said back whole (20-day run, D-052)', () => {
  /* Set-up said "their account manager, Joseph Mrema" back as "what they said manager, Joseph Mrema". */
  it('the set-up say-back keeps "their account manager"', () => {
    const sayBack = 'You are about to sign a device supply agreement with Mlima Devices Ltd on Friday and want to check in with their account manager, Joseph Mrema, before signing. Is that right?';
    expect(forHumans(sayBack)).toBe(sayBack);
  });

  it.each(['Your account manager will call.', 'Her account number is on the form.', 'I spoke to his account team'])('"%s" stays as written', (said) => {
    expect(saysWhatTheySaid(said)).toBe(said);
  });

  it('while their account of the week, and theirs that differs, are still ours', () => {
    expect(saysWhatTheySaid('Their account differs from Kevin’s.')).toBe('What they said differs from Kevin’s.');
    expect(saysWhatTheySaid('That is her account, and his account was shorter.')).toBe('That is what she said, and what he said was shorter.');
  });
});

describe('it runs on everything a person reads', () => {
  it('is part of forHumans, beside the other word that is ours', () => {
    expect(forHumans('Your account describes the quarter.')).toBe('What you said describes the quarter.');
  });
});
