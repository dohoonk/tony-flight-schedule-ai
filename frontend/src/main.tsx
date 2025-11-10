import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { MuiProvider } from './providers/MuiProvider'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MuiProvider>
      <App />
    </MuiProvider>
  </React.StrictMode>,
)

