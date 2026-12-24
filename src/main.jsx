import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './royal-blue.css'
import './responsive.css'
import './broadcast.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
