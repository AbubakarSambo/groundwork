import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { InvitePeople } from './InvitePeople'
import { WhoCanOpenACheckIn } from './WhoCanOpenACheckIn'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
const wrap = (ui: any) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
/* The roles offered are the server's own answer (Hafsah, 21 November 2026): an admin under the defaults, unless a test says otherwise. */
const ADMIN_UNDER_THE_DEFAULTS = { guestsMayJoin: false, whoMayAddPeople: 'ADMINS', rolesYouMayGive: ['MEMBER', 'LEAD', 'ADMIN'] }
function theServerSays(adding: any) {
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/users/organization/adding-people' ? adding : {} }) as any)
}
beforeEach(() => { vi.restoreAllMocks(); theServerSays(ADMIN_UNDER_THE_DEFAULTS) })

describe('invite people (A4 people.txt)', () => {
  it('a clean list goes in one press, with the role chosen', async () => {
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (_u: string, body: any) => ({
      data: { preview: body.preview, seatsLeft: 70, rows: [{ email: 'faith@baridi.co.ke', result: 'invited' }], summary: body.preview ? '1 person will be invited.' : '1 person was invited.' },
    }) as any)
    wrap(<InvitePeople />)
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'Faith Kerubo, faith@baridi.co.ke' } })
    fireEvent.change(await screen.findByLabelText('Role'), { target: { value: 'ADMIN' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/users/invitations', { pasted: 'Faith Kerubo, faith@baridi.co.ke', preview: false, role: 'ADMIN' }))
    expect(post).toHaveBeenCalledWith('/users/invitations', { pasted: 'Faith Kerubo, faith@baridi.co.ke', preview: true, role: 'ADMIN' })
    expect(await screen.findByText('Invited')).toBeTruthy()
    /* The server's sentence, in the panel and in the toast. */
    expect(screen.getByText('1 person was invited.')).toBeTruthy()
    const { toast } = await import('sonner')
    expect(toast.success).toHaveBeenCalledWith('1 person was invited.')
  })

  it('a list with a problem shows what would happen to each line, and sends only the ones that can go, after that is read', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { preview: true, seatsLeft: 1, rows: [{ email: 'oops', result: 'not an email' }, { email: 'b@x.com', result: 'invited' }, { email: 'c@x.com', result: 'no seat' }], summary: '1 person will be invited. 1 line is not an email address. 1 person has no seat on your plan.' },
    } as any)
    wrap(<InvitePeople />)
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'oops, b@x.com, c@x.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    expect(await screen.findByText('Not an email address')).toBeTruthy()
    expect(screen.getByText('Will be invited')).toBeTruthy()
    expect(screen.getByText('No seat on your plan')).toBeTruthy()
    /* The room left is said by the list of places, never by a count in the answer (the 19 December demo run, F1.6). */
    expect(screen.getByText('Some of them have no place on your plan.', { exact: false })).toBeTruthy()
    expect(screen.getByText('1 person will be invited. 1 line is not an email address. 1 person has no seat on your plan.')).toBeTruthy()
    expect(post).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Send 1 invitation' })).toBeTruthy()
  })

  /* SCREEN FAULT 5a: "Your plan has room for 0 more people." read as if nobody was allowed to be invited. The count went with the list
     of places (the 19 December demo run, F1.6), which says a full plan plainly. */
  it('with no seats left, says so plainly instead of "0 more people" (screen fault 5a)', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 2, cap: 2, inTheSeats: [{ name: 'Patience Okafor', phone: null }, { name: 'Comfort Adaji', phone: null }] } } : url === '/users/organization/adding-people' ? ADMIN_UNDER_THE_DEFAULTS : {} }) as any)
    wrap(<InvitePeople />)
    expect(await screen.findByText('Every place on your plan is taken', { exact: false })).toBeTruthy()
    expect(screen.queryByText(/0 more people/)).toBeNull()
  })

  /* THE PLAN'S PLACES, AS A LIST (the 19 December demo run, F1.6): each taken one with the person in it, from the one seat count, beside
     the form with every field it had. CHANGED (recording 18, F4.D1): each person with their phone number, always shown under People. */
  it('says how many places are left on a plan for ten, and lists the five people who have one with their phone numbers', async () => {
    const inTheSeats = ['Abubakar Setup', 'Amal Setup', 'Fatima Bello', 'Patience Okafor', 'Comfort Adaji'].map((name, i) => ({ name, phone: i === 4 ? null : `+234700000031${i}` }))
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 5, cap: 10, inTheSeats } } : url === '/users/organization/adding-people' ? ADMIN_UNDER_THE_DEFAULTS : {} }) as any)
    wrap(<InvitePeople />)
    const list = await screen.findByRole('list', { name: 'The places on your plan' })
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'Abubakar Setup has place 1. Their phone number is +234 700 000 0310.', 'Amal Setup has place 2. Their phone number is +234 700 000 0311.', 'Fatima Bello has place 3. Their phone number is +234 700 000 0312.', 'Patience Okafor has place 4. Their phone number is +234 700 000 0313.', 'Comfort Adaji has place 5. They have no phone number yet.',
    ])
    expect(screen.getByText('5 places left on your plan')).toBeTruthy()
    expect(screen.getByText('5 of 10')).toBeTruthy()
    expect(screen.queryByText(/room for/)).toBeNull()
    /* Every field the form had is still there. */
    expect(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.')).toBeTruthy()
  })

  /* Recording 17, F1.6: "Your plan has 10 places" sat flush against the invitation card. The card and the places are spaced as one stack. */
  it('the places on your plan stand apart from the invitation card', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 5, cap: 10, inTheSeats: [] } } : url === '/users/organization/adding-people' ? ADMIN_UNDER_THE_DEFAULTS : {} }) as any)
    wrap(<InvitePeople />)
    const places = (await screen.findByText('5 places left on your plan')).closest('section')!
    const card = screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.').closest('.gwui-stack-10')!.parentElement!
    expect(places.parentElement).toBe(card.parentElement)
    expect(places.parentElement!.className).toBe('gwui-stack-18')
  })

  it('somebody who may invite but is not an admin reads which places are taken, never who is in them', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 2, cap: 3 } } : {} }) as any)
    wrap(<InvitePeople />)
    const list = await screen.findByRole('list', { name: 'The places on your plan' })
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Somebody has place 1.', 'Somebody has place 2.'])
  })

  it('a place taken by a guest is said as one, and a long plan says how many places are left', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 3, cap: 100, inTheSeats: [{ name: 'Grace Achieng', phone: null }, { name: 'Amani Njoroge', phone: null }] } } : {} }) as any)
    wrap(<InvitePeople />)
    const list = await screen.findByRole('list', { name: 'The places on your plan' })
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['Grace Achieng has place 1. They have no phone number yet.', 'Amani Njoroge has place 2. They have no phone number yet.', 'A guest from another company has place 3.'])
    expect(screen.getByText('97 places left on your plan')).toBeTruthy()
  })

  /* Recording 18, F4.D1: the invite box's example was Kenyan names and +254 numbers for an office in Abuja, and "Send their invitations"
     looked greyed out before anything was written. */
  it('gives its example in the organisation\'s own country, and its button is never greyed out', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => ({ data: url === '/billing/status' ? { people: { count: 1, cap: 10, inTheSeats: [] } } : url === '/users/organization/adding-people' ? { ...ADMIN_UNDER_THE_DEFAULTS, countryCode: '234' } : {} }) as any)
    wrap(<InvitePeople />)
    const box = screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.')
    await waitFor(() => expect(box.getAttribute('placeholder')).toBe('Their whole name, name@yourcompany.com, +234 700 000 0000'))
    expect(box.getAttribute('placeholder')).not.toMatch(/\+254|Kerubo/)
    const go = screen.getByRole('button', { name: 'Send their invitations' })
    expect(go).not.toBeDisabled()
    fireEvent.click(go)
    expect(document.activeElement).toBe(box)
  })

  /*
   * RESTORED (8 October, night note item 4, B-128). Each row of the preview now carries the name
   * read beside the address, when one was typed - this used to show only the address, with the
   * name read nowhere even though the invitation itself begins "Hi Дмитрий,".
   */
  it('shows the name read beside each address, when one was typed', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        preview: true, seatsLeft: 70,
        rows: [
          { email: 'p01@fieldnote.test', name: 'Дмитрий Иванов', result: 'invited' },
          { email: 'ada@x.com', name: 'Ada Obi', result: 'invited' },
          { email: 'no-name@x.com', result: 'invited' },
        ],
        summary: '3 people will be invited.',
      },
    } as any)
    wrap(<InvitePeople />)
    fireEvent.change(
      screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'),
      { target: { value: 'Дмитрий Иванов <p01@fieldnote.test>\nAda Obi, ada@x.com\nno-name@x.com' } },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    expect(await screen.findByText('Дмитрий Иванов, p01@fieldnote.test')).toBeTruthy()
    expect(screen.getByText('Ada Obi, ada@x.com')).toBeTruthy()
    expect(screen.getByText('no-name@x.com')).toBeTruthy()
    expect(screen.queryByText(/^no-name@x\.com,/)).toBeNull()
  })

  /*
   * CHANGED WITH THE NEW SETTING (Hafsah, 21 November 2026). This said an organisation invitation never offers a guest. It still
   * never does while "Guests can join" is off, which is every organisation's default; once an admin turns it on, it does.
   */
  it('offers the three roles an invitation can give, and never a guest while guests cannot join', async () => {
    wrap(<InvitePeople />)
    const options = Array.from(((await screen.findByLabelText('Role')) as HTMLSelectElement).options).map((o) => o.textContent)
    expect(options).toEqual(['Takes part', 'Can open check-ins', 'Admin'])
  })

  it('offers "Guest" once guests can join, and says what a guest sees when it is chosen', async () => {
    theServerSays({ guestsMayJoin: true, whoMayAddPeople: 'ADMINS', rolesYouMayGive: ['MEMBER', 'LEAD', 'ADMIN', 'GUEST'] })
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (_u: string, body: any) => ({
      data: { preview: body.preview, seatsLeft: 70, rows: [{ email: 'kofi@ouma.co.ke', result: 'invited' }], summary: '1 person was invited.' },
    }) as any)
    wrap(<InvitePeople />)
    const select = await screen.findByLabelText('Role') as HTMLSelectElement
    await waitFor(() => expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Takes part', 'Can open check-ins', 'Admin', 'Guest']))
    fireEvent.change(select, { target: { value: 'GUEST' } })
    expect(screen.getByText('Guests only see the check-ins they are added to.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'kofi@ouma.co.ke' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/users/invitations', { pasted: 'kofi@ouma.co.ke', preview: false, role: 'GUEST' }))
  })

  it('a member the organisation lets add people reads no choice of role, only that they join as "Takes part"', async () => {
    theServerSays({ guestsMayJoin: true, whoMayAddPeople: 'ANYONE', rolesYouMayGive: ['MEMBER'] })
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (_u: string, body: any) => ({
      data: { preview: body.preview, seatsLeft: 70, rows: [{ email: 'faith@baridi.co.ke', result: 'invited' }], summary: '1 person was invited.' },
    }) as any)
    wrap(<InvitePeople />)
    expect(await screen.findByText('They will join as “Takes part”.')).toBeTruthy()
    expect(screen.queryByLabelText('Role')).toBeNull()
    expect(screen.queryByText('Admin')).toBeNull()
    fireEvent.change(screen.getByLabelText('Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.'), { target: { value: 'faith@baridi.co.ke' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send their invitations' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/users/invitations', { pasted: 'faith@baridi.co.ke', preview: false, role: 'MEMBER' }))
  })
})

