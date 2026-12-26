import { whatNeedsYouSaidOnce, type TheOutstanding } from './what-needs-you-said-once';
import { whatABoardPutsOnToday } from './what-a-board-puts-on-today';
import { BoardService } from '../board/board.service';
import { onlyTheRisksThatHold, everythingARiskIsAbout, whatTheRiskWriterReads } from '../board/the-risk-writer';
import { whatTheReportLeavesOpenOnNoItem, withTheirIds } from '../reports/what-the-report-leaves-open';

/**
 * A RISK, THE REPORT'S LINE AND A WAIT ABOUT ONE THING ARE SAID ONCE (20-day fix plan 13, Q7: D-08-R12-02, D-12-R12-03).
 *
 * Amani's What needs you said Otieno's booking number three times: the risk on the back cover pages, the report's difference about the
 * map ("The next step is for you to get the booking number and Instagram handle by Monday 18 January 2027."), and Otieno's wait. Lilian's
 * said the training count twice (the risk on Training and the report's four or eight attendants) and Peter's checklists twice (his wait
 * and the report's line still open about it). The report's differences, and its open lines on no item, were about no record, so the one
 * list could not see they were the same thing as the risk.
 *
 * Played from the bed's own rows (gw_sweep_twentyday, read on 20 December 2026): the risks as kept on R9-08
 * (8aae16aa-69a0-4774-89c9-0e4c7fa976b9) and S3-12 (def19714-cbda-410f-a3ea-a87579ebfbf4), their waits, and each report's stored
 * divergences and stillOpen. The model's reading is played by a stand-in that links what it is given, by id; the rest is the product's
 * own code: the reading the writer is handed, what it keeps, how the board serves the report's lines, and Today's one list.
 *
 * Changed 24 December 2026 (the 21 December demo run, E): the report's stored still-open lines are read by nobody now (what is still open
 * is the account's), so only the differences are handed to the writer and served on the board. The stored reports keep their old lines
 * here on purpose, to show they reach nobody.
 */
