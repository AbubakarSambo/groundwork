import { aScriptedMind, aTeamLoopWorld } from './a-world-for-the-team-loop';
import { runTheStandingInstructions, theAsksSheGaveSaid } from './standing-instructions';
import { TeamLoopService } from './team-loop.service';
import { grantADelegate } from '../outstanding/a-delegate-acts-for-a-principal';
import { theInstructionMadeSafe, INSTRUCTION_PROMPT, THE_TEAM_PROMPT_KEYS } from './the-team-mind';
import { THE_ASK_FOR_AN_UPDATE } from './the-team-words';
import { SEED_PROMPTS } from '../conversation/prompt-library';

/**
 * STANDING INSTRUCTIONS BY PLAIN WORDS (plan 11, 19 and 31). "Get everyone's updates and email me Friday." is recognised by the model, repeated back in
 * one sentence with who will be asked and when, acted on only on her yes, and then run on the job machinery from increment 3: restart-safe, the Friday
 * email to her sent once. The clock is the test's own, so days pass in a moment. Every text a person reads is printed.
 */
const at = (day: number, hhmm: string) => new Date(`2026-11-${String(day).padStart(2, '0')}T${hhmm}:00Z`);
/* What the team reads from her, as the model writes it to them (the-team-mind.ts, forThem). */
const FOR_THEM = 'Please send your update by Thursday evening.';
const COLLECT = { kind: 'collect_and_report' as const, reportWeekday: 5, forThem: FOR_THEM };

async function ebeleGivesIt(words = "Get everyone's updates and email me Friday.") {
  const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: COLLECT }), now: at(11, '10:00') });
  const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: words });
  return { x, back };
}

