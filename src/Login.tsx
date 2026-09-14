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
  | "enseignant"
  | "parent"

interface AccessOption {
  key: AccessType
  icon: string
  title: string
  description: string
}

const ACCESS_OPTIONS: AccessOption[] = [
  {
    key: "administration",
    icon: "👨‍💼",
    title: "Administration",
    description: "Direction et gestion complète",
  },
  {
    key: "gerant",
    icon: "👔",
    title: "Gérant",
    description: "Gestion et supervision",
  },
  {
    key: "vendeur",
    icon: "🛒",
    title: "Vendeur",
    description: "Ventes et clients",
  },
  {
    key: "enseignant",
    icon: "👨‍🏫",
    title: "Enseignant",
    description: "Cours, notes et présences",
  },
  {
    key: "parent",
    icon: "👨‍👩‍👧",
    title: "Parent",
    description: "Suivi scolaire",
  },
]

/* =========================================================
   COULEURS JM GESTION
========================================================= */

const RED = "#dc2626"
const DARK_RED = "#991b1b"
const GOLD = "#c9a227"
const DARK_GOLD = "#9f7d14"

const LIGHT_RED = "#fef2f2"
const LIGHT_GOLD = "#fffaf0"

const BORDER_RED = "#fecaca"
const BORDER_GOLD = "#ead8a4"

const DARK = "#111827"
const GRAY = "#6b7280"
const LIGHT_GRAY = "#f9fafb"

/* =========================================================
   COMPOSANT LOGIN
========================================================= */

