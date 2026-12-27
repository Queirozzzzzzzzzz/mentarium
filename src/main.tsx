import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserPreferenceStore } from './persistence/preferences.ts'
import { connectPlatform } from './platform/index.ts'
import { App } from './ui/App.tsx'
import { leaveStaleLayer } from './ui/useLayer.ts'
import './ui/app.css'

const store = createBrowserPreferenceStore(window.localStorage, 'mentarium-preferences')

leaveStaleLayer()
connectPlatform()
createRoot(document.getElementById('root')!).render(<StrictMode><App store={store} /></StrictMode>)