describe('a standing instruction is understood and repeated back before anything happens', () => {
  it('says in one sentence who will be asked and when, and asks nobody until she says yes', async () => {
    const { x, back } = await ebeleGivesIt();
    console.log(`WHAT EBELE READS\n${back}`);
    /* Changed in the Halden round 3, group 12 review: the ask quoted her raw words ("Ebele wrote “Get everyone's updates and email me Friday.”", where "me" is Ebele to Ibrahim), cut at 400 characters, while she was told "as you wrote them". The model now writes what each person reads from her (forThem), and those exact words are said back before her yes. */
    /* Said against the day it is (D-245M): it is Wednesday 11 November, so Thursday is tomorrow. */
    expect(back).toBe('Ebele, I understand. I will ask Amina and Ibrahim tomorrow morning, and email you what they send on Friday morning. Each of them will read this from you. “Please send your update by Thursday evening.” Shall I go ahead?');
    expect(back).not.toMatch(/email me|as you wrote them/);
    expect(x.w.sent).toHaveLength(0);
    expect(x.t.persistentJob.rows.filter((j: any) => j.kind.startsWith('standing:')).map((j: any) => j.state)).toEqual(['proposed']);
  });

  it('does nothing on a no, and nothing for anybody but her', async () => {
    const { x } = await ebeleGivesIt();
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'No' })).toBe('All right. I have not asked anybody anything.');
    expect(x.t.persistentJob.rows.find((j: any) => j.kind.startsWith('standing:')).state).toBe('stopped');
    const swept = await runTheStandingInstructions(x.prisma, (x.service as any).ports(), at(12, '09:30'));
    expect(swept).toEqual([]);
    expect(x.w.sent).toHaveLength(0);
  });

  it('is not read as an instruction when it is only a question, and nothing is made', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: null }), now: at(11, '10:00') });
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'What did the team say about the permit this week?' })).toBeNull();
    expect(x.t.persistentJob.rows.filter((j: any) => j.kind.startsWith('standing:'))).toHaveLength(0);
  });

  /* Release test 21 November, 81: "What can the team close this week" was read as an instruction and answered "nobody in your team has told me they are happy to hear from me yet". */
  it('a question asked of her register is not an instruction, even when the model would read it as one', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'handle_with_team', matter: 'what the team can close this week' } }), now: at(11, '10:00') });
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'What can the team close this week' })).toBeNull();
    expect(x.t.persistentJob.rows.filter((j: any) => j.kind.startsWith('standing:'))).toHaveLength(0);
  });

  it('with nobody to write to, she is told what is true of her record: nobody given, or nobody introduced yet', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'handle_with_team', matter: 'their recap' } }), now: at(11, '10:00') });
    const words = 'Write to my team now and ask each of them for their recap';
    for (const c of x.t.outreachContact.rows) c.state = 'proposed';
    const notYet = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: words });
    x.t.outreachContact.rows.length = 0;
    const nobody = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: words });
    console.log(`EBELE READS\n${notYet}\n${nobody}`);
    expect(notYet).toBe('Ebele, I would do that, but I have not been able to introduce myself to anybody in your team yet, so there is nobody I can write to. I will tell you as soon as I can.');
    expect(nobody).toBe('Ebele, I would do that, but you have not given me anybody in your team to write to yet. Send me their names with a phone number or an email address, and I will introduce myself to them first.');
    expect(`${notYet} ${nobody}`).not.toMatch(/happy to hear from me/);
  });

  /* D-229 (20-day run, day 02, retest 2): "Ask her now please, not Thursday. Yes go ahead." was said back again, and only a third yes wrote to Faith. */
  it('a change with a yes in the same message runs it changed, and the one person reads the ask itself', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'collect_and_report', matter: 'the payment page crash', who: ['Ibrahim'], reportWeekday: 5, forThem: 'Please send your update on the payment page crash by Friday morning.' } }), now: at(11, '10:00') });
    const mind = (x.service as any).mind;
    const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Please ask Ibrahim for a one-off update on the payment page crash, I need it by Friday morning.' });
    console.log(`EBELE READS\n${back}`);
    expect(back).toBe('Ebele, I understand. I will ask Ibrahim tomorrow morning, and email you what Ibrahim sends on Friday morning. Ibrahim will read this from you. “Please send your update on the payment page crash by Friday morning.” Shall I go ahead?');
    mind.readAnInstruction = async () => ({ kind: 'handle_with_team', today: true, reportWeekday: null, matter: 'the payment page crash', who: ['Ibrahim'], forThem: 'Please send your update on the payment page crash today.' });
    /* Read as the model reads it: a yes to the say-back with the change made, and not a yes to the one it changes. The say-back now says tomorrow morning, as it is Wednesday (D-245M). */
    mind.readAnAnswer = async ({ question }: { question: string }) => (/tomorrow morning/.test(question) ? 'other' : 'yes');
    const now = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Ask him now please, not Thursday. Yes go ahead.' });
    console.log(`EBELE READS AFTER "ASK HIM NOW ... YES GO AHEAD"\n${now}`);
    /* Changed 17 December 2026: one person is named, never "they". */
    expect(now).toBe('I have written to Ibrahim Sule now, and I will tell you when Ibrahim has answered.');
    const toIbrahim = x.w.sent.find((m: any) => /Ibrahim/.test(m.text))!;
    console.log(`WHAT IBRAHIM READS\n${toIbrahim.text}`);
    expect(toIbrahim.text).toMatch(/^Hello Ibrahim, Ebele asked me to give you this message today\. “Please send your update on the payment page crash today\.”/);
    expect(toIbrahim.text).not.toMatch(/collect the team's updates/);
  });

  /* D-184 follow-on: the person whose job is finance is proposed, and nothing goes before her yes. */
  it('a job she names is read again beside her people and their jobs, and the person whose job it is is said back for her yes', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'collect_and_report', matter: 'how finance is looking', who: ['finance'], reportWeekday: 5 } }), now: at(11, '10:00') });
    for (const r of (x.t.person?.rows ?? []) as any[]) if (/ibrahim/i.test(String(r.email ?? r.displayName ?? ''))) r.title = 'Finance officer';
    const seen: string[] = [];
    const mind = (x.service as any).mind;
    mind.readAnInstruction = async ({ text }: { text: string }) => { seen.push(text); return { kind: 'collect_and_report', reportWeekday: 5, matter: 'how finance is looking', who: /with their jobs/.test(text) ? ['Ibrahim Sule'] : ['finance'] }; };
    const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Ask finance every Friday how things are looking' });
    console.log(`EBELE READS\n${back}\nTHE SECOND READING WAS GIVEN\n${seen[1]}`);
    expect(seen[1]).toMatch(/- Ibrahim Sule/);
    expect(back).toMatch(/^Ebele, I understand\. I will ask Ibrahim for their updates/);
    expect(back).toMatch(/Shall I go ahead\?$/);
    expect(x.w.sent).toHaveLength(0);
  });

  /* D-184 (20-day run, day 02): "Ask finance every Friday" read "finance is not among the people in your team I can write to", a team named as a person. */
  it('a name or a team she gives that matches nobody on her list is asked about, never said to be a person who is not there', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'collect_and_report', matter: 'how finance is looking', who: ['finance'], reportWeekday: 5 } }), now: at(11, '10:00') });
    const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Ask finance every Friday how things are looking' });
    console.log(`EBELE READS\n${back}`);
    expect(back).toBe('Ebele, I would do that, but I cannot tell who you mean by “finance” among the people I can write to for you. Tell me the name of the person you mean. If they are not on your list yet, send me their phone number or email address too, and I will introduce myself first.');
  });

  it('reads it with no model at all, plainly, and still repeats it back', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind(), now: at(11, '10:00') });
    (x.service as any).mind = { ...aScriptedMind(), readAnInstruction: async () => null };
    const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: "Get everyone's updates and email me Friday." });
    /* Changed in the Halden round 3, group 12 review: the ask quoted her raw words ("Ebele wrote “Get everyone's updates and email me Friday.”", where "me" is Ebele to Ibrahim), cut at 400 characters, while she was told "as you wrote them". The model now writes what each person reads from her (forThem), and those exact words are said back before her yes. */
    /* With no model, nothing is written for them, so nothing is quoted: the plain ask goes. */
    expect(back).toBe('Ebele, I understand. I will ask Amina and Ibrahim for their updates tomorrow morning, and email you what they send on Friday morning. Shall I go ahead?');
  });
});

