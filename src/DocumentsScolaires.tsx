import React, {
  useEffect,
  useMemo,
  useState,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
  sexe?: string | null
  date_naissance?: string | null
  lieu_naissance?: string | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
}

type TypeDocument = {
  id: string
  nom: string
  description: string
  icon: string
  couleur: string
}

type DocumentForm = {
  typeDocument: string
  objet: string
  dateDocument: string
  lieu: string
  observation: string
}

// ============================================================
// TYPES DE DOCUMENTS
// ============================================================

const TYPES_DOCUMENTS: TypeDocument[] = [
  {
    id: "certificat-scolarite",
    nom: "Certificat de scolarité",
    description:
      "Certifie qu'un élève est régulièrement inscrit dans l'établissement.",
    icon: "🎓",
    couleur: "#2563eb",
  },

  {
    id: "attestation-frequentation",
    nom: "Attestation de fréquentation",
    description:
      "Atteste que l'élève fréquente régulièrement l'établissement.",
    icon: "📚",
    couleur: "#059669",
  },

  {
    id: "attestation-reussite",
    nom: "Attestation de réussite",
    description:
      "Document attestant la réussite d'un élève.",
    icon: "🏆",
    couleur: "#d97706",
  },

  {
    id: "releve-notes",
    nom: "Relevé de notes",
    description:
      "Document destiné à présenter les résultats scolaires.",
    icon: "📊",
    couleur: "#7c3aed",
  },

  {
    id: "recu-scolaire",
    nom: "Reçu scolaire",
    description:
      "Document justificatif relatif à un paiement scolaire.",
    icon: "🧾",
    couleur: "#0891b2",
  },

  {
    id: "carte-scolaire",
    nom: "Carte scolaire",
    description:
      "Carte d'identification scolaire de l'élève.",
    icon: "🪪",
    couleur: "#db2777",
  },

  {
    id: "attestation-personnalisee",
    nom: "Document personnalisé",
    description:
      "Permet de créer une attestation avec un objet personnalisé.",
    icon: "📄",
    couleur: "#475569",
  },
]

// ============================================================
// FORMULAIRE INITIAL
// ============================================================

function obtenirDateAujourdhui() {
  const maintenant = new Date()

  const annee =
    maintenant.getFullYear()

  const mois = String(
    maintenant.getMonth() + 1,
  ).padStart(2, "0")

  const jour = String(
    maintenant.getDate(),
  ).padStart(2, "0")

  return `${annee}-${mois}-${jour}`
}

const FORM_INITIAL: DocumentForm = {
  typeDocument:
    "certificat-scolarite",

  objet:
    "Certificat de scolarité",

  dateDocument:
    obtenirDateAujourdhui(),

  lieu: "",

  observation: "",
}

// ============================================================
// HELPERS
// ============================================================

function nomCompletEleve(
  eleve: Eleve,
) {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function formaterDate(
  date: string | null | undefined,
) {
  if (!date) {
    return "-"
  }

  const valeur =
    new Date(date)

  if (Number.isNaN(valeur.getTime())) {
    return date
  }

  return valeur.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    },
  )
}

function formaterDateLongue(
  date: string,
) {
  const valeur =
    new Date(`${date}T00:00:00`)

  return valeur.toLocaleDateString(
    "fr-FR",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  )
}

