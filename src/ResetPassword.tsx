import {
  useEffect,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

interface ResetPasswordProps {
  onBack?: () => void
}

export default function ResetPassword({
  onBack,
}: ResetPasswordProps) {
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] =
    useState("")

  const [showPassword, setShowPassword] =
    useState(false)

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const [loading, setLoading] =
    useState(false)

  const [checkingSession, setCheckingSession] =
    useState(true)

  const [ready, setReady] =
    useState(false)

  const [success, setSuccess] =
    useState("")

  const [error, setError] =
    useState("")

  /* =========================================================
     VÉRIFICATION DE LA SESSION DE RÉCUPÉRATION
  ========================================================= */

  useEffect(() => {
    let mounted = true

    async function checkRecoverySession() {
      try {
        /*
         * Lorsque l'utilisateur clique sur le lien envoyé
         * par Supabase, Supabase restaure la session de
         * récupération.
         */
        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (!mounted) {
          return
        }

        if (session) {
          setReady(true)
        } else {
          setError(
            "Le lien de réinitialisation est invalide, expiré ou déjà utilisé.",
          )
        }
      } catch {
        if (mounted) {
          setError(
            "Impossible de vérifier le lien de réinitialisation.",
          )
        }
      } finally {
        if (mounted) {
          setCheckingSession(false)
        }
      }
    }

    void checkRecoverySession()

    return () => {
      mounted = false
    }
  }, [])

  /* =========================================================
     CHANGEMENT DU MOT DE PASSE
  ========================================================= */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setSuccess("")

    if (!ready) {
      setError(
        "Votre session de récupération n'est pas valide. Demandez un nouveau lien.",
      )
      return
    }

    if (!password) {
      setError(
        "Veuillez saisir votre nouveau mot de passe.",
      )
      return
    }

    if (password.length < 6) {
      setError(
        "Le nouveau mot de passe doit contenir au moins 6 caractères.",
      )
      return
    }

    if (!confirmPassword) {
      setError(
        "Veuillez confirmer votre nouveau mot de passe.",
      )
      return
    }

    if (password !== confirmPassword) {
      setError(
        "Les deux mots de passe ne correspondent pas.",
      )
      return
    }

    setLoading(true)

    try {
      const {
        error: updateError,
      } = await supabase.auth.updateUser({
        password,
      })

      if (updateError) {
        setError(
          "Impossible de modifier votre mot de passe. Le lien est peut-être expiré. Demandez un nouveau lien puis réessayez.",
        )
        return
      }

      setPassword("")
      setConfirmPassword("")

      setSuccess(
        "Votre mot de passe a été modifié avec succès. Vous pouvez maintenant vous connecter.",
      )

      setReady(false)

      /*
       * On déconnecte la session de récupération
       * après modification du mot de passe.
       */
      await supabase.auth.signOut()
    } catch {
      setError(
        "Une erreur est survenue lors de la modification du mot de passe.",
      )
    } finally {
      setLoading(false)
    }
  }

  /* =========================================================
     RETOUR
  ========================================================= */

  function handleBack() {
    if (onBack) {
      onBack()
      return
    }

    window.location.href = "/"
  }

  /* =========================================================
     NOUVELLE DEMANDE
  ========================================================= */

  function handleNewRequest() {
    window.location.href = "/"
  }

  /* =========================================================
     CHARGEMENT
  ========================================================= */

  if (checkingSession) {
    return (
      <div style={styles.page}>
        <Header onBack={handleBack} />

        <main style={styles.main}>
          <section style={styles.card}>
            <div style={styles.loadingIcon}>
              🔐
            </div>

            <h1 style={styles.title}>
              Vérification du lien
            </h1>

            <p style={styles.subtitle}>
              Nous vérifions votre lien de
              réinitialisation...
            </p>

            <div style={styles.loadingBox}>
              <span style={styles.spinner} />

              Vérification en cours...
            </div>
          </section>
        </main>

        <Footer />
      </div>
    )
  }

  /* =========================================================
     AFFICHAGE
  ========================================================= */

  return (
    <div style={styles.page}>
      <Header onBack={handleBack} />

      <main style={styles.main}>
        <section
          style={styles.card}
          className="jm-reset-card"
        >
          {/* =================================================
              LOGO
          ================================================= */}

          <div style={styles.logo}>
            <span style={styles.logoJM}>
              JM
            </span>

            <span style={styles.logoSmall}>
              GESTION
            </span>
          </div>

          {/* =================================================
              TITRE
          ================================================= */}

          <h1 style={styles.title}>
            Nouveau mot de passe
          </h1>

          <p style={styles.subtitle}>
            {ready
              ? "Choisissez un nouveau mot de passe pour sécuriser votre compte."
              : success
                ? "Votre compte est maintenant sécurisé avec votre nouveau mot de passe."
                : "Le lien de réinitialisation n'est plus disponible."}
          </p>

          {/* =================================================
              ERREUR
          ================================================= */}

          {error && (
            <div style={styles.errorBox}>
              <span style={styles.alertIcon}>
                ⚠️
              </span>

              <span>
                {error}
              </span>
            </div>
          )}

          {/* =================================================
              SUCCÈS
          ================================================= */}

          {success && (
            <div style={styles.successBox}>
              <span style={styles.successIcon}>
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

          {ready && (
            <form
              onSubmit={handleSubmit}
              style={styles.form}
            >
              {/* =================================================
                  NOUVEAU MOT DE PASSE
              ================================================= */}

              <div style={styles.field}>
                <label style={styles.label}>
                  Nouveau mot de passe
                </label>

                <div style={styles.inputWrapper}>
                  <span style={styles.inputIcon}>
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
                        event.target.value,
                      )
                    }
                    placeholder="Minimum 6 caractères"
                    autoComplete="new-password"
                    disabled={loading}
                    style={styles.input}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (current) => !current,
                      )
                    }
                    style={styles.eyeButton}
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

              {/* =================================================
                  CONFIRMATION
              ================================================= */}

              <div style={styles.field}>
                <label style={styles.label}>
                  Confirmer le mot de passe
                </label>

                <div style={styles.inputWrapper}>
                  <span style={styles.inputIcon}>
                    🔒
                  </span>

                  <input
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    value={
                      confirmPassword
                    }
                    onChange={(event) =>
                      setConfirmPassword(
                        event.target.value,
                      )
                    }
                    placeholder="Répétez le nouveau mot de passe"
                    autoComplete="new-password"
                    disabled={loading}
                    style={styles.input}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        (current) =>
                          !current,
                      )
                    }
                    style={styles.eyeButton}
                    aria-label={
                      showConfirmPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {showConfirmPassword
                      ? "🙈"
                      : "👁️"}
                  </button>
                </div>
              </div>

              {/* =================================================
                  CONSEILS
              ================================================= */}

              <div style={styles.securityBox}>
                <strong>
                  🔐 Conseil de sécurité
                </strong>

                <span>
                  Utilisez un mot de passe
                  personnel d'au moins 6
                  caractères et évitez de le
                  partager avec quelqu'un.
                </span>
              </div>

              {/* =================================================
                  BOUTON
              ================================================= */}

              <button
                type="submit"
                disabled={loading}
                style={{
                  ...styles.submitButton,

                  ...(loading
                    ? styles.submitButtonDisabled
                    : {}),
                }}
              >
                {loading ? (
                  <>
                    <span
                      style={styles.buttonSpinner}
                    />

                    Modification...
                  </>
                ) : (
                  <>
                    🔐 Modifier mon mot de passe
                  </>
                )}
              </button>
            </form>
          )}

          {/* =================================================
              LIEN APRÈS SUCCÈS
          ================================================= */}

          {success && (
            <button
              type="button"
              onClick={handleBack}
              style={styles.backButton}
            >
              ← Retour à la connexion
            </button>
          )}

          {/* =================================================
              LIEN SI SESSION INVALIDE
          ================================================= */}

          {!ready && !success && (
            <button
              type="button"
              onClick={handleNewRequest}
              style={styles.backButton}
            >
              ← Retour à la connexion
            </button>
          )}

          {/* =================================================
              FOOTER CARTE
          ================================================= */}

          <div style={styles.cardFooter}>
            <strong>
              JM DIGITAL
            </strong>

            <span>
              Gestion professionnelle •
              Sécurisée • Moderne
            </span>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