describe('who can open a check-in (A4 people.txt, moved from Settings)', () => {
  it('shows the stricter of each before the server answers, then what the server says', async () => {
    let answer: any = null
    vi.spyOn(apiClient, 'get').mockImplementation(() => new Promise((r) => { answer = r }) as any)
    wrap(<WhoCanOpenACheckIn orgName="Baridi Appliances" />)
    expect(screen.getByRole('switch', { name: 'Check-ins wait for an admin' })).toHaveAttribute('aria-checked', 'true')
    answer({ data: { whoMayOpen: 'EVERYONE', needsApproval: false } })
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Check-ins wait for an admin' })).toHaveAttribute('aria-checked', 'false'))
    expect(screen.getAllByText('Anyone at Baridi Appliances can start a check-in.').length).toBe(2)
    expect(screen.getByRole('radio', { name: /Anybody signed in here/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('each control writes its own setting, to the one endpoint', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { whoMayOpen: 'NAMED_LEADS', needsApproval: false } } as any)
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: {} } as any)
    wrap(<WhoCanOpenACheckIn orgName="Baridi Appliances" />)
    await screen.findByText('Start straight away. Turn this on to review each one before invitations go out.')
    fireEvent.click(screen.getByRole('switch', { name: 'Check-ins wait for an admin' }))
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/organization/check-ins', { needsApproval: true }))
    fireEvent.click(screen.getByRole('radio', { name: /Anybody signed in here/ }))
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/organization/check-ins', { whoMayOpen: 'EVERYONE' }))
  })
})
