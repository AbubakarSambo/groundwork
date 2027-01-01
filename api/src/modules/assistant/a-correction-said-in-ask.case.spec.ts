import { isACorrection, whatTheyMean, theCorrectionAnswered } from './a-correction-said-in-ask';

/* Polish round 1 (26 October): Wanjiru's "I did not say that" in Ask was answered "I cannot answer that one yet". */
describe('a correction said in Ask is checked against what they wrote', () => {
  const MON = new Date('2026-10-12T06:30:00Z');
  const turns = [
    { text: 'Njeri will know today when I set up the check-in. She will be told that fee notes must be raised for all reported filings.', at: MON, label: 'Litigation team daily' },
    { text: 'FN-004 has not been paid.', at: new Date('2026-10-13T06:30:00Z'), label: 'Fee notes' },
  ];

  it('knows a correction when it hears one, and not otherwise', () => {
    expect(isACorrection('I did not say that. I do not normally mention Njeri in the check-in.')).toBe(true);
    expect(isACorrection('That is not right, I sent the Kilele proof on Monday.')).toBe(true);
    expect(isACorrection('What is on my list?')).toBe(false);
  });

  it('finds what she did write, and shows her where and when, asking what is true now', () => {
    const found = whatTheyMean('I did not say that. I do not normally mention Njeri in the check-in.', turns);
    expect(found?.sentence).toBe('Njeri will know today when I set up the check-in.');
    expect(theCorrectionAnswered(found, false)).toBe('I checked. On Monday 12 October, in “Litigation team daily”, you wrote: “Njeri will know today when I set up the check-in.” If that is no longer true, tell me what is true now and I will put it on record.');
  });

  it('a quotation nothing of hers holds is taken off; with nothing to go on it asks which line', () => {
    expect(whatTheyMean('I never said "Aisha is my strongest associate"', turns)).toBeNull();
    expect(theCorrectionAnswered(null, true)).toBe('I checked, and nothing you wrote says that. It is taken off, and Groundwork will not say it again.');
    expect(theCorrectionAnswered(null, false)).toMatch(/^Which line is wrong\?/);
  });
});

describe('a change said in Ask is put on record next to what it changes (Aisha, polish round 1)', () => {
  const { theChangePutOnRecord, whatTheyMean: mean } = require('./a-correction-said-in-ask');
  const theirs = [
    { text: 'I will reach out to Jamii Clinics for the signed engagement letter on Tuesday.', at: new Date('2026-10-14T09:00:00+03:00'), label: 'Fee notes', checkInId: 'c1', participantId: 'p1' },
    { text: 'Fee note FN-007 is paid.', at: new Date('2026-10-13T09:00:00+03:00'), label: 'Fee notes', checkInId: 'c0', participantId: 'p1' },
  ];
  it('a statement about a line of theirs is their update, and says where it went', () => {
    const said = "I actually don't need to reach out to Jamii Clinics for the letter, the partner has it.";
    const found = mean(said, theirs, 2);
    expect(found).toMatchObject({ checkInId: 'c1', participantId: 'p1' });
    /* Changed 26 October 2026 (polish round 3): nothing said in Ask is written to the record; Ask shows the line and says how to add the change. */
    /* Changed 12 December 2026 (channels month, run 9, R9-23): an update is thanked first, not met with "I checked". */
    /* Changed (day 01 retest 14): the line no longer calls what it just quoted "not on your record". */
    expect(theChangePutOnRecord(found)).toBe('Thank you. On Wednesday 14 October, in “Fee notes”, you wrote “I will reach out to Jamii Clinics for the signed engagement letter on Tuesday”, and that stays as you said it. To add what you have just told me, press Add something on your check-in, or say it in your next check-in. If you want somebody told, tell me who, and I will pass it on.');
  });
  /* Changed 30 November 2026 (Halden round 2, change A): the model reads whether it is an update, not a count of four words; Ask shows the line only for what it read as an update. */
  it('whether it is an update is the model\'s reading, not a count of words', () => {
    const ask = require('fs').readFileSync(require('path').join(__dirname, 'assistant.service.ts'), 'utf8');
    /* Changed 22 December 2026 (retest 21, D-02-R21-01): an update is checked against the record by the model, which works out which line,
       promise or wait it is about; the word match that showed Achieng an unrelated genset line for her reach stacker update is gone. */
    /* Changed 23 December 2026 (retest 22, D-02-R22-01, 17afa8867): the update is checked before any lane, not once every lane has shrugged, so
       no lane's words take it first; still only where the model read it as an update. */
    expect(ask).toContain("const checkedUpdate = understood?.kind === 'update' && userId && !inNoCheckIn ? await this.aCorrectionChecked(organizationId, userId, message) : null;");
    expect(ask).not.toContain('theChangePutOnRecord(');
    expect(require('./a-correction-said-in-ask').aChangeOfTheirs).toBeUndefined();
  });
  it('one shared word is not enough to say which line they mean', () => {
    expect(mean('The partner has the letter now.', theirs, 2)).toBeNull();
  });
});

describe('a statement about a request still waiting is answered with where it stands (Grace, polish round 1)', () => {
  const { aWaitingRequestNamed, stillWaitingSaid, theChangePutOnRecord: kept } = require('./a-correction-said-in-ask');
  const mercy = { kind: 'leave', firstName: 'Mercy', thing: 'Mercy’s leave from Monday 26 October to Tuesday 27 October' };
  it('"Mercy\'s leave is already approved." is checked against the record', () => {
    const r = aWaitingRequestNamed("Mercy's leave is already approved.", [mercy]);
    expect(stillWaitingSaid(r)).toBe('I checked, and Mercy’s leave from Monday 26 October to Tuesday 27 October is still waiting for you. Nothing has been decided on it yet. Reply "approve" or "decline" to decide it now.');
  });
  it('a sentence about somebody else, or about nothing decided, is not taken for it', () => {
    expect(aWaitingRequestNamed("Kevin's leave is already approved.", [mercy])).toBeNull();
    expect(aWaitingRequestNamed('Mercy is on leave next week.', [mercy])).toBeNull();
  });
  /* Changed 17 December 2026 (D-243): the proof line was decided by a word list, so "Tomas still has not paid my December commission" was told it
     "counts as done once something shows it". No update said in Ask is asked for proof; the check-in asks where a claim goes on the record. */
  it('an update is never asked for proof by its words, whether it claims a sale or complains of a payment not made', () => {
    const line = { sentence: 'My December commission still has not been paid, Tomas keeps saying next week.', at: new Date('2026-10-14T09:00:00+03:00'), label: 'Kodi weekly delivery check' };
    expect(kept(line, true)).toBe('Thank you. On Wednesday 14 October, in “Kodi weekly delivery check”, you wrote “My December commission still has not been paid, Tomas keeps saying next week”, and that stays as you said it. To add what you have just told me, say it in your next check-in. If you want somebody told, tell me who, and I will pass it on.');
    expect(kept(line)).not.toMatch(/counts as done|payment message|signed order/);
  });
});

describe('nothing typed in Ask is written to the record (polish round 3)', () => {
  it('the Ask service never creates a record line', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'assistant.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/recordEntry\??\.create/);
  });
});
