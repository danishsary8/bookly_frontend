import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './fonts'
import './index.css'
import App from './App.tsx'
import { QueryProvider } from './api/QueryProvider'
import { initMonitoring } from './lib/monitoring'
import { syncReducedMotion } from './lib/reducedMotion'

import { dismissSplash } from './lib/splash'
import { registerServiceWorker } from './lib/installPrompt'

initMonitoring()
syncReducedMotion()
registerServiceWorker()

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