/* =========================================================
   HEADER
========================================================= */

function Header({
  onBack,
}: {
  onBack: () => void
}) {
  return (
    <header style={styles.header}>
      <button
        type="button"
        onClick={onBack}
        style={styles.logoButton}
      >
        <div style={styles.headerLogo}>
          <span>JM</span>

          <small>
            GESTION
          </small>
        </div>

        <div style={styles.headerText}>
          <strong>
            JM GESTION
          </strong>

          <span>
            Gestion professionnelle
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={onBack}
        style={styles.homeButton}
      >
        ← Connexion
      </button>
    </header>
  )
}

/* =========================================================
   FOOTER
========================================================= */

function Footer() {
  return (
    <footer style={styles.footer}>
      <span>
        © {new Date().getFullYear()} JM GESTION
      </span>

      <span>•</span>

      <span>
        JM DIGITAL
      </span>

      <span>•</span>

      <span>
        Gestion professionnelle
      </span>
    </footer>
  )
}

/* =========================================================
   STYLES
========================================================= */

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",

    background:
      "radial-gradient(circle at 10% 10%, rgba(201,162,39,0.12), transparent 25%), radial-gradient(circle at 90% 85%, rgba(220,38,38,0.09), transparent 28%), linear-gradient(135deg, #fffaf5 0%, #ffffff 48%, #f8fafc 100%)",

    color: "#111827",

    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",

    display: "flex",
    flexDirection: "column",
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
      "1px solid #eee7d8",

    boxShadow:
      "0 4px 18px rgba(17,24,39,0.05)",
  },

  logoButton: {
    border: "none",
    background: "transparent",

    padding: 0,

    display: "flex",
    alignItems: "center",

    gap: 11,

    cursor: "pointer",

    textAlign: "left",
  },

  headerLogo: {
    width: 49,
    height: 49,

    borderRadius: 14,

    background:
      "linear-gradient(135deg, #dc2626, #991b1b 58%, #c9a227)",

    color: "#ffffff",

    display: "flex",
    flexDirection: "column",

    alignItems: "center",
    justifyContent: "center",

    lineHeight: 1,

    boxShadow:
      "0 9px 22px rgba(153,27,27,0.18)",
  },

  headerText: {
    display: "flex",
    flexDirection: "column",

    gap: 2,
  },

  homeButton: {
    border:
      "1px solid #ead8a4",

    background:
      "#fffaf0",

    color:
      "#9f7d14",

    borderRadius: 11,

    padding:
      "10px 15px",

    fontWeight: 800,

    cursor: "pointer",

    fontSize: 13,
  },

  /* =======================================================
     MAIN
  ======================================================= */

  main: {
    flex: 1,

    width: "100%",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    padding:
      "50px 18px 60px",
  },

  /* =======================================================
     CARD
  ======================================================= */

  card: {
    width: "100%",

    maxWidth: 500,

    background:
      "rgba(255,255,255,0.98)",

    border:
      "1px solid #eee7d8",

    borderRadius: 25,

    padding: 32,

    boxShadow:
      "0 25px 75px rgba(17,24,39,0.10)",

    textAlign: "center",
  },

  logo: {
    width: 76,
    height: 76,

    margin:
      "0 auto 20px",

    borderRadius: 22,

    background:
      "linear-gradient(135deg, #dc2626, #991b1b 55%, #c9a227)",

    color: "#ffffff",

    display: "flex",

    flexDirection: "column",

    alignItems: "center",
    justifyContent: "center",

    boxShadow:
      "0 15px 35px rgba(153,27,27,0.18)",
  },

  logoJM: {
    fontSize: 27,

    fontWeight: 950,

    lineHeight: 1,

    letterSpacing: -1.5,
  },

  logoSmall: {
    fontSize: 8,

    fontWeight: 800,

    letterSpacing: 1.5,

    marginTop: 3,
  },

  title: {
    margin: 0,

    fontSize: 28,

    fontWeight: 950,

    letterSpacing: -0.7,
  },

  subtitle: {
    margin:
      "9px auto 25px",

    maxWidth: 390,

    color:
      "#6b7280",

    fontSize: 13,

    lineHeight: 1.6,
  },

  /* =======================================================
     ALERTES
  ======================================================= */

  errorBox: {
    display: "flex",

    alignItems: "flex-start",

    gap: 9,

    textAlign: "left",

    padding:
      "12px 14px",

    marginBottom: 18,

    borderRadius: 11,

    background:
      "#fef2f2",

    border:
      "1px solid #fecaca",

    color:
      "#991b1b",

    fontSize: 12,

    lineHeight: 1.5,
  },

  alertIcon: {
    flexShrink: 0,
  },

  successBox: {
    display: "flex",

    alignItems: "flex-start",

    gap: 9,

    textAlign: "left",

    padding:
      "12px 14px",

    marginBottom: 18,

    borderRadius: 11,

    background:
      "#f0fdf4",

    border:
      "1px solid #bbf7d0",

    color:
      "#166534",

    fontSize: 12,

    lineHeight: 1.5,
  },

  successIcon: {
    width: 18,
    height: 18,

    borderRadius: "50%",

    background:
      "#16a34a",

    color: "#ffffff",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 11,

    fontWeight: 900,

    flexShrink: 0,
  },

  /* =======================================================
     FORMULAIRE
  ======================================================= */

  form: {
    display: "flex",

    flexDirection: "column",

    gap: 16,

    textAlign: "left",
  },

  field: {
    display: "flex",

    flexDirection: "column",

    gap: 7,
  },

  label: {
    fontSize: 13,

    fontWeight: 800,

    color:
      "#111827",
  },

  inputWrapper: {
    display: "flex",

    alignItems: "center",

    minHeight: 50,

    border:
      "1px solid #d1d5db",

    borderRadius: 12,

    background:
      "#ffffff",

    transition:
      "border-color .2s ease, box-shadow .2s ease",
  },

  inputIcon: {
    width: 43,

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 16,

    flexShrink: 0,
  },

  input: {
    flex: 1,

    width: "100%",

    minWidth: 0,

    border: "none",

    outline: "none",

    background:
      "transparent",

    color:
      "#111827",

    fontSize: 14,

    padding:
      "13px 6px 13px 0",
  },

  eyeButton: {
    border: "none",

    background:
      "transparent",

    cursor: "pointer",

    padding:
      "10px 12px",

    fontSize: 16,

    flexShrink: 0,
  },

  securityBox: {
    display: "flex",

    flexDirection: "column",

    gap: 4,

    padding:
      "12px 14px",

    borderRadius: 11,

    background:
      "#fffaf0",

    border:
      "1px solid #ead8a4",

    color:
      "#6b7280",

    fontSize: 10.5,

    lineHeight: 1.5,
  },

  submitButton: {
    minHeight: 52,

    width: "100%",

    border: "none",

    borderRadius: 13,

    background:
      "linear-gradient(135deg, #dc2626 0%, #b91c1c 55%, #c9a227 100%)",

    color:
      "#ffffff",

    fontSize: 14,

    fontWeight: 900,

    cursor: "pointer",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    gap: 8,

    boxShadow:
      "0 12px 25px rgba(153,27,27,0.20)",
  },

  submitButtonDisabled: {
    opacity: 0.68,

    cursor: "not-allowed",
  },

  buttonSpinner: {
    width: 17,
    height: 17,

    borderRadius: "50%",

    border:
      "2px solid rgba(255,255,255,.4)",

    borderTopColor:
      "#ffffff",

    animation:
      "jm-reset-spin .8s linear infinite",
  },

  /* =======================================================
     RETOUR
  ======================================================= */

  backButton: {
    width: "100%",

    marginTop: 18,

    minHeight: 46,

    border:
      "1px solid #ead8a4",

    borderRadius: 11,

    background:
      "#fffaf0",

    color:
      "#9f7d14",

    fontSize: 13,

    fontWeight: 850,

    cursor: "pointer",
  },

  /* =======================================================
     CHARGEMENT
  ======================================================= */

  loadingIcon: {
    width: 70,
    height: 70,

    margin:
      "0 auto 18px",

    borderRadius: 20,

    background:
      "#fffaf0",

    border:
      "1px solid #ead8a4",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    fontSize: 27,
  },

  loadingBox: {
    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    gap: 9,

    padding: 13,

    borderRadius: 11,

    background:
      "#f9fafb",

    color:
      "#6b7280",

    fontSize: 12,
  },

  spinner: {
    width: 17,
    height: 17,

    borderRadius: "50%",

    border:
      "2px solid #e5e7eb",

    borderTopColor:
      "#dc2626",

    animation:
      "jm-reset-spin .8s linear infinite",
  },

  /* =======================================================
     FOOTER CARTE
  ======================================================= */

  cardFooter: {
    marginTop: 24,

    paddingTop: 17,

    borderTop:
      "1px solid #f3f4f6",

    display: "flex",

    flexDirection: "column",

    gap: 3,

    alignItems: "center",
  },

  /* =======================================================
     FOOTER GLOBAL
  ======================================================= */

  footer: {
    padding:
      "18px 15px",

    borderTop:
      "1px solid #eee7d8",

    background:
      "#ffffff",

    display: "flex",

    alignItems: "center",
    justifyContent: "center",

    gap: 9,

    flexWrap: "wrap",

    color:
      "#9ca3af",

    fontSize: 10.5,
  },
}

/* =========================================================
   STYLES GLOBAUX
========================================================= */

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-reset-password-styles",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-reset-password-styles"

  style.textContent = `
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
    }

    button,
    input {
      font-family: inherit;
    }

    button:focus-visible,
    input:focus-visible {
      outline: 3px solid rgba(201,162,39,.22);
      outline-offset: 2px;
    }

    @keyframes jm-reset-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 600px) {
      .jm-reset-card {
        padding: 22px !important;
        border-radius: 18px !important;
      }
    }

    @media (max-width: 430px) {
      .jm-reset-card {
        padding: 18px !important;
      }
    }
  `

  document.head.appendChild(style)
}