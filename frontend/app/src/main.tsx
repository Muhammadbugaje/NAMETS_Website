import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import './polish.css'
import { initUiPrefs } from './lib/prefs'
import { startCacheSync } from './lib/cache-sync'
import { initProgressSync } from './lib/progress'
import { initMicroInteractions } from './lib/micro'

try { sessionStorage.removeItem('namets:fresh-page') } catch { /* storage blocked */ }
initUiPrefs()
startCacheSync()
initProgressSync()
initMicroInteractions()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={window.location.pathname.startsWith('/dashboard') ? '/dashboard' : '/app'}
      // Keep the current page on screen while the next one downloads.
      future={{ v7_startTransition: true }}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
