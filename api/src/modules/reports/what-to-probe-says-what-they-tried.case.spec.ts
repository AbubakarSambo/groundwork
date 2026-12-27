import { whatToProbe } from './what-to-probe';

/**
 * WHAT THEY DID ABOUT BEING STUCK, SAID AS A SENTENCE WITH ITS PERSON (D-315A, retest 14). Harriet's board read "What they said they did
 * about being stuck. It was asked for." while Pieter Lindqvist had emailed her on 8 January and asked again at the meeting on 11 January.
 */
const BASE = { who: 'Pieter Lindqvist', participantId: 'p-pieter', role: null, answeredThisSession: true, concrete: [], documentsAttached: 0, holdingUp: [] } as any;
const WAIT = { what: 'the drilling contractor selection', who: 'you', daysOld: 9, escalated: false, since: '4 January' };

describe('what they did about being stuck', () => {
  it('the lead who runs it reads what he did, in his words, with the day he said it', () => {
    const tried = 'Pieter Lindqvist said on Wednesday 13 January, “I emailed her on 8 January and asked again at the Monday meeting on 11 January.”';
    expect(whatToProbe({ ...BASE, waitingOn: [{ ...WAIT, tried }] }).triedToUnblock).toBe(tried);
  });

  /* Changed for D-03-R10-03: the admin read "Pieter Lindqvist asked for it.", Groundwork's account of words he may not read, which said the
     same of a wait nobody said anything about. He reads that Pieter said what he did; with nothing said, that the record does not say. */
  it('an admin who only reads gets it in Groundwork\'s words, with his name in it', () => {
    expect(whatToProbe({ ...BASE, waitingOn: [{ ...WAIT, tried: null, saidWhatTheyDid: true }] }).triedToUnblock).toBe('Pieter Lindqvist said in the check-in what they did about it.');
    expect(whatToProbe({ ...BASE, waitingOn: [{ ...WAIT, tried: null }] }).triedToUnblock).toBe('The record does not say what Pieter Lindqvist did about it.');
    expect(whatToProbe({ ...BASE, waitingOn: [{ ...WAIT, escalated: true }] }).triedToUnblock).toBe('Pieter Lindqvist took it above the person it was with.');
  });

  /* R9-03 (D-03-R10-03): Florence waits on the head teacher for the pit site and on Patrick for 20 iron sheets, and said nothing on record
     about what she did for either. She read "Florence Akello asked for them." */
  it('says nothing she did not say about her two waits', () => {
    const florence = { ...BASE, who: 'Florence Akello', participantId: 'p-florence', waitingOn: [
      { what: 'agreement on where the latrine pit goes at Kasiina primary school', who: null, daysOld: 0, escalated: false, since: '16 January', tried: null, saidWhatTheyDid: false },
      { what: 'approval for another 20 iron sheets for two more latrine roofs', who: 'you', daysOld: 0, escalated: false, since: '16 January', tried: null, saidWhatTheyDid: false },
    ] };
    expect(whatToProbe(florence).triedToUnblock).toBe('The record does not say what Florence Akello did about it.');
  });
});

/* S3-12 (retest 19, D-12-R19-05): "Ruth Wambui (Chemka community water committee) took 1 of the 2 above the person it was with." */
describe('one of two waits taken further, said whole (Y5)', () => {
  it('says which of the things they were waiting for went further', () => {
    expect(whatToProbe({ ...BASE, waitingOn: [{ ...WAIT, escalated: true }, { ...WAIT }] }).triedToUnblock)
      .toBe('Pieter Lindqvist took one of the two things they were waiting for above the person it was with.');
  });
});
