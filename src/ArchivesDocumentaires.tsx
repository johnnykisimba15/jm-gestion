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
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
}

type ArchiveDocument = {
  id: string
  establishment_id: string
  eleve_id: string | null
  classe_id: string | null
  numero_document: string
  type_document: string
  objet: string
  date_document: string
  lieu: string | null
  observation: string | null
  created_at: string
}

type ArchiveForm = {
  eleveId: string
  classeId: string
  numeroDocument: string
  typeDocument: string
  objet: string
  dateDocument: string
  lieu: string
  observation: string
}

// ============================================================
// TYPES DE DOCUMENTS
// ============================================================

const TYPES_DOCUMENTS = [
  {
    id: "certificat-scolarite",
    nom: "Certificat de scolarité",
    icon: "🎓",
  },
  {
    id: "attestation-frequentation",
    nom: "Attestation de fréquentation",
    icon: "📚",
  },
  {
    id: "attestation-reussite",
    nom: "Attestation de réussite",
    icon: "🏆",
  },
  {
    id: "releve-notes",
    nom: "Relevé de notes",
    icon: "📊",
  },
  {
    id: "recu-scolaire",
    nom: "Reçu scolaire",
    icon: "🧾",
  },
  {
    id: "carte-scolaire",
    nom: "Carte scolaire",
    icon: "🪪",
  },
  {
    id: "attestation-personnalisee",
    nom: "Document personnalisé",
    icon: "📄",
  },
]

// ============================================================
// HELPERS
// ============================================================

function obtenirDateAujourdhui() {
  const date = new Date()

  const annee = date.getFullYear()

  const mois = String(
    date.getMonth() + 1,
  ).padStart(2, "0")

  const jour = String(
    date.getDate(),
  ).padStart(2, "0")

  return `${annee}-${mois}-${jour}`
}

function genererNumeroDocument(
  typeDocument: string,
) {
  const type =
    TYPES_DOCUMENTS.find(
      (item) =>
        item.id === typeDocument,
    )

  const prefixe =
    type?.nom
      .split(" ")
      .map((mot) =>
        mot.charAt(0).toUpperCase(),
      )
      .join("") || "DOC"

  const annee =
    new Date().getFullYear()

  const nombre =
    Math.floor(
      1000 + Math.random() * 9000,
    )

  return `${prefixe}-${annee}-${nombre}`
}