function genererNumeroDocument(
  typeDocument: string,
) {
  const prefixe =
    typeDocument
      .split("-")
      .map((mot) =>
        mot.charAt(0).toUpperCase(),
      )
      .join("")

  const maintenant = new Date()

  const annee =
    maintenant.getFullYear()

  const nombre = Math.floor(
    1000 + Math.random() * 9000,
  )

  return `${prefixe}-${annee}-${nombre}`
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DocumentsScolaires({
  establishmentId,
  onBack,
}: Props) {
  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [eleveSelectionne, setEleveSelectionne] =
    useState<Eleve | null>(null)

  const [form, setForm] =
    useState<DocumentForm>(
      FORM_INITIAL,
    )

  const [numeroDocument, setNumeroDocument] =
    useState(
      genererNumeroDocument(
        FORM_INITIAL.typeDocument,
      ),
    )

  const [rechercheEleve, setRechercheEleve] =
    useState("")

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState("")

  const [showForm, setShowForm] =
    useState(false)

  const [showPreview, setShowPreview] =
    useState(false)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")

      const [
        elevesResponse,
        classesResponse,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select(
            `
              id,
              nom,
              postnom,
              prenom,
              matricule,
              classe_id,
              sexe,
              date_naissance,
              lieu_naissance
            `,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom", {
            ascending: true,
          }),
      ])

      if (elevesResponse.error) {
        throw elevesResponse.error
      }

      if (classesResponse.error) {
        throw classesResponse.error
      }

      setEleves(
        (elevesResponse.data ||
          []) as Eleve[],
      )

      setClasses(
        (classesResponse.data ||
          []) as Classe[],
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger les élèves.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (establishmentId) {
      chargerDonnees()
    }
  }, [establishmentId])

  // ==========================================================
  // CLASSE D'UN ELEVE
  // ==========================================================

  function nomClasse(
    classeId: string | null,
  ) {
    if (!classeId) {
      return "Classe non définie"
    }

    const classe =
      classes.find(
        (item) =>
          item.id === classeId,
      )

    if (!classe) {
      return "Classe non définie"
    }

    if (classe.niveau) {
      return `${classe.niveau} — ${classe.nom}`
    }

    return classe.nom
  }

  // ==========================================================
  // ELEVES FILTRES
  // ==========================================================

  const elevesFiltres = useMemo(() => {
    const recherche =
      rechercheEleve
        .trim()
        .toLowerCase()

    if (!recherche) {
      return eleves.slice(0, 30)
    }

    return eleves
      .filter((eleve) => {
        const nom =
          nomCompletEleve(eleve)
            .toLowerCase()

        const matricule =
          (
            eleve.matricule || ""
          ).toLowerCase()

        return (
          nom.includes(recherche) ||
          matricule.includes(recherche)
        )
      })
      .slice(0, 30)
  }, [
    eleves,
    rechercheEleve,
  ])

  // ==========================================================
  // TYPE DOCUMENT
  // ==========================================================

  const documentActuel =
    TYPES_DOCUMENTS.find(
      (item) =>
        item.id ===
        form.typeDocument,
    ) ||
    TYPES_DOCUMENTS[0]

  // ==========================================================
  // CHANGEMENT TYPE DOCUMENT
  // ==========================================================

  function changerTypeDocument(
    typeId: string,
  ) {
    const type =
      TYPES_DOCUMENTS.find(
        (item) =>
          item.id === typeId,
      )

    setForm((ancien) => ({
      ...ancien,

      typeDocument: typeId,

      objet:
        type?.nom ||
        ancien.objet,
    }))

    setNumeroDocument(
      genererNumeroDocument(
        typeId,
      ),
    )
  }

  // ==========================================================
  // SELECTION ELEVE
  // ==========================================================

  function selectionnerEleve(
    eleve: Eleve,
  ) {
    setEleveSelectionne(eleve)
    setRechercheEleve(
      nomCompletEleve(eleve),
    )
    setShowForm(true)
    setError("")
  }

  // ==========================================================
  // NOUVEAU DOCUMENT
  // ==========================================================

  function nouveauDocument() {
    setForm(FORM_INITIAL)

    setNumeroDocument(
      genererNumeroDocument(
        FORM_INITIAL.typeDocument,
      ),
    )

    setEleveSelectionne(null)
    setRechercheEleve("")
    setShowForm(true)
    setShowPreview(false)
    setError("")
  }

  // ==========================================================
  // GENERER PREVISUALISATION
  // ==========================================================

  function previsualiserDocument() {
    if (!eleveSelectionne) {
      setError(
        "Veuillez d'abord sélectionner un élève.",
      )

      return
    }

    if (!form.objet.trim()) {
      setError(
        "Veuillez préciser l'objet du document.",
      )

      return
    }

    setError("")
    setShowPreview(true)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerDocument() {
    if (!eleveSelectionne) {
      setError(
        "Veuillez sélectionner un élève.",
      )

      return
    }

    const nom =
      nomCompletEleve(
        eleveSelectionne,
      )

    const classe =
      nomClasse(
        eleveSelectionne.classe_id,
      )

    const date =
      formaterDateLongue(
        form.dateDocument,
      )

    const contenu =
      creerContenuImpression({
        eleve: eleveSelectionne,
        classe,
        document: form,
        numero: numeroDocument,
        type: documentActuel,
        date,
      })

    const fenetre =
      window.open(
        "",
        "_blank",
        "width=900,height=1000",
      )

    if (!fenetre) {
      setError(
        "La fenêtre d'impression a été bloquée par le navigateur.",
      )

      return
    }

    fenetre.document.open()

    fenetre.document.write(
      contenu,
    )

    fenetre.document.close()

    fenetre.focus()

    setTimeout(() => {
      fenetre.print()
    }, 500)

    void nom
  }

  // ==========================================================
  // RENDU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            📄
          </div>

          <h2>
            Chargement des documents...
          </h2>

          <p>
            Préparation du module Documents
            scolaires.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          HEADER
      ====================================================== */}

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>
              Gestion École / Scolarité
            </div>

            <h1 style={styles.title}>
              📄 Documents scolaires
            </h1>

            <p style={styles.subtitle}>
              Créez, prévisualisez et imprimez
              les documents des élèves.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={nouveauDocument}
          style={styles.primaryButton}
        >
          ＋ Nouveau document
        </button>
      </header>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>

          <div>
            <strong>Attention</strong>

            <div>{error}</div>
          </div>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          title="Élèves"
          value={String(
            eleves.length,
          )}
          description="Élèves disponibles"
        />

        <StatCard
          icon="📄"
          title="Documents"
          value={String(
            TYPES_DOCUMENTS.length,
          )}
          description="Types disponibles"
        />

        <StatCard
          icon="🖨️"
          title="Impression"
          value="Prête"
          description="Documents imprimables"
        />

        <StatCard
          icon="🎓"
          title="Scolarité"
          value="Active"
          description="Module opérationnel"
        />
      </div>

      {/* ======================================================
          TYPES DOCUMENTS
      ====================================================== */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Types de documents
            </h2>

            <p style={styles.sectionSubtitle}>
              Choisissez le document que vous
              souhaitez préparer.
            </p>
          </div>
        </div>

        <div style={styles.documentTypesGrid}>
          {TYPES_DOCUMENTS.map(
            (type) => (
              <button
                key={type.id}
                type="button"
                onClick={() => {
                  changerTypeDocument(
                    type.id,
                  )

                  setShowForm(true)
                }}
                style={{
                  ...styles.documentTypeCard,
                  borderTop:
                    `4px solid ${type.couleur}`,
                }}
              >
                <div
                  style={{
                    ...styles.documentTypeIcon,
                    background:
                      `${type.couleur}15`,
                  }}
                >
                  {type.icon}
                </div>

                <strong>
                  {type.nom}
                </strong>

                <span>
                  {type.description}
                </span>

                <small>
                  Créer →
                </small>
              </button>
            ),
          )}
        </div>
      </section>

      {/* ======================================================
          RECHERCHE ELEVE
      ====================================================== */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              👨‍🎓 Sélectionner un élève
            </h2>

            <p style={styles.sectionSubtitle}>
              Recherchez un élève pour préparer
              son document.
            </p>
          </div>
        </div>

        <div style={styles.searchBox}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            value={rechercheEleve}
            onChange={(event) =>
              setRechercheEleve(
                event.target.value,
              )
            }
            placeholder="Rechercher par nom ou matricule..."
            style={styles.searchInput}
          />
        </div>

        {rechercheEleve && (
          <div style={styles.studentsList}>
            {elevesFiltres.length === 0 ? (
              <div style={styles.empty}>
                Aucun élève trouvé.
              </div>
            ) : (
              elevesFiltres.map(
                (eleve) => (
                  <button
                    key={eleve.id}
                    type="button"
                    onClick={() =>
                      selectionnerEleve(
                        eleve,
                      )
                    }
                    style={
                      styles.studentCard
                    }
                  >
                    <div
                      style={
                        styles.studentAvatar
                      }
                    >
                      {eleve.nom
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div
                      style={
                        styles.studentInfo
                      }
                    >
                      <strong>
                        {nomCompletEleve(
                          eleve,
                        )}
                      </strong>

                      <span>
                        Matricule :{" "}
                        {eleve.matricule ||
                          "Non défini"}
                      </span>

                      <span>
                        {nomClasse(
                          eleve.classe_id,
                        )}
                      </span>
                    </div>

                    <span
                      style={
                        styles.studentArrow
                      }
                    >
                      →
                    </span>
                  </button>
                ),
              )
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          ELEVE SELECTIONNE
      ====================================================== */}

      {eleveSelectionne && (
        <section style={styles.selectedStudent}>
          <div style={styles.selectedAvatar}>
            {eleveSelectionne.nom
              .charAt(0)
              .toUpperCase()}
          </div>

          <div style={styles.selectedInfo}>
            <span>
              Élève sélectionné
            </span>

            <strong>
              {nomCompletEleve(
                eleveSelectionne,
              )}
            </strong>

            <small>
              Matricule :{" "}
              {eleveSelectionne.matricule ||
                "Non défini"}
              {" • "}
              {nomClasse(
                eleveSelectionne.classe_id,
              )}
            </small>
          </div>

          <button
            type="button"
            onClick={() =>
              setEleveSelectionne(null)
            }
            style={styles.changeButton}
          >
            Changer
          </button>
        </section>
      )}

      {/* ======================================================
          FORMULAIRE
      ====================================================== */}

      {showForm && (
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                📝 Préparer le document
              </h2>

              <p style={styles.sectionSubtitle}>
                Remplissez les informations avant
                la prévisualisation.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowForm(false)
              }
              style={styles.closeFormButton}
            >
              Fermer
            </button>
          </div>

          <div style={styles.formGrid}>
            {/* TYPE */}

            <div style={styles.field}>
              <label style={styles.label}>
                Type de document
              </label>

              <select
                value={form.typeDocument}
                onChange={(event) =>
                  changerTypeDocument(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                {TYPES_DOCUMENTS.map(
                  (type) => (
                    <option
                      key={type.id}
                      value={type.id}
                    >
                      {type.icon}{" "}
                      {type.nom}
                    </option>
                  ),
                )}
              </select>
            </div>

            {/* NUMERO */}

            <div style={styles.field}>
              <label style={styles.label}>
                Numéro du document
              </label>

              <div
                style={
                  styles.numberContainer
                }
              >
                <input
                  value={numeroDocument}
                  onChange={(event) =>
                    setNumeroDocument(
                      event.target.value,
                    )
                  }
                  style={
                    styles.numberInput
                  }
                />

                <button
                  type="button"
                  onClick={() =>
                    setNumeroDocument(
                      genererNumeroDocument(
                        form.typeDocument,
                      ),
                    )
                  }
                  style={
                    styles.generateButton
                  }
                >
                  🔄
                </button>
              </div>
            </div>

            {/* OBJET */}

            <div style={styles.field}>
              <label style={styles.label}>
                Objet du document *
              </label>

              <input
                value={form.objet}
                onChange={(event) =>
                  setForm({
                    ...form,
                    objet:
                      event.target.value,
                  })
                }
                style={styles.input}
                placeholder="Objet du document"
              />
            </div>

            {/* DATE */}

            <div style={styles.field}>
              <label style={styles.label}>
                Date du document
              </label>

              <input
                type="date"
                value={
                  form.dateDocument
                }
                onChange={(event) =>
                  setForm({
                    ...form,
                    dateDocument:
                      event.target.value,
                  })
                }
                style={styles.input}
              />
            </div>

            {/* LIEU */}

            <div style={styles.field}>
              <label style={styles.label}>
                Lieu d'établissement
              </label>

              <input
                value={form.lieu}
                onChange={(event) =>
                  setForm({
                    ...form,
                    lieu:
                      event.target.value,
                  })
                }
                style={styles.input}
                placeholder="Ex. Likasi"
              />
            </div>

            {/* OBSERVATION */}

            <div style={styles.fieldFull}>
              <label style={styles.label}>
                Observation
              </label>

              <textarea
                value={
                  form.observation
                }
                onChange={(event) =>
                  setForm({
                    ...form,
                    observation:
                      event.target.value,
                  })
                }
                rows={4}
                style={{
                  ...styles.input,
                  resize: "vertical",
                }}
                placeholder="Observation éventuelle..."
              />
            </div>
          </div>

          {/* ELEVE */}

          {eleveSelectionne ? (
            <div style={styles.formStudent}>
              <div
                style={
                  styles.formStudentIcon
                }
              >
                👨‍🎓
              </div>

              <div>
                <strong>
                  {nomCompletEleve(
                    eleveSelectionne,
                  )}
                </strong>

                <span>
                  Matricule :{" "}
                  {eleveSelectionne.matricule ||
                    "Non défini"}
                  {" • "}
                  {nomClasse(
                    eleveSelectionne.classe_id,
                  )}
                </span>
              </div>
            </div>
          ) : (
            <div style={styles.warningBox}>
              ⚠️ Veuillez sélectionner un élève
              avant de générer le document.
            </div>
          )}

          {/* ACTIONS */}

          <div style={styles.formActions}>
            <button
              type="button"
              onClick={
                previsualiserDocument
              }
              style={styles.previewButton}
            >
              👁️ Prévisualiser
            </button>

            <button
              type="button"
              onClick={
                imprimerDocument
              }
              style={styles.printButton}
            >
              🖨️ Imprimer
            </button>
          </div>
        </section>
      )}

      {/* ======================================================
          PREVISUALISATION
      ====================================================== */}

      {showPreview &&
        eleveSelectionne && (
          <section style={styles.previewSection}>
            <div style={styles.previewHeader}>
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  👁️ Prévisualisation
                </h2>

                <p
                  style={
                    styles.sectionSubtitle
                  }
                >
                  Voici un aperçu du document.
                </p>
              </div>

              <div
                style={
                  styles.previewActions
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setShowPreview(false)
                  }
                  style={
                    styles.secondaryButton
                  }
                >
                  Fermer
                </button>

                <button
                  type="button"
                  onClick={
                    imprimerDocument
                  }
                  style={
                    styles.printButton
                  }
                >
                  🖨️ Imprimer
                </button>
              </div>
            </div>

            <DocumentPreview
              eleve={
                eleveSelectionne
              }
              classe={nomClasse(
                eleveSelectionne.classe_id,
              )}
              form={form}
              numero={
                numeroDocument
              }
              type={
                documentActuel
              }
            />
          </section>
        )}
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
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
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statTitle}>
          {title}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div
          style={
            styles.statDescription
          }
        >
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// PREVISUALISATION DOCUMENT
// ============================================================

function DocumentPreview({
  eleve,
  classe,
  form,
  numero,
  type,
}: {
  eleve: Eleve
  classe: string
  form: DocumentForm
  numero: string
  type: TypeDocument
}) {
  return (
    <div style={styles.paper}>
      {/* ENTETE */}

      <div style={styles.paperHeader}>
        <div style={styles.logoPlaceholder}>
          🏫
        </div>

        <div style={styles.schoolHeader}>
          <div
            style={
              styles.republicTitle
            }
          >
            RÉPUBLIQUE DÉMOCRATIQUE
            DU CONGO
          </div>

          <h2>
            ÉTABLISSEMENT SCOLAIRE
          </h2>

          <div>
            Direction Générale
          </div>

          <div>
            Gestion École — JM GESTION
          </div>
        </div>

        <div
          style={
            styles.documentNumber
          }
        >
          N° {numero}
        </div>
      </div>

      <div style={styles.paperLine} />

      {/* TITRE */}

      <h1 style={styles.paperTitle}>
        {type.nom.toUpperCase()}
      </h1>

      {/* CONTENU */}

      <div style={styles.paperContent}>
        <p>
          Nous soussigné(e), Direction de
          l'établissement, certifions par la
          présente que :
        </p>

        <div
          style={
            styles.studentIdentity
          }
        >
          <div>
            <span>
              Nom complet
            </span>

            <strong>
              {nomCompletEleve(
                eleve,
              ).toUpperCase()}
            </strong>
          </div>

          <div>
            <span>
              Matricule
            </span>

            <strong>
              {eleve.matricule ||
                "Non défini"}
            </strong>
          </div>

          <div>
            <span>
              Classe
            </span>

            <strong>
              {classe}
            </strong>
          </div>

          {eleve.date_naissance && (
            <div>
              <span>
                Date de naissance
              </span>

              <strong>
                {formaterDate(
                  eleve.date_naissance,
                )}
              </strong>
            </div>
          )}

          {eleve.lieu_naissance && (
            <div>
              <span>
                Lieu de naissance
              </span>

              <strong>
                {
                  eleve.lieu_naissance
                }
              </strong>
            </div>
          )}
        </div>

        <p style={styles.documentParagraph}>
          L'intéressé(e) est régulièrement
          inscrit(e) et/ou concerné(e) par
          le présent document pour l'année
          scolaire en cours.
        </p>

        <p style={styles.documentParagraph}>
          <strong>
            Objet :
          </strong>{" "}
          {form.objet}
        </p>

        {form.observation && (
          <p style={styles.documentParagraph}>
            <strong>
              Observation :
            </strong>{" "}
            {form.observation}
          </p>
        )}

        <p style={styles.documentParagraph}>
          Le présent document est délivré à
          l'intéressé(e) pour servir et valoir
          ce que de droit.
        </p>
      </div>

      {/* DATE */}

      <div style={styles.paperDate}>
        Fait à{" "}
        {form.lieu ||
          "........................"}
        , le{" "}
        {formaterDateLongue(
          form.dateDocument,
        )}
      </div>

      {/* SIGNATURES */}

      <div style={styles.signatures}>
        <div>
          <strong>
            Le Responsable scolaire
          </strong>

          <div
            style={
              styles.signatureSpace
            }
          />

          <span>
            Signature et cachet
          </span>
        </div>

        <div>
          <strong>
            La Direction
          </strong>

          <div
            style={
              styles.signatureSpace
            }
          />

          <span>
            Signature et cachet
          </span>
        </div>
      </div>

      {/* FOOTER */}

      <div style={styles.paperFooter}>
        Document N° {numero} — Document
        généré par JM GESTION
      </div>
    </div>
  )
}

// ============================================================
// CONTENU POUR IMPRESSION
// ============================================================

function creerContenuImpression({
  eleve,
  classe,
  document,
  numero,
  type,
  date,
}: {
  eleve: Eleve
  classe: string
  document: DocumentForm
  numero: string
  type: TypeDocument
  date: string
}) {
  const nom =
    nomCompletEleve(eleve)

  return `
<!DOCTYPE html>

<html lang="fr">

<head>

<meta charset="UTF-8" />

<title>${type.nom} - ${nom}</title>

<style>

@page {
  size: A4;
  margin: 18mm;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: white;
  color: #111827;
  font-family: Arial, Helvetica, sans-serif;
}

.document {
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.logo {
  width: 75px;
  height: 75px;
  border: 2px solid #1e3a8a;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
}

.school {
  flex: 1;
  text-align: center;
}

.school .republic {
  font-size: 12px;
  font-weight: bold;
}

.school h2 {
  margin: 6px 0;
  font-size: 19px;
}

.school div {
  font-size: 11px;
  color: #475569;
}

.numero {
  font-size: 11px;
  font-weight: bold;
}

.line {
  height: 2px;
  background: #1e3a8a;
  margin: 15px 0;
}

.title {
  text-align: center;
  font-size: 22px;
  margin: 28px 0;
  text-decoration: underline;
}

.content {
  font-size: 14px;
  line-height: 1.8;
}

.identity {
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 18px;
  margin: 20px 0;
  background: #f8fafc;
}

.identity-row {
  display: flex;
  margin-bottom: 10px;
}

.identity-row:last-child {
  margin-bottom: 0;
}

.identity-label {
  width: 190px;
  font-weight: bold;
}

.identity-value {
  flex: 1;
}

.date {
  margin-top: 35px;
  text-align: right;
  font-size: 13px;
}

.signatures {
  display: flex;
  justify-content: space-between;
  margin-top: 70px;
  text-align: center;
}

.signature {
  width: 220px;
}

.signature-space {
  height: 65px;
}

.footer {
  margin-top: 60px;
  padding-top: 10px;
  border-top: 1px solid #cbd5e1;
  text-align: center;
  font-size: 9px;
  color: #64748b;
}

</style>

</head>

<body>

<div class="document">

  <div class="header">

    <div class="logo">
      🏫
    </div>

    <div class="school">

      <div class="republic">
        RÉPUBLIQUE DÉMOCRATIQUE DU CONGO
      </div>

      <h2>
        ÉTABLISSEMENT SCOLAIRE
      </h2>

      <div>
        Direction Générale
      </div>

      <div>
        Gestion École — JM GESTION
      </div>

    </div>

    <div class="numero">
      N° ${numero}
    </div>

  </div>

  <div class="line"></div>

  <h1 class="title">
    ${type.nom.toUpperCase()}
  </h1>

  <div class="content">

    <p>
      Nous soussigné(e), Direction de
      l'établissement, certifions par la
      présente que :
    </p>

    <div class="identity">

      <div class="identity-row">

        <div class="identity-label">
          Nom complet :
        </div>

        <div class="identity-value">
          <strong>
            ${nom.toUpperCase()}
          </strong>
        </div>

      </div>

      <div class="identity-row">

        <div class="identity-label">
          Matricule :
        </div>

        <div class="identity-value">
          ${
            eleve.matricule ||
            "Non défini"
          }
        </div>

      </div>

      <div class="identity-row">

        <div class="identity-label">
          Classe :
        </div>

        <div class="identity-value">
          ${classe}
        </div>

      </div>

      ${
        eleve.date_naissance
          ? `
      <div class="identity-row">

        <div class="identity-label">
          Date de naissance :
        </div>

        <div class="identity-value">
          ${formaterDate(
            eleve.date_naissance,
          )}
        </div>

      </div>
      `
          : ""
      }

      ${
        eleve.lieu_naissance
          ? `
      <div class="identity-row">

        <div class="identity-label">
          Lieu de naissance :
        </div>

        <div class="identity-value">
          ${eleve.lieu_naissance}
        </div>

      </div>
      `
          : ""
      }

    </div>

    <p>
      L'intéressé(e) est régulièrement
      inscrit(e) et/ou concerné(e) par
      le présent document pour l'année
      scolaire en cours.
    </p>

    <p>
      <strong>
        Objet :
      </strong>
      ${document.objet}
    </p>

    ${
      document.observation
        ? `
    <p>
      <strong>
        Observation :
      </strong>
      ${document.observation}
    </p>
    `
        : ""
    }

    <p>
      Le présent document est délivré à
      l'intéressé(e) pour servir et valoir
      ce que de droit.
    </p>

  </div>

  <div class="date">

    Fait à
    ${
      document.lieu ||
      "........................"
    },
    le ${date}

  </div>

  <div class="signatures">

    <div class="signature">

      <strong>
        Le Responsable scolaire
      </strong>

      <div class="signature-space"></div>

      Signature et cachet

    </div>

    <div class="signature">

      <strong>
        La Direction
      </strong>

      <div class="signature-space"></div>

      Signature et cachet

    </div>

  </div>

  <div class="footer">

    Document N° ${numero}
    —
    Document généré par JM GESTION

  </div>

</div>

<script>

window.onload = function() {
  setTimeout(function() {
    window.print();
  }, 500);
};

</script>

</body>

</html>
`
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  React.CSSProperties
> = {
  page: {
    minHeight: "100%",
    padding: 24,
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.06)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },

  backButton: {
    border: "1px solid #dbe3ec",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
  },

  breadcrumb: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 4,
  },

  title: {
    margin: 0,
    fontSize: 27,
    fontWeight: 850,
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    marginBottom: 18,
    borderRadius: 12,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    padding: 18,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 16,
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 46,
    height: 46,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    borderRadius: 12,
    fontSize: 22,
  },

  statTitle: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
  },

  statValue: {
    marginTop: 3,
    fontSize: 20,
    fontWeight: 850,
  },

  statDescription: {
    marginTop: 2,
    color: "#94a3b8",
    fontSize: 11,
  },

  section: {
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 17,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 850,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  documentTypesGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },

  documentTypeCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    padding: 15,
    background: "#ffffff",
    borderRight: "1px solid #e2e8f0",
    borderBottom: "1px solid #e2e8f0",
    borderLeft: "1px solid #e2e8f0",
    borderRadius: 13,
    cursor: "pointer",
    textAlign: "left",
  },

  documentTypeIcon: {
    width: 45,
    height: 45,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    fontSize: 23,
  },

  searchBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    borderRadius: 12,
    padding: "0 13px",
  },

  searchIcon: {
    fontSize: 18,
  },

  searchInput: {
    flex: 1,
    border: "none",
    outline: "none",
    padding: "13px 0",
    fontSize: 14,
    background: "transparent",
  },

  studentsList: {
    display: "grid",
    gap: 8,
    marginTop: 12,
  },

  studentCard: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    padding: 12,
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    borderRadius: 12,
    cursor: "pointer",
    textAlign: "left",
  },

  studentAvatar: {
    width: 43,
    height: 43,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#dbeafe",
    color: "#1d4ed8",
    fontWeight: 850,
    fontSize: 17,
  },

  studentInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    flex: 1,
  },

  studentArrow: {
    fontSize: 20,
    color: "#64748b",
  },

  empty: {
    padding: 25,
    textAlign: "center",
    color: "#64748b",
  },

  selectedStudent: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    padding: 16,
    marginBottom: 20,
    background:
      "linear-gradient(135deg, #eff6ff, #ffffff)",
    border: "1px solid #bfdbfe",
    borderRadius: 15,
  },

  selectedAvatar: {
    width: 50,
    height: 50,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 850,
    fontSize: 19,
  },

  selectedInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    flex: 1,
  },

  changeButton: {
    border: "1px solid #bfdbfe",
    background: "#ffffff",
    color: "#1d4ed8",
    padding: "9px 13px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },

  closeFormButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    padding: "8px 12px",
    borderRadius: 9,
    cursor: "pointer",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 15,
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
    gridColumn: "1 / -1",
  },

  label: {
    fontSize: 13,
    color: "#334155",
    fontWeight: 800,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#172033",
    borderRadius: 10,
    padding: "11px 12px",
    fontSize: 14,
    outline: "none",
  },

  numberContainer: {
    display: "flex",
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    overflow: "hidden",
  },

  numberInput: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    padding: "11px 12px",
    fontSize: 14,
  },

  generateButton: {
    width: 45,
    border: "none",
    borderLeft: "1px solid #e2e8f0",
    background: "#f8fafc",
    cursor: "pointer",
  },

  formStudent: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
    padding: 14,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
  },

  formStudentIcon: {
    width: 42,
    height: 42,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    background: "#dbeafe",
    fontSize: 20,
  },

  warningBox: {
    marginTop: 20,
    padding: 13,
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    borderRadius: 11,
  },

  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
  },

  previewButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "12px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  printButton: {
    border: "none",
    background: "#16a34a",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  previewSection: {
    padding: 20,
    marginBottom: 20,
    background: "#e2e8f0",
    borderRadius: 18,
  },

  previewHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 20,
  },

  previewActions: {
    display: "flex",
    gap: 9,
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },

  paper: {
    width: "100%",
    maxWidth: 850,
    minHeight: 1050,
    margin: "0 auto",
    padding: 55,
    boxSizing: "border-box",
    background: "#ffffff",
    boxShadow:
      "0 15px 40px rgba(15, 23, 42, 0.15)",
    color: "#111827",
  },

  paperHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
  },

  logoPlaceholder: {
    width: 70,
    height: 70,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid #1e3a8a",
    borderRadius: "50%",
    fontSize: 30,
  },

  schoolHeader: {
    flex: 1,
    textAlign: "center",
    lineHeight: 1.5,
  },

  republicTitle: {
    fontSize: 11,
    fontWeight: 850,
  },

  documentNumber: {
    fontSize: 11,
    fontWeight: 800,
  },

  paperLine: {
    height: 2,
    margin: "15px 0",
    background: "#1e3a8a",
  },

  paperTitle: {
    textAlign: "center",
    fontSize: 22,
    margin: "35px 0",
    textDecoration: "underline",
  },

  paperContent: {
    fontSize: 14,
    lineHeight: 1.8,
  },

  studentIdentity: {
    display: "grid",
    gap: 10,
    padding: 18,
    margin: "20px 0",
    background: "#f8fafc",
    border: "1px solid #cbd5e1",
    borderRadius: 9,
  },

  documentParagraph: {
    margin: "17px 0",
  },

  paperDate: {
    marginTop: 35,
    textAlign: "right",
    fontSize: 13,
  },

  signatures: {
    display: "flex",
    justifyContent: "space-between",
    gap: 50,
    marginTop: 75,
    textAlign: "center",
  },

  signatureSpace: {
    height: 65,
  },

  paperFooter: {
    marginTop: 60,
    paddingTop: 10,
    borderTop: "1px solid #cbd5e1",
    textAlign: "center",
    color: "#64748b",
    fontSize: 9,
  },

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  },

  loadingIcon: {
    fontSize: 50,
    marginBottom: 10,
  },
}