import { useQuery } from '@tanstack/react-query'
import { groundsApi, type ATemplate } from '@/api/grounds'
import { Page, PageTitle, Note, OpenRow, OpenRows } from '@/components/gw/ui'
import { NotFoundPage } from '@/pages/notfound/NotFoundPage'

/**
 * THE TEMPLATE LIBRARY (B1, templates.jpg; Release 4: "the 13 templates attachable to any team"). Every template, then the chosen
 * one in full: what one piece of work is, its shape, how it rolls up, what verifies it and its stall rule; the ladder of stages with
 * what each needs, what verifies it and what the check-in asks; its targets and how each reads; how claims get inflated in this work;
 * and rules a lead might say. Where the organisation does not have Release 4 on, it says so and shows none.
 */
export function TemplatesPage() {
  const q = useQuery({ queryKey: ['templates'], queryFn: groundsApi.templates, staleTime: 5 * 60_000 })
  const templates: ATemplate[] = q.data?.templates ?? []
  /* Off for this organisation: the page is not there, and nothing says a switch exists (switches are Groundwork's own, 25 October). */
  if (q.data && !q.data.on) return <NotFoundPage />
  return (
    <Page>
      <PageTitle title="Template library" subtitle="A template sets what is tracked, its stages, how targets read, how it rolls up and what the check-in asks. The lead attaches one in People." />
      {q.isLoading && <Note>Loading the templates.</Note>}
      {templates.length > 0 && (
        <>
          <OpenRows label="Templates">
            {templates.map((x) => (
              <OpenRow key={x.id} name={x.name} sub={x.aim}><ATemplatesParts t={x} /></OpenRow>
            ))}
          </OpenRows>
          <Note>Templates are starting points. Every part is confirmed or changed by the lead, and the board, reports and check-ins follow it.</Note>
        </>
      )}
    </Page>
  )
}

function ATemplatesParts({ t }: { t: ATemplate }) {
  return (
    <div className="nl-template">
            <div >
              <dl className="gw-template-facts">
                <div><dt>Unit of work</dt><dd>{t.unitOfWork}</dd></div>
                <div><dt>Shape on the board</dt><dd>{t.shape}</dd></div>
                <div><dt>Rolls up by</dt><dd>{t.rollsUpBy}</dd></div>
                <div><dt>Verified by</dt><dd>{t.verifiedBy}</dd></div>
                <div><dt>Stall rule</dt><dd>{t.stallRule}</dd></div>
              </dl>
            </div>
            <h3>The ladder</h3>
              <div>
                {t.ladder.map((s) => (
                  <div key={s.stage} className="nl-step-of"><b>{s.stage}</b><p><b>What it needs</b> {s.needs}</p><p><b>What shows it</b> {s.verifiedBy}</p><p><b>What we ask</b> {s.asks}</p></div>
                ))}
              </div>
            
            <h3>Targets, and how each reads</h3>
              <div className="gw-ruled-rows">
                {t.targets.map((x) => <p key={x.name} className="t-small gw-template-target"><b>{x.name}</b><span className="mut">{x.reads}</span><span>{x.value}</span></p>)}
              </div>
            
            <h3>How claims get inflated in this work</h3>
              <div className="gw-ruled-rows">
                {t.howClaimsGetInflated.map((x) => <p key={x.name} className="t-small"><b>{x.name}.</b> {x.says}</p>)}
              </div>
            
            <h3>Rules a lead might say, picked up and confirmed</h3>
              <div className="gw-ruled-rows">
                {t.rulesALeadMightSay.map((x) => <p key={x.said} className="t-small"><span className="quote">{x.said}</span> <span className="mut">{x.means}.</span></p>)}
              </div>
            
    </div>
  )
}
