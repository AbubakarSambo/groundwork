import { describe, it, expect, vi, beforeEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReferencesAndResourcesPage } from './ReferencesAndResources'
import { groundsApi } from '@/api/grounds'
import { groundTabs, checkInHeaderTabs } from './ground-tabs'

/**
 * REFERENCES AND RESOURCES, AS EACH READER READS IT (Release 1B, pull request 2 of 3). The sales check-in of the B6 pictures,
 * "Sales team, Q4" at Baridi Appliances, rendered from what the server serves each reader (the payloads are the server's, word for
 * word, as references-and-resources-as-each-reader-is-served-it.spec.ts proves them):
 *  - Grace Achieng, who runs it, reads every section in the pictures' order, with Add, her suggestions and People;
 *  - Kevin, a team member, reads the same sections without Add, suggestions or People, and only his own evidence;
 *  - with the organisation's switch off, the tab keeps its old name.
 */
vi.mock('@/api/grounds', async () => {
  const actual = await vi.importActual<typeof import('@/api/grounds')>('@/api/grounds')
  return {
    ...actual,
    groundsApi: {
      ...actual.groundsApi,
      referencesAndResources: vi.fn(),
      referencesEvidence: vi.fn(),
      baselineHistory: vi.fn(async () => [{ id: 'b1', successLooksLike: '120 dispensers sold with proof by 31 December.', conditions: [], changeReason: null, version: 1, statedAt: '2026-10-01T08:00:00Z', statedBy: 'Grace' }]),
    },
  }
})

const ABOUT = {
  purpose: 'Sell 120 water dispensers this quarter, mostly to hardware shops and schools in Nairobi and Kiambu.',
  whose: 'Grace, at setup',
  keyFacts: [
    { id: 'f1', label: 'Customers', fact: 'Hardware shops and schools, Nairobi and Kiambu' },
    { id: 'f2', label: 'Product', fact: '20 L dispenser, KES 4,500 list price' },
    { id: 'f3', label: 'Sold means', fact: 'A signed order or a payment, with proof' },
  ],
  alsoWorthKnowing: [],
  emptySays: null,
}
const HOW_WE_WORK = {
  rules: [{ id: 'r1', text: 'Drop a lead after three calls with no reply.' }, { id: 'r2', text: 'Discounts above 5% need Grace’s yes.' }],
  stageNeeds: [
    { id: 'template-stage-0', text: 'Qualified: need, budget, decision maker and buying date.', fromTheTemplate: true },
    { id: 'template-stage-1', text: 'Quoted: the customer has the quote, with a photo or the email.', fromTheTemplate: true },
    { id: 'template-stage-2', text: 'Won: a signed order or a payment, with proof.', fromTheTemplate: true },
  ],
  coaching: [{ id: 'c1', text: 'Name the next step and its day on every open deal.' }, { id: 'c2', text: 'Find the decision maker before quoting.' }],
  risks: [{ id: 'k1', text: 'A price below KES 4,200.' }, { id: 'template-risk-0', text: 'A deal marked won without a signed order or payment.', fromTheTemplate: true }],
  startingSetSays: 'Lines marked as Groundwork’s are the starting set for a sales team.',
}
const DOCS = [
  { id: 'd1', name: 'Q4 sales strategy.pdf', added: 'Grace, 1 October', addedOn: '2026-10-01', summary: 'Hardware shops first, schools before the January term.', whoCanSee: 'Everyone', kind: 'PDFs' },
  { id: 'd2', name: 'Juja Hardware price request.pdf', added: 'Joseph, 15 October', addedOn: '2026-10-15', summary: 'Asks for 20 units at KES 3,900; includes a competitor’s quote.', whoCanSee: 'Joseph and you', kind: 'PDFs' },
]
const ORDER = { id: 'e1', readAs: 'A signed order', shows: '25 units, signed 13 October.', belongsTo: 'Greenfield Hardware', addedBy: 'Mercy', addedById: 'p-mercy', addedOn: '16 October', on: '2026-10-16', countsAsProof: true, group: 'Orders and quotes' }
const PAYMENT = { id: 'e2', readAs: 'A payment', shows: 'KES 180,000, 12 October.', belongsTo: 'Kilele Supplies', addedBy: 'Kevin', addedById: 'p-kevin', addedOn: '12 October', on: '2026-10-12', countsAsProof: true, group: 'Payments' }

