import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ThisAddsASeat, useTheNextSeat } from '@/components/gw/this-adds-a-seat'
import { toast } from 'sonner'
import { apiClient } from '@/api/client'
import { Section, Panel, Stack, FlexRow, TextArea, Select, Button, Note, Tag } from '@/components/gw/ui'
import { ATeamPicker } from './ATeamPicker'
import { groundsApi } from '@/api/grounds'
import { aNumberAsItReads } from '@/lib/a-number-as-it-reads'

/**
 * "INVITE PEOPLE" (A4 people.txt): one per line, a name and an email, or a list from a spreadsheet,
 * with the role they join as. "Send their invitations" checks the list first, on the same call the
 * send uses: when every line can go, it goes; when any line cannot (a typo, somebody already here,
 * no seat), the page shows what would happen to each one and sends only after that is read. An
 * admin never emails half a company without knowing which half.
 *
 * A PHONE NUMBER, ALWAYS ASKED (Hafsah, 30 October 2026: "phone numbers are always shown and editable,
 * whether WhatsApp is on or off"; this replaces decision 106 item 6). It is typed on each person's line,
 * as A4 people.txt:224 draws it, and the server saves it to them once their invitation has gone, the same
 * save People uses (putting-a-whole-company-on.ts numbersIn). Round 1 of the first experience: three of
 * four leads were made to add each number one by one.
 *
 * THE ROLES OFFERED ARE THE SERVER'S (Hafsah, 21 November 2026): `rolesYouMayGive` on GET /users/organization/adding-people, from
 * the one rule every invite route asks (the-role-an-invitation-gives.ts). An admin reads "Takes part", "Can open check-ins" and
 * "Admin", and "Guest" too once guests can join the organisation. A member the organisation lets add people reads only "Takes
 * part", said as a sentence rather than a choice of one. Before the server answers, only "Takes part", the stricter.
 *
 * REBUILT FROM THE SHARED PARTS (item 11: the role choice, "Send their invitations" and "Upload a
 * list" sit on one line under the text box, which is the standard 16px `TextArea`). The sentence,
 * the text box, the role line and the sentence under it all sit inside one white `Panel`, 22px
 * inside (item 2 - a picture check found them loose on the page, the sentence bold, and the
 * placeholder bold grey, which happened because the text box used to be nested INSIDE the bold
 * `FieldLabel`, inheriting its weight; the label is now a plain, regular-weight sentence beside it).
 */
/**
 * THE NAME READ BESIDE EACH ADDRESS (8 October, night note item 4, B-128). Each row of the preview
 * and of the answer now carries `name` when one was typed or read beside the address - "Дмитрий
 * Иванов <p01@fieldnote.test>", "Ada Obi, ada@x.com", a spreadsheet's two columns. Shown beside the
 * address so the admin sees what was actually read, since the invitation itself begins with it
 * ("Hi Дмитрий,").
 */
interface PastedRow { email: string; result: string; name?: string | null; phone?: string | null; phoneNotSaved?: string | null; didYouMean?: string | null }
interface PasteAnswer { preview: boolean; seatsLeft: number | null; rows: PastedRow[]; summary: string }

/*
 * TENSE FOLLOWS THE CALL. The same word for a check and a send left "Will be invited" on the screen
 * after the invitations had gone.
 */
const HOW_IT_READS: Record<string, { says: string; sent?: string; tone: 'good' | 'quiet' | 'bad' }> = {
  invited: { says: 'Will be invited', sent: 'Invited', tone: 'good' },
  'already here': { says: 'Already here', tone: 'quiet' },
  repeated: { says: 'Listed twice', tone: 'quiet' },
  'not an email': { says: 'Not an email address', tone: 'bad' },
  'no seat': { says: 'No seat on your plan', tone: 'bad' },
}

const ROLE_NAMES: Record<string, string> = {
  MEMBER: 'Takes part',
  LEAD: 'Can open check-ins',
  ADMIN: 'Admin',
  GUEST: 'Guest',
}
const THE_STRICTER: string[] = ['MEMBER']

