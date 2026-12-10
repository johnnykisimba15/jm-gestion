import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type FormState = {
  nom: string
  type_activite: string
  ville: string
  telephone: string
  responsable_nom: string
  responsable_fonction: string
  email: string
  adresse: string
  logo_url: string
  devise_principale: string
  devise_secondaire: string
  email_facture: string
  pied_facture: string
  description: string
  couleur_primaire: string
  couleur_secondaire: string
  couleur_texte: string
}

type HistoriqueItem = {
  id: string
  establishment_id: string
  utilisateur_id?: string | null
  utilisateur_nom?: string | null
  action: string
  rubrique?: string | null
  champ?: string | null
  ancienne_valeur?: string | null
  nouvelle_valeur?: string | null
  created_at: string
}

// ============================================================
// VALEURS PAR DÉFAUT
// ============================================================

const defaultForm: FormState = {
  nom: "",
  type_activite: "",
  ville: "",
  telephone: "",
  responsable_nom: "",
  responsable_fonction: "",
  email: "",
  adresse: "",
  logo_url: "",
  devise_principale: "CDF",
  devise_secondaire: "USD",
  email_facture: "",
  pied_facture: "",
  description: "",
  couleur_primaire: "#C99719",
  couleur_secondaire: "#B42318",
  couleur_texte: "#1F2937",
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Parametres({
  establishmentId,
  onBack,
}: Props) {
  const [form, setForm] =
    useState<FormState>(defaultForm)

  const [activeSection, setActiveSection] =
    useState<
      | "etablissement"
      | "responsable"
      | "factures"
      | "devises"
      | "apparence"
      | "historique"
    >("etablissement")

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [uploadingLogo, setUploadingLogo] =
    useState(false)

  const logoInputRef =
    useRef<HTMLInputElement | null>(null)

  const [message, setMessage] =
    useState("")

  const [error, setError] =
    useState("")

  const [historique, setHistorique] =
    useState<HistoriqueItem[]>([])

  const [loadingHistorique, setLoadingHistorique] =
    useState(false)

  const [historiqueError, setHistoriqueError] =
    useState("")

  const [historiqueSearch, setHistoriqueSearch] =
    useState("")

  const [historiqueFilter, setHistoriqueFilter] =
    useState("tous")

  // ==========================================================
  // CHARGEMENT DE L'ÉTABLISSEMENT
  // ==========================================================

  useEffect(() => {
    chargerEtablissement()
  }, [establishmentId])

  async function chargerEtablissement() {
    setLoading(true)
    setError("")

    const { data, error } =
      await supabase
        .from("etablissements")
        .select("*")
        .eq("id", establishmentId)
        .single()

    if (error) {
      setError(
        "Impossible de charger les paramètres de l'établissement."
      )
      setLoading(false)
      return
    }

    setForm({
      nom: data?.nom ?? "",
      type_activite: data?.type_activite ?? "",
      ville: data?.ville ?? "",
      telephone: data?.telephone ?? "",
      responsable_nom:
        data?.responsable_nom ?? "",
      responsable_fonction:
        data?.responsable_fonction ?? "",
      email: data?.email ?? "",
      adresse: data?.adresse ?? "",
      logo_url: data?.logo_url ?? "",
      devise_principale:
        data?.devise_principale ?? "CDF",
      devise_secondaire:
        data?.devise_secondaire ?? "USD",
      email_facture:
        data?.email_facture ?? "",
      pied_facture:
        data?.pied_facture ?? "",
      description:
        data?.description ?? "",
      couleur_primaire:
        data?.couleur_primaire ?? "#C99719",
      couleur_secondaire:
        data?.couleur_secondaire ?? "#B42318",
      couleur_texte:
        data?.couleur_texte ?? "#1F2937",
    })

    setLoading(false)
  }

  // ==========================================================
  // CHARGER HISTORIQUE
  // ==========================================================

  async function chargerHistorique() {
    setLoadingHistorique(true)
    setHistoriqueError("")

    const { data, error } =
      await supabase
        .from("historique_parametres")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("created_at", {
          ascending: false,
        })

    if (error) {
      console.error(error)

      setHistorique([])
      setHistoriqueError(
        "Impossible de charger l'historique. Vérifie que la table historique_parametres existe dans Supabase."
      )

      setLoadingHistorique(false)
      return
    }

    setHistorique(
      (data ?? []) as HistoriqueItem[]
    )

    setLoadingHistorique(false)
  }

  useEffect(() => {
    if (activeSection === "historique") {
      chargerHistorique()
    }
  }, [activeSection, establishmentId])

  // ==========================================================
  // MODIFICATION D'UN CHAMP
  // ==========================================================

  function updateField(
    field: keyof FormState,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))

    setMessage("")
    setError("")
  }

  // ==========================================================
  // IMPORTER LE LOGO DANS SUPABASE STORAGE
  // ==========================================================

  async function importerLogo(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]
    event.target.value = ""

    if (!file) return

    const formatsAutorises = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ]

    if (!formatsAutorises.includes(file.type)) {
      setError("Format non accepté. Utilise une image PNG, JPG ou WEBP.")
      return
    }

    if (file.size > 3 * 1024 * 1024) {
      setError("Le logo ne doit pas dépasser 3 Mo.")
      return
    }

    const extension =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg"

    setUploadingLogo(true)
    setError("")
    setMessage("")

    const chemin = `${establishmentId}/logo.${extension}`

    try {
      const { error: uploadError } =
        await supabase.storage
          .from("logos-etablissements")
          .upload(chemin, file, {
            cacheControl: "3600",
            upsert: true,
            contentType: file.type,
          })

      if (uploadError) {
        console.error("Erreur import logo :", uploadError)
        setError(
          "Impossible d'importer le logo. Vérifie que le stockage « logos-etablissements » existe et que les autorisations sont configurées."
        )
        return
      }

      const { data } = supabase.storage
        .from("logos-etablissements")
        .getPublicUrl(chemin)

      updateField(
        "logo_url",
        `${data.publicUrl}?v=${Date.now()}`
      )
      setMessage("Logo importé. Clique sur « Enregistrer » pour appliquer les paramètres.")
    } catch (uploadException) {
      console.error("Erreur import logo :", uploadException)
      setError("Une erreur inattendue est survenue pendant l'importation du logo.")
    } finally {
      setUploadingLogo(false)
    }
  }

  function supprimerLogo() {
    updateField("logo_url", "")
    setMessage("Logo retiré de la configuration. Enregistre les paramètres pour confirmer.")
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function enregistrer() {
    setMessage("")
    setError("")

    if (!form.nom.trim()) {
      setError(
        "Le nom de l'établissement est obligatoire."
      )
      setActiveSection("etablissement")
      return
    }

    if (!form.ville.trim()) {
      setError("La ville est obligatoire.")
      setActiveSection("etablissement")
      return
    }

    if (
      form.email &&
      !form.email.includes("@")
    ) {
      setError(
        "L'adresse e-mail de l'établissement est invalide."
      )
      setActiveSection("etablissement")
      return
    }

    if (
      form.email_facture &&
      !form.email_facture.includes("@")
    ) {
      setError(
        "L'e-mail de facturation est invalide."
      )
      setActiveSection("factures")
      return
    }

    if (
      form.devise_principale ===
      form.devise_secondaire
    ) {
      setError(
        "La devise principale et la devise secondaire doivent être différentes."
      )
      setActiveSection("devises")
      return
    }

    setSaving(true)

    // --------------------------------------------------------
    // Récupération des anciennes valeurs
    // --------------------------------------------------------

    const { data: ancienneData } =
      await supabase
        .from("etablissements")
        .select("*")
        .eq("id", establishmentId)
        .single()

    // --------------------------------------------------------
    // Mise à jour
    // --------------------------------------------------------

    const { error } =
      await supabase
        .from("etablissements")
        .update({
          nom: form.nom.trim(),
          type_activite:
            form.type_activite.trim(),
          ville: form.ville.trim(),
          telephone:
            form.telephone.trim(),
          responsable_nom:
            form.responsable_nom.trim(),
          responsable_fonction:
            form.responsable_fonction.trim(),
          email:
            form.email.trim(),
          adresse:
            form.adresse.trim(),
          logo_url:
            form.logo_url.trim(),
          devise_principale:
            form.devise_principale,
          devise_secondaire:
            form.devise_secondaire,
          email_facture:
            form.email_facture.trim(),
          pied_facture:
            form.pied_facture.trim(),
          description:
            form.description.trim(),
          couleur_primaire:
            form.couleur_primaire,
          couleur_secondaire:
            form.couleur_secondaire,
          couleur_texte:
            form.couleur_texte,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", establishmentId)

    if (error) {
      console.error(error)

      setError(
        "Impossible d'enregistrer les paramètres."
      )

      setSaving(false)
      return
    }

    // --------------------------------------------------------
    // Création de l'historique
    // --------------------------------------------------------

    const champs: Array<{
      champ: keyof FormState
      rubrique: string
      label: string
    }> = [
      {
        champ: "nom",
        rubrique: "Établissement",
        label: "Nom",
      },
      {
        champ: "type_activite",
        rubrique: "Établissement",
        label: "Type d'activité",
      },
      {
        champ: "ville",
        rubrique: "Établissement",
        label: "Ville",
      },
      {
        champ: "telephone",
        rubrique: "Établissement",
        label: "Téléphone",
      },
      {
        champ: "responsable_nom",
        rubrique: "Responsable",
        label: "Responsable",
      },
      {
        champ: "responsable_fonction",
        rubrique: "Responsable",
        label: "Fonction",
      },
      {
        champ: "email",
        rubrique: "Établissement",
        label: "E-mail",
      },
      {
        champ: "adresse",
        rubrique: "Établissement",
        label: "Adresse",
      },
      {
        champ: "logo_url",
        rubrique: "Apparence",
        label: "Logo",
      },
      {
        champ: "devise_principale",
        rubrique: "Devises",
        label: "Devise principale",
      },
      {
        champ: "devise_secondaire",
        rubrique: "Devises",
        label: "Devise secondaire",
      },
      {
        champ: "email_facture",
        rubrique: "Factures",
        label: "E-mail facturation",
      },
      {
        champ: "pied_facture",
        rubrique: "Factures",
        label: "Pied de facture",
      },
      {
        champ: "description",
        rubrique: "Établissement",
        label: "Description",
      },
      {
        champ: "couleur_primaire",
        rubrique: "Apparence",
        label: "Couleur primaire",
      },
      {
        champ: "couleur_secondaire",
        rubrique: "Apparence",
        label: "Couleur secondaire",
      },
      {
        champ: "couleur_texte",
        rubrique: "Apparence",
        label: "Couleur du texte",
      },
    ]

    const modifications =
      champs
        .filter((item) => {
          const ancienne =
            ancienneData?.[item.champ] ?? ""

          const nouvelle =
            form[item.champ] ?? ""

          return String(ancienne) !==
            String(nouvelle)
        })
        .map((item) => ({
          establishment_id:
            establishmentId,
          action: "modification",
          rubrique:
            item.rubrique,
          champ:
            item.label,
          ancienne_valeur:
            String(
              ancienneData?.[item.champ] ?? ""
            ),
          nouvelle_valeur:
            String(
              form[item.champ] ?? ""
            ),
          created_at:
            new Date().toISOString(),
        }))

    if (modifications.length > 0) {
      const {
        error: historiqueInsertError,
      } = await supabase
        .from("historique_parametres")
        .insert(modifications)

      if (historiqueInsertError) {
        console.error(
          "Erreur historique:",
          historiqueInsertError
        )

        // Les paramètres sont quand même enregistrés.
        setMessage(
          "Paramètres enregistrés, mais l'historique n'a pas pu être enregistré."
        )
      } else {
        setMessage(
          "Paramètres enregistrés avec succès."
        )
      }
    } else {
      setMessage(
        "Paramètres enregistrés. Aucune modification détectée."
      )
    }

    setSaving(false)

    await chargerEtablissement()

    if (activeSection === "historique") {
      await chargerHistorique()
    }
  }

  // ==========================================================
  // FILTRE HISTORIQUE
  // ==========================================================

  const historiqueFiltre =
    historique.filter((item) => {
      const recherche =
        historiqueSearch
          .trim()
          .toLowerCase()

      const correspondRecherche =
        !recherche ||
        [
          item.action,
          item.rubrique,
          item.champ,
          item.ancienne_valeur,
          item.nouvelle_valeur,
          item.utilisateur_nom,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value)
              .toLowerCase()
              .includes(recherche)
          )

      const correspondFiltre =
        historiqueFilter === "tous" ||
        item.rubrique === historiqueFilter

      return (
        correspondRecherche &&
        correspondFiltre
      )
    })

  // ==========================================================
  // FORMAT DATE
  // ==========================================================

  function formatDate(
    value: string
  ) {
    if (!value) return "—"

    const date = new Date(value)

    return date.toLocaleString(
      "fr-FR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    )
  }

  // ==========================================================
  // LOADING PRINCIPAL
  // ==========================================================

  if (loading) {
    return (
      <div
        className="jm-param-loading"
        style={styles.loadingPage}
      >
        <div
          className="jm-param-spinner"
          style={styles.spinner}
        />

        <p style={styles.loadingText}>
          Chargement des paramètres...
        </p>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div
      className="jm-param-page"
      style={styles.page}
    >
      <style>
        {`
          @keyframes jm-param-spin {
            from {
              transform: rotate(0deg);
            }

            to {
              transform: rotate(360deg);
            }
          }

          .jm-param-menu-button {
            transition:
              transform .18s ease,
              background .18s ease,
              color .18s ease,
              border-color .18s ease;
          }

          .jm-param-menu-button:hover {
            transform: translateX(3px);
          }

          .jm-param-save:hover {
            transform: translateY(-1px);
            box-shadow: 0 10px 25px rgba(201,151,25,.25);
          }

          .jm-param-back:hover {
            background: #F3F4F6 !important;
          }

          .jm-param-history-row:hover {
            background: #FFFBEB !important;
          }

          .jm-param-input:focus,
          .jm-param-textarea:focus,
          .jm-param-select:focus {
            outline: none;
            border-color: #C99719 !important;
            box-shadow:
              0 0 0 3px rgba(201,151,25,.12);
          }

          @media (max-width: 900px) {
            .jm-param-layout {
              grid-template-columns: 1fr !important;
            }

            .jm-param-sidebar {
              position: static !important;
            }

            .jm-param-form-grid {
              grid-template-columns: 1fr !important;
            }

            .jm-param-history-table {
              min-width: 850px;
            }
          }

          @media (max-width: 600px) {
            .jm-param-header {
              flex-direction: column !important;
              align-items: stretch !important;
            }

            .jm-param-header-actions {
              width: 100%;
            }

            .jm-param-header-actions button {
              flex: 1;
            }

            .jm-param-content {
              padding: 14px !important;
            }

            .jm-param-page {
              padding: 0 !important;
            }
          }

          @media print {
            .jm-param-sidebar,
            .jm-param-header-actions,
            .jm-param-save-area,
            .jm-param-alert,
            .jm-param-history-filters {
              display: none !important;
            }

            .jm-param-layout {
              display: block !important;
            }

            .jm-param-page {
              background: white !important;
            }

            .jm-param-content {
              padding: 0 !important;
            }

            .jm-param-card {
              box-shadow: none !important;
              border: 1px solid #ddd !important;
            }
          }
        `}
      </style>

      {/* =====================================================
          HEADER
          ===================================================== */}

      <header
        className="jm-param-header"
        style={styles.header}
      >
        <div>
          <div style={styles.headerEyebrow}>
            ⚙️ CONFIGURATION
          </div>

          <h1 style={styles.title}>
            Paramètres
          </h1>

          <p style={styles.subtitle}>
            Gérez les informations, devises,
            factures, apparence et historique
            de votre établissement.
          </p>
        </div>

        <div
          className="jm-param-header-actions"
          style={styles.headerActions}
        >
          <button
            type="button"
            className="jm-param-back"
            style={styles.backButton}
            onClick={onBack}
          >
            ← Retour
          </button>

          <button
            type="button"
            className="jm-param-save"
            style={styles.saveButton}
            onClick={enregistrer}
            disabled={saving || uploadingLogo}
          >
            {saving
              ? "Enregistrement..."
              : "💾 Enregistrer"}
          </button>
        </div>
      </header>

      {/* =====================================================
          ALERTES
          ===================================================== */}

      {error && (
        <div
          className="jm-param-alert"
          style={styles.errorAlert}
        >
          <span>⚠️</span>

          <div>
            <strong>Attention</strong>

            <p style={styles.alertText}>
              {error}
            </p>
          </div>
        </div>
      )}

      {message && (
        <div
          className="jm-param-alert"
          style={styles.successAlert}
        >
          <span>✓</span>

          <div>
            <strong>Opération réussie</strong>

            <p style={styles.alertText}>
              {message}
            </p>
          </div>
        </div>
      )}

      {/* =====================================================
          LAYOUT
          ===================================================== */}

      <div
        className="jm-param-layout"
        style={styles.layout}
      >
        {/* ===================================================
            MENU
            =================================================== */}

        <aside
          className="jm-param-sidebar"
          style={styles.sidebar}
        >
          <div style={styles.sidebarTitle}>
            PARAMÈTRES
          </div>

          <SettingsMenuButton
            active={
              activeSection ===
              "etablissement"
            }
            icon="🏢"
            title="Établissement"
            description="Informations générales"
            onClick={() =>
              setActiveSection(
                "etablissement"
              )
            }
          />

          <SettingsMenuButton
            active={
              activeSection ===
              "responsable"
            }
            icon="👤"
            title="Responsable"
            description="Gestionnaire principal"
            onClick={() =>
              setActiveSection(
                "responsable"
              )
            }
          />

          <SettingsMenuButton
            active={
              activeSection ===
              "factures"
            }
            icon="🧾"
            title="Factures"
            description="Personnalisation"
            onClick={() =>
              setActiveSection(
                "factures"
              )
            }
          />

          <SettingsMenuButton
            active={
              activeSection ===
              "devises"
            }
            icon="💰"
            title="Devises"
            description="CDF et USD"
            onClick={() =>
              setActiveSection(
                "devises"
              )
            }
          />

          <SettingsMenuButton
            active={
              activeSection ===
              "apparence"
            }
            icon="🎨"
            title="Apparence"
            description="Couleurs et logo"
            onClick={() =>
              setActiveSection(
                "apparence"
              )
            }
          />

          <div style={styles.menuSeparator} />

          <SettingsMenuButton
            active={
              activeSection ===
              "historique"
            }
            icon="🕘"
            title="Historique"
            description="Modifications des paramètres"
            onClick={() =>
              setActiveSection(
                "historique"
              )
            }
          />
        </aside>

        {/* ===================================================
            CONTENU
            =================================================== */}

        <main
          className="jm-param-content"
          style={styles.content}
        >
          {/* =================================================
              ÉTABLISSEMENT
              ================================================= */}

          {activeSection ===
            "etablissement" && (
            <SectionCard
              icon="🏢"
              title="Informations de l'établissement"
              description="Ces informations seront utilisées dans votre espace de gestion."
            >
              <div
                className="jm-param-form-grid"
                style={styles.formGrid}
              >
                <Field
                  label="Nom de l'établissement"
                  required
                  value={form.nom}
                  onChange={(value) =>
                    updateField(
                      "nom",
                      value
                    )
                  }
                  placeholder="Ex. École La Réussite"
                />

                <Field
                  label="Type d'activité"
                  value={
                    form.type_activite
                  }
                  onChange={(value) =>
                    updateField(
                      "type_activite",
                      value
                    )
                  }
                  placeholder="Ex. École, restaurant, maison d'hôtes..."
                />

                <Field
                  label="Ville"
                  required
                  value={form.ville}
                  onChange={(value) =>
                    updateField(
                      "ville",
                      value
                    )
                  }
                  placeholder="Ex. Lubumbashi"
                />

                <Field
                  label="Téléphone"
                  value={form.telephone}
                  onChange={(value) =>
                    updateField(
                      "telephone",
                      value
                    )
                  }
                  placeholder="+243..."
                />

                <Field
                  label="E-mail"
                  type="email"
                  value={form.email}
                  onChange={(value) =>
                    updateField(
                      "email",
                      value
                    )
                  }
                  placeholder="contact@etablissement.com"
                />

                <Field
                  label="Adresse"
                  value={form.adresse}
                  onChange={(value) =>
                    updateField(
                      "adresse",
                      value
                    )
                  }
                  placeholder="Adresse de l'établissement"
                />
              </div>

              <TextAreaField
                label="Description"
                value={
                  form.description
                }
                onChange={(value) =>
                  updateField(
                    "description",
                    value
                  )
                }
                placeholder="Présentez brièvement votre établissement..."
                rows={5}
              />
            </SectionCard>
          )}

          {/* =================================================
              RESPONSABLE
              ================================================= */}

          {activeSection ===
            "responsable" && (
            <SectionCard
              icon="👤"
              title="Responsable de l'établissement"
              description="Informations du responsable principal de l'espace."
            >
              <div
                className="jm-param-form-grid"
                style={styles.formGrid}
              >
                <Field
                  label="Nom complet"
                  value={
                    form.responsable_nom
                  }
                  onChange={(value) =>
                    updateField(
                      "responsable_nom",
                      value
                    )
                  }
                  placeholder="Nom du responsable"
                />

                <Field
                  label="Fonction"
                  value={
                    form.responsable_fonction
                  }
                  onChange={(value) =>
                    updateField(
                      "responsable_fonction",
                      value
                    )
                  }
                  placeholder="Ex. Directeur, Gérant..."
                />

                <Field
                  label="Téléphone de l'établissement"
                  value={form.telephone}
                  onChange={(value) =>
                    updateField(
                      "telephone",
                      value
                    )
                  }
                  placeholder="+243..."
                />

                <Field
                  label="E-mail"
                  type="email"
                  value={form.email}
                  onChange={(value) =>
                    updateField(
                      "email",
                      value
                    )
                  }
                  placeholder="responsable@email.com"
                />
              </div>

              <div style={styles.infoBox}>
                <span>🔐</span>

                <div>
                  <strong>
                    Sécurité
                  </strong>

                  <p>
                    Le responsable peut gérer
                    les paramètres selon les
                    permissions définies dans
                    votre espace.
                  </p>
                </div>
              </div>
            </SectionCard>
          )}

          {/* =================================================
              FACTURES
              ================================================= */}

          {activeSection ===
            "factures" && (
            <SectionCard
              icon="🧾"
              title="Configuration des factures"
              description="Personnalisez les informations affichées sur vos factures et reçus."
            >
              <div
                className="jm-param-form-grid"
                style={styles.formGrid}
              >
                <Field
                  label="E-mail de facturation"
                  type="email"
                  value={
                    form.email_facture
                  }
                  onChange={(value) =>
                    updateField(
                      "email_facture",
                      value
                    )
                  }
                  placeholder="facturation@email.com"
                />

                <Field
                  label="Adresse"
                  value={form.adresse}
                  onChange={(value) =>
                    updateField(
                      "adresse",
                      value
                    )
                  }
                  placeholder="Adresse à afficher"
                />
              </div>

              <TextAreaField
                label="Pied de facture"
                value={
                  form.pied_facture
                }
                onChange={(value) =>
                  updateField(
                    "pied_facture",
                    value
                  )
                }
                placeholder="Merci pour votre confiance..."
                rows={5}
              />

              <div style={styles.invoicePreview}>
                <div style={styles.invoiceHeader}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {form.logo_url && (
                      <img
                        src={form.logo_url}
                        alt="Logo de l'établissement"
                        style={{ width: 54, height: 54, objectFit: "contain" }}
                      />
                    )}
                    <div>
                    <strong>
                      {form.nom ||
                        "Nom de l'établissement"}
                    </strong>

                    <small>
                      {form.adresse ||
                        "Adresse de l'établissement"}
                    </small>
                    </div>
                  </div>

                  <div style={styles.invoiceNumber}>
                    FACTURE
                    <br />
                    <strong>
                      #000001
                    </strong>
                  </div>
                </div>

                <div
                  style={
                    styles.invoiceLine
                  }
                />

                <div
                  style={
                    styles.invoiceRow
                  }
                >
                  <span>
                    Désignation
                  </span>

                  <span>
                    Montant
                  </span>
                </div>

                <div
                  style={
                    styles.invoiceRowMuted
                  }
                >
                  <span>
                    Exemple de prestation
                  </span>

                  <span>
                    50 000 CDF
                  </span>
                </div>

                <div
                  style={
                    styles.invoiceFooter
                  }
                >
                  {form.pied_facture ||
                    "Merci pour votre confiance."}
                </div>
              </div>
            </SectionCard>
          )}

          {/* =================================================
              DEVISES
              ================================================= */}

          {activeSection ===
            "devises" && (
            <SectionCard
              icon="💰"
              title="Gestion des devises"
              description="Définissez les deux devises utilisées dans votre établissement."
            >
              <div
                className="jm-param-form-grid"
                style={styles.formGrid}
              >
                <SelectField
                  label="Devise principale"
                  value={
                    form.devise_principale
                  }
                  onChange={(value) =>
                    updateField(
                      "devise_principale",
                      value
                    )
                  }
                  options={[
                    {
                      value: "CDF",
                      label:
                        "CDF — Franc congolais",
                    },
                    {
                      value: "USD",
                      label:
                        "USD — Dollar américain",
                    },
                    {
                      value: "EUR",
                      label:
                        "EUR — Euro",
                    },
                  ]}
                />

                <SelectField
                  label="Devise secondaire"
                  value={
                    form.devise_secondaire
                  }
                  onChange={(value) =>
                    updateField(
                      "devise_secondaire",
                      value
                    )
                  }
                  options={[
                    {
                      value: "USD",
                      label:
                        "USD — Dollar américain",
                    },
                    {
                      value: "CDF",
                      label:
                        "CDF — Franc congolais",
                    },
                    {
                      value: "EUR",
                      label:
                        "EUR — Euro",
                    },
                  ]}
                />
              </div>

              <div style={styles.currencyCards}>
                <CurrencyCard
                  icon="🇨🇩"
                  title="Devise principale"
                  value={
                    form.devise_principale
                  }
                  description="Utilisée par défaut dans les opérations."
                />

                <CurrencyCard
                  icon="💵"
                  title="Devise secondaire"
                  value={
                    form.devise_secondaire
                  }
                  description="Disponible pour les opérations en deuxième devise."
                />
              </div>

              <div style={styles.infoBox}>
                <span>💡</span>

                <div>
                  <strong>
                    Conseil
                  </strong>

                  <p>
                    Les montants enregistrés
                    dans vos ventes, paiements
                    et rapports conservent leur
                    devise d'origine.
                  </p>
                </div>
              </div>
            </SectionCard>
          )}

          {/* =================================================
              APPARENCE
              ================================================= */}

          {activeSection ===
            "apparence" && (
            <SectionCard
              icon="🎨"
              title="Apparence"
              description="Personnalisez l'identité visuelle de votre établissement."
            >
              <div
                style={{
                  marginBottom: 24,
                  padding: 22,
                  border: "1px solid #E2E8F0",
                  borderRadius: 16,
                  background: "#F8FAFC",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                    marginBottom: 18,
                  }}
                >
                  <div>
                    <strong style={{ display: "block", fontSize: 16, color: "#172033" }}>
                      Logo de l'établissement
                    </strong>
                    <p style={{ margin: "5px 0 0", fontSize: 12, color: "#64748B" }}>
                      Identité visuelle de votre établissement.
                    </p>
                  </div>
                  <span style={{ padding: "6px 10px", borderRadius: 20, background: "#E0E7FF", color: "#3730A3", fontSize: 11, fontWeight: 800 }}>
                    PNG · JPG · WEBP
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
                  <div style={{ width: 140, height: 120, display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF", border: "1px dashed #CBD5E1", borderRadius: 14, padding: 12, boxSizing: "border-box" }}>
                    {form.logo_url ? (
                      <img
                        src={form.logo_url}
                        alt="Logo de l'établissement"
                        style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                      />
                    ) : (
                      <div style={{ textAlign: "center", color: "#94A3B8" }}>
                        <div style={{ fontSize: 32 }}>🏫</div>
                        <small>Aucun logo</small>
                      </div>
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 220 }}>
                    <strong style={{ color: "#1E293B" }}>
                      {form.logo_url ? "Logo actuel" : "Ajouter votre logo"}
                    </strong>
                    <p style={{ fontSize: 12, color: "#64748B", lineHeight: 1.5 }}>
                      Choisis une image nette de 3 Mo maximum. Elle sera utilisée dans l'identité visuelle et l'aperçu des factures.
                    </p>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={importerLogo}
                      style={{ display: "none" }}
                    />
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                        style={{ border: "none", background: "#172554", color: "#FFFFFF", padding: "11px 15px", borderRadius: 9, fontWeight: 800, cursor: uploadingLogo ? "wait" : "pointer", opacity: uploadingLogo ? 0.7 : 1 }}
                      >
                        {uploadingLogo ? "Importation..." : form.logo_url ? "↻ Remplacer le logo" : "＋ Ajouter un logo"}
                      </button>
                      {form.logo_url && (
                        <button
                          type="button"
                          disabled={uploadingLogo}
                          onClick={supprimerLogo}
                          style={{ border: "1px solid #FECACA", background: "#FFF7F7", color: "#B42318", padding: "10px 14px", borderRadius: 9, fontWeight: 700, cursor: "pointer" }}
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 18 }}>
                  <Field
                    label="Ou saisir directement l'URL du logo"
                    value={form.logo_url}
                    onChange={(value) => updateField("logo_url", value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div
                className="jm-param-form-grid"
                style={styles.formGrid}
              >
                <ColorField
                  label="Couleur primaire"
                  value={
                    form.couleur_primaire
                  }
                  onChange={(value) =>
                    updateField(
                      "couleur_primaire",
                      value
                    )
                  }
                />

                <ColorField
                  label="Couleur secondaire"
                  value={
                    form.couleur_secondaire
                  }
                  onChange={(value) =>
                    updateField(
                      "couleur_secondaire",
                      value
                    )
                  }
                />

                <ColorField
                  label="Couleur du texte"
                  value={
                    form.couleur_texte
                  }
                  onChange={(value) =>
                    updateField(
                      "couleur_texte",
                      value
                    )
                  }
                />
              </div>

              <div style={styles.appearancePreview}>
                <div
                  style={{
                    ...styles.appearanceTop,
                    background:
                      form.couleur_primaire,
                  }}
                >
                  <strong
                    style={{
                      color:
                        "#FFFFFF",
                    }}
                  >
                    {form.nom ||
                      "JM GESTION"}
                  </strong>
                </div>

                <div
                  style={{
                    ...styles.appearanceBody,
                    color:
                      form.couleur_texte,
                  }}
                >
                  <h3>
                    Aperçu de votre interface
                  </h3>

                  <p>
                    Les couleurs choisies
                    seront utilisées dans
                    les éléments personnalisables
                    de votre établissement.
                  </p>

                  <button
                    type="button"
                    style={{
                      ...styles.previewButton,
                      background:
                        form.couleur_secondaire,
                    }}
                  >
                    Exemple d'action
                  </button>
                </div>
              </div>
            </SectionCard>
          )}

          {/* =================================================
              HISTORIQUE
              ================================================= */}

          {activeSection ===
            "historique" && (
            <SectionCard
              icon="🕘"
              title="Historique des paramètres"
              description="Consultez les modifications effectuées sur les paramètres de votre établissement."
            >
              <div
                className="jm-param-history-filters"
                style={
                  styles.historyFilters
                }
              >
                <div
                  style={
                    styles.historySearchWrapper
                  }
                >
                  <span>
                    🔎
                  </span>

                  <input
                    className="jm-param-input"
                    type="text"
                    value={
                      historiqueSearch
                    }
                    onChange={(event) =>
                      setHistoriqueSearch(
                        event.target.value
                      )
                    }
                    placeholder="Rechercher une modification..."
                    style={
                      styles.historySearch
                    }
                  />
                </div>

                <select
                  className="jm-param-select"
                  value={
                    historiqueFilter
                  }
                  onChange={(event) =>
                    setHistoriqueFilter(
                      event.target.value
                    )
                  }
                  style={
                    styles.historySelect
                  }
                >
                  <option value="tous">
                    Toutes les rubriques
                  </option>

                  <option value="Établissement">
                    Établissement
                  </option>

                  <option value="Responsable">
                    Responsable
                  </option>

                  <option value="Factures">
                    Factures
                  </option>

                  <option value="Devises">
                    Devises
                  </option>

                  <option value="Apparence">
                    Apparence
                  </option>
                </select>

                <button
                  type="button"
                  style={
                    styles.refreshButton
                  }
                  onClick={
                    chargerHistorique
                  }
                >
                  ↻ Actualiser
                </button>
              </div>

              {loadingHistorique ? (
                <div
                  style={
                    styles.historyLoading
                  }
                >
                  <div
                    style={
                      styles.spinnerSmall
                    }
                  />

                  <p>
                    Chargement de
                    l'historique...
                  </p>
                </div>
              ) : historiqueError ? (
                <div
                  style={
                    styles.historyError
                  }
                >
                  <div
                    style={
                      styles.historyErrorIcon
                    }
                  >
                    ⚠️
                  </div>

                  <h3>
                    Historique indisponible
                  </h3>

                  <p>
                    {historiqueError}
                  </p>

                  <button
                    type="button"
                    style={
                      styles.refreshButton
                    }
                    onClick={
                      chargerHistorique
                    }
                  >
                    Réessayer
                  </button>
                </div>
              ) : historiqueFiltre.length ===
                0 ? (
                <div
                  style={
                    styles.emptyHistory
                  }
                >
                  <div
                    style={
                      styles.emptyHistoryIcon
                    }
                  >
                    🕘
                  </div>

                  <h3>
                    Aucun historique
                  </h3>

                  <p>
                    Les modifications des
                    paramètres apparaîtront
                    ici après leur
                    enregistrement.
                  </p>
                </div>
              ) : (
                <div
                  style={
                    styles.historyTableWrapper
                  }
                >
                  <table
                    className="jm-param-history-table"
                    style={
                      styles.historyTable
                    }
                  >
                    <thead>
                      <tr>
                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Date
                        </th>

                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Rubrique
                        </th>

                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Champ
                        </th>

                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Ancienne valeur
                        </th>

                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Nouvelle valeur
                        </th>

                        <th
                          style={
                            styles.historyTh
                          }
                        >
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {historiqueFiltre.map(
                        (item) => (
                          <tr
                            key={item.id}
                            className="jm-param-history-row"
                          >
                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              <strong>
                                {formatDate(
                                  item.created_at
                                )}
                              </strong>
                            </td>

                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              <span
                                style={
                                  styles.rubriqueBadge
                                }
                              >
                                {item.rubrique ||
                                  "—"}
                              </span>
                            </td>

                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              {item.champ ||
                                "—"}
                            </td>

                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              <span
                                style={
                                  styles.oldValue
                                }
                              >
                                {item.ancienne_valeur ||
                                  "Vide"}
                              </span>
                            </td>

                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              <span
                                style={
                                  styles.newValue
                                }
                              >
                                {item.nouvelle_valeur ||
                                  "Vide"}
                              </span>
                            </td>

                            <td
                              style={
                                styles.historyTd
                              }
                            >
                              <span
                                style={
                                  styles.actionBadge
                                }
                              >
                                ✏️ Modification
                              </span>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              <div
                style={
                  styles.historySummary
                }
              >
                <div>
                  <strong>
                    {historiqueFiltre.length}
                  </strong>

                  <span>
                    modification
                    {historiqueFiltre.length >
                    1
                      ? "s"
                      : ""}{" "}
                    affichée
                    {historiqueFiltre.length >
                    1
                      ? "s"
                      : ""}
                  </span>
                </div>

                <div>
                  <span>
                    Historique complet de
                    l'établissement
                  </span>
                </div>
              </div>
            </SectionCard>
          )}

          {/* =================================================
              BOUTON ENREGISTRER
              ================================================= */}

          {activeSection !==
            "historique" && (
            <div
              className="jm-param-save-area"
              style={
                styles.saveArea
              }
            >
              <button
                type="button"
                className="jm-param-save"
                style={
                  styles.largeSaveButton
                }
                onClick={enregistrer}
                disabled={saving}
              >
                {saving
                  ? "⏳ Enregistrement..."
                  : "💾 Enregistrer les modifications"}
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

// ============================================================
// MENU PARAMÈTRES
// ============================================================

function SettingsMenuButton({
  active,
  icon,
  title,
  description,
  onClick,
}: {
  active: boolean
  icon: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="jm-param-menu-button"
      onClick={onClick}
      style={{
        ...styles.menuButton,
        ...(active
          ? styles.menuButtonActive
          : {}),
      }}
    >
      <div style={styles.menuIcon}>
        {icon}
      </div>

      <div style={styles.menuText}>
        <strong>{title}</strong>

        <span>{description}</span>
      </div>

      {active && (
        <span style={styles.menuArrow}>
          ›
        </span>
      )}
    </button>
  )
}

// ============================================================
// SECTION CARD
// ============================================================

function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section
      className="jm-param-card"
      style={styles.card}
    >
      <div style={styles.cardHeader}>
        <div style={styles.cardIcon}>
          {icon}
        </div>

        <div>
          <h2 style={styles.cardTitle}>
            {title}
          </h2>

          <p style={styles.cardDescription}>
            {description}
          </p>
        </div>
      </div>

      <div style={styles.cardBody}>
        {children}
      </div>
    </section>
  )
}

// ============================================================
// CHAMP INPUT
// ============================================================

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}

        {required && (
          <span style={styles.required}>
            *
          </span>
        )}
      </label>

      <input
        className="jm-param-input"
        type={type}
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        placeholder={placeholder}
        style={styles.input}
      />
    </div>
  )
}

// ============================================================
// TEXTAREA
// ============================================================

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <div style={styles.fieldFull}>
      <label style={styles.label}>
        {label}
      </label>

      <textarea
        className="jm-param-textarea"
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        placeholder={placeholder}
        rows={rows}
        style={styles.textarea}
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
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{
    value: string
    label: string
  }>
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
      </label>

      <select
        className="jm-param-select"
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        style={styles.input}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

// ============================================================
// COULEUR
// ============================================================

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
      </label>

      <div style={styles.colorInputRow}>
        <input
          type="color"
          value={value}
          onChange={(event) =>
            onChange(
              event.target.value
            )
          }
          style={styles.colorPicker}
        />

        <input
          className="jm-param-input"
          type="text"
          value={value}
          onChange={(event) =>
            onChange(
              event.target.value
            )
          }
          style={{
            ...styles.input,
            flex: 1,
          }}
          placeholder="#C99719"
        />
      </div>
    </div>
  )
}

// ============================================================
// CARTE DEVISE
// ============================================================

function CurrencyCard({
  icon,
  title,
  value,
  description,
}: {
  icon: string
  title: string
  value: string
  description: string
}) {
  return (
    <div style={styles.currencyCard}>
      <div style={styles.currencyIcon}>
        {icon}
      </div>

      <div>
        <span
          style={
            styles.currencyTitle
          }
        >
          {title}
        </span>

        <strong
          style={
            styles.currencyValue
          }
        >
          {value}
        </strong>

        <p
          style={
            styles.currencyDescription
          }
        >
          {description}
        </p>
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
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #F8FAFC 0%, #FFFDF7 45%, #F3F4F6 100%)",
    color: "#1F2937",
    padding: "24px",
    boxSizing: "border-box",
  },

  loadingPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "#F8FAFC",
  },

  spinner: {
    width: 42,
    height: 42,
    borderRadius: "50%",
    border:
      "4px solid #E5E7EB",
    borderTopColor:
      "#C99719",
    animation:
      "jm-param-spin .8s linear infinite",
  },

  spinnerSmall: {
    width: 28,
    height: 28,
    borderRadius: "50%",
    border:
      "3px solid #E5E7EB",
    borderTopColor:
      "#C99719",
    animation:
      "jm-param-spin .8s linear infinite",
  },

  loadingText: {
    marginTop: 14,
    color: "#6B7280",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    gap: 20,
    marginBottom: 22,
  },

  headerEyebrow: {
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.12em",
    color: "#B07E00",
    marginBottom: 6,
  },

  title: {
    margin: 0,
    fontSize: 30,
    fontWeight: 850,
    color: "#111827",
  },

  subtitle: {
    margin:
      "7px 0 0",
    color: "#6B7280",
    fontSize: 14,
    lineHeight: 1.6,
  },

  headerActions: {
    display: "flex",
    gap: 10,
    alignItems: "center",
  },

  backButton: {
    border:
      "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#374151",
    padding:
      "11px 16px",
    borderRadius: 10,
    fontWeight: 750,
    cursor: "pointer",
  },

  saveButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #C99719, #E2B93B)",
    color: "#FFFFFF",
    padding:
      "12px 18px",
    borderRadius: 10,
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 6px 18px rgba(201,151,25,.18)",
    transition:
      "transform .18s ease, box-shadow .18s ease",
  },

  errorAlert: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    background: "#FFF1F2",
    border:
      "1px solid #FECDD3",
    color: "#9F1239",
    padding: 14,
    borderRadius: 12,
    marginBottom: 18,
  },

  successAlert: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    background: "#F0FDF4",
    border:
      "1px solid #BBF7D0",
    color: "#166534",
    padding: 14,
    borderRadius: 12,
    marginBottom: 18,
  },

  alertText: {
    margin:
      "3px 0 0",
    lineHeight: 1.5,
  },

  layout: {
    display: "grid",
    gridTemplateColumns:
      "270px minmax(0, 1fr)",
    gap: 22,
    alignItems: "start",
  },

  sidebar: {
    background: "#FFFFFF",
    border:
      "1px solid #E5E7EB",
    borderRadius: 16,
    padding: 12,
    boxShadow:
      "0 10px 30px rgba(15,23,42,.05)",
    position: "sticky",
    top: 20,
  },

  sidebarTitle: {
    fontSize: 11,
    fontWeight: 850,
    letterSpacing:
      "0.12em",
    color: "#9CA3AF",
    padding:
      "8px 10px 12px",
  },

  menuButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 11,
    border:
      "1px solid transparent",
    background:
      "transparent",
    padding:
      "11px 10px",
    borderRadius: 11,
    textAlign: "left",
    cursor: "pointer",
    marginBottom: 5,
  },

  menuButtonActive: {
    background: "#FFFBEB",
    border:
      "1px solid #F3E2A7",
  },

  menuIcon: {
    width: 34,
    height: 34,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#F9FAFB",
    borderRadius: 9,
    fontSize: 17,
    flexShrink: 0,
  },

  menuText: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flex: 1,
  },

  menuArrow: {
    fontSize: 22,
    color: "#C99719",
    fontWeight: 700,
  },

  menuSeparator: {
    height: 1,
    background: "#E5E7EB",
    margin:
      "12px 8px",
  },

  content: {
    minWidth: 0,
  },

  card: {
    background: "#FFFFFF",
    border:
      "1px solid #E5E7EB",
    borderRadius: 18,
    boxShadow:
      "0 12px 35px rgba(15,23,42,.06)",
    overflow: "hidden",
  },

  cardHeader: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14,
    padding:
      "22px 24px",
    borderBottom:
      "1px solid #F1F5F9",
  },

  cardIcon: {
    width: 44,
    height: 44,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    background: "#FFFBEB",
    fontSize: 22,
    flexShrink: 0,
  },

  cardTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 800,
    color: "#111827",
  },

  cardDescription: {
    margin:
      "5px 0 0",
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 1.55,
  },

  cardBody: {
    padding: 24,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 18,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  fieldFull: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    marginTop: 18,
  },

  label: {
    fontSize: 13,
    fontWeight: 750,
    color: "#374151",
  },

  required: {
    color: "#B42318",
    marginLeft: 4,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#111827",
    borderRadius: 10,
    padding:
      "11px 12px",
    fontSize: 14,
    transition:
      "border-color .18s ease, box-shadow .18s ease",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#111827",
    borderRadius: 10,
    padding:
      "12px",
    fontSize: 14,
    resize: "vertical",
    lineHeight: 1.6,
  },

  infoBox: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    background: "#FFFBEB",
    border:
      "1px solid #F3E2A7",
    borderRadius: 12,
    padding: 14,
    marginTop: 20,
  },

  invoicePreview: {
    marginTop: 22,
    border:
      "1px solid #E5E7EB",
    borderRadius: 14,
    padding: 20,
    background: "#FAFAFA",
  },

  invoiceHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: 20,
  },

  invoiceNumber: {
    textAlign: "right",
    color: "#C99719",
  },

  invoiceLine: {
    height: 1,
    background: "#D1D5DB",
    margin:
      "18px 0",
  },

  invoiceRow: {
    display: "flex",
    justifyContent:
      "space-between",
    fontWeight: 800,
    fontSize: 13,
  },

  invoiceRowMuted: {
    display: "flex",
    justifyContent:
      "space-between",
    color: "#6B7280",
    marginTop: 12,
    fontSize: 13,
  },

  invoiceFooter: {
    borderTop:
      "1px solid #E5E7EB",
    marginTop: 20,
    paddingTop: 15,
    color: "#6B7280",
    fontSize: 12,
  },

  currencyCards: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 16,
    marginTop: 22,
  },

  currencyCard: {
    display: "flex",
    gap: 14,
    alignItems: "center",
    padding: 18,
    border:
      "1px solid #E5E7EB",
    borderRadius: 14,
    background:
      "linear-gradient(135deg, #FFFFFF, #FFFBEB)",
  },

  currencyIcon: {
    width: 45,
    height: 45,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#FFFFFF",
    border:
      "1px solid #F3E2A7",
    borderRadius: 12,
    fontSize: 22,
  },

  currencyTitle: {
    display: "block",
    fontSize: 12,
    color: "#6B7280",
  },

  currencyValue: {
    display: "block",
    marginTop: 2,
    fontSize: 20,
    color: "#111827",
  },

  currencyDescription: {
    margin:
      "4px 0 0",
    color: "#6B7280",
    fontSize: 12,
  },

  logoPreview: {
    marginTop: 15,
    marginBottom: 18,
    padding: 14,
    border:
      "1px dashed #D1D5DB",
    borderRadius: 12,
    background: "#FAFAFA",
    display: "inline-flex",
  },

  logoImage: {
    maxWidth: 180,
    maxHeight: 90,
    objectFit: "contain",
  },

  colorInputRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  colorPicker: {
    width: 48,
    height: 42,
    padding: 3,
    border:
      "1px solid #D1D5DB",
    borderRadius: 9,
    background: "#FFFFFF",
    cursor: "pointer",
  },

  appearancePreview: {
    marginTop: 24,
    border:
      "1px solid #E5E7EB",
    borderRadius: 15,
    overflow: "hidden",
  },

  appearanceTop: {
    padding: "18px 20px",
  },

  appearanceBody: {
    padding: 20,
    background: "#FFFFFF",
  },

  previewButton: {
    border: "none",
    color: "#FFFFFF",
    padding:
      "10px 15px",
    borderRadius: 9,
    fontWeight: 750,
  },

  saveArea: {
    marginTop: 18,
    display: "flex",
    justifyContent: "flex-end",
  },

  largeSaveButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #C99719, #E2B93B)",
    color: "#FFFFFF",
    padding:
      "13px 20px",
    borderRadius: 11,
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 7px 20px rgba(201,151,25,.20)",
  },

  // ==========================================================
  // HISTORIQUE
  // ==========================================================

  historyFilters: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
    flexWrap: "wrap",
  },

  historySearchWrapper: {
    flex: 1,
    minWidth: 230,
    display: "flex",
    alignItems: "center",
    gap: 8,
    border:
      "1px solid #D1D5DB",
    borderRadius: 10,
    padding:
      "0 11px",
    background: "#FFFFFF",
  },

  historySearch: {
    border: "none",
    outline: "none",
    padding:
      "11px 4px",
    flex: 1,
    minWidth: 0,
    fontSize: 14,
  },

  historySelect: {
    minWidth: 190,
    border:
      "1px solid #D1D5DB",
    borderRadius: 10,
    padding:
      "11px 12px",
    background: "#FFFFFF",
    color: "#374151",
  },

  refreshButton: {
    border:
      "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#374151",
    padding:
      "10px 14px",
    borderRadius: 10,
    fontWeight: 750,
    cursor: "pointer",
  },

  historyTableWrapper: {
    width: "100%",
    overflowX: "auto",
    border:
      "1px solid #E5E7EB",
    borderRadius: 13,
  },

  historyTable: {
    width: "100%",
    borderCollapse:
      "collapse",
    background: "#FFFFFF",
  },

  historyTh: {
    padding:
      "13px 14px",
    textAlign: "left",
    fontSize: 12,
    fontWeight: 850,
    color: "#4B5563",
    background: "#F9FAFB",
    borderBottom:
      "1px solid #E5E7EB",
    whiteSpace: "nowrap",
  },

  historyTd: {
    padding:
      "14px",
    fontSize: 13,
    color: "#374151",
    borderBottom:
      "1px solid #F1F5F9",
    verticalAlign: "top",
  },

  rubriqueBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding:
      "5px 9px",
    borderRadius: 999,
    background: "#FFFBEB",
    color: "#9A6700",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  oldValue: {
    display: "inline-block",
    maxWidth: 180,
    color: "#9CA3AF",
    background: "#F9FAFB",
    border:
      "1px solid #E5E7EB",
    borderRadius: 7,
    padding:
      "5px 8px",
    wordBreak: "break-word",
  },

  newValue: {
    display: "inline-block",
    maxWidth: 180,
    color: "#166534",
    background: "#F0FDF4",
    border:
      "1px solid #BBF7D0",
    borderRadius: 7,
    padding:
      "5px 8px",
    wordBreak: "break-word",
  },

  actionBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding:
      "5px 9px",
    borderRadius: 999,
    background: "#FFF7ED",
    color: "#C2410C",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  historyLoading: {
    minHeight: 230,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#6B7280",
  },

  historyError: {
    textAlign: "center",
    padding:
      "50px 20px",
    background: "#FFF7ED",
    border:
      "1px solid #FED7AA",
    borderRadius: 14,
  },

  historyErrorIcon: {
    fontSize: 38,
    marginBottom: 10,
  },

  emptyHistory: {
    textAlign: "center",
    padding:
      "55px 20px",
    border:
      "1px dashed #D1D5DB",
    borderRadius: 14,
    background: "#FAFAFA",
  },

  emptyHistoryIcon: {
    fontSize: 42,
    marginBottom: 8,
  },

  historySummary: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    gap: 15,
    marginTop: 16,
    padding:
      "13px 15px",
    background: "#F9FAFB",
    border:
      "1px solid #E5E7EB",
    borderRadius: 10,
    color: "#6B7280",
    fontSize: 12,
  },
}