describe('what the team reads from her is written to them, said back word for word, and never her raw words (Halden round 3, group 12 review)', () => {
  it('the model writes it to them, with any bank number hidden, and the version that runs is these words', () => {
    const safe = theInstructionMadeSafe({ kind: 'handle_with_team', matter: 'the GP residence payment', forThem: 'Please confirm the GP residence payment to GTBank account 0123456789 today.' });
    console.log(`WHAT EACH OF THEM WOULD READ\n${safe?.forThem}`);
    expect(safe?.forThem).toMatch(/^Please confirm the GP residence payment to GTBank account /);
    expect(safe?.forThem).not.toMatch(/0123456789/);
    expect(theInstructionMadeSafe({ kind: 'none', forThem: 'Tell Musa to escalate.' })?.forThem).toBeUndefined();
    expect(INSTRUCTION_PROMPT).toMatch(/never write "I", "me" or "my" for her/);
    expect(INSTRUCTION_PROMPT).toMatch(/Leave out any bank or card number, and anything she says about one named person/);
    expect(SEED_PROMPTS.find((p) => p.key === THE_TEAM_PROMPT_KEYS.instruction)?.content).toBe(INSTRUCTION_PROMPT);
  });

  it('a long message for them is carried whole, never cut with "…"', () => {
    const long = `Please send your recap today. ${'Say what moved on each file and what is still waiting, with the document that shows it. '.repeat(6)}`.trim();
    const ask = THE_ASK_FOR_AN_UPDATE('Ibrahim', 'Ebele', null, { open: [], held: [], forThem: long });
    expect(ask).toContain(`asked me to give you this message. “${long}”`);
    expect(ask).not.toMatch(/…/);
  });
});