function pasteMany(pasted: string, preview: boolean, role: string, team: string, checkIns: string[] = []): Promise<PasteAnswer> {
  return apiClient.post('/users/invitations', { pasted, preview, role, ...(team.trim() ? { team } : {}), ...(checkIns.length ? { checkIns } : {}) }).then((r) => r.data.data ?? r.data)
}

/**
 * THE PLACES ON YOUR PLAN (the 19 December demo run, F1.6). The page said "Your plan has room for 5 more people" where the plan's ten
 * places were wanted: how many are left and who has each one taken. Read from
 * the one seat count People and Plan and billing read (GET /billing/status, `people`), with the names of the people in the seats from the
 * same rule (common/seats.ts whoHoldsTheSeats), served to an admin only. A place a guest from another company takes is said as one. A plan with no limit lists none.
 */
type ASeat = { name: string; phone: string | null }
type TheSeats = { people?: { count: number; cap: number | null; inTheSeats?: ASeat[] } }
export function ThePlacesOnYourPlan() {
  const status = useQuery({
    queryKey: ['billing-status-people'],
    queryFn: () => apiClient.get('/billing/status').then((r: any) => (r.data.data ?? r.data) as TheSeats),
    retry: false,
  })
  const people = status.data?.people
  if (!people || people.cap == null || people.cap <= 0) return null
  /* The names are served to an admin only (billing.controller.ts theStatusAsTheyMayReadIt); anybody else reads that a place is taken. */
  const named = (people.inTheSeats ?? []).slice(0, people.count)
  const unnamed = Math.max(0, people.count - named.length)
  const byWhom = people.inTheSeats ? 'A guest from another company has' : 'Somebody has'
  const free = Math.max(0, people.cap - people.count)
  /* Each person's phone number is always shown under People (recording 18, F4.D1), written as a number reads (+234 700 000 0310). */
  const rows: { says: (n: number) => string; phone?: string }[] = [
    ...named.map((p) => ({ says: (n: number) => `${p.name} has place ${n}.`, phone: p.phone ? `Their phone number is ${aNumberAsItReads(p.phone)}.` : 'They have no phone number yet.' })),
    ...Array.from({ length: unnamed }, () => ({ says: (n: number) => `${byWhom} place ${n}.` })),
  ]
  /* How many places, as one bar that fills. Who has them opens with a tap. */
  return (
    <section aria-labelledby="places-on-your-plan" className="nl-places">
      <p id="places-on-your-plan"><b>{free === 0 ? 'Every place on your plan is taken' : `${free} ${free === 1 ? 'place' : 'places'} left on your plan`}</b><span>{`${people.count} of ${people.cap}`}</span></p>
      <progress className={free === 0 ? 'nl-warn' : undefined} max={people.cap} value={people.count} aria-label={`${people.count} of ${people.cap} places taken`} />
      {rows.length > 0 && <details className="nl-why"><summary>Who has a place</summary><ol aria-label="The places on your plan">{rows.map((r, i) => <li key={i}>{r.says(i + 1)}{r.phone ? ` ${r.phone}` : ''}</li>)}</ol></details>}
    </section>
  )
}

/** An example number in the organisation's country, "+234 700 000 0000", or the whole number with its country code where none is known. */
const anExampleNumber = (code?: string | null) => (code ? `+${code} 700 000 0000` : 'their phone number with its country code')

/* Check-ins that are over take nobody new. */
const OVER = new Set(['CLOSED', 'RESOLVED'])