export default function Login({ onBack }: LoginProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const [showPassword, setShowPassword] = useState(false)

  const [accessType, setAccessType] =
    useState<AccessType>("administration")

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  /* =======================================================
     CONNEXION
  ======================================================= */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail) {
      setError(
        "Veuillez saisir votre adresse email."
      )
      return
    }

    if (!cleanEmail.includes("@")) {
      setError(
        "Veuillez saisir une adresse email valide."
      )
      return
    }

    if (!password) {
      setError(
        "Veuillez saisir votre mot de passe."
      )
      return
    }

    if (password.length < 6) {
      setError(
        "Le mot de passe doit contenir au moins 6 caractères."
      )
      return
    }

    setLoading(true)

    try {
      const {
        error: loginError,
      } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      })

      if (loginError) {
        const message =
          loginError.message?.toLowerCase() ?? ""

        if (
          message.includes("invalid login") ||
          message.includes("invalid credentials")
        ) {
          setError(
            "Email ou mot de passe incorrect. Vérifiez vos informations et réessayez."
          )
        } else if (
          message.includes("email not confirmed")
        ) {
          setError(
            "Votre adresse email n'est pas encore confirmée."
          )
        } else {
          setError(
            "Impossible de vous connecter pour le moment. Vérifiez vos informations puis réessayez."
          )
        }

        return
      }

      setSuccess(
        "Connexion réussie. Ouverture de votre espace..."
      )

      /*
       * IMPORTANT
       *
       * App.tsx écoute l'état de session Supabase.
       * La session est donc automatiquement récupérée
       * par l'application après cette connexion.
       *
       * Le rôle et les permissions doivent être contrôlés
       * côté Supabase et App.tsx.
       *
       * accessType représente ici le choix visuel de
       * l'utilisateur. Il ne donne aucun privilège
       * supplémentaire côté serveur.
       */
      void accessType
    } catch {
      setError(
        "Une erreur inattendue est survenue. Veuillez réessayer."
      )
    } finally {
      setLoading(false)
    }
  }

  /* =======================================================
     CHANGEMENT TYPE D'ACCÈS
  ======================================================= */

  function handleAccessChange(
    type: AccessType
  ) {
    setAccessType(type)
    setError("")
    setSuccess("")
  }

  /* =======================================================
     RETOUR / INSCRIPTION
  ======================================================= */

  function handleCreateAccount() {
    if (onBack) {
      onBack()
    }
  }

  /* =======================================================
     MOT DE PASSE OUBLIÉ
  ======================================================= */

  async function handleForgotPassword() {
    setError("")
    setSuccess("")

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail) {
      setError(
        "Saisissez d'abord votre adresse email afin de demander la réinitialisation du mot de passe."
      )
      return
    }

    if (!cleanEmail.includes("@")) {
      setError(
        "Veuillez saisir une adresse email valide."
      )
      return
    }

    setLoading(true)

    try {
      const redirectUrl =
        `${window.location.origin}/connexion`

      const {
        error: resetError,
      } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
          redirectTo: redirectUrl,
        }
      )

      if (resetError) {
        setError(
          "Impossible d'envoyer le lien de réinitialisation. Vérifiez votre adresse email et réessayez."
        )
        return
      }

      setSuccess(
        "Si cette adresse possède un compte, un lien de réinitialisation vient d'être envoyé."
      )
    } catch {
      setError(
        "Une erreur est survenue lors de la demande de réinitialisation."
      )
    } finally {
      setLoading(false)
    }
  }

  /* =======================================================
     AFFICHAGE
  ======================================================= */

  return (
    <div style={styles.page}>
      {/* =================================================
          HEADER
      ================================================= */}

      <header
        style={styles.header}
        className="jm-login-header"
      >
        <button
          type="button"
          onClick={onBack}
          style={styles.logoButton}
          aria-label="Retour à l'accueil"
        >
          <div style={styles.logoBox}>
            <span style={styles.logoJM}>
              JM
            </span>

            <span style={styles.logoSmall}>
              GESTION
            </span>
          </div>

          <div
            style={styles.brandText}
            className="jm-login-brand-text"
          >
            <strong>
              JM GESTION
            </strong>

            <span>
              Écoles & Universités
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onBack}
          style={styles.homeButton}
          className="jm-login-home-button"
        >
          ← Accueil
        </button>
      </header>

      {/* =================================================
          MAIN
      ================================================= */}

      <main
        style={styles.main}
        className="jm-login-main"
      >
        <div
          style={styles.container}
          className="jm-login-main-grid"
        >
          {/* =================================================
              PRÉSENTATION
          ================================================= */}

          <section
            style={styles.presentation}
            className="jm-login-presentation"
          >
            <div style={styles.presentationLogo}>
              <div style={styles.bigLogo}>
                <span style={styles.bigLogoSpan}>
                  JM
                </span>

                <small style={styles.bigLogoSmall}>
                  GESTION
                </small>
              </div>
            </div>

            <div style={styles.badge}>
              🏫 Écoles & Universités
            </div>

            <h1 style={styles.welcomeTitle}>
              Bienvenue dans
              <br />

              <span
                style={{
                  background:
                    "linear-gradient(135deg, #dc2626, #c9a227)",
                  WebkitBackgroundClip:
                    "text",
                  WebkitTextFillColor:
                    "transparent",
                }}
              >
                votre espace.
              </span>
            </h1>

            <p style={styles.welcomeText}>
              Une plateforme moderne pour gérer
              votre établissement simplement,
              rapidement et en toute sécurité.
            </p>

            {/* =================================================
                AVANTAGES
            ================================================= */}

            <div style={styles.features}>
              <div style={styles.feature}>
                <div style={styles.featureIcon}>
                  🎓
                </div>

                <div>
                  <strong>
                    École
                  </strong>

                  <span
                    style={styles.featureSpan}
                  >
                    Gestion scolaire complète
                  </span>
                </div>
              </div>

              <div style={styles.feature}>
                <div style={styles.featureIcon}>
                  👨‍👩‍👧
                </div>

                <div>
                  <strong>
                    Parents
                  </strong>

                  <span
                    style={styles.featureSpan}
                  >
                    Suivi des élèves
                  </span>
                </div>
              </div>

              <div style={styles.feature}>
                <div style={styles.featureIcon}>
                  💰
                </div>

                <div>
                  <strong>
                    Finance
                  </strong>

                  <span
                    style={styles.featureSpan}
                  >
                    Suivi des paiements
                  </span>
                </div>
              </div>

              <div style={styles.feature}>
                <div style={styles.featureIcon}>
                  🔒
                </div>

                <div>
                  <strong>
                    Sécurisé
                  </strong>

                  <span
                    style={styles.featureSpan}
                  >
                    Données protégées
                  </span>
                </div>
              </div>
            </div>

            {/* =================================================
                JM DIGITAL
            ================================================= */}

            <div style={styles.companyBox}>
              <strong>
                JM DIGITAL
              </strong>

              <span>
                Conception et développement de
                solutions numériques modernes
                pour les établissements et
                entreprises.
              </span>
            </div>
          </section>

          {/* =================================================
              CARTE DE CONNEXION
          ================================================= */}

          <section style={styles.loginSection}>
            <div
              style={styles.loginCard}
              className="jm-login-card"
            >
              {/* =================================================
                  LOGO MOBILE
              ================================================= */}

              <div
                style={styles.mobileLogo}
                className="jm-login-mobile-logo"
              >
                <div style={styles.mobileLogoCircle}>
                  JM
                </div>

                <div>
                  <strong>
                    JM GESTION
                  </strong>

                  <span
                    style={
                      styles.mobileLogoSubtitle
                    }
                  >
                    Écoles & Universités
                  </span>
                </div>
              </div>

              {/* =================================================
                  TITRE
              ================================================= */}

              <div style={styles.loginHeader}>
                <div style={styles.lockIcon}>
                  🔐
                </div>

                <div>
                  <h2
                    style={styles.loginTitle}
                    className="jm-login-title"
                  >
                    Connexion
                  </h2>

                  <p style={styles.loginSubtitle}>
                    Accédez à votre espace de gestion
                  </p>
                </div>
              </div>

              {/* =================================================
                  TYPE D'ACCÈS
              ================================================= */}

              <div style={styles.accessTitle}>
                Type d'accès
              </div>

              <div
                style={styles.accessGrid}
                className="jm-login-access-grid"
              >
                {ACCESS_OPTIONS.map(
                  (option) => {
                    const selected =
                      accessType ===
                      option.key

                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() =>
                          handleAccessChange(
                            option.key
                          )
                        }
                        style={{
                          ...styles.accessButton,

                          ...(selected
                            ? styles.accessButtonSelected
                            : {}),
                        }}
                      >
                        <span
                          style={
                            styles.accessIcon
                          }
                        >
                          {option.icon}
                        </span>

                        <span
                          style={
                            styles.accessContent
                          }
                        >
                          <strong
                            style={
                              styles.accessContentStrong
                            }
                          >
                            {option.title}
                          </strong>

                          <small
                            style={
                              styles.accessContentSmall
                            }
                          >
                            {option.description}
                          </small>
                        </span>

                        {selected && (
                          <span
                            style={styles.check}
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    )
                  }
                )}
              </div>

              {/* =================================================
                  ALERTES
              ================================================= */}

              {error && (
                <div style={styles.errorBox}>
                  <span>
                    ⚠️
                  </span>

                  <span>
                    {error}
                  </span>
                </div>
              )}

              {success && (
                <div
                  style={styles.successBox}
                >
                  <span>
                    ✓
                  </span>

                  <span>
                    {success}
                  </span>
                </div>
              )}

              {/* =================================================
                  FORMULAIRE
              ================================================= */}

              <form
                onSubmit={handleSubmit}
                style={styles.form}
              >
                {/* EMAIL */}

                <div style={styles.field}>
                  <label style={styles.label}>
                    Adresse email
                  </label>

                  <div
                    style={
                      styles.inputWrapper
                    }
                  >
                    <span
                      style={
                        styles.inputIcon
                      }
                    >
                      ✉️
                    </span>

                    <input
                      type="email"
                      value={email}
                      onChange={(event) =>
                        setEmail(
                          event.target.value
                        )
                      }
                      placeholder="exemple@email.com"
                      autoComplete="email"
                      disabled={loading}
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* MOT DE PASSE */}

                <div style={styles.field}>
                  <label style={styles.label}>
                    Mot de passe
                  </label>

                  <div
                    style={
                      styles.inputWrapper
                    }
                  >
                    <span
                      style={
                        styles.inputIcon
                      }
                    >
                      🔒
                    </span>

                    <input
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={password}
                      onChange={(event) =>
                        setPassword(
                          event.target.value
                        )
                      }
                      placeholder="Votre mot de passe"
                      autoComplete="current-password"
                      disabled={loading}
                      style={styles.input}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword(
                          (current) =>
                            !current
                        )
                      }
                      style={
                        styles.eyeButton
                      }
                      aria-label={
                        showPassword
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                    >
                      {showPassword
                        ? "🙈"
                        : "👁️"}
                    </button>
                  </div>
                </div>

                {/* OPTIONS */}

                <div
                  style={styles.optionsRow}
                  className="jm-login-options"
                >
                  <span
                    style={
                      styles.securityText
                    }
                  >
                    🔒 Connexion sécurisée
                  </span>

                  <button
                    type="button"
                    onClick={
                      handleForgotPassword
                    }
                    disabled={loading}
                    style={
                      styles.forgotButton
                    }
                  >
                    Mot de passe oublié ?
                  </button>
                </div>

                {/* CONNEXION */}

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    ...styles.loginButton,

                    ...(loading
                      ? styles.loginButtonDisabled
                      : {}),
                  }}
                >
                  {loading ? (
                    <>
                      <span
                        style={
                          styles.spinner
                        }
                      />

                      Connexion...
                    </>
                  ) : (
                    <>
                      🔐 Se connecter
                    </>
                  )}
                </button>
              </form>

              {/* =================================================
                  AUTRES ESPACES
              ================================================= */}

              <div style={styles.separator}>
                <span
                  style={
                    styles.separatorLine
                  }
                />

                <strong>
                  Autres espaces
                </strong>

                <span
                  style={
                    styles.separatorLine
                  }
                />
              </div>

              <div
                style={styles.otherAccess}
              >
                {/* PARENT */}

                <button
                  type="button"
                  onClick={() =>
                    handleAccessChange(
                      "parent"
                    )
                  }
                  style={
                    styles.otherAccessButton
                  }
                >
                  <span
                    style={styles.otherIcon}
                  >
                    👨‍👩‍👧
                  </span>

                  <span
                    style={
                      styles.otherAccessText
                    }
                  >
                    <strong>
                      Portail Parent
                    </strong>

                    <small>
                      Suivre la scolarité
                      de votre enfant
                    </small>
                  </span>

                  <span
                    style={styles.arrow}
                  >
                    →
                  </span>
                </button>

                {/* ENSEIGNANT */}

                <button
                  type="button"
                  onClick={() =>
                    handleAccessChange(
                      "enseignant"
                    )
                  }
                  style={
                    styles.otherAccessButton
                  }
                >
                  <span
                    style={styles.otherIcon}
                  >
                    👨‍🏫
                  </span>

                  <span
                    style={
                      styles.otherAccessText
                    }
                  >
                    <strong>
                      Espace Enseignant
                    </strong>

                    <small>
                      Cours, cotations
                      et présences
                    </small>
                  </span>

                  <span
                    style={styles.arrow}
                  >
                    →
                  </span>
                </button>

                {/* GÉRANT */}

                <button
                  type="button"
                  onClick={() =>
                    handleAccessChange(
                      "gerant"
                    )
                  }
                  style={
                    styles.otherAccessButton
                  }
                >
                  <span
                    style={styles.otherIcon}
                  >
                    👔
                  </span>

                  <span
                    style={
                      styles.otherAccessText
                    }
                  >
                    <strong>
                      Accès Gérant
                    </strong>

                    <small>
                      Gestion et supervision
                    </small>
                  </span>

                  <span
                    style={styles.arrow}
                  >
                    →
                  </span>
                </button>

                {/* VENDEUR */}

                <button
                  type="button"
                  onClick={() =>
                    handleAccessChange(
                      "vendeur"
                    )
                  }
                  style={
                    styles.otherAccessButton
                  }
                >
                  <span
                    style={styles.otherIcon}
                  >
                    🛒
                  </span>

                  <span
                    style={
                      styles.otherAccessText
                    }
                  >
                    <strong>
                      Accès Vendeur
                    </strong>

                    <small>
                      Ventes, clients
                      et produits
                    </small>
                  </span>

                  <span
                    style={styles.arrow}
                  >
                    →
                  </span>
                </button>
              </div>

              {/* =================================================
                  CRÉATION DE COMPTE
              ================================================= */}

              <div
                style={styles.registerBox}
              >
                <p
                  style={
                    styles.registerText
                  }
                >
                  Vous n'avez pas encore
                  de compte école ?
                </p>

                <button
                  type="button"
                  onClick={
                    handleCreateAccount
                  }
                  style={
                    styles.registerButton
                  }
                >
                  🏫 Créer un compte école
                </button>
              </div>

              {/* =================================================
                  INFORMATIONS JM GESTION
              ================================================= */}

              <div
                style={styles.infoBox}
              >
                <div
                  style={styles.infoIcon}
                >
                  💡
                </div>

                <div>
                  <strong
                    style={
                      styles.infoTitle
                    }
                  >
                    Une plateforme,
                    plusieurs activités
                  </strong>

                  <p
                    style={
                      styles.infoText
                    }
                  >
                    JM GESTION évolue pour
                    permettre la gestion
                    professionnelle des écoles,
                    maisons d'hôtes,
                    restaurants, boutiques,
                    salles de fête et autres
                    activités.
                  </p>
                </div>
              </div>

              {/* =================================================
                  FOOTER CARTE
              ================================================= */}

              <div
                style={styles.cardFooter}
              >
                <strong
                  style={
                    styles.cardFooterStrong
                  }
                >
                  JM DIGITAL
                </strong>

                <span
                  style={
                    styles.cardFooterSpan
                  }
                >
                  Conception • Développement
                  • Solutions numériques
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer
        style={styles.footer}
        className="jm-login-footer"
      >
        <span>
          © {new Date().getFullYear()}
          {" "}
          JM GESTION
        </span>

        <span>
          •
        </span>

        <span>
          Gestion professionnelle
        </span>

        <span>
          •
        </span>

        <span>
          Sécurisée et moderne
        </span>
      </footer>
    </div>
  )
}

