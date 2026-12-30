import { theRecordsPrompt, onlyRecordsTheLinesSay } from './the-kind-of-work';

/**
 * A TICKET, INCIDENT OR TASK KEEPS THE FIGURES ITS PEOPLE GAVE (pilot, tickets family). The support, operations and engineering boards
 * draw what people said in their own check-ins. The instruction to the model names the labels each board reads, only for its own kind
 * of work, and what a line gives under those labels is kept word for word, with nothing worked out.
 *
 * The instruction is read from the code by board.listener.ts (theRecordsPrompt); it is not a PromptVersion, so this file is the version
 * that runs.
 */
const LABELS: Record<string, string[]> = {
  'support desk': ['Where it stands', 'Queue', 'Cause', 'Seen before', 'Within a day', 'Reopened', 'Passed to engineering', 'Next step'],
  'distribution operations': ['Where it stands', 'Site', 'Type', 'Impact', 'Cause', 'Fix', 'Prevention', 'On time', 'Downtime', 'Next step'],
  'engineering release': ['Area', 'Done', 'Change', 'Test', 'Deploy', 'Blocked', 'Released', 'Next step'],
};

describe('the records prompt for the tickets family', () => {
  it.each(Object.entries(LABELS))('%s names the labels its board reads, and says to give only what the line says', (kind, labels) => {
    const p = theRecordsPrompt(kind as any);
    for (const l of labels) expect(p).toContain(l);
    expect(p).toContain('never a figure added up from several lines or worked out');
    expect(p).toContain('Leave out anything the line does not say.');
  });
  it('gives each kind only its own labels, and gives none to any other kind', () => {
    expect(theRecordsPrompt('support desk')).not.toContain('Downtime');
    expect(theRecordsPrompt('distribution operations')).not.toContain('Passed to engineering');
    expect(theRecordsPrompt('engineering release')).not.toContain('Queue');
    for (const k of ['sales team', 'sales org', 'asset loans', 'a law firm matter'] as const) {
      const p = theRecordsPrompt(k);
      expect(p).not.toContain('Prevention');
      expect(p).not.toContain('Passed to engineering');
      expect(p).not.toContain('Seen before');
    }
  });
});

describe('an incident line read into a record', () => {
  const lines = [{ id: 'l1', participantId: 'p-fatuma', text: 'Forklift 3 in Mombasa stopped again, 2.5 hours down and 14 orders late. New seals are not in stock.' }];
  it('keeps each detail as the line gave it, and no figure the line did not give', () => {
    const kept = onlyRecordsTheLinesSay('distribution operations', [
      { lineId: 'l1', kind: 'incident', name: 'Forklift 3', details: [{ label: 'Site', value: 'Mombasa' }, { label: 'Type', value: 'equipment' }, { label: 'Impact', value: '2.5 hours down and 14 orders late' }, { label: 'Prevention', value: 'new seals, not in stock' }] },
    ], lines, null, []);
    expect(kept).toHaveLength(1);
    expect(kept[0].fields).toEqual({ Site: 'Mombasa', Type: 'equipment', Impact: '2.5 hours down and 14 orders late', Prevention: 'new seals, not in stock' });
    expect(kept[0].ownerParticipantId).toBe('p-fatuma');
  });
});

/**
 * WHAT THE READER IS TOLD, SO NOTHING IS A SLOT FILLED (N2: D-03-R10-02, D-08-R11-06, D-08-R11-05). Ruth gave no fridge counts, and the
 * R4-03 incident read "The fridges working fine is 1." and "The fridges with a problem is 0.", labels made from what Patrick asked for.
 * R9-08 kept "Baraka" as a stakeholder and "sunset photos" as a milestone, and Kamau's request "by Wednesday" became the activities
 * pages' due day. This file is the version that runs (not a PromptVersion).
 */
describe('the records prompt reads people, requests and counts as they were said', () => {
  const p = theRecordsPrompt('distribution operations');
  const delivery = theRecordsPrompt('client delivery');
  it('keeps a detail only where a sentence says it, and never fills a label from what the check-in is for', () => {
    expect(p).toContain('A detail is only what a sentence of a line, or the document it was added with, says');
    expect(p).toContain('a count nobody gave is left out, never 0 or 1');
    expect(p).toContain('What the check-in is for tells you what the work is, never labels to fill.');
  });
  it('never makes a person, or something the work needs from somebody, an item', () => {
    expect(delivery).toContain('A PERSON IS NEVER A PIECE OF WORK.');
    expect(delivery).toContain('Nor is something a piece of work needs from somebody, such as photos, prices, a menu or a signature');
  });
  it('never takes the day of a request as the due day of the work it is for', () => {
    expect(delivery).toContain('is when that request is due, never the due date of the work it is for');
  });
  it('asks for an incident\'s fix, impact, cause and next step as whole sentences, and keeps a weekly figure out of the incidents', () => {
    expect(p).toContain('Fix (what was done, as one whole plain sentence)');
    expect(p).toContain('Next step (what happens next, as one whole plain sentence that says who does it');
    expect(p).toContain('An overtime bill, a weekly figure or a question to Groundwork is no incident');
  });
});

/**
 * ONE NEXT STEP FOR EVERY KIND, AND NO NAME THAT ONLY POINTS BACK (fix plan 12, P3: D-02-R12-01, D-08-R12-04). Every kind but the incidents
 * asked for the next step "in a few words", and a board put the incident's sentence in quote marks as the person's words. R9-08 kept
 * "Milestone 3, both pages" and the cold room "her report". This file is the version that runs (not a PromptVersion).
 */
describe('the records prompt asks for the next step one way, and never keeps a pointing-back phrase as a name', () => {
  it.each(['sales team', 'support desk', 'distribution operations', 'engineering release', 'a funded project', "an office's open items"] as const)('for %s', (kind) => {
    const p = theRecordsPrompt(kind as any);
    if (p.includes('Next step (')) expect(p).toContain('Next step (what happens next, as one whole plain sentence that says who does it');
    expect(p).not.toContain('in a few words)');
    expect(p).toContain('A name that only points back at things said before ("both pages", "the two pages", "her report", "it") names nothing');
  });
  it('asks what an office is asked to do as a whole sentence', () => {
    expect(theRecordsPrompt("an office's open items")).toContain('What is asked (what the office is asked to do, as one whole plain sentence');
  });
});

/* A stakeholder is the person's who deals with them (P3: D-08-R12-03: "Otieno Barasa keeps in touch with them", though Halima answers only Amani). */
describe('who keeps in touch with a stakeholder', () => {
  it('is whoever the lines say deals with them, never whoever named them last', () => {
    expect(theRecordsPrompt('client delivery')).toContain('A stakeholder is owned by the person the lines say deals with them, never by whoever named them last');
  });
});