export function InvitePeople() {
  const qc = useQueryClient()
  const [pasted, setPasted] = useState('')
  const [role, setRole] = useState<string>('MEMBER')
  const [team, setTeam] = useState('')
  /* THE CHECK-INS THEY JOIN (the 19 December demo run, F1.6): chosen as they are invited, and each check-in's invitation is their welcome. */
  const [checkIns, setCheckIns] = useState<string[]>([])
  const grounds = useQuery({ queryKey: ['grounds-to-invite-to'], queryFn: groundsApi.list, retry: false })
  const open = (grounds.data ?? []).filter((g: any) => !OVER.has(String(g.status)))
  const [answer, setAnswer] = useState<PasteAnswer | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const listBox = useRef<HTMLTextAreaElement>(null)
  const adding = useQuery({
    queryKey: ['org-adding-people'],
    queryFn: () => apiClient.get('/users/organization/adding-people').then((r) => (r.data.data ?? r.data) as { rolesYouMayGive: string[]; countryCode?: string | null }),
    retry: false,
  })
  const roles = adding.data?.rolesYouMayGive?.length ? adding.data.rolesYouMayGive : THE_STRICTER
  /* A new paid seat needs a yes (Hafsah, 21 November 2026): the list is shown first, and "Send" there is the yes. */
  const nextSeat = useTheNextSeat()

  const send = useMutation({
    mutationFn: () => pasteMany(pasted, false, role, team, checkIns),
    onSuccess: async (a) => {
      setAnswer(a)
      setPasted('')
      setCheckIns([])
      qc.invalidateQueries({ queryKey: ['org-members'] })
      /* And the head count, "N people, on the … plan", which went stale until a reload (U.4 review). */
      qc.invalidateQueries({ queryKey: ['billing-status-people'] })
      toast.success(a.summary)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'None of those invitations went out, and nobody has been emailed. Try again.'),
  })
  const check = useMutation({
    mutationFn: () => pasteMany(pasted, true, role, team, checkIns),
    onSuccess: (a) => {
      /* Every line can go: send, as the prototype's one button does. Anything else: show it first. */
      /* An address that looks mistyped is shown first, once (recording 22, F1.6); Send there sends it as typed. */
      if (a.rows.length > 0 && a.rows.every((r) => r.result === 'invited' && !r.didYouMean) && !nextSeat.data?.needsAYes) send.mutate()
      else setAnswer(a)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'I could not read that list. Try again.'),
  })

  const canGo = answer?.preview ? answer.rows.filter((r) => r.result === 'invited').length : 0

  return (
    <Section heading="Invite people">
      {/* The invitation, the places on your plan and the answer each stand apart (recording 17, F1.6: the places line sat flush against the card). */}
      <Stack gap={18}>
      <Panel>
        <Stack gap={10}>
          <label htmlFor="invite-list" className="gwui-panel-text" style={{ display: 'block' }}>
            {/* FAULT I (reviewer, third round): a label built from a clipped fragment joined by a
                colon reads as a filing instruction, not a sentence. */}
            Write one person on each line, with their name, their email and their phone number. Or paste a list from a spreadsheet.
          </label>
          <TextArea
            ref={listBox}
            id="invite-list"
            rows={4}
            value={pasted}
            onChange={(e) => { setPasted(e.target.value); setAnswer(null) }}
            /* In the organisation's own country, from the one owner of it (the-organisations-country.ts): recording 18, F4.D1 showed Kenyan
               names and +254 numbers to an office in Abuja. No made-up names, so nothing is from the wrong place. */
            placeholder={`Their whole name, name@yourcompany.com, ${anExampleNumber(adding.data?.countryCode)}`}
          />
          {open.length > 0 && (
            /* Built from the shared parts (Stack and FlexRow), not a class of its own (no-new-class-without-a-shared-part.spec.ts). */
            <div role="group" aria-labelledby="invite-check-ins" className="nl-join">
              <Stack gap={4}>
                <p id="invite-check-ins" className="gwui-panel-text">Which check-ins do they join? You can leave this for later.</p>
                <FlexRow gap={16} wrap>
                  {open.map((g: any) => (
                    <label key={g.id} className="gwui-check-row">
                      <input
                        type="checkbox"
                        checked={checkIns.includes(g.id)}
                        onChange={(e) => { setCheckIns((was) => (e.target.checked ? [...was, g.id] : was.filter((x) => x !== g.id))); setAnswer(null) }}
                      />{' '}
                      {g.label}
                    </label>
                  ))}
                </FlexRow>
              </Stack>
            </div>
          )}
          <div className="gwui-invite-actions">
            {roles.length > 1 ? (
              <label className="gwui-inline-label">
                Role{' '}
                <Select value={role} onChange={(e) => { setRole(e.target.value); setAnswer(null) }} aria-label="Role" style={{ width: 'auto' }}>
                  {roles.map((v) => <option key={v} value={v}>{ROLE_NAMES[v] ?? v}</option>)}
                </Select>
              </label>
            ) : (
              <span className="gwui-panel-text-muted">They will join as “Takes part”.</span>
            )}
            <label className="gwui-inline-label">
              Team{' '}
              <ATeamPicker value={team} onChange={setTeam} noneSays="No team yet" />
            </label>
            {/* Never drawn greyed out (recording 18, F4.D1): with nothing written yet, it takes you to the box to write in. */}
            <Button disabled={check.isPending || send.isPending} onClick={() => (pasted.trim() ? check.mutate() : listBox.current?.focus())}>
              {check.isPending || send.isPending ? 'Sending…' : 'Send their invitations'}
            </Button>
            <Button kind="quiet" onClick={() => file.current?.click()}>Upload a list</Button>
            <input
              ref={file}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              hidden
              aria-label="Upload a list"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const text = await f.text()
                setPasted((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text))
                setAnswer(null)
                e.target.value = ''
              }}
            />
          </div>
          <Note>{checkIns.length
            ? 'They’ll get a welcome from you to each check-in ticked, with a link to start.'
            : 'They’ll get a welcome from you, with a link to set themselves up.'}</Note>
          {role === 'GUEST' && <Note>Guests only see the check-ins they are added to.</Note>}
          <ThisAddsASeat />
        </Stack>
      </Panel>
      {/* What sending did, straight under the form where the person pressed Send, not under the list of places (recording 19, F1.6:
          "1 person was invited." sat below ten places, out of view). */}
      {answer && (
        <div className="gwui-invite-answer">
          <p className="gwui-panel-text"><b>{answer.summary}</b></p>
          {answer.rows.some((r) => r.result === 'no seat') && <Note>Some of them have no place on your plan. <a href="/billing">See the plans</a></Note>}
          <div>
            {answer.rows.map((r, i) => {
              const how = HOW_IT_READS[r.result] ?? { says: r.result, tone: 'quiet' as const }
              const tone = how.tone === 'good' ? 'proven' : how.tone === 'bad' ? 'concern' : 'plain'
              return (
                <div key={`${r.email}-${i}`} className="gwui-invite-row">
                  <span className="gwui-panel-text">{[r.name?.trim(), r.email, r.phone?.trim()].filter(Boolean).join(', ')}{r.phoneNotSaved ? ` ${r.phoneNotSaved} Their invitation went out; add their number on People.` : ''}</span>
                  <Tag tone={tone}>{answer.preview ? how.says : (how.sent ?? how.says)}</Tag>
                </div>
              )
            })}
          </div>
          {/* SECONDARY, NOT PRIMARY (Hafsah, 30 September): the form's own "Send their invitations"
              button above stays the one primary action on this section; this only appears once
              that button has been pressed and some lines could not go, so two navy buttons would
              otherwise sit on screen together while the reader decides what to do with the rest. */}
          {answer.preview && canGo > 0 && (
            <div className="gwui-invite-actions">
              <Button kind="secondary" disabled={send.isPending} onClick={() => send.mutate()}>
                {send.isPending ? 'Sending…' : canGo === 1 ? 'Send 1 invitation' : `Send ${canGo} invitations`}
              </Button>
            </div>
          )}
        </div>
      )}
      <ThePlacesOnYourPlan />
      </Stack>
    </Section>
  )
}
