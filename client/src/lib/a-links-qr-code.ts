import { useEffect, useState } from 'react'

/**
 * A LINK'S QR CODE, MADE IN ONE PLACE (20-day run day 01, D-013).
 *
 * The QR code is drawn from the link itself, so it exists exactly when the link does: no link, no code. A check-in's share
 * section, its join link and the organisation's invite link under People all read it from here.
 */
export function useALinksQrCode(url: string | null): string | null {
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    setQr(null)
    if (!url) return
    let live = true
    import('qrcode').then((Q) => Q.toDataURL(url, { width: 360, margin: 1 }).then((d) => { if (live) setQr(d) }).catch(() => {})).catch(() => {})
    return () => { live = false }
  }, [url])
  return url ? qr : null
}
