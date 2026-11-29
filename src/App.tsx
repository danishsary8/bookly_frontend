import { LazyMotion } from 'motion/react'
import AppRoutes from './routes'
import { ThemeProvider } from './contexts/ThemeContext'
import { Toaster } from './components/ui/toaster'
import { SessionWatcher } from './features/auth/SessionWatcher'
import { StagingBanner } from './components/StagingBanner'
import { VisitorAnalytics } from './components/VisitorAnalytics'
import { InstallPrompt } from './components/shell/InstallPrompt'
import { ReferralCapture } from './features/account/ReferralCapture'

const loadMotionFeatures = () => import('./lib/motionFeatures').then((mod) => mod.default)

function App() {
  return (
    <LazyMotion features={loadMotionFeatures}>
      <ThemeProvider>
        <StagingBanner />
        <AppRoutes />
        <ReferralCapture />
        <SessionWatcher />
        <Toaster />
        <VisitorAnalytics />
        <InstallPrompt />
      </ThemeProvider>
    </LazyMotion>
  )
}

export default App
