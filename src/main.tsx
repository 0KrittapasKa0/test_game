import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/noto-sans-thai'
import './index.css'
import './components/Club.css'
import App from './App.tsx'
import { initAudio } from './utils/sound'
import { initProfile } from './utils/storage'

initProfile();
initAudio();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