const SERVED_TO_GRACE = {
  on: true, view: 'lead', checkInName: 'Sales team, Q4', leadName: 'Grace Achieng', mayAdd: true, itemWord: 'deal',
  topLine: 'Your team’s reference for this work. They can read it, except People. Only you can add to it.',
  about: ABOUT,
  suggested: [{ id: 'pp1', what: 'a rule', from: 'From Q4 plan.pdf, 14 October', says: 'Lowest price: KES 4,200 a unit. Anything lower needs Grace’s yes.', saidAs: 'Never go below 4,200 a unit without asking me.' }],
  howWeWork: HOW_WE_WORK,
  documents: { total: 2, items: DOCS, notOpenToYou: false },
  evidence: { total: 2, page: 1, pageSize: 25, items: [ORDER, PAYMENT], people: [{ id: 'p-kevin', name: 'Kevin' }, { id: 'p-mercy', name: 'Mercy' }] },
  evidenceSays: 'Photos, slips and documents your team added as proof. Each also shows on the board.',
  questions: { total: 0, items: [], emptySays: 'Nobody has asked about this work yet. Questions asked with Ask about this work will show here, with their answers.' },
  people: [
    { participantId: 'p-kevin', name: 'Kevin Omondi', role: 'Rep, Nairobi hardware', note: { id: 'n1', text: 'Closes well. Doesn’t write down next steps.' }, helpWith: { id: 'h1', text: 'A next step and a day on every deal.' }, earlier: [] },
    { participantId: 'p-mercy', name: 'Mercy Wairimu', role: 'Rep, Kiambu and schools', note: null, helpWith: null, earlier: ['Wants to grow into school accounts.'] },
  ],
}
const SERVED_TO_KEVIN = {
  on: true, view: 'member', checkInName: 'Sales team, Q4', leadName: 'Grace Achieng', mayAdd: false, itemWord: 'deal',
  topLine: 'Your team’s reference for this work, kept by Grace.',
  about: ABOUT,
  howWeWork: HOW_WE_WORK,
  documents: { total: 1, items: [DOCS[0]], notOpenToYou: false },
  evidence: { total: 1, page: 1, pageSize: 25, items: [{ ...PAYMENT, addedBy: 'You' }], people: [] },
  evidenceSays: 'Proof you added in your check-ins. Each also shows on the board.',
  questions: { total: 0, items: [], emptySays: 'Nobody has asked about this work yet. Ask about this work, and the question and its answer will show here.' },
}

const GROUND = { id: 'g-sales', label: 'Sales team, Q4', release1bTabsOn: true, contextEnabled: true, createdAt: '2026-10-01T08:00:00Z' }

