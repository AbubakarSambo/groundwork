/**
 * WHETHER THE SIDEBAR WAS FOLDED, REMEMBERED ON THIS DEVICE.
 *
 * Folding the sidebar away used to last until the next page load, so somebody who liked it folded
 * folded it again every visit. It is a convenience for one screen, not a setting that should follow a
 * person to their phone, so it lives in this browser only.
 *
 * Browser storage can be missing or refuse (a private window, blocked site data), and then the
 * sidebar follows the window: open on a wide screen, folded to its icons on a narrow one.
 */
/* Starts with `gw-`, so signing out sweeps it with everything else this app wrote (see
   what-signing-out-takes-with-it). On a shared computer the next person starts with it open. */
const KEY = 'gw-sidebar-folded'

/**
 * What the person chose last time: true folded, false open, null if they never chose. Only the fold
 * button writes it, so a sidebar folded because the window was narrow is not remembered as a choice.
 */
export function sidebarChoice(): boolean | null {
  try {
    const v = window.localStorage.getItem(KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch {
    return null
  }
}

export function rememberSidebarFolded(folded: boolean): void {
  try {
    window.localStorage.setItem(KEY, folded ? '1' : '0')
  } catch {
    /* Nothing to do: next time it follows the window's width. */
  }
}
