import {
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

type RegisterProps = {
  onBack?: () => void
  onRegistered?: () => void
}

type FormData = {
  establishmentName: string
  activityType: string
  city: string
  phone: string
  responsibleName: string
  function: string
  email: string
  password: string
  confirmPassword: string
  acceptTerms: boolean
}

const initialForm: FormData = {
  establishmentName: "",
  activityType: "",
  city: "",
  phone: "",
  responsibleName: "",
  function: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
}

const activities = [
  {
    value: "ecole",
    label: "École",
    icon: "🏫",
  },
  {
    value: "guest-house",
    label: "Maison d'hôtes",
    icon: "🏨",
  },
  {
    value: "restaurant",
    label: "Restaurant",
    icon: "🍽️",
  },
  {
    value: "terrasse",
    label: "Terrasse",
    icon: "🍺",
  },
  {
    value: "salle-fete",
    label: "Salle de fête",
    icon: "🎉",
  },
  {
    value: "boutique",
    label: "Boutique",
    icon: "🛍️",
  },
  {
    value: "quincaillerie",
    label: "Quincaillerie",
    icon: "🔧",
  },
  {
    value: "pharmacie",
    label: "Pharmacie",
    icon: "💊",
  },
  {
    value: "salon",
    label: "Salon",
    icon: "💇",
  },
  {
    value: "gestion-stock",
    label: "Gestion de stock",
    icon: "📦",
  },
]

const steps = [
  {
    number: 1,
    title: "Établissement",
    subtitle: "Votre activité",
  },
  {
    number: 2,
    title: "Responsable",
    subtitle: "Vos informations",
  },
  {
    number: 3,
    title: "Sécurité",
    subtitle: "Votre compte",
  },
  {
    number: 4,
    title: "Confirmation",
    subtitle: "Vérification",
  },
]

export default function Register({
  onBack,
  onRegistered,
}: RegisterProps) {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState<FormData>(initialForm)

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  const updateField = <K extends keyof FormData>(
    field: K,
    value: FormData[K],
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))

    setErrorMessage("")
    setSuccessMessage("")
  }

  const validateStep = (): boolean => {
    setErrorMessage("")

    if (step === 1) {
      if (!form.establishmentName.trim()) {
        setErrorMessage(
          "Veuillez saisir le nom de votre établissement.",
        )
        return false
      }

      if (!form.activityType) {
        setErrorMessage(
          "Veuillez sélectionner le type d'activité.",
        )
        return false
      }

      if (!form.city.trim()) {
        setErrorMessage("Veuillez saisir la ville.")
        return false
      }

      if (!form.phone.trim()) {
        setErrorMessage(
          "Veuillez saisir le numéro de téléphone.",
        )
        return false
      }
    }

    if (step === 2) {
      if (!form.responsibleName.trim()) {
        setErrorMessage(
          "Veuillez saisir le nom du responsable.",
        )
        return false
      }

      if (!form.function.trim()) {
        setErrorMessage(
          "Veuillez saisir la fonction du responsable.",
        )
        return false
      }
    }

    if (step === 3) {
      if (!form.email.trim()) {
        setErrorMessage("Veuillez saisir votre adresse e-mail.")
        return false
      }

      const emailIsValid =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)

      if (!emailIsValid) {
        setErrorMessage(
          "Veuillez saisir une adresse e-mail valide.",
        )
        return false
      }

      if (form.password.length < 6) {
        setErrorMessage(
          "Le mot de passe doit contenir au moins 6 caractères.",
        )
        return false
      }

      if (form.password !== form.confirmPassword) {
        setErrorMessage(
          "Les deux mots de passe ne correspondent pas.",
        )
        return false
      }
    }

    if (step === 4) {
      if (!form.acceptTerms) {
        setErrorMessage(
          "Veuillez accepter les conditions d'utilisation.",
        )
        return false
      }
    }

    return true
  }

  const nextStep = () => {
    if (!validateStep()) return

    setStep((current) => Math.min(current + 1, 4))
  }

  const previousStep = () => {
    setErrorMessage("")
    setSuccessMessage("")
    setStep((current) => Math.max(current - 1, 1))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (!validateStep()) return

    setLoading(true)
    setErrorMessage("")
    setSuccessMessage("")

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: {
            establishmentName:
              form.establishmentName.trim(),
            activityType: form.activityType,
            city: form.city.trim(),
            phone: form.phone.trim(),
            responsibleName:
              form.responsibleName.trim(),
            function: form.function.trim(),
          },
        },
      })

      if (authError) {
        throw authError
      }

      /*
       * Si Supabase retourne un utilisateur,
       * on conserve les informations principales
       * dans user_metadata.
       *
       * Cela évite de dépendre d'une structure
       * de table spécifique avant que ton schéma
       * définitif soit terminé.
       */
      if (authData.user) {
        setSuccessMessage(
          "Votre compte JM GESTION a été créé avec succès.",
        )

        setTimeout(() => {
          if (onRegistered) {
            onRegistered()
          }
        }, 1200)
      } else {
        setSuccessMessage(
          "Compte créé. Vérifiez votre adresse e-mail pour continuer.",
        )
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Une erreur est survenue pendant l'inscription."

      if (
        message.toLowerCase().includes("already registered")
      ) {
        setErrorMessage(
          "Cette adresse e-mail est déjà utilisée.",
        )
      } else {
        setErrorMessage(message)
      }
    } finally {
      setLoading(false)
    }
  }

  const selectedActivity = activities.find(
    (activity) => activity.value === form.activityType,
  )

  return (
    <div style={styles.page}>
      <div style={styles.backgroundGlowOne} />
      <div style={styles.backgroundGlowTwo} />

      <main style={styles.container}>
        <section style={styles.brandSection}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div style={styles.logoWrapper}>
            <div style={styles.logoMark}>
              JM
            </div>
          </div>

          <div style={styles.brandName}>
            JM <span>GESTION</span>
          </div>

          <p style={styles.brandSubtitle}>
            Gestion professionnelle, simple et intelligente.
          </p>

          <div style={styles.brandFeatures}>
            <div style={styles.feature}>
              <span style={styles.featureIcon}>✓</span>
              Gestion centralisée
            </div>

            <div style={styles.feature}>
              <span style={styles.featureIcon}>✓</span>
              Accès sécurisé
            </div>

            <div style={styles.feature}>
              <span style={styles.featureIcon}>✓</span>
              Suivi de vos activités
            </div>
          </div>
        </section>

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <div style={styles.smallTitle}>
                CRÉATION DE COMPTE
              </div>

              <h1 style={styles.title}>
                Créez votre espace
              </h1>

              <p style={styles.description}>
                Configurez votre établissement en quelques étapes.
              </p>
            </div>

            <div style={styles.stepCounter}>
              {step}/4
            </div>
          </div>

          <div style={styles.progressArea}>
            <div style={styles.progressLine}>
              <div
                style={{
                  ...styles.progressValue,
                  width: `${((step - 1) / 3) * 100}%`,
                }}
              />
            </div>

            <div style={styles.steps}>
              {steps.map((item) => {
                const active = step >= item.number

                return (
                  <div
                    key={item.number}
                    style={styles.stepItem}
                  >
                    <div
                      style={{
                        ...styles.stepCircle,
                        ...(active
                          ? styles.stepCircleActive
                          : {}),
                      }}
                    >
                      {step > item.number
                        ? "✓"
                        : item.number}
                    </div>

                    <div
                      style={{
                        ...styles.stepText,
                        ...(active
                          ? styles.stepTextActive
                          : {}),
                      }}
                    >
                      <strong>{item.title}</strong>
                      <span>{item.subtitle}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {errorMessage && (
            <div style={styles.errorBox}>
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div style={styles.successBox}>
              <span>✓</span>
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {step === 1 && (
              <div style={styles.formContent}>
                <div style={styles.sectionIntro}>
                  <div style={styles.sectionIcon}>
                    🏢
                  </div>

                  <div>
                    <h2 style={styles.sectionTitle}>
                      Parlez-nous de votre établissement
                    </h2>

                    <p style={styles.sectionDescription}>
                      Ces informations permettront de
                      personnaliser votre espace JM GESTION.
                    </p>
                  </div>
                </div>

                <label style={styles.label}>
                  Nom de l'établissement *
                </label>

                <input
                  type="text"
                  value={form.establishmentName}
                  onChange={(event) =>
                    updateField(
                      "establishmentName",
                      event.target.value,
                    )
                  }
                  placeholder="Ex. Institut La Réussite"
                  style={styles.input}
                />

                <label style={styles.label}>
                  Type d'activité *
                </label>

                <div style={styles.activityGrid}>
                  {activities.map((activity) => {
                    const selected =
                      form.activityType === activity.value

                    return (
                      <button
                        key={activity.value}
                        type="button"
                        onClick={() =>
                          updateField(
                            "activityType",
                            activity.value,
                          )
                        }
                        style={{
                          ...styles.activityCard,
                          ...(selected
                            ? styles.activityCardSelected
                            : {}),
                        }}
                      >
                        <span style={styles.activityIcon}>
                          {activity.icon}
                        </span>

                        <span>{activity.label}</span>

                        {selected && (
                          <span
                            style={styles.activityCheck}
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>

                <div style={styles.twoColumns}>
                  <div>
                    <label style={styles.label}>
                      Ville *
                    </label>

                    <input
                      type="text"
                      value={form.city}
                      onChange={(event) =>
                        updateField(
                          "city",
                          event.target.value,
                        )
                      }
                      placeholder="Ex. Likasi"
                      style={styles.input}
                    />
                  </div>

                  <div>
                    <label style={styles.label}>
                      Téléphone *
                    </label>

                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(event) =>
                        updateField(
                          "phone",
                          event.target.value,
                        )
                      }
                      placeholder="Ex. 08 XX XX XX XX"
                      style={styles.input}
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div style={styles.formContent}>
                <div style={styles.sectionIntro}>
                  <div style={styles.sectionIcon}>
                    👤
                  </div>

                  <div>
                    <h2 style={styles.sectionTitle}>
                      Responsable de l'établissement
                    </h2>

                    <p style={styles.sectionDescription}>
                      Indiquez les informations de la personne
                      responsable du compte.
                    </p>
                  </div>
                </div>

                <label style={styles.label}>
                  Nom complet du responsable *
                </label>

                <input
                  type="text"
                  value={form.responsibleName}
                  onChange={(event) =>
                    updateField(
                      "responsibleName",
                      event.target.value,
                    )
                  }
                  placeholder="Ex. Jean Mwema"
                  style={styles.input}
                />

                <label style={styles.label}>
                  Fonction *
                </label>

                <select
                  value={form.function}
                  onChange={(event) =>
                    updateField(
                      "function",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                >
                  <option value="">
                    Sélectionner une fonction
                  </option>
                  <option value="Directeur">
                    Directeur
                  </option>
                  <option value="Gérant">
                    Gérant
                  </option>
                  <option value="Propriétaire">
                    Propriétaire
                  </option>
                  <option value="Administrateur">
                    Administrateur
                  </option>
                  <option value="Comptable">
                    Comptable
                  </option>
                  <option value="Responsable">
                    Responsable
                  </option>
                  <option value="Autre">
                    Autre
                  </option>
                </select>

                <div style={styles.infoBox}>
                  <span style={styles.infoIcon}>💡</span>

                  <p style={styles.infoText}>
                    Le responsable pourra administrer
                    l'établissement et gérer les utilisateurs
                    autorisés depuis JM GESTION.
                  </p>
                </div>
              </div>
            )}

            {step === 3 && (
              <div style={styles.formContent}>
                <div style={styles.sectionIntro}>
                  <div style={styles.sectionIcon}>
                    🔐
                  </div>

                  <div>
                    <h2 style={styles.sectionTitle}>
                      Sécurisez votre compte
                    </h2>

                    <p style={styles.sectionDescription}>
                      Utilisez une adresse e-mail et un mot de
                      passe que vous pouvez conserver en sécurité.
                    </p>
                  </div>
                </div>

                <label style={styles.label}>
                  Adresse e-mail *
                </label>

                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    updateField(
                      "email",
                      event.target.value,
                    )
                  }
                  placeholder="exemple@email.com"
                  autoComplete="email"
                  style={styles.input}
                />

                <label style={styles.label}>
                  Mot de passe *
                </label>

                <div style={styles.passwordWrapper}>
                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={form.password}
                    onChange={(event) =>
                      updateField(
                        "password",
                        event.target.value,
                      )
                    }
                    placeholder="Minimum 6 caractères"
                    autoComplete="new-password"
                    style={styles.passwordInput}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (value) => !value,
                      )
                    }
                    style={styles.eyeButton}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </button>
                </div>

                <label style={styles.label}>
                  Confirmer le mot de passe *
                </label>

                <div style={styles.passwordWrapper}>
                  <input
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    value={form.confirmPassword}
                    onChange={(event) =>
                      updateField(
                        "confirmPassword",
                        event.target.value,
                      )
                    }
                    placeholder="Retapez votre mot de passe"
                    autoComplete="new-password"
                    style={styles.passwordInput}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        (value) => !value,
                      )
                    }
                    style={styles.eyeButton}
                  >
                    {showConfirmPassword
                      ? "🙈"
                      : "👁️"}
                  </button>
                </div>

                <div style={styles.securityTips}>
                  <div>
                    <span>✓</span>
                    Au moins 6 caractères
                  </div>

                  <div>
                    <span>✓</span>
                    Gardez votre mot de passe confidentiel
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div style={styles.formContent}>
                <div style={styles.confirmationHero}>
                  <div style={styles.confirmationIcon}>
                    ✓
                  </div>

                  <h2 style={styles.confirmationTitle}>
                    Vérifiez vos informations
                  </h2>

                  <p style={styles.confirmationDescription}>
                    Tout est prêt. Vérifiez les informations
                    avant de créer votre compte.
                  </p>
                </div>

                <div style={styles.summary}>
                  <SummaryRow
                    icon="🏢"
                    label="Établissement"
                    value={form.establishmentName}
                  />

                  <SummaryRow
                    icon={
                      selectedActivity?.icon || "📊"
                    }
                    label="Activité"
                    value={
                      selectedActivity?.label ||
                      form.activityType
                    }
                  />

                  <SummaryRow
                    icon="📍"
                    label="Ville"
                    value={form.city}
                  />

                  <SummaryRow
                    icon="📞"
                    label="Téléphone"
                    value={form.phone}
                  />

                  <SummaryRow
                    icon="👤"
                    label="Responsable"
                    value={form.responsibleName}
                  />

                  <SummaryRow
                    icon="💼"
                    label="Fonction"
                    value={form.function}
                  />

                  <SummaryRow
                    icon="✉️"
                    label="E-mail"
                    value={form.email}
                  />
                </div>

                <label style={styles.termsBox}>
                  <input
                    type="checkbox"
                    checked={form.acceptTerms}
                    onChange={(event) =>
                      updateField(
                        "acceptTerms",
                        event.target.checked,
                      )
                    }
                    style={styles.checkbox}
                  />

                  <span>
                    J'accepte les conditions d'utilisation
                    et la politique de confidentialité de
                    JM GESTION.
                  </span>
                </label>
              </div>
            )}

            <div style={styles.actions}>
              {step > 1 ? (
                <button
                  type="button"
                  onClick={previousStep}
                  style={styles.secondaryButton}
                  disabled={loading}
                >
                  ← Précédent
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBack}
                  style={styles.secondaryButton}
                  disabled={loading}
                >
                  ← Retour
                </button>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  style={styles.primaryButton}
                  disabled={loading}
                >
                  Continuer
                  <span>→</span>
                </button>
              ) : (
                <button
                  type="submit"
                  style={styles.primaryButton}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span style={styles.spinner} />
                      Création...
                    </>
                  ) : (
                    <>
                      Créer mon compte
                      <span>✓</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </form>

          <div style={styles.footer}>
            <span>JM GESTION</span>
            <span>•</span>
            <span>Gestion professionnelle</span>
          </div>
        </section>
      </main>

      <style>
        {`
          @keyframes spin {
            from {
              transform: rotate(0deg);
            }
            to {
              transform: rotate(360deg);
            }
          }

          @media (max-width: 850px) {
            .register-container {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 600px) {
            .register-card {
              padding: 22px !important;
            }

            .register-steps {
              gap: 5px !important;
            }

            .register-step-text {
              display: none !important;
            }

            .register-two-columns {
              grid-template-columns: 1fr !important;
            }

            .register-activity-grid {
              grid-template-columns: 1fr 1fr !important;
            }
          }
        `}
      </style>
    </div>
  )
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.summaryRow}>
      <div style={styles.summaryIcon}>
        {icon}
      </div>

      <div style={styles.summaryLabel}>
        {label}
      </div>

      <div style={styles.summaryValue}>
        {value || "Non renseigné"}
      </div>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #eef4ff 0%, #f8fafc 50%, #eef2ff 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "30px 18px",
    position: "relative",
    overflow: "hidden",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: "#0f172a",
  },

  backgroundGlowOne: {
    position: "absolute",
    width: "420px",
    height: "420px",
    borderRadius: "50%",
    background: "rgba(37, 99, 235, 0.08)",
    top: "-180px",
    right: "-130px",
    filter: "blur(10px)",
  },

  backgroundGlowTwo: {
    position: "absolute",
    width: "350px",
    height: "350px",
    borderRadius: "50%",
    background: "rgba(14, 165, 233, 0.07)",
    bottom: "-170px",
    left: "-120px",
    filter: "blur(10px)",
  },

  container: {
    width: "100%",
    maxWidth: "1180px",
    display: "grid",
    gridTemplateColumns: "320px minmax(0, 1fr)",
    gap: "30px",
    alignItems: "stretch",
    position: "relative",
    zIndex: 1,
  },

  brandSection: {
    background:
      "linear-gradient(160deg, #0f172a 0%, #172554 55%, #1e40af 100%)",
    borderRadius: "28px",
    padding: "34px 28px",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    minHeight: "680px",
    boxShadow:
      "0 25px 60px rgba(15, 23, 42, 0.20)",
  },

  backButton: {
    alignSelf: "flex-start",
    border: "1px solid rgba(255,255,255,0.18)",
    background: "rgba(255,255,255,0.08)",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "9px 14px",
    cursor: "pointer",
    fontSize: "14px",
  },

  logoWrapper: {
    marginTop: "70px",
    marginBottom: "18px",
  },

  logoMark: {
    width: "78px",
    height: "78px",
    borderRadius: "22px",
    background:
      "linear-gradient(135deg, #3b82f6, #06b6d4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    fontWeight: 900,
    letterSpacing: "-1px",
    boxShadow:
      "0 15px 35px rgba(37, 99, 235, 0.35)",
  },

  brandName: {
    fontSize: "30px",
    fontWeight: 900,
    letterSpacing: "-1px",
  },

  brandNameSpan: {},

  brandSubtitle: {
    color: "#cbd5e1",
    lineHeight: 1.7,
    marginTop: "12px",
    maxWidth: "250px",
    fontSize: "15px",
  },

  brandFeatures: {
    marginTop: "auto",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },

  feature: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    color: "#e2e8f0",
    fontSize: "14px",
  },

  featureIcon: {
    width: "25px",
    height: "25px",
    borderRadius: "50%",
    background: "rgba(255,255,255,0.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#93c5fd",
    fontWeight: 800,
  },

  card: {
    background: "#ffffff",
    borderRadius: "28px",
    padding: "34px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.12)",
    border: "1px solid #e2e8f0",
    overflow: "hidden",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
  },

  smallTitle: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.3px",
    marginBottom: "8px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.2,
    fontWeight: 850,
    letterSpacing: "-0.7px",
  },

  description: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  stepCounter: {
    minWidth: "48px",
    height: "48px",
    borderRadius: "15px",
    background: "#eff6ff",
    color: "#2563eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
  },

  progressArea: {
    marginTop: "32px",
    marginBottom: "30px",
  },

  progressLine: {
    height: "5px",
    borderRadius: "20px",
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressValue: {
    height: "100%",
    background:
      "linear-gradient(90deg, #2563eb, #06b6d4)",
    borderRadius: "20px",
    transition: "width 0.3s ease",
  },

  steps: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "12px",
    marginTop: "15px",
  },

  stepItem: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    minWidth: 0,
  },

  stepCircle: {
    width: "32px",
    height: "32px",
    flexShrink: 0,
    borderRadius: "50%",
    background: "#f1f5f9",
    color: "#94a3b8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: 800,
    border: "1px solid #e2e8f0",
  },

  stepCircleActive: {
    background: "#2563eb",
    color: "#ffffff",
    borderColor: "#2563eb",
  },

  stepText: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    color: "#94a3b8",
    fontSize: "11px",
  },

  stepTextActive: {
    color: "#334155",
  },

  errorBox: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "12px",
    padding: "12px 14px",
    marginBottom: "20px",
    fontSize: "13px",
  },

  successBox: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    borderRadius: "12px",
    padding: "12px 14px",
    marginBottom: "20px",
    fontSize: "13px",
  },

  formContent: {
    minHeight: "430px",
  },

  sectionIntro: {
    display: "flex",
    gap: "15px",
    alignItems: "flex-start",
    marginBottom: "25px",
  },

  sectionIcon: {
    width: "48px",
    height: "48px",
    flexShrink: 0,
    borderRadius: "15px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  sectionTitle: {
    margin: "2px 0 5px",
    fontSize: "18px",
    fontWeight: 800,
  },

  sectionDescription: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  label: {
    display: "block",
    marginBottom: "8px",
    marginTop: "17px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    height: "48px",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "0 14px",
    outline: "none",
    fontSize: "14px",
    color: "#0f172a",
    background: "#ffffff",
    transition: "border-color 0.2s ease",
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "15px",
  },

  activityGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(5, 1fr)",
    gap: "10px",
  },

  activityCard: {
    position: "relative",
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "13px",
    minHeight: "82px",
    padding: "10px 7px",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    color: "#334155",
    fontSize: "11px",
    fontWeight: 700,
    transition: "all 0.2s ease",
  },

  activityCardSelected: {
    borderColor: "#2563eb",
    background: "#eff6ff",
    color: "#1d4ed8",
    boxShadow:
      "0 6px 15px rgba(37, 99, 235, 0.10)",
  },

  activityIcon: {
    fontSize: "22px",
  },

  activityCheck: {
    position: "absolute",
    top: "5px",
    right: "6px",
    width: "17px",
    height: "17px",
    borderRadius: "50%",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  infoBox: {
    display: "flex",
    gap: "11px",
    alignItems: "flex-start",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
    padding: "14px",
    marginTop: "25px",
  },

  infoIcon: {
    fontSize: "18px",
  },

  infoText: {
    margin: 0,
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  passwordWrapper: {
    position: "relative",
  },

  passwordInput: {
    width: "100%",
    boxSizing: "border-box",
    height: "48px",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "0 48px 0 14px",
    outline: "none",
    fontSize: "14px",
    color: "#0f172a",
  },

  eyeButton: {
    position: "absolute",
    right: "5px",
    top: "5px",
    width: "38px",
    height: "38px",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    borderRadius: "8px",
    fontSize: "16px",
  },

  securityTips: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "20px",
    color: "#64748b",
    fontSize: "12px",
  },

  confirmationHero: {
    textAlign: "center",
    padding: "5px 0 20px",
  },

  confirmationIcon: {
    width: "62px",
    height: "62px",
    margin: "0 auto 13px",
    borderRadius: "50%",
    background: "#dcfce7",
    color: "#16a34a",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    fontWeight: 900,
  },

  confirmationTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
  },

  confirmationDescription: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
    maxWidth: "500px",
    margin: "8px auto 0",
  },

  summary: {
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    overflow: "hidden",
    marginTop: "10px",
  },

  summaryRow: {
    display: "grid",
    gridTemplateColumns: "35px 115px 1fr",
    alignItems: "center",
    gap: "10px",
    minHeight: "46px",
    padding: "6px 13px",
    borderBottom: "1px solid #f1f5f9",
  },

  summaryIcon: {
    fontSize: "17px",
  },

  summaryLabel: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  summaryValue: {
    color: "#0f172a",
    fontSize: "13px",
    fontWeight: 600,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  termsBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    marginTop: "20px",
    padding: "14px",
    background: "#f8fafc",
    borderRadius: "12px",
    color: "#475569",
    fontSize: "12px",
    lineHeight: 1.6,
    cursor: "pointer",
  },

  checkbox: {
    width: "17px",
    height: "17px",
    marginTop: "1px",
    accentColor: "#2563eb",
  },

  actions: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    marginTop: "28px",
    paddingTop: "20px",
    borderTop: "1px solid #f1f5f9",
  },

  secondaryButton: {
    height: "48px",
    padding: "0 20px",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
  },

  primaryButton: {
    minWidth: "155px",
    height: "48px",
    padding: "0 20px",
    borderRadius: "12px",
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    fontWeight: 800,
    fontSize: "13px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.22)",
  },

  spinner: {
    width: "16px",
    height: "16px",
    border: "2px solid rgba(255,255,255,0.4)",
    borderTopColor: "#ffffff",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },

  footer: {
    display: "flex",
    justifyContent: "center",
    gap: "8px",
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "24px",
  },
}