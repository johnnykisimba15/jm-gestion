import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PwaUpdatePrompt() {
  const [dismissed, setDismissed] = useState(false)

  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW()

  if (dismissed || (!needRefresh && !offlineReady)) {
    return null
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        right: 20,
        left: 20,
        zIndex: 99999,
        maxWidth: 420,
        marginLeft: 'auto',
        padding: 18,
        borderRadius: 14,
        background: '#FFFFFF',
        color: '#222222',
        boxShadow: '0 8px 30px rgba(0,0,0,0.20)',
        border: '1px solid #E5E5E5',
      }}
    >
      <strong style={{ display: 'block', marginBottom: 8 }}>
        JM GESTION
      </strong>

      <p style={{ margin: '0 0 14px' }}>
        {needRefresh
          ? 'Une nouvelle version est disponible. Voulez-vous mettre à jour l’application ?'
          : 'JM GESTION est prête à utiliser ses fichiers disponibles hors connexion.'}
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {needRefresh && (
          <button
            onClick={() => updateServiceWorker(true)}
            style={{
              background: '#8F1D1D',
              color: '#FFFFFF',
              border: 0,
              borderRadius: 8,
              padding: '10px 16px',
              cursor: 'pointer',
            }}
          >
            Mettre à jour
          </button>
        )}

        <button
          onClick={() => setDismissed(true)}
          style={{
            background: '#EEEEEE',
            color: '#222222',
            border: 0,
            borderRadius: 8,
            padding: '10px 16px',
            cursor: 'pointer',
          }}
        >
          {needRefresh ? 'Plus tard' : 'Fermer'}
        </button>
      </div>
    </div>
  )
}
