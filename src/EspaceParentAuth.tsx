
import { useState, type FormEvent, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  onBack: () => void
  pending?: boolean
}

type ParentMetadata = {
  account_type?: string
  full_name?: string
  phone?: string
  establishment_id?: string
}

export default function EspaceParentAuth({
  onBack,
  pending = false,
}: Props) {
  const [mode, setMode] = useState<"login" | "request">("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [nom, setNom] = useState("")
  const [telephone, setTelephone] = useState("")
  const [establishmentId, setEstablishmentId] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const inputStyle: CSSProperties = {
    width: "100%",
    padding: "13px 14px",
    border: "1px solid #dedede",
    borderRadius: 10,
    boxSizing: "border-box",
    marginTop: 7,
    fontSize: 14,
    outlineColor: "#8F1D1D",
    background: "#fff",
  }

  const labelStyle: CSSProperties = {
    display: "block",
    fontWeight: 700,
    fontSize: 13,
    color: "#333",
  }

  const primaryButton: CSSProperties = {
    width: "100%",
    padding: 14,
    background: "#8F1D1D",
    color: "#fff",
    border: 0,
    borderRadius: 10,
    fontWeight: 800,
    fontSize: 14,
    cursor: "pointer",
  }

  const secondaryButton: CSSProperties = {
    width: "100%",
    padding: 11,
    background: "transparent",
    border: 0,
    color: "#8F1D1D",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 13,
  }

  const resetMessages = () => {
    setError("")
    setMessage("")
  }

  const saveAccessRequest = async (
    userId: string,
    metadata: ParentMetadata,
    userEmail: string,
  ) => {
    const schoolId = metadata.establishment_id?.trim()

    if (!schoolId) {
      throw new Error(
        "Votre compte ne contient pas l'identifiant de l'école. Contactez le secrétariat pour obtenir de l'aide.",
      )
    }

    const { error: requestError } = await supabase
      .from("demandes_acces_parents")
      .upsert(
        {
          user_id: userId,
          establishment_id: schoolId,
          nom_complet: metadata.full_name?.trim() || "Parent",
          email: userEmail,
          telephone: metadata.phone?.trim() || "",
          statut: "en_attente",
        },
        { onConflict: "user_id" },
      )

    if (requestError) {
      throw new Error(
        "Connexion réussie, mais votre demande d'accès n'a pas pu être enregistrée. Contactez l'école.",
      )
    }
  }

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    resetMessages()
    setBusy(true)

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (loginError) throw loginError

      const metadata = data.user.user_metadata as ParentMetadata

      if (metadata.account_type === "parent") {
        await saveAccessRequest(
          data.user.id,
          metadata,
          data.user.email || email.trim(),
        )

        setMessage(
          "Connexion réussie. Votre demande d'accès est enregistrée. Attendez la validation de l'école.",
        )
      } else {
        setMessage(
          "Connexion réussie. Vérification de votre accès parent nécessaire auprès de l'école.",
        )
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Connexion impossible. Vérifiez vos informations.",
      )
    } finally {
      setBusy(false)
    }
  }

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    resetMessages()
    setBusy(true)

    try {
      const schoolId = establishmentId.trim()

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

      if (!uuidPattern.test(schoolId)) {
        throw new Error(
          "L'identifiant de l'établissement doit être un UUID valide. Demandez-le au secrétariat.",
        )
      }

      if (password.length < 8) {
        throw new Error(
          "Le mot de passe doit contenir au moins 8 caractères.",
        )
      }

      if (!nom.trim() || !telephone.trim()) {
        throw new Error("Veuillez compléter votre nom et votre téléphone.")
      }

      const { data, error: signUpError } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              account_type: "parent",
              full_name: nom.trim(),
              phone: telephone.trim(),
              establishment_id: schoolId,
            },
          },
        })

      if (signUpError) throw signUpError

      if (!data.user) {
        throw new Error("Le compte parent n'a pas pu être créé.")
      }

      if (data.session) {
        await saveAccessRequest(
          data.user.id,
          {
            account_type: "parent",
            full_name: nom.trim(),
            phone: telephone.trim(),
            establishment_id: schoolId,
          },
          email.trim(),
        )
      }

      setMessage(
        data.session
          ? "Votre demande d'accès a été envoyée. Attendez la validation de l'école."
          : "Votre compte a été créé. Consultez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous ici pour transmettre votre demande à l'école.",
      )

      setMode("login")
      setPassword("")
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Impossible de créer votre compte parent.",
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        boxSizing: "border-box",
        background: "linear-gradient(135deg, #f8f5f5, #eee7e7)",
      }}
    >
      <form
        onSubmit={mode === "login" ? submitLogin : submitRequest}
        style={{
          width: "min(100%, 450px)",
          background: "#fff",
          padding: 28,
          borderRadius: 20,
          boxShadow: "0 15px 45px #00000012",
          display: "grid",
          gap: 17,
          boxSizing: "border-box",
        }}
      >
        <header style={{ textAlign: "center" }}>
          <div
            style={{
              width: 58,
              height: 58,
              margin: "0 auto 12px",
              borderRadius: 16,
              background: "#F4E2E2",
              color: "#8F1D1D",
              display: "grid",
              placeItems: "center",
              fontSize: 27,
              fontWeight: 900,
            }}
          >
            JM
          </div>

          <div
            style={{
              color: "#8F1D1D",
              fontWeight: 950,
              fontSize: 22,
              letterSpacing: 1,
            }}
          >
            JM GESTION
          </div>

          <h1 style={{ margin: "9px 0 5px", fontSize: 23 }}>
            Espace Parent
          </h1>

          <p style={{ margin: 0, color: "#777", fontSize: 13 }}>
            {mode === "login"
              ? "Suivez la scolarité de vos enfants en toute simplicité."
              : "Créez votre compte pour demander l'accès aux dossiers de vos enfants."}
          </p>
        </header>

        {mode === "request" && (
          <>
            <label style={labelStyle}>
              Nom complet
              <input
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                style={inputStyle}
                placeholder="Votre nom et prénom"
                autoComplete="name"
              />
            </label>

            <label style={labelStyle}>
              Numéro de téléphone
              <input
                required
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                style={inputStyle}
                placeholder="+243..."
                autoComplete="tel"
              />
            </label>

            <label style={labelStyle}>
              Identifiant de l'établissement
              <input
                required
                value={establishmentId}
                onChange={(e) => setEstablishmentId(e.target.value)}
                style={inputStyle}
                placeholder="UUID communiqué par l'école"
              />
              <small style={{ color: "#777", display: "block", marginTop: 6 }}>
                Demandez cet identifiant au secrétariat de votre école.
              </small>
            </label>
          </>
        )}

        <label style={labelStyle}>
          Adresse e-mail
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
            placeholder="exemple@email.com"
          />
        </label>

        <label style={labelStyle}>
          Mot de passe
          <input
            required
            type="password"
            minLength={8}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            placeholder="8 caractères minimum"
          />
        </label>

        {pending && (
          <div
            role="status"
            style={{
              color: "#8F1D1D",
              background: "#F4E2E2",
              padding: 13,
              borderRadius: 10,
              fontSize: 13,
            }}
          >
            Votre compte est connecté, mais l'école n'a pas encore validé
            votre demande ou associé votre dossier parent. L'accès aux
            informations des élèves reste bloqué jusque-là.
          </div>
        )}

        {error && (
          <div
            role="alert"
            style={{
              color: "#B42318",
              background: "#FEECEC",
              padding: 12,
              borderRadius: 10,
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              color: "#16794B",
              background: "#EAF7EF",
              padding: 12,
              borderRadius: 10,
              fontSize: 13,
            }}
          >
            {message}
          </div>
        )}

        <button
          disabled={busy}
          type="submit"
          style={{
            ...primaryButton,
            opacity: busy ? 0.65 : 1,
            cursor: busy ? "wait" : "pointer",
          }}
        >
          {busy
            ? "Veuillez patienter..."
            : mode === "login"
              ? "Se connecter"
              : "Créer mon compte parent"}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setMode(mode === "login" ? "request" : "login")
            resetMessages()
          }}
          style={secondaryButton}
        >
          {mode === "login"
            ? "Première connexion ? Créer un compte parent"
            : "J'ai déjà un compte parent"}
        </button>

        <div
          style={{
            borderTop: "1px solid #eee",
            paddingTop: 12,
          }}
        >
          <button
            type="button"
            onClick={onBack}
            style={{
              ...secondaryButton,
              color: "#666",
            }}
          >
            ← Retour à JM GESTION
          </button>
        </div>

        <p
          style={{
            textAlign: "center",
            color: "#999",
            fontSize: 11,
            margin: 0,
          }}
        >
          JM DIGITAL · Gestion scolaire intelligente
        </p>
      </form>
    </main>
  )
}