/* =========================================================
   STYLES
========================================================= */

const styles: Record<
  string,
  CSSProperties
> = {
  /* =======================================================
     PAGE
  ======================================================= */

  page: {
    minHeight: "100vh",

    background:
      "radial-gradient(circle at 8% 10%, rgba(201,162,39,0.10), transparent 25%), radial-gradient(circle at 92% 85%, rgba(220,38,38,0.08), transparent 28%), linear-gradient(135deg, #fffaf5 0%, #ffffff 45%, #f8fafc 100%)",

    color: DARK,

    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  /* =======================================================
     HEADER
  ======================================================= */

  header: {
    minHeight: 76,

    padding:
      "12px 6%",

    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",

    background:
      "rgba(255,255,255,0.96)",

    borderBottom:
      "1px solid #f0e7d0",

    boxShadow:
      "0 4px 18px rgba(17,24,39,0.05)",

    position: "sticky",
    top: 0,
    zIndex: 20,

    backdropFilter:
      "blur(12px)",
  },

  logoButton: {
    border: "none",
    background: "transparent",

    padding: 0,

    display: "flex",
    alignItems: "center",

    gap: 12,

    cursor: "pointer",
    textAlign: "left",
  },

  logoBox: {
    width: 50,
    height: 50,

    borderRadius: 15,

    background:
      "linear-gradient(135deg, #dc2626 0%, #b91c1c 55%, #c9a227 100%)",

    color: "#ffffff",

    display: "flex",
    flexDirection: "column",

    alignItems: "center",
    justifyContent: "center",

    boxShadow:
      "0 10px 25px rgba(153,27,27,0.20)",

    lineHeight: 1,
  },

  logoJM: {
    fontSize: 18,
    fontWeight: 950,
    letterSpacing: -1,
  },

  logoSmall: {
    fontSize: 7,
    fontWeight: 800,
    marginTop: 3,
    letterSpacing: 1,
  },

  brandText: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },

  homeButton: {
    border:
      `1px solid ${BORDER_GOLD}`,

    background:
      LIGHT_GOLD,

    color:
      DARK_GOLD,

    borderRadius: 11,

    padding:
      "10px 16px",

    fontWeight: 800,

    cursor: "pointer",

    fontSize: 14,
  },

  /* =======================================================
     MAIN
  ======================================================= */

  main: {
    width: "100%",

    padding:
      "55px 20px 65px",
  },

  container: {
    width: "100%",

    maxWidth: 1180,

    margin: "0 auto",

    display: "grid",

    gridTemplateColumns:
      "minmax(0, 0.9fr) minmax(420px, 1.1fr)",

    gap: 55,

    alignItems: "center",
  },

  /* =======================================================
     PRÉSENTATION
  ======================================================= */

  presentation: {
    padding:
      "20px 10px",
  },

  presentationLogo: {
    marginBottom: 24,
  },

  bigLogo: {
    width: 92,
    height: 92,

    borderRadius: 27,

    background:
      "linear-gradient(135deg, #dc2626 0%, #a71919 55%, #c9a227 100%)",

    color: "#ffffff",

    display: "flex",
    flexDirection: "column",

    justifyContent: "center",
    alignItems: "center",

    boxShadow:
      "0 20px 45px rgba(153,27,27,0.22)",
  },

  bigLogoSpan: {
    fontSize: 33,
    fontWeight: 950,
    letterSpacing: -2,
  },

  bigLogoSmall: {
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: 800,
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",

    padding:
      "8px 14px",

    borderRadius: 999,

    background:
      LIGHT_GOLD,

    border:
      `1px solid ${BORDER_GOLD}`,

    color:
      DARK_GOLD,

    fontSize: 13,

    fontWeight: 800,

    marginBottom: 18,
  },

  welcomeTitle: {
    margin: 0,

    fontSize:
      "clamp(34px, 5vw, 58px)",

    lineHeight: 1.08,

    letterSpacing: -2.2,

    fontWeight: 950,
  },

  welcomeText: {
    maxWidth: 550,

    margin:
      "20px 0 30px",

    color: GRAY,

    fontSize: 18,

    lineHeight: 1.7,
  },

  /* =======================================================
     FEATURES
  ======================================================= */

  features: {
    display: "grid",

    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",

    gap: 12,

    maxWidth: 570,
  },

  feature: {
    display: "flex",
    alignItems: "center",

    gap: 12,

    padding: 13,

    borderRadius: 15,

    background: "#ffffff",

    border:
      "1px solid #eee8da",

    boxShadow:
      "0 7px 20px rgba(17,24,39,0.045)",
  },

  featureIcon: {
    width: 40,
    height: 40,

    borderRadius: 11,

    background:
      "linear-gradient(135deg, #fff7e0, #fef2f2)",

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontSize: 20,

    flexShrink: 0,
  },

  featureSpan: {
    display: "block",

    color: GRAY,

    fontSize: 11,

    marginTop: 2,
  },

  companyBox: {
    marginTop: 28,

    paddingLeft: 16,

    borderLeft:
      `3px solid ${GOLD}`,

    display: "flex",
    flexDirection: "column",

    gap: 5,
  },

  /* =======================================================
     LOGIN
  ======================================================= */

  loginSection: {
    width: "100%",
  },

  loginCard: {
    width: "100%",

    background:
      "rgba(255,255,255,0.98)",

    border:
      "1px solid #eee7d8",

    borderRadius: 25,

    padding: 30,

    boxShadow:
      "0 25px 75px rgba(17,24,39,0.10)",
  },

  mobileLogo: {
    display: "none",

    alignItems: "center",

    gap: 11,

    marginBottom: 22,
  },

  mobileLogoCircle: {
    width: 46,
    height: 46,

    borderRadius: 13,

    background:
      "linear-gradient(135deg, #dc2626, #c9a227)",

    color: "#ffffff",

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontWeight: 950,
  },

  mobileLogoSubtitle: {
    display: "block",

    color: GRAY,

    fontSize: 10,

    marginTop: 2,
  },

  loginHeader: {
    display: "flex",
    alignItems: "center",

    gap: 14,

    marginBottom: 22,
  },

  lockIcon: {
    width: 52,
    height: 52,

    borderRadius: 15,

    background:
      "linear-gradient(135deg, #fff7e0, #fef2f2)",

    border:
      `1px solid ${BORDER_GOLD}`,

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontSize: 24,

    flexShrink: 0,
  },

  loginTitle: {
    margin: 0,

    fontSize: 28,

    fontWeight: 950,

    letterSpacing: -0.7,
  },

  loginSubtitle: {
    margin:
      "4px 0 0",

    color: GRAY,

    fontSize: 13,
  },

  /* =======================================================
     TYPE D'ACCÈS
  ======================================================= */

  accessTitle: {
    fontSize: 13,

    fontWeight: 850,

    marginBottom: 9,

    color: DARK,
  },

  accessGrid: {
    display: "grid",

    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",

    gap: 8,

    marginBottom: 18,
  },

  accessButton: {
    position: "relative",

    border:
      "1px solid #e5e7eb",

    background: "#ffffff",

    borderRadius: 12,

    padding: 10,

    display: "flex",
    alignItems: "center",

    gap: 9,

    cursor: "pointer",

    textAlign: "left",

    minHeight: 62,

    transition:
      "all 0.2s ease",
  },

  accessButtonSelected: {
    border:
      `1px solid ${RED}`,

    background:
      "linear-gradient(135deg, #fff8f8, #fffaf0)",

    boxShadow:
      "0 6px 16px rgba(220,38,38,0.08)",
  },

  accessIcon: {
    fontSize: 20,

    width: 35,
    height: 35,

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    borderRadius: 9,

    background:
      "#f9fafb",

    flexShrink: 0,
  },

  accessContent: {
    display: "flex",
    flexDirection: "column",

    gap: 2,

    minWidth: 0,
  },

  accessContentStrong: {
    fontSize: 12,

    color: DARK,
  },

  accessContentSmall: {
    fontSize: 9,

    color: GRAY,

    lineHeight: 1.3,
  },

  check: {
    position: "absolute",

    top: 6,
    right: 7,

    width: 17,
    height: 17,

    borderRadius: "50%",

    background:
      RED,

    color:
      "#ffffff",

    fontSize: 10,

    display: "flex",
    alignItems: "center",
    justifyContent: "center",

    fontWeight: 900,
  },

  /* =======================================================
     ALERTES
  ======================================================= */

  errorBox: {
    display: "flex",

    gap: 9,

    alignItems: "flex-start",

    padding:
      "11px 13px",

    borderRadius: 10,

    background:
      LIGHT_RED,

    border:
      `1px solid ${BORDER_RED}`,

    color:
      DARK_RED,

    fontSize: 12,

    lineHeight: 1.5,

    marginBottom: 15,
  },

  successBox: {
    display: "flex",

    gap: 9,

    alignItems: "flex-start",

    padding:
      "11px 13px",

    borderRadius: 10,

    background:
      "#f0fdf4",

    border:
      "1px solid #bbf7d0",

    color:
      "#166534",

    fontSize: 12,

    lineHeight: 1.5,

    marginBottom: 15,
  },

  /* =======================================================
     FORMULAIRE
  ======================================================= */

  form: {
    display: "flex",

    flexDirection: "column",

    gap: 16,
  },

  field: {
    display: "flex",

    flexDirection: "column",

    gap: 7,
  },

  label: {
    fontSize: 13,

    fontWeight: 800,

    color: DARK,
  },

  inputWrapper: {
    display: "flex",

    alignItems: "center",

    border:
      "1px solid #d1d5db",

    borderRadius: 12,

    background: "#ffffff",

    minHeight: 49,

    transition:
      "border-color 0.2s ease, box-shadow 0.2s ease",
  },

  inputIcon: {
    width: 42,

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 16,

    flexShrink: 0,
  },

  input: {
    width: "100%",

    border: "none",

    outline: "none",

    background:
      "transparent",

    fontSize: 14,

    color: DARK,

    padding:
      "13px 8px 13px 0",

    minWidth: 0,
  },

  eyeButton: {
    border: "none",

    background:
      "transparent",

    cursor: "pointer",

    padding:
      "10px 13px",

    fontSize: 16,

    flexShrink: 0,
  },

  optionsRow: {
    display: "flex",

    justifyContent:
      "space-between",

    alignItems: "center",

    gap: 10,

    marginTop: -3,
  },

  securityText: {
    color:
      "#15803d",

    fontSize: 11,

    fontWeight: 700,
  },

  forgotButton: {
    border: "none",

    background:
      "transparent",

    color:
      RED,

    cursor: "pointer",

    fontSize: 11,

    fontWeight: 700,

    padding: 0,
  },

  /* =======================================================
     BOUTON CONNEXION
  ======================================================= */

  loginButton: {
    width: "100%",

    minHeight: 52,

    border: "none",

    borderRadius: 13,

    background:
      "linear-gradient(135deg, #dc2626 0%, #b91c1c 55%, #c9a227 100%)",

    color:
      "#ffffff",

    fontSize: 15,

    fontWeight: 900,

    cursor: "pointer",

    boxShadow:
      "0 12px 25px rgba(153,27,27,0.20)",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    gap: 8,
  },

  loginButtonDisabled: {
    opacity: 0.68,

    cursor: "not-allowed",
  },

  spinner: {
    width: 17,
    height: 17,

    borderRadius: "50%",

    border:
      "2px solid rgba(255,255,255,0.4)",

    borderTopColor:
      "#ffffff",

    animation:
      "jm-login-spin 0.8s linear infinite",
  },

  /* =======================================================
     SÉPARATEUR
  ======================================================= */

  separator: {
    display: "flex",

    alignItems: "center",

    gap: 10,

    margin:
      "25px 0 14px",

    color:
      "#9ca3af",

    fontSize: 11,
  },

  separatorLine: {
    height: 1,

    flex: 1,

    background:
      "#eeeeee",
  },

  /* =======================================================
     AUTRES ACCÈS
  ======================================================= */

  otherAccess: {
    display: "flex",

    flexDirection: "column",

    gap: 8,
  },

  otherAccessButton: {
    width: "100%",

    border:
      "1px solid #eeeeee",

    background:
      LIGHT_GRAY,

    borderRadius: 12,

    padding:
      "10px 12px",

    display: "flex",

    alignItems: "center",

    gap: 11,

    cursor: "pointer",

    textAlign: "left",

    transition:
      "all 0.2s ease",
  },

  otherIcon: {
    width: 38,
    height: 38,

    borderRadius: 10,

    background:
      "#ffffff",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 19,

    flexShrink: 0,
  },

  otherAccessText: {
    display: "flex",

    flexDirection: "column",

    gap: 2,

    minWidth: 0,
  },

  arrow: {
    marginLeft: "auto",

    color:
      RED,

    fontWeight: 900,

    fontSize: 18,
  },

  /* =======================================================
     INSCRIPTION
  ======================================================= */

  registerBox: {
    marginTop: 20,

    paddingTop: 18,

    borderTop:
      "1px solid #eeeeee",

    textAlign: "center",
  },

  registerText: {
    margin:
      "0 0 10px",

    color:
      GRAY,

    fontSize: 12,
  },

  registerButton: {
    width: "100%",

    minHeight: 47,

    borderRadius: 11,

    border:
      `1px solid ${GOLD}`,

    background:
      LIGHT_GOLD,

    color:
      DARK_GOLD,

    fontWeight: 900,

    fontSize: 13,

    cursor: "pointer",

    transition:
      "all 0.2s ease",
  },

  /* =======================================================
     INFORMATION
  ======================================================= */

  infoBox: {
    marginTop: 20,

    display: "flex",

    gap: 12,

    alignItems: "flex-start",

    padding: 15,

    borderRadius: 15,

    background:
      "linear-gradient(135deg, #fffaf0, #fff7f7)",

    border:
      `1px solid ${BORDER_GOLD}`,
  },

  infoIcon: {
    width: 38,
    height: 38,

    borderRadius: 10,

    background:
      "#ffffff",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 19,

    flexShrink: 0,
  },

  infoTitle: {
    display: "block",

    fontSize: 12,

    fontWeight: 900,

    color:
      DARK,
  },

  infoText: {
    margin:
      "5px 0 0",

    color:
      GRAY,

    fontSize: 10.5,

    lineHeight: 1.6,
  },

  /* =======================================================
     FOOTER CARTE
  ======================================================= */

  cardFooter: {
    marginTop: 22,

    paddingTop: 17,

    borderTop:
      "1px solid #f3f4f6",

    display: "flex",

    flexDirection: "column",

    alignItems: "center",

    gap: 3,

    textAlign: "center",
  },

  cardFooterStrong: {
    fontSize: 12,

    color:
      DARK_RED,

    fontWeight: 900,
  },

  cardFooterSpan: {
    fontSize: 10,

    color:
      "#9ca3af",
  },

  /* =======================================================
     FOOTER
  ======================================================= */

  footer: {
    padding: 20,

    borderTop:
      "1px solid #eee7d8",

    background:
      "#ffffff",

    display: "flex",

    justifyContent: "center",

    alignItems: "center",

    gap: 10,

    flexWrap: "wrap",

    color:
      "#9ca3af",

    fontSize: 11,
  },
}

