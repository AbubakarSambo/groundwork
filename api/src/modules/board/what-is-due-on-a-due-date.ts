/**
 * WHAT IS DUE ON AN ITEM'S DUE DATE (recording 18, F4.E1). The sugar bill's due date was the day the memo on it was due, and Ngozi read
 * that the bill "is due on Friday 8 January". The reading of a line gives what is due where it is not the item itself, and it is kept with
 * the day it is due for, so a day a later line moves never carries it. Every reader asks here.
 */
export const DUE_FOR = '_dueFor';

/** What is due on this day, where it is not the item itself ("the memo"), or null. */
export function theThingDue(fields: unknown, day: string | null | undefined): string | null {
  const kept = fields && typeof fields === 'object' ? (fields as Record<string, any>)[DUE_FOR] : null;
  return kept && day && kept.day === day && typeof kept.what === 'string' && kept.what.trim() ? kept.what.trim() : null;
}