const R908_REPORT = {
  "divergences": [
    {
      "topic": "",
      "atStake": "If this holds, activities pages miss Wednesday 20 January 2027 and 10 text pages miss Friday 29 January 2027.",
      "evidence": [
        "Participant A set Wednesday 20 January 2027 while Halima offered Participant B late January."
      ],
      "positions": [
        {
          "view": "Participant A set Wednesday 20 January 2027 for activities pages.",
          "participantLabel": "Participant A"
        },
        {
          "view": "Participant B awaited dhow trip prices and sunset tour times.",
          "participantLabel": "Participant B"
        }
      ],
      "settledBy": "The next step is for the initiator to get dhow trip prices and sunset tour times by Wednesday 20 January 2027."
    },
    {
      "topic": "",
      "atStake": "If this holds, the map slips 6 days to Tuesday 26 January 2027.",
      "evidence": [
        "Participant A set Wednesday 20 January 2027 while Participant D projected Tuesday 26 January 2027."
      ],
      "positions": [
        {
          "view": "Participant A set Wednesday 20 January 2027 for the map page.",
          "participantLabel": "Participant A"
        },
        {
          "view": "Participant D projected Tuesday 26 January 2027 once Halima sent contacts.",
          "participantLabel": "Participant D"
        }
      ],
      "settledBy": "The next step is for the initiator to get the booking number and Instagram handle by Monday 18 January 2027."
    }
  ],
  "stillOpen": [
    {
      "says": "Rooftop and dining pages need guesthouse rooftop photos.",
      "about": "afa17e85-3255-4bda-afe8-79f0a9549c09",
      "settledBy": "The next step is for the initiator to get rooftop photos by Monday 1 February 2027.",
      "needsTheLead": true
    },
    {
      "says": "The dining page needs the new guesthouse menu.",
      "about": "1840d92f-61d5-42a3-9124-8437f17bded2",
      "settledBy": "The next step is for the initiator to get the menu by Wednesday 20 January 2027.",
      "needsTheLead": true
    },
    {
      "says": "Beach and dhow pages need Baraka's sunset reshoot.",
      "about": "be39d65a-854d-4dda-8481-48de203926b6",
      "needsTheLead": true
    },
    {
      "says": "The back cover needs Halima's booking number and Instagram handle.",
      "about": "549cc22c-86dd-4f0a-8221-0ff74245d699",
      "settledBy": "The next step is for the initiator to get both by Monday 18 January 2027.",
      "needsTheLead": true
    },
    {
      "says": "The rates insert needs 2027 room rates, child policy, and deposit terms, while directions need a jetty sign photo.",
      "settledBy": "The next step is for the initiator to get rates and a jetty sign photo by Friday 22 January 2027.",
      "needsTheLead": true
    }
  ]
};
const S312_REPORT = {
  "divergences": [
    {
      "topic": "",
      "atStake": "If this holds, the handover of the four Chemka water kiosks targeted for the week of Monday 25 January could stall over whether four or eight trained attendants are required and whether banking training must finish first.",
      "evidence": [
        "Participant B attached the signed attendance register for the kiosk attendant training from Saturday 16 January showing four attendants from Chemka 1 through Chemka 4 completed cash book practice and Chairperson Kiprotich Ruto scheduled the banking session for Saturday 23 January."
      ],
      "positions": [
        {
          "view": "Participant A reported that kiosk attendant training had already concluded on the previous Friday with eight attendants trained.",
          "participantLabel": "Participant A"
        },
        {
          "view": "Participant B reported that four attendants, one per kiosk, attended cash book practice at Chemka Primary on Saturday 16 January and still have a follow-up banking session on Saturday 23 January.",
          "participantLabel": "Participant B"
        }
      ],
      "settledBy": "The next step is for the initiator to confirm with Participant A and Participant B by Wednesday 20 January whether four or eight attendants are required and whether the Saturday 23 January banking session completes training for handover."
    },
    {
      "topic": "",
      "atStake": "If this holds, the handover papers for the four Chemka water kiosks could be delayed during the week of Monday 25 January because the inspection checklists and the bank mandate name different committee secretaries.",
      "evidence": [
        "Participant A attached the stamped handover inspection checklist for Chemka 1 and Chemka 3 from Tuesday 12 January and Wednesday 13 January carrying Joseph Kiprono's signature as committee secretary.",
        "Participant B attached the signed committee meeting minutes from Friday 15 January carrying Samuel Bett's signature as secretary alongside Chairman Kiprotich Ruto and treasurer Esther Kiptoo as bank signatories."
      ],
      "positions": [
        {
          "view": "Participant A reported that Joseph Kiprono witnessed and countersigned the handover inspection checklists for Chemka 1 and Chemka 3 as committee secretary.",
          "participantLabel": "Participant A"
        },
        {
          "view": "Participant B attached the signed minutes of the Friday 15 January committee meeting naming Samuel Bett as committee secretary and one of the three bank signatories.",
          "participantLabel": "Participant B"
        }
      ],
      "settledBy": "The next step is for the initiator to confirm with the Chemka Community Water Committee before Monday 25 January whether Joseph Kiprono or Samuel Bett holds the secretary role and update the affected handover paperwork."
    }
  ],
  "stillOpen": [
    {
      "says": "The kiosk float transfer form still requires a signature from the sub-county finance officer before Wednesday 20 January so the committee can receive its float.",
      "about": "da0bb53f-0ea9-4892-99e0-0ab39fc37b5b",
      "settledBy": "The next step is for the initiator to obtain the sub-county finance officer's signature on the kiosk float transfer form before Wednesday 20 January.",
      "needsTheLead": true
    },
    {
      "says": "Chemka 2 failed its handover inspection due to a leaking tap stand, and no date or technician has been named to repair and re-inspect the kiosk before Monday 25 January.",
      "about": "1238b6c1-16ee-4da3-9156-e15df1ee6fe6",
      "settledBy": "The next step is for Participant A to arrange the tap stand repair and re-inspection at Chemka 2 before Monday 25 January.",
      "needsTheLead": false
    },
    {
      "says": "Chemka 4 still needs its initial handover inspection, and no inspection date has been set ahead of Monday 25 January.",
      "about": "31990036-c4ad-40c7-8b3b-ed4b5d603a29",
      "settledBy": "The next step is for Participant A to schedule and complete the handover inspection for Chemka 4 before Monday 25 January.",
      "needsTheLead": false
    },
    {
      "says": "The follow-up banking session for the four kiosk attendants at Chemka Primary is still scheduled for Saturday 23 January.",
      "about": "5a2cefdc-9261-47b9-9393-d18652519f95",
      "settledBy": "The next step is for Participant B to run the follow-up banking session for the four kiosk attendants on Saturday 23 January and attach the signed register.",
      "needsTheLead": false
    },
    {
      "says": "Participant A asked on Saturday 16 January for confirmation that the signed inspection checklists for Chemka 1 and Chemka 3 reached the initiator, and that confirmation is still pending.",
      "settledBy": "The next step is for the initiator to confirm to Participant A that the signed inspection checklists for Chemka 1 and Chemka 3 have arrived.",
      "needsTheLead": true
    },
    {
      "says": "Zero of the four Chemka water kiosks have been handed over yet, and no firm handover day during the week of Monday 25 January has been confirmed.",
      "settledBy": "The next step is for the initiator to set a firm handover day during the week of Monday 25 January once Chemka 2 is repaired, Chemka 4 is inspected, and the Saturday 23 January banking session finishes.",
      "needsTheLead": true
    },
    {
      "says": "Participant A worked from an earlier status saying the committee bank account was unopened, even though the stamped letter from Cooperative Bank Kabarnet Branch confirms the account opened on Wednesday 13 January.",
      "about": "670523bd-1b15-4d91-a665-b1ce7305a1cf",
      "settledBy": "The next step is for Participant A to review the stamped Cooperative Bank confirmation letter attached by Participant B so both work from the opened account status.",
      "needsTheLead": false
    }
  ]
};