/* =========================================================
   RESPONSIVE + ANIMATION
========================================================= */

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-login-styles"
  )
) {
  const style =
    document.createElement(
      "style"
    )

  style.id =
    "jm-login-styles"

  style.textContent = `
    * {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      background: #ffffff;
    }

    button,
    input {
      font-family: inherit;
    }

    button {
      -webkit-tap-highlight-color: transparent;
    }

    button:focus-visible,
    input:focus-visible {
      outline: 3px solid rgba(201,162,39,0.22);
      outline-offset: 2px;
    }

    .jm-login-card input:focus {
      border-color: transparent;
    }

    @keyframes jm-login-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (hover: hover) {
      .jm-login-home-button:hover {
        background: #fff7e0 !important;
        transform: translateY(-1px);
      }

      .jm-login-card button:hover {
        transform: translateY(-1px);
      }
    }

    @media (max-width: 980px) {
      .jm-login-main-grid {
        grid-template-columns: 1fr !important;
        max-width: 650px !important;
      }

      .jm-login-presentation {
        display: none !important;
      }
    }

    @media (max-width: 700px) {
      .jm-login-header {
        padding-left: 16px !important;
        padding-right: 16px !important;
      }

      .jm-login-main {
        padding: 25px 12px 40px !important;
      }

      .jm-login-card {
        padding: 22px !important;
        border-radius: 18px !important;
      }

      .jm-login-mobile-logo {
        display: flex !important;
      }

      .jm-login-access-grid {
        grid-template-columns: 1fr !important;
      }

      .jm-login-options {
        flex-direction: column !important;
        align-items: flex-start !important;
      }

      .jm-login-footer {
        padding-bottom: 25px !important;
      }
    }

    @media (max-width: 430px) {
      .jm-login-home-button {
        padding: 8px 10px !important;
        font-size: 12px !important;
      }

      .jm-login-brand-text {
        display: none !important;
      }

      .jm-login-card {
        padding: 17px !important;
      }

      .jm-login-title {
        font-size: 24px !important;
      }

      .jm-login-main {
        padding-left: 8px !important;
        padding-right: 8px !important;
      }

      .jm-login-footer {
        font-size: 10px !important;
        gap: 6px !important;
      }
    }
  `

  document.head.appendChild(style)
}