
import React, { useCallback, useEffect, useMemo, useState } from "react"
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
  montant: string
  devise: "CDF" | "USD"
}

// ============================================================
// TYPES DE DOCUMENTS
// ============================================================

const TYPES_DOCUMENTS: TypeDocument[] = [
  {
    id: "certificat-scolarite",
    nom: "Certificat de scolarité",
    description: "Certifie qu'un élève est régulièrement inscrit dans l'établissement.",
    icon: "🎓",
    couleur: "#8F1D1D",
  },
  {
    id: "attestation-frequentation",
    nom: "Attestation de fréquentation",
    description: "Atteste que l'élève fréquente régulièrement l'établissement.",
    icon: "📚",
    couleur: "#059669",
  },
  {
    id: "attestation-reussite",
    nom: "Attestation de réussite",
    description: "Document attestant la réussite d'un élève.",
    icon: "🏆",
    couleur: "#d97706",
  },
  {
    id: "releve-notes",
    nom: "Relevé de notes",
    description: "Document destiné à présenter les résultats scolaires.",
    icon: "📊",
    couleur: "#7c3aed",
  },
  {
    id: "recu-scolaire",
    nom: "Reçu scolaire",
    description: "Justificatif de paiement au format ticket.",
    icon: "🧾",
    couleur: "#0891b2",
  },
  {
    id: "carte-scolaire",
    nom: "Carte scolaire",
    description: "Carte professionnelle d'identification de l'élève.",
    icon: "🪪",
    couleur: "#db2777",
  },
  {
    id: "attestation-personnalisee",
    nom: "Document personnalisé",
    description: "Permet de créer une attestation avec un objet personnalisé.",
    icon: "📄",
    couleur: "#475569",
  },
]

// ============================================================
// HELPERS
// ============================================================

function obtenirDateAujourdhui(): string {
  const maintenant = new Date()
  const annee = maintenant.getFullYear()
  const mois = String(maintenant.getMonth() + 1).padStart(2, "0")
  const jour = String(maintenant.getDate()).padStart(2, "0")
  return `${annee}-${mois}-${jour}`
}

function creerFormulaireInitial(): DocumentForm {
  return {
    typeDocument: "certificat-scolarite",
    objet: "Certificat de scolarité",
    dateDocument: obtenirDateAujourdhui(),
    lieu: "",
    observation: "",
    montant: "",
    devise: "CDF",
  }
}

function nomCompletEleve(eleve: Eleve): string {
  return [eleve.nom, eleve.postnom, eleve.prenom]
    .filter(Boolean)
    .join(" ")
}

function initialesEleve(eleve: Eleve): string {
  const parties = nomCompletEleve(eleve).trim().split(/\s+/)
  return parties
    .slice(0, 2)
    .map((partie) => partie.charAt(0).toUpperCase())
    .join("") || "EL"
}

