import type { StepRecord } from '../coaching/one-step-at-a-time';
import { inTheirOwnWords, theNextStepForThem } from '../patterns/the-next-step-for-each-pattern';
import { theIdOfAPatternAcrossTime, theNewestRecordOfEachPerson, type TheNewestRecordOfAPerson } from '../patterns/what-the-record-shows-the-lead';
import { became } from './build-the-files';
import type { AMemoryFile } from './the-memory-format';
import { theSectionsFor, type TheReader } from './who-reads-memory';

/**
 * THE FEW SAVED LINES A CHECK-IN IS GIVEN ABOUT THE PERSON IN IT (Hafsah, 31 December 2026: "the messaging uses it as context for the
 * check-in"). One block, the same on the web, WhatsApp and email and in both prompts, in place of the four that each said a part of it: the
 * questions from the record, the coaching step, the role to confirm and how they like to talk.
 *
 * EACH KIND COMES FROM ITS ONE OWNER. What to ask is layer 2's `toAskNextTime`; the step, with the one behaviour it rests on, is the coach's;
 * what earlier steps came to is the person's own file; what helps in work like theirs is the organisation's file.
 *
 * WHAT IS ONLY FOR THE LEAD NEVER GETS HERE. The files are read as the person, through the one rule for who reads a section, and only the
 * sections named below are taken. So how the lead's file says they work, the role as judged, the lead's private notes, and what the lead has
 * said about them are not in the prompt at all, rather than in it and marked not to be said. Pure, apart from `theirSavedLines`.
 */

/** The sections of the person's own file a check-in may use. What the lead has said about them is theirs to read on a page, and is not brought into the conversation. */
const FROM_THEIR_OWN_FILE = ['coaching'];
const FROM_THE_ORGANISATIONS = ['what-helps-in-each-role'];

/** The block stops taking questions here, so it stays a few lines. The first few always go in, since they are what is due and in the way. */
export const ABOUT_AS_LONG_AS_IT_GETS = 1900;
const ALWAYS_ASKED = 4;

export interface TheirSavedLines { earlierStep: string | null; helpsInTheirRole: string | null }

export async function theirSavedLines(prisma: any, who: { organizationId: string | null; groundId: string; participantId: string; roleKind: string | null }): Promise<TheirSavedLines> {
  const none: TheirSavedLines = { earlierStep: null, helpsInTheirRole: null };
  if (!who.organizationId || !prisma.memoryFile?.findFirst) return none;
  const newest = async (path: string): Promise<AMemoryFile | null> => (await prisma.memoryFile.findFirst({ where: { organizationId: who.organizationId, path }, orderBy: { version: 'desc' }, select: { path: true, kind: true, header: true, sections: true } })) ?? null;
  const [own, org] = [await newest(`person/${who.participantId}.md`), await newest('org.md')];
  return pickFromTheFiles(own, org, who);
}

/** The reader is the person and nobody else, whatever else they are: a lead in their own check-in, or an admin, gets no more here. */
export function pickFromTheFiles(own: AMemoryFile | null, org: AMemoryFile | null, who: { groundId: string; participantId: string; roleKind: string | null }): TheirSavedLines {
  const them: TheReader = { userId: '', organizationId: '', isAdmin: false, runs: new Set(), takesPartIn: new Map([[who.groundId, who.participantId]]) };
  const lines = (f: AMemoryFile | null, keys: string[]) => (f ? theSectionsFor(them, f).filter((s) => keys.includes(s.key)).flatMap((s) => s.statements) : []);
  /* A step that is finished has something they said about it; the step outstanding is the coach's to bring. */
  const finished = lines(own, FROM_THEIR_OWN_FILE).filter((s) => s.sure);
  return {
    earlierStep: finished[finished.length - 1]?.text ?? null,
    helpsInTheirRole: (who.roleKind && lines(org, FROM_THE_ORGANISATIONS).find((s) => s.roleKind === who.roleKind)?.text) || null,
  };
}

/**
 * WHAT CAME BACK AFTER A STEP WAS TRIED (31 December 2026). Grace said for the fifth check-in running that other people's requests took her
 * days, and nothing connected it: her step was finished, so the coach had nothing outstanding, and what kept happening dropped out with it.
 *
 * ONLY WHAT SHE SAID HERSELF reaches the prompt: her own words and days, the step the coach already put to her, what she said came of it, and
 * the next step for her. The sentence written for the lead (`saying`), what somebody else said against a claim, and a step that is the lead's to
 * decide are never read into it; one the lead marked wrong is left out.
 */
export interface WhatComesBack { times: number; inTheirWords: string; tried: string; whatCameOfIt: string; theySaid: string | null; next: string | null }

