import { RoleFunction, ROLE_MAPS } from './role-maps';

/**
 * THE ROLE THEY WERE GIVEN, MAPPED ONTO THE LIBRARY (Halden round 3, group 13, R100). THE ONE READ OF A PERSON'S FUNCTION.
 *
 * The role as described (the lead's words about the person, their own job title, and what they said they are responsible for) was
 * already right for everyone in Halden's office. What went wrong was reading a function from the words in their account instead: a
 * liaison officer who writes about invoices and filings read as FINANCE, an officer who files on a portal read as ENGINEERING. So the
 * model maps the described role onto the library's functions, and the account is read only when nobody described a role at all.
 *
 * READ WHOSE WORK IT IS. A manager whose account is full of a support queue is the manager of the person who runs it. CONFIDENT ONLY
 * WHEN IT IS OBVIOUS: only `clear` reaches the coaching floor; `probable` is kept and hedged. And somebody who runs their own business (a
 * farmer, a trader, a rider) has no office function, so no map is read against them: they are "none".
 *
 * The prompt is in the code only. It is not read through PromptsService, so no version stored in the database can stand in for it.
 */

export type Certainty = 'clear' | 'probable' | 'cannot_tell';

export interface JobRead {
  fn: RoleFunction;
  confidence: number;
  basis: string;
}

/**
 * `clear` sits just above MIN_COACHING_CONFIDENCE and nowhere near certain. `probable` sits just
 * below it on purpose: the read is kept, the probes hedge, and the coach falls to the account
 * floor. `cannot_tell` is a correct answer and must stay cheap to give.
 */
export function howSureIsThat(certainty: string | null | undefined): number | null {
  switch (certainty) {
    case 'clear': return 0.6;
    case 'probable': return 0.45;
    default: return null;
  }
}

const EVERY_FUNCTION = Object.keys(ROLE_MAPS) as RoleFunction[];

/**
 * Turn what came back into a read, or nothing.
 *
 * A BASIS IS NOT OPTIONAL. Everywhere else in this product a read without its reason is refused,
 * because a reason is what lets a person disagree with it - and this one decides which yardstick
 * somebody is held to for the rest of the run. An unknown function is dropped rather than coerced:
 * a value nothing can render is worse than a null that everything already handles.
 */
export function theJobTheyDescribed(raw: {
  fn?: string | null;
  certainty?: string | null;
  basis?: string | null;
} | null): JobRead | null {
  if (!raw) return null;
  const fn = (raw.fn ?? '').trim().toUpperCase() as RoleFunction;
  if (!EVERY_FUNCTION.includes(fn)) return null;
  const confidence = howSureIsThat(raw.certainty);
  if (confidence == null) return null;
  const basis = (raw.basis ?? '').trim();
  if (!basis) return null;
  return { fn, confidence, basis: `Read from the role as described: ${basis}` };
}

export const WHAT_KIND_OF_WORK_PROMPT = `You are given how one person's role at work was described, and, only when no role was described, their own account of their work from their check-ins. Decide which of these kinds of work their role is.

The options, and nothing else:
${EVERY_FUNCTION.map((f) => `- ${f}: ${ROLE_MAPS[f].label}`).join('\n')}

THE ROLE AS DESCRIBED DECIDES. It was given by the person who set the check-in up and by the person themselves, and it says what they are answerable for. Map that role onto the option that fits what they are there to do. Never decide it from which words happen to appear in their account: a liaison officer who mentions invoices is not finance, and one who files on a web portal is not engineering. Read the account only when no role was described.

READ WHOSE WORK IT IS. Somebody who manages a support queue may be the manager of the person who runs it. The question is what THIS person does.

SOMEBODY WHO RUNS THEIR OWN BUSINESS (a farmer, a trader, a rider, a shop owner, a borrower with their own enterprise) has no office function. Answer cannot_tell for them.

HOW SURE YOU ARE IS PART OF THE ANSWER.
- "clear" means anybody reading the role would say the same thing without hesitating.
- "probable" means it leans that way and a reasonable person could read it differently.
- "cannot_tell" means it could be two or three of these equally, or none fits. This is a correct and common answer. Give it freely.

Say in one short sentence what kind of work the role is, in your own words. Never repeat the description itself, never quote anybody, and never characterise the person.

If you cannot tell, say cannot_tell. Being read against the wrong kind of work is worse than being read against none.`;

export const WHAT_KIND_OF_WORK_SCHEMA = {
  name: 'what_kind_of_work',
  description: 'The kind of work this person\'s role is, read from how the role was described, with how sure that is.',
  input_schema: {
    type: 'object',
    properties: {
      fn: {
        type: 'string',
        enum: EVERY_FUNCTION,
        description: 'The kind of work, or omit entirely when you cannot tell.',
      },
      certainty: { type: 'string', enum: ['clear', 'probable', 'cannot_tell'] },
      basis: { type: 'string', description: 'One short sentence, in your own words, saying what kind of work the role is.' },
    },
    required: ['certainty'],
  },
} as const;
