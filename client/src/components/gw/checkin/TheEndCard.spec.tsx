import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { TheEndCard } from './TheEndCard'

/**
 * THE END CARD, AGAINST check-in-end-card.jpg.
 *
 * GROUP 3 REVIEW, BATCH B: "What happens next" is a real <ul>/<li>, but Tailwind's preflight
 * resets every list to `list-style:none`, so it rendered with no bullet at all - the one visual
 * difference the prototype's own picture shows against ours. `.gwui-ci-endcard-next` now sets
 * `list-style: disc` back.
 */
describe('TheEndCard', () => {
  it('"What happens next" draws as a bulleted list, not plain unmarked lines', () => {
    render(
      <TheEndCard
        engine={{ inYourRecord: [], next: ['A line of what happens next.'] }}
        nextOpens="Your next check-in opens tomorrow at 4pm."
        finishing={false}
        onFinish={() => {}}
        onChange={() => {}}
      />
    )
    const item = screen.getByText('A line of what happens next.')
    const list = item.closest('ul')
    expect(list).toBeTruthy()
    /* Changed 23 November 2026 (journey 2, the design system): the list's bullets come from the blocks' .ds-list-bullets now; the
       old .gwui-ci-endcard-next class is gone with the rest of the end card's own stylesheet. Still a bulleted list. */
    expect(list).toHaveClass('ds-list-bullets')
  })

  /* sales-first.md, section 5: when the next one opens is one line above the fold, said once, not a bullet inside it. */
  it('says when the next check-in opens as one line, outside the fold, once', () => {
    render(
      <TheEndCard
        engine={{ inYourRecord: [{ says: 'Green Mart has a quote.', how: 'You said this. A photo of the quote would prove it.', mark: 'said' }], next: [] }}
        nextOpens="Your next check-in opens tomorrow at 8am."
        finishing={false}
        onFinish={() => {}}
        onChange={() => {}}
      />
    )
    const line = screen.getByText('Your next check-in opens tomorrow at 8am.')
    expect(line.closest('ul')).toBeNull()
    expect(line.closest('details')).toBeNull()
    expect(screen.getAllByText('Your next check-in opens tomorrow at 8am.')).toHaveLength(1)
    /* Hafsah, 15 November: the fold "Why answering matters, and what happens next" and its reassurance line are gone. */
    expect(screen.queryByText(/Why answering matters/)).toBeNull()
    expect(screen.queryByText(/also answers a check-in/)).toBeNull()
    expect(screen.queryByText(/If you don’t want to talk about something yet/)).toBeNull()
    expect(screen.queryByText(/^\d\. /)).toBeNull()
  })
})

/** USER JOURNEYS, F-10: the card said "Below is what I wrote down" over two sections that were not her answers. It now says what is true of its first part. */
describe('TheEndCard, what it says where her answers should be', () => {
  const draw = (props: Partial<React.ComponentProps<typeof TheEndCard>>) =>
    render(<TheEndCard engine={null} nextOpens={null} finishing={false} onFinish={() => {}} onChange={() => {}} {...props} />)

  it('while the card is still being written, says so', () => {
    draw({ beingWritten: true })
    /* Changed for D-333W: the card can take up to two minutes, so "a few seconds" was not true. */
    expect(screen.getByText('I am still writing down what you said. It can take up to two minutes.')).toBeTruthy()
  })
  it('with her answers, shows them as the first part and says nothing else about it', () => {
    draw({ engine: { inYourRecord: [{ says: 'You will chase the payment provider on Friday.', how: 'You said you will do this. I will ask you how it went.' }] } })
    /* The approved rename (sales-first.md), with no number. */
    expect(screen.getByText('Here’s what I wrote down. Is it right?')).toBeTruthy()
    expect(screen.getByText('You will chase the payment provider on Friday.')).toBeTruthy()
    expect(screen.queryByText(/did not find anything|could not show you/)).toBeNull()
  })
  it('with a card that holds nothing, says that in a plain sentence', () => {
    draw({ engine: { inYourRecord: [], next: [] } })
    /* Changed in F5: "Change something" is gone; when nothing is written, the sentence itself says how to add what is missing. */
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'I did not find anything in your answers to write down yet. If something is missing, tell me.')).toBeTruthy()
    expect(screen.queryByText('Change something')).toBeNull()
  })
  /* F5: "That’s not right" on each line, in place of one "Change something" for the whole card. */
  it('puts “That’s not right” on each line, and pressing it goes back with that line', () => {
    const onChange = vi.fn()
    render(
      <TheEndCard
        engine={{ inYourRecord: [{ says: 'Green Mart has a quote.', how: 'You said this.', mark: 'said' }, { says: 'I will visit Westgate on Friday.', how: 'You said you will do this. I will ask you how it went.', mark: 'said' }] }}
        nextOpens={null} finishing={false} onFinish={() => {}} onChange={onChange}
      />
    )
    /* 23 December: the lines are plain to read, and "Change it" brings up the way to say one is wrong. */
    fireEvent.click(screen.getByRole('button', { name: 'Change it' }))
    const buttons = screen.getAllByRole('button', { name: 'That’s not right' })
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[1])
    expect(onChange).toHaveBeenCalledWith('I will visit Westgate on Friday.')
    expect(screen.queryByText('Change something')).toBeNull()
    expect(screen.getByRole('button', { name: 'Yes, that’s right' })).toBeTruthy()
  })
  it('with no card at all, says so and where the report will be', () => {
    draw({ engine: null })
    /* Changed in F5: the way back to the conversation is in the sentence, since "Change something" is gone.
       Changed for D-333W: a card the server left out was not a loading fault, so the line says what is true and where the report goes.
       Changed for D-318A: Grace read "I could not write down your answers" while her check-in was complete and her report was written six
       minutes later. Her answers are saved whatever happens to the card, so the line says that.
       Changed for D-02-R5-01: Achieng read "Your answers are in. Your record is being written." twice, in the chat's close and again here. The
       chat's close owns that sentence, so the card says only where the report goes. */
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === 'Your report will be in My work once it is done. If something is missing, tell me.')).toBeTruthy()
    expect(document.body.textContent).not.toContain('Your answers are in')
    expect(document.body.textContent).not.toMatch(/could not write down your answers/)
    /* D-318A, retest 16: with nothing on the card, the button confirms nothing, so it is "Finish". */
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Yes, that’s right' })).toBeNull()
  })
})