function nomCompletEleve(
  eleve: Eleve | undefined,
) {
  if (!eleve) {
    return "Élève inconnu"
  }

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

  const valeur = new Date(date)

  if (
    Number.isNaN(
      valeur.getTime(),
    )
  ) {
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

  if (
    Number.isNaN(
      valeur.getTime(),
    )
  ) {
    return date
  }

  return valeur.toLocaleDateString(
    "fr-FR",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function ArchivesDocumentaires({
  establishmentId,
  onBack,
}: Props) {
  const [archives, setArchives] =
    useState<ArchiveDocument[]>([])

  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  const [success, setSuccess] =
    useState("")

  const [recherche, setRecherche] =
    useState("")

  const [filtreType, setFiltreType] =
    useState("tous")

  const [filtrePeriode, setFiltrePeriode] =
    useState("toutes")

  const [showForm, setShowForm] =
    useState(false)

  const [showDetails, setShowDetails] =
    useState(false)

  const [archiveSelectionnee, setArchiveSelectionnee] =
    useState<ArchiveDocument | null>(null)

  const [form, setForm] =
    useState<ArchiveForm>({
      eleveId: "",
      classeId: "",
      numeroDocument:
        genererNumeroDocument(
          "certificat-scolarite",
        ),
      typeDocument:
        "certificat-scolarite",
      objet:
        "Certificat de scolarité",
      dateDocument:
        obtenirDateAujourdhui(),
      lieu: "",
      observation: "",
    })

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")

      const [
        archivesResponse,
        elevesResponse,
        classesResponse,
      ] = await Promise.all([
        supabase
          .from(
            "archives_documentaires",
          )
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order(
            "date_document",
            {
              ascending: false,
            },
          )
          .order(
            "created_at",
            {
              ascending: false,
            },
          ),

        supabase
          .from("eleves")
          .select(
            `
              id,
              nom,
              postnom,
              prenom,
              matricule,
              classe_id
            `,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom"),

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
          .order("nom"),
      ])

      if (archivesResponse.error) {
        throw archivesResponse.error
      }

      if (elevesResponse.error) {
        throw elevesResponse.error
      }

      if (classesResponse.error) {
        throw classesResponse.error
      }

      setArchives(
        (archivesResponse.data ||
          []) as ArchiveDocument[],
      )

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
          "Impossible de charger les archives.",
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
  // HELPERS AFFICHAGE
  // ==========================================================

  function trouverEleve(
    id: string | null,
  ) {
    if (!id) {
      return undefined
    }

    return eleves.find(
      (eleve) =>
        eleve.id === id,
    )
  }

  function trouverClasse(
    id: string | null,
  ) {
    if (!id) {
      return undefined
    }

    return classes.find(
      (classe) =>
        classe.id === id,
    )
  }

  function nomClasse(
    classeId: string | null,
  ) {
    const classe =
      trouverClasse(classeId)

    if (!classe) {
      return "Classe non définie"
    }

    if (classe.niveau) {
      return `${classe.niveau} — ${classe.nom}`
    }

    return classe.nom
  }

  function nomType(
    typeId: string,
  ) {
    const type =
      TYPES_DOCUMENTS.find(
        (item) =>
          item.id === typeId,
      )

    return (
      type?.nom ||
      typeId
    )
  }

  function iconType(
    typeId: string,
  ) {
    const type =
      TYPES_DOCUMENTS.find(
        (item) =>
          item.id === typeId,
      )

    return type?.icon || "📄"
  }

  // ==========================================================
  // NOUVEAU DOCUMENT
  // ==========================================================

  function nouveauDocument() {
    setForm({
      eleveId: "",
      classeId: "",
      numeroDocument:
        genererNumeroDocument(
          "certificat-scolarite",
        ),
      typeDocument:
        "certificat-scolarite",
      objet:
        "Certificat de scolarité",
      dateDocument:
        obtenirDateAujourdhui(),
      lieu: "",
      observation: "",
    })

    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // CHANGEMENT TYPE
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
      numeroDocument:
        genererNumeroDocument(
          typeId,
        ),
    }))
  }

  // ==========================================================
  // CHANGEMENT ELEVE
  // ==========================================================

  function changerEleve(
    eleveId: string,
  ) {
    const eleve =
      eleves.find(
        (item) =>
          item.id === eleveId,
      )

    setForm((ancien) => ({
      ...ancien,
      eleveId,
      classeId:
        eleve?.classe_id ||
        "",
    }))
  }

  // ==========================================================
  // ENREGISTRER ARCHIVE
  // ==========================================================

  async function enregistrerArchive() {
    try {
      setError("")
      setSuccess("")

      if (!form.eleveId) {
        setError(
          "Veuillez sélectionner un élève.",
        )

        return
      }

      if (!form.typeDocument) {
        setError(
          "Veuillez sélectionner le type de document.",
        )

        return
      }

      if (!form.objet.trim()) {
        setError(
          "Veuillez renseigner l'objet du document.",
        )

        return
      }

      if (!form.dateDocument) {
        setError(
          "Veuillez renseigner la date du document.",
        )

        return
      }

      setSaving(true)

      const { error: insertError } =
        await supabase
          .from(
            "archives_documentaires",
          )
          .insert({
            establishment_id:
              establishmentId,

            eleve_id:
              form.eleveId,

            classe_id:
              form.classeId ||
              null,

            numero_document:
              form.numeroDocument.trim(),

            type_document:
              form.typeDocument,

            objet:
              form.objet.trim(),

            date_document:
              form.dateDocument,

            lieu:
              form.lieu.trim() ||
              null,

            observation:
              form.observation.trim() ||
              null,
          })

      if (insertError) {
        throw insertError
      }

      setSuccess(
        "Le document a été archivé avec succès.",
      )

      setShowForm(false)

      await chargerDonnees()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible d'archiver le document.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function supprimerArchive(
    archive: ArchiveDocument,
  ) {
    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer l'archive "${archive.numero_document}" ?`,
      )

    if (!confirmation) {
      return
    }

    try {
      setError("")
      setSuccess("")

      const { error } =
        await supabase
          .from(
            "archives_documentaires",
          )
          .delete()
          .eq(
            "id",
            archive.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (error) {
        throw error
      }

      setSuccess(
        "Archive supprimée avec succès.",
      )

      if (
        archiveSelectionnee?.id ===
        archive.id
      ) {
        setArchiveSelectionnee(null)
        setShowDetails(false)
      }

      await chargerDonnees()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de supprimer l'archive.",
      )
    }
  }

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const archivesFiltrees =
    useMemo(() => {
      const rechercheNormalisee =
        recherche
          .trim()
          .toLowerCase()

      const maintenant =
        new Date()

      return archives.filter(
        (archive) => {
          const eleve =
            trouverEleve(
              archive.eleve_id,
            )

          const nomEleve =
            nomCompletEleve(
              eleve,
            ).toLowerCase()

          const matricule =
            (
              eleve?.matricule ||
              ""
            ).toLowerCase()

          const type =
            nomType(
              archive.type_document,
            ).toLowerCase()

          const objet =
            archive.objet.toLowerCase()

          const numero =
            archive.numero_document.toLowerCase()

          const correspondRecherche =
            !rechercheNormalisee ||
            nomEleve.includes(
              rechercheNormalisee,
            ) ||
            matricule.includes(
              rechercheNormalisee,
            ) ||
            type.includes(
              rechercheNormalisee,
            ) ||
            objet.includes(
              rechercheNormalisee,
            ) ||
            numero.includes(
              rechercheNormalisee,
            )

          const correspondType =
            filtreType === "tous" ||
            archive.type_document ===
              filtreType

          let correspondPeriode =
            true

          if (
            filtrePeriode !==
            "toutes"
          ) {
            const dateArchive =
              new Date(
                `${archive.date_document}T00:00:00`,
              )

            if (
              filtrePeriode ===
              "mois"
            ) {
              correspondPeriode =
                dateArchive.getMonth() ===
                  maintenant.getMonth() &&
                dateArchive.getFullYear() ===
                  maintenant.getFullYear()
            }

            if (
              filtrePeriode ===
              "annee"
            ) {
              correspondPeriode =
                dateArchive.getFullYear() ===
                maintenant.getFullYear()
            }
          }

          return (
            correspondRecherche &&
            correspondType &&
            correspondPeriode
          )
        },
      )
    }, [
      archives,
      recherche,
      filtreType,
      filtrePeriode,
      eleves,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques =
    useMemo(() => {
      const aujourdHui =
        new Date()

      const mois =
        aujourdHui.getMonth()

      const annee =
        aujourdHui.getFullYear()

      const documentsMois =
        archives.filter(
          (archive) => {
            const date =
              new Date(
                `${archive.date_document}T00:00:00`,
              )

            return (
              date.getMonth() ===
                mois &&
              date.getFullYear() ===
                annee
            )
          },
        ).length

      const documentsAnnee =
        archives.filter(
          (archive) => {
            const date =
              new Date(
                `${archive.date_document}T00:00:00`,
              )

            return (
              date.getFullYear() ===
              annee
            )
          },
        ).length

      const typesUtilises =
        new Set(
          archives.map(
            (archive) =>
              archive.type_document,
          ),
        ).size

      return {
        total: archives.length,
        mois: documentsMois,
        annee: documentsAnnee,
        types: typesUtilises,
      }
    }, [archives])

  // ==========================================================
  // DETAILS
  // ==========================================================

  function ouvrirDetails(
    archive: ArchiveDocument,
  ) {
    setArchiveSelectionnee(
      archive,
    )

    setShowDetails(true)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerArchive(
    archive: ArchiveDocument,
    mode: "imprimer" | "pdf" = "imprimer",
  ) {
    const eleve = trouverEleve(archive.eleve_id)

    if (!eleve) {
      setError("L'élève associé à cette archive est introuvable.")
      return
    }

    const classe = nomClasse(archive.classe_id || eleve.classe_id)
    const contenu = creerContenuImpression({
      archive,
      eleve,
      classe,
      type: nomType(archive.type_document),
      icon: iconType(archive.type_document),
    })

    const fenetre = window.open("", "_blank", "width=1000,height=900")

    if (!fenetre) {
      setError("La fenêtre a été bloquée. Autorisez les fenêtres contextuelles pour JM GESTION puis réessayez.")
      return
    }

    fenetre.document.open()
    fenetre.document.write(contenu)
    fenetre.document.close()
    fenetre.focus()

    if (mode === "pdf") {
      setSuccess("Dans la fenêtre qui vient de s'ouvrir, choisissez « Enregistrer au format PDF » comme destination, puis cliquez sur Enregistrer.")
    } else {
      setSuccess("Document prêt à imprimer. Vérifiez le format du papier et l'aperçu avant de confirmer.")
    }

    window.setTimeout(() => {
      try {
        fenetre.focus()
        fenetre.print()
      } catch (e) {
        console.error("Ouverture de l'impression impossible :", e)
      }
    }, 700)
  }

  // ==========================================================
  // IMPRESSION LISTE
  // ==========================================================

  function imprimerListe() {
    const lignes =
      archivesFiltrees
        .map((archive) => {
          const eleve =
            trouverEleve(
              archive.eleve_id,
            )

          return `
            <tr>
              <td>${archive.numero_document}</td>
              <td>${nomType(
                archive.type_document,
              )}</td>
              <td>${nomCompletEleve(
                eleve,
              )}</td>
              <td>${nomClasse(
                archive.classe_id ||
                  eleve?.classe_id ||
                  null,
              )}</td>
              <td>${formaterDate(
                archive.date_document,
              )}</td>
              <td>${archive.objet}</td>
            </tr>
          `
        })
        .join("")

    const contenu = `
      <!DOCTYPE html>

      <html lang="fr">

      <head>

        <meta charset="UTF-8">

        <title>Archives documentaires</title>

        <style>

          @page {
            size: A4 landscape;
            margin: 12mm;
          }

          body {
            font-family: Arial, sans-serif;
            color: #111827;
          }

          h1 {
            text-align: center;
            margin-bottom: 5px;
          }

          .date {
            text-align: center;
            color: #64748b;
            margin-bottom: 20px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th,
          td {
            border: 1px solid #cbd5e1;
            padding: 8px;
            font-size: 11px;
          }

          th {
            background: #eff6ff;
            font-weight: bold;
          }

        </style>

      </head>

      <body>

        <h1>
          🗄️ ARCHIVES DOCUMENTAIRES
        </h1>

        <div class="date">
          Gestion École — JM GESTION
          <br>
          Impression du ${formaterDate(
            obtenirDateAujourdhui(),
          )}
        </div>

        <table>

          <thead>

            <tr>
              <th>Numéro</th>
              <th>Type</th>
              <th>Élève</th>
              <th>Classe</th>
              <th>Date</th>
              <th>Objet</th>
            </tr>

          </thead>

          <tbody>
            ${lignes}
          </tbody>

        </table>

      </body>

      </html>
    `

    const fenetre =
      window.open(
        "",
        "_blank",
        "width=1200,height=900",
      )

    if (!fenetre) {
      setError(
        "La fenêtre d'impression a été bloquée.",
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
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div
            style={
              styles.loadingIcon
            }
          >
            🗄️
          </div>

          <h2>
            Chargement des archives...
          </h2>

          <p>
            Préparation des archives
            documentaires.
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

      {/* ====================================================
          HEADER
      ==================================================== */}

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

            <div
              style={
                styles.breadcrumb
              }
            >
              Gestion École / Direction
            </div>

            <h1 style={styles.title}>
              🗄️ Archives documentaires
            </h1>

            <p
              style={
                styles.subtitle
              }
            >
              Conservez, recherchez et
              réimprimez les documents scolaires.
            </p>

          </div>

        </div>

        <div
          style={
            styles.headerActions
          }
        >

          <button
            type="button"
            onClick={imprimerListe}
            style={styles.secondaryButton}
            title="Imprimer la liste des documents filtrés"
          >
            🖨️ Imprimer la liste
          </button>

          <button
            type="button"
            onClick={() => {
              setSuccess("Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF » pour télécharger la liste.")
              imprimerListe()
            }}
            style={styles.downloadButton}
            title="Enregistrer la liste filtrée en PDF"
          >
            ⬇️ Télécharger PDF
          </button>

          <button
            type="button"
            onClick={
              nouveauDocument
            }
            style={
              styles.primaryButton
            }
          >
            ＋ Archiver un document
          </button>

        </div>

      </header>

      {/* ====================================================
          MESSAGES
      ==================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>

          <div>
            <strong>
              Attention
            </strong>

            <div>
              {error}
            </div>
          </div>
        </div>
      )}

      {success && (
        <div
          style={
            styles.successBox
          }
        >
          <span>✅</span>

          <div>
            <strong>
              Opération réussie
            </strong>

            <div>
              {success}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================
          STATISTIQUES
      ==================================================== */}

      <div style={styles.statsGrid}>

        <StatCard
          icon="🗄️"
          title="Archives"
          value={String(
            statistiques.total,
          )}
          description="Documents archivés"
        />

        <StatCard
          icon="📅"
          title="Ce mois"
          value={String(
            statistiques.mois,
          )}
          description="Documents du mois"
        />

        <StatCard
          icon="📆"
          title="Cette année"
          value={String(
            statistiques.annee,
          )}
          description="Documents de l'année"
        />

        <StatCard
          icon="📄"
          title="Types"
          value={String(
            statistiques.types,
          )}
          description="Types utilisés"
        />

      </div>

      {/* ====================================================
          RECHERCHE / FILTRES
      ==================================================== */}

      <section style={styles.section}>

        <div
          style={
            styles.sectionHeader
          }
        >

          <div>

            <h2
              style={
                styles.sectionTitle
              }
            >
              🔎 Rechercher dans les archives
            </h2>

            <p
              style={
                styles.sectionSubtitle
              }
            >
              Recherchez par élève, matricule,
              numéro ou type de document.
            </p>

          </div>

          <button
            type="button"
            onClick={
              chargerDonnees
            }
            style={
              styles.refreshButton
            }
          >
            🔄 Actualiser
          </button>

        </div>

        <div
          style={
            styles.filtersGrid
          }
        >

          <div
            style={
              styles.searchContainer
            }
          >

            <span
              style={
                styles.searchIcon
              }
            >
              🔎
            </span>

            <input
              value={recherche}
              onChange={(event) =>
                setRecherche(
                  event.target.value,
                )
              }
              placeholder="Nom, matricule, numéro, objet..."
              style={
                styles.searchInput
              }
            />

          </div>

          <select
            value={filtreType}
            onChange={(event) =>
              setFiltreType(
                event.target.value,
              )
            }
            style={styles.input}
          >

            <option value="tous">
              📄 Tous les types
            </option>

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

          <select
            value={filtrePeriode}
            onChange={(event) =>
              setFiltrePeriode(
                event.target.value,
              )
            }
            style={styles.input}
          >

            <option value="toutes">
              📅 Toutes les périodes
            </option>

            <option value="mois">
              Ce mois
            </option>

            <option value="annee">
              Cette année
            </option>

          </select>

        </div>

      </section>

      {/* ====================================================
          FORMULAIRE
      ==================================================== */}

      {showForm && (
        <section style={styles.section}>

          <div
            style={
              styles.sectionHeader
            }
          >

            <div>

              <h2
                style={
                  styles.sectionTitle
                }
              >
                📝 Archiver un document
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Enregistrez le document dans
                l'historique de l'établissement.
              </p>

            </div>

            <button
              type="button"
              onClick={() =>
                setShowForm(false)
              }
              style={
                styles.closeButton
              }
            >
              Fermer
            </button>

          </div>

          <div
            style={
              styles.formGrid
            }
          >

            {/* ELEVE */}

            <div style={styles.field}>

              <label
                style={styles.label}
              >
                Élève *
              </label>

              <select
                value={form.eleveId}
                onChange={(event) =>
                  changerEleve(
                    event.target.value,
                  )
                }
                style={styles.input}
              >

                <option value="">
                  Sélectionner un élève
                </option>

                {eleves.map(
                  (eleve) => (
                    <option
                      key={eleve.id}
                      value={eleve.id}
                    >
                      {nomCompletEleve(
                        eleve,
                      )}
                      {eleve.matricule
                        ? ` — ${eleve.matricule}`
                        : ""}
                    </option>
                  ),
                )}

              </select>

            </div>

            {/* TYPE */}

            <div style={styles.field}>

              <label
                style={styles.label}
              >
                Type de document *
              </label>

              <select
                value={
                  form.typeDocument
                }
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

              <label
                style={styles.label}
              >
                Numéro du document *
              </label>

              <div
                style={
                  styles.numberContainer
                }
              >

                <input
                  value={
                    form.numeroDocument
                  }
                  onChange={(event) =>
                    setForm({
                      ...form,
                      numeroDocument:
                        event.target.value,
                    })
                  }
                  style={
                    styles.numberInput
                  }
                />

                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      numeroDocument:
                        genererNumeroDocument(
                          form.typeDocument,
                        ),
                    })
                  }
                  style={
                    styles.generateButton
                  }
                >
                  🔄
                </button>

              </div>

            </div>

            {/* DATE */}

            <div style={styles.field}>

              <label
                style={styles.label}
              >
                Date du document *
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

            {/* OBJET */}

            <div style={styles.field}>

              <label
                style={styles.label}
              >
                Objet *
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
                placeholder="Objet du document"
                style={styles.input}
              />

            </div>

            {/* LIEU */}

            <div style={styles.field}>

              <label
                style={styles.label}
              >
                Lieu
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
                placeholder="Ex. Likasi"
                style={styles.input}
              />

            </div>

            {/* OBSERVATION */}

            <div
              style={
                styles.fieldFull
              }
            >

              <label
                style={styles.label}
              >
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
                placeholder="Observation éventuelle..."
                style={{
                  ...styles.input,
                  resize: "vertical",
                }}
              />

            </div>

          </div>

          {/* APERCU ELEVE */}

          {form.eleveId && (
            <div
              style={
                styles.selectedStudent
              }
            >

              <div
                style={
                  styles.studentAvatar
                }
              >
                {(
                  trouverEleve(
                    form.eleveId,
                  )?.nom || "?"
                )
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
                    trouverEleve(
                      form.eleveId,
                    ),
                  )}
                </strong>

                <span>
                  Matricule :{" "}
                  {trouverEleve(
                    form.eleveId,
                  )?.matricule ||
                    "Non défini"}
                </span>

                <span>
                  {nomClasse(
                    form.classeId,
                  )}
                </span>

              </div>

            </div>
          )}

          <div
            style={
              styles.formActions
            }
          >

            <button
              type="button"
              onClick={() =>
                setShowForm(false)
              }
              style={
                styles.secondaryButton
              }
            >
              Annuler
            </button>

            <button
              type="button"
              onClick={
                enregistrerArchive
              }
              disabled={saving}
              style={{
                ...styles.primaryButton,
                opacity:
                  saving ? 0.6 : 1,
              }}
            >
              {saving
                ? "⏳ Enregistrement..."
                : "💾 Archiver le document"}
            </button>

          </div>

        </section>
      )}

      {/* ====================================================
          LISTE
      ==================================================== */}

      <section style={styles.section}>

        <div
          style={
            styles.sectionHeader
          }
        >

          <div>

            <h2
              style={
                styles.sectionTitle
              }
            >
              📚 Documents archivés
            </h2>

            <p
              style={
                styles.sectionSubtitle
              }
            >
              {archivesFiltrees.length} document(s)
              correspondant aux filtres.
            </p>

          </div>

        </div>

        {archivesFiltrees.length ===
        0 ? (
          <div style={styles.empty}>

            <div
              style={
                styles.emptyIcon
              }
            >
              🗄️
            </div>

            <h3>
              Aucune archive trouvée
            </h3>

            <p>
              Les documents archivés
              apparaîtront ici.
            </p>

            <button
              type="button"
              onClick={
                nouveauDocument
              }
              style={
                styles.primaryButton
              }
            >
              ＋ Archiver un document
            </button>

          </div>
        ) : (
          <div
            style={
              styles.tableContainer
            }
          >

            <table style={styles.table}>

              <thead>

                <tr>

                  <th>
                    Document
                  </th>

                  <th>
                    Élève
                  </th>

                  <th>
                    Classe
                  </th>

                  <th>
                    Date
                  </th>

                  <th>
                    Objet
                  </th>

                  <th>
                    Actions
                  </th>

                </tr>

              </thead>

              <tbody>

                {archivesFiltrees.map(
                  (archive) => {
                    const eleve =
                      trouverEleve(
                        archive.eleve_id,
                      )

                    return (
                      <tr
                        key={
                          archive.id
                        }
                      >

                        <td>

                          <div
                            style={
                              styles.documentCell
                            }
                          >

                            <div
                              style={
                                styles.documentIcon
                              }
                            >
                              {iconType(
                                archive.type_document,
                              )}
                            </div>

                            <div>

                              <strong>
                                {nomType(
                                  archive.type_document,
                                )}
                              </strong>

                              <span>
                                {
                                  archive.numero_document
                                }
                              </span>

                            </div>

                          </div>

                        </td>

                        <td>

                          <div
                            style={
                              styles.studentTable
                            }
                          >

                            <strong>
                              {nomCompletEleve(
                                eleve,
                              )}
                            </strong>

                            <span>
                              {eleve?.matricule ||
                                "Sans matricule"}
                            </span>

                          </div>

                        </td>

                        <td>
                          {nomClasse(
                            archive.classe_id ||
                              eleve?.classe_id ||
                              null,
                          )}
                        </td>

                        <td>
                          {formaterDate(
                            archive.date_document,
                          )}
                        </td>

                        <td>
                          {archive.objet}
                        </td>

                        <td>

                          <div
                            style={
                              styles.actionButtons
                            }
                          >

                            <button
                              type="button"
                              onClick={() =>
                                ouvrirDetails(
                                  archive,
                                )
                              }
                              style={
                                styles.iconButton
                              }
                              title="Voir"
                            >
                              👁️
                            </button>

                            <button
                              type="button"
                              onClick={() => imprimerArchive(archive, "imprimer")}
                              style={styles.iconButton}
                              title="Imprimer le document"
                            >
                              🖨️
                            </button>

                            <button
                              type="button"
                              onClick={() => imprimerArchive(archive, "pdf")}
                              style={styles.downloadIconButton}
                              title="Télécharger en PDF"
                            >
                              ⬇️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                supprimerArchive(
                                  archive,
                                )
                              }
                              style={
                                styles.deleteButton
                              }
                              title="Supprimer"
                            >
                              🗑️
                            </button>

                          </div>

                        </td>

                      </tr>
                    )
                  },
                )}

              </tbody>

            </table>

          </div>
        )}

      </section>

      {/* ====================================================
          MODAL DETAILS
      ==================================================== */}

      {showDetails &&
        archiveSelectionnee && (
          <div
            style={
              styles.modalOverlay
            }
          >

            <div
              style={
                styles.modal
              }
            >

              <div
                style={
                  styles.modalHeader
                }
              >

                <div>

                  <h2
                    style={
                      styles.sectionTitle
                    }
                  >
                    {iconType(
                      archiveSelectionnee.type_document,
                    )}{" "}
                    Détails du document
                  </h2>

                  <p
                    style={
                      styles.sectionSubtitle
                    }
                  >
                    Archive{" "}
                    {
                      archiveSelectionnee.numero_document
                    }
                  </p>

                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.closeButton
                  }
                >
                  ✕
                </button>

              </div>

              <div
                style={
                  styles.detailsGrid
                }
              >

                <DetailItem
                  label="Numéro"
                  value={
                    archiveSelectionnee.numero_document
                  }
                />

                <DetailItem
                  label="Type"
                  value={nomType(
                    archiveSelectionnee.type_document,
                  )}
                />

                <DetailItem
                  label="Élève"
                  value={nomCompletEleve(
                    trouverEleve(
                      archiveSelectionnee.eleve_id,
                    ),
                  )}
                />

                <DetailItem
                  label="Classe"
                  value={nomClasse(
                    archiveSelectionnee.classe_id,
                  )}
                />

                <DetailItem
                  label="Date"
                  value={formaterDate(
                    archiveSelectionnee.date_document,
                  )}
                />

                <DetailItem
                  label="Lieu"
                  value={
                    archiveSelectionnee.lieu ||
                    "-"
                  }
                />

                <DetailItem
                  label="Objet"
                  value={
                    archiveSelectionnee.objet
                  }
                  full
                />

                <DetailItem
                  label="Observation"
                  value={
                    archiveSelectionnee.observation ||
                    "-"
                  }
                  full
                />

              </div>

              <div
                style={
                  styles.modalActions
                }
              >

                <button
                  type="button"
                  onClick={() => imprimerArchive(archiveSelectionnee, "imprimer")}
                  style={styles.printButton}
                >
                  🖨️ Réimprimer
                </button>

                <button
                  type="button"
                  onClick={() => imprimerArchive(archiveSelectionnee, "pdf")}
                  style={styles.downloadButton}
                >
                  ⬇️ Télécharger PDF
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                  style={
                    styles.secondaryButton
                  }
                >
                  Fermer
                </button>

              </div>

            </div>

          </div>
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

      <div
        style={
          styles.statIcon
        }
      >
        {icon}
      </div>

      <div>

        <div
          style={
            styles.statTitle
          }
        >
          {title}
        </div>

        <div
          style={
            styles.statValue
          }
        >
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
// DETAIL ITEM
// ============================================================

function DetailItem({
  label,
  value,
  full = false,
}: {
  label: string
  value: string
  full?: boolean
}) {
  return (
    <div
      style={{
        ...styles.detailItem,
        ...(full
          ? styles.detailItemFull
          : {}),
      }}
    >

      <span
        style={
          styles.detailLabel
        }
      >
        {label}
      </span>

      <strong
        style={
          styles.detailValue
        }
      >
        {value}
      </strong>

    </div>
  )
}

// ============================================================
// IMPRESSION
// ============================================================

function echapperHtml(valeur: string | null | undefined): string {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

// ============================================================
// IMPRESSION ET EXPORT PDF
// ============================================================

function creerContenuImpression({
  archive,
  eleve,
  classe,
  type,
  icon,
}: {
  archive: ArchiveDocument
  eleve: Eleve
  classe: string
  type: string
  icon: string
}) {
  const nom = echapperHtml(nomCompletEleve(eleve))
  const matricule = echapperHtml(eleve.matricule || "Non défini")
  const classeSure = echapperHtml(classe)
  const numero = echapperHtml(archive.numero_document)
  const objet = echapperHtml(archive.objet)
  const lieu = echapperHtml(archive.lieu || "........................")
  const observation = echapperHtml(archive.observation)
  const date = echapperHtml(formaterDateLongue(archive.date_document))
  const typeSure = echapperHtml(type)
  const isCard = archive.type_document === "carte-scolaire"
  const isReceipt = archive.type_document === "recu-scolaire"

  const pageRule = isCard
    ? "@page { size: 85.6mm 54mm; margin: 0; }"
    : isReceipt
      ? "@page { size: A6 portrait; margin: 8mm; }"
      : "@page { size: A4 portrait; margin: 18mm; }"

  const contenuDocument = isCard
    ? `
      <main class="card">
        <div class="card-top">
          <div class="card-emblem">${icon}</div>
          <div class="card-school">
            <small>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</small>
            <strong>ÉTABLISSEMENT SCOLAIRE</strong>
            <span>CARTE SCOLAIRE</span>
          </div>
        </div>
        <div class="card-band">CARTE D'IDENTIFICATION DE L'ÉLÈVE</div>
        <div class="card-body">
          <div class="photo">${echapperHtml((nomCompletEleve(eleve).trim()[0] || "?").toUpperCase())}</div>
          <div class="card-data">
            <strong class="student-name">${nom}</strong>
            <div><b>Matricule :</b> ${matricule}</div>
            <div><b>Classe :</b> ${classeSure}</div>
            <div><b>Année scolaire :</b> __________________</div>
          </div>
        </div>
        <div class="card-bottom">
          <span>N° ${numero}</span>
          <span>JM GESTION — Gestion École</span>
        </div>
      </main>`
    : isReceipt
      ? `
      <main class="receipt">
        <header class="receipt-header">
          <div class="receipt-emblem">${icon}</div>
          <div>
            <small>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</small>
            <h1>ÉTABLISSEMENT SCOLAIRE</h1>
            <p>REÇU SCOLAIRE</p>
          </div>
        </header>
        <div class="receipt-number">N° ${numero}</div>
        <h2>REÇU DE PAIEMENT</h2>
        <p>Reçu de : <strong>${nom}</strong></p>
        <p>Matricule : ${matricule}</p>
        <p>Classe : ${classeSure}</p>
        <p>Motif du paiement : <strong>${objet}</strong></p>
        <p class="amount">Montant reçu : ................................................</p>
        ${observation ? `<p>Observation : ${observation}</p>` : ""}
        <p class="receipt-date">Fait à ${lieu}, le ${date}</p>
        <div class="receipt-sign">La caisse / Signature et cachet</div>
        <footer>Document N° ${numero} — JM GESTION</footer>
      </main>`
      : `
      <main class="document">
        <header class="header">
          <div class="logo">${icon}</div>
          <div class="school">
            <div class="republic">RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</div>
            <h2>ÉTABLISSEMENT SCOLAIRE</h2>
            <div>Direction Générale</div>
            <div>Gestion École — JM GESTION</div>
          </div>
          <div class="numero">N° ${numero}</div>
        </header>
        <div class="line"></div>
        <h1 class="title">${typeSure.toUpperCase()}</h1>
        <section class="content">
          <p>Nous soussigné(e), Direction de l'établissement, certifions par la présente que :</p>
          <div class="identity">
            <div class="row"><div class="label">Nom complet :</div><div class="value"><strong>${nom.toUpperCase()}</strong></div></div>
            <div class="row"><div class="label">Matricule :</div><div class="value">${matricule}</div></div>
            <div class="row"><div class="label">Classe :</div><div class="value">${classeSure}</div></div>
          </div>
          <p>L'intéressé(e) est régulièrement inscrit(e) et/ou concerné(e) par le présent document pour l'année scolaire en cours.</p>
          <p><strong>Objet :</strong> ${objet}</p>
          ${observation ? `<p><strong>Observation :</strong> ${observation}</p>` : ""}
          <p>Le présent document est délivré à l'intéressé(e) pour servir et valoir ce que de droit.</p>
        </section>
        <div class="date">Fait à ${lieu}, le ${date}</div>
        <div class="signatures">
          <div class="signature"><strong>Le Responsable scolaire</strong><div class="signature-space"></div>Signature et cachet</div>
          <div class="signature"><strong>La Direction</strong><div class="signature-space"></div>Signature et cachet</div>
        </div>
        <footer class="footer">Document N° ${numero} — Document généré par JM GESTION</footer>
      </main>`

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${typeSure} - ${nom}</title>
<style>
${pageRule}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#172033;font-family:Arial,Helvetica,sans-serif}
.document{max-width:800px;margin:0 auto}
.header{display:flex;align-items:center;justify-content:space-between;gap:16px}
.logo{width:68px;height:68px;border:2px solid #8F1D1D;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:27px}
.school{flex:1;text-align:center}.republic{font-size:11px;font-weight:bold}
.school h2{margin:7px 0;font-size:18px}.school div{font-size:11px;color:#475569}
.numero{font-size:11px;font-weight:bold}.line{height:3px;background:#8F1D1D;margin:15px 0}
.title{text-align:center;font-size:22px;margin:26px 0;text-decoration:underline}
.content{font-size:14px;line-height:1.8}.identity{border:1px solid #cbd5e1;padding:18px;margin:20px 0;background:#f8fafc}
.row{display:flex;margin-bottom:10px}.row:last-child{margin-bottom:0}.label{width:170px;font-weight:bold}.value{flex:1}
.date{margin-top:35px;text-align:right}.signatures{display:flex;justify-content:space-between;margin-top:60px;text-align:center}
.signature{width:220px}.signature-space{height:60px}.footer{margin-top:45px;padding-top:10px;border-top:1px solid #cbd5e1;text-align:center;color:#64748b;font-size:9px}
.card{width:85.6mm;height:54mm;padding:4mm;border:1px solid #8F1D1D;border-radius:3mm;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#fff 0%,#fff 72%,#f8eaea 100%)}
.card-top{display:flex;align-items:center;gap:3mm}.card-emblem{width:11mm;height:11mm;border:1px solid #8F1D1D;border-radius:50%;display:grid;place-items:center;font-size:18px}
.card-school{display:flex;flex-direction:column;gap:1mm}.card-school small{font-size:5.5pt}.card-school strong{font-size:8pt;color:#8F1D1D}.card-school span{font-size:7pt;font-weight:bold}
.card-band{background:#8F1D1D;color:white;text-align:center;padding:1.5mm;font-size:6.5pt;font-weight:bold}
.card-body{display:flex;gap:3mm;align-items:center;min-height:20mm}.photo{width:16mm;height:18mm;border:1px solid #cbd5e1;background:#f4e2e2;color:#8F1D1D;display:grid;place-items:center;font-size:22pt;font-weight:bold}
.card-data{font-size:6.5pt;line-height:1.6}.student-name{display:block;font-size:8pt;color:#8F1D1D;margin-bottom:1mm}
.card-bottom{display:flex;justify-content:space-between;border-top:1px solid #d7a6a6;padding-top:1.5mm;font-size:5.5pt}
.receipt{max-width:132mm;margin:0 auto;border:1px solid #d1d5db;padding:7mm}
.receipt-header{display:flex;align-items:center;gap:4mm;border-bottom:2px solid #8F1D1D;padding-bottom:4mm}
.receipt-emblem{font-size:25px}.receipt-header small{font-size:8pt}.receipt-header h1{font-size:13pt;margin:2mm 0;color:#8F1D1D}.receipt-header p{font-weight:bold;margin:0;font-size:10pt}
.receipt-number{text-align:right;font-size:9pt;margin-top:4mm}.receipt h2{text-align:center;font-size:15pt;color:#8F1D1D;margin:7mm 0}
.receipt p{font-size:10pt;line-height:1.6;margin:4mm 0}.amount{border:1px dashed #9ca3af;padding:4mm;font-weight:bold}
.receipt-date{text-align:right;margin-top:9mm!important}.receipt-sign{text-align:right;margin-top:12mm;font-weight:bold;font-size:9pt}
.receipt footer{text-align:center;border-top:1px solid #ddd;margin-top:7mm;padding-top:3mm;font-size:7pt;color:#64748b}
@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.card{box-shadow:none}}
</style>
</head>
<body>${contenuDocument}</body>
</html>`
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
      "0 8px 25px rgba(15,23,42,0.06)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    flexWrap: "wrap",
    justifyContent: "flex-end",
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
    background: "#8F1D1D",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 15px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 750,
  },

  printButton: {
    border: "none",
    background: "#16a34a",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  downloadButton: {
    border: "none",
    background: "#8F1D1D",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  downloadIconButton: {
    width: 35,
    height: 35,
    border: "1px solid #e7b7b7",
    background: "#f4e2e2",
    color: "#5F0F0F",
    borderRadius: 8,
    cursor: "pointer",
  },

  refreshButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    padding: "9px 13px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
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

  successBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    marginBottom: 18,
    borderRadius: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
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
      "0 5px 18px rgba(15,23,42,0.05)",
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
      "0 5px 18px rgba(15,23,42,0.05)",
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

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 2fr) minmax(180px, 1fr) minmax(180px, 1fr)",
    gap: 12,
  },

  searchContainer: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    borderRadius: 11,
    padding: "0 13px",
  },

  searchIcon: {
    fontSize: 18,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    padding: "13px 0",
    fontSize: 14,
    background: "transparent",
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
    borderLeft:
      "1px solid #e2e8f0",
    background: "#f8fafc",
    cursor: "pointer",
  },

  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
    flexWrap: "wrap",
  },

  closeButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#475569",
    padding: "9px 12px",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },

  selectedStudent: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    marginTop: 18,
    padding: 14,
    background:
      "linear-gradient(135deg,#eff6ff,#ffffff)",
    border: "1px solid #bfdbfe",
    borderRadius: 13,
  },

  studentAvatar: {
    width: 46,
    height: 46,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 850,
    fontSize: 18,
  },

  studentInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },

  empty: {
    padding: 45,
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 50,
    marginBottom: 10,
  },

  tableContainer: {
    width: "100%",
    overflowX: "auto",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 950,
  },

  documentCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  documentIcon: {
    width: 38,
    height: 38,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    borderRadius: 9,
    fontSize: 19,
  },

  studentTable: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },

  actionButtons: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },

  iconButton: {
    width: 35,
    height: 35,
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    borderRadius: 8,
    cursor: "pointer",
  },

  deleteButton: {
    width: 35,
    height: 35,
    border:
      "1px solid #fecdd3",
    background: "#fff1f2",
    color: "#be123c",
    borderRadius: 8,
    cursor: "pointer",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    background:
      "rgba(15,23,42,0.55)",
  },

  modal: {
    width: "100%",
    maxWidth: 760,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 18,
    padding: 22,
    boxShadow:
      "0 25px 60px rgba(15,23,42,0.25)",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 20,
  },

  detailsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 12,
  },

  detailItem: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    padding: 13,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
  },

  detailItemFull: {
    gridColumn: "1 / -1",
  },

  detailLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: 700,
    textTransform: "uppercase",
  },

  detailValue: {
    fontSize: 14,
    color: "#172033",
  },

  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 9,
    marginTop: 20,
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

// ============================================================
// RESPONSIVE
// ============================================================

if (
  typeof document !==
  "undefined"
) {
  const styleId =
    "archives-documentaires-responsive"

  if (
    !document.getElementById(
      styleId,
    )
  ) {
    const style =
      document.createElement(
        "style",
      )

    style.id = styleId

    style.textContent = `
      @media (max-width: 900px) {
        .archives-responsive {
          grid-template-columns: 1fr !important;
        }
      }

      @media (max-width: 700px) {
        .archives-form-grid {
          grid-template-columns: 1fr !important;
        }
      }
    `

    document.head.appendChild(
      style,
    )
  }
}