const AMANI = 'p-amani';
const LILIAN = 'p-lilian';

/** What the board serves as decisions, from the stored report and the waits, through the board's own door (ids stamped as it stamps them). */
function theDecisionsServed(report: any, waits: any[], lead: string) {
  const stamped = withTheirIds(report);
  const svc = BoardService.prototype as any;
  return svc.deriveDecisions.call({}, stamped.divergences, waits, (id: string) => ({ 'p-otieno': 'Otieno Barasa', 'p-peter': 'Peter Langat', 'p-faith': 'Faith Achieng' } as any)[id] ?? null, [], () => undefined, { meId: lead, leadId: lead, mayRead: () => true });
}

/** The list Today serves the lead: the risks from the store first, then the board's rows. */
function todayFor(groundId: string, board: any, risks: { text: string; itemId: string; risk: any }[]): string[] {
  const outstanding: TheOutstanding = {
    needsYou: risks.map((r) => r.text), overdueOnYourTeam: [], risks: [],
    about: { needsYou: risks.map((r) => ({ kind: 'risk', ids: everythingARiskIsAbout(r.itemId, r.risk), groundId } as any)), overdueOnYourTeam: [], risks: [] },
  };
  const needs = whatABoardPutsOnToday(board, { id: groundId, organizationId: 'org' }, false);
  return whatNeedsYouSaidOnce({ organizationId: 'org', first: [], needs, outstanding, forTheLead: null }).map((n) => n.title);
}

