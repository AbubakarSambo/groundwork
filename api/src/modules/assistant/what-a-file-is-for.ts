import { NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';

/**
 * WHAT A FILE IS FOR, DECIDED ONCE (WhatsApp test, 20 November 2026, C2, C3 and C4).
 *
 * A file sent on WhatsApp went wherever a check-in did: with one open it went on the check-in, with none it was refused ("There is no
 * check-in open to put that on. I will message you here when the next one opens; send it again then."), and in Ask it was refused again
 * ("Ask Msingi Foods reads words here. Write "back" first..."). So Peter's fuel receipt, captioned "fuel for nakuru trip pls refund", never
 * reached his spending request; Grace's leave policy, captioned "our leave policy, add for everyone", never reached the Desk; and Wairimu's
 * "use this in the report too" never reached her report.
 *
 * Now one decision says what a file is for, from what is waiting for it and what the person wrote with it:
 *   - a waiting request it belongs to: a receipt for their spending request, material for the report they asked for, a document for the
 *     Desk from an admin or a lead, or their open check-in;
 *   - what its caption (and, for a document, its words) says, read by the model against those places;
 *   - otherwise Ask asks plainly what it is for.
 * Each path is the one that already exists (the spending attachment, the report's material, the Desk, the check-in's documents), and
 * each is said back and done only on a yes, as Ask does. The report takes it at once only because the report asked for it.
 *
 * THE PAST IS KEPT AT ONCE (Halden round 3, group 9). Ebele's photo of the 2024 petition closure and her screenshot of Musa's escalation
 * waited behind "If you say yes, it goes on the Desk" and "What is it for?", and were never kept. Material about the office's past or
 * background now goes with the organisation's history, kept at once for who sent it, the leads and the admins. Only putting it on the Desk
 * for everyone is said back and waits for a yes.
 */

export const A_FILE_SENT_KIND = 'a_file_sent';

export type AFileIsFor = 'check-in' | 'receipt' | 'report' | 'desk' | 'history' | 'spending' | 'set-up' | 'stock' | 'pass-on' | 'ask' | 'unclear';

/** Where this file could go, for this person, now. Each is null or false where it cannot. */
export interface WhereAFileCouldGo {
  /** Their check-in open in this conversation, by its name, and what its work is (its brief), so a file about that work is placed there. */
  checkIn: { label: string; about?: string | null } | null;
  /**
   * With none open in this conversation, every check-in they are in or run, each with what its work is, so a letter about that work goes on
   * the one it is about (the 19 December demo run, F5.D4: Hajiya Fatima's forwarded hearing invitation, sent after her session had finished,
   * was offered only the history and asked "What is it for?"). The model says which; it is asked only when it cannot tell. Optional.
   */
  theirCheckIns?: AnotherCheckIn[];
  /** Their newest spending request still waiting with nothing attached: what it is, as a sentence's end ("KES 2,500 on fuel"). */
  receipt: { id: string; said: string } | null;
  /** The report they asked for is open (waiting for documents, or its outline sent) and can take material. */
  report: boolean;
  /** The Desk, for an admin or a lead: the organisation's name. */
  desk: { organisation: string } | null;
  /** Spending requests are on for them, so the file can start one. */
  spending: boolean;
  /**
   * The organisation's history, for anybody: material about the office's past or background is kept at once, read only by who sent it, the
   * leads and the admins (memory/the-organisations-history.ts; Halden round 3, group 9). Optional, so a caller that has none offers none.
   */
  history?: { organisation: string } | null;
  /**
   * They may set up check-ins (they run one, or are an admin): a plan or their priorities sent as a file are read into a set-up by talking, as
   * the same words pasted are (Hafsah's year-end plan, 11 December 2026: "send me your 2027 plan"). Optional, so a caller that has none offers none.
   */
  setUp?: boolean;
  /**
   * What Groundwork last asked them in a check-in set-up being talked through now ("Who should be in it?"). A file sent then is read beside that
   * question, so a plan that names the people answers it and the set-up goes on with it. Null when no set-up is being talked through.
   */
  settingUp?: string | null;
  /**
   * They keep the office stock list (its named keeper, or an admin): a stock sheet or a photo of the paper list is read into it (Halden
   * recording, issue 10: Comfort's sheet and photo were passed to the admins and kept as history). Optional, so a caller that has none offers none.
   */
  stock?: boolean;
  /**
   * None of their check-ins is running: what they send goes where their messages go, to who they report to or else the admins, named as
   * whoHasItSaid names them (the 21 December demo run: Tunde's IDEC application, sent while he was in no check-in, was asked "What is it for? It
   * can go with the history of Halden Abuja", the one place it was not for). Optional, so a caller that has none offers none.
   */
  passOn?: { to: string } | null;
}

/** One of their check-ins, by the id of the check-in itself, its name and its work. */
export interface AnotherCheckIn { groundId: string; label: string; about?: string | null }

/** Where a file goes, and when it goes on one of their check-ins that is not open, which one. */
export interface WhereAFileGoes { for: AFileIsFor; checkIn?: AnotherCheckIn }

/** The check-ins that are a place for it now: the one open in this conversation, or else theirs. */
const theCheckInsHere = (could: WhereAFileCouldGo): { label: string; about?: string | null }[] => (could.checkIn ? [could.checkIn] : could.theirCheckIns ?? []);

/** What arrived, as the sentence names it: "your photo", or the document's own name in quotation marks. */
export interface AFileThatArrived {
  fileName: string; named?: boolean; what?: string; caption?: string; words?: string;
  /**
   * The question waiting about it that their words answer, where they answer one (the 21 December demo run, F4.D5): Ngozi was asked what her
   * list of bills was for, with the history the one place offered, and her "Yes." was read alone, so it said nothing, the question was let go
   * and her yes was met as agreeing to nothing. Their words are read with the question they answer.
   */
  asked?: string;
}

export function theFile(f: AFileThatArrived): string {
  return f.named ? `“${f.fileName}”` : `your ${f.what ?? 'file'}`;
}

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** The places it could go, in the order a waiting request comes before anything else. */
export function thePlaces(could: WhereAFileCouldGo): AFileIsFor[] {
  const out: AFileIsFor[] = [];
  if (could.receipt) out.push('receipt');
  if (could.report) out.push('report');
  if (could.setUp) out.push('set-up');
  if (could.stock) out.push('stock');
  if (could.desk) out.push('desk');
  if (could.passOn) out.push('pass-on');
  if (could.history) out.push('history');
  if (theCheckInsHere(could).length) out.push('check-in');
  if (could.spending && !could.receipt) out.push('spending');
  return out;
}

/** Each place in words the person reads, for the model and for the question. */
function aPlaceSaid(p: AFileIsFor, could: WhereAFileCouldGo): string {
  switch (p) {
    case 'receipt': return `with your request to spend ${could.receipt!.said}`;
    case 'report': return 'in the report you asked for';
    case 'desk': return `on the Desk, for everyone at ${could.desk!.organisation}`;
    case 'set-up': return could.settingUp ? 'into the check-in you are setting up with me now' : 'into check-ins I set up from it';
    case 'stock': return 'into the office stock list';
    case 'history': return `with the history of ${could.history!.organisation}`;
    case 'pass-on': return `to ${could.passOn!.to}`;
    case 'check-in': return inAList(theCheckInsHere(could).map((c) => aCheckInSaid(c)));
    case 'spending': return 'with a new request to spend money';
    default: return '';
  }
}

const aCheckInSaid = (c: { label: string; about?: string | null }) => `on your check-in "${c.label}"${c.about ? `, which is about ${String(c.about).replace(/[.\s]+$/, '').slice(0, 300)}` : ''}`;

function inAList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

/**
 * Where nothing the person wrote is read (no caption, no words, or the model cannot say): a waiting request it can only belong to, else
 * the check-in it was sent in, else nothing.
 */
function withNothingToRead(places: AFileIsFor[], could: WhereAFileCouldGo): WhereAFileGoes {
  /* A set-up being talked through is what they were last asked about, so a file with nothing to say otherwise is for it. */
  if (could.settingUp && places.includes('set-up') && !could.checkIn) return { for: 'set-up' };
  const waiting = places.filter((p) => p === 'receipt' || p === 'report');
  if (waiting.length === 1 && !places.includes('check-in')) return { for: waiting[0] };
  /* In no check-in, with nothing waiting for it, it goes where their messages go, so a person reads it. */
  if (places.includes('pass-on') && waiting.length === 0) return { for: 'pass-on' };
  if (places.includes('check-in') && waiting.length === 0 && theCheckInsHere(could).length === 1) return could.checkIn ? { for: 'check-in' } : { for: 'check-in', checkIn: could.theirCheckIns![0] };
  return { for: 'unclear' };
}

type Extract = (system: string, messages: { role: 'user'; content: string }[], tool: any, opts?: any) => Promise<{ for?: string } | null>;

const THE_QUESTION_PROMPT = [
  'A person has sent a file to their workplace assistant. Say what the file is for, from the places it can go and what they wrote with it.',
  'Read what they mean, in any words: a receipt or a bill they want paid back or approved goes with a request to spend; a document for the whole organisation to use goes on the Desk; material about the office\'s past or background that is finished and needs nothing more, such as last year\'s reports, an old tracker, a handover note or a note written after something went wrong, goes with the history; material for the report they asked for goes in the report; a plan, a list of priorities or targets for the months ahead, such as their plan for next year, goes to set-up, so check-ins are set up from it; a contract, a grant or an agreement signed for new work goes to set-up too, even while a check-in is open, so its project is set up from it; a list or count of the office\'s supplies or stock as it is now, such as a stock sheet or a photo of the store room list, goes to stock; something about the work one of their check-ins is about goes on that check-in, however official it is and however long ago it was written, such as an inspection report, a delivery note, job cards, a count sheet, a letter or application still waiting for a reply, an invitation to something coming up, or a list of the things they follow, with what they wrote about it. Something about their own work, from somebody with none of their check-ins running, such as a letter, an application or anything still open, goes to pass-on, so the person it is passed to reads it. Anything still open, with a date, an amount or something still due, is work, not history. Where several check-ins are offered, choose the one whose work the file is about.',
  'When their words ask the assistant itself to do something with the file that no other place offered does, such as setting the organisation\'s direction or its goals from a strategy, choose ask. Words that only say what the file is, or tell how work stands, never ask for anything.',
  'While they are setting up a check-in with the assistant, a file that says who does what, the work, its dates or its targets answers what they were asked, and goes to set-up, even with no words of theirs. It goes anywhere else only when their words or the file itself are plainly about something else.',
  'When their words say where to keep it, such as in the history, that is the place, even when they add who it is for or who may use it.',
  'Their words may answer a question about the file. Read them with that question. A yes to a question that offered one place means that place. A yes to a question that offered several places names none of them.',
  'Answer with one of the keys given, exactly. If what they wrote does not say, or it could be more than one, answer unclear.',
].join(' ');

/** The one decision. The model reads the caption (and a document's first words) against the places; nothing is guessed where it cannot say. */
export async function whatAFileIsFor(extract: Extract | undefined, could: WhereAFileCouldGo, f: AFileThatArrived): Promise<AFileIsFor> {
  return (await whereAFileGoes(extract, could, f)).for;
}

/**
 * The same decision, with which of their check-ins when it goes on one that is not open. Each of those is its own key ("check-in 2"), so the
 * model says which from the file and the work of each.
 */
export async function whereAFileGoes(extract: Extract | undefined, could: WhereAFileCouldGo, f: AFileThatArrived): Promise<WhereAFileGoes> {
  const places = thePlaces(could);
  if (!places.length) return { for: 'unclear' };
  const caption = (f.caption ?? '').trim();
  const words = (f.words ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200);
  if ((!caption && !words) || typeof extract !== 'function') return withNothingToRead(places, could);
  const theirs = could.checkIn ? [] : could.theirCheckIns ?? [];
  const offered = places.flatMap((p) => (p === 'check-in' && theirs.length ? theirs.map((c, i) => ({ key: `check-in ${i + 1}`, said: aCheckInSaid(c) })) : [{ key: p as string, said: aPlaceSaid(p, could) }]));
  /*
   * WORDS THAT ASK FOR SOMETHING GO TO ASK, WITH THE FILE (Busara demo, B8.1). A chief executive in no check-in sent the strategy with "Please set
   * our direction for the year from it." and it was passed on to an admin, because a file could only be put somewhere. It is never one of the
   * places a file is put, so it is offered only where they wrote something, and never named in "What is it for?".
   */
  if (caption) offered.push({ key: 'ask', said: 'nowhere, because their words ask you to do something with it that none of the other places does' });
  const keys = [...offered.map((o) => o.key), 'unclear'];
  const read = await extract(
    THE_QUESTION_PROMPT,
    [{ role: 'user', content: [
      `The places it can go: ${offered.map((o) => `${o.key} (${o.said})`).join('; ')}.`,
      ...(could.settingUp ? [`They are setting up a check-in with the assistant now, and it last asked them: "${could.settingUp.replace(/\s+/g, ' ').trim().slice(0, 600)}"`] : []),
      f.asked?.trim() ? `The question they were asked about it: "${f.asked.replace(/\s+/g, ' ').trim().slice(0, 600)}"\nWhat they answered: ${caption ? `"${caption}"` : 'nothing'}.` : `What they wrote with it: ${caption ? `"${caption}"` : 'nothing'}.`,
      words ? `The file begins: "${words}"` : `It is a ${f.what ?? 'file'} with no words that can be read.`,
    ].join('\n') }],
    { name: 'what_the_file_is_for', description: 'Where the file goes', input_schema: { type: 'object', properties: { for: { type: 'string', enum: keys } }, required: ['for'] } },
    /* A person waits on this, so it never queues behind background work (a-person-never-waits-behind-a-report.ts). Tunde's application PDF
       waited 40 seconds here behind ten board readings before it was even opened (the 21 December demo run, F1.9). */
    { thinkingBudget: 128, anAnswer: true },
  ).catch(() => null);
  const said = String(read?.for ?? '').trim();
  const one = /^check-in (\d+)$/.exec(said);
  if (one && theirs[Number(one[1]) - 1]) return { for: 'check-in', checkIn: theirs[Number(one[1]) - 1] };
  if (keys.includes(said) && said !== 'unclear') return { for: said as AFileIsFor };
  /* The model could not say: the one place it can only belong to, which is the check-in they are in when nothing else waits. Asking "what
     is it for?" there moved Patience's receipt, and every file after it, into Ask for the quarter (Halden quarter test, 27 November 2026). */
  return withNothingToRead(places, could);
}

/** "Shall I attach your photo to your request to spend KES 2,500 on fuel?" */
export const SHALL_I_ATTACH = (f: AFileThatArrived, said: string) => `Shall I attach ${theFile(f)} to your request to spend ${said}?`;
/** "I attached your photo to your request, so Wairimu can read it with the request." (the shape of aFileWentWithTheRequest, for a photo too). */
export const ATTACHED = (f: AFileThatArrived, approverFirstName: string | null) => `I attached ${theFile(f)} to your request, so ${approverFirstName ?? 'whoever decides'} can read it with the request.`;
export const NOT_ATTACHED = (f: AFileThatArrived) => `All right. I have not attached ${theFile(f)} to anything.`;

/** Whether nothing of theirs can take a file now: no check-in running and nothing waiting for one. */
export const nothingItCanGoWith = (could: WhereAFileCouldGo): boolean => !thePlaces(could).some((p) => p !== 'check-in' || !could.checkIn);

/** The plain question, when nothing says what it is for. */
export function whatIsItFor(f: AFileThatArrived, could: WhereAFileCouldGo): string {
  /* The check-in open here is where it goes by itself; their check-ins that are not open are places to name. */
  const places = thePlaces(could).filter((p) => p !== 'check-in' || !could.checkIn);
  /* The plain line for nothing to go with is said only when the model call fails (assistant.service, said-with-no-check-in-running.ts, R12-17). */
  if (!places.length) {
    return `I have ${theFile(f)}, but there is nothing it can go with yet. ${NOT_IN_A_RUNNING_CHECK_IN}, and nothing of yours is waiting for a file. Tell me what it is for, and I will tell you where it can go.`;
  }
  return `${cap(theFile(f))} is here. What is it for? It can go ${inAList(places.map((p) => aPlaceSaid(p, could)))}. Tell me which, in your own words.`;
}

/** Said when a file went on one of their check-ins from Ask; from the app, only they can see it until they say otherwise. */
export const ON_THEIR_CHECK_IN = (f: AFileThatArrived, label: string, onlyThem: boolean) => `${cap(theFile(f))} is on your check-in "${label}".${onlyThem ? ' Only you can see it until you say otherwise.' : ''}`;

/** Said in front of Ask's own reply, when the file waits for the request their caption starts. */
export const KEPT_FOR_THE_REQUEST = (f: AFileThatArrived) => `I have kept ${theFile(f)}, and it will go with your request to spend once you send it.`;
