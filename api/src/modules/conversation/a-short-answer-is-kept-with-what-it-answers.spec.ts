import { theRecordLinesIn } from './the-record-from-the-assessment';
import { inOurWords } from '../reports/who-reads-their-exact-words';

/*
 * A SHORT ANSWER IS KEPT WITH WHAT IT ANSWERS (20-day run, retest 6, D-03-R5-02). Esther answered by email. Asked "Who at the store in Kampala
 * are you waiting on for the thermostats for Muhorro and Bwanswa?", she wrote "Joseph at Medipart on Jinja Road. He has the order number." Her
 * line was kept with her words and no summary, so a reader who does not read her words never learned it was the thermostat wait. This is the
 * assessment her check-in was read into, as stored.
 */
const ESTHERS_READ: any = {
  "claims": [
    {
      "id": "r1.claims.0",
      "words": "so far I have repaired 3 of the 9 fridges, at Kagadi road HC III, Nyamarunda and Kyebando.",
      "from": [
        1
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in",
      "proof": "said"
    },
    {
      "id": "r1.claims.1",
      "words": "Muhorro and Bwanswa are still down because the thermostats have not come from Kampala, the store says Tuesday.",
      "from": [
        1
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in",
      "proof": "said"
    },
    {
      "id": "r1.claims.2",
      "words": "Joseph at Medipart on Jinja Road. He has the order number.",
      "from": [
        2
      ],
      "saidIn": [
        2
      ],
      "whoMaySee": "the people in this check-in",
      "proof": "said"
    },
    {
      "id": "r1.claims.3",
      "words": "Not visited yet.",
      "from": [
        3
      ],
      "saidIn": [
        3
      ],
      "whoMaySee": "the people in this check-in",
      "proof": "said"
    }
  ],
  "people": [
    {
      "id": "r1.people.0",
      "words": "Joseph at Medipart on Jinja Road. He has the order number.",
      "from": [
        2
      ],
      "saidIn": [
        2
      ],
      "whoMaySee": "the people in this check-in"
    },
    {
      "id": "r1.people.1",
      "words": "Joseph at Medipart on Jinja Road.",
      "from": [
        1,
        2
      ],
      "saidIn": [
        2
      ],
      "whoMaySee": "the people in this check-in"
    }
  ],
  "workUpdates": [
    {
      "id": "r1.workUpdates.0",
      "words": "so far I have repaired 3 of the 9 fridges, at Kagadi road HC III, Nyamarunda and Kyebando.",
      "from": [
        1
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in"
    },
    {
      "id": "r1.workUpdates.1",
      "words": "Muhorro and Bwanswa are still down because the thermostats have not come from Kampala, the store says Tuesday.",
      "from": [
        1,
        2
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in"
    },
    {
      "id": "r1.workUpdates.2",
      "words": "Not visited yet. Kyenzige and Mabaale on Monday, Kakumiro and Bwikara the week after.",
      "from": [
        3
      ],
      "saidIn": [
        3
      ],
      "whoMaySee": "the people in this check-in"
    }
  ],
  "blockers": [
    {
      "id": "r1.blockers.0",
      "words": "Muhorro and Bwanswa are still down because the thermostats have not come from Kampala, the store says Tuesday.",
      "from": [
        1,
        2
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in",
      "status": "BLOCKING"
    }
  ],
  "promises": [
    {
      "id": "r1.promises.0",
      "words": "the store says Tuesday.",
      "from": [
        1,
        2
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the people in this check-in"
    },
    {
      "id": "r1.promises.1",
      "words": "Kyenzige and Mabaale on Monday",
      "from": [
        3
      ],
      "saidIn": [
        3
      ],
      "whoMaySee": "the people in this check-in"
    },
    {
      "id": "r1.promises.2",
      "words": "Kakumiro and Bwikara the week after.",
      "from": [
        3
      ],
      "saidIn": [
        3
      ],
      "whoMaySee": "the people in this check-in"
    }
  ],
  "areas": [
    {
      "id": "r1.areas.0",
      "words": "so far I have repaired 3 of the 9 fridges, at Kagadi road HC III, Nyamarunda and Kyebando.",
      "item": "Esther has repaired 3 of the 9 vaccine fridges, at Kagadi road HC III, Nyamarunda and Kyebando.",
      "from": [
        1
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the lead only"
    },
    {
      "id": "r1.areas.1",
      "words": "Muhorro and Bwanswa are still down because the thermostats have not come from Kampala, the store says Tuesday.",
      "item": "The fridges at Muhorro and Bwanswa are still down while Esther waits on Joseph at Medipart on Jinja Road for thermostats expected on Tuesday.",
      "from": [
        1,
        2
      ],
      "saidIn": [
        1
      ],
      "whoMaySee": "the lead only"
    },
    {
      "id": "r1.areas.2",
      "words": "Not visited yet. Kyenzige and Mabaale on Monday, Kakumiro and Bwikara the week after.",
      "item": "Esther has not yet visited Kyenzige, Mabaale, Kakumiro and Bwikara, and plans to visit Kyenzige and Mabaale on Monday and Kakumiro and Bwikara the week after.",
      "from": [
        3
      ],
      "saidIn": [
        3
      ],
      "whoMaySee": "the lead only"
    }
  ],
  "messages": [
    {
      "n": 1,
      "at": "2027-01-15T20:47:44.173Z",
      "where": "check-in"
    },
    {
      "n": 2,
      "at": "2027-01-15T20:50:42.047Z",
      "where": "check-in"
    },
    {
      "n": 3,
      "at": "2027-01-15T20:54:16.308Z",
      "where": "check-in"
    }
  ]
};

describe('a short answer is kept with what it answers (D-03-R5-02)', () => {
  const lines = theRecordLinesIn(ESTHERS_READ, () => true);
  const joseph = lines.find((l) => l.text.startsWith('Joseph at Medipart'))!;

  it('her line keeps her words, and its summary says the wait it answers', () => {
    expect(joseph.text).toBe('Joseph at Medipart on Jinja Road. He has the order number.');
    expect(joseph.summary).toBe('The fridges at Muhorro and Bwanswa are still down while Esther waits on Joseph at Medipart on Jinja Road for thermostats expected on Tuesday.');
  });

  it('a line whose words an area holds keeps that area\'s summary, as before', () => {
    expect(lines.find((l) => l.text.startsWith('Not visited yet'))!.summary).toBe('Esther has not yet visited Kyenzige, Mabaale, Kakumiro and Bwikara, and plans to visit Kyenzige and Mabaale on Monday and Kakumiro and Bwikara the week after.');
  });

  it('a reader who does not read her words reads what it answers, in Groundwork\'s words', () => {
    const served = inOurWords({ whoOwnsWhat: [{ name: 'Esther Atuhaire', items: lines.map((l) => ({ type: l.type, text: l.text, summary: l.summary })) }] });
    const read = (served as any).whoOwnsWhat[0].items.map((i: any) => i.text);
    expect(read).toContain('Esther Atuhaire has reported progress. The fridges at Muhorro and Bwanswa are still down while Esther waits on Joseph at Medipart on Jinja Road for thermostats expected on Tuesday.');
    expect(read.join(' ')).not.toContain('He has the order number');
  });
});

/*
 * ONE MESSAGE, TWO LINES, ONE AREA (fix round 30, D-02-R29-07). Kevin wrote "Honestly 15 is just what I'd like, nobody set it. The weighbridge
 * printer jams and the clerk writes slips by hand, that's most of the wait." The read had one area for that message, the printer, whose words
 * the second sentence holds. The first sentence took the printer's summary by the message it was said in, so the board was handed two lines
 * that both meant the printer, and made two items of it.
 */
describe('a line never takes the area another line of its message holds by its own words', () => {
  const PRINTER = 'The weighbridge printer jams and the clerk writes slips by hand, that\'s most of the wait.';
  const kevins: any = {
    workUpdates: [
      { id: 'r1.workUpdates.0', words: 'Honestly 15 is just what I\'d like, nobody set it.', from: [3], saidIn: [3], whoMaySee: 'the people in this check-in' },
      { id: 'r1.workUpdates.1', words: PRINTER, from: [3], saidIn: [3], whoMaySee: 'the people in this check-in' },
    ],
    areas: [{ item: 'The weighbridge printer jams and forces the gate clerk to write slips by hand, causing most of the 20-minute gate turnaround wait.', words: PRINTER, from: [3] }],
    messages: [{ n: 3, turnId: 't3', where: 'check-in', at: null }],
  };
  const lines = theRecordLinesIn(kevins, () => true);
  it('the printer is one line\'s meaning, and the target remark keeps its own words with no borrowed meaning', () => {
    expect(lines.filter((l) => /weighbridge printer/.test(l.summary ?? ''))).toHaveLength(1);
    expect(lines.find((l) => l.text.startsWith('The weighbridge printer'))!.summary).toContain('weighbridge printer');
    expect(lines.find((l) => l.text.startsWith('Honestly 15'))?.summary ?? null).toBeNull();
  });
});
