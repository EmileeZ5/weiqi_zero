import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ScrollIntro from './ScrollIntro.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ScrollIntro />
    <App />
  </StrictMode>,
)
