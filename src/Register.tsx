
import { useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { supabase } from "./lib/supabaseClient"

type FormState = {
  establishmentName: string
  activityType: string
  customActivity: string
  sector: string
  city: string
  address: string
  phone: string
  rccm: string
  numeroImpot: string
  logoFile: File | null
  responsibleName: string
  function: string
  email: string
  password: string
  confirmPassword: string
  acceptTerms: boolean
}

type RegisterProps = { onBack: () => void }

const MAX_LOGO_SIZE = 2 * 1024 * 1024
const LOGO_BUCKET = "logos-etablissements"

const activities = [
  ["ecole", "École"],
  ["universite", "Université"],
  ["guest-house", "Guest-house / Maison d'hôtes"],
  ["hotel", "Hôtel / Motel / Lodge"],
  ["restaurant", "Restaurant"],
  ["terrasse", "Terrasse / Bar"],
  ["salle-fete", "Salle de fête / Événementiel"],
  ["boutique", "Boutique / Commerce"],
  ["supermarche", "Supermarché / Dépôt"],
  ["quincaillerie", "Quincaillerie / Matériaux"],
  ["pharmacie", "Pharmacie"],
  ["clinique", "Clinique / Centre de santé"],
  ["cabinet-medical", "Cabinet médical / Dentaire"],
  ["laboratoire", "Laboratoire médical"],
  ["optique", "Optique"],
  ["salon", "Salon de coiffure / Beauté"],
  ["cosmetique", "Maison cosmétique"],
  ["gestion-stock", "Gestion de stock / Entrepôt"],
  ["habillement", "Vêtements / Chaussures"],
  ["electronique", "Électronique / Informatique"],
  ["electromenager", "Électroménager"],
  ["pressing", "Pressing / Blanchisserie"],
  ["immobilier", "Agence immobilière / Immobilier"],
  ["garage", "Garage / Mécanique"],
  ["lavage-auto", "Lavage automobile"],
  ["transport", "Transport / Logistique"],
  ["agriculture", "Agriculture / Élevage"],
  ["boulangerie", "Boulangerie / Pâtisserie"],
  ["atelier", "Atelier / Fabrication"],
  ["cybercafe", "Cybercafé / Impression"],
  ["services", "Entreprise de services"],
  ["comptabilite", "Cabinet comptable"],
  ["eglise", "Église / Organisation religieuse"],
  ["ong", "ONG / Association"],
  ["autre", "Autre activité"],
] as const

const emptyForm: FormState = {
  establishmentName: "",
  activityType: "",
  customActivity: "",
  sector: "",
  city: "",
  address: "",
  phone: "",
  rccm: "",
  numeroImpot: "",
  logoFile: null,
  responsibleName: "",
  function: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
}

const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

const logoExtension = (file: File): string | null => {
  const extensions: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
  }

  return extensions[file.type] ?? null
}

