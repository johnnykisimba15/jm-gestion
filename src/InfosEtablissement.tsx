import {
  useEffect,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

interface InfosEtablissementProps {
  establishmentId: string
  onBack: () => void
}

interface EtablissementForm {
  nom_etablissement: string
  type_activite: string
  ville: string
  adresse: string
  telephone: string
  email: string
  responsable: string
  logo_url: string
  description: string
}

// ============================================================
// ACTIVITÉS
// ============================================================

const activites = [
  "École",
  "Maison d’hôtes",
  "Restaurant",
  "Terrasse",
  "Salle de fête",
  "Boutique",
  "Quincaillerie",
  "Pharmacie",
  "Salon",
  "Gestion de stock",
  "Autre",
]

// ============================================================
// VALEURS INITIALES
// ============================================================

const formulaireInitial: EtablissementForm = {
  nom_etablissement: "",
  type_activite: "",
  ville: "",
  adresse: "",
  telephone: "",
  email: "",
  responsable: "",
  logo_url: "",
  description: "",
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function InfosEtablissement({
  establishmentId,
  onBack,
}: InfosEtablissementProps) {
  const [formulaire, setFormulaire] =
    useState<EtablissementForm>(
      formulaireInitial,
    )

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [message, setMessage] =
    useState("")

  const [error, setError] =
    useState("")

  const [modeEdition, setModeEdition] =
    useState(false)

  const [logoErreur, setLogoErreur] =
    useState(false)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    let actif = true

    async function chargerEtablissement() {
      setLoading(true)
      setError("")
      setMessage("")

      try {
        const { data, error: supabaseError } =
          await supabase
            .from("etablissements")
            .select("*")
            .eq("id", establishmentId)
            .maybeSingle()

        if (supabaseError) {
          throw supabaseError
        }

        if (!actif) {
          return
        }

        if (data) {
          setFormulaire({
            nom_etablissement:
              data.nom_etablissement ||
              data.nom ||
              "",

            type_activite:
              data.type_activite || "",

            ville:
              data.ville || "",

            adresse:
              data.adresse || "",

            telephone:
              data.telephone || "",

            email:
              data.email || "",

            responsable:
              data.responsable || "",

            logo_url:
              data.logo_url || "",

            description:
              data.description || "",
          })
        }
      } catch (err) {
        console.error(
          "Erreur chargement établissement :",
          err,
        )

        if (actif) {
          setError(
            "Impossible de charger les informations de l’établissement.",
          )
        }
      } finally {
        if (actif) {
          setLoading(false)
        }
      }
    }

    chargerEtablissement()

    return () => {
      actif = false
    }
  }, [establishmentId])

  // ==========================================================
  // MODIFICATION CHAMP
  // ==========================================================

  function modifierChamp(
    champ: keyof EtablissementForm,
    valeur: string,
  ) {
    setFormulaire((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))

    setMessage("")
    setError("")

    if (champ === "logo_url") {
      setLogoErreur(false)
    }
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function enregistrer(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    if (
      !formulaire.nom_etablissement.trim()
    ) {
      setError(
        "Le nom de l’établissement est obligatoire.",
      )
      return
    }

    setSaving(true)

    try {
      const donnees = {
        nom_etablissement:
          formulaire.nom_etablissement.trim(),

        type_activite:
          formulaire.type_activite.trim() ||
          null,

        ville:
          formulaire.ville.trim() ||
          null,

        adresse:
          formulaire.adresse.trim() ||
          null,

        telephone:
          formulaire.telephone.trim() ||
          null,

        email:
          formulaire.email.trim() ||
          null,

        responsable:
          formulaire.responsable.trim() ||
          null,

        logo_url:
          formulaire.logo_url.trim() ||
          null,

        description:
          formulaire.description.trim() ||
          null,

        updated_at:
          new Date().toISOString(),
      }

      const { error: updateError } =
        await supabase
          .from("etablissements")
          .update(donnees)
          .eq("id", establishmentId)

      if (updateError) {
        throw updateError
      }

      setMessage(
        "Les informations de l’établissement ont été enregistrées avec succès.",
      )

      setModeEdition(false)
    } catch (err) {
      console.error(
        "Erreur enregistrement établissement :",
        err,
      )

      setError(
        "Impossible d’enregistrer les modifications. Vérifiez votre connexion et les autorisations Supabase.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ANNULER
  // ==========================================================

  async function annulerModification() {
    setError("")
    setMessage("")
    setModeEdition(false)

    try {
      const { data, error: supabaseError } =
        await supabase
          .from("etablissements")
          .select("*")
          .eq("id", establishmentId)
          .maybeSingle()

      if (supabaseError) {
        throw supabaseError
      }

      if (data) {
        setFormulaire({
          nom_etablissement:
            data.nom_etablissement ||
            data.nom ||
            "",

          type_activite:
            data.type_activite || "",

          ville:
            data.ville || "",

          adresse:
            data.adresse || "",

          telephone:
            data.telephone || "",

          email:
            data.email || "",

          responsable:
            data.responsable || "",

          logo_url:
            data.logo_url || "",

          description:
            data.description || "",
        })
      }
    } catch (err) {
      console.error(
        "Erreur restauration données :",
        err,
      )
    }
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            ⟳
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement des informations...
          </h2>

          <p style={styles.loadingText}>
            Nous récupérons les informations de
            votre établissement.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.eyebrow}>
              COMPTE & ABONNEMENT
            </div>

            <h1 style={styles.headerTitle}>
              🏫 Informations établissement
            </h1>

            <p style={styles.headerSubtitle}>
              Consultez et mettez à jour les
              informations de votre établissement.
            </p>
          </div>
        </div>

        <div style={styles.headerIcon}>
          🏫
        </div>
      </div>

      {/* ======================================================
          MESSAGES
      ====================================================== */}

      {message && (
        <div style={styles.successBox}>
          <span style={styles.messageIcon}>
            ✅
          </span>

          <div>
            <strong>Enregistrement réussi</strong>

            <p style={styles.messageText}>
              {message}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div style={styles.errorBox}>
          <span style={styles.messageIcon}>
            ⚠️
          </span>

          <div>
            <strong>Attention</strong>

            <p style={styles.messageText}>
              {error}
            </p>
          </div>
        </div>
      )}

      {/* ======================================================
          CONTENU
      ====================================================== */}

      <form
        onSubmit={enregistrer}
        style={styles.form}
      >
        {/* ====================================================
            CARTE IDENTITÉ
        ==================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <div style={styles.cardEyebrow}>
                IDENTITÉ
              </div>

              <h2 style={styles.cardTitle}>
                Présentation de l’établissement
              </h2>

              <p style={styles.cardDescription}>
                Les informations principales qui
                permettent d’identifier votre
                établissement.
              </p>
            </div>

            <div style={styles.cardIcon}>
              🏢
            </div>
          </div>

          <div style={styles.identityLayout}>
            {/* Logo */}

            <div style={styles.logoSection}>
              <div style={styles.logoPreview}>
                {formulaire.logo_url &&
                !logoErreur ? (
                  <img
                    src={formulaire.logo_url}
                    alt="Logo de l’établissement"
                    style={styles.logoImage}
                    onError={() =>
                      setLogoErreur(true)
                    }
                  />
                ) : (
                  <div style={styles.logoFallback}>
                    🏫
                  </div>
                )}
              </div>

              <div style={styles.logoText}>
                <strong>
                  Logo de l’établissement
                </strong>

                <span>
                  Utilisez une adresse URL d’image
                  publique.
                </span>
              </div>
            </div>

            {/* Champs identité */}

            <div style={styles.fieldsGrid}>
              <Field
                label="Nom de l’établissement"
                required
                value={
                  formulaire.nom_etablissement
                }
                disabled={!modeEdition}
                placeholder="Ex. Complexe Scolaire JM"
                onChange={(value) =>
                  modifierChamp(
                    "nom_etablissement",
                    value,
                  )
                }
              />

              <SelectField
                label="Type d’activité"
                value={
                  formulaire.type_activite
                }
                disabled={!modeEdition}
                options={activites}
                placeholder="Sélectionner une activité"
                onChange={(value) =>
                  modifierChamp(
                    "type_activite",
                    value,
                  )
                }
              />

              <Field
                label="Ville"
                value={formulaire.ville}
                disabled={!modeEdition}
                placeholder="Ex. Likasi"
                onChange={(value) =>
                  modifierChamp(
                    "ville",
                    value,
                  )
                }
              />

              <Field
                label="Adresse"
                value={formulaire.adresse}
                disabled={!modeEdition}
                placeholder="Adresse de l’établissement"
                onChange={(value) =>
                  modifierChamp(
                    "adresse",
                    value,
                  )
                }
              />
            </div>
          </div>
        </section>

        {/* ====================================================
            CONTACT
        ==================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <div style={styles.cardEyebrow}>
                CONTACT
              </div>

              <h2 style={styles.cardTitle}>
                Coordonnées
              </h2>

              <p style={styles.cardDescription}>
                Informations utilisées pour
                contacter l’établissement.
              </p>
            </div>

            <div style={styles.cardIcon}>
              📞
            </div>
          </div>

          <div style={styles.fieldsGrid}>
            <Field
              label="Téléphone"
              value={formulaire.telephone}
              disabled={!modeEdition}
              placeholder="Ex. +243 ..."
              onChange={(value) =>
                modifierChamp(
                  "telephone",
                  value,
                )
              }
            />

            <Field
              label="Adresse e-mail"
              type="email"
              value={formulaire.email}
              disabled={!modeEdition}
              placeholder="contact@etablissement.com"
              onChange={(value) =>
                modifierChamp(
                  "email",
                  value,
                )
              }
            />

            <Field
              label="Responsable"
              value={formulaire.responsable}
              disabled={!modeEdition}
              placeholder="Nom du responsable"
              onChange={(value) =>
                modifierChamp(
                  "responsable",
                  value,
                )
              }
            />

            <Field
              label="URL du logo"
              value={formulaire.logo_url}
              disabled={!modeEdition}
              placeholder="https://..."
              onChange={(value) =>
                modifierChamp(
                  "logo_url",
                  value,
                )
              }
            />
          </div>
        </section>

        {/* ====================================================
            DESCRIPTION
        ==================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <div style={styles.cardEyebrow}>
                DESCRIPTION
              </div>

              <h2 style={styles.cardTitle}>
                Présentation
              </h2>

              <p style={styles.cardDescription}>
                Ajoutez quelques informations
                supplémentaires sur votre
                établissement.
              </p>
            </div>

            <div style={styles.cardIcon}>
              📝
            </div>
          </div>

          <label style={styles.label}>
            Description de l’établissement
          </label>

          <textarea
            value={formulaire.description}
            disabled={!modeEdition}
            onChange={(event) =>
              modifierChamp(
                "description",
                event.target.value,
              )
            }
            placeholder="Présentez brièvement votre établissement..."
            style={{
              ...styles.textarea,
              ...(modeEdition
                ? {}
                : styles.inputDisabled),
            }}
            rows={6}
          />

          <div style={styles.counter}>
            {formulaire.description.length} caractères
          </div>
        </section>

        {/* ====================================================
            APERÇU
        ==================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <div style={styles.cardEyebrow}>
                APERÇU
              </div>

              <h2 style={styles.cardTitle}>
                Aperçu de votre établissement
              </h2>
            </div>

            <div style={styles.cardIcon}>
              👁️
            </div>
          </div>

          <div style={styles.preview}>
            <div style={styles.previewLogo}>
              {formulaire.logo_url &&
              !logoErreur ? (
                <img
                  src={formulaire.logo_url}
                  alt="Logo"
                  style={styles.previewLogoImage}
                  onError={() =>
                    setLogoErreur(true)
                  }
                />
              ) : (
                "🏫"
              )}
            </div>

            <div style={styles.previewContent}>
              <h3 style={styles.previewTitle}>
                {formulaire.nom_etablissement ||
                  "Nom de l’établissement"}
              </h3>

              <div style={styles.previewActivity}>
                {formulaire.type_activite ||
                  "Type d’activité"}
              </div>

              <div style={styles.previewDetails}>
                {formulaire.ville && (
                  <span>
                    📍 {formulaire.ville}
                  </span>
                )}

                {formulaire.telephone && (
                  <span>
                    📞 {formulaire.telephone}
                  </span>
                )}

                {formulaire.email && (
                  <span>
                    ✉️ {formulaire.email}
                  </span>
                )}
              </div>

              {formulaire.description && (
                <p style={styles.previewDescription}>
                  {formulaire.description}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ====================================================
            ACTIONS
        ==================================================== */}

        <div style={styles.actions}>
          {!modeEdition ? (
            <button
              type="button"
              onClick={() => {
                setModeEdition(true)
                setMessage("")
                setError("")
              }}
              style={styles.editButton}
            >
              ✏️ Modifier les informations
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={
                  annulerModification
                }
                disabled={saving}
                style={styles.cancelButton}
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={saving}
                style={{
                  ...styles.saveButton,
                  ...(saving
                    ? styles.buttonDisabled
                    : {}),
                }}
              >
                {saving
                  ? "⟳ Enregistrement..."
                  : "💾 Enregistrer les modifications"}
              </button>
            </>
          )}
        </div>
      </form>

      {/* ======================================================
          NOTE
      ====================================================== */}

      <div style={styles.securityNote}>
        <span style={styles.securityIcon}>
          🔐
        </span>

        <div>
          <strong>
            Informations protégées
          </strong>

          <p>
            Les informations de cet établissement
            sont liées à votre compte et doivent
            être modifiées uniquement par une
            personne autorisée.
          </p>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CHAMP TEXTE
// ============================================================

function Field({
  label,
  value,
  onChange,
  placeholder,
  disabled,
  required = false,
  type = "text",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  type?: string
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}

        {required && (
          <span style={styles.required}>
            {" "}
            *
          </span>
        )}
      </label>

      <input
        type={type}
        value={value}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) =>
          onChange(event.target.value)
        }
        style={{
          ...styles.input,
          ...(disabled
            ? styles.inputDisabled
            : {}),
        }}
      />
    </div>
  )
}

// ============================================================
// SELECT
// ============================================================

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
      </label>

      <select
        value={value}
        disabled={disabled}
        onChange={(event) =>
          onChange(event.target.value)
        }
        style={{
          ...styles.input,
          ...(disabled
            ? styles.inputDisabled
            : {}),
        }}
      >
        <option value="">
          {placeholder ||
            "Sélectionner"}
        </option>

        {options.map((option) => (
          <option
            key={option}
            value={option}
          >
            {option}
          </option>
        ))}
      </select>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    padding: "24px",
    boxSizing: "border-box",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    padding: "26px",
    marginBottom: "20px",
    borderRadius: "22px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
    color: "#ffffff",
    boxShadow:
      "0 14px 35px rgba(15, 23, 42, 0.18)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
    minWidth: 0,
  },

  backButton: {
    border:
      "1px solid rgba(255,255,255,0.25)",
    background:
      "rgba(255,255,255,0.10)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  eyebrow: {
    fontSize: "11px",
    letterSpacing: "1.7px",
    fontWeight: 900,
    opacity: 0.7,
    marginBottom: "5px",
  },

  headerTitle: {
    margin: 0,
    fontSize: "28px",
    lineHeight: 1.2,
  },

  headerSubtitle: {
    margin: "7px 0 0",
    color:
      "rgba(255,255,255,0.75)",
    fontSize: "13px",
  },

  headerIcon: {
    width: "70px",
    height: "70px",
    borderRadius: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "rgba(255,255,255,0.12)",
    fontSize: "32px",
    flexShrink: 0,
  },

  successBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
  },

  messageIcon: {
    fontSize: "20px",
  },

  messageText: {
    margin: "4px 0 0",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  form: {
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },

  card: {
    padding: "24px",
    borderRadius: "20px",
    background: "#ffffff",
    border:
      "1px solid #e2e8f0",
    boxShadow:
      "0 7px 22px rgba(15, 23, 42, 0.05)",
  },

  cardHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "22px",
  },

  cardEyebrow: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "1.5px",
  },

  cardTitle: {
    margin: "5px 0 0",
    color: "#0f172a",
    fontSize: "21px",
  },

  cardDescription: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  cardIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "20px",
    flexShrink: 0,
  },

  identityLayout: {
    display: "grid",
    gridTemplateColumns:
      "280px minmax(0, 1fr)",
    gap: "25px",
    alignItems: "start",
  },

  logoSection: {
    padding: "20px",
    borderRadius: "16px",
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    textAlign: "center",
  },

  logoPreview: {
    width: "150px",
    height: "150px",
    margin: "0 auto 15px",
    borderRadius: "28px",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    border:
      "1px solid #dbeafe",
  },

  logoImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },

  logoFallback: {
    fontSize: "55px",
  },

  logoText: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    color: "#334155",
    fontSize: "12px",
  },

  fieldsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "17px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 800,
  },

  required: {
    color: "#dc2626",
  },

  input: {
    width: "100%",
    minHeight: "45px",
    padding: "10px 12px",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: "11px",
    outline: "none",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "13px",
    fontFamily: "inherit",
  },

  inputDisabled: {
    background: "#f8fafc",
    color: "#64748b",
    cursor: "not-allowed",
  },

  textarea: {
    width: "100%",
    padding: "12px",
    boxSizing: "border-box",
    border:
      "1px solid #cbd5e1",
    borderRadius: "12px",
    outline: "none",
    resize: "vertical",
    color: "#0f172a",
    background: "#ffffff",
    fontSize: "13px",
    lineHeight: 1.6,
    fontFamily: "inherit",
  },

  counter: {
    marginTop: "6px",
    textAlign: "right",
    color: "#94a3b8",
    fontSize: "10px",
  },

  preview: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
    padding: "20px",
    borderRadius: "17px",
    background:
      "linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)",
    border:
      "1px solid #bfdbfe",
  },

  previewLogo: {
    width: "75px",
    height: "75px",
    borderRadius: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    border:
      "1px solid #dbeafe",
    fontSize: "30px",
    flexShrink: 0,
    overflow: "hidden",
  },

  previewLogoImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },

  previewContent: {
    minWidth: 0,
  },

  previewTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "20px",
  },

  previewActivity: {
    marginTop: "4px",
    color: "#2563eb",
    fontSize: "12px",
    fontWeight: 800,
  },

  previewDetails: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "12px",
    color: "#64748b",
    fontSize: "11px",
  },

  previewDescription: {
    margin: "12px 0 0",
    color: "#475569",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  actions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
  },

  editButton: {
    border: "none",
    background: "#1d4ed8",
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
  },

  cancelButton: {
    border:
      "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    padding: "12px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
  },

  saveButton: {
    border: "none",
    background: "#15803d",
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
  },

  buttonDisabled: {
    opacity: 0.65,
    cursor: "not-allowed",
  },

  securityNote: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    marginTop: "18px",
    padding: "16px",
    borderRadius: "15px",
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    color: "#475569",
  },

  securityIcon: {
    fontSize: "20px",
  },

  securityNoteStrong: {},

  securityNoteText: {},

  securityNoteP: {},

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    fontSize: "40px",
    animation:
      "jm-infos-etablissement-spin 1s linear infinite",
  },

  loadingTitle: {
    margin: "15px 0 5px",
    color: "#0f172a",
  },

  loadingText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },
}

// ============================================================
// ANIMATION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-infos-etablissement-animation",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-infos-etablissement-animation"

  style.textContent = `
    @keyframes jm-infos-etablissement-spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 900px) {
      .jm-infos-etablissement {
        padding: 16px;
      }
    }
  `

  document.head.appendChild(style)
}