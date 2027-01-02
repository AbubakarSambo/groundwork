import { createHash } from 'crypto';

/**
 * A READING STARTED BEFORE IT IS KNOWN TO BE NEEDED (31 December 2026). A message on WhatsApp was read for which of their organisations or
 * check-ins it is for, and only then for what it is: seven to twelve seconds each, one after the other, before a word of the reply was
 * written. The second reading now starts beside the first.
 *
 * ONLY THE MODEL CALL IS STARTED. It writes nothing, sends nothing and decides nothing. The door reads the message as it always does, and
 * where it asks the model exactly what was asked ahead, word for word, it takes that answer. Where they moved to another check-in, or anything
 * said since changed what the reading is given, it asks something else, so what was started is never used, and is let go.
 */
type Engine = { extract?: (prompt: string, history: any[], tool: any, options?: any) => Promise<any> } | null | undefined;

export const KEPT_FOR_MS = 60_000;
/* Never the words themselves: only a mark that the same thing was asked. */
const whatWasAsked = (prompt: string, history: any[], tool: any) => createHash('sha256').update(JSON.stringify([prompt, history, tool?.name])).digest('hex');

export class ReadingsStartedAhead {
  private readonly started = new Map<string, Promise<any>>();

  /** The engine a reading is started with: its answer is kept for the door that asks the same. */
  toStart(engine: Engine): Engine {
    if (typeof engine?.extract !== 'function') return engine;
    return {
      extract: async (prompt, history, tool, options) => {
        const asked = whatWasAsked(prompt, history, tool);
        const already = this.started.get(asked);
        if (already) return already;
        const answer = Promise.resolve().then(() => engine.extract!(prompt, history, tool, options));
        /* One that failed is a failure to whoever asks for it, as it would have been had they asked themselves. Nobody may ever ask, so it is heard here too. */
        answer.catch(() => undefined);
        this.started.set(asked, answer);
        setTimeout(() => { if (this.started.get(asked) === answer) this.started.delete(asked); }, KEPT_FOR_MS).unref?.();
        return answer;
      },
    };
  }

  /** The engine a door reads with: what was asked ahead is taken, once; anything else is asked now. */
  toRead(engine: Engine): Engine {
    if (!this.started.size || typeof engine?.extract !== 'function') return engine;
    return {
      extract: (prompt, history, tool, options) => {
        const asked = whatWasAsked(prompt, history, tool);
        const ahead = this.started.get(asked);
        this.started.delete(asked);
        return ahead ?? engine.extract!(prompt, history, tool, options);
      },
    };
  }
}
