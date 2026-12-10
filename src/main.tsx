import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import PwaUpdatePrompt from './PwaUpdatePrompt'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <>
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '100vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'Arial, sans-serif',
              color: '#8F1D1D',
              fontWeight: 600,
            }}
          >
            Chargement de JM GESTION...
          </div>
        }
      >
        <App />
      </Suspense>
      <PwaUpdatePrompt />
    </>
  </StrictMode>,
)