function renderAs(served: any, isTheLead: boolean) {
  ;(groundsApi.referencesAndResources as any).mockResolvedValue(served)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ReferencesAndResourcesPage groundId="g-sales" ground={GROUND} isTheLead={isTheLead} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

beforeEach(() => vi.clearAllMocks())

describe('Grace, who runs it, reads every section in the pictures’ order', () => {
  it('the top line, Ask about this work and Add, then the sections in order, her notes on people last', async () => {
    renderAs(SERVED_TO_GRACE, true)
    await screen.findByText(SERVED_TO_GRACE.topLine)
    expect(screen.getByRole('button', { name: 'Ask about this work' })).toBeTruthy()
    /* Add in the top bar first; then on her one suggestion, and for Mercy's note and what to help her with, which are empty. */
    const adds = screen.getAllByRole('button', { name: 'Add' })
    expect(adds).toHaveLength(4)
    expect(adds[0].closest('[data-gw-references-top]')).toBeTruthy()
    await screen.findByText('120 dispensers sold with proof by 31 December.')
    expect(headings()).toEqual([
      'About this work', 'Add these to About?', 'How we work', 'Documents', 'Proof your team added', 'Questions and answers', 'Your notes on people',
    ])
  })

  it('About this work in her words, with the three key facts; How we work with its four lists', async () => {
    renderAs(SERVED_TO_GRACE, true)
    await screen.findByText('“Sell 120 water dispensers this quarter, mostly to hardware shops and schools in Nairobi and Kiambu.”')
    expect(screen.getByText('Grace, at setup')).toBeTruthy()
    expect(screen.getByText('Hardware shops and schools, Nairobi and Kiambu')).toBeTruthy()
    expect(screen.getByText('Check-ins use these to guide each person and to know what to ask about.')).toBeTruthy()
    for (const t of ['Rules', 'What each stage needs', 'Coaching', 'Risks to watch for']) expect(screen.getByRole('heading', { name: t })).toBeTruthy()
    expect(screen.getByText('Find the decision maker before quoting.')).toBeTruthy()
    expect(screen.getByText('Qualified: need, budget, decision maker and buying date.')).toBeTruthy()
    expect(screen.getAllByText('Groundwork’s').length).toBe(4)
  })

  it('her suggestion with Add, Edit and Dismiss, and People with her note on each person', async () => {
    renderAs(SERVED_TO_GRACE, true)
    await screen.findByText('From Q4 plan.pdf, 14 October, a rule.')
    expect(screen.getByText('Lowest price: KES 4,200 a unit. Anything lower needs Grace’s yes.')).toBeTruthy()
    expect(screen.getByText('The plan says “Never go below 4,200 a unit without asking me.”')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
    expect(screen.getByText(/They never come up in anybody’s check-in\./)).toBeTruthy()
    expect(screen.getByText('Closes well. Doesn’t write down next steps.')).toBeTruthy()
    expect(screen.getByText('A next step and a day on every deal.')).toBeTruthy()
    expect(screen.getByText('Written earlier. Their check-ins do not use these.')).toBeTruthy()
  })

  /* Changed 21 November 2026 (Batch E, N13). This said who else may read People ("Only you see this, and Otieno, ..."), a privacy note on a screen, which the
     standards forbid. Who may read it is the backend's rule and is unchanged; the screen says what People holds, whoever else may read it.
     25 December 2026: the new design says "Only you see these." again. An admin who set up or approved the check-in is served these notes too
     (theAdminsWhoAlsoReadYourPeopleNotes), so with one the sentence is not true, and the page must not say it. */
  it('her notes on people never say only she sees them when an admin reads them too', async () => {
    const { unmount } = renderAs({ ...SERVED_TO_GRACE, peopleAlsoSeenBy: '' }, true)
    expect(await screen.findByText(/They never come up in anybody’s check-in\./)).toBeTruthy()
    unmount()
    renderAs({ ...SERVED_TO_GRACE, peopleAlsoSeenBy: 'Otieno, the admin who set up this check-in' }, true)
    expect(await screen.findByText(/They never come up in anybody’s check-in\./)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/Only you see|They never see/)
  })

  it('Documents with who can see each, and every piece of evidence with what it belongs to', async () => {
    renderAs(SERVED_TO_GRACE, true)
    await screen.findByText('Juja Hardware price request.pdf')
    /* The count sits beside the heading and the description beneath it (screenshot audit, 17 December 2026, group F). */
    expect(screen.getByText('2 documents')).toBeTruthy()
    expect(screen.getByText('Joseph and you')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Proof your team added' }).closest('section')!.querySelector('.ds-section-head, .sec-h')!.textContent).toContain('2')
    expect(screen.getByText('Photos, slips and documents your team added as proof. Each also shows on the board.')).toBeTruthy()
    expect(screen.getByText('Greenfield Hardware')).toBeTruthy()
    /* Pages and filters show only when there is more than can be seen at once. */
    expect(screen.queryByText(/Newest first/)).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Person' })).toBeNull()
    /* No line explaining the board (Hafsah, 25 October: no explaining how the product works). */
    expect(screen.queryByText('On the board, each deal shows its own evidence, so nobody has to scroll this list to find it.')).toBeNull()
    cleanup()
    renderAs({ ...SERVED_TO_GRACE, evidence: { ...SERVED_TO_GRACE.evidence, total: 60 } }, true)
    expect(await screen.findByText('Newest first. 1 to 25 of 60.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    expect(screen.getByRole('combobox', { name: 'Person' })).toBeTruthy()
  })
})

describe('Kevin, a team member, never reads People, and cannot add', () => {
  it('the same sections without Suggested or People, and no Add', async () => {
    renderAs(SERVED_TO_KEVIN, false)
    await screen.findByText('Your team’s reference for this work, kept by Grace.')
    await screen.findByText('120 dispensers sold with proof by 31 December.')
    expect(headings()).toEqual(['About this work', 'How we work', 'Documents', 'Proof you added', 'Questions and answers'])
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Ask about this work' })).toBeTruthy()
    expect(document.body.textContent).not.toContain('Closes well')
    expect(document.body.textContent).not.toContain('Juja Hardware price request.pdf')
  })

  it('his own evidence, said as his, with no filter by person', async () => {
    renderAs(SERVED_TO_KEVIN, false)
    await screen.findByRole('heading', { name: 'Proof you added' })
    expect(screen.getByText('Proof you added in your check-ins. Each also shows on the board.')).toBeTruthy()
    expect(screen.getByText('You')).toBeTruthy()
    /* Even with enough proof for the filters to show, there is none by person: he reads only his own. */
    cleanup()
    renderAs({ ...SERVED_TO_KEVIN, evidence: { ...SERVED_TO_KEVIN.evidence, total: 6 } }, false)
    expect(await screen.findByRole('combobox', { name: 'When' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Person' })).toBeNull()
  })
})

/* Screenshot audit, 17 December 2026, group F: Halima, a supplier guest, read four boxes side by side with three saying "Nothing
   here yet.", a search box and two filters over no evidence, and "What doing well looks like is not stated yet.", which she cannot
   change. Only what has something in it is drawn; the empty parts are named once. */
describe('Halima, a guest on a check-in with almost nothing set, reads no empty boxes', () => {
  const SERVED_TO_HALIMA = {
    ...SERVED_TO_KEVIN,
    topLine: 'Your team’s reference for this work, kept by Kevin.',
    howWeWork: { rules: [{ id: 'r1', text: 'Kevin will only read what Halima Juma sends back and then decide.' }], stageNeeds: [], coaching: [], risks: [], startingSetSays: null },
    documents: { total: 0, items: [], notOpenToYou: false },
    evidence: { total: 0, page: 1, pageSize: 25, items: [], people: [] },
  }
  it('one Rules panel, one quiet line for the rest, no evidence filters, and no line about doing well', async () => {
    ;(groundsApi.baselineHistory as any).mockResolvedValueOnce([])
    renderAs(SERVED_TO_HALIMA, false)
    await screen.findByText('Kevin will only read what Halima Juma sends back and then decide.')
    expect(screen.getByRole('heading', { name: 'Rules' })).toBeTruthy()
    for (const t of ['What each stage needs', 'Coaching', 'Risks to watch for']) expect(screen.queryByRole('heading', { name: t })).toBeNull()
    expect(screen.getByText('No stages, coaching or risks have been set for this work.')).toBeTruthy()
    expect(screen.queryByText(/Nothing here yet/)).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Search evidence' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'When' })).toBeNull()
    expect(screen.queryByText(/0 documents|0 pieces/)).toBeNull()
    expect(document.body.textContent).not.toMatch(/doing well|good outcome/)
  })
})

describe('the tab has one name for everybody (release batch 1, 4 November 2026: the switch is gone)', () => {
  it('says "References and resources" on the check-in page and the report pages, for the lead and for a team member', () => {
    for (const who of [{ canRunThisCheckIn: true, isAParty: false }, { canRunThisCheckIn: false, isAParty: true }]) {
      expect(groundTabs(who).find((t) => t.key === 'context')!.label).toBe('References and resources')
      expect(checkInHeaderTabs('g-sales', who.canRunThisCheckIn ? { initiatorId: 'u' } : { participants: [{ userId: 'u' }] }, 'u').find((t) => t.key === 'context')!.label).toBe('References and resources')
    }
  })
})