describe('a standing instruction is run on the clock, once, and survives a restart', () => {
  it('asks the team the morning before, and emails her on her day, from what they sent, with where each line came from', async () => {
    const { x } = await ebeleGivesIt();
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Yes' })).toBe('All right. Nobody has been asked yet. I will ask them on the day I said, and I will tell you if anything stops me.');
    const sweep = (when: Date, service: TeamLoopService = x.service) => runTheStandingInstructions(x.prisma, (service as any).ports(), when);
    /* The introductions went a week ago, so Thursday's ask is the first they hear for an update (a person asked in the last three days is not asked again: has-this-person-been-asked.ts). */
    for (const r of x.t.introductionDelivery.rows) { r.createdAt = at(1, '10:00'); r.lastTriedAt = at(1, '10:00'); }

    /* Wednesday: nothing yet. */
    expect(await sweep(at(11, '10:30'))).toEqual([]);
    expect(x.w.sent).toHaveLength(0);

    /* Thursday morning: both are asked, each by the channel they have, once. */
    expect((await sweep(at(12, '08:30'))).join()).toMatch(/asked 2 for 2026-11-13/);
    expect(await sweep(at(12, '08:35'))).toEqual([]);
    const asks = x.w.sent.map((m) => [m.to, m.channel, m.kind]);
    /* Changed 21 November 2026 (Batch E, N1): Ibrahim has not written on WhatsApp in the last 24 hours, and the ask has no approved template, so it goes by email, as she was told. (This fake accepted any WhatsApp; the real gate refuses it, which is how 55 people told "WhatsApp" got an email in the Halden rerun.) */
    expect(asks).toEqual([['amina@example.com', 'email', 'routine'], ['ibrahim@example.com', 'email', 'routine']]);
    console.log(`WHAT IBRAHIM READS ON THURSDAY\n${x.w.sent[1].text}\n\nWHAT AMINA READS ON THURSDAY\n${x.w.sent[0].text}`);
    /* Changed in the Halden round 3, group 12 review: the ask quoted her raw words ("Ebele wrote “Get everyone's updates and email me Friday.”", where "me" is Ebele to Ibrahim), cut at 400 characters, while she was told "as you wrote them". The model now writes what each person reads from her (forThem), and those exact words are said back before her yes. */
    expect(x.w.sent[1].text).toBe("Hello Ibrahim, Ebele asked me to give you this message. “Please send your update by Thursday evening.” You can answer here, forward a document, or send a voice note.");
    expect(x.w.sent[1].text).not.toMatch(/email me|Ebele wrote/);

    /* Amina answers on Thursday afternoon; Ibrahim says nothing. */
    const mind = aScriptedMind({ readings: [['permit letter', { kind: 'update', commitments: [{ text: 'I will send the permit letter on Monday', whenSaid: 'on Monday' }] }]] });
    (x.service as any).mind = mind;
    await x.theyWrite('Amina Yusuf', { words: 'I will send the permit letter on Monday.', at: at(12, '14:00') });

    /* Friday before eight: not yet. After eight, and six hours after the ask: the one email. */
    expect(await sweep(at(13, '06:30'))).toEqual([]);
    const sentBefore = x.w.sent.length;
    expect((await sweep(at(13, '07:30'))).join()).toMatch(/emailed her for 2026-11-13/);
    const mail = x.w.sent.slice(sentBefore);
    expect(mail).toHaveLength(1);
    expect(mail[0]).toMatchObject({ to: 'ebeledagogo@example.com', subject: 'What your team has told me' });
    console.log(`THE EMAIL EBELE READS ON FRIDAY\n${mail[0].text}`);
    expect(mail[0].text).toBe([
      'Ebele, here is what your team has told me since I asked on 12 November for 13 November.',
      'Amina said they will send the permit letter on Monday, in a message on 12 November.',
      'I have had no new message from Ibrahim since I asked.',
      'Everything above comes from what they sent me.',
    ].join('\n\n'));

    /* Run again, and after a restart (a fresh service over the same record): nothing is sent twice. */
    expect(await sweep(at(13, '07:45'))).toEqual([]);
    const restarted = new TeamLoopService(x.prisma, (x.service as any).email, (x.service as any).whatsapp, aScriptedMind(), undefined, undefined);
    expect(await sweep(at(13, '09:00'), restarted)).toEqual([]);
    expect(x.w.sent.filter((m) => m.to === 'ebeledagogo@example.com' && m.subject === 'What your team has told me')).toHaveLength(1);
    expect(x.t.persistentJob.rows.find((j: any) => j.kind.startsWith('standing:')).details.lastReport).toBe('2026-11-13');

    /* The next cycle begins the next Thursday, on its own. */
    expect((await sweep(at(19, '08:30'))).join()).toMatch(/asked 2 for 2026-11-20/);
  });

  it('holds the email while she has asked for quiet, and sends it when she says carry on, saying which day it was for', async () => {
    const { x } = await ebeleGivesIt();
    await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Yes' });
    const sweep = (when: Date) => runTheStandingInstructions(x.prisma, (x.service as any).ports(), when);
    await sweep(at(12, '08:30'));
    await x.says('u-ebele', 'Stop');
    expect(await sweep(at(13, '08:30'))).toEqual([]);
    expect(x.w.sent.filter((m) => m.to === 'ebeledagogo@example.com' && m.subject === 'What your team has told me')).toHaveLength(0);
    await x.says('u-ebele', 'Carry on');
    expect((await sweep(at(14, '09:00'))).join()).toMatch(/emailed her for 2026-11-13/);
    expect(x.w.sent.find((m) => m.subject === 'What your team has told me')!.text).toMatch(/^Ebele, here is what your team has told me since I asked on 12 November for 13 November\./);
  });

  it('only she can give one or say yes: somebody who acts for her is told so, and nothing starts', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: COLLECT }), now: at(11, '10:00') });
    await grantADelegate(x.prisma, { organizationId: 'org-1', principalUserId: 'u-ebele', delegateEmail: 'amina@example.com', delegateName: 'Amina Yusuf', via: 'admin' });
    const refused = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-amina', message: "Get everyone's updates and email me Friday." });
    expect(refused).toBe('Only Ebele can give me an instruction like that.');
    expect(x.t.persistentJob.rows.filter((j: any) => j.kind.startsWith('standing:'))).toHaveLength(0);
    await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: "Get everyone's updates and email me Friday." });
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-amina', message: 'Yes' })).toBe('Only Ebele can give me an instruction like that.');
    expect(x.t.persistentJob.rows.find((j: any) => j.kind.startsWith('standing:')).state).toBe('proposed');
  });
});

