/** Said while a report is being shared, which can take minutes. It used to be a grey button with nothing said (25 December 2026). */
export function SharingNow() {
  return (
    <p className="nl-sharing" role="status">
      <i aria-hidden /><span><b>Sharing this report now.</b> It can take a few minutes.</span>
    </p>
  )
}
