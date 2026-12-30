/**
 * THE OTHER SUBJECTS A LEAD READS, AS FACTS (decision 109 item 3; spec section 13).
 *
 * "The shared picture for Sales team is ready" and "Sales team ran out of time" say that something happened and nothing about what. These say it
 * with what is known from the record: how many people checked in, and, to the lead only, who had not. Facts, never comparisons and never a
 * judgement of a person: a name is used only for somebody who had not checked in, which is what the lead already reads on her board.
 *
 * Everybody else who gets the same mail gets the count and no name. Nothing anybody said is in a subject.
 */
export interface WhereItStood { ofHowMany: number; answered: number; notYet: string[] }

/** When the shared picture is ready. The lead may be given the week's two facts first; everybody else, the count. */
export function theSharedPictureSubject(label: string, s: WhereItStood | null, facts: string | null): string {
  return facts ? `Your report: ${facts}` : `Your report is ready: ${label}`;
}