describe('"Handle this with the team and come back when ready"', () => {
  it('asks the team once, now, and comes back to her once when everybody has answered', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'handle_with_team', matter: 'the Kilele permit' } }), now: at(11, '10:00') });
    const back = await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Handle the Kilele permit with the team and come back when ready.' });
    console.log(`WHAT EBELE READS\n${back}`);
    /* Batch D, R5: the say-back names each person on her record, how they are reached and what is open with them, instead of first names only. */
    /* Changed 21 November 2026 (Batch E, N1 and N2): the say-back names people by how they are reached, in one form whatever the number of people. */
    /* Changed in the Halden round 3, group 12 review: the ask quoted her raw words ("Ebele wrote “Get everyone's updates and email me Friday.”", where "me" is Ebele to Ibrahim), cut at 400 characters, while she was told "as you wrote them". The model now writes what each person reads from her (forThem), and those exact words are said back before her yes. */
    expect(back).toBe('Ebele, I will write to 2 people on your record now, and ask each of them about the Kilele permit. I will write to Amina Yusuf and Ibrahim Sule by email. Nobody is asked for a document I already have. I will tell you as soon as they have answered, or after three days with whatever I have and who has not answered. Shall I go ahead?');
    /* Changed 16 December 2026 (D-214): the team is asked on her yes, and she reads who was really written to, never "Done" before anything went; the run then has nobody left to ask that day. */
    expect(await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Yes' })).toBe('I have written to Amina Yusuf and Ibrahim Sule now, and I will tell you when they have answered.');
    const sweep = (when: Date) => runTheStandingInstructions(x.prisma, (x.service as any).ports(), when);
    expect((await sweep(at(11, '10:05'))).join()).not.toMatch(/asked/);
    expect(x.w.sent[0].text).toMatch(/^Hello Amina, Ebele asked me to collect the team's updates on the Kilele permit\./);
    /* "Has Amina been asked yet?" is answered in Ask from the same record (D-214). */
    const forAsk = await theAsksSheGaveSaid(x.prisma, 'u-ebele');
    console.log(`WHAT ASK READS\n${forAsk}`);
    expect(forAsk).toBe('You asked for "the Kilele permit". Groundwork has written to Amina Yusuf and Ibrahim Sule.');
    (x.service as any).mind = aScriptedMind({ readings: [['permit', { kind: 'update', commitments: [{ text: 'I will bring the permit forms on Tuesday', whenSaid: 'on Tuesday' }] }]] });
    await x.theyWrite('Amina Yusuf', { words: 'I will bring the permit forms on Tuesday.', at: at(11, '12:00') });
    expect(await sweep(at(11, '13:00'))).toEqual([]);
    await x.theyWrite('Ibrahim Sule', { words: 'I will bring the permit forms on Wednesday.', at: at(11, '14:00') });
    (x.service as any).mind = aScriptedMind();
    expect((await sweep(at(11, '15:00'))).join()).toMatch(/told her/);
    const mail = x.w.sent.filter((m) => m.to === 'ebeledagogo@example.com');
    expect(mail).toHaveLength(1);
    expect(mail[0].subject).toBe('Where things stand on the Kilele permit');
    expect(mail[0].text).toMatch(/^Ebele, the team has answered about the Kilele permit\. Here is where things stand\./);
    console.log(`THE EMAIL EBELE READS\n${mail[0].text}`);
    expect(await sweep(at(12, '15:00'))).toEqual([]);
    expect(x.t.persistentJob.rows.find((j: any) => j.kind.startsWith('standing:')).state).toBe('done');
  });

  it('comes back after three days with who has not answered, rather than waiting for ever', async () => {
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'handle_with_team', matter: null } }), now: at(11, '10:00') });
    await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Handle this with the team and come back to me when ready.' });
    await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Yes' });
    const sweep = (when: Date) => runTheStandingInstructions(x.prisma, (x.service as any).ports(), when);
    await sweep(at(11, '10:05'));
    expect(await sweep(at(13, '10:00'))).toEqual([]);
    expect((await sweep(at(14, '10:06'))).join()).toMatch(/told her/);
    const mail = x.w.sent.find((m) => m.to === 'ebeledagogo@example.com')!;
    console.log(`THE EMAIL EBELE READS AFTER THREE DAYS\n${mail.text}`);
    expect(mail.text).toMatch(/^Ebele, not everybody has answered yet, but here is where things stand\./);
    expect(mail.text).toMatch(/I have had no new message from Amina and Ibrahim since I asked/);
  });
});
