import { useCallback, useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PwaUpdatePrompt() {
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const [dismissed, setDismissed] = useState(false)

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,

    onRegisteredSW(_swScriptUrl, registration) {
      if (registration) {
        registrationRef.current = registration
      }
    },
  })

  const checkForUpdate = useCallback(() => {
    const registration = registrationRef.current

    if (!registration || !navigator.onLine) return

    registration.update().catch((error) => {
      console.error('Erreur de vérification PWA :', error)
    })
  }, [])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate()
      }
    }

    const handleOnline = () => {
      checkForUpdate()
    }

    const interval = window.setInterval(() => {
      checkForUpdate()
    }, 15 * 60 * 1000)

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('online', handleOnline)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('online', handleOnline)
    }
  }, [checkForUpdate])

  const handleUpdate = async () => {
    setIsUpdating(true)
    setUpdateError('')

    try {
      await updateServiceWorker(true)
    } catch (error) {
      console.error('Erreur pendant la mise à jour :', error)
      setUpdateError(
        'La mise à jour a échoué. Vérifiez votre connexion Internet et réessayez.'
      )
      setIsUpdating(false)
    }
  }

  if (!needRefresh || dismissed) {
    return null
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        left: 16,
        right: 16,
        bottom: 'max(16px, env(safe-area-inset-bottom))',
        zIndex: 999999,
        display: 'flex',
        justifyContent: 'center',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          padding: 18,
          borderRadius: 14,
          background: '#FFFFFF',
          color: '#222222',
          boxShadow: '0 8px 32px rgba(0,0,0,0.24)',
          border: '1px solid #E5E5E5',
        }}
      >
        <strong style={{ display: 'block', fontSize: 16, marginBottom: 8 }}>
          Nouvelle version disponible
        </strong>

        <p style={{ fontSize: 14, lineHeight: 1.5, margin: '0 0 14px' }}>
          Une nouvelle version de JM GESTION est téléchargée et prête.
          Vous pouvez continuer votre travail et redémarrer l'application
          au moment qui vous convient.
        </p>

        {updateError && (
          <p role="alert" style={{ color: '#B42318', fontSize: 13 }}>
            {updateError}
          </p>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={isUpdating || !navigator.onLine}
            style={{
              flex: 1,
              minWidth: 160,
              background: isUpdating ? '#777777' : '#8F1D1D',
              color: '#FFFFFF',
              border: 0,
              borderRadius: 8,
              padding: '12px 14px',
              fontSize: 14,
              fontWeight: 700,
              cursor: isUpdating ? 'wait' : 'pointer',
            }}
          >
            {isUpdating ? 'Redémarrage...' : 'Mettre à jour'}
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            disabled={isUpdating}
            style={{
              flex: 1,
              minWidth: 120,
              background: '#F1F1F1',
              color: '#333333',
              border: '1px solid #DDDDDD',
              borderRadius: 8,
              padding: '12px 14px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Plus tard
          </button>
        </div>
      </div>
    </div>
  )
}