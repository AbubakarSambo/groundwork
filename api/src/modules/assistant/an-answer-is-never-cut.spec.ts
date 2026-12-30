import { theAnswerInItsShape, theAnswerSaidFromTheAccount, THE_ROOM, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import type { TheAccount } from '../account/the-account';

/** R73 (Halden round 3, group 5): ten Ask answers ended mid-sentence with "…". Nothing is cut, and no point the model wrote is left out. */
describe('an answer is never cut', () => {
  const long = (n: number) => `${'The levy payment to the state board was confirmed by the bank on Monday and the receipt is on file '.repeat(n).trim()}.`;
  /* The lead is kept whole, every sentence: keeping only its first left "a one-paragraph update" as one thin sentence (20-day run, D-047). */
  it('keeps a long lead whole, every sentence of it, as the answer', () => {
    const lead = `${long(5)} That is all.`;
    const said = theAnswerInItsShape({ lead, points: [] }, { all: 1000 });
    expect(said).toBe(`${long(5)} That is all.`);
    expect(said).not.toMatch(/…/);
  });
  /* CHANGED (the 21 December demo run, F2.7 and F3.7): this pinned a long point being left out to fit a length the model was never told, which is
     how Hajiya Fatima read a count with one of its matters missing. Every point is kept whole now, and only the offer gives way to length. */
  it('keeps every point whole, the long one too, and lets only the offer give way to length', () => {
    const said = theAnswerInItsShape({ lead: 'Two payments are still open.', points: ['The ₦105m demurrage is unpaid.', long(4), 'HB. 1423 passed on Tuesday.'], offer: 'I can go through each one.' }, { all: 300 });
    expect(said).toContain('The ₦105m demurrage is unpaid.');
    expect(said).toContain('HB. 1423 passed on Tuesday.');
    expect(said).toContain(long(4));
    expect(said).not.toContain('I can go through each one.');
    expect(said).not.toMatch(/…/);
    for (const line of said.split('\n').filter(Boolean)) expect(line).toMatch(/[.!?]$/);
  });
  /* Changed 25 December 2026 (recording 10, F3.7): this expected a fourth point dropped on WhatsApp, which is how the office stock left Hajiya
     Fatima's snapshot. The channel tells the model how many points to write; every point it wrote is read, in its order. */
  it('keeps every point the model wrote, the most important first, on WhatsApp too', () => {
    const said = theAnswerInItsShape({ lead: 'Four things are open.', points: ['One.', 'Two.', 'Three.', 'Four.'] }, THE_ROOM.whatsapp);
    /* Changed 26 December 2026 (recording 18, F3.7): each point is a paragraph of its own, as the lead is; joined by one line break, the snapshot's last point ran on from the one before it on WhatsApp. */
    expect(said).toBe('Four things are open.\n\nOne.\n\nTwo.\n\nThree.\n\nFour.');
  });
});

/*
 * THE 21 DECEMBER DEMO RUN, F5.E6. Hajiya Fatima asked by email what is pending with the ministries. Every point the answer wrote is what
 * she reads: a point whose first sentence ran past 300 characters came back empty and was left out, so she read "Three matters" with two.
 */
describe('what Hajiya Fatima reads when she asks what is pending', () => {
  it('reads every matter the answer lists, the long one included', () => {
    const said = theAnswerInItsShape({
      lead: 'Two Import Duty Exemption Certificate applications are pending with the Ministry of Finance, with ₦277,500,000 in duty value at stake.',
      points: [
        'Application TED/IDEC/2026/0418 for the sugar refinery spare parts has ₦185,000,000 at stake, and its reply was due by Monday 30 November 2026.',
        'The application for the packaging machinery, filed on Tuesday 3 November 2026 for two form-fill-seal packaging machines worth ₦61,000,000 and three carton erectors and sealers worth ₦31,500,000, together ₦92,500,000, had a reply expected from the Ministry of Finance by Tuesday 5 January 2027, which has now passed with no acknowledgement on file.',
      ],
      offer: 'I can go through what Tunde still needs to send.',
    }, { all: 3_000 });
    console.log(`WHAT HAJIYA FATIMA READS\n${said}`);
    expect(said).toContain('sugar refinery spare parts');
    expect(said).toContain('packaging machinery');
    expect(said).toContain('₦92,500,000');
    expect(said).not.toMatch(/…/);
  });
});

/*
 * THE 21 DECEMBER DEMO RUN, F2.7 AND F3.7, ON WHATSAPP. The model wrote three points each time; the third did not fit what was left of 1,000
 * characters and was left out whole. Hajiya Fatima read "Two ... applications are waiting" with the boiler parts never named, and a snapshot of
 * the office whose stock counts were the point dropped. The texts below are the lead and points as the answers wrote them.
 */
describe('what Hajiya Fatima reads on WhatsApp', () => {
  it('reads the boiler parts application and its ₦40,000,000 when the answer counts it', () => {
    const said = theAnswerInItsShape({
      lead: 'Two Import Duty Exemption Certificate applications are waiting on the Ministry of Finance this week, and a third still has no written proof of approval, continuing a pattern of delays at the Tariff and Exemptions Department.',
      points: [
        'The packaging machinery application for ₦92,500,000, shown by the letter applying for an IDEC for packaging machinery dated 3 November 2026, is overdue for a Ministry of Finance reply since Tuesday 5 January 2027. On Thursday 7 January, Tunde Adeyemi only wrote "Done." without giving details or proof, so nothing confirms a reply has arrived.',
        "The sugar refinery spare parts application, reference TED/IDEC/2026/0418 for ₦185,000,000, was said to be approved by Tunde Adeyemi on Tuesday 5 January, but that is only Tunde's word with no approval letter attached. Without written proof, clearance of the two 40-foot containers at Apapa Port is not confirmed before demurrage starts on Friday 8 January 2027.",
        'The boiler parts application for ₦40,000,000 was sent to the Ministry of Finance on Tuesday 5 January 2027, and no reply has come yet.',
      ],
      offer: 'Shall I go through what Tunde still needs to send?',
    }, THE_ROOM.whatsapp);
    console.log(`WHAT HAJIYA FATIMA READS ON WHATSAPP (F2.7)\n${said}`);
    expect(said).toContain('The boiler parts application for ₦40,000,000 was sent to the Ministry of Finance on Tuesday 5 January 2027');
    expect(said).toContain('packaging machinery');
    expect(said).toContain('sugar refinery spare parts');
  });

  it('reads the stock counts in her snapshot of where the office stands', () => {
    const said = theAnswerInItsShape({
      lead: 'Your office faces two urgent deadlines on Friday 8 January 2027, with demurrage starting on two containers at Apapa Port and the public hearing response due on the National Sugar Development Council (Amendment) Bill 2026.',
      points: [
        "Import Duty Exemption Certificate applications keep waiting on the Ministry of Finance, leaving the ₦185,000,000 sugar refinery spare parts file past 30 November 2026, the ₦92,500,000 packaging machinery file past 5 January 2027, and two containers stuck at Apapa Port since 23 December 2026. On 5 January, Tunde Adeyemi said the spare parts exemption was approved and a ₦40,000,000 boiler parts application was sent, but that is only Tunde's word with no written proof on file for either update or for clearing the containers.",
        'Ngozi Eze has until Friday 8 January to confirm who will attend the House Committee on Industry public hearing on 13 January and to send the memo.',
        'In the store room there are 9 boxes of A4 printer paper, 3 toner cartridges and 6 packs of envelopes, and the toner is running low, at or below 3.',
      ],
      offer: 'I can walk through the open Federal requests if you would like.',
    }, THE_ROOM.whatsapp);
    console.log(`WHAT HAJIYA FATIMA READS ON WHATSAPP (F3.7)\n${said}`);
    expect(said).toContain('9 boxes of A4 printer paper');
    expect(said).toContain('the toner is running low');
  });

  /* Recording 10, F3.7: the same question on the web twenty minutes before gave four points, the office stock the last. On WhatsApp the third-point
     cut took the stock out whole, and the writer's check then refused the Ministry paragraph, so she read two points and no stock. */
  it('reads the office stock when it is the fourth point the model wrote', () => {
    const said = theAnswerInItsShape({
      lead: 'In National Assembly, the National Sugar Development Council (Amendment) Bill 2026 is written down with nothing said since about it moving before its Friday 8 January deadline.',
      points: [
        'In Federal requests, the ₦185,000,000 IDEC for the spare parts and the ₦92,500,000 Import Duty Exemption Certificate for the packaging machinery are said to be done.',
        'All three Import Duty Exemption Certificate applications went to the Ministry of Finance.',
        'Tunde Adeyemi finished two of the four check-ins and missed the check-in on Wednesday 6 January.',
        'Comfort Adaji keeps the office stock list, which shows 15 boxes of A4 printer paper in the store room after 2 went to the front desk at 8:54am.',
      ],
    }, THE_ROOM.whatsapp);
    console.log(`WHAT HAJIYA FATIMA READS ON WHATSAPP (recording 10, F3.7)\n${said}`);
    expect(said).toContain('15 boxes of A4 printer paper in the store room');
  });
  /* Recording 18, F3.7: told "at most three points" on WhatsApp, the model kept the two check-ins and the coaching, and left the office stock out
     of Hajiya Fatima's snapshot. Each part of the organisation has its point, whatever the number it is told. */
  it('tells the model each part of the organisation has a point of its own, whatever the number of points', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('so an answer about the whole organisation covers each one, each in a point of its own, whatever number of points you are told to keep to.');
  });
  /* The 27 December Busara recording, B8.3: the chief executive asked "How are we doing this quarter?" and read about the check-ins nobody had
     answered, while the 180,000 dollar deal won, which the model was given, was left out. */
  it('tells the model that how the organisation is doing starts with what was won and finished', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('the lead says what was won and what was finished, with its amount');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Check-ins with nothing on record come last, together in one sentence, and never in the lead.');
  });

  /* The same recording: asked the same question again, the answer led with the deal once and left it out once. The sentence spoke of the deal in the
     sales check-in and the milestones in the project's, and was read against the first of the two alone, which does not hold the other. */
  describe('a sentence about more than one check-in', () => {
    const anAccount = (id: string, over: Partial<TheAccount> = {}) => ({
      cut: { groundId: id, asOf: new Date('2027-12-31T09:53:00Z'), items: [{ id: `w-${id}`, name: id, files: [], waits: [], details: [], stood: [] }], waits: [], promises: [], targets: [], documents: [], people: [], lines: [], wall: { theLeadsParticipantId: null },
        checkIn: { round: null, answered: [], counts: {} }, ...over } as unknown as TheAccount,
      who: new Map<string, string>(),
    });
    const record = (account: ReturnType<typeof anAccount>) => ({ fileName: account.cut.groundId, content: 'The record.', account });
    const quiet = { extract: async () => ({ found: [] }) } as any;
    const about = (...refs: string[]) => refs.map((ref) => ({ fact: 'stands', ref }));
    const LEAD = 'Jabali Okwiri sold Mavuno Demo Trust for $180,000, and its design report is accepted.';
    const theLead = (refs: string[], accounts: ReturnType<typeof anAccount>[]) => theAnswerSaidFromTheAccount({ lead: [{ about: about(...refs), says: LEAD }], points: [] }, accounts.map(record), quiet).lead;

    it('is served where the check-ins it draws on hold everything it is about', () => {
      expect(theLead(['w-sales', 'w-project'], [anAccount('sales'), anAccount('project')])).toBe(LEAD);
    });
    it('is still left out where one thing it is about is in no check-in this reader may read', () => {
      expect(theLead(['w-sales', 'w-hidden'], [anAccount('sales'), anAccount('project')])).toBe('');
    });
    it('is served where a person or a document it was given is pointed at by name, and left out where the document is one an admin reads from outside', () => {
      const sales = anAccount('sales');
      sales.who.set('p-jabali', 'Jabali Okwiri');
      expect(theLead(['w-sales', 'Jabali Okwiri', 'project'], [sales, anAccount('project')])).toBe(LEAD);
      expect(theLead(['w-sales', 'Somebody Else'], [sales])).toBe('');
      expect(theLead(['w-sales', 'project'], [sales, anAccount('project', { readByAnAdminOutside: true })])).toBe('');
    });
    /* 28 December Busara recording, B8.3: 6 answers in 40 lost the 180,000 dollar deal. The model pointed at it by its name, its amount or its line, or at a
       file whose name she may read and not what it shows, where it was asked for an id. */
    it('is served where it points at the deal by its name, its amount, its line or its file, all of which this reader was given', () => {
      const line = 'Mavuno Demo Trust is sold by Jabali Okwiri, $ 180,000.';
      const sales = anAccount('sales');
      const read = (refs: string[], given?: any[]) => theAnswerSaidFromTheAccount({ lead: [{ about: about('w-sales', ...refs), says: LEAD }], points: [] },
        [{ fileName: 'the record of sales', content: `THE SALES ON RECORD:\n- ${line}\n[f-photo] the sign-in sheet`, account: sales }], quiet, given).lead;
      for (const ref of ['Mavuno Demo Trust', '180,000', 'USD 180,000', line, 'f-photo']) expect(read([ref])).toBe(LEAD);
      expect(read(['THE COMPANY DIRECTION'])).toBe('');
      expect(read(['THE COMPANY DIRECTION'], [{ fileName: 'THE COMPANY DIRECTION', content: 'Sign USD 1,500,000.' }])).toBe(LEAD);
      expect(read(['Hidden Holdings'])).toBe('');
      expect(read(['USD 777,000'])).toBe('');
    });
    it('is left out where it points by name at something in a check-in an admin reads from outside, even when the name is in what they were given', () => {
      const sales = anAccount('sales'); const outside = anAccount('project', { readByAnAdminOutside: true });
      const records = [{ fileName: 'sales', content: 'The project is named here.', account: sales }, record(outside)];
      expect(theAnswerSaidFromTheAccount({ lead: [{ about: about('w-sales', 'project'), says: LEAD }], points: [] }, records, quiet).lead).toBe('');
    });
    it('is still left out where one of them is a check-in an admin reads from outside', () => {
      expect(theLead(['w-sales', 'w-project'], [anAccount('sales'), anAccount('project', { readByAnAdminOutside: true })])).toBe('');
    });
  });
});
