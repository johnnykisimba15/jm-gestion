import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

interface LogoCouleursProps {
  establishmentId: string
  onBack: () => void
}

interface Etablissement {
  id: string
  nom_etablissement: string | null
  logo_url: string | null
  couleur_primaire: string | null
  couleur_secondaire: string | null
  couleur_texte: string | null
}

// ============================================================
// CONSTANTES
// ============================================================

const DEFAULT_PRIMARY = "#2563eb"
const DEFAULT_SECONDARY = "#0f172a"
const DEFAULT_TEXT = "#ffffff"

const LOGO_BUCKET = "logos"

// ============================================================
// COULEURS PRÉDÉFINIES
// ============================================================

const COLOR_PRESETS = [
  {
    nom: "Bleu professionnel",
    primaire: "#2563eb",
    secondaire: "#0f172a",
  },
  {
    nom: "Vert professionnel",
    primaire: "#16a34a",
    secondaire: "#14532d",
  },
  {
    nom: "Rouge professionnel",
    primaire: "#dc2626",
    secondaire: "#450a0a",
  },
  {
    nom: "Violet professionnel",
    primaire: "#7c3aed",
    secondaire: "#3b0764",
  },
  {
    nom: "Orange professionnel",
    primaire: "#ea580c",
    secondaire: "#431407",
  },
  {
    nom: "Turquoise",
    primaire: "#0891b2",
    secondaire: "#164e63",
  },
  {
    nom: "Rose",
    primaire: "#db2777",
    secondaire: "#500724",
  },
  {
    nom: "Noir & blanc",
    primaire: "#111827",
    secondaire: "#000000",
  },
]

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function LogoCouleurs({
  establishmentId,
  onBack,
}: LogoCouleursProps) {
  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deletingLogo, setDeletingLogo] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [nomEtablissement, setNomEtablissement] =
    useState("Mon établissement")

  const [logoUrl, setLogoUrl] = useState("")
  const [logoPreview, setLogoPreview] = useState("")

  const [couleurPrimaire, setCouleurPrimaire] =
    useState(DEFAULT_PRIMARY)

  const [couleurSecondaire, setCouleurSecondaire] =
    useState(DEFAULT_SECONDARY)

  const [couleurTexte, setCouleurTexte] =
    useState(DEFAULT_TEXT)

  const [logoFileName, setLogoFileName] = useState("")

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // ----------------------------------------------------------
  // CHARGEMENT
  // ----------------------------------------------------------

  useEffect(() => {
    chargerDonnees()
  }, [establishmentId])

  // ==========================================================
  // CHARGER LES DONNÉES
  // ==========================================================

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")
      setSuccess("")

      const { data, error: supabaseError } = await supabase
        .from("etablissements")
        .select(
          `
          id,
          nom_etablissement,
          logo_url,
          couleur_primaire,
          couleur_secondaire,
          couleur_texte
        `,
        )
        .eq("id", establishmentId)
        .single()

      if (supabaseError) {
        throw supabaseError
      }

      const etablissement = data as Etablissement

      setNomEtablissement(
        etablissement.nom_etablissement ||
          "Mon établissement",
      )

      setLogoUrl(etablissement.logo_url || "")
      setLogoPreview(etablissement.logo_url || "")

      setCouleurPrimaire(
        etablissement.couleur_primaire ||
          DEFAULT_PRIMARY,
      )

      setCouleurSecondaire(
        etablissement.couleur_secondaire ||
          DEFAULT_SECONDARY,
      )

      setCouleurTexte(
        etablissement.couleur_texte ||
          DEFAULT_TEXT,
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les paramètres visuels.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // SÉLECTION DU LOGO
  // ==========================================================

  function ouvrirSelectionLogo() {
    fileInputRef.current?.click()
  }

  async function handleLogoChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    setError("")
    setSuccess("")

    // --------------------------------------------------------
    // Vérification du type
    // --------------------------------------------------------

    if (!file.type.startsWith("image/")) {
      setError(
        "Veuillez sélectionner une image valide.",
      )

      event.target.value = ""
      return
    }

    // --------------------------------------------------------
    // Taille maximale : 5 Mo
    // --------------------------------------------------------

    const tailleMax = 5 * 1024 * 1024

    if (file.size > tailleMax) {
      setError(
        "Le logo ne doit pas dépasser 5 Mo.",
      )

      event.target.value = ""
      return
    }

    setLogoFileName(file.name)

    // --------------------------------------------------------
    // Aperçu immédiat
    // --------------------------------------------------------

    const previewUrl = URL.createObjectURL(file)

    setLogoPreview(previewUrl)

    // --------------------------------------------------------
    // Téléversement
    // --------------------------------------------------------

    await televerserLogo(file)

    event.target.value = ""
  }

  // ==========================================================
  // TÉLÉVERSER LE LOGO DANS SUPABASE STORAGE
  // ==========================================================

  async function televerserLogo(file: File) {
    try {
      setUploading(true)
      setError("")
      setSuccess("")

      // ------------------------------------------------------
      // Extension
      // ------------------------------------------------------

      const extension =
        file.name.split(".").pop()?.toLowerCase() ||
        "png"

      // ------------------------------------------------------
      // Nom unique
      // ------------------------------------------------------

      const nomFichier =
        `${establishmentId}/logo-${Date.now()}.${extension}`

      // ------------------------------------------------------
      // Upload
      // ------------------------------------------------------

      const { error: uploadError } =
        await supabase.storage
          .from(LOGO_BUCKET)
          .upload(nomFichier, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type,
          })

      if (uploadError) {
        throw uploadError
      }

      // ------------------------------------------------------
      // URL publique
      // ------------------------------------------------------

      const { data: publicData } =
        supabase.storage
          .from(LOGO_BUCKET)
          .getPublicUrl(nomFichier)

      const nouvelleUrl =
        publicData.publicUrl

      if (!nouvelleUrl) {
        throw new Error(
          "Impossible de récupérer l'URL du logo.",
        )
      }

      // ------------------------------------------------------
      // Mise à jour établissement
      // ------------------------------------------------------

      const { error: updateError } =
        await supabase
          .from("etablissements")
          .update({
            logo_url: nouvelleUrl,
          })
          .eq("id", establishmentId)

      if (updateError) {
        throw updateError
      }

      setLogoUrl(nouvelleUrl)
      setLogoPreview(nouvelleUrl)

      setSuccess(
        "Logo enregistré avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le logo.",
      )
    } finally {
      setUploading(false)
    }
  }

  // ==========================================================
  // SUPPRIMER LE LOGO
  // ==========================================================

  async function supprimerLogo() {
    if (!logoUrl) {
      return
    }

    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer le logo actuel ?",
    )

    if (!confirmation) {
      return
    }

    try {
      setDeletingLogo(true)
      setError("")
      setSuccess("")

      // ------------------------------------------------------
      // Récupération du chemin depuis l'URL
      // ------------------------------------------------------

      let cheminFichier = ""

      try {
        const marker = `/object/public/${LOGO_BUCKET}/`

        const index = logoUrl.indexOf(marker)

        if (index !== -1) {
          cheminFichier = decodeURIComponent(
            logoUrl.substring(
              index + marker.length,
            ),
          )
        }
      } catch {
        cheminFichier = ""
      }

      // ------------------------------------------------------
      // Supprimer le fichier Storage si possible
      // ------------------------------------------------------

      if (cheminFichier) {
        const { error: storageError } =
          await supabase.storage
            .from(LOGO_BUCKET)
            .remove([cheminFichier])

        if (storageError) {
          console.warn(
            "Logo Storage non supprimé :",
            storageError,
          )
        }
      }

      // ------------------------------------------------------
      // Supprimer la référence dans établissement
      // ------------------------------------------------------

      const { error: updateError } =
        await supabase
          .from("etablissements")
          .update({
            logo_url: null,
          })
          .eq("id", establishmentId)

      if (updateError) {
        throw updateError
      }

      setLogoUrl("")
      setLogoPreview("")
      setLogoFileName("")

      setSuccess(
        "Logo supprimé avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le logo.",
      )
    } finally {
      setDeletingLogo(false)
    }
  }

  // ==========================================================
  // ENREGISTRER LES COULEURS
  // ==========================================================

  async function enregistrerCouleurs() {
    try {
      setSaving(true)
      setError("")
      setSuccess("")

      const { error: updateError } =
        await supabase
          .from("etablissements")
          .update({
            couleur_primaire:
              couleurPrimaire,
            couleur_secondaire:
              couleurSecondaire,
            couleur_texte:
              couleurTexte,
          })
          .eq("id", establishmentId)

      if (updateError) {
        throw updateError
      }

      setSuccess(
        "Identité visuelle enregistrée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer les couleurs.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // CHOISIR UN PRÉRÉGLAGE
  // ==========================================================

  function appliquerPreset(
    primaire: string,
    secondaire: string,
  ) {
    setCouleurPrimaire(primaire)
    setCouleurSecondaire(secondaire)

    setSuccess(
      "Couleurs sélectionnées. Cliquez sur « Enregistrer » pour confirmer.",
    )
  }

  // ==========================================================
  // RÉINITIALISER LES COULEURS
  // ==========================================================

  function restaurerCouleurs() {
    setCouleurPrimaire(DEFAULT_PRIMARY)
    setCouleurSecondaire(DEFAULT_SECONDARY)
    setCouleurTexte(DEFAULT_TEXT)

    setSuccess(
      "Couleurs par défaut sélectionnées. Cliquez sur « Enregistrer » pour confirmer.",
    )
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner}>
            ⏳
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement...
          </h2>

          <p style={styles.loadingText}>
            Récupération de votre identité
            visuelle.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // INTERFACE
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* ==================================================
            EN-TÊTE
        ================================================== */}

        <div style={styles.header}>
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div
                style={{
                  ...styles.titleIcon,
                  background:
                    `linear-gradient(135deg, ${couleurPrimaire}, ${couleurSecondaire})`,
                }}
              >
                🎨
              </div>

              <div>
                <h1 style={styles.title}>
                  Logo & couleurs
                </h1>

                <p style={styles.subtitle}>
                  Personnalisez l'identité visuelle
                  de votre établissement.
                </p>
              </div>
            </div>
          </div>

          <div style={styles.headerBadge}>
            <span>🎨</span>
            Identité visuelle
          </div>
        </div>

        {/* ==================================================
            MESSAGES
        ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            <span style={styles.messageIcon}>
              ⚠️
            </span>

            <div>
              <strong>
                Une erreur est survenue
              </strong>

              <p style={styles.messageText}>
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setError("")}
              style={styles.messageClose}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successBox}>
            <span style={styles.messageIcon}>
              ✅
            </span>

            <div>
              <strong>
                Opération réussie
              </strong>

              <p style={styles.messageText}>
                {success}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSuccess("")}
              style={styles.messageClose}
            >
              ×
            </button>
          </div>
        )}

        {/* ==================================================
            GRILLE PRINCIPALE
        ================================================== */}

        <div style={styles.mainGrid}>

          {/* =================================================
              LOGO
          ================================================= */}

          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>
                  🖼️ Logo de l'établissement
                </h2>

                <p style={styles.cardDescription}>
                  Ajoutez ou remplacez le logo
                  affiché dans votre plateforme.
                </p>
              </div>

              <span style={styles.cardBadge}>
                Logo
              </span>
            </div>

            <div style={styles.logoSection}>

              {/* Aperçu */}

              <div style={styles.logoPreviewArea}>
                {logoPreview ? (
                  <div style={styles.logoPreviewBox}>
                    <img
                      src={logoPreview}
                      alt="Logo de l'établissement"
                      style={styles.logoImage}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      ...styles.logoEmpty,
                      borderColor:
                        couleurPrimaire,
                    }}
                  >
                    <div
                      style={{
                        ...styles.logoEmptyIcon,
                        color:
                          couleurPrimaire,
                      }}
                    >
                      🏫
                    </div>

                    <span>
                      Aucun logo
                    </span>
                  </div>
                )}
              </div>

              {/* Actions logo */}

              <div style={styles.logoActions}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoChange}
                  style={{
                    display: "none",
                  }}
                />

                <button
                  type="button"
                  onClick={ouvrirSelectionLogo}
                  disabled={uploading}
                  style={{
                    ...styles.primaryButton,
                    background:
                      `linear-gradient(135deg, ${couleurPrimaire}, ${couleurSecondaire})`,
                    opacity:
                      uploading ? 0.7 : 1,
                  }}
                >
                  {uploading
                    ? "⏳ Téléversement..."
                    : logoUrl
                      ? "🔄 Modifier le logo"
                      : "🖼️ Ajouter un logo"}
                </button>

                {logoUrl && (
                  <button
                    type="button"
                    onClick={supprimerLogo}
                    disabled={deletingLogo}
                    style={styles.dangerButton}
                  >
                    {deletingLogo
                      ? "⏳ Suppression..."
                      : "🗑️ Supprimer le logo"}
                  </button>
                )}

                <div style={styles.logoInfo}>
                  <strong>
                    Formats acceptés
                  </strong>

                  <span>
                    PNG, JPG, WEBP ou SVG
                  </span>

                  <span>
                    Taille maximale : 5 Mo
                  </span>

                  {logoFileName && (
                    <span
                      style={{
                        marginTop: 6,
                        fontWeight: 700,
                      }}
                    >
                      📎 {logoFileName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* =================================================
              COULEURS
          ================================================= */}

          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>
                  🎨 Couleurs de l'établissement
                </h2>

                <p style={styles.cardDescription}>
                  Choisissez les couleurs utilisées
                  dans votre interface.
                </p>
              </div>

              <span style={styles.cardBadge}>
                Couleurs
              </span>
            </div>

            {/* Couleur primaire */}

            <div style={styles.colorField}>
              <div style={styles.colorFieldHeader}>
                <div>
                  <strong style={styles.fieldTitle}>
                    Couleur principale
                  </strong>

                  <p style={styles.fieldDescription}>
                    Couleur principale des boutons,
                    titres et éléments importants.
                  </p>
                </div>

                <div
                  style={{
                    ...styles.colorPreview,
                    background:
                      couleurPrimaire,
                  }}
                />
              </div>

              <div style={styles.colorInputRow}>
                <input
                  type="color"
                  value={couleurPrimaire}
                  onChange={(event) =>
                    setCouleurPrimaire(
                      event.target.value,
                    )
                  }
                  style={styles.colorPicker}
                />

                <input
                  type="text"
                  value={couleurPrimaire}
                  onChange={(event) =>
                    setCouleurPrimaire(
                      event.target.value,
                    )
                  }
                  style={styles.colorTextInput}
                  maxLength={7}
                />
              </div>
            </div>

            {/* Couleur secondaire */}

            <div style={styles.colorField}>
              <div style={styles.colorFieldHeader}>
                <div>
                  <strong style={styles.fieldTitle}>
                    Couleur secondaire
                  </strong>

                  <p style={styles.fieldDescription}>
                    Utilisée pour les contrastes,
                    menus et éléments secondaires.
                  </p>
                </div>

                <div
                  style={{
                    ...styles.colorPreview,
                    background:
                      couleurSecondaire,
                  }}
                />
              </div>

              <div style={styles.colorInputRow}>
                <input
                  type="color"
                  value={couleurSecondaire}
                  onChange={(event) =>
                    setCouleurSecondaire(
                      event.target.value,
                    )
                  }
                  style={styles.colorPicker}
                />

                <input
                  type="text"
                  value={couleurSecondaire}
                  onChange={(event) =>
                    setCouleurSecondaire(
                      event.target.value,
                    )
                  }
                  style={styles.colorTextInput}
                  maxLength={7}
                />
              </div>
            </div>

            {/* Couleur texte */}

            <div style={styles.colorField}>
              <div style={styles.colorFieldHeader}>
                <div>
                  <strong style={styles.fieldTitle}>
                    Couleur du texte
                  </strong>

                  <p style={styles.fieldDescription}>
                    Couleur du texte affiché sur
                    les éléments colorés.
                  </p>
                </div>

                <div
                  style={{
                    ...styles.colorPreview,
                    background:
                      couleurTexte,
                    border:
                      "1px solid #cbd5e1",
                  }}
                />
              </div>

              <div style={styles.colorInputRow}>
                <input
                  type="color"
                  value={couleurTexte}
                  onChange={(event) =>
                    setCouleurTexte(
                      event.target.value,
                    )
                  }
                  style={styles.colorPicker}
                />

                <input
                  type="text"
                  value={couleurTexte}
                  onChange={(event) =>
                    setCouleurTexte(
                      event.target.value,
                    )
                  }
                  style={styles.colorTextInput}
                  maxLength={7}
                />
              </div>
            </div>

            {/* Boutons */}

            <div style={styles.colorActions}>
              <button
                type="button"
                onClick={restaurerCouleurs}
                style={styles.secondaryButton}
              >
                ↩️ Couleurs par défaut
              </button>

              <button
                type="button"
                onClick={enregistrerCouleurs}
                disabled={saving}
                style={{
                  ...styles.primaryButton,
                  background:
                    `linear-gradient(135deg, ${couleurPrimaire}, ${couleurSecondaire})`,
                  opacity:
                    saving ? 0.7 : 1,
                }}
              >
                {saving
                  ? "⏳ Enregistrement..."
                  : "💾 Enregistrer"}
              </button>
            </div>
          </section>
        </div>

        {/* ==================================================
            PALETTES PRÉDÉFINIES
        ================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                🌈 Palettes prédéfinies
              </h2>

              <p style={styles.cardDescription}>
                Sélectionnez rapidement une identité
                visuelle professionnelle.
              </p>
            </div>
          </div>

          <div style={styles.presetsGrid}>
            {COLOR_PRESETS.map((preset) => {
              const active =
                couleurPrimaire.toLowerCase() ===
                  preset.primaire.toLowerCase() &&
                couleurSecondaire.toLowerCase() ===
                  preset.secondaire.toLowerCase()

              return (
                <button
                  type="button"
                  key={preset.nom}
                  onClick={() =>
                    appliquerPreset(
                      preset.primaire,
                      preset.secondaire,
                    )
                  }
                  style={{
                    ...styles.presetCard,
                    borderColor: active
                      ? preset.primaire
                      : "#e2e8f0",
                    boxShadow: active
                      ? `0 0 0 2px ${preset.primaire}22`
                      : "none",
                  }}
                >
                  <div
                    style={{
                      ...styles.presetPreview,
                      background:
                        `linear-gradient(135deg, ${preset.primaire} 0 55%, ${preset.secondaire} 55% 100%)`,
                    }}
                  />

                  <div style={styles.presetInfo}>
                    <strong>
                      {preset.nom}
                    </strong>

                    <span>
                      {preset.primaire}
                    </span>
                  </div>

                  {active && (
                    <span
                      style={{
                        ...styles.activeCheck,
                        background:
                          preset.primaire,
                      }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* ==================================================
            PRÉVISUALISATION
        ================================================== */}

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                👁️ Prévisualisation
              </h2>

              <p style={styles.cardDescription}>
                Voici comment votre identité visuelle
                pourra apparaître dans JM GESTION.
              </p>
            </div>
          </div>

          <div style={styles.previewWrapper}>

            {/* Faux tableau de bord */}

            <div style={styles.previewDashboard}>

              {/* Header */}

              <div
                style={{
                  ...styles.previewHeader,
                  background:
                    `linear-gradient(135deg, ${couleurPrimaire}, ${couleurSecondaire})`,
                }}
              >
                <div style={styles.previewBrand}>
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Logo"
                      style={styles.previewLogo}
                    />
                  ) : (
                    <div
                      style={{
                        ...styles.previewLogoEmpty,
                        color:
                          couleurPrimaire,
                      }}
                    >
                      🏫
                    </div>
                  )}

                  <div>
                    <strong
                      style={{
                        color:
                          couleurTexte,
                      }}
                    >
                      {nomEtablissement}
                    </strong>

                    <span
                      style={{
                        color:
                          couleurTexte,
                        opacity: 0.8,
                      }}
                    >
                      JM GESTION
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    ...styles.previewHeaderButton,
                    color:
                      couleurTexte,
                  }}
                >
                  ⚙️
                </div>
              </div>

              {/* Corps */}

              <div style={styles.previewBody}>

                <div style={styles.previewSidebar}>
                  <div
                    style={{
                      ...styles.previewMenuActive,
                      background:
                        couleurPrimaire,
                      color:
                        couleurTexte,
                    }}
                  >
                    🏠 Tableau de bord
                  </div>

                  <div style={styles.previewMenu}>
                    👥 Utilisateurs
                  </div>

                  <div style={styles.previewMenu}>
                    📊 Rapports
                  </div>

                  <div style={styles.previewMenu}>
                    ⚙️ Paramètres
                  </div>
                </div>

                <div style={styles.previewContent}>
                  <h3>
                    Tableau de bord
                  </h3>

                  <div style={styles.previewCards}>
                    <div
                      style={{
                        ...styles.previewStat,
                        borderTop:
                          `3px solid ${couleurPrimaire}`,
                      }}
                    >
                      <span>
                        Activités
                      </span>

                      <strong
                        style={{
                          color:
                            couleurPrimaire,
                        }}
                      >
                        24
                      </strong>
                    </div>

                    <div
                      style={{
                        ...styles.previewStat,
                        borderTop:
                          `3px solid ${couleurSecondaire}`,
                      }}
                    >
                      <span>
                        Utilisateurs
                      </span>

                      <strong
                        style={{
                          color:
                            couleurSecondaire,
                        }}
                      >
                        12
                      </strong>
                    </div>

                    <div
                      style={{
                        ...styles.previewStat,
                        borderTop:
                          `3px solid ${couleurPrimaire}`,
                      }}
                    >
                      <span>
                        Rapports
                      </span>

                      <strong
                        style={{
                          color:
                            couleurPrimaire,
                        }}
                      >
                        08
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================
            INFORMATIONS
        ================================================== */}

        <div style={styles.infoBox}>
          <div style={styles.infoIcon}>
            💡
          </div>

          <div>
            <strong>
              Personnalisation de JM GESTION
            </strong>

            <p>
              Le logo et les couleurs enregistrés
              pourront être utilisés progressivement
              dans les différents modules de votre
              plateforme : tableau de bord, factures,
              reçus, documents, rapports et autres
              interfaces.
            </p>
          </div>
        </div>

      </div>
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
    minHeight: "100%",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "24px",
    boxSizing: "border-box",
  },

  container: {
    width: "100%",
    maxWidth: "1400px",
    margin: "0 auto",
  },

  // ----------------------------------------------------------
  // HEADER
  // ----------------------------------------------------------

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    padding: "4px 0",
    marginBottom: "14px",
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  titleIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 12px 30px rgba(15,23,42,0.15)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
    color: "#0f172a",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 14px",
    borderRadius: "999px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    color: "#475569",
    fontSize: "13px",
    fontWeight: 700,
    boxShadow:
      "0 4px 14px rgba(15,23,42,0.05)",
  },

  // ----------------------------------------------------------
  // MESSAGES
  // ----------------------------------------------------------

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "15px 16px",
    borderRadius: "14px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    marginBottom: "18px",
  },

  successBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "15px 16px",
    borderRadius: "14px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    marginBottom: "18px",
  },

  messageIcon: {
    fontSize: "20px",
  },

  messageText: {
    margin: "4px 0 0",
    fontSize: "13px",
  },

  messageClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    fontSize: "20px",
    cursor: "pointer",
    color: "inherit",
  },

  // ----------------------------------------------------------
  // MAIN
  // ----------------------------------------------------------

  mainGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(420px, 1fr))",
    gap: "20px",
    marginBottom: "20px",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "22px",
    boxShadow:
      "0 8px 30px rgba(15,23,42,0.06)",
    marginBottom: "20px",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "22px",
  },

  cardTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "19px",
    fontWeight: 800,
  },

  cardDescription: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  cardBadge: {
    padding: "7px 10px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  // ----------------------------------------------------------
  // LOGO
  // ----------------------------------------------------------

  logoSection: {
    display: "grid",
    gridTemplateColumns:
      "minmax(180px, 260px) 1fr",
    gap: "24px",
    alignItems: "center",
  },

  logoPreviewArea: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },

  logoPreviewBox: {
    width: "220px",
    height: "180px",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },

  logoImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain",
    padding: "18px",
    boxSizing: "border-box",
  },

  logoEmpty: {
    width: "220px",
    height: "180px",
    borderRadius: "18px",
    border: "2px dashed",
    background: "#f8fafc",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    color: "#64748b",
    fontWeight: 700,
  },

  logoEmptyIcon: {
    fontSize: "44px",
  },

  logoActions: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  logoInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    padding: "13px",
    borderRadius: "12px",
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "12px",
  },

  // ----------------------------------------------------------
  // BOUTONS
  // ----------------------------------------------------------

  primaryButton: {
    border: "none",
    borderRadius: "12px",
    padding: "12px 17px",
    color: "#ffffff",
    fontWeight: 800,
    fontSize: "13px",
    cursor: "pointer",
    boxShadow:
      "0 6px 16px rgba(15,23,42,0.14)",
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "11px 15px",
    background: "#ffffff",
    color: "#334155",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
  },

  dangerButton: {
    border: "1px solid #fecaca",
    borderRadius: "12px",
    padding: "11px 15px",
    background: "#fff1f2",
    color: "#be123c",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
  },

  // ----------------------------------------------------------
  // COULEURS
  // ----------------------------------------------------------

  colorField: {
    padding: "15px",
    borderRadius: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    marginBottom: "13px",
  },

  colorFieldHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "12px",
  },

  fieldTitle: {
    display: "block",
    color: "#0f172a",
    fontSize: "14px",
  },

  fieldDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.4,
  },

  colorPreview: {
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    flexShrink: 0,
  },

  colorInputRow: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
  },

  colorPicker: {
    width: "50px",
    height: "42px",
    padding: "3px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    cursor: "pointer",
    background: "#ffffff",
  },

  colorTextInput: {
    flex: 1,
    minWidth: 0,
    height: "42px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    padding: "0 12px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
    outline: "none",
    boxSizing: "border-box",
  },

  colorActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "18px",
  },

  // ----------------------------------------------------------
  // PRESETS
  // ----------------------------------------------------------

  presetsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
  },

  presetCard: {
    position: "relative",
    border: "2px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "10px",
    cursor: "pointer",
    textAlign: "left",
    transition: "all 0.2s ease",
  },

  presetPreview: {
    width: "100%",
    height: "55px",
    borderRadius: "9px",
    marginBottom: "10px",
  },

  presetInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    color: "#334155",
    fontSize: "12px",
  },

  activeCheck: {
    position: "absolute",
    top: "8px",
    right: "8px",
    width: "23px",
    height: "23px",
    borderRadius: "50%",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "13px",
    fontWeight: 900,
  },

  // ----------------------------------------------------------
  // PRÉVISUALISATION
  // ----------------------------------------------------------

  previewWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  previewDashboard: {
    minWidth: "650px",
    borderRadius: "16px",
    overflow: "hidden",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 10px 30px rgba(15,23,42,0.08)",
  },

  previewHeader: {
    minHeight: "72px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 18px",
    boxSizing: "border-box",
  },

  previewBrand: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  previewLogo: {
    width: "44px",
    height: "44px",
    objectFit: "contain",
    background: "#ffffff",
    borderRadius: "10px",
    padding: "4px",
    boxSizing: "border-box",
  },

  previewLogoEmpty: {
    width: "44px",
    height: "44px",
    background: "#ffffff",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
  },

  previewHeaderButton: {
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    background:
      "rgba(255,255,255,0.16)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  previewBody: {
    display: "grid",
    gridTemplateColumns: "180px 1fr",
    minHeight: "250px",
    background: "#f8fafc",
  },

  previewSidebar: {
    background: "#ffffff",
    borderRight: "1px solid #e2e8f0",
    padding: "12px",
  },

  previewMenuActive: {
    padding: "10px",
    borderRadius: "8px",
    fontSize: "11px",
    fontWeight: 700,
    marginBottom: "6px",
  },

  previewMenu: {
    padding: "10px",
    borderRadius: "8px",
    fontSize: "11px",
    color: "#64748b",
    marginBottom: "6px",
  },

  previewContent: {
    padding: "20px",
  },

  previewCards: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: "12px",
    marginTop: "16px",
  },

  previewStat: {
    background: "#ffffff",
    borderRadius: "10px",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  // ----------------------------------------------------------
  // INFO
  // ----------------------------------------------------------

  infoBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "14px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "16px",
    padding: "17px",
    color: "#1e3a8a",
    marginBottom: "20px",
  },

  infoIcon: {
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    background: "#dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  // ----------------------------------------------------------
  // LOADING
  // ----------------------------------------------------------

  loadingCard: {
    maxWidth: "500px",
    margin: "100px auto",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "40px",
    textAlign: "center",
    boxShadow:
      "0 10px 35px rgba(15,23,42,0.08)",
    border: "1px solid #e2e8f0",
  },

  spinner: {
    fontSize: "40px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    color: "#0f172a",
  },

  loadingText: {
    color: "#64748b",
    fontSize: "14px",
  },
}