import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserPreferenceStore } from './persistence/preferences.ts'
import { App } from './ui/App.tsx'
import './ui/app.css'

const store = createBrowserPreferenceStore(window.localStorage, 'mentarium-preferences')

createRoot(document.getElementById('root')!).render(<StrictMode><App store={store} /></StrictMode>)
