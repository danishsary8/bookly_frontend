import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './fonts'
import './index.css'
import App from './App.tsx'
import { QueryProvider } from './api/QueryProvider'
import { initMonitoring } from './lib/monitoring'
import { syncReducedMotion } from './lib/reducedMotion'
import { ensureLanguageLoaded, getLanguage } from './i18n'

import { dismissSplash } from './lib/splash'

initMonitoring()
syncReducedMotion()

void ensureLanguageLoaded(getLanguage()).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryProvider>
    </StrictMode>,
  )

  // The app has painted underneath: let the splash finish its opening and leave.
  requestAnimationFrame(dismissSplash)
})

// Register after the initial load so offline setup stays off the render path.
if (import.meta.env.PROD && location.pathname === "/" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/bookly-worker.js").catch(() => {
      // Installation is optional. The storefront still works without the worker.
    });
  }, { once: true });
}
