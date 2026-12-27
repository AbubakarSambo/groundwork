import { theModelsTurn, saidBack, readyToSayBack, itIsHersAlone, whatIsStillMissing, NOTHING_YET, type ALiveCheckIn } from './a-check-in-set-up-by-talking';
import { theWelcomeToTheOrganisation } from '../whatsapp/what-goes-to-a-phone';
import { theWelcomeHere, theInvitationHereSaid, theDutySaid, whatTheyWillBeAskedAbout } from '../email/the-direct-words';

/*
 * SOMEBODY IN NO CHECK-IN IS INVITED BY MESSAGE AND WELCOMED BY THE PERSON WHO INVITED THEM (the 19 December demo run, F4.D1, F4.D2, F5.D1,
 * F5.D3). Patience sent "Comfort Adaji, +234..., inventory" with the rest of her team: on WhatsApp Comfort was read as a new inventory check-in,
 * by email she was left out, and when Abubakar added her on the web she got "Halden has added you to Groundwork" by email and nothing on
 * WhatsApp, so her "YES" had nothing to answer.
 */
describe('somebody in no check-in is invited and welcomed', () => {
  const federal: ALiveCheckIn = { id: 'g1', label: 'Federal requests', brief: 'Federal requests and their replies.', cadence: 'DAILY', opensAt: null, people: [] };
  const words = 'Comfort Adaji, +2347000000313, inventory';

  it('is kept as somebody to invite to the organisation, by the number she typed, never as a new check-in', () => {
    const read = theModelsTurn({ reply: 'ok', invitePeople: [{ name: 'Comfort Adaji', phone: '+2347000000313', department: 'inventory' }] }, NOTHING_YET, [], 'me', words, [federal]);
    expect(read?.so.newOnes).toEqual([]);
    expect(read?.so.invite).toEqual([{ name: 'Comfort Adaji', phone: '+2347000000313', email: 'whatsapp-2347000000313@unclaimed.invalid', department: 'inventory' }]);
    /* A number the model made up reaches nobody. */
    expect(theModelsTurn({ reply: 'ok', invitePeople: [{ name: 'Comfort Adaji', phone: '+2348000000000' }] }, NOTHING_YET, [], 'me', words, [federal])?.so.invite?.[0]?.phone).toBeUndefined();
  });

  it('is said back for a yes, because an invitation reaches somebody else', () => {
    const so = { ...NOTHING_YET, invite: [{ name: 'Comfort Adaji', phone: '+2347000000313', email: 'whatsapp-2347000000313@unclaimed.invalid', invited: { byEmail: false, onWhatsApp: true } }] };
    expect(whatIsStillMissing(so)).toEqual([]);
    expect(readyToSayBack(so)).toBe(true);
    expect(itIsHersAlone(so)).toBe(false);
    expect(saidBack(so)).toBe('I will invite Comfort Adaji (+234 700 000 0313) to join, in no check-in for now, and Comfort will get a welcome from you on WhatsApp. Shall I make this change?');
  });

  it('somebody with neither an address nor a number is asked about', () => {
    expect(whatIsStillMissing({ ...NOTHING_YET, invite: [{ name: 'Comfort Adaji' }] })).toEqual(['an email address and a WhatsApp number for Comfort Adaji, though either one is enough']);
  });

  it('the welcome names who invited her, what happens next, and how to answer, by email and on WhatsApp alike', () => {
    expect(theInvitationHereSaid('Patience', 'Halden')).toBe('Patience has invited you to Halden');
    expect(theInvitationHereSaid(null, 'Halden')).toBe('You have been invited to Halden');
    expect(theWelcomeHere('Patience', 'Halden')).toBe('Patience has invited you to Halden. I will ask you about your work here when there is something for you to answer, and you can write to me about it at any time.');
    const w = theWelcomeToTheOrganisation({ firstName: 'Comfort', from: 'Patience', organisation: 'Halden' });
    expect(w.text).toBe('Hi Comfort. Patience has invited you to Halden. I will ask you about your work here when there is something for you to answer, and you can write to me about it at any time. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.');
    expect(w.kind).toBe('welcome');
    expect(w.text).not.toMatch(/Groundwork|:/);
  });

  /* The 19 December demo run, F4.D3 and F5.D3: the lead was welcomed nowhere, and the stock keeper's welcome did not say what she keeps. */
  it('the lead is told which check-ins she runs, and what that means for her, on WhatsApp', () => {
    const w = theWelcomeToTheOrganisation({ firstName: 'Fatima', from: 'Abubakar', organisation: 'Halden', holds: { leads: ['Federal requests', 'National Assembly'], keeps: [] } });
    expect(w.text).toBe('Hi Fatima. Abubakar has invited you to Halden. You run the "Federal requests" and "National Assembly" check-ins, so I will tell you what the people in them send, and ask you when something needs you. If you already have papers for them, such as letters, applications or lists, send them to me and I will keep each one with its check-in. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.');
    expect(w.text).not.toMatch(/Groundwork|:/);
  });

  it('the keeper of the stock list is told it is hers, what she will be asked about, and how to answer, by email and on WhatsApp alike', () => {
    const holds = { leads: [], keeps: ['the stock list'] };
    expect(theDutySaid('Patience', 'the stock list', 'Halden')).toBe('Patience has asked you to keep the stock list at Halden');
    expect(whatTheyWillBeAskedAbout(holds)).toBe('You keep the stock list, so I will ask you about it when something needs you, and you can tell me what changes at any time.');
    const list = { duty: 'the stock list', asked: whatTheyWillBeAskedAbout(holds) };
    const w = theWelcomeToTheOrganisation({ firstName: 'Comfort', from: 'Patience', organisation: 'Halden', holds, list });
    expect(w.text).toBe('Hi Comfort. Patience has asked you to keep the stock list at Halden. You keep the stock list, so I will ask you about it when something needs you, and you can tell me what changes at any time. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.');
    /* Given it as she is invited, the one welcome says both (the 21 December demo run, F4.D3). */
    expect(theDutySaid('Patience', 'the stock list', 'Halden', { invitedToo: true })).toBe('Patience has invited you to Halden and asked you to keep the stock list there');
    expect(theWelcomeToTheOrganisation({ firstName: 'Comfort', from: 'Patience', organisation: 'Halden', holds, list, invitedNow: true }).text).toMatch(/^Hi Comfort\. Patience has invited you to Halden and asked you to keep the stock list there\. You keep the stock list/);
    expect(theWelcomeHere('Patience', 'Halden', holds)).toBe('Patience has invited you to Halden. You keep the stock list, so I will ask you about it when something needs you, and you can tell me what changes at any time.');
  });
});