export default function Register({ onBack }: RegisterProps) {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [logoPreview, setLogoPreview] = useState("")

  useEffect(() => {
    if (!form.logoFile) {
      setLogoPreview("")
      return
    }

    const previewUrl = URL.createObjectURL(form.logoFile)
    setLogoPreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [form.logoFile])

  const update = (
    field: keyof FormState,
    value: string | boolean | File | null,
  ) => {
    setForm(old => ({ ...old, [field]: value }))
    setError("")
  }

  const activityLabel = useMemo(() => {
    if (form.activityType === "autre") {
      return form.customActivity.trim()
    }

    return activities.find(([value]) => value === form.activityType)?.[1] ?? ""
  }, [form.activityType, form.customActivity])

  const progress = useMemo(() => {
    const fields = [
      !!form.activityType,
      form.activityType !== "autre" || !!form.customActivity.trim(),
      !!form.establishmentName.trim(),
      !!form.sector,
      !!form.city.trim(),
      !!form.address.trim(),
      !!form.phone.trim(),
      !!form.responsibleName.trim(),
      !!form.function,
      isValidEmail(form.email),
      form.password.length >= 8,
      !!form.confirmPassword &&
        form.password === form.confirmPassword,
      form.acceptTerms,
    ]

    return Math.round(
      (fields.filter(Boolean).length / fields.length) * 100,
    )
  }, [form])

  const validateStep = () => {
    setError("")

    if (step === 1) {
      if (
        !form.activityType ||
        !form.establishmentName.trim() ||
        !form.sector ||
        !form.city.trim() ||
        !form.address.trim() ||
        !form.phone.trim() ||
        (form.activityType === "autre" &&
          !form.customActivity.trim())
      ) {
        setError(
          "Complétez tous les champs obligatoires de l'établissement.",
        )
        return false
      }

      if (form.logoFile) {
        if (!logoExtension(form.logoFile)) {
          setError("Le logo doit être au format PNG, JPG ou WEBP.")
          return false
        }

        if (form.logoFile.size > MAX_LOGO_SIZE) {
          setError("Le logo ne doit pas dépasser 2 Mo.")
          return false
        }
      }
    }

    if (step === 2) {
      if (
        !form.responsibleName.trim() ||
        !form.function ||
        !isValidEmail(form.email)
      ) {
        setError(
          "Complétez le responsable, sa fonction et une adresse e-mail valide.",
        )
        return false
      }
    }

    if (step === 3) {
      if (form.password.length < 8) {
        setError(
          "Le mot de passe doit contenir au moins 8 caractères.",
        )
        return false
      }

      if (form.password !== form.confirmPassword) {
        setError("Les mots de passe ne correspondent pas.")
        return false
      }

      if (!form.acceptTerms) {
        setError("Veuillez accepter les conditions d'utilisation.")
        return false
      }
    }

    return true
  }

  const next = () => {
    if (!validateStep()) return
    setStep(current => Math.min(3, current + 1))
  }

  const back = () => {
    setError("")

    if (step > 1) {
      setStep(current => current - 1)
    } else {
      onBack()
    }
  }

  const chooseLogo = (file?: File) => {
    if (!file) return

    if (!logoExtension(file)) {
      setError("Le logo doit être au format PNG, JPG ou WEBP.")
      return
    }

    if (file.size > MAX_LOGO_SIZE) {
      setError("Le logo ne doit pas dépasser 2 Mo.")
      return
    }

    update("logoFile", file)
  }

  const createAccount = async () => {
    setError("")
    setSuccess("")

    if (step !== 3 || !validateStep()) return

    setLoading(true)

    try {
      const { data, error: authError } =
        await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            data: {
              establishmentName: form.establishmentName.trim(),
              activityType: activityLabel,
              activityTypeKey: form.activityType,
              sector: form.sector,
              city: form.city.trim(),
              address: form.address.trim(),
              phone: form.phone.trim(),
              rccm: form.rccm.trim(),
              numeroImpot: form.numeroImpot.trim(),
              responsibleName: form.responsibleName.trim(),
              function: form.function,
            },
          },
        })

      if (authError) {
        console.error("Erreur inscription Supabase :", authError)
        setError(
          authError.message ||
            "Impossible de créer le compte utilisateur.",
        )
        return
      }

      if (!data.user) {
        setError("Le compte utilisateur n'a pas pu être créé.")
        return
      }

      // Supabase peut exiger la confirmation de l'adresse e-mail.
      // Sans session, on ne tente pas les insertions protégées par RLS.
      // Le logo local ne peut pas être envoyé avant authentification.
      if (!data.session) {
        setSuccess(
          "Votre compte utilisateur a été créé. Confirmez votre adresse e-mail, puis connectez-vous. L'établissement, ses informations légales et son logo ne sont pas encore enregistrés. Une étape de finalisation après connexion sera nécessaire.",
        )
        return
      }

      const userId = data.user.id

      // Enregistrer d'abord l'établissement.
      const { data: establishment, error: establishmentError } =
        await supabase
          .from("etablissements")
          .insert({
            user_id: userId,
            nom: form.establishmentName.trim(),
            type_activite: activityLabel,
            ville: form.city.trim(),
            adresse: form.address.trim(),
            telephone: form.phone.trim(),
            rccm: form.rccm.trim() || null,
            numero_impot: form.numeroImpot.trim() || null,
            responsable_nom: form.responsibleName.trim(),
            responsable_fonction: form.function,
            email: form.email.trim(),
            actif: true,
          })
          .select()
          .single()

      if (establishmentError || !establishment) {
        console.error(
          "Erreur création établissement :",
          establishmentError,
        )

        setError(
          "Le compte utilisateur existe, mais l'établissement n'a pas été enregistré. Ne recréez pas le compte. Vérifiez les permissions Supabase et la ligne de l'utilisateur.",
        )
        return
      }

      // Envoyer le logo dans le dossier privé de l'utilisateur.
      if (form.logoFile) {
        const extension = logoExtension(form.logoFile)

        if (!extension) {
          setError(
            "L'établissement est créé, mais le format du logo n'est pas valide.",
          )
          return
        }

        const logoPath =
          `${userId}/${establishment.id}/logo.${extension}`

        const { error: uploadError } = await supabase.storage
          .from(LOGO_BUCKET)
          .upload(logoPath, form.logoFile, {
            upsert: true,
            contentType: form.logoFile.type,
            cacheControl: "3600",
          })

        if (uploadError) {
          console.error("Erreur envoi logo :", uploadError)

          setError(
            "L'établissement est créé, mais l'envoi du logo a échoué. Vérifiez les politiques du stockage Supabase. Ne recommencez pas l'inscription.",
          )
          return
        }

        const { error: logoUpdateError } = await supabase
          .from("etablissements")
          .update({ logo_url: logoPath })
          .eq("id", establishment.id)
          .eq("user_id", userId)

        if (logoUpdateError) {
          console.error(
            "Erreur enregistrement du chemin du logo :",
            logoUpdateError,
          )

          const { error: cleanupError } = await supabase.storage
            .from(LOGO_BUCKET)
            .remove([logoPath])

          if (cleanupError) {
            console.error(
              "Impossible de nettoyer le fichier du logo :",
              cleanupError,
            )
          }

          setError(
            "L'établissement est créé, mais le chemin du logo n'a pas pu être enregistré. Vérifiez les permissions UPDATE de la table etablissements.",
          )
          return
        }
      }

      // Créer le profil administrateur.
      const { error: profileError } = await supabase
        .from("profils")
        .insert({
          id: userId,
          etablissement_id: establishment.id,
          nom: form.responsibleName.trim(),
          telephone: form.phone.trim(),
          role: "admin",
          actif: true,
        })

      if (profileError) {
        console.error("Erreur création profil :", profileError)

        setError(
          "L'établissement a été enregistré, mais le profil administrateur n'a pas été créé. Vérifiez la table profils et ses politiques RLS avant de poursuivre. Ne recommencez pas l'inscription.",
        )
        return
      }

      setSuccess(
        form.logoFile
          ? "Votre compte, votre établissement, ses informations légales, son logo et votre profil administrateur ont été enregistrés."
          : "Votre compte, votre établissement, ses informations légales et votre profil administrateur ont été enregistrés.",
      )
    } catch (e) {
      console.error("Erreur inattendue lors de l'inscription :", e)

      setError(
        "Une erreur inattendue est survenue. Vérifiez la connexion et l'état de votre inscription avant de réessayer.",
      )
    } finally {
      setLoading(false)
    }
  }

  const field = (
    label: string,
    control: ReactNode,
    required = false,
  ) => (
    <div className="rf-field">
      <label className="rf-label">
        {label}
        {required && <b> *</b>}
      </label>
      {control}
    </div>
  )

  const input = (
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    type = "text",
  ) => (
    <input
      className="rf-input"
      value={value}
      onChange={event => onChange(event.target.value)}
      placeholder={placeholder}
      type={type}
    />
  )

  return (
    <div className="rf-page">
      <style>{`
        .rf-page,.rf-page *{box-sizing:border-box}
        .rf-page{min-height:100vh;padding:28px;background:#030303;display:flex;align-items:center;justify-content:center;font-family:Inter,Arial,sans-serif;color:#111827}
        .rf-shell{width:min(1440px,100%);min-height:690px;display:grid;grid-template-columns:.78fr 1fr;border-radius:24px;overflow:hidden;background:#fff;box-shadow:0 25px 80px #0009}
        .rf-hero{position:relative;isolation:isolate;overflow:hidden;padding:42px 38px 32px;color:#fff;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(circle at 86% 22%,#c4000b99,transparent 27%),linear-gradient(125deg,#050505 0%,#240000 35%,#700006 72%,#c9000b 100%)}
        .rf-hero:before,.rf-hero:after{content:"";position:absolute;z-index:-1;width:300px;height:300px;border:1px solid #ffffff12;border-radius:50%;right:-150px;top:55px;box-shadow:0 0 0 25px #ffffff06,0 0 0 55px #ffffff05}
        .rf-hero:after{width:250px;height:250px;right:25px;top:auto;bottom:-140px}
        .rf-logo-left{width:180px;height:105px;object-fit:contain;object-position:left center}
        .rf-hero h1{font-size:clamp(30px,3vw,43px);line-height:1.08;letter-spacing:-1px;margin:30px 0 15px;font-weight:850;color:#fff}
        .rf-hero p{max-width:410px;font-size:14px;line-height:1.75;color:#ffffffdf}
        .rf-chips{display:flex;flex-wrap:wrap;gap:9px;margin-top:25px;max-width:420px}
        .rf-chip{border:1px solid #ffffff6b;background:#0004;color:white;border-radius:30px;padding:9px 13px;font-size:11px;font-weight:700}
        .rf-promo{max-width:370px;border:1px solid #ffffff40;border-radius:16px;background:#0004;padding:16px 18px}
        .rf-promo strong{display:block;font-size:14px;margin-bottom:6px}.rf-promo span{font-size:12px;line-height:1.6;color:#ffffffdf}
        .rf-main{padding:28px clamp(22px,3.5vw,46px);background:linear-gradient(145deg,#fff,#fffafa)}
        .rf-brand{display:flex;justify-content:center;margin-bottom:5px}.rf-brand img{width:130px;height:66px;object-fit:contain}
        .rf-title{margin:0;font-size:27px;font-weight:850;letter-spacing:-.6px;color:#101828}.rf-sub{margin:5px 0 20px;color:#718096;font-size:12px}
        .rf-progress-label{display:flex;justify-content:space-between;font-size:11px;font-weight:750;color:#39465b;margin-bottom:8px}
        .rf-track{height:7px;border-radius:20px;background:#e7eaf0;overflow:hidden;margin-bottom:18px}.rf-fill{height:100%;background:linear-gradient(90deg,#ff1824,#bd000b);transition:width .25s}
        .rf-card{border:1px solid #e1e5ec;border-radius:13px;padding:14px;margin-bottom:10px;box-shadow:0 2px 6px #10182806}
        .rf-card-title{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:850;color:#152238;margin:0 0 5px}
        .rf-icon{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:#fff0f0;color:#d20b16;font-style:normal}
        .rf-help{color:#778399;font-size:11px;margin:0 0 12px}.rf-field{min-width:0;margin-bottom:11px}.rf-field:last-child{margin-bottom:0}
        .rf-label{display:block;margin-bottom:6px;color:#263247;font-size:11px;font-weight:750}.rf-label b{color:#d50916}
        .rf-input{width:100%;height:42px;padding:0 12px;border:1px solid #dce1e8;border-radius:9px;background:#fff;color:#172033;font-size:12px;outline-color:#d50916}
        .rf-input:focus{border-color:#d50916;box-shadow:0 0 0 3px #d5091614}.rf-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .rf-upload{min-height:68px;border:1px dashed #cbd2dd;border-radius:9px;display:flex;align-items:center;justify-content:center;gap:8px;padding:8px;cursor:pointer;color:#758197;font-size:10px;text-align:center;overflow:hidden}
        .rf-upload img{width:44px;height:44px;object-fit:contain}.rf-upload input{display:none}
        .rf-check{display:flex;align-items:flex-start;gap:9px;font-size:10px;line-height:1.5;color:#536176;margin:13px 2px}.rf-check input{accent-color:#d50916;margin-top:2px}
        .rf-actions{display:flex;gap:10px;margin-top:14px}.rf-btn{flex:1;min-height:42px;border-radius:9px;padding:11px 15px;font-size:12px;font-weight:800;cursor:pointer}
        .rf-btn:disabled{opacity:.55;cursor:not-allowed}
        .rf-primary{color:white;border:1px solid #d0000b;background:linear-gradient(100deg,#ed0713,#c9000b);box-shadow:0 5px 13px #cd000c26}
        .rf-secondary{color:#182235;background:white;border:1px solid #d7dde6}.rf-error{background:#fff0f0;border:1px solid #f3c5c8;color:#a20d16;padding:12px;border-radius:9px;font-size:12px;line-height:1.6;margin-bottom:14px}
        .rf-success{background:#effaf1;border:1px solid #b9e5c2;color:#17652a;padding:14px;border-radius:9px;font-size:13px;line-height:1.7;margin-bottom:14px}
        .rf-footer{border-top:1px solid #edf0f4;margin-top:17px;padding-top:13px;color:#8a94a5;font-size:10px;line-height:1.6}
        @media(max-width:850px){.rf-page{padding:12px}.rf-shell{grid-template-columns:1fr}.rf-hero{padding:25px 24px;gap:22px}.rf-hero h1{margin-top:18px;font-size:30px}.rf-logo-left{height:72px;width:150px}.rf-chips{margin-top:15px}.rf-promo{display:none}.rf-main{padding:25px 20px}}
        @media(max-width:480px){.rf-grid{grid-template-columns:1fr;gap:0}.rf-main{padding:22px 15px}.rf-shell{border-radius:15px}.rf-hero{padding:22px 18px}.rf-title{font-size:24px}.rf-card{padding:12px}.rf-page{padding:0}}
      `}</style>

      <div className="rf-shell">
        <aside className="rf-hero">
          <div>
            <img
              className="rf-logo-left"
              src="/jm-digital-logo.png"
              alt="JM DIGITAL"
            />

            <h1>
              Une plateforme moderne pour gérer votre établissement.
            </h1>

            <p>
              Inscrivez-vous et accédez aux outils pour simplifier la
              gestion de votre école, de votre entreprise ou de votre
              activité.
            </p>

            <div className="rf-chips">
              {[
                "École",
                "Université",
                "Guest-house",
                "Restaurant",
                "Boutique",
                "+ Plus d'activités",
              ].map(item => (
                <span className="rf-chip" key={item}>
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="rf-promo">
            <strong>JM GESTION</strong>
            <span>
              Votre partenaire pour une gestion simple et efficace.
            </span>
          </div>
        </aside>

        <main className="rf-main">
          <div className="rf-brand">
            <img src="/jm-digital-logo.png" alt="JM DIGITAL" />
          </div>

          <h2 className="rf-title">Créer votre espace</h2>
          <p className="rf-sub">
            Remplissez les informations ci-dessous pour créer votre compte.
          </p>

          <div className="rf-progress-label">
            <span>Étape {step} sur 3</span>
            <span>{progress}%</span>
          </div>

          <div className="rf-track">
            <div
              className="rf-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          {error && (
            <div className="rf-error" role="alert">
              ⚠ {error}
            </div>
          )}

          {success && (
            <div className="rf-success" role="status">
              <strong>Information sur votre inscription</strong>
              <p>{success}</p>
              <button
                type="button"
                className="rf-btn rf-primary"
                onClick={onBack}
              >
                Retour à l'accueil
              </button>
            </div>
          )}

          {!success && step === 1 && (
            <>
              <section className="rf-card">
                <h3 className="rf-card-title">
                  <i className="rf-icon">◉</i>
                  Type d'activité
                </h3>

                <p className="rf-help">
                  Quelle est votre activité principale ?
                </p>

                <select
                  className="rf-input"
                  value={form.activityType}
                  onChange={event =>
                    update("activityType", event.target.value)
                  }
                  required
                >
                  <option value="">Sélectionnez votre activité</option>
                  {activities.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>

                {form.activityType === "autre" && (
                  <div style={{ marginTop: 12 }}>
                    {field(
                      "Précisez votre activité",
                      input(
                        form.customActivity,
                        value => update("customActivity", value),
                        "Ex. : Agence de communication",
                      ),
                      true,
                    )}
                  </div>
                )}
              </section>

              <section className="rf-card">
                <h3 className="rf-card-title">
                  <i className="rf-icon">▣</i>
                  Informations de l'établissement
                </h3>

                {field(
                  "Nom de l'établissement",
                  input(
                    form.establishmentName,
                    value => update("establishmentName", value),
                    "Ex. : JM School",
                  ),
                  true,
                )}

                {field(
                  "Secteur d'activité",
                  <select
                    className="rf-input"
                    value={form.sector}
                    onChange={event =>
                      update("sector", event.target.value)
                    }
                  >
                    <option value="">Sélectionnez un secteur</option>
                    {[
                      "Éducation",
                      "Commerce",
                      "Santé",
                      "Hôtellerie et restauration",
                      "Beauté et bien-être",
                      "Immobilier",
                      "Transport et logistique",
                      "Industrie et fabrication",
                      "Services",
                      "Agriculture",
                      "Autre",
                    ].map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>,
                  true,
                )}

                <div className="rf-grid">
                  {field(
                    "Ville",
                    input(
                      form.city,
                      value => update("city", value),
                      "Ex. : Likasi",
                    ),
                    true,
                  )}

                  {field(
                    "Téléphone",
                    input(
                      form.phone,
                      value => update("phone", value),
                      "+243 ...",
                      "tel",
                    ),
                    true,
                  )}
                </div>

                {field(
                  "Adresse complète",
                  input(
                    form.address,
                    value => update("address", value),
                    "Commune, avenue, numéro...",
                  ),
                  true,
                )}

                <div className="rf-grid">
                  <div className="rf-field">
                    <label className="rf-label">
                      Logo de l'établissement
                    </label>

                    <label className="rf-upload">
                      {logoPreview && (
                        <img src={logoPreview} alt="Aperçu du logo" />
                      )}

                      <span>
                        {form.logoFile
                          ? form.logoFile.name
                          : "⇧ Ajouter un logo (PNG, JPG ou WEBP)"}
                      </span>

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={event => {
                          chooseLogo(event.target.files?.[0])
                          event.target.value = ""
                        }}
                      />
                    </label>
                  </div>

                  {field(
                    "N° RCCM",
                    input(
                      form.rccm,
                      value => update("rccm", value),
                      "Numéro RCCM",
                    ),
                  )}
                </div>

                {field(
                  "N° IMPÔT",
                  input(
                    form.numeroImpot,
                    value => update("numeroImpot", value),
                    "Numéro d'identification fiscale",
                  ),
                )}
              </section>

              <label className="rf-check">
                <input
                  type="checkbox"
                  checked={form.acceptTerms}
                  onChange={event =>
                    update("acceptTerms", event.target.checked)
                  }
                />
                <span>
                  J'accepte les conditions d'utilisation et la politique
                  de confidentialité.
                </span>
              </label>

              <div className="rf-actions">
                <button
                  type="button"
                  className="rf-btn rf-secondary"
                  onClick={onBack}
                >
                  Annuler
                </button>

                <button
                  type="button"
                  className="rf-btn rf-primary"
                  onClick={next}
                >
                  Suivant →
                </button>
              </div>
            </>
          )}

          {!success && step === 2 && (
            <>
              <section className="rf-card">
                <h3 className="rf-card-title">
                  <i className="rf-icon">♙</i>
                  Responsable de l'espace
                </h3>

                <p className="rf-help">
                  Renseignez la personne qui administrera cet espace.
                </p>

                {field(
                  "Nom complet du responsable",
                  input(
                    form.responsibleName,
                    value => update("responsibleName", value),
                    "Nom du responsable",
                  ),
                  true,
                )}

                {field(
                  "Fonction",
                  <select
                    className="rf-input"
                    value={form.function}
                    onChange={event =>
                      update("function", event.target.value)
                    }
                  >
                    <option value="">Sélectionnez une fonction</option>
                    {[
                      "Directeur",
                      "Directrice",
                      "Gérant",
                      "Gérante",
                      "Administrateur",
                      "Administratrice",
                      "Promoteur",
                      "Promotrice",
                      "Secrétaire",
                      "Comptable",
                      "Responsable",
                      "Propriétaire",
                    ].map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>,
                  true,
                )}

                {field(
                  "Adresse e-mail",
                  input(
                    form.email,
                    value => update("email", value),
                    "exemple@domaine.com",
                    "email",
                  ),
                  true,
                )}
              </section>

              <div className="rf-actions">
                <button
                  type="button"
                  className="rf-btn rf-secondary"
                  onClick={back}
                >
                  ← Retour
                </button>

                <button
                  type="button"
                  className="rf-btn rf-primary"
                  onClick={next}
                >
                  Suivant →
                </button>
              </div>
            </>
          )}

          {!success && step === 3 && (
            <>
              <section className="rf-card">
                <h3 className="rf-card-title">
                  <i className="rf-icon">♙</i>
                  Compte administrateur
                </h3>

                {field(
                  "Mot de passe",
                  <div style={{ display: "flex", gap: 7 }}>
                    <input
                      className="rf-input"
                      style={{ flex: 1 }}
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={event =>
                        update("password", event.target.value)
                      }
                      placeholder="Minimum 8 caractères"
                    />

                    <button
                      type="button"
                      className="rf-btn rf-secondary"
                      onClick={() =>
                        setShowPassword(value => !value)
                      }
                    >
                      {showPassword ? "Masquer" : "Voir"}
                    </button>
                  </div>,
                  true,
                )}

                {field(
                  "Confirmer le mot de passe",
                  <div style={{ display: "flex", gap: 7 }}>
                    <input
                      className="rf-input"
                      style={{ flex: 1 }}
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      value={form.confirmPassword}
                      onChange={event =>
                        update("confirmPassword", event.target.value)
                      }
                      placeholder="Répétez le mot de passe"
                    />

                    <button
                      type="button"
                      className="rf-btn rf-secondary"
                      onClick={() =>
                        setShowConfirm(value => !value)
                      }
                    >
                      {showConfirm ? "Masquer" : "Voir"}
                    </button>
                  </div>,
                  true,
                )}

                <label className="rf-check">
                  <input
                    type="checkbox"
                    checked={form.acceptTerms}
                    onChange={event =>
                      update("acceptTerms", event.target.checked)
                    }
                  />
                  <span>
                    J'accepte les conditions d'utilisation et la politique
                    de confidentialité.
                  </span>
                </label>
              </section>

              <div className="rf-actions">
                <button
                  type="button"
                  className="rf-btn rf-secondary"
                  disabled={loading}
                  onClick={back}
                >
                  ← Retour
                </button>

                <button
                  type="button"
                  className="rf-btn rf-primary"
                  disabled={loading}
                  onClick={createAccount}
                >
                  {loading
                    ? "Création en cours..."
                    : "Créer mon espace →"}
                </button>
              </div>
            </>
          )}

          <div className="rf-footer">
            JM GESTION · Une solution JM DIGITAL pour la gestion de votre
            établissement.
            <br />
            Les informations de l'établissement sont enregistrées dans
            Supabase. Le logo est conservé dans un stockage privé.
          </div>
        </main>
      </div>
    </div>
  )
}