export async function whatKeepsComingBack(prisma: any, who: { participantId: string; sessionNumber: number }): Promise<WhatComesBack | null> {
  const [newest] = await theNewestRecordOfEachPerson(prisma, { participantIds: [who.participantId], upToSession: who.sessionNumber - 1 });
  const coach: any = newest ? await prisma.coachingState?.findUnique?.({ where: { participantId: who.participantId }, select: { history: true } }) : null;
  return whatCameBack(newest, Array.isArray(coach?.history) ? coach.history : []);
}

export function whatCameBack(newest: Pick<TheNewestRecordOfAPerson, 'participantId' | 'record' | 'marks'> | undefined, history: Partial<StepRecord>[]): WhatComesBack | null {
  /* The latest step first, so where two things came back it is the one last worked on. */
  for (const step of [...history].reverse()) {
    if (!step.outcome || !step.step || !step.pattern) continue;
    const p = newest?.record.patterns.find((x) => x.key === step.pattern && x.participantId === newest.participantId && x.kind !== 'strength');
    if (!p || newest!.marks[theIdOfAPatternAcrossTime(newest!.participantId, p.key)]?.mark === 'WRONG') continue;
    if (!p.instances.some((i) => i.sessionNumber > (step.givenAtSession ?? Infinity))) continue;
    return {
      times: new Set(p.instances.map((i) => i.checkInId)).size, inTheirWords: inTheirOwnWords(p), tried: step.step, whatCameOfIt: became(step.outcome),
      theySaid: step.said?.trim() || null, next: theNextStepForThem(p.key, history.map((h) => String(h.step ?? ''))),
    };
  }
  return null;
}

/** Said as facts of their own, with how it may be said to them: how often and when, never what they are like. A step still outstanding is the coach's, so no second one is given beside it. */
const comesBackSaid = (c: WhatComesBack, aStepIsOutstanding: boolean): string => [
  'WHAT KEEPS COMING BACK, FROM THEIR OWN CHECK-INS',
  `This came up in ${c.times} of their check-ins. ${c.inTheirWords}`,
  `What was tried was "${c.tried}" What came of it is that ${c.whatCameOfIt}.${c.theySaid ? ` They said "${c.theySaid}"` : ''}`,
  ...(c.next && !aStepIsOutstanding ? [`The next step for them is "${c.next}"`] : []),
  `When they say it again, tell them plainly that it has come up before, how many times and on which days, as something that happens in the work and never as what they are like.${c.next && !aStepIsOutstanding ? ' Then help with the next step, made to fit what they said today.' : ''}`,
].join('\n');

export interface WhatThereIs extends TheirSavedLines { comesBack?: WhatComesBack | null; questions: string[]; coaching: string; roleToConfirm: string; howTheyTalk: string }
export interface WhatMattersNow { block: string; carried: string[]; leftOut: number }

export function whatMattersForThemNow(w: WhatThereIs): WhatMattersNow {
  const rest: [string, string][] = ([
    ['coaching', w.coaching],
    ['what comes back', w.comesBack ? comesBackSaid(w.comesBack, !!w.coaching.trim()) : ''],
    ['earlier step', w.earlierStep && !w.comesBack ? `WHAT CAME OF THEIR LAST FINISHED STEP\n${w.earlierStep}` : ''],
    ['role tendency', w.helpsInTheirRole ? `WHAT HELPS IN WORK LIKE THEIRS, only if they bring up something it fits\n${w.helpsInTheirRole}` : ''],
    ['role to confirm', w.roleToConfirm],
    ['how they talk', w.howTheyTalk],
  ] as [string, string][]).map(([k, v]): [string, string] => [k, v.trim()]).filter(([, v]) => v);
  let room = ABOUT_AS_LONG_AS_IT_GETS - THE_QUESTIONS_SAID.length - rest.reduce((n, [, v]) => n + v.length + 2, 0);
  const questions: string[] = [];
  for (const q of w.questions) {
    room -= q.length + 3;
    if (questions.length >= ALWAYS_ASKED && room < 0) break;
    questions.push(q);
  }
  const parts: [string, string][] = [...(questions.length ? [['work', `${THE_QUESTIONS_SAID}\n${questions.map((q) => `- ${q}`).join('\n')}`] as [string, string]] : []), ...rest];
  return { block: parts.map(([, v]) => v).join('\n\n'), carried: parts.map(([k]) => k), leftOut: w.questions.length - questions.length };
}

const THE_QUESTIONS_SAID = `WHAT TO ASK THIS TIME, FROM WHAT THEY TOLD YOU BEFORE
Ask each one in your own words, as an ordinary question about the work, one at a time, where it fits. Leave out any already answered. If they say something was recorded wrong, take their correction and ask what shows it, the same way as any claim. Never say the record is missing something, never say they forgot or did not mention it, and never tell them they have a habit or a pattern.`;
