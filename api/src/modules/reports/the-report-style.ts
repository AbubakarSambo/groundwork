/**
 * HOW A REPORT IS WRITTEN, UNLESS SOMEBODY ASKED FOR ANOTHER WAY (Hafsah, 14 December 2026; D-045).
 *
 * Every report a client generates in the product reads the same way by default: the answer first, the reasons after it, then the
 * evidence; a short summary of where things stand, what went wrong and what to do; every heading and every table title a full sentence
 * that says its point; points that neither overlap nor leave anything out; every claim on the record, with who said it, when and the
 * proof; and next steps with an owner and a date. Short and concrete.
 *
 * ONE SOURCE. This is the only place the style is said. Every prompt that writes a report reads it by including it in its own words,
 * so the stored PromptVersion of each one carries it and a report's `promptVersionId` proves it ran:
 *   - `report_synthesis` (the check-in report, which is also the team picture the lead reads), REPORT_SYNTHESIS in prompt-library;
 *   - `the_judgement_room` and `the_judgement_population` (the lead's judgement over a check-in: what to do next), in
 *     the-judgement-over-the-answers;
 *   - `reports.on-request.write-a-section` and `reports.on-request.frame-the-report` (a report asked for in Ask, including a document such
 *     as an annual report drafted from the record), in reports-on-request/writing-the-report; the outline reads only who decides, and so
 *     does Ask's answer from the record ("give me a one-paragraph update" is answered there, as a question), whose own shape is already
 *     the answer first with its evidence;
 *   - `year-end.write-the-narrative` (the year-end report), in year-end/the-year-end-narrative.
 *
 * "UNLESS OTHERWISE STATED" IS READ WHERE THE REQUEST ALREADY IS, not in a second place. A report asked for in Ask carries what the person
 * asked for and everything they added since (`asked`, with "They added" lines), and the documents they or their organisation gave are its
 * sources; the model reads those and follows a style, length, shape or template they set. A check-in's own setting for simpler words is
 * added after this, as before, and changes the words, not the order. Where a report's own instructions fix its sections, their order or
 * their headings (the check-in report's fields, placed by the-four-reports), those stay exactly as they are; this decides how what goes in
 * them is written.
 *
 * The name of the method is never said to anybody, and this text never names it.
 */
import { PLAIN_SENTENCES } from '../../common/plain-sentences';

/** Who decides how a report reads: the person who asked, or a template their organisation gave. Read by every report prompt, and alone by the outline and by Ask's answer from the record (whose own shape is already the answer first). */
export const WHO_DECIDES_HOW_A_REPORT_READS = `WHO DECIDES HOW IT READS. The person who asked decides. If what they asked for, or anything they said since, asks for a style, a length or a shape (for example "just give me bullet points", "a one-paragraph update" or "use our board paper format"), write it exactly that way, even where that means leaving out the usual parts or the usual shape. If a document they gave, or one their organisation gave Groundwork, is a template or set format for this kind of report, follow its sections, their order and their headings. Only when neither says anything is it written the usual way.`;

/** How a claim is said, from how it stands on the record. Rule 5 of the usual way, and read on its own by the writers that do not take the whole style (the picture behind the board's opening). */
export const A_CLAIM_STANDS_ON_THE_RECORD = `Every claim rests on the record: who said it, when, and what proof there is. A claim nobody has shown proof for is said as what that person said, never as a fact. A person's claim about their own work names them once: "Ana reports booking the slots" or "Ana says the slots are booked", never "Ana said Ana booked the slots". What somebody says another person said or did stays theirs: "Ana says Ben booked the slots", never "Ben booked the slots" or "Ana booked the slots". A heading or the title of a table is a claim too, and stands as the lines under it stand: "Ana says the slots are booked", never "The slots are booked", while only her word is behind it.`;

/** The usual way: how every report is written when nobody asked for another. */
export const THE_USUAL_WAY_A_REPORT_READS = `THE USUAL WAY A REPORT READS.
1. The answer comes first. Open with the conclusion and what the reader should do about it. The reasons come next, and the evidence for each reason after it.
2. The report starts with a short summary of a few sentences, in this order: where things stand, what has gone wrong or changed, and what should be done about it. Do not label the three parts.
3. Every heading you write is one full sentence that says the point of what is under it, for example "Collections fell behind because two county offices have not paid since October", never a topic name such as "Collections". The title of every table does the same: it says what the table shows, for example "Three of the five offices are below their target for the quarter", not what it lists. Each heading and title is a claim, said as rule 5 says.
4. Group the points so that no two say the same thing and nothing that matters is left out. Within a part, each point is said once. A part these instructions ask for is never left empty, or made thinner, because its point is also said in another part: fill every part as its own instructions say, with its own figures and evidence.
5. ${A_CLAIM_STANDS_ON_THE_RECORD}
6. It ends with what should happen next. Each step says who does it and by when. Give only steps the record supports, and only owners and dates the record names; where the record names no owner or no date, say so rather than invent one.
7. Keep it short and concrete. Leave out every sentence that does not tell the reader something they need.
Everything else you were told still holds: people's names, no labels on people, and nothing the record does not say.`;

/** The whole style, for every prompt that writes a report. Where that prompt fixes its own sections, order or headings, or forbids something here, the prompt wins. */
export const THE_REPORT_STYLE = `${WHO_DECIDES_HOW_A_REPORT_READS}

${THE_USUAL_WAY_A_REPORT_READS}

${PLAIN_SENTENCES}
Where the rest of these instructions fix the report's sections, their order or their headings, keep them exactly, and write what goes in them this way. Where the rest of these instructions say not to do something asked here, they win.`;
