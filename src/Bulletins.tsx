import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  annee_scolaire: string | null
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
}

type Matiere = {
  id: string
  nom: string
  code: string | null
  coefficient: number | null
}

type Periode = {
  id: string
  nom: string
  code: string | null
  annee_scolaire: string | null
  type: string | null
  date_debut: string | null
  date_fin: string | null
  actif: boolean | null
}

type Note = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string | null
  matiere_id: string
  type_epreuve_id: string | null
  cotation_id: string | null
  periode_id: string | null
  annee_scolaire: string | null
  note: number | null
  bareme: number | null
  coefficient: number | null
  date_note: string | null
  observation: string | null
  actif: boolean | null
  created_at: string
}

type LigneBulletin = {
  matiere: Matiere
  notes: Note[]
  noteBrute: number
  bareme: number
  noteSur20: number
  pourcentage: number
  coefficient: number
  points: number
  observation: string
  nombreEvaluations: number
}

// ============================================================
// OUTILS
// ============================================================

function formatNumber(
  value: number,
  decimals = 2
) {
  if (!Number.isFinite(value)) return "0"

  return value.toLocaleString("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function nomEleve(eleve: Eleve | null) {
  if (!eleve) return ""

  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function getDecision(moyenne: number) {
  if (moyenne >= 16) return "Très bon"
  if (moyenne >= 14) return "Très satisfaisant"
  if (moyenne >= 12) return "Satisfaisant"
  if (moyenne >= 10) return "Admis"
  if (moyenne >= 8) return "Insuffisant"

  return "Échec"
}

function getAppreciation(moyenne: number) {
  if (moyenne >= 16) {
    return "Excellent travail"
  }

  if (moyenne >= 14) {
    return "Très bon travail"
  }

  if (moyenne >= 12) {
    return "Bon travail"
  }

  if (moyenne >= 10) {
    return "Travail satisfaisant"
  }

  if (moyenne >= 8) {
    return "Peut mieux faire"
  }

  return "Des efforts supplémentaires sont nécessaires"
}

function getMention(moyenne: number) {
  if (moyenne >= 18) return "Distinction"
  if (moyenne >= 16) return "Très bien"
  if (moyenne >= 14) return "Bien"
  if (moyenne >= 12) return "Assez bien"
  if (moyenne >= 10) return "Passable"

  return "Insuffisant"
}

function formatDate(date: string | null) {
  if (!date) return "—"

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return date
  }

  return parsed.toLocaleDateString("fr-FR")
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Bulletins({
  establishmentId,
  onBack,
}: Props) {
  // ----------------------------------------------------------
  // DONNÉES
  // ----------------------------------------------------------

  const [classes, setClasses] = useState<Classe[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [periodes, setPeriodes] = useState<Periode[]>([])
  const [notes, setNotes] = useState<Note[]>([])

  // ----------------------------------------------------------
  // SÉLECTIONS
  // ----------------------------------------------------------

  const [selectedClasseId, setSelectedClasseId] =
    useState("")

  const [selectedEleveId, setSelectedEleveId] =
    useState("")

  const [selectedPeriodeId, setSelectedPeriodeId] =
    useState("")

  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [loading, setLoading] =
    useState(true)

  const [loadingBulletin, setLoadingBulletin] =
    useState(false)

  const [error, setError] =
    useState("")

  const [schoolName, setSchoolName] =
    useState("Établissement scolaire")

  // Adresse fixe par défaut.
  // Elle n'était jamais modifiée dans le composant.
  const schoolAddress =
    "République Démocratique du Congo"

  const [showAllSubjects, setShowAllSubjects] =
    useState(true)

  const [showDetails, setShowDetails] =
    useState(false)

  // ----------------------------------------------------------
  // CLASSE SÉLECTIONNÉE
  // ----------------------------------------------------------

  const selectedClasse = useMemo(
    () =>
      classes.find(
        (classe) =>
          classe.id === selectedClasseId
      ) || null,
    [classes, selectedClasseId]
  )

  // ----------------------------------------------------------
  // ÉLÈVE SÉLECTIONNÉ
  // ----------------------------------------------------------

  const selectedEleve = useMemo(
    () =>
      eleves.find(
        (eleve) =>
          eleve.id === selectedEleveId
      ) || null,
    [eleves, selectedEleveId]
  )

  // ----------------------------------------------------------
  // PÉRIODE SÉLECTIONNÉE
  // ----------------------------------------------------------

  const selectedPeriode = useMemo(
    () =>
      periodes.find(
        (periode) =>
          periode.id === selectedPeriodeId
      ) || null,
    [periodes, selectedPeriodeId]
  )

  // ----------------------------------------------------------
  // ÉLÈVES DE LA CLASSE
  // ----------------------------------------------------------

  const filteredEleves = useMemo(() => {
    if (!selectedClasseId) {
      return []
    }

    return eleves
      .filter(
        (eleve) =>
          eleve.classe_id === selectedClasseId
      )
      .sort((a, b) =>
        nomEleve(a).localeCompare(
          nomEleve(b),
          "fr"
        )
      )
  }, [eleves, selectedClasseId])

  // ==========================================================
  // LIGNES DU BULLETIN
  // ==========================================================

  const lignesBulletin =
    useMemo<LigneBulletin[]>(() => {
      return matieres
        .map((matiere) => {
          const notesMatiere = notes.filter(
            (note) =>
              note.matiere_id === matiere.id &&
              note.actif !== false
          )

          if (
            notesMatiere.length === 0 &&
            !showAllSubjects
          ) {
            return null
          }

          // --------------------------------------------------
          // Moyenne de la matière
          // --------------------------------------------------

          let totalPointsBruts = 0
          let totalBaremes = 0

          notesMatiere.forEach((note) => {
            const valeur = Number(
              note.note ?? 0
            )

            const bareme = Number(
              note.bareme ?? 20
            )

            if (bareme > 0) {
              totalPointsBruts += valeur
              totalBaremes += bareme
            }
          })

          const noteBrute =
            totalPointsBruts

          const bareme =
            totalBaremes > 0
              ? totalBaremes
              : 20

          const noteSur20 =
            totalBaremes > 0
              ? (totalPointsBruts /
                  totalBaremes) *
                20
              : 0

          const pourcentage =
            totalBaremes > 0
              ? (totalPointsBruts /
                  totalBaremes) *
                100
              : 0

          const coefficient =
            Number(
              notesMatiere[0]?.coefficient ??
                matiere.coefficient ??
                1
            ) || 1

          const points =
            noteSur20 * coefficient

          const observation =
            notesMatiere
              .map(
                (note) =>
                  note.observation?.trim() || ""
              )
              .filter(Boolean)
              .join(" • ")

          return {
            matiere,
            notes: notesMatiere,
            noteBrute,
            bareme,
            noteSur20,
            pourcentage,
            coefficient,
            points,
            observation,
            nombreEvaluations:
              notesMatiere.length,
          }
        })
        .filter(
          (
            ligne
          ): ligne is LigneBulletin =>
            ligne !== null
        )
    }, [
      matieres,
      notes,
      showAllSubjects,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const lignesAvecNotes =
      lignesBulletin.filter(
        (ligne) =>
          ligne.notes.length > 0
      )

    const totalNotes =
      lignesAvecNotes.reduce(
        (total, ligne) =>
          total + ligne.noteBrute,
        0
      )

    const totalBaremes =
      lignesAvecNotes.reduce(
        (total, ligne) =>
          total + ligne.bareme,
        0
      )

    const totalCoefficients =
      lignesAvecNotes.reduce(
        (total, ligne) =>
          total + ligne.coefficient,
        0
      )

    const totalPoints =
      lignesAvecNotes.reduce(
        (total, ligne) =>
          total + ligne.points,
        0
      )

    const moyenne =
      totalCoefficients > 0
        ? totalPoints /
          totalCoefficients
        : 0

    const pourcentageGeneral =
      (moyenne / 20) * 100

    const tauxEvaluation =
      matieres.length > 0
        ? (lignesAvecNotes.length /
            matieres.length) *
          100
        : 0

    const nombreEvaluations =
      lignesAvecNotes.reduce(
        (total, ligne) =>
          total +
          ligne.nombreEvaluations,
        0
      )

    return {
      lignesAvecNotes,
      totalNotes,
      totalBaremes,
      totalCoefficients,
      totalPoints,
      moyenne,
      pourcentageGeneral,
      tauxEvaluation,
      nombreEvaluations,
    }
  }, [
    lignesBulletin,
    matieres.length,
  ])

  // ==========================================================
  // DÉCISION
  // ==========================================================

  const moyenne =
    statistiques.moyenne

  const decision =
    statistiques.lignesAvecNotes.length >
    0
      ? getDecision(moyenne)
      : "Non évalué"

  const appreciation =
    statistiques.lignesAvecNotes.length >
    0
      ? getAppreciation(moyenne)
      : "Aucune note disponible pour cette période"

  const mention =
    statistiques.lignesAvecNotes.length >
    0
      ? getMention(moyenne)
      : "—"

  // ==========================================================
  // CHARGEMENT INITIAL
  // ==========================================================

  async function loadInitialData() {
    setLoading(true)
    setError("")

    try {
      const [
        classesResult,
        elevesResult,
        matieresResult,
        periodesResult,
        establishmentResult,
      ] = await Promise.all([
        // ----------------------------------------------------
        // CLASSES
        // ----------------------------------------------------

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section, annee_scolaire"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .eq("actif", true)
          .order("nom"),

        // ----------------------------------------------------
        // ÉLÈVES
        // ----------------------------------------------------

        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .eq("actif", true)
          .order("nom"),

        // ----------------------------------------------------
        // MATIÈRES
        // ----------------------------------------------------

        supabase
          .from("matieres")
          .select(
            "id, nom, code, coefficient"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .eq("actif", true)
          .order("nom"),

        // ----------------------------------------------------
        // PÉRIODES
        // ----------------------------------------------------

        supabase
          .from("periodes")
          .select(
            "id, nom, code, annee_scolaire, type, date_debut, date_fin, actif"
          )
          .eq(
            "establishment_id",
            establishmentId
          )
          .eq("actif", true)
          .order("date_debut", {
            ascending: true,
          }),

        // ----------------------------------------------------
        // ÉTABLISSEMENT
        // ----------------------------------------------------

        supabase
          .from("etablissements")
          .select("nom")
          .eq(
            "id",
            establishmentId
          )
          .maybeSingle(),
      ])

      if (classesResult.error) {
        throw classesResult.error
      }

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (matieresResult.error) {
        throw matieresResult.error
      }

      if (periodesResult.error) {
        throw periodesResult.error
      }

      if (establishmentResult.error) {
        throw establishmentResult.error
      }

      const classesData =
        classesResult.data || []

      const elevesData =
        elevesResult.data || []

      const matieresData =
        matieresResult.data || []

      const periodesData =
        periodesResult.data || []

      setClasses(classesData)
      setEleves(elevesData)
      setMatieres(matieresData)
      setPeriodes(periodesData)

      if (
        establishmentResult.data?.nom
      ) {
        setSchoolName(
          establishmentResult.data.nom
        )
      }

      // ------------------------------------------------------
      // CLASSE PAR DÉFAUT
      // ------------------------------------------------------

      if (classesData.length > 0) {
        setSelectedClasseId(
          classesData[0].id
        )
      }

      // ------------------------------------------------------
      // PÉRIODE PAR DÉFAUT
      // ------------------------------------------------------

      if (periodesData.length > 0) {
        setSelectedPeriodeId(
          periodesData[0].id
        )
      }
    } catch (err) {
      console.error(err)

      const message =
        err instanceof Error
          ? err.message
          : "Impossible de charger les données scolaires."

      setError(message)
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // CHARGEMENT DES NOTES
  // ==========================================================

  async function loadNotes(
    eleveId: string,
    periodeId: string
  ) {
    if (!eleveId || !periodeId) {
      setNotes([])
      return
    }

    setLoadingBulletin(true)
    setError("")

    try {
      const {
        data,
        error: notesError,
      } = await supabase
        .from("notes")
        .select(
          `
          id,
          establishment_id,
          eleve_id,
          classe_id,
          matiere_id,
          type_epreuve_id,
          cotation_id,
          periode_id,
          annee_scolaire,
          note,
          bareme,
          coefficient,
          date_note,
          observation,
          actif,
          created_at
        `
        )
        .eq(
          "establishment_id",
          establishmentId
        )
        .eq("eleve_id", eleveId)
        .eq("periode_id", periodeId)
        .order("date_note", {
          ascending: true,
        })
        .order("created_at", {
          ascending: true,
        })

      if (notesError) {
        throw notesError
      }

      setNotes(data || [])
    } catch (err) {
      console.error(err)

      setNotes([])

      const message =
        err instanceof Error
          ? err.message
          : "Impossible de charger les notes de cet élève."

      setError(message)
    } finally {
      setLoadingBulletin(false)
    }
  }

  // ==========================================================
  // EFFECTS
  // ==========================================================

  useEffect(() => {
    loadInitialData()
  }, [establishmentId])

  useEffect(() => {
    if (!selectedEleveId) {
      setNotes([])
      return
    }

    if (!selectedPeriodeId) {
      setNotes([])
      return
    }

    loadNotes(
      selectedEleveId,
      selectedPeriodeId
    )
  }, [
    selectedEleveId,
    selectedPeriodeId,
    establishmentId,
  ])

  // ==========================================================
  // CHANGEMENT DE CLASSE
  // ==========================================================

  function handleClasseChange(
    value: string
  ) {
    setSelectedClasseId(value)
    setSelectedEleveId("")
    setNotes([])
  }

  // ==========================================================
  // CHANGEMENT D'ÉLÈVE
  // ==========================================================

  function handleEleveChange(
    value: string
  ) {
    setSelectedEleveId(value)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerBulletin() {
    if (!selectedEleve) {
      alert(
        "Veuillez sélectionner un élève."
      )
      return
    }

    window.print()
  }

  // ==========================================================
  // ANNÉE SCOLAIRE
  // ==========================================================

  const anneeScolaire =
    selectedPeriode?.annee_scolaire ||
    selectedClasse?.annee_scolaire ||
    "2026-2027"

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} />

          <h2>
            Chargement des bulletins...
          </h2>

          <p>
            Préparation des données scolaires.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          STYLES D'IMPRESSION
      ====================================================== */}

      <style>
        {`
          @keyframes bulletinSpin {
            from {
              transform: rotate(0deg);
            }

            to {
              transform: rotate(360deg);
            }
          }

          @media print {
            html,
            body {
              margin: 0 !important;
              padding: 0 !important;
              background: white !important;
            }

            body {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }

            .no-print {
              display: none !important;
            }

            .bulletin-print {
              display: block !important;
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 8mm !important;
              border: none !important;
              border-radius: 0 !important;
              box-shadow: none !important;
              background: white !important;
            }

            .print-table {
              width: 100% !important;
              font-size: 9px !important;
            }

            @page {
              size: A4 portrait;
              margin: 6mm;
            }
          }

          @media (max-width: 900px) {
            .bulletin-controls-grid {
              grid-template-columns: 1fr !important;
            }

            .bulletin-header-grid {
              grid-template-columns: 70px 1fr !important;
            }

            .bulletin-document-info {
              grid-column: 1 / -1 !important;
              text-align: left !important;
            }

            .bulletin-student-grid {
              grid-template-columns: 1fr !important;
            }

            .bulletin-summary-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }

            .bulletin-result-grid {
              grid-template-columns: 1fr !important;
            }

            .bulletin-signatures {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 600px) {
            .bulletin-summary-grid {
              grid-template-columns: 1fr !important;
            }

            .bulletin-topbar {
              flex-direction: column !important;
              align-items: stretch !important;
            }

            .bulletin-top-title {
              text-align: center !important;
            }
          }
        `}
      </style>

      {/* ======================================================
          BARRE SUPÉRIEURE
      ====================================================== */}

      <div
        className="no-print bulletin-topbar"
        style={styles.topBar}
      >
        <button
          onClick={onBack}
          style={styles.backButton}
        >
          ← Retour au tableau de bord
        </button>

        <div
          className="bulletin-top-title"
          style={styles.topTitle}
        >
          📄 Bulletins scolaires
        </div>

        <button
          onClick={imprimerBulletin}
          style={styles.printButton}
        >
          🖨️ Imprimer le bulletin
        </button>
      </div>

      {/* ======================================================
          PANNEAU DE CONTRÔLE
      ====================================================== */}

      <div
        className="no-print"
        style={styles.controlPanel}
      >
        <div>
          <div style={styles.titleRow}>
            <div>
              <h1 style={styles.mainTitle}>
                📄 Bulletins scolaires
              </h1>

              <p style={styles.subtitle}>
                Génération automatique,
                consultation et impression
                professionnelle des bulletins.
              </p>
            </div>

            <div style={styles.controlBadge}>
              {notes.length} note
              {notes.length !== 1
                ? "s"
                : ""}
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------
            SÉLECTIONS
        ---------------------------------------------------- */}

        <div
          className="bulletin-controls-grid"
          style={styles.controlsGrid}
        >
          {/* CLASSE */}

          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              Classe
            </label>

            <select
              value={selectedClasseId}
              onChange={(event) =>
                handleClasseChange(
                  event.target.value
                )
              }
              style={styles.select}
            >
              <option value="">
                Sélectionner une classe
              </option>

              {classes.map((classe) => (
                <option
                  key={classe.id}
                  value={classe.id}
                >
                  {classe.nom}

                  {classe.section
                    ? ` — ${classe.section}`
                    : ""}
                </option>
              ))}
            </select>
          </div>

          {/* ÉLÈVE */}

          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              Élève
            </label>

            <select
              value={selectedEleveId}
              onChange={(event) =>
                handleEleveChange(
                  event.target.value
                )
              }
              style={styles.select}
              disabled={!selectedClasseId}
            >
              <option value="">
                Sélectionner un élève
              </option>

              {filteredEleves.map(
                (eleve) => (
                  <option
                    key={eleve.id}
                    value={eleve.id}
                  >
                    {nomEleve(eleve)}

                    {eleve.matricule
                      ? ` — ${eleve.matricule}`
                      : ""}
                  </option>
                )
              )}
            </select>
          </div>

          {/* PÉRIODE */}

          <div style={styles.fieldGroup}>
            <label style={styles.label}>
              Période scolaire
            </label>

            {periodes.length > 0 ? (
              <select
                value={selectedPeriodeId}
                onChange={(event) =>
                  setSelectedPeriodeId(
                    event.target.value
                  )
                }
                style={styles.select}
              >
                {periodes.map(
                  (periode) => (
                    <option
                      key={periode.id}
                      value={periode.id}
                    >
                      {periode.nom}

                      {periode.annee_scolaire
                        ? ` — ${periode.annee_scolaire}`
                        : ""}
                    </option>
                  )
                )}
              </select>
            ) : (
              <div
                style={styles.warningSelect}
              >
                Aucune période configurée
              </div>
            )}
          </div>
        </div>

        {/* ----------------------------------------------------
            OPTIONS
        ---------------------------------------------------- */}

        <div style={styles.optionsBar}>
          <label
            style={styles.checkboxLabel}
          >
            <input
              type="checkbox"
              checked={showAllSubjects}
              onChange={(event) =>
                setShowAllSubjects(
                  event.target.checked
                )
              }
            />

            <span>
              Afficher également les matières
              non évaluées
            </span>
          </label>

          <button
            type="button"
            onClick={() => {
              if (
                selectedEleveId &&
                selectedPeriodeId
              ) {
                loadNotes(
                  selectedEleveId,
                  selectedPeriodeId
                )
              }
            }}
            style={styles.refreshButton}
          >
            🔄 Actualiser les notes
          </button>
        </div>

        {/* ----------------------------------------------------
            ERREUR
        ---------------------------------------------------- */}

        {error && (
          <div style={styles.errorBox}>
            <strong>
              ⚠️ Problème :
            </strong>{" "}
            {error}
          </div>
        )}

        {/* ----------------------------------------------------
            INFORMATION
        ---------------------------------------------------- */}

        {!selectedClasseId && (
          <div style={styles.infoBox}>
            ℹ️ Sélectionnez une classe
            pour commencer.
          </div>
        )}

        {selectedClasseId &&
          filteredEleves.length === 0 && (
            <div style={styles.infoBox}>
              ℹ️ Aucun élève actif n'est
              enregistré dans cette classe.
            </div>
          )}

        {selectedEleve &&
          selectedPeriode && (
            <div style={styles.successBox}>
              ✓ Bulletin de{" "}
              <strong>
                {nomEleve(selectedEleve)}
              </strong>{" "}
              —{" "}
              <strong>
                {selectedPeriode.nom}
              </strong>
            </div>
          )}
      </div>

      {/* ======================================================
          ÉTAT VIDE
      ====================================================== */}

      {!selectedEleve ? (
        <div
          className="no-print"
          style={styles.emptyState}
        >
          <div style={styles.emptyIcon}>
            📄
          </div>

          <h2>
            Bulletin scolaire
          </h2>

          <p>
            Sélectionnez une classe, un
            élève et une période pour
            afficher son bulletin.
          </p>
        </div>
      ) : (
        /* ====================================================
           BULLETIN
        ==================================================== */

        <div
          className="bulletin-print"
          style={styles.bulletin}
        >
          {/* ================================================
              EN-TÊTE ÉTABLISSEMENT
          ================================================= */}

          <div
            className="bulletin-header-grid"
            style={styles.schoolHeader}
          >
            <div style={styles.schoolLogo}>
              JM
            </div>

            <div
              style={styles.schoolIdentity}
            >
              <h1
                style={styles.schoolName}
              >
                {schoolName}
              </h1>

              <div
                style={styles.schoolSub}
              >
                ÉTABLISSEMENT SCOLAIRE
              </div>

              <div
                style={styles.schoolAddress}
              >
                {schoolAddress}
              </div>
            </div>

            <div
              className="bulletin-document-info"
              style={styles.documentInfo}
            >
              <div
                style={styles.documentLabel}
              >
                BULLETIN SCOLAIRE
              </div>

              <div
                style={styles.documentPeriod}
              >
                {selectedPeriode?.nom ||
                  "Période scolaire"}
              </div>

              <div
                style={styles.documentYear}
              >
                Année scolaire :{" "}
                {anneeScolaire}
              </div>
            </div>
          </div>

          <div style={styles.separator} />

          {/* ================================================
              IDENTITÉ DE L'ÉLÈVE
          ================================================= */}

          <div
            className="bulletin-student-grid"
            style={styles.studentCard}
          >
            <div
              style={styles.studentMain}
            >
              <div
                style={styles.studentLabel}
              >
                ÉLÈVE
              </div>

              <div
                style={styles.studentName}
              >
                {nomEleve(
                  selectedEleve
                )}
              </div>

              <div
                style={styles.studentMeta}
              >
                Matricule :{" "}
                <strong>
                  {selectedEleve.matricule ||
                    "Non attribué"}
                </strong>
              </div>
            </div>

            <div
              style={styles.studentDetails}
            >
              <div>
                <span
                  style={styles.detailLabel}
                >
                  Classe
                </span>

                <strong>
                  {selectedClasse?.nom ||
                    "—"}
                </strong>
              </div>

              <div>
                <span
                  style={styles.detailLabel}
                >
                  Niveau
                </span>

                <strong>
                  {selectedClasse?.niveau ||
                    "—"}
                </strong>
              </div>

              <div>
                <span
                  style={styles.detailLabel}
                >
                  Section
                </span>

                <strong>
                  {selectedClasse?.section ||
                    "—"}
                </strong>
              </div>
            </div>
          </div>

          {/* ================================================
              CHARGEMENT
          ================================================= */}

          {loadingBulletin ? (
            <div
              style={
                styles.bulletinLoading
              }
            >
              <div
                style={styles.spinner}
              />

              <p>
                Chargement des notes...
              </p>
            </div>
          ) : (
            <>
              {/* ============================================
                  TABLEAU DES MATIÈRES
              ============================================= */}

              <div
                style={styles.tableWrapper}
              >
                <table
                  className="print-table"
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th
                        style={
                          styles.thNumber
                        }
                      >
                        #
                      </th>

                      <th
                        style={
                          styles.thSubject
                        }
                      >
                        Matière
                      </th>

                      <th
                        style={styles.th}
                      >
                        Note
                      </th>

                      <th
                        style={styles.th}
                      >
                        %
                      </th>

                      <th
                        style={styles.th}
                      >
                        /20
                      </th>

                      <th
                        style={styles.th}
                      >
                        Coef.
                      </th>

                      <th
                        style={styles.th}
                      >
                        Points
                      </th>

                      <th
                        style={
                          styles.thObservation
                        }
                      >
                        Observation
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {lignesBulletin.map(
                      (
                        ligne,
                        index
                      ) => {
                        const aUneNote =
                          ligne.notes.length >
                          0

                        return (
                          <tr
                            key={
                              ligne.matiere
                                .id
                            }
                            style={
                              index %
                                2 ===
                              0
                                ? styles.trEven
                                : styles.trOdd
                            }
                          >
                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {index + 1}
                            </td>

                            <td
                              style={
                                styles.tdSubject
                              }
                            >
                              <strong>
                                {
                                  ligne
                                    .matiere
                                    .nom
                                }
                              </strong>

                              {ligne
                                .matiere
                                .code && (
                                <span
                                  style={
                                    styles.subjectCode
                                  }
                                >
                                  {
                                    ligne
                                      .matiere
                                      .code
                                  }
                                </span>
                              )}

                              {ligne.nombreEvaluations >
                                1 && (
                                <span
                                  style={
                                    styles.evaluationCount
                                  }
                                >
                                  {
                                    ligne.nombreEvaluations
                                  }{" "}
                                  évaluations
                                </span>
                              )}
                            </td>

                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {aUneNote ? (
                                <strong>
                                  {formatNumber(
                                    ligne.noteBrute,
                                    2
                                  )}
                                  /
                                  {formatNumber(
                                    ligne.bareme,
                                    2
                                  )}
                                </strong>
                              ) : (
                                <span
                                  style={
                                    styles.muted
                                  }
                                >
                                  —
                                </span>
                              )}
                            </td>

                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {aUneNote
                                ? `${formatNumber(
                                    ligne.pourcentage,
                                    2
                                  )}%`
                                : "—"}
                            </td>

                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {aUneNote
                                ? formatNumber(
                                    ligne.noteSur20,
                                    2
                                  )
                                : "—"}
                            </td>

                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {formatNumber(
                                ligne.coefficient,
                                2
                              )}
                            </td>

                            <td
                              style={
                                styles.tdCenter
                              }
                            >
                              {aUneNote
                                ? formatNumber(
                                    ligne.points,
                                    2
                                  )
                                : "—"}
                            </td>

                            <td
                              style={
                                styles.tdObservation
                              }
                            >
                              {ligne.observation ||
                                (aUneNote
                                  ? "—"
                                  : "Non évalué")}
                            </td>
                          </tr>
                        )
                      }
                    )}

                    {lignesBulletin.length ===
                      0 && (
                      <tr>
                        <td
                          colSpan={8}
                          style={
                            styles.noData
                          }
                        >
                          Aucune matière
                          active n'est
                          configurée.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* ============================================
                  STATISTIQUES
              ============================================= */}

              <div
                className="bulletin-summary-grid"
                style={styles.summaryGrid}
              >
                <div
                  style={
                    styles.summaryCard
                  }
                >
                  <div
                    style={
                      styles.summaryTitle
                    }
                  >
                    NOTES OBTENUES
                  </div>

                  <div
                    style={
                      styles.summaryValue
                    }
                  >
                    {formatNumber(
                      statistiques.totalNotes,
                      2
                    )}
                    {" / "}
                    {formatNumber(
                      statistiques.totalBaremes,
                      2
                    )}
                  </div>

                  <div
                    style={
                      styles.summaryDescription
                    }
                  >
                    Total des points
                    obtenus sur les
                    barèmes évalués.
                  </div>
                </div>

                <div
                  style={
                    styles.summaryCard
                  }
                >
                  <div
                    style={
                      styles.summaryTitle
                    }
                  >
                    COEFFICIENTS
                  </div>

                  <div
                    style={
                      styles.summaryValue
                    }
                  >
                    {formatNumber(
                      statistiques.totalCoefficients,
                      2
                    )}
                  </div>

                  <div
                    style={
                      styles.summaryDescription
                    }
                  >
                    Total des
                    coefficients des
                    matières évaluées.
                  </div>
                </div>

                <div
                  style={
                    styles.summaryCard
                  }
                >
                  <div
                    style={
                      styles.summaryTitle
                    }
                  >
                    POINTS PONDÉRÉS
                  </div>

                  <div
                    style={
                      styles.summaryValue
                    }
                  >
                    {formatNumber(
                      statistiques.totalPoints,
                      2
                    )}
                  </div>

                  <div
                    style={
                      styles.summaryDescription
                    }
                  >
                    Notes sur 20 ×
                    coefficients.
                  </div>
                </div>

                <div
                  style={
                    styles.summaryCard
                  }
                >
                  <div
                    style={
                      styles.summaryTitle
                    }
                  >
                    TAUX D'ÉVALUATION
                  </div>

                  <div
                    style={
                      styles.summaryValue
                    }
                  >
                    {formatNumber(
                      statistiques.tauxEvaluation,
                      0
                    )}
                    %
                  </div>

                  <div
                    style={
                      styles.summaryDescription
                    }
                  >
                    {statistiques.lignesAvecNotes.length}
                    {" / "}
                    {matieres.length}{" "}
                    matières évaluées.
                  </div>
                </div>
              </div>

              {/* ============================================
                  RÉSULTAT FINAL
              ============================================= */}

              <div
                className="bulletin-result-grid"
                style={styles.resultSection}
              >
                <div
                  style={
                    styles.resultMain
                  }
                >
                  <div
                    style={
                      styles.resultLabel
                    }
                  >
                    MOYENNE GÉNÉRALE
                  </div>

                  <div
                    style={
                      styles.resultAverage
                    }
                  >
                    {formatNumber(
                      moyenne,
                      2
                    )}

                    <span
                      style={
                        styles.resultMax
                      }
                    >
                      /20
                    </span>
                  </div>

                  <div
                    style={
                      styles.resultPercent
                    }
                  >
                    {formatNumber(
                      statistiques.pourcentageGeneral,
                      2
                    )}
                    %
                  </div>

                  <div
                    style={
                      styles.mentionBadge
                    }
                  >
                    {mention}
                  </div>
                </div>

                <div
                  style={
                    styles.resultDecision
                  }
                >
                  <div
                    style={
                      styles.resultLabel
                    }
                  >
                    DÉCISION
                  </div>

                  <div
                    style={
                      styles.decision
                    }
                  >
                    {decision}
                  </div>

                  <div
                    style={
                      styles.appreciation
                    }
                  >
                    {appreciation}
                  </div>
                </div>
              </div>

              {/* ============================================
                  DÉTAILS DES ÉVALUATIONS
              ============================================= */}

              <div
                className="no-print"
                style={
                  styles.detailsAction
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setShowDetails(
                      !showDetails
                    )
                  }
                  style={
                    styles.detailsButton
                  }
                >
                  {showDetails
                    ? "▲ Masquer les détails"
                    : "▼ Voir les détails des évaluations"}
                </button>
              </div>

              {showDetails && (
                <div
                  className="no-print"
                  style={
                    styles.detailsPanel
                  }
                >
                  <h3
                    style={
                      styles.detailsTitle
                    }
                  >
                    Détails des
                    évaluations
                  </h3>

                  {lignesBulletin
                    .filter(
                      (ligne) =>
                        ligne.notes.length >
                        0
                    )
                    .map((ligne) => (
                      <div
                        key={
                          ligne
                            .matiere
                            .id
                        }
                        style={
                          styles.detailSubject
                        }
                      >
                        <div
                          style={
                            styles.detailSubjectHeader
                          }
                        >
                          <strong>
                            {
                              ligne
                                .matiere
                                .nom
                            }
                          </strong>

                          <span>
                            Moyenne :{" "}
                            <strong>
                              {formatNumber(
                                ligne.noteSur20,
                                2
                              )}
                              /20
                            </strong>
                          </span>
                        </div>

                        {ligne.notes.map(
                          (
                            note
                          ) => (
                            <div
                              key={
                                note.id
                              }
                              style={
                                styles.noteDetailRow
                              }
                            >
                              <span>
                                {formatDate(
                                  note.date_note
                                )}
                              </span>

                              <span>
                                {formatNumber(
                                  Number(
                                    note.note ??
                                      0
                                  ),
                                  2
                                )}
                                /
                                {formatNumber(
                                  Number(
                                    note.bareme ??
                                      20
                                  ),
                                  2
                                )}
                              </span>

                              <span>
                                Coef.{" "}
                                {formatNumber(
                                  Number(
                                    note.coefficient ??
                                      ligne
                                        .coefficient
                                  ),
                                  2
                                )}
                              </span>

                              <span>
                                {note.observation ||
                                  "—"}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    ))}
                </div>
              )}

              {/* ============================================
                  EXPLICATION
              ============================================= */}

              <div
                style={styles.explanation}
              >
                <strong>
                  Mode de calcul :
                </strong>{" "}
                les notes de chaque matière
                sont converties
                proportionnellement sur
                20. La moyenne de la matière
                est ensuite multipliée par
                son coefficient. La moyenne
                générale correspond au total
                des points pondérés divisé
                par le total des coefficients.
              </div>

              {/* ============================================
                  SIGNATURES
              ============================================= */}

              <div
                className="bulletin-signatures"
                style={styles.signatures}
              >
                <div
                  style={
                    styles.signatureBox
                  }
                >
                  <div
                    style={
                      styles.signatureTitle
                    }
                  >
                    Le titulaire
                  </div>

                  <div
                    style={
                      styles.signatureSpace
                    }
                  />

                  <div
                    style={
                      styles.signatureLine
                    }
                  />
                </div>

                <div
                  style={
                    styles.signatureBox
                  }
                >
                  <div
                    style={
                      styles.signatureTitle
                    }
                  >
                    La direction
                  </div>

                  <div
                    style={
                      styles.signatureSpace
                    }
                  />

                  <div
                    style={
                      styles.signatureLine
                    }
                  />
                </div>

                <div
                  style={
                    styles.signatureBox
                  }
                >
                  <div
                    style={
                      styles.signatureTitle
                    }
                  >
                    Le parent /
                    responsable
                  </div>

                  <div
                    style={
                      styles.signatureSpace
                    }
                  />

                  <div
                    style={
                      styles.signatureLine
                    }
                  />
                </div>
              </div>

              {/* ============================================
                  PIED DU BULLETIN
              ============================================= */}

              <div style={styles.footer}>
                <span>
                  {schoolName}
                </span>

                <span>
                  Bulletin généré
                  automatiquement
                </span>

                <span>
                  {selectedPeriode?.nom ||
                    "Période"}{" "}
                  — {anneeScolaire}
                </span>
              </div>
            </>
          )}
        </div>
      )}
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
    background: "#f4f6f9",
    paddingBottom: "50px",
    fontFamily:
      "Arial, Helvetica, sans-serif",
    color: "#172033",
  },

  loadingContainer: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f4f6f9",
    padding: "20px",
  },

  loadingCard: {
    background: "#ffffff",
    borderRadius: "18px",
    padding: "45px",
    textAlign: "center",
    boxShadow:
      "0 12px 40px rgba(0,0,0,0.08)",
  },

  spinner: {
    width: "36px",
    height: "36px",
    border:
      "4px solid #e5e7eb",
    borderTop:
      "4px solid #172033",
    borderRadius: "50%",
    animation:
      "bulletinSpin 0.8s linear infinite",
    margin: "0 auto 18px",
  },

  topBar: {
    minHeight: "70px",
    background: "#ffffff",
    borderBottom:
      "1px solid #e5e7eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    padding: "12px 24px",
    position: "sticky",
    top: 0,
    zIndex: 20,
  },

  backButton: {
    border: "none",
    background: "#f3f4f6",
    color: "#172033",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  topTitle: {
    fontSize: "20px",
    fontWeight: 800,
  },

  printButton: {
    border: "none",
    background: "#172033",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 18px",
    cursor: "pointer",
    fontWeight: 700,
  },

  controlPanel: {
    maxWidth: "1400px",
    margin: "25px auto",
    background: "#ffffff",
    borderRadius: "18px",
    padding: "25px",
    boxShadow:
      "0 8px 30px rgba(0,0,0,0.06)",
    boxSizing: "border-box",
  },

  titleRow: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-start",
    gap: "20px",
  },

  mainTitle: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 900,
  },

  subtitle: {
    margin: "8px 0 25px",
    color: "#667085",
    lineHeight: 1.5,
  },

  controlBadge: {
    padding: "8px 13px",
    background: "#eef2ff",
    color: "#3730a3",
    borderRadius: "20px",
    fontSize: "13px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  controlsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "14px",
    fontWeight: 800,
    color: "#344054",
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    fontSize: "15px",
    outline: "none",
  },

  warningSelect: {
    padding: "12px 13px",
    border:
      "1px solid #fcd34d",
    borderRadius: "10px",
    background: "#fffbeb",
    color: "#92400e",
    fontSize: "14px",
  },

  optionsBar: {
    marginTop: "18px",
    paddingTop: "18px",
    borderTop:
      "1px solid #eaecf0",
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "15px",
    flexWrap: "wrap",
  },

  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "13px",
    color: "#475467",
    cursor: "pointer",
  },

  refreshButton: {
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 700,
  },

  errorBox: {
    marginTop: "18px",
    padding: "13px 15px",
    background: "#fff1f2",
    border:
      "1px solid #fecdd3",
    borderRadius: "10px",
    color: "#be123c",
    lineHeight: 1.5,
  },

  infoBox: {
    marginTop: "18px",
    padding: "13px 15px",
    background: "#eff6ff",
    border:
      "1px solid #bfdbfe",
    borderRadius: "10px",
    color: "#1d4ed8",
  },

  successBox: {
    marginTop: "18px",
    padding: "13px 15px",
    background: "#ecfdf3",
    border:
      "1px solid #abefc6",
    borderRadius: "10px",
    color: "#067647",
  },

  emptyState: {
    maxWidth: "700px",
    margin: "70px auto",
    textAlign: "center",
    background: "#ffffff",
    borderRadius: "18px",
    padding: "60px 30px",
    boxShadow:
      "0 8px 30px rgba(0,0,0,0.06)",
  },

  emptyIcon: {
    fontSize: "55px",
    marginBottom: "15px",
  },

  bulletin: {
    maxWidth: "1200px",
    margin: "30px auto",
    background: "#ffffff",
    padding: "35px",
    borderRadius: "8px",
    boxShadow:
      "0 8px 35px rgba(0,0,0,0.08)",
    boxSizing: "border-box",
  },

  schoolHeader: {
    display: "grid",
    gridTemplateColumns:
      "80px 1fr auto",
    alignItems: "center",
    gap: "20px",
  },

  schoolLogo: {
    width: "70px",
    height: "70px",
    borderRadius: "50%",
    background: "#172033",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    fontWeight: 900,
    border:
      "4px solid #d4af37",
    boxSizing: "border-box",
  },

  schoolIdentity: {
    minWidth: 0,
  },

  schoolName: {
    margin: 0,
    fontSize: "25px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: "0.3px",
  },

  schoolSub: {
    marginTop: "6px",
    fontSize: "13px",
    fontWeight: 800,
    color: "#475467",
    letterSpacing: "0.6px",
  },

  schoolAddress: {
    marginTop: "4px",
    fontSize: "12px",
    color: "#667085",
  },

  documentInfo: {
    textAlign: "right",
  },

  documentLabel: {
    fontSize: "18px",
    fontWeight: 900,
  },

  documentPeriod: {
    marginTop: "5px",
    fontSize: "14px",
    fontWeight: 800,
  },

  documentYear: {
    marginTop: "5px",
    fontSize: "12px",
    color: "#667085",
  },

  separator: {
    height: "3px",
    background: "#172033",
    margin: "20px 0",
  },

  studentCard: {
    display: "grid",
    gridTemplateColumns:
      "1fr 1fr",
    gap: "20px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "10px",
    padding: "18px",
    marginBottom: "20px",
  },

  studentMain: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
  },

  studentLabel: {
    fontSize: "10px",
    fontWeight: 900,
    color: "#667085",
    letterSpacing: "1px",
    marginBottom: "5px",
  },

  studentName: {
    fontSize: "22px",
    fontWeight: 900,
    textTransform: "uppercase",
  },

  studentMeta: {
    marginTop: "7px",
    fontSize: "13px",
    color: "#475467",
  },

  studentDetails: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: "12px",
    alignItems: "center",
  },

  detailLabel: {
    display: "block",
    fontSize: "10px",
    color: "#667085",
    textTransform: "uppercase",
    marginBottom: "4px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "12px",
  },

  thNumber: {
    border:
      "1px solid #cbd5e1",
    background: "#172033",
    color: "#ffffff",
    padding: "10px 7px",
    textAlign: "center",
    width: "35px",
  },

  thSubject: {
    border:
      "1px solid #cbd5e1",
    background: "#172033",
    color: "#ffffff",
    padding: "10px",
    textAlign: "left",
    minWidth: "180px",
  },

  th: {
    border:
      "1px solid #cbd5e1",
    background: "#172033",
    color: "#ffffff",
    padding: "10px 7px",
    textAlign: "center",
    whiteSpace: "nowrap",
  },

  thObservation: {
    border:
      "1px solid #cbd5e1",
    background: "#172033",
    color: "#ffffff",
    padding: "10px",
    textAlign: "left",
    minWidth: "150px",
  },

  trEven: {
    background: "#ffffff",
  },

  trOdd: {
    background: "#f8fafc",
  },

  tdCenter: {
    border:
      "1px solid #cbd5e1",
    padding: "9px 7px",
    textAlign: "center",
    verticalAlign: "middle",
  },

  tdSubject: {
    border:
      "1px solid #cbd5e1",
    padding: "9px 10px",
    verticalAlign: "middle",
  },

  tdObservation: {
    border:
      "1px solid #cbd5e1",
    padding: "9px 10px",
    verticalAlign: "middle",
  },

  subjectCode: {
    display: "block",
    marginTop: "3px",
    fontSize: "10px",
    color: "#667085",
  },

  evaluationCount: {
    display: "inline-block",
    marginTop: "4px",
    fontSize: "9px",
    color: "#475467",
    background: "#eef2ff",
    padding: "2px 5px",
    borderRadius: "4px",
  },

  muted: {
    color: "#98a2b3",
  },

  noData: {
    border:
      "1px solid #cbd5e1",
    padding: "30px",
    textAlign: "center",
    color: "#667085",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "12px",
    marginTop: "20px",
  },

  summaryCard: {
    border:
      "1px solid #d0d5dd",
    borderRadius: "10px",
    padding: "14px",
    background: "#ffffff",
  },

  summaryTitle: {
    fontSize: "10px",
    fontWeight: 800,
    color: "#667085",
    letterSpacing: "0.5px",
  },

  summaryValue: {
    marginTop: "7px",
    fontSize: "19px",
    fontWeight: 900,
  },

  summaryDescription: {
    marginTop: "5px",
    fontSize: "10px",
    lineHeight: 1.4,
    color: "#667085",
  },

  resultSection: {
    display: "grid",
    gridTemplateColumns:
      "1fr 1fr",
    gap: "15px",
    marginTop: "20px",
  },

  resultMain: {
    border:
      "2px solid #172033",
    borderRadius: "12px",
    padding: "20px",
    textAlign: "center",
  },

  resultDecision: {
    border:
      "1px solid #d0d5dd",
    borderRadius: "12px",
    padding: "20px",
    textAlign: "center",
  },

  resultLabel: {
    fontSize: "12px",
    fontWeight: 900,
    letterSpacing: "1px",
    color: "#475467",
  },

  resultAverage: {
    marginTop: "7px",
    fontSize: "43px",
    lineHeight: 1,
    fontWeight: 900,
  },

  resultMax: {
    fontSize: "20px",
    marginLeft: "4px",
    color: "#667085",
  },

  resultPercent: {
    marginTop: "8px",
    fontSize: "15px",
    fontWeight: 700,
    color: "#475467",
  },

  mentionBadge: {
    display: "inline-block",
    marginTop: "12px",
    padding: "5px 12px",
    borderRadius: "20px",
    background: "#f3f4f6",
    color: "#344054",
    fontSize: "12px",
    fontWeight: 800,
  },

  decision: {
    marginTop: "10px",
    fontSize: "24px",
    fontWeight: 900,
  },

  appreciation: {
    marginTop: "8px",
    fontSize: "13px",
    color: "#667085",
  },

  detailsAction: {
    marginTop: "18px",
    textAlign: "center",
  },

  detailsButton: {
    border:
      "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "9px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  detailsPanel: {
    marginTop: "12px",
    padding: "18px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "12px",
    background: "#f8fafc",
  },

  detailsTitle: {
    marginTop: 0,
    marginBottom: "15px",
    fontSize: "16px",
  },

  detailSubject: {
    background: "#ffffff",
    border:
      "1px solid #e4e7ec",
    borderRadius: "9px",
    marginBottom: "10px",
    overflow: "hidden",
  },

  detailSubjectHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: "15px",
    padding: "10px 12px",
    background: "#f9fafb",
    borderBottom:
      "1px solid #e4e7ec",
  },

  noteDetailRow: {
    display: "grid",
    gridTemplateColumns:
      "100px 100px 100px 1fr",
    gap: "10px",
    padding: "8px 12px",
    borderBottom:
      "1px solid #f2f4f7",
    fontSize: "12px",
    color: "#475467",
  },

  explanation: {
    marginTop: "20px",
    padding: "13px 15px",
    border:
      "1px solid #d0d5dd",
    borderRadius: "8px",
    background: "#f8fafc",
    fontSize: "11px",
    lineHeight: 1.6,
    color: "#475467",
  },

  signatures: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: "30px",
    marginTop: "45px",
  },

  signatureBox: {
    textAlign: "center",
    minHeight: "100px",
  },

  signatureTitle: {
    fontSize: "12px",
    fontWeight: 800,
  },

  signatureSpace: {
    height: "55px",
  },

  signatureLine: {
    borderTop:
      "1px solid #172033",
    width: "80%",
    margin: "0 auto",
  },

  footer: {
    marginTop: "30px",
    paddingTop: "12px",
    borderTop:
      "1px solid #d0d5dd",
    display: "flex",
    justifyContent:
      "space-between",
    gap: "10px",
    fontSize: "9px",
    color: "#667085",
  },

  bulletinLoading: {
    padding: "60px",
    textAlign: "center",
  },
}