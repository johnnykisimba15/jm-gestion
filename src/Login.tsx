
import {
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

interface LoginProps {
  onBack?: () => void
}

type AccessType =
  | "administration"
  | "gerant"
  | "vendeur"
  | "Caissier"
  | "Employé"

const ACCESS_OPTIONS: Array<{
  key: AccessType
  label: string
}> = [
  { key: "administration", label: "Administration" },
  { key: "gerant", label: "Gérant" },
  { key: "vendeur", label: "Vendeur" },
  { key: "Caissier", label: "Caissier" },
  { key: "Employé", label: "Employé" },
]

const JM_LOGO = "/jm-digital-logo.png"

const BLACK = "#111111"
const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const WHITE = "#FFFFFF"

export default function Login({ onBack }: LoginProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [accessType, setAccessType] =
    useState<AccessType>("administration")

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    setError("")
    setSuccess("")

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail || !password) {
      setError(
        "Veuillez renseigner votre adresse e-mail et votre mot de passe.",
      )
      return
    }

    setLoading(true)

    try {
      const { error: authError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })

      if (authError) throw authError

      if (remember) {
        localStorage.setItem("jm_gestion_remember", "1")
      } else {
        localStorage.removeItem("jm_gestion_remember")
      }

      setSuccess(
        "Connexion réussie. Ouverture de votre espace…",
      )
    } catch (err) {
      console.error("Erreur de connexion :", err)
      setError(
        "Adresse e-mail ou mot de passe incorrect.",
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPassword() {
    setError("")
    setSuccess("")

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail) {
      setError(
        "Saisissez d'abord votre adresse e-mail.",
      )
      return
    }

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          cleanEmail,
        )

      if (resetError) throw resetError

      setSuccess(
        "Un lien de réinitialisation a été envoyé à votre adresse e-mail.",
      )
    } catch (err) {
      console.error(
        "Erreur réinitialisation :",
        err,
      )
      setError(
        "Impossible d'envoyer le lien de réinitialisation pour le moment.",
      )
    }
  }

  const activities = [
    ["\uD83C\uDF93", "École"],
    ["\uD83C\uDF93", "Université"],
    ["⌂", "Guest-house"],
    ["\uD83C\uDF74", "Restaurant"],
    ["▣", "Boutique"],
    ["\uD83E\uDDFA", "Pressing"],
    ["+", "Plus d'activités"],
  ]

  return (
    <div style={loginStyles.page}>
      <div className="jm-login-shell" style={loginStyles.shell}>
        <aside className="jm-login-hero" style={loginStyles.hero}>
          <div style={loginStyles.heroGlow} />

          <div style={loginStyles.heroTop}>
            <img
              src={JM_LOGO}
              alt="Logo officiel JM DIGITAL"
              style={loginStyles.heroLogo}
            />

            <div style={loginStyles.brandText}>
              <strong>JM GESTION</strong>
              <span>
                Conception • Développement • Solutions numériques
              </span>
            </div>
          </div>

          <div style={loginStyles.heroContent}>
            <div style={loginStyles.pill}>
              JM GESTION • ESPACE SÉCURISÉ
            </div>

            <h1 style={loginStyles.heroTitle}>
              Bienvenue dans
              <br />
              votre espace.
            </h1>

            <p style={loginStyles.heroDescription}>
              Connectez-vous pour accéder à votre espace
              de gestion et piloter votre activité en toute
              simplicité.
            </p>

            <div style={loginStyles.accessSelector}>
              {ACCESS_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() =>
                    setAccessType(option.key)
                  }
                  aria-pressed={
                    accessType === option.key
                  }
                  style={{
                    ...loginStyles.accessOption,
                    ...(accessType === option.key
                      ? loginStyles.accessOptionActive
                      : {}),
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div style={loginStyles.activityPills}>
              {activities.map(([icon, label]) => (
                <span key={label}>
                  <b>{icon}</b>
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div style={loginStyles.heroFoot}>
            <b>JM GESTION</b>
            <span>
              Une solution complète pour la gestion de
              votre établissement.
            </span>
          </div>
        </aside>

        <main style={loginStyles.formSide}>
          <div style={loginStyles.formWrap}>
            <button
              type="button"
              onClick={onBack}
              style={loginStyles.back}
            >
              ← Accueil
            </button>

            <div style={loginStyles.formLogoWrap}>
              <img
                src={JM_LOGO}
                alt="Logo officiel JM DIGITAL"
                style={loginStyles.formLogo}
              />
            </div>

            <div style={loginStyles.formHeading}>
              <div style={loginStyles.formEyebrow}>
                ACCÈS À VOTRE ESPACE
              </div>

              <h2 style={loginStyles.formTitle}>
                Connexion
              </h2>

              <p style={loginStyles.formDescription}>
                Accédez à votre espace de gestion.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                style={loginStyles.alert}
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                style={loginStyles.success}
              >
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <label style={loginStyles.field}>
                <span>Adresse e-mail</span>

                <div style={loginStyles.inputWrap}>
                  <span
                    aria-hidden="true"
                    style={loginStyles.inputIcon}
                  >
                    ✉
                  </span>

                  <input
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    type="email"
                    placeholder="exemple@domaine.com"
                    style={loginStyles.input}
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              <label style={loginStyles.field}>
                <span>Mot de passe</span>

                <div style={loginStyles.inputWrap}>
                  <span
                    aria-hidden="true"
                    style={loginStyles.inputIcon}
                  >
                    ⌑
                  </span>

                  <input
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    placeholder="Votre mot de passe"
                    style={loginStyles.input}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                    style={loginStyles.eye}
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {showPassword ? "Masquer" : "Voir"}
                  </button>
                </div>
              </label>

              <div style={loginStyles.options}>
                <label style={loginStyles.remember}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) =>
                      setRemember(event.target.checked)
                    }
                  />
                  <span>Se souvenir de moi</span>
                </label>

                <button
                  type="button"
                  onClick={handleResetPassword}
                  style={loginStyles.linkButton}
                >
                  Mot de passe oublié ?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  ...loginStyles.submit,
                  opacity: loading ? 0.65 : 1,
                  cursor: loading
                    ? "not-allowed"
                    : "pointer",
                }}
              >
                {loading
                  ? "Connexion en cours…"
                  : "↪  Se connecter"}
              </button>
            </form>

            <div style={loginStyles.accessCard}>
              <div style={loginStyles.accessCardText}>
                <b>Vous gérez un établissement  ?</b>
                <span>
                  Retrouvez vos outils de gestion dans un espace sécurisé.
                </span>
              </div>

              <button
                type="button"
                style={loginStyles.outline}
              >
                Espace professionnel
              </button>
            </div>

            <div style={loginStyles.accessCard}>
              <div style={loginStyles.accessCardText}>
                <b>Vous découvrez JM GESTION ?</b>
                <span>
                  Découvrez les outils adaptés à votre activité.
                </span>
              </div>

              <button
                type="button"
                style={loginStyles.outline}
              >
                Découvrir JM GESTION
              </button>
            </div>

            <div style={loginStyles.create}>
              <span>
                Vous n'avez pas de compte ?
              </span>

              <button
                type="button"
                onClick={() => onBack?.()}
                style={loginStyles.createLink}
              >
                Créer mon espace professionnel →
              </button>
            </div>
          </div>
        </main>
      </div>

      <style>{`
        @media (max-width: 650px) {
          .jm-login-shell {
            display: block !important;
            width: 100% !important;
            min-height: 100dvh !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 12px !important;
          }
          .jm-login-hero { display: none !important; }
          .jm-login-shell > main {
            width: 100% !important;
            min-height: calc(100dvh - 24px) !important;
            border-radius: 18px !important;
            padding: 24px 18px !important;
            box-sizing: border-box !important;
          }
        }
      `}</style>

      <footer style={loginStyles.footer}>
        © {new Date().getFullYear()} JM GESTION •
        Gestion professionnelle • Sécurisée et moderne
      </footer>
    </div>
  )
}

