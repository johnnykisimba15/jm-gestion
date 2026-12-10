
import { useEffect, useRef, useState, type FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = { onBack: () => void }

type InvitationInfo = {
  email: string
  parent_name?: string | null
  expires_at?: string | null
}

const RED = "#8F1D1D"

export default function InscriptionParent({ onBack }: Props) {
  const token =
    new URLSearchParams(window.location.search).get("token")?.trim() ?? ""

  const [invitation, setInvitation] = useState<InvitationInfo | null>(null)
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const activationStarted = useRef(false)

  // Vérifier le lien d'invitation
  useEffect(() => {
    let active = true

    const loadInvitation = async () => {
      if (!token) {
        setError(
          "Le lien d’invitation est incomplet. Ouvrez le lien reçu de l’établissement."
        )
        setLoading(false)
        return
      }

      try {
        const { data, error: rpcError } = await supabase.rpc(
          "jm_verifier_invitation_parent",
          { p_token: token }
        )

        if (rpcError) throw rpcError

        const row = Array.isArray(data) ? data[0] : data

        if (!row?.email) {
          throw new Error(
            "Cette invitation est invalide, expirée ou déjà utilisée. Contactez l’établissement pour obtenir un nouveau lien."
          )
        }

        if (!active) return

        setInvitation(row as InvitationInfo)
        setEmail(String(row.email))
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Impossible de vérifier cette invitation."
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadInvitation()

    return () => {
      active = false
    }
  }, [token])

  // Terminer automatiquement l'activation après confirmation e-mail
  useEffect(() => {
    let active = true

    const activateIfAuthenticated = async () => {
      const { data } = await supabase.auth.getSession()

      if (
        !active ||
        !data.session ||
        !token ||
        activationStarted.current
      ) {
        return
      }

      activationStarted.current = true
      setSubmitting(true)
      setError("")

      try {
        const { error: activationError } = await supabase.rpc(
          "jm_activer_invitation_parent",
          { p_token: token }
        )

        if (activationError) throw activationError

        window.history.replaceState({}, "", "/espace-parent")
        window.location.reload()
      } catch (e) {
        activationStarted.current = false

        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "L’activation du compte a échoué. Connectez-vous avec l’adresse invitée puis réessayez."
          )
        }
      } finally {
        if (active) setSubmitting(false)
      }
    }

    void activateIfAuthenticated()

    return () => {
      active = false
    }
  }, [token])

  // Créer un nouveau compte parent
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setMessage("")

    if (!invitation) return

    if (password.length < 8) {
      return setError("Choisissez un mot de passe d’au moins 8 caractères.")
    }

    if (password !== confirmation) {
      return setError("Les deux mots de passe ne correspondent pas.")
    }

    setSubmitting(true)
    activationStarted.current = true

    try {
      const redirectTo =
        `${window.location.origin}/espace-parent/inscription?token=${encodeURIComponent(token)}`

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: invitation.email,
        password,
        options: {
          emailRedirectTo: redirectTo,
        },
      })

      if (signUpError) throw signUpError

      if (data.session) {
        const { error: activationError } = await supabase.rpc(
          "jm_activer_invitation_parent",
          { p_token: token }
        )

        if (activationError) throw activationError

        window.history.replaceState({}, "", "/espace-parent")
        window.location.reload()
      } else {
        activationStarted.current = false

        setMessage(
          "Votre compte a été créé. Consultez votre boîte e-mail et confirmez votre adresse. Le lien de confirmation vous ramènera ici pour terminer l’activation."
        )
      }
    } catch (e) {
      activationStarted.current = false

      setError(
        e instanceof Error
          ? e.message
          : "Impossible de créer le compte. Si cette adresse possède déjà un compte, connectez-vous ci-dessous."
      )
    } finally {
      setSubmitting(false)
    }
  }

  // Connexion si le parent possède déjà un compte
  const handleExistingAccount = async () => {
    setError("")
    setMessage("")

    if (!email || !password) {
      return setError("Saisissez votre mot de passe pour vous connecter.")
    }

    setSubmitting(true)
    activationStarted.current = true

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        })

      if (loginError) throw loginError

      const { error: activationError } = await supabase.rpc(
        "jm_activer_invitation_parent",
        { p_token: token }
      )

      if (activationError) throw activationError

      window.history.replaceState({}, "", "/espace-parent")
      window.location.reload()
    } catch (e) {
      activationStarted.current = false

      setError(
        e instanceof Error
          ? e.message
          : "Connexion ou activation impossible."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        background: "#f5f5f5",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#fff",
          border: "1px solid #e7e7e7",
          borderRadius: 18,
          padding: 30,
          boxShadow: "0 12px 35px rgba(0,0,0,.07)",
        }}
      >
        <div
          style={{
            color: RED,
            fontWeight: 900,
            letterSpacing: 1.2,
            fontSize: 12,
          }}
        >
          JM GESTION · ESPACE PARENT
        </div>

        <h1
          style={{
            margin: "10px 0 6px",
            color: "#171313",
            fontSize: 27,
          }}
        >
          Activation de votre compte
        </h1>

        <p style={{ color: "#666", lineHeight: 1.6, marginTop: 0 }}>
          Créez votre accès personnel pour suivre la scolarité de votre enfant.
        </p>

        {loading ? <p>Vérification de votre invitation…</p> : null}

        {invitation && !loading ? (
          <>
            {invitation.parent_name ? (
              <p
                style={{
                  background: "#faf5f5",
                  padding: 12,
                  borderRadius: 9,
                }}
              >
                Bienvenue, <strong>{invitation.parent_name}</strong>.
              </p>
            ) : null}

            <form
              onSubmit={handleSubmit}
              style={{ display: "grid", gap: 13 }}
            >
              <label
                style={{
                  display: "grid",
                  gap: 6,
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                Adresse e-mail invitée
                <input
                  value={email}
                  readOnly
                  type="email"
                  style={fieldStyle}
                />
              </label>

              <label
                style={{
                  display: "grid",
                  gap: 6,
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                Mot de passe
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  style={fieldStyle}
                  placeholder="8 caractères minimum"
                />
              </label>

              <label
                style={{
                  display: "grid",
                  gap: 6,
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                Confirmer le mot de passe
                <input
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  type="password"
                  autoComplete="new-password"
                  required
                  style={fieldStyle}
                />
              </label>

              <button
                disabled={submitting}
                type="submit"
                style={buttonStyle}
              >
                {submitting
                  ? "Activation en cours…"
                  : "Créer mon compte parent"}
              </button>
            </form>

            <div
              style={{
                borderTop: "1px solid #eee",
                marginTop: 22,
                paddingTop: 18,
              }}
            >
              <p style={{ fontSize: 13, color: "#666" }}>
                Vous avez déjà un compte avec cette adresse ? Saisissez votre
                mot de passe ci-dessus.
              </p>

              <button
                disabled={submitting}
                onClick={() => void handleExistingAccount()}
                type="button"
                style={{
                  ...buttonStyle,
                  background: "#fff",
                  color: RED,
                  border: `1px solid ${RED}`,
                }}
              >
                Me connecter et activer l’invitation
              </button>
            </div>
          </>
        ) : null}

        {error ? (
          <p
            role="alert"
            style={{
              color: "#a01818",
              background: "#fff1f1",
              padding: 12,
              borderRadius: 8,
              lineHeight: 1.5,
            }}
          >
            {error}
          </p>
        ) : null}

        {message ? (
          <p
            role="status"
            style={{
              color: "#17643a",
              background: "#eefaf2",
              padding: 12,
              borderRadius: 8,
              lineHeight: 1.5,
            }}
          >
            {message}
          </p>
        ) : null}

        <button
          onClick={onBack}
          type="button"
          style={{
            marginTop: 18,
            border: 0,
            background: "transparent",
            color: "#555",
            cursor: "pointer",
            fontWeight: 700,
          }}
        >
          ← Retour à la connexion
        </button>
      </section>
    </main>
  )
}

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "12px 13px",
  border: "1px solid #d8d8d8",
  borderRadius: 9,
  fontSize: 15,
}

const buttonStyle = {
  width: "100%",
  padding: "13px 16px",
  border: 0,
  borderRadius: 9,
  background: RED,
  color: "#fff",
  fontWeight: 800,
  fontSize: 14,
  cursor: "pointer",
}