function formaterDate(date: string | null | undefined): string {
  if (!date) return "-"
  const valeur = new Date(`${date.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(valeur.getTime())) return date

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function formaterDateLongue(date: string): string {
  if (!date) return "-"
  const valeur = new Date(`${date}T00:00:00`)
  if (Number.isNaN(valeur.getTime())) return date

  return valeur.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formaterMontant(montant: string, devise: string): string {
  const valeur = Number(montant)
  if (!Number.isFinite(valeur)) return `0 ${devise}`

  return `${valeur.toLocaleString("fr-FR")} ${devise}`
}

function genererNumeroDocument(typeDocument: string): string {
  const prefixe = typeDocument
    .split("-")
    .map((mot) => mot.charAt(0).toUpperCase())
    .join("")

  const annee = new Date().getFullYear()
  const nombre = Math.floor(1000 + Math.random() * 9000)
  return `${prefixe}-${annee}-${nombre}`
}

function echapperHTML(valeur: string | null | undefined): string {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DocumentsScolaires({
  establishmentId,
  onBack,
}: Props) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [eleveSelectionne, setEleveSelectionne] = useState<Eleve | null>(null)

  const [form, setForm] = useState<DocumentForm>(creerFormulaireInitial)

  const [numeroDocument, setNumeroDocument] = useState(() =>
    genererNumeroDocument("certificat-scolarite"),
  )

  const [rechercheEleve, setRechercheEleve] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [impressionEnCours, setImpressionEnCours] = useState(false)

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setLoading(false)
      setError("Identifiant de l'établissement introuvable.")
      return
    }

    try {
      setLoading(true)
      setError("")

      const [elevesResponse, classesResponse] = await Promise.all([
        supabase
          .from("eleves")
          .select(`
            id,
            nom,
            postnom,
            prenom,
            matricule,
            classe_id,
            sexe,
            date_naissance,
            lieu_naissance
          `)
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom", { ascending: true }),

        supabase
          .from("classes")
          .select("id, nom, niveau")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom", { ascending: true }),
      ])

      if (elevesResponse.error) throw elevesResponse.error
      if (classesResponse.error) throw classesResponse.error

      setEleves((elevesResponse.data || []) as Eleve[])
      setClasses((classesResponse.data || []) as Classe[])
    } catch (err: unknown) {
      console.error("Erreur chargement Documents scolaires :", err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les élèves et les classes.",
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ==========================================================
  // STYLES RESPONSIVE
  // ==========================================================

  useEffect(() => {
    const styleId = "jm-documents-scolaires-responsive"

    if (document.getElementById(styleId)) return

    const styleElement = document.createElement("style")
    styleElement.id = styleId
    styleElement.textContent = `
      .documents-scolaires-form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 15px;
      }

      .documents-scolaires-document-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px;
      }

      .documents-scolaires-card-preview {
        width: 85.6mm;
        height: 54mm;
        max-width: 100%;
        margin: 15px auto;
      }

      .documents-scolaires-receipt-preview {
        width: 80mm;
        max-width: 100%;
        margin: 15px auto;
      }

      @media (max-width: 700px) {
        .documents-scolaires-form-grid {
          grid-template-columns: 1fr !important;
        }

        .documents-scolaires-card-preview {
          transform: scale(.88);
          transform-origin: top center;
          margin-bottom: -20px;
        }
      }
    `

    document.head.appendChild(styleElement)

    return () => {
      styleElement.remove()
    }
  }, [])

  // ==========================================================
  // CLASSE D'UN ÉLÈVE
  // ==========================================================

  const nomClasse = useCallback(
    (classeId: string | null): string => {
      if (!classeId) return "Classe non définie"

      const classe = classes.find((item) => item.id === classeId)
      if (!classe) return "Classe non définie"

      return classe.niveau
        ? `${classe.niveau} — ${classe.nom}`
        : classe.nom
    },
    [classes],
  )

  // ==========================================================
  // RECHERCHE DES ÉLÈVES
  // ==========================================================

  const elevesFiltres = useMemo(() => {
    const recherche = rechercheEleve.trim().toLowerCase()

    if (!recherche) return eleves.slice(0, 30)

    return eleves
      .filter((eleve) => {
        const nom = nomCompletEleve(eleve).toLowerCase()
        const matricule = (eleve.matricule || "").toLowerCase()
        return nom.includes(recherche) || matricule.includes(recherche)
      })
      .slice(0, 30)
  }, [eleves, rechercheEleve])

  // ==========================================================
  // DOCUMENT ACTUEL
  // ==========================================================

  const documentActuel =
    TYPES_DOCUMENTS.find((item) => item.id === form.typeDocument) ||
    TYPES_DOCUMENTS[0]

  const estCarte = form.typeDocument === "carte-scolaire"
  const estRecu = form.typeDocument === "recu-scolaire"

  // ==========================================================
  // CHANGEMENT DU TYPE DE DOCUMENT
  // ==========================================================

  function changerTypeDocument(typeId: string) {
    const type = TYPES_DOCUMENTS.find((item) => item.id === typeId)

    setForm((ancien) => ({
      ...ancien,
      typeDocument: typeId,
      objet: type?.nom || ancien.objet,
    }))

    setNumeroDocument(genererNumeroDocument(typeId))
    setShowPreview(false)
    setError("")
  }

  // ==========================================================
  // SÉLECTION D'UN ÉLÈVE
  // ==========================================================

  function selectionnerEleve(eleve: Eleve) {
    setEleveSelectionne(eleve)
    setRechercheEleve(nomCompletEleve(eleve))
    setShowForm(true)
    setShowPreview(false)
    setError("")
  }

  // ==========================================================
  // NOUVEAU DOCUMENT
  // ==========================================================

  function nouveauDocument() {
    const nouveauFormulaire = creerFormulaireInitial()

    setForm(nouveauFormulaire)
    setNumeroDocument(genererNumeroDocument(nouveauFormulaire.typeDocument))
    setEleveSelectionne(null)
    setRechercheEleve("")
    setShowForm(true)
    setShowPreview(false)
    setError("")
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validerDocument(): boolean {
    if (!eleveSelectionne) {
      setError("Veuillez d'abord sélectionner un élève.")
      return false
    }

    if (!form.objet.trim()) {
      setError("Veuillez préciser l'objet du document.")
      return false
    }

    if (!form.dateDocument) {
      setError("Veuillez choisir la date du document.")
      return false
    }

    if (!numeroDocument.trim()) {
      setError("Veuillez renseigner le numéro du document.")
      return false
    }

    if (estRecu) {
      const montant = Number(form.montant)

      if (!form.montant.trim() || !Number.isFinite(montant) || montant <= 0) {
        setError("Veuillez saisir un montant valide pour le reçu scolaire.")
        return false
      }
    }

    setError("")
    return true
  }

  // ==========================================================
  // PRÉVISUALISATION
  // ==========================================================

  function previsualiserDocument() {
    if (!validerDocument()) return

    setShowPreview(true)

    window.setTimeout(() => {
      document.getElementById("documents-scolaires-preview")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    }, 100)
  }

  // ==========================================================
  // OUVERTURE DE LA VERSION IMPRIMABLE
  // ==========================================================

  function ouvrirVersionImprimable(): Window | null {
    if (!eleveSelectionne || !validerDocument()) return null

    const classe = nomClasse(eleveSelectionne.classe_id)

    const contenu = creerContenuImpression({
      eleve: eleveSelectionne,
      classe,
      document: form,
      numero: numeroDocument,
      type: documentActuel,
      date: formaterDateLongue(form.dateDocument),
    })

    const fenetre = window.open(
      "",
      "_blank",
      "width=1000,height=900,menubar=no,toolbar=no,location=no,status=no",
    )

    if (!fenetre) {
      setError(
        "Le navigateur a bloqué la fenêtre. Autorisez les fenêtres pop-up pour ce site, puis réessayez.",
      )
      return null
    }

    fenetre.document.open()
    fenetre.document.write(contenu)
    fenetre.document.close()

    return fenetre
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerDocument() {
    const fenetre = ouvrirVersionImprimable()
    if (!fenetre) return

    setImpressionEnCours(true)

    let impressionLancee = false

    const lancerImpression = () => {
      if (impressionLancee || fenetre.closed) return
      impressionLancee = true

      try {
        fenetre.focus()
        fenetre.print()
      } catch (err) {
        console.error("Erreur impression :", err)
        setError("Impossible de lancer l'impression du document.")
      } finally {
        setImpressionEnCours(false)
      }
    }

    fenetre.onload = lancerImpression

    window.setTimeout(() => {
      lancerImpression()
    }, 900)
  }

  // ==========================================================
  // TÉLÉCHARGEMENT PDF
  // ==========================================================

  function telechargerPDF() {
    const fenetre = ouvrirVersionImprimable()
    if (!fenetre) return

    setImpressionEnCours(true)

    let impressionLancee = false

    const lancerImpression = () => {
      if (impressionLancee || fenetre.closed) return
      impressionLancee = true

      try {
        fenetre.focus()
        fenetre.print()
        setError(
          "Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF » comme destination, puis cliquez sur Enregistrer.",
        )
      } catch (err) {
        console.error("Erreur préparation PDF :", err)
        setError("Impossible d'ouvrir la fenêtre de création du PDF.")
      } finally {
        setImpressionEnCours(false)
      }
    }

    fenetre.onload = lancerImpression

    window.setTimeout(() => {
      lancerImpression()
    }, 900)
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>📄</div>
          <h2>Chargement des documents...</h2>
          <p>Préparation du module Documents scolaires.</p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // INTERFACE PRINCIPALE
  // ==========================================================

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button type="button" onClick={onBack} style={styles.backButton}>
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>Gestion École / Scolarité</div>
            <h1 style={styles.title}>📄 Documents scolaires</h1>
            <p style={styles.subtitle}>
              Créez, prévisualisez, imprimez et téléchargez les documents des élèves.
            </p>
          </div>
        </div>

        <button type="button" onClick={nouveauDocument} style={styles.primaryButton}>
          ＋ Nouveau document
        </button>
      </header>

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>
          <div>
            <strong>Information</strong>
            <div>{error}</div>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            style={styles.dismissButton}
            aria-label="Fermer le message"
          >
            ×
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          title="Élèves"
          value={String(eleves.length)}
          description="Élèves disponibles"
        />
        <StatCard
          icon="📄"
          title="Documents"
          value={String(TYPES_DOCUMENTS.length)}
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

      {/* FORMATS DISPONIBLES */}

      <section style={styles.formatInfo}>
        <strong>📐 Formats des documents</strong>
        <div style={styles.formatGrid}>
          <div>
            <span>🪪 Carte scolaire</span>
            <strong>85,6 × 54 mm</strong>
          </div>
          <div>
            <span>🧾 Reçu scolaire</span>
            <strong>Ticket 80 mm</strong>
          </div>
          <div>
            <span>📄 Autres documents</span>
            <strong>Format A4</strong>
          </div>
        </div>
      </section>

      {/* TYPES DE DOCUMENTS */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Types de documents</h2>
            <p style={styles.sectionSubtitle}>
              Choisissez le document que vous souhaitez préparer.
            </p>
          </div>
        </div>

        <div className="documents-scolaires-document-grid">
          {TYPES_DOCUMENTS.map((type) => (
            <button
              key={type.id}
              type="button"
              onClick={() => {
                changerTypeDocument(type.id)
                setShowForm(true)
              }}
              style={{
                ...styles.documentTypeCard,
                borderTop: `4px solid ${type.couleur}`,
              }}
            >
              <div
                style={{
                  ...styles.documentTypeIcon,
                  background: `${type.couleur}15`,
                }}
              >
                {type.icon}
              </div>

              <strong>{type.nom}</strong>
              <span>{type.description}</span>
              <small>Créer →</small>
            </button>
          ))}
        </div>
      </section>

      {/* RECHERCHE ÉLÈVE */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>👨‍🎓 Sélectionner un élève</h2>
            <p style={styles.sectionSubtitle}>
              Recherchez un élève par son nom ou son matricule.
            </p>
          </div>
        </div>

        <div style={styles.searchBox}>
          <span style={styles.searchIcon}>🔎</span>
          <input
            value={rechercheEleve}
            onChange={(event) => setRechercheEleve(event.target.value)}
            placeholder="Rechercher par nom ou matricule..."
            style={styles.searchInput}
          />
        </div>

        {rechercheEleve && (
          <div style={styles.studentsList}>
            {elevesFiltres.length === 0 ? (
              <div style={styles.empty}>Aucun élève trouvé.</div>
            ) : (
              elevesFiltres.map((eleve) => (
                <button
                  key={eleve.id}
                  type="button"
                  onClick={() => selectionnerEleve(eleve)}
                  style={styles.studentCard}
                >
                  <div style={styles.studentAvatar}>
                    {initialesEleve(eleve)}
                  </div>

                  <div style={styles.studentInfo}>
                    <strong>{nomCompletEleve(eleve)}</strong>
                    <span>Matricule : {eleve.matricule || "Non défini"}</span>
                    <span>{nomClasse(eleve.classe_id)}</span>
                  </div>

                  <span style={styles.studentArrow}>→</span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      {/* ÉLÈVE SÉLECTIONNÉ */}

      {eleveSelectionne && (
        <section style={styles.selectedStudent}>
          <div style={styles.selectedAvatar}>
            {initialesEleve(eleveSelectionne)}
          </div>

          <div style={styles.selectedInfo}>
            <span>Élève sélectionné</span>
            <strong>{nomCompletEleve(eleveSelectionne)}</strong>
            <small>
              Matricule : {eleveSelectionne.matricule || "Non défini"}
              {" • "}
              {nomClasse(eleveSelectionne.classe_id)}
            </small>
          </div>

          <button
            type="button"
            onClick={() => {
              setEleveSelectionne(null)
              setShowPreview(false)
            }}
            style={styles.changeButton}
          >
            Changer
          </button>
        </section>
      )}

      {/* FORMULAIRE */}

      {showForm && (
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>📝 Préparer le document</h2>
              <p style={styles.sectionSubtitle}>
                Remplissez les informations avant la prévisualisation.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setShowPreview(false)
              }}
              style={styles.closeFormButton}
            >
              Fermer
            </button>
          </div>

          <div className="documents-scolaires-form-grid">
            <div style={styles.field}>
              <label style={styles.label}>Type de document</label>
              <select
                value={form.typeDocument}
                onChange={(event) => changerTypeDocument(event.target.value)}
                style={styles.input}
              >
                {TYPES_DOCUMENTS.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.icon} {type.nom}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Numéro du document</label>
              <div style={styles.numberContainer}>
                <input
                  value={numeroDocument}
                  onChange={(event) => setNumeroDocument(event.target.value)}
                  style={styles.numberInput}
                />
                <button
                  type="button"
                  onClick={() =>
                    setNumeroDocument(genererNumeroDocument(form.typeDocument))
                  }
                  style={styles.generateButton}
                  title="Générer un nouveau numéro"
                >
                  🔄
                </button>
              </div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                {estRecu ? "Motif du paiement *" : "Objet du document *"}
              </label>
              <input
                value={form.objet}
                onChange={(event) =>
                  setForm((ancien) => ({ ...ancien, objet: event.target.value }))
                }
                style={styles.input}
                placeholder="Objet du document"
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Date du document *</label>
              <input
                type="date"
                value={form.dateDocument}
                onChange={(event) =>
                  setForm((ancien) => ({
                    ...ancien,
                    dateDocument: event.target.value,
                  }))
                }
                style={styles.input}
              />
            </div>

            {estRecu && (
              <>
                <div style={styles.field}>
                  <label style={styles.label}>Montant payé *</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.montant}
                    onChange={(event) =>
                      setForm((ancien) => ({
                        ...ancien,
                        montant: event.target.value,
                      }))
                    }
                    style={styles.input}
                    placeholder="Ex. 50000"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Devise</label>
                  <select
                    value={form.devise}
                    onChange={(event) =>
                      setForm((ancien) => ({
                        ...ancien,
                        devise: event.target.value as "CDF" | "USD",
                      }))
                    }
                    style={styles.input}
                  >
                    <option value="CDF">Franc congolais (CDF)</option>
                    <option value="USD">Dollar américain (USD)</option>
                  </select>
                </div>
              </>
            )}

            <div style={styles.field}>
              <label style={styles.label}>Lieu d'établissement</label>
              <input
                value={form.lieu}
                onChange={(event) =>
                  setForm((ancien) => ({ ...ancien, lieu: event.target.value }))
                }
                style={styles.input}
                placeholder="Ex. Likasi"
              />
            </div>

            <div style={styles.fieldFull}>
              <label style={styles.label}>Observation</label>
              <textarea
                value={form.observation}
                onChange={(event) =>
                  setForm((ancien) => ({
                    ...ancien,
                    observation: event.target.value,
                  }))
                }
                rows={4}
                style={{ ...styles.input, resize: "vertical" }}
                placeholder="Observation éventuelle..."
              />
            </div>
          </div>

          {eleveSelectionne ? (
            <div style={styles.formStudent}>
              <div style={styles.formStudentIcon}>👨‍🎓</div>
              <div style={styles.formStudentInfo}>
                <strong>{nomCompletEleve(eleveSelectionne)}</strong>
                <span>
                  Matricule : {eleveSelectionne.matricule || "Non défini"}
                  {" • "}
                  {nomClasse(eleveSelectionne.classe_id)}
                </span>
              </div>
            </div>
          ) : (
            <div style={styles.warningBox}>
              ⚠️ Veuillez sélectionner un élève avant de générer le document.
            </div>
          )}

          <div style={styles.formActions}>
            <button
              type="button"
              onClick={previsualiserDocument}
              style={styles.previewButton}
            >
              👁️ Prévisualiser
            </button>

            <button
              type="button"
              onClick={imprimerDocument}
              disabled={impressionEnCours}
              style={{
                ...styles.printButton,
                opacity: impressionEnCours ? 0.65 : 1,
              }}
            >
              🖨️ Imprimer
            </button>

            <button
              type="button"
              onClick={telechargerPDF}
              disabled={impressionEnCours}
              style={{
                ...styles.downloadButton,
                opacity: impressionEnCours ? 0.65 : 1,
              }}
            >
              ⬇️ Télécharger PDF
            </button>
          </div>
        </section>
      )}

      {/* PRÉVISUALISATION */}

      {showPreview && eleveSelectionne && (
        <section
          id="documents-scolaires-preview"
          style={styles.previewSection}
        >
          <div style={styles.previewHeader}>
            <div>
              <h2 style={styles.sectionTitle}>👁️ Prévisualisation</h2>
              <p style={styles.sectionSubtitle}>
                {estCarte
                  ? "Format carte scolaire : 85,6 × 54 mm."
                  : estRecu
                    ? "Format ticket de caisse : largeur 80 mm."
                    : "Format papier A4."}
              </p>
            </div>

            <div style={styles.previewActions}>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                style={styles.secondaryButton}
              >
                Fermer
              </button>

              <button
                type="button"
                onClick={imprimerDocument}
                disabled={impressionEnCours}
                style={styles.printButton}
              >
                🖨️ Imprimer
              </button>

              <button
                type="button"
                onClick={telechargerPDF}
                disabled={impressionEnCours}
                style={styles.downloadButton}
              >
                ⬇️ Télécharger PDF
              </button>
            </div>
          </div>

          <DocumentPreview
            eleve={eleveSelectionne}
            classe={nomClasse(eleveSelectionne.classe_id)}
            form={form}
            numero={numeroDocument}
            type={documentActuel}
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
      <div style={styles.statIcon}>{icon}</div>
      <div>
        <div style={styles.statTitle}>{title}</div>
        <div style={styles.statValue}>{value}</div>
        <div style={styles.statDescription}>{description}</div>
      </div>
    </div>
  )
}

// ============================================================
// PRÉVISUALISATION DU DOCUMENT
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
  if (form.typeDocument === "carte-scolaire") {
    return (
      <div className="documents-scolaires-card-preview" style={styles.cardPreview}>
        <div style={styles.cardTop}>
          <div style={styles.cardLogo}>🏫</div>
          <div style={styles.cardSchool}>
            <strong>ÉTABLISSEMENT SCOLAIRE</strong>
            <span>CARTE SCOLAIRE</span>
            <small>ANNÉE SCOLAIRE EN COURS</small>
          </div>
        </div>

        <div style={styles.cardBody}>
          <div style={styles.cardPhoto}>
            <span>{initialesEleve(eleve)}</span>
            <small>PHOTO</small>
          </div>

          <div style={styles.cardDetails}>
            <strong style={styles.cardName}>
              {nomCompletEleve(eleve).toUpperCase()}
            </strong>

            <div>
              <span>Matricule</span>
              <strong>{eleve.matricule || "Non défini"}</strong>
            </div>

            <div>
              <span>Classe</span>
              <strong>{classe}</strong>
            </div>

            <div>
              <span>Sexe</span>
              <strong>{eleve.sexe || "Non précisé"}</strong>
            </div>

            <div>
              <span>Né(e) le</span>
              <strong>{formaterDate(eleve.date_naissance)}</strong>
            </div>
          </div>
        </div>

        <div style={styles.cardBottom}>
          <span>JM GESTION • DOCUMENT SCOLAIRE</span>
          <strong>N° {numero}</strong>
        </div>
      </div>
    )
  }

  if (form.typeDocument === "recu-scolaire") {
    return (
      <div className="documents-scolaires-receipt-preview" style={styles.receiptPreview}>
        <div style={styles.receiptHeader}>
          <div style={styles.receiptLogo}>🏫</div>
          <strong>ÉTABLISSEMENT SCOLAIRE</strong>
          <span>REÇU DE PAIEMENT</span>
          <small>Gestion École — JM GESTION</small>
        </div>

        <div style={styles.receiptDivider} />

        <div style={styles.receiptLine}>
          <span>N° du reçu</span>
          <strong>{numero}</strong>
        </div>

        <div style={styles.receiptLine}>
          <span>Date</span>
          <strong>{formaterDate(form.dateDocument)}</strong>
        </div>

        <div style={styles.receiptDivider} />

        <div style={styles.receiptLine}>
          <span>Élève</span>
          <strong>{nomCompletEleve(eleve)}</strong>
        </div>

        <div style={styles.receiptLine}>
          <span>Matricule</span>
          <strong>{eleve.matricule || "Non défini"}</strong>
        </div>

        <div style={styles.receiptLine}>
          <span>Classe</span>
          <strong>{classe}</strong>
        </div>

        <div style={styles.receiptDivider} />

        <div style={styles.receiptLine}>
          <span>Motif</span>
          <strong>{form.objet}</strong>
        </div>

        {form.observation && (
          <div style={styles.receiptObservation}>
            Observation : {form.observation}
          </div>
        )}

        <div style={styles.receiptAmount}>
          <span>MONTANT PAYÉ</span>
          <strong>{formaterMontant(form.montant, form.devise)}</strong>
        </div>

        <div style={styles.receiptFooter}>
          <span>Fait à {form.lieu || "........................"}</span>
          <span>Signature / Cachet</span>
          <div style={styles.receiptSignature} />
          <small>Merci pour votre paiement.</small>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.paper}>
      <div style={styles.paperHeader}>
        <div style={styles.logoPlaceholder}>🏫</div>

        <div style={styles.schoolHeader}>
          <div style={styles.republicTitle}>
            RÉPUBLIQUE DÉMOCRATIQUE DU CONGO
          </div>
          <h2>ÉTABLISSEMENT SCOLAIRE</h2>
          <div>Direction Générale</div>
          <div>Gestion École — JM GESTION</div>
        </div>

        <div style={styles.documentNumber}>N° {numero}</div>
      </div>

      <div style={styles.paperLine} />

      <h1 style={styles.paperTitle}>{type.nom.toUpperCase()}</h1>

      <div style={styles.paperContent}>
        <p>
          Nous soussigné(e), Direction de l'établissement, certifions par la
          présente que :
        </p>

        <div style={styles.studentIdentity}>
          <IdentityRow
            label="Nom complet"
            value={nomCompletEleve(eleve).toUpperCase()}
          />
          <IdentityRow
            label="Matricule"
            value={eleve.matricule || "Non défini"}
          />
          <IdentityRow label="Classe" value={classe} />

          {eleve.date_naissance && (
            <IdentityRow
              label="Date de naissance"
              value={formaterDate(eleve.date_naissance)}
            />
          )}

          {eleve.lieu_naissance && (
            <IdentityRow
              label="Lieu de naissance"
              value={eleve.lieu_naissance}
            />
          )}
        </div>

        <p style={styles.documentParagraph}>
          L'intéressé(e) est régulièrement inscrit(e) et/ou concerné(e) par le
          présent document pour l'année scolaire en cours.
        </p>

        <p style={styles.documentParagraph}>
          <strong>Objet :</strong> {form.objet}
        </p>

        {form.observation && (
          <p style={styles.documentParagraph}>
            <strong>Observation :</strong> {form.observation}
          </p>
        )}

        <p style={styles.documentParagraph}>
          Le présent document est délivré à l'intéressé(e) pour servir et valoir
          ce que de droit.
        </p>
      </div>

      <div style={styles.paperDate}>
        Fait à {form.lieu || "........................"}, le{" "}
        {formaterDateLongue(form.dateDocument)}
      </div>

      <div style={styles.signatures}>
        <div>
          <strong>Le Responsable scolaire</strong>
          <div style={styles.signatureSpace} />
          <span>Signature et cachet</span>
        </div>

        <div>
          <strong>La Direction</strong>
          <div style={styles.signatureSpace} />
          <span>Signature et cachet</span>
        </div>
      </div>

      <div style={styles.paperFooter}>
        Document N° {numero} — Document généré par JM GESTION
      </div>
    </div>
  )
}

function IdentityRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.identityRow}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

// ============================================================
// DOCUMENT HTML POUR IMPRESSION ET PDF
// ============================================================

function creerContenuImpression({
  eleve,
  classe,
  document: formulaire,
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
}): string {
  const nom = echapperHTML(nomCompletEleve(eleve))
  const classeHTML = echapperHTML(classe)
  const numeroHTML = echapperHTML(numero)
  const objetHTML = echapperHTML(formulaire.objet)
  const lieuHTML = echapperHTML(formulaire.lieu || "........................")
  const dateHTML = echapperHTML(date)
  const observationHTML = echapperHTML(formulaire.observation)
  const matriculeHTML = echapperHTML(eleve.matricule || "Non défini")
  const sexeHTML = echapperHTML(eleve.sexe || "Non précisé")
  const typeHTML = echapperHTML(type.nom)
  const montantHTML = echapperHTML(
    formaterMontant(formulaire.montant, formulaire.devise),
  )

  // ----------------------------------------------------------
  // CARTE SCOLAIRE : FORMAT 85,6 x 54 MM
  // ----------------------------------------------------------

  if (formulaire.typeDocument === "carte-scolaire") {
    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Carte scolaire - ${nom}</title>
<style>
  @page {
    size: 85.6mm 54mm;
    margin: 0;
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html, body {
    width: 85.6mm;
    height: 54mm;
    margin: 0;
    padding: 0;
    font-family: Arial, Helvetica, sans-serif;
    color: #172033;
    background: white;
  }

  .card {
    position: relative;
    width: 85.6mm;
    height: 54mm;
    overflow: hidden;
    padding: 3mm;
    background: #ffffff;
    border: .4mm solid #8F1D1D;
    border-radius: 2mm;
  }

  .top {
    display: flex;
    align-items: center;
    gap: 2mm;
    height: 12mm;
    padding-bottom: 2mm;
    border-bottom: 1mm solid #8F1D1D;
  }

  .logo {
    width: 10mm;
    height: 10mm;
    border-radius: 50%;
    background: #8F1D1D;
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16pt;
  }

  .school {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1mm;
  }

  .school strong {
    font-size: 8pt;
    color: #8F1D1D;
  }

  .school span {
    font-size: 7pt;
    font-weight: bold;
    letter-spacing: 1px;
  }

  .school small {
    font-size: 5.5pt;
    color: #64748b;
  }

  .body {
    display: flex;
    gap: 3mm;
    padding-top: 2.5mm;
  }

  .photo {
    width: 19mm;
    height: 25mm;
    flex-shrink: 0;
    border: .5mm solid #8F1D1D;
    border-radius: 1.5mm;
    background: #f4e2e2;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #8F1D1D;
  }

  .photo strong {
    font-size: 18pt;
  }

  .photo small {
    font-size: 5pt;
    margin-top: 1mm;
  }

  .details {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1.5mm;
  }

  .name {
    color: #8F1D1D;
    font-size: 8pt;
    font-weight: bold;
    text-transform: uppercase;
    border-bottom: .3mm solid #e2e8f0;
    padding-bottom: 1.5mm;
    overflow-wrap: anywhere;
  }

  .field {
    display: flex;
    gap: 1mm;
    align-items: baseline;
    font-size: 6.5pt;
  }

  .field span {
    color: #64748b;
    min-width: 15mm;
  }

  .field strong {
    color: #172033;
    overflow-wrap: anywhere;
  }

  .bottom {
    position: absolute;
    left: 3mm;
    right: 3mm;
    bottom: 2mm;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: .3mm solid #e2e8f0;
    padding-top: 1mm;
    font-size: 5.5pt;
    color: #64748b;
  }

  @media screen {
    body {
      margin: 20px auto;
      box-shadow: 0 5px 25px rgba(0,0,0,.2);
    }
  }

  @media print {
    html, body {
      width: 85.6mm;
      height: 54mm;
      margin: 0;
      padding: 0;
    }

    .card {
      border-radius: 0;
    }
  }
</style>
</head>
<body>
  <main class="card">
    <header class="top">
      <div class="logo">🏫</div>
      <div class="school">
        <strong>ÉTABLISSEMENT SCOLAIRE</strong>
        <span>CARTE SCOLAIRE</span>
        <small>ANNÉE SCOLAIRE EN COURS</small>
      </div>
    </header>

    <section class="body">
      <div class="photo">
        <strong>${echapperHTML(initialesEleve(eleve))}</strong>
        <small>PHOTO</small>
      </div>

      <div class="details">
        <div class="name">${nom.toUpperCase()}</div>

        <div class="field">
          <span>Matricule :</span>
          <strong>${matriculeHTML}</strong>
        </div>

        <div class="field">
          <span>Classe :</span>
          <strong>${classeHTML}</strong>
        </div>

        <div class="field">
          <span>Sexe :</span>
          <strong>${sexeHTML}</strong>
        </div>

        <div class="field">
          <span>Naissance :</span>
          <strong>${echapperHTML(formaterDate(eleve.date_naissance))}</strong>
        </div>
      </div>
    </section>

    <footer class="bottom">
      <span>JM GESTION • DOCUMENT SCOLAIRE</span>
      <strong>N° ${numeroHTML}</strong>
    </footer>
  </main>
</body>
</html>`
  }

  // ----------------------------------------------------------
  // REÇU SCOLAIRE : FORMAT TICKET 80 MM
  // ----------------------------------------------------------

  if (formulaire.typeDocument === "recu-scolaire") {
    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Reçu scolaire - ${nom}</title>
<style>
  @page {
    size: 80mm auto;
    margin: 3mm;
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html, body {
    margin: 0;
    padding: 0;
    font-family: Arial, Helvetica, sans-serif;
    color: #172033;
    background: white;
  }

  .receipt {
    width: 74mm;
    margin: 0 auto;
    padding: 2mm 1mm;
    font-size: 9pt;
  }

  .header {
    text-align: center;
    padding-bottom: 3mm;
  }

  .logo {
    width: 10mm;
    height: 10mm;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 2mm;
    border-radius: 50%;
    background: #8F1D1D;
    color: white;
    font-size: 17pt;
  }

  .header strong {
    display: block;
    font-size: 11pt;
    color: #8F1D1D;
  }

  .header span {
    display: block;
    margin-top: 1.5mm;
    font-weight: bold;
    font-size: 10pt;
  }

  .header small {
    display: block;
    margin-top: 1mm;
    color: #64748b;
    font-size: 7pt;
  }

  .divider {
    border-top: 1px dashed #64748b;
    margin: 2.5mm 0;
  }

  .line {
    display: flex;
    justify-content: space-between;
    gap: 3mm;
    margin: 2mm 0;
    font-size: 8.5pt;
  }

  .line span {
    color: #475569;
  }

  .line strong {
    text-align: right;
    overflow-wrap: anywhere;
  }

  .amount {
    margin: 4mm 0;
    padding: 3mm 2mm;
    border: 1px solid #8F1D1D;
    border-radius: 2mm;
    text-align: center;
  }

  .amount span {
    display: block;
    font-size: 8pt;
    color: #64748b;
    font-weight: bold;
  }

  .amount strong {
    display: block;
    margin-top: 2mm;
    font-size: 15pt;
    color: #8F1D1D;
  }

  .observation {
    margin: 2mm 0;
    font-size: 8pt;
    overflow-wrap: anywhere;
  }

  .footer {
    margin-top: 5mm;
    text-align: center;
    font-size: 8pt;
  }

  .signature {
    height: 12mm;
    margin-top: 2mm;
    border-bottom: 1px solid #64748b;
  }

  .thanks {
    margin-top: 4mm;
    font-size: 8pt;
    font-weight: bold;
  }

  @media screen {
    body {
      background: #e2e8f0;
      padding: 20px;
    }

    .receipt {
      padding: 8mm 5mm;
      background: white;
      box-shadow: 0 5px 25px rgba(0,0,0,.15);
    }
  }

  @media print {
    .receipt {
      width: 74mm;
      padding: 0;
    }
  }
</style>
</head>
<body>
  <main class="receipt">
    <header class="header">
      <div class="logo">🏫</div>
      <strong>ÉTABLISSEMENT SCOLAIRE</strong>
      <span>REÇU DE PAIEMENT</span>
      <small>Gestion École — JM GESTION</small>
    </header>

    <div class="divider"></div>

    <div class="line">
      <span>N° du reçu</span>
      <strong>${numeroHTML}</strong>
    </div>

    <div class="line">
      <span>Date</span>
      <strong>${dateHTML}</strong>
    </div>

    <div class="divider"></div>

    <div class="line">
      <span>Élève</span>
      <strong>${nom}</strong>
    </div>

    <div class="line">
      <span>Matricule</span>
      <strong>${matriculeHTML}</strong>
    </div>

    <div class="line">
      <span>Classe</span>
      <strong>${classeHTML}</strong>
    </div>

    <div class="divider"></div>

    <div class="line">
      <span>Motif</span>
      <strong>${objetHTML}</strong>
    </div>

    ${
      observationHTML
        ? `<div class="observation"><strong>Observation :</strong> ${observationHTML}</div>`
        : ""
    }

    <div class="amount">
      <span>MONTANT PAYÉ</span>
      <strong>${montantHTML}</strong>
    </div>

    <div class="line">
      <span>Lieu</span>
      <strong>${lieuHTML}</strong>
    </div>

    <footer class="footer">
      <strong>Signature et cachet</strong>
      <div class="signature"></div>
      <div class="thanks">Merci pour votre paiement.</div>
      <div style="margin-top:2mm;font-size:7pt;color:#64748b">
        Document N° ${numeroHTML}
      </div>
    </footer>
  </main>
</body>
</html>`
  }

  // ----------------------------------------------------------
  // AUTRES DOCUMENTS : FORMAT A4
  // ----------------------------------------------------------

  const dateNaissanceHTML = eleve.date_naissance
    ? `<div class="identity-row"><span>Date de naissance</span><strong>${echapperHTML(
        formaterDate(eleve.date_naissance),
      )}</strong></div>`
    : ""

  const lieuNaissanceHTML = eleve.lieu_naissance
    ? `<div class="identity-row"><span>Lieu de naissance</span><strong>${echapperHTML(
        eleve.lieu_naissance,
      )}</strong></div>`
    : ""

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${typeHTML} - ${nom}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 16mm;
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #172033;
    font-family: Arial, Helvetica, sans-serif;
  }

  .document {
    width: 100%;
    max-width: 800px;
    margin: 0 auto;
    padding: 12px;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
  }

  .logo {
    width: 70px;
    height: 70px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid #8F1D1D;
    border-radius: 50%;
    font-size: 30px;
  }

  .school {
    flex: 1;
    text-align: center;
    line-height: 1.6;
  }

  .republic {
    font-size: 11px;
    font-weight: bold;
  }

  .school h2 {
    margin: 5px 0;
    font-size: 19px;
    color: #8F1D1D;
  }

  .school div {
    font-size: 11px;
  }

  .numero {
    flex-shrink: 0;
    font-size: 11px;
    font-weight: bold;
  }

  .line {
    height: 3px;
    margin: 15px 0;
    background: #8F1D1D;
  }

  .title {
    margin: 30px 0;
    text-align: center;
    font-size: 21px;
    text-decoration: underline;
    text-underline-offset: 5px;
  }

  .content {
    font-size: 13px;
    line-height: 1.8;
  }

  .identity {
    margin: 20px 0;
    padding: 16px;
    border: 1px solid #cbd5e1;
    border-left: 4px solid #8F1D1D;
    border-radius: 5px;
    background: #fafafa;
  }

  .identity-row {
    display: flex;
    gap: 12px;
    margin-bottom: 10px;
    align-items: baseline;
  }

  .identity-row:last-child {
    margin-bottom: 0;
  }

  .identity-row span {
    width: 165px;
    flex-shrink: 0;
    font-weight: bold;
  }

  .identity-row strong {
    flex: 1;
  }

  .paragraph {
    margin: 16px 0;
    text-align: justify;
  }

  .date {
    margin-top: 30px;
    text-align: right;
    font-size: 12px;
  }

  .signatures {
    display: flex;
    justify-content: space-between;
    gap: 35px;
    margin-top: 65px;
    text-align: center;
    font-size: 12px;
  }

  .signature {
    width: 45%;
  }

  .signature-space {
    height: 65px;
  }

  .footer {
    margin-top: 45px;
    padding-top: 9px;
    border-top: 1px solid #cbd5e1;
    text-align: center;
    color: #64748b;
    font-size: 9px;
  }

  @media screen {
    body {
      padding: 20px;
      background: #e2e8f0;
    }

    .document {
      min-height: 260mm;
      padding: 22mm 18mm;
      background: white;
      box-shadow: 0 8px 30px rgba(15, 23, 42, 0.15);
    }
  }

  @media print {
    body {
      background: white;
    }

    .document {
      max-width: none;
      padding: 0;
      box-shadow: none;
    }

    .identity,
    .line,
    .logo {
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .identity,
    .signatures,
    .date {
      break-inside: avoid;
    }
  }
</style>
</head>
<body>
  <main class="document">
    <header class="header">
      <div class="logo">🏫</div>

      <div class="school">
        <div class="republic">RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</div>
        <h2>ÉTABLISSEMENT SCOLAIRE</h2>
        <div>Direction Générale</div>
        <div>Gestion École — JM GESTION</div>
      </div>

      <div class="numero">N° ${numeroHTML}</div>
    </header>

    <div class="line"></div>

    <h1 class="title">${typeHTML.toUpperCase()}</h1>

    <section class="content">
      <p>Nous soussigné(e), Direction de l'établissement, certifions par la présente que :</p>

      <div class="identity">
        <div class="identity-row">
          <span>Nom complet</span>
          <strong>${nom.toUpperCase()}</strong>
        </div>

        <div class="identity-row">
          <span>Matricule</span>
          <strong>${matriculeHTML}</strong>
        </div>

        <div class="identity-row">
          <span>Classe</span>
          <strong>${classeHTML}</strong>
        </div>

        ${dateNaissanceHTML}
        ${lieuNaissanceHTML}
      </div>

      <p class="paragraph">
        L'intéressé(e) est régulièrement inscrit(e) et/ou concerné(e) par le présent document pour l'année scolaire en cours.
      </p>

      <p class="paragraph"><strong>Objet :</strong> ${objetHTML}</p>

      ${
        observationHTML
          ? `<p class="paragraph"><strong>Observation :</strong> ${observationHTML}</p>`
          : ""
      }

      <p class="paragraph">
        Le présent document est délivré à l'intéressé(e) pour servir et valoir ce que de droit.
      </p>
    </section>

    <div class="date">
      Fait à ${lieuHTML}, le ${dateHTML}
    </div>

    <section class="signatures">
      <div class="signature">
        <strong>Le Responsable scolaire</strong>
        <div class="signature-space"></div>
        Signature et cachet
      </div>

      <div class="signature">
        <strong>La Direction</strong>
        <div class="signature-space"></div>
        Signature et cachet
      </div>
    </section>

    <footer class="footer">
      Document N° ${numeroHTML} — Document généré par JM GESTION
    </footer>
  </main>
</body>
</html>`
}

// ============================================================
// STYLES DE L'INTERFACE
// ============================================================

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: 24,
    background: "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 20,
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow: "0 8px 25px rgba(15, 23, 42, 0.06)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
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
    background: "#8F1D1D",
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
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    lineHeight: 1.5,
  },

  dismissButton: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "#9a3412",
    fontSize: 22,
    cursor: "pointer",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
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
    boxShadow: "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 46,
    height: 46,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f4e2e2",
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

  formatInfo: {
    padding: 18,
    marginBottom: 20,
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 16,
  },

  formatGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 12,
    marginTop: 13,
  },

  section: {
    padding: 20,
    marginBottom: 20,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    boxShadow: "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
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
    color: "#172033",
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
    minWidth: 0,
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
    color: "#172033",
  },

  studentAvatar: {
    width: 43,
    height: 43,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#f4e2e2",
    color: "#8F1D1D",
    fontWeight: 850,
    fontSize: 15,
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
    flexWrap: "wrap",
    gap: 13,
    padding: 16,
    marginBottom: 20,
    background: "linear-gradient(135deg, #f4e2e2, #ffffff)",
    border: "1px solid #e5bcbc",
    borderRadius: 15,
  },

  selectedAvatar: {
    width: 50,
    height: 50,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#8F1D1D",
    color: "#ffffff",
    fontWeight: 850,
    fontSize: 17,
  },

  selectedInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    flex: 1,
  },

  changeButton: {
    border: "1px solid #e5bcbc",
    background: "#ffffff",
    color: "#8F1D1D",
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

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    minWidth: 0,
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
    background: "#f4e2e2",
    fontSize: 20,
  },

  formStudentInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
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
    flexWrap: "wrap",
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
    background: "#475569",
    color: "#ffffff",
    padding: "12px 17px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  downloadButton: {
    border: "none",
    background: "#8F1D1D",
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
    overflow: "auto",
  },

  previewHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 15,
    marginBottom: 20,
  },

  previewActions: {
    display: "flex",
    flexWrap: "wrap",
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

  // FORMAT A4

  paper: {
    width: "100%",
    maxWidth: 850,
    minHeight: 1050,
    margin: "0 auto",
    padding: 55,
    boxSizing: "border-box",
    background: "#ffffff",
    boxShadow: "0 15px 40px rgba(15, 23, 42, 0.15)",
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
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "2px solid #8F1D1D",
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
    height: 3,
    margin: "15px 0",
    background: "#8F1D1D",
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
    background: "#fafafa",
    border: "1px solid #cbd5e1",
    borderLeft: "4px solid #8F1D1D",
    borderRadius: 9,
  },

  identityRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
    paddingBottom: 7,
    borderBottom: "1px solid #e2e8f0",
  },

  documentParagraph: {
    margin: "17px 0",
    textAlign: "justify",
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

  // FORMAT CARTE

  cardPreview: {
    position: "relative",
    boxSizing: "border-box",
    padding: 11,
    overflow: "hidden",
    background: "#ffffff",
    border: "2px solid #8F1D1D",
    borderRadius: 12,
    boxShadow: "0 10px 25px rgba(15,23,42,.16)",
    color: "#172033",
  },

  cardTop: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    height: "24%",
    paddingBottom: 7,
    borderBottom: "3px solid #8F1D1D",
  },

  cardLogo: {
    width: 37,
    height: 37,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderRadius: "50%",
    background: "#8F1D1D",
    color: "#fff",
    fontSize: 19,
  },

  cardSchool: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
  },

  cardBody: {
    display: "flex",
    gap: 10,
    paddingTop: 8,
  },

  cardPhoto: {
    width: 66,
    height: 88,
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    border: "2px solid #8F1D1D",
    borderRadius: 5,
    background: "#f4e2e2",
    color: "#8F1D1D",
  },

  cardDetails: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 5,
    flex: 1,
    minWidth: 0,
    fontSize: 10,
  },

  cardName: {
    color: "#8F1D1D",
    fontSize: 11,
    overflowWrap: "anywhere",
    paddingBottom: 4,
    borderBottom: "1px solid #e2e8f0",
  },

  cardBottom: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 6,
    display: "flex",
    justifyContent: "space-between",
    gap: 5,
    paddingTop: 4,
    borderTop: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: 8,
  },

  // FORMAT REÇU

  receiptPreview: {
    boxSizing: "border-box",
    padding: 17,
    background: "#ffffff",
    border: "1px solid #cbd5e1",
    boxShadow: "0 10px 25px rgba(15,23,42,.15)",
    color: "#172033",
    fontFamily: "Arial, sans-serif",
    fontSize: 12,
  },

  receiptHeader: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    textAlign: "center",
  },

  receiptLogo: {
    width: 38,
    height: 38,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#8F1D1D",
    borderRadius: "50%",
    color: "#fff",
    fontSize: 20,
  },

  receiptDivider: {
    borderTop: "1px dashed #64748b",
    margin: "11px 0",
  },

  receiptLine: {
    display: "flex",
    justifyContent: "space-between",
    gap: 8,
    margin: "7px 0",
    fontSize: 11,
  },

  receiptObservation: {
    margin: "8px 0",
    fontSize: 10,
    overflowWrap: "anywhere",
  },

  receiptAmount: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
    padding: 10,
    margin: "12px 0",
    border: "1px solid #8F1D1D",
    borderRadius: 6,
    color: "#8F1D1D",
  },

  receiptFooter: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 5,
    marginTop: 15,
    textAlign: "center",
  },

  receiptSignature: {
    width: "75%",
    height: 45,
    borderBottom: "1px solid #64748b",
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
