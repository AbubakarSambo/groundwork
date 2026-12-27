import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
/* The design system's two typefaces, served from this app rather than from Google, so opening a page
   does not tell a third party who is reading it. Only the weights the type scale uses. */
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/400-italic.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource/atkinson-hyperlegible/700-italic.css'
import '@fontsource/literata/400.css'
import '@fontsource/literata/500.css'
import './index.css'
import './styles/prototype.css'
import './styles/product.css'
import './styles/design-rules.css'
/* The design pass of 21 November, off unless this browser switched it on (lib/the-design-pass.ts). */
import './styles/the-design-pass.css'
/* The design system of 23 November: every value in one token file, and the building blocks that read
   only from it. Its classes are drawn only on a page rebuilt with <Page title=...>, so nothing else moves. */
import './styles/tokens.css'
import './components/gw/ui/blocks.css'
/* The new look, one page at a time: the menu everywhere, and any page drawn inside `.nl`. */
import './styles/the-new-fonts.css'
import './styles/the-new-look.css'
import { startTheDesignPass } from './lib/the-design-pass'
import './lib/posthog'
import { sayWhatArrivesPlainly } from './lib/say-what-arrives-plainly'
import { registerServiceWorker } from './lib/service-worker'

startTheDesignPass()
/* The wording only: take this line out once the server writes these sentences plainly itself. */
sayWhatArrivesPlainly()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The offline shell (B-113). Production builds only - see service-worker.ts.
registerServiceWorker()
