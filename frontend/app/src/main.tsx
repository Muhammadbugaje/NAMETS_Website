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

initUiPrefs()
startCacheSync()
initProgressSync()
initMicroInteractions()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={window.location.pathname.startsWith('/dashboard') ? '/dashboard' : '/app'}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
