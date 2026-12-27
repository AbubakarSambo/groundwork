import { Bubble } from '@/components/gw/ui/Bubble'
import { WritingDots } from '@/components/gw/ui/GroundworkIsWriting'

/**
 * ONE QUESTION AT A TIME, FOR SOMEBODY WHO READS OR TYPES SLOWLY.
 * The first message carries how long it takes and the first question in one block. They are drawn apart, every word kept: the time as
 * a quiet line, the question alone in its bubble.
 */
const HOW_LONG = /^This takes [^.]{3,40}\. You can stop any time\.\s*/
/** While it is still being typed out: how long it takes is the server's to say, so this only knows how the line starts. */
const STARTS = 'This takes '

export function FirstMessage({ text, typing }: { text: string; typing: boolean }) {
  const said = HOW_LONG.exec(text)?.[0]
  const stillSayingIt = typing && !said && text.length < 90 && (text.startsWith(STARTS) || STARTS.startsWith(text))
  const line = said?.trim() ?? (stillSayingIt && text ? text : null)
  const question = stillSayingIt ? '' : said ? text.slice(said.length) : text
  return (
    <>
      {line && <p className="ds-text-secondary nl-how-long">{line}</p>}
      <Bubble mine={false}>{question || <WritingDots />}{typing && question && <span className="gwui-ci-caret" />}</Bubble>
    </>
  )
}

/** One green step for each answer, then the one you are on. There is no total, because nobody knows how many questions are left. */
export function HowFar({ answered, finished }: { answered: number; finished: boolean }) {
  return (
    <div className="nl-steps" aria-hidden>
      {Array.from({ length: answered }, (_, i) => <i key={i} className="done" />)}
      {!finished && <i className="now" />}
      {!finished && <i className="rest" />}
    </div>
  )
}

/**
 * WHAT YOU CAN TAP INSTEAD OF TYPING. The server's own answers where it sends them (`suggestedAnswers`). Where it sends none, three
 * things that are true under any question. A tap is sent as the person's words, the same as typing them.
 */
export const ASK_ANOTHER_WAY = 'Can you ask that another way?'
export const NOT_SURE = 'I’m not sure.'
export function TapInstead({ answers, onPick, photo }: { answers?: string[]; onPick: (a: string) => void; photo: boolean }) {
  const served = (answers ?? []).filter(Boolean)
  return (
    <div className="nl-tap">
      <p className="ds-text-secondary">{served.length ? 'Tap an answer, or give your own.' : 'Say it your own way, or tap one of these.'}</p>
      <div role="group" aria-label={served.length ? 'Answers to tap' : 'Other things you can do'} className="ds-chips">
        {served.map(a => <button key={a} type="button" className="ds-chip" onClick={() => onPick(a)}>{a}</button>)}
        {!served.length && <button type="button" className="ds-chip" onClick={() => onPick(NOT_SURE)}>I’m not sure</button>}
        {!served.length && <button type="button" className="ds-chip" onClick={() => onPick(ASK_ANOTHER_WAY)}>Ask me another way</button>}
        {photo && <label htmlFor="doc-upload" className="ds-chip" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.getElementById('doc-upload')?.click() } }}>📷 Add a photo</label>}
      </div>
    </div>
  )
}