const loginStyles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: WHITE,
    color: BLACK,
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  shell: {
    minHeight: "calc(100vh - 42px)",
    display: "grid",
    gridTemplateColumns:
      "minmax(0, 0.9fr) minmax(0, 1.1fr)",
    maxWidth: 1500,
    margin: "0 auto",
    padding: 22,
    boxSizing: "border-box",
    gap: 0,
  },

  hero: {
    position: "relative",
    overflow: "hidden",
    background: RED_DARK,
    color: WHITE,
    borderRadius: "20px 0 0 20px",
    padding: "34px 42px 30px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    minHeight: 680,
    boxSizing: "border-box",
  },

  heroGlow: {
    position: "absolute",
    width: 420,
    height: 420,
    borderRadius: "50%",
    right: -180,
    top: 80,
    border: "70px solid rgba(198,40,40,.16)",
    boxSizing: "border-box",
    pointerEvents: "none",
  },

  heroTop: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: 13,
    fontSize: 16,
    fontWeight: 950,
    zIndex: 1,
  },

  brandText: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    minWidth: 0,
  },

  heroLogo: {
    width: 76,
    height: 76,
    objectFit: "contain",
    flexShrink: 0,
    background: WHITE,
    borderRadius: 12,
    padding: 4,
    boxSizing: "border-box",
  },

  heroContent: {
    position: "relative",
    maxWidth: 510,
    margin: "40px 0",
    zIndex: 1,
  },

  pill: {
    display: "inline-flex",
    background: RED,
    color: WHITE,
    borderRadius: 999,
    padding: "7px 11px",
    fontSize: 9.5,
    fontWeight: 950,
    letterSpacing: 0.6,
  },

  heroTitle: {
    color: WHITE,
    fontSize: "clamp(30px, 3.2vw, 48px)",
    lineHeight: 1.12,
    fontWeight: 950,
    letterSpacing: -1.2,
    margin: "24px 0 15px",
  },

  heroDescription: {
    color: WHITE,
    fontSize: 14,
    lineHeight: 1.8,
    maxWidth: 440,
    margin: 0,
  },

  accessSelector: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 22,
  },

  accessOption: {
    border: "1px solid rgba(255,255,255,.35)",
    background: "rgba(255,255,255,.08)",
    color: WHITE,
    borderRadius: 9,
    padding: "9px 12px",
    fontWeight: 850,
    cursor: "pointer",
    fontSize: 11,
  },

  accessOptionActive: {
    background: WHITE,
    color: RED_DARK,
    border: `1px solid ${WHITE}`,
  },

  activityPills: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 24,
  },

  heroFoot: {
    position: "relative",
    border: "1px solid rgba(255,255,255,.22)",
    borderRadius: 14,
    padding: "14px 16px",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    maxWidth: 390,
    background: "rgba(255,255,255,.05)",
    color: WHITE,
    fontSize: 12,
    lineHeight: 1.6,
    zIndex: 1,
  },

  formSide: {
    background: WHITE,
    borderRadius: "0 20px 20px 0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "28px 44px",
    boxShadow: "0 16px 45px rgba(0,0,0,.09)",
    minHeight: 680,
    boxSizing: "border-box",
  },

  formWrap: {
    width: "100%",
    maxWidth: 520,
  },

  back: {
    border: 0,
    background: "transparent",
    color: BLACK,
    fontWeight: 800,
    cursor: "pointer",
    padding: 0,
    marginBottom: 15,
  },

  formLogoWrap: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },

  formLogo: {
    width: 110,
    height: 90,
    objectFit: "contain",
  },

  formHeading: {
    textAlign: "center",
    marginBottom: 24,
  },

  formEyebrow: {
    fontSize: 10,
    fontWeight: 950,
    letterSpacing: 1,
    color: RED,
    marginBottom: 7,
  },

  formTitle: {
    color: BLACK,
    fontSize: 30,
    lineHeight: 1.2,
    fontWeight: 950,
    margin: "0 0 8px",
  },

  formDescription: {
    color: "#555555",
    fontSize: 13,
    margin: 0,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    fontSize: 12.5,
    fontWeight: 850,
    marginBottom: 16,
    color: BLACK,
  },

  inputWrap: {
    display: "flex",
    alignItems: "center",
    border: "1px solid #D7DADE",
    borderRadius: 10,
    minHeight: 48,
    overflow: "hidden",
    background: WHITE,
  },

  inputIcon: {
    width: 42,
    textAlign: "center",
    color: BLACK,
    fontWeight: 900,
    flexShrink: 0,
  },

  input: {
    flex: 1,
    border: 0,
    outline: 0,
    minWidth: 0,
    padding: "12px 5px",
    fontSize: 13,
    color: BLACK,
    background: "transparent",
  },

  eye: {
    border: 0,
    background: "transparent",
    color: RED,
    fontWeight: 800,
    fontSize: 10,
    cursor: "pointer",
    padding: "0 11px",
    flexShrink: 0,
  },

  options: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    margin: "2px 0 18px",
    fontSize: 11.5,
  },

  remember: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    color: BLACK,
    fontWeight: 700,
  },

  linkButton: {
    border: 0,
    background: "transparent",
    color: RED,
    fontWeight: 900,
    cursor: "pointer",
    fontSize: 11.5,
  },

  submit: {
    width: "100%",
    border: 0,
    borderRadius: 10,
    background: RED,
    color: WHITE,
    padding: "14px 15px",
    fontSize: 14,
    fontWeight: 950,
    boxShadow: "0 8px 18px rgba(143,29,29,.20)",
  },

  accessCard: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    border: "1px solid #E0E2E5",
    borderRadius: 11,
    padding: "12px 13px",
    marginTop: 13,
  },

  accessCardText: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    color: BLACK,
    fontSize: 12,
    lineHeight: 1.5,
  },

  outline: {
    border: `1px solid ${RED}`,
    background: WHITE,
    color: RED,
    borderRadius: 9,
    padding: "9px 12px",
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
    fontSize: 11,
    flexShrink: 0,
  },

  create: {
    textAlign: "center",
    marginTop: 19,
    fontSize: 11.5,
    color: BLACK,
    display: "flex",
    flexDirection: "column",
    gap: 5,
  },

  createLink: {
    border: 0,
    background: "transparent",
    color: RED,
    fontWeight: 950,
    cursor: "pointer",
  },

  alert: {
    background: "#F4E2E2",
    border: `1px solid ${RED}`,
    color: RED_DARK,
    padding: "11px 13px",
    borderRadius: 9,
    fontSize: 11.5,
    fontWeight: 750,
    marginBottom: 14,
    lineHeight: 1.6,
  },

  success: {
    background: "#E7F6EC",
    border: "1px solid #25834A",
    color: "#176534",
    padding: "11px 13px",
    borderRadius: 9,
    fontSize: 11.5,
    fontWeight: 750,
    marginBottom: 14,
    lineHeight: 1.6,
  },

  footer: {
    minHeight: 42,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: "8px 16px",
    boxSizing: "border-box",
    fontSize: 10.5,
    color: BLACK,
  },
}