describe('R9-08: the booking number is said once on Amani\'s What needs you', () => {
  const BOTH_PAGES = '549cc22c-86dd-4f0a-8221-0ff74245d699';
  const MAP = '1d8dad62-6a09-4133-85b8-b361c9c78161';
  const OTIENO_WAITS = '11f57581-9eb1-40eb-8a94-f6cab684ed19';
  const RISK = 'The back cover contact block is blank, so both pages, including the map page, will miss Tuesday 26 January unless you get the new booking number and Instagram handle from Shela Dunes Guesthouse by Monday 18 January. Messages from the rest of the team are going unanswered at the guesthouse, so only you can get those details.';
  const WAITS = [{ id: OTIENO_WAITS, status: 'BLOCKING', fromParticipantId: 'p-otieno', onParticipantId: AMANI, onLabel: null, what: "the new booking number and the guesthouse's Instagram handle from Halima" }];

  it('the writer is handed the report\'s difference about the map with its id, and keeps the link the model gives', async () => {
    const open = whatTheReportLeavesOpenOnNoItem(R908_REPORT);
    const map = open.find((o) => /booking number/.test(o.says))!;
    expect(map.id).toMatch(/^report-[0-9a-f]{12}$/);
    /* The report's stored still-open lines are not handed over, with an item or without one: only its differences are. */
    expect(open.some((o) => /rates insert needs 2027 room rates|back cover needs/.test(o.says))).toBe(false);

    const db: any = {
      ground: { findUnique: async () => ({ id: 'g', label: 'R9-08 Shela Dunes brochure', organizationId: 'org', initiatorId: 'u-amani', participants: [{ id: AMANI, userId: 'u-amani', user: { firstName: 'Amani' } }, { id: 'p-otieno', userId: 'u-otieno', user: { firstName: 'Otieno' } }] }) },
      workItem: { findMany: async () => [{ id: BOTH_PAGES, kind: 'milestone', name: 'both pages', stage: 'At risk', fields: {} }, { id: MAP, kind: 'milestone', name: 'map', stage: 'Started', fields: {} }] },
      groundDependency: { findMany: async () => WAITS },
      report: { findUnique: async () => R908_REPORT },
    };
    const reading = await whatTheRiskWriterReads({ prisma: db, anthropic: null, history: async () => null }, 'g', new Date('2027-01-17T01:00:00Z'));
    expect(reading!.content).toContain(`[${map.id}] If this holds, the map slips 6 days to Tuesday 26 January 2027. The next step is for the initiator to get the booking number and Instagram handle by Monday 18 January 2027.`);
    expect(reading!.differenceIds!.has(map.id)).toBe(true);

    const kept = onlyTheRisksThatHold([{ item: BOTH_PAGES, also_items: [MAP], waits: [OTIENO_WAITS], differences: [map.id, 'report-madeup00000'], says_to_the_lead: RISK, latest_useful_date: '2027-01-18', rests_on: 'record', who_acts: 'lead' }], reading!, new Date('2027-01-17T01:00:00Z'));
    expect(kept.get(BOTH_PAGES)!.aboutDifferences).toEqual([map.id]);
  });

  it('Today and the board say the booking number once, in the risk\'s words', () => {
    const map = whatTheReportLeavesOpenOnNoItem(R908_REPORT).find((o) => /booking number/.test(o.says))!;
    const risk = { alsoOn: [MAP], aboutWaits: [OTIENO_WAITS], aboutDifferences: [map.id] };
    const board = {
      decisions: theDecisionsServed(R908_REPORT, WAITS, AMANI),
      leadActions: [{ id: `waiting-on-the-lead-${OTIENO_WAITS}`, says: "You need to get back to Otieno Barasa, who is waiting on you for the new booking number and the guesthouse's Instagram handle from Halima." }],
    };
    const list = todayFor('g-r908', board, [{ text: RISK, itemId: BOTH_PAGES, risk }]);
    console.log(`WHAT NEEDS AMANI ON R9-08\n${list.join('\n')}`);
    expect(list.filter((t) => /booking number/i.test(t))).toEqual([RISK]);
    /* The other difference, about the dhow prices, is still said: nothing here is about it. */
    expect(list.some((t) => /dhow trip prices/.test(t))).toBe(true);
  });

  it('without the link the model gives, the same rows are said three times: the link is what says it once', () => {
    const board = {
      decisions: theDecisionsServed(R908_REPORT, WAITS, AMANI),
      leadActions: [{ id: `waiting-on-the-lead-${OTIENO_WAITS}`, says: "You need to get back to Otieno Barasa, who is waiting on you for the new booking number and the guesthouse's Instagram handle from Halima." }],
    };
    const list = todayFor('g-r908', board, [{ text: RISK, itemId: BOTH_PAGES, risk: { alsoOn: [], aboutWaits: [], aboutDifferences: [] } }]);
    expect(list.filter((t) => /booking number/i.test(t)).length).toBe(3);
  });
});

