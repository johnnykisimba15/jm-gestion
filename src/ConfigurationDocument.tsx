
import { useEffect, useState, type FormEvent } from "react"
import type { DocumentConfig } from "./documentTypes"

type Props = {
  config: DocumentConfig
  saving: boolean
  onSave: (config: DocumentConfig) => Promise<void>
}

type TextFieldKey =
  | "nom_etablissement"
  | "slogan"
  | "adresse"
  | "ville"
  | "telephone"
  | "email"
  | "numero_impot"
  | "registre_commerce"
  | "responsable_nom"
  | "responsable_fonction"
  | "logo_url"
  | "cachet_url"
  | "signature_url"
  | "texte_pied_page"

type BooleanFieldKey =
  | "afficher_logo"
  | "afficher_cachet"
  | "afficher_signature"
  | "afficher_numero_page"

const sections = [
  { id: "identite", label: "Établissement", number: "01" },
  { id: "coordonnees", label: "Coordonnées", number: "02" },
  { id: "responsable", label: "Responsable", number: "03" },
  { id: "visuel", label: "Identité visuelle", number: "04" },
  { id: "options", label: "Impression", number: "05" },
] as const

function isValidImageUrl(value: string): boolean {
  if (!value.trim()) return false

  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}

export default function ConfigurationDocument({
  config,
  saving,
  onSave,
}: Props) {
  const [form, setForm] = useState<DocumentConfig>(config)
  const [message, setMessage] = useState("")
  const [messageType, setMessageType] = useState<"success" | "error">("success")
  const [activeSection, setActiveSection] = useState("identite")

  useEffect(() => {
    setForm(config)
    setMessage("")
  }, [config])

  const update = <K extends keyof DocumentConfig>(
    key: K,
    value: DocumentConfig[K],
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }))
    setMessage("")
  }

  const updateText = (key: TextFieldKey, value: string) => {
    update(key, value)
  }

  const updateBoolean = (key: BooleanFieldKey, value: boolean) => {
    update(key, value)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setMessage("")

    if (!form.establishment_id) {
      setMessageType("error")
      setMessage("Identifiant de l'établissement manquant.")
      return
    }

    if (!form.nom_etablissement.trim()) {
      setMessageType("error")
      setMessage("Veuillez renseigner le nom de l'établissement.")
      setActiveSection("identite")
      return
    }

    if (form.email.trim()) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (!emailPattern.test(form.email.trim())) {
        setMessageType("error")
        setMessage("Veuillez saisir une adresse e-mail valide.")
        setActiveSection("coordonnees")
        return
      }
    }

    const colorPattern = /^#[0-9A-Fa-f]{6}$/

    if (
      !colorPattern.test(form.couleur_principale) ||
      !colorPattern.test(form.couleur_secondaire)
    ) {
      setMessageType("error")
      setMessage("Veuillez vérifier les deux couleurs sélectionnées.")
      setActiveSection("visuel")
      return
    }

    try {
      await onSave({
        ...form,
        nom_etablissement: form.nom_etablissement.trim(),
        email: form.email.trim(),
      })

      setMessageType("success")
      setMessage("Votre configuration documentaire a été enregistrée avec succès.")
    } catch (error: unknown) {
      setMessageType("error")
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer la configuration.",
      )
    }
  }

  const field = (
    label: string,
    key: TextFieldKey,
    placeholder = "",
    options?: {
      type?: "text" | "email" | "tel" | "url"
      required?: boolean
      hint?: string
    },
  ) => (
    <label className="jm-config-field">
      <span className="jm-config-label">
        {label}
        {options?.required ? <span className="jm-config-required"> *</span> : null}
      </span>

      <input
        type={options?.type ?? "text"}
        value={form[key]}
        placeholder={placeholder}
        required={options?.required}
        autoComplete="off"
        onChange={(event) => updateText(key, event.target.value)}
      />

      {options?.hint ? (
        <small className="jm-config-hint">{options.hint}</small>
      ) : null}
    </label>
  )

  const toggle = (
    key: BooleanFieldKey,
    title: string,
    description: string,
    icon: string,
  ) => (
    <label className="jm-config-toggle" key={key}>
      <span className="jm-config-toggle-icon" aria-hidden="true">
        {icon}
      </span>

      <span className="jm-config-toggle-text">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>

      <span className="jm-config-switch">
        <input
          type="checkbox"
          checked={form[key]}
          onChange={(event) => updateBoolean(key, event.target.checked)}
        />
        <span className="jm-config-switch-slider" />
      </span>
    </label>
  )

  const imageField = (
    title: string,
    description: string,
    key: "logo_url" | "cachet_url" | "signature_url",
    icon: string,
  ) => {
    const url = form[key]
    const valid = isValidImageUrl(url)

    return (
      <div className="jm-config-image-card" key={key}>
        <div className="jm-config-image-top">
          <span className="jm-config-image-icon">{icon}</span>
          <div>
            <strong>{title}</strong>
            <small>{description}</small>
          </div>
        </div>

        <div className="jm-config-image-preview">
          {valid ? (
            <img
              src={url}
              alt={`Aperçu ${title.toLowerCase()}`}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = "none"
              }}
            />
          ) : (
            <div className="jm-config-image-empty">
              <span>{icon}</span>
              <small>Aucun aperçu disponible</small>
            </div>
          )}
        </div>

        <label className="jm-config-field">
          <span className="jm-config-label">Adresse URL de l'image</span>
          <input
            type="url"
            value={url}
            placeholder="https://exemple.com/image.png"
            onChange={(event) => updateText(key, event.target.value)}
          />
        </label>

        <small className="jm-config-hint">
          Utilisez une adresse d'image accessible publiquement en HTTPS.
        </small>
      </div>
    )
  }

  const scrollToSection = (id: string) => {
    setActiveSection(id)

    document.getElementById(`jm-config-${id}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    })
  }

  const completionFields: TextFieldKey[] = [
    "nom_etablissement",
    "ville",
    "telephone",
    "email",
    "responsable_nom",
    "adresse",
  ]

  const completed = completionFields.filter((key) =>
    form[key].trim(),
  ).length

  const completionPercentage = Math.round(
    (completed / completionFields.length) * 100,
  )

  return (
    <form className="jm-doc-panel jm-config-form" onSubmit={submit}>
      {/* EN-TÊTE DU MODULE */}

      <div className="jm-config-heading">
        <div className="jm-config-heading-icon">🏢</div>

        <div className="jm-config-heading-content">
          <span className="jm-config-eyebrow">
            PARAMÈTRES DE L'ÉTABLISSEMENT
          </span>

          <h2>Identité documentaire</h2>

          <p>
            Configurez l'identité officielle qui apparaîtra sur vos factures,
            reçus, attestations, rapports et autres documents.
          </p>
        </div>
      </div>

      {/* PROGRESSION */}

      <div className="jm-config-progress-card">
        <div className="jm-config-progress-top">
          <div>
            <strong>État de votre configuration</strong>
            <small>Complétez les informations essentielles de votre établissement.</small>
          </div>

          <span className="jm-config-progress-value">
            {completionPercentage}%
          </span>
        </div>

        <div className="jm-config-progress-track">
          <div
            className="jm-config-progress-fill"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <small className="jm-config-progress-note">
          {completed} informations essentielles renseignées sur 6.
        </small>
      </div>

      {/* NAVIGATION DES SECTIONS */}

      <div className="jm-config-navigation">
        {sections.map((section) => (
          <button
            type="button"
            key={section.id}
            className={
              activeSection === section.id
                ? "jm-config-nav-item active"
                : "jm-config-nav-item"
            }
            onClick={() => scrollToSection(section.id)}
          >
            <span>{section.number}</span>
            {section.label}
          </button>
        ))}
      </div>

      {/* 01 IDENTITÉ */}

      <section
        className="jm-config-section"
        id="jm-config-identite"
      >
        <div className="jm-config-section-heading">
          <span className="jm-config-section-number">01</span>

          <div>
            <h3>Informations générales</h3>
            <p>Présentez officiellement votre établissement.</p>
          </div>
        </div>

        <div className="jm-config-fields-grid">
          <div className="jm-config-field-full">
            {field(
              "Nom de l'établissement",
              "nom_etablissement",
              "Ex. Complexe scolaire Bon Berger",
              { required: true },
            )}
          </div>

          <div className="jm-config-field-full">
            {field(
              "Slogan ou devise",
              "slogan",
              "Ex. L'excellence dans la formation",
            )}
          </div>

          {field("Adresse physique", "adresse", "Numéro, avenue, quartier...")}

          {field("Ville", "ville", "Ex. Likasi")}
        </div>
      </section>

      {/* 02 COORDONNÉES */}

      <section
        className="jm-config-section"
        id="jm-config-coordonnees"
      >
        <div className="jm-config-section-heading">
          <span className="jm-config-section-number">02</span>

          <div>
            <h3>Coordonnées et administration</h3>
            <p>Ajoutez les informations permettant d'identifier et de contacter votre établissement.</p>
          </div>
        </div>

        <div className="jm-config-fields-grid">
          {field(
            "Téléphone",
            "telephone",
            "+243 ...",
            { type: "tel" },
          )}

          {field(
            "Adresse e-mail",
            "email",
            "contact@etablissement.com",
            { type: "email" },
          )}

          {field(
            "Numéro d'impôt",
            "numero_impot",
            "Numéro d'identification fiscale",
          )}

          {field(
            "RCCM",
            "registre_commerce",
            "Numéro du registre de commerce",
          )}
        </div>
      </section>

      {/* 03 RESPONSABLE */}

      <section
        className="jm-config-section"
        id="jm-config-responsable"
      >
        <div className="jm-config-section-heading">
          <span className="jm-config-section-number">03</span>

          <div>
            <h3>Responsable de l'établissement</h3>
            <p>Ces informations pourront apparaître sur les documents officiels.</p>
          </div>
        </div>

        <div className="jm-config-fields-grid">
          {field(
            "Nom complet du responsable",
            "responsable_nom",
            "Nom et prénom",
          )}

          {field(
            "Fonction du responsable",
            "responsable_fonction",
            "Ex. Directeur, Gérant, Administrateur...",
          )}
        </div>
      </section>

      {/* 04 IDENTITÉ VISUELLE */}

      <section
        className="jm-config-section"
        id="jm-config-visuel"
      >
        <div className="jm-config-section-heading">
          <span className="jm-config-section-number">04</span>

          <div>
            <h3>Identité visuelle</h3>
            <p>Personnalisez les éléments graphiques de vos documents.</p>
          </div>
        </div>

        <div className="jm-config-image-grid">
          {imageField(
            "Logo de l'établissement",
            "Logo qui apparaîtra dans l'en-tête.",
            "logo_url",
            "🖼️",
          )}

          {imageField(
            "Cachet officiel",
            "Cachet utilisé pour authentifier les documents.",
            "cachet_url",
            "🔴",
          )}

          {imageField(
            "Signature du responsable",
            "Signature qui apparaîtra sur les documents.",
            "signature_url",
            "✍️",
          )}
        </div>

        <div className="jm-config-color-panel">
          <div className="jm-config-color-heading">
            <div>
              <strong>Charte graphique</strong>
              <small>Choisissez les couleurs de vos documents.</small>
            </div>

            <span className="jm-config-color-icon">🎨</span>
          </div>

          <div className="jm-config-fields-grid">
            <label className="jm-config-color-field">
              <span>
                <strong>Couleur principale</strong>
                <small>En-têtes et éléments importants</small>
              </span>

              <div className="jm-config-color-control">
                <input
                  type="color"
                  value={form.couleur_principale}
                  onChange={(event) =>
                    update("couleur_principale", event.target.value)
                  }
                />
                <code>{form.couleur_principale.toUpperCase()}</code>
              </div>
            </label>

            <label className="jm-config-color-field">
              <span>
                <strong>Couleur secondaire</strong>
                <small>Contours et éléments complémentaires</small>
              </span>

              <div className="jm-config-color-control">
                <input
                  type="color"
                  value={form.couleur_secondaire}
                  onChange={(event) =>
                    update("couleur_secondaire", event.target.value)
                  }
                />
                <code>{form.couleur_secondaire.toUpperCase()}</code>
              </div>
            </label>
          </div>

          <div className="jm-config-live-preview">
            <div
              className="jm-config-preview-header"
              style={{ backgroundColor: form.couleur_principale }}
            >
              {form.afficher_logo && isValidImageUrl(form.logo_url) ? (
                <img
                  src={form.logo_url}
                  alt="Logo"
                  onError={(event) => {
                    event.currentTarget.style.display = "none"
                  }}
                />
              ) : null}

              <div>
                <strong>{form.nom_etablissement || "Nom de l'établissement"}</strong>
                <small>{form.slogan || "Votre slogan ou devise"}</small>
              </div>
            </div>

            <div className="jm-config-preview-body">
              <strong>APERÇU DE VOTRE DOCUMENT</strong>
              <p>
                {form.adresse || "Adresse de l'établissement"}
                {form.ville ? ` · ${form.ville}` : ""}
              </p>

              <div
                className="jm-config-preview-line"
                style={{ backgroundColor: form.couleur_secondaire }}
              />

              <small>
                Ce rendu est indicatif. La présentation finale dépendra du
                modèle de document utilisé.
              </small>
            </div>
          </div>
        </div>

        <div className="jm-config-footer-field">
          {field(
            "Texte du pied de page",
            "texte_pied_page",
            "Document généré par JM Gestion",
          )}
        </div>
      </section>

      {/* 05 OPTIONS */}

      <section
        className="jm-config-section"
        id="jm-config-options"
      >
        <div className="jm-config-section-heading">
          <span className="jm-config-section-number">05</span>

          <div>
            <h3>Options des documents</h3>
            <p>Choisissez les éléments qui doivent apparaître lors de l'impression.</p>
          </div>
        </div>

        <div className="jm-config-options-list">
          {toggle(
            "afficher_logo",
            "Afficher le logo",
            "Ajouter le logo dans l'en-tête des documents.",
            "🖼️",
          )}

          {toggle(
            "afficher_cachet",
            "Afficher le cachet",
            "Afficher le cachet officiel sur les documents.",
            "🔴",
          )}

          {toggle(
            "afficher_signature",
            "Afficher la signature",
            "Afficher la signature du responsable.",
            "✍️",
          )}

          {toggle(
            "afficher_numero_page",
            "Activer la pagination",
            "Numéroter automatiquement les pages à l'impression.",
            "📄",
          )}
        </div>
      </section>

      {/* MESSAGE */}

      {message ? (
        <div
          className={`jm-config-message ${messageType}`}
          role={messageType === "error" ? "alert" : "status"}
        >
          <span>{messageType === "success" ? "✓" : "⚠"}</span>
          {message}
        </div>
      ) : null}

      {/* ACTIONS */}

      <div className="jm-config-actions">
        <div className="jm-config-actions-info">
          <span className="jm-config-save-icon">✓</span>
          <div>
            <strong>Prêt à enregistrer ?</strong>
            <small>Vos paramètres seront conservés pour cet établissement.</small>
          </div>
        </div>

        <button
          type="submit"
          className="jm-config-save-button"
          disabled={saving}
        >
          {saving ? (
            <>
              <span className="jm-config-button-spinner" />
              Enregistrement en cours...
            </>
          ) : (
            <>
              <span>💾</span>
              Enregistrer la configuration
            </>
          )}
        </button>
      </div>

      <div className="jm-config-required-note">
        <span>*</span> Champs obligatoires
      </div>
    </form>
  )
}
