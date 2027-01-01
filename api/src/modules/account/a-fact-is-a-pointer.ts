/**
 * THE ONE SENTENCE SHAPE EVERY WRITER WRITES, with nothing imported, so a prompt in the library can carry it (one-source plan, step 4;
 * account/the-facts-said.ts serves it to each reader and checks it).
 *
 * A sentence is what it says, whole, in the writer's own words, and the things it is about, by id. People read only the words. The ids are
 * how it is cut for each reader: it is served only to a reader who may read every thing it is about. The words say each fact as the record
 * says it, and one check logs a sentence the record contradicts or that says a fact about a thing it does not list.
 */
export const THE_FACTS = ['name', 'stands', 'due', 'files', 'detail', 'wait', 'person', 'said', 'count', 'round', 'answered', 'onTime', 'nextOpens', 'lastMove'] as const;
export type AFact = (typeof THE_FACTS)[number];
/** `ref`: the id of an item, wait, person, file, line or target the sentence is about, or a key of the check-in's counts for 'count'. `label`: a detail's label. */
export type AFactPart = { fact: AFact; ref: string; label?: string };
/** One sentence: the things it is about, and what it says, which is all a person reads. */
export type ASaid = { about: AFactPart[]; says: string };
/** Kept before this shape: the writer's words with pointers among them. Still read, never written by a model. */
export type APart = { text: string } | AFactPart;
/** What is kept for people to read: sentences, or parts or a string kept before (served as they were). */
export type ASentenceKept = string | APart[] | ASaid[];

const WHERE_WORDS_DIFFER_AND_WHAT_IT_IS_ABOUT = 'where somebody\'s words differ from where the record says a thing stands now, say both. List in each sentence\'s about the id of every thing it says anything about: each item, wait, person, file or line.';
/** The one sentence every writer's prompt carries, beside the schema below. */
export const SAY_EACH_FACT_AS_THE_RECORD_DOES = `Say every fact as the record below says it, in the words of its \`said\` sentences; ${WHERE_WORDS_DIFFER_AND_WHAT_IT_IS_ABOUT}`;
/**
 * And as the report's writer is told it: what each fact is, never the record's words for it. Told to use those words, it was then refused for
 * eight of them in a row (said-in-its-own-words.ts), and 15 of 30 first drafts were asked for again (1 January 2027). How a fact is worded there
 * is SYNTHESIS_RULES' first rule.
 */
export const SAY_EACH_FACT_IN_A_REPORT = `Say every fact as the record below has it, worded as synthesis rule 1 says; ${WHERE_WORDS_DIFFER_AND_WHAT_IT_IS_ABOUT}`;

/** One sentence, as a model writes it. */
export const A_SENTENCE_SCHEMA = {
  type: 'object',
  properties: {
    about: {
      type: 'array',
      description: 'Every thing this sentence says anything about, each by its id. Empty only where it is about none of them.',
      items: {
        type: 'object',
        properties: {
          fact: { type: 'string', enum: [...THE_FACTS], description: 'What the sentence says of it: name, stands, due, files or detail for an item; wait for a wait; person for a person; said for a line; count for a figure of the check-in.' },
          ref: { type: 'string', description: 'The id of the item, wait, person, file or line, as the record gives it.' },
          label: { type: 'string', description: "For a detail, the detail's label." },
        },
        required: ['fact', 'ref'],
      },
    },
    says: { type: 'string', description: 'The whole sentence people read, in your own words, saying each fact as the record says it.' },
  },
  required: ['about', 'says'],
} as const;
/** A prose field a writer writes: its sentences, in order. */
export const SENTENCES_SCHEMA = { type: 'array', items: A_SENTENCE_SCHEMA } as const;
