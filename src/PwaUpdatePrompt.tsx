import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function PwaUpdatePrompt() {
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const intervalRef = useRef<number | null>(null)

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,

    onRegisteredSW(_swScriptUrl, registration) {
      if (!registration) return

      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current)
      }

      // Vérifier les nouvelles versions toutes les heures.
      intervalRef.current = window.setInterval(() => {
        if (navigator.onLine) {
          registration.update().catch((error) => {
            console.error('Erreur de vérification PWA :', error)
          })
        }
      }, 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current)
      }
    }
  }, [])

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

  if (!needRefresh) {
    return null
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pwa-update-title"
      aria-describedby="pwa-update-description"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(0, 0, 0, 0.82)',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          padding: 28,
          borderRadius: 16,
          background: '#FFFFFF',
          color: '#222222',
          textAlign: 'center',
          boxShadow: '0 12px 40px rgba(0,0,0,0.30)',
        }}
      >
        <div
          style={{
            fontSize: 38,
            marginBottom: 14,
          }}
        >
          ↻
        </div>

        <strong
          id="pwa-update-title"
          style={{
            display: 'block',
            fontSize: 21,
            marginBottom: 14,
          }}
        >
          Mise à jour obligatoire
        </strong>

        <p
          id="pwa-update-description"
          style={{
            fontSize: 15,
            lineHeight: 1.6,
            margin: '0 0 20px',
          }}
        >
          Une nouvelle version de JM GESTION est disponible.
          Pour continuer à utiliser l'application, veuillez effectuer
          la mise à jour.
        </p>

        {updateError && (
          <p
            role="alert"
            style={{
              color: '#B42318',
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            {updateError}
          </p>
        )}

        {!navigator.onLine && (
          <p
            style={{
              color: '#8A5A00',
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            Vérifiez votre connexion Internet si le téléchargement
            de la mise à jour n'est pas encore terminé.
          </p>
        )}

        <button
          type="button"
          onClick={handleUpdate}
          disabled={isUpdating}
          style={{
            width: '100%',
            background: isUpdating ? '#777777' : '#8F1D1D',
            color: '#FFFFFF',
            border: 0,
            borderRadius: 9,
            padding: '14px 18px',
            fontSize: 15,
            fontWeight: 700,
            cursor: isUpdating ? 'wait' : 'pointer',
            opacity: isUpdating ? 0.8 : 1,
          }}
        >
          {isUpdating
            ? 'Mise à jour en cours...'
            : 'Mettre à jour maintenant'}
        </button>

        <p
          style={{
            fontSize: 12,
            color: '#777777',
            margin: '16px 0 0',
          }}
        >
          Veuillez patienter pendant le redémarrage de JM GESTION.
        </p>
      </div>
    </div>
  )
}