describe('S3-12: the training count and Peter\'s checklists are said once on Lilian\'s What needs you', () => {
  const TRAINING = '5a2cefdc-9261-47b9-9393-d18652519f95';
  const CHEMKA_1 = 'c5d538d7-af6c-43a5-9822-a09b427bb39c';
  const CHEMKA_3 = 'd5a5f6e7-d15c-439c-8505-a927266be2cf';
  const PETER_WAITS = '94155670-2657-4060-a563-6b8b4cbd0742';
  const TRAINING_RISK = 'The kiosk attendant training is not finished until the follow-up banking session on Saturday 23 January, and you need to confirm whether four or eight attendants must be trained before the handover in the week of Monday 25 January.';
  const CHEMKA_RISK = 'You still need to confirm that the Chemka 1 and Chemka 3 checklists have arrived and are on file before the planned handover on Monday 25 January.';
  const WAITS = [{ id: PETER_WAITS, status: 'WAITING', fromParticipantId: 'p-peter', onParticipantId: LILIAN, onLabel: null, what: 'confirmation that the inspection checklists for Chemka 1 and Chemka 3 have arrived' }];

  it('says each once', () => {
    const open = whatTheReportLeavesOpenOnNoItem(S312_REPORT);
    const count = open.find((o) => /four or eight/.test(o.says))!;
    /* Its stored line about the checklists reaches nobody: Peter's wait is the one thing said. */
    expect(open.some((o) => /signed inspection checklists for Chemka 1 and Chemka 3 reached/.test(o.says))).toBe(false);
    const board = {
      decisions: theDecisionsServed(S312_REPORT, WAITS, LILIAN),
      leadActions: [{ id: `waiting-on-the-lead-${PETER_WAITS}`, says: 'You need to get back to Peter Langat, who is waiting on you for confirmation that the inspection checklists for Chemka 1 and Chemka 3 have arrived.' }],
    };
    const list = todayFor('g-s312', board, [
      { text: TRAINING_RISK, itemId: TRAINING, risk: { alsoOn: [], aboutWaits: [], aboutDifferences: [count.id] } },
      { text: CHEMKA_RISK, itemId: CHEMKA_1, risk: { alsoOn: [CHEMKA_3], aboutWaits: [PETER_WAITS], aboutDifferences: [] } },
    ]);
    console.log(`WHAT NEEDS LILIAN ON S3-12\n${list.join('\n')}`);
    expect(list.filter((t) => /four or eight/i.test(t))).toEqual([TRAINING_RISK]);
    /* Changed 25 December 2026: "checklists" also matched the report's other difference, about who is the committee secretary (Joseph Kiprono
       signed the checklists, the minutes name Samuel Bett). That is a different thing for Lilian to settle, said since step 4 of the one-source
       plan (9564d77d5), and it stays. What is said once is the one thing: whether the checklists have arrived. */
    expect(list.filter((t) => /checklists (?:for Chemka 1 and Chemka 3 )?(?:have arrived|reached)/i.test(t))).toEqual([CHEMKA_RISK]);
    expect(list.filter((t) => /secretary/i.test(t))).toHaveLength(1);
  });
});
