import { buildPersonFile } from './build-the-files';
import { THE_LEAD_AND_WHOM_IT_IS_ABOUT } from '../conversation/the-assessment';

/*
 * D-355M (20-day run, day 02, retest 7). After Kevin's check-in, the person books said each line about Aisha and Faith twice, and Kevin's own
 * book read "promised to put the Figma link for the card flow screens in the channel later today., later today." and "nothing is blocking
 * the new payment screens., and it is not yet proved." The person and the lead read these sections, and Ask reads them. Each thing is now
 * said once, in a whole sentence.
 */
const IN = 'the people in this check-in';
const on = '2027-01-13';
const assessed = (participantId: string, a: any) => ({ checkInId: `ci-${participantId}`, groundId: 'g', participantId, sessionNumber: 1, on, assessment: a });
const textsOf = (f: any, key: string) => f.sections.find((s: any) => s.key === key).statements.map((x: any) => x.text);

describe('a person’s book says each thing once, in a whole sentence', () => {
  it('Kevin’s promise and his claim read as whole sentences', () => {
    const f = buildPersonFile({
      person: { participantId: 'p-kevin', groundId: 'g', name: 'Kevin Mutua' } as any,
      theirs: [assessed('p-kevin', {
        promises: [{ whoMaySee: IN, byThePerson: true, kind: 'promise', clear: 'Put the Figma link for the card flow screens in the channel later today.', when: 'later today' }],
        claims: [{ whoMaySee: IN, claim: 'Nothing is blocking the new payment screens.', proof: 'unproved' }],
      })],
      saidAboutThem: [], record: null, recordFrom: null, coaching: null, leadNotes: [], now: new Date('2027-01-13T17:00:00Z'),
    } as any);
    const said = textsOf(f, 'their-work').join('\n');
    console.log(`KEVIN'S BOOK (D-355M)\n${said}`);
    expect(said).toContain('Kevin Mutua said nothing is blocking the new payment screens, and it is not yet proved.');
    expect(said).not.toMatch(/\.,|later today, later today/);
  });
  it('what the lead said about Aisha, filed under two kinds, is said once', () => {
    const words = 'Card flow screens are done, Aisha finished them last week.';
    const item = { whoMaySee: THE_LEAD_AND_WHOM_IT_IS_ABOUT, aboutParticipantId: 'p-aisha', saidWordForWord: true, words };
    const f = buildPersonFile({
      person: { participantId: 'p-aisha', groundId: 'g', name: 'Aisha Abdi' } as any,
      theirs: [], saidAboutThem: [assessed('p-kevin', { workUpdates: [item], claims: [item] })],
      record: null, recordFrom: null, coaching: null, leadNotes: [], now: new Date('2027-01-13T17:00:00Z'),
    } as any);
    expect(textsOf(f, 'what-the-lead-said')).toEqual([`The lead said about Aisha Abdi's work, "${words}"`]);
  });
});
