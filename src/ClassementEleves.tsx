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

type ClassementElevesProps = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  annee_scolaire: string | null
  actif: boolean | null
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
  actif: boolean | null
}

type Matiere = {
  id: string
  nom: string
  code: string | null
  coefficient: number | null
  actif: boolean | null
}

type Periode = {
  id: string
  nom: string
  annee_scolaire: string | null
  actif: boolean | null
}

type Note = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string | null
  matiere_id: string
  periode_id: string | null
  note: number
  bareme: number | null
  coefficient: number | null
  actif: boolean | null
  date_note: string | null
  created_at: string
}

type EvaluationMatiere = {
  matiereId: string
  matiereNom: string
  matiereCode: string | null
  coefficient: number
  totalNote: number
  totalBareme: number
  moyenneSur20: number
  pourcentage: number
  points: number
}

type LigneClassement = {
  eleveId: string
  nomComplet: string
  matricule: string
  classeId: string
  classeNom: string
  evaluations: EvaluationMatiere[]
  matieres: number
  totalCoefficients: number
  totalPoints: number
  moyenne: number | null
  pourcentage: number | null
  rang: number | null
}

// ============================================================
// OUTILS
// ============================================================

function nombre(
  value: unknown,
  fallback = 0,
): number {
  const n = Number(value)

  return Number.isFinite(n)
    ? n
    : fallback
}

function arrondir(
  value: number,
  decimals = 2,
): number {
  const facteur = Math.pow(
    10,
    decimals,
  )

  return (
    Math.round(value * facteur) /
    facteur
  )
}

function nomEleve(
  eleve: Eleve,
): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function mentionMoyenne(
  moyenne: number | null,
): string {
  if (moyenne === null) {
    return "Non évalué"
  }

  if (moyenne >= 16) {
    return "Excellent"
  }

  if (moyenne >= 14) {
    return "Très bien"
  }

  if (moyenne >= 12) {
    return "Bien"
  }

  if (moyenne >= 10) {
    return "Satisfaisant"
  }

  return "Insuffisant"
}

function decisionMoyenne(
  moyenne: number | null,
): string {
  if (moyenne === null) {
    return "Non évalué"
  }

  return moyenne >= 10
    ? "Admis"
    : "Non admis"
}

function formatNombre(
  value: number,
): string {
  return Number.isInteger(value)
    ? value.toString()
    : value.toFixed(2)
}

function formatDate(
  date: string,
): string {
  if (!date) {
    return "—"
  }

  const d = new Date(date)

  if (Number.isNaN(d.getTime())) {
    return date
  }

  return d.toLocaleDateString(
    "fr-FR",
  )
}

function afficherRang(
  rang: number | null,
): string {
  if (rang === null) {
    return "—"
  }

  if (rang === 1) {
    return "🥇 1er"
  }

  if (rang === 2) {
    return "🥈 2e"
  }

  if (rang === 3) {
    return "🥉 3e"
  }

  return `${rang}e`
}

function styleRang(
  rang: number | null,
): CSSProperties {
  if (rang === 1) {
    return {
      background: "#fef3c7",
      color: "#92400e",
      border: "1px solid #fcd34d",
    }
  }

  if (rang === 2) {
    return {
      background: "#f1f5f9",
      color: "#475569",
      border: "1px solid #cbd5e1",
    }
  }

  if (rang === 3) {
    return {
      background: "#ffedd5",
      color: "#9a3412",
      border: "1px solid #fdba74",
    }
  }

  return {
    background: "#eff6ff",
    color: "#1d4ed8",
    border: "1px solid #bfdbfe",
  }
}

function styleMoyenne(
  moyenne: number | null,
): CSSProperties {
  if (moyenne === null) {
    return {
      color: "#94a3b8",
      fontWeight: 600,
    }
  }

  if (moyenne >= 16) {
    return {
      color: "#166534",
      fontWeight: 800,
    }
  }

  if (moyenne >= 14) {
    return {
      color: "#15803d",
      fontWeight: 800,
    }
  }

  if (moyenne >= 12) {
    return {
      color: "#2563eb",
      fontWeight: 800,
    }
  }

  if (moyenne >= 10) {
    return {
      color: "#ca8a04",
      fontWeight: 800,
    }
  }

  return {
    color: "#dc2626",
    fontWeight: 800,
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function ClassementEleves({
  establishmentId,
  onBack,
}: ClassementElevesProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [matieres, setMatieres] =
    useState<Matiere[]>([])

  const [periodes, setPeriodes] =
    useState<Periode[]>([])

  const [notes, setNotes] =
    useState<Note[]>([])

  // ==========================================================
  // FILTRES
  // ==========================================================

  const [classeId, setClasseId] =
    useState("")

  const [periodeId, setPeriodeId] =
    useState("")

  const [anneeScolaire, setAnneeScolaire] =
    useState("")

  const [recherche, setRecherche] =
    useState("")

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState("")

  const [message, setMessage] =
    useState("")

  const [
    selectedEleve,
    setSelectedEleve,
  ] = useState<LigneClassement | null>(
    null,
  )

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function chargerDonnees() {
    try {
      setLoading(true)
      setError("")
      setMessage("")

      const [
        classesResult,
        elevesResult,
        matieresResult,
        periodesResult,
        notesResult,
      ] = await Promise.all([
        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section, annee_scolaire, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("matieres")
          .select(
            "id, nom, code, coefficient, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("periodes")
          .select(
            "id, nom, annee_scolaire, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_debut", {
            ascending: true,
          }),

        supabase
          .from("notes")
          .select(
            `
              id,
              establishment_id,
              eleve_id,
              classe_id,
              matiere_id,
              periode_id,
              note,
              bareme,
              coefficient,
              actif,
              date_note,
              created_at
            `,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true),
      ])

      if (classesResult.error) {
        throw new Error(
          `Erreur classes : ${classesResult.error.message}`,
        )
      }

      if (elevesResult.error) {
        throw new Error(
          `Erreur élèves : ${elevesResult.error.message}`,
        )
      }

      if (matieresResult.error) {
        throw new Error(
          `Erreur matières : ${matieresResult.error.message}`,
        )
      }

      if (periodesResult.error) {
        throw new Error(
          `Erreur périodes : ${periodesResult.error.message}`,
        )
      }

      if (notesResult.error) {
        throw new Error(
          `Erreur notes : ${notesResult.error.message}`,
        )
      }

      const classesData =
        (classesResult.data ??
          []) as Classe[]

      const elevesData =
        (elevesResult.data ??
          []) as Eleve[]

      const matieresData =
        (matieresResult.data ??
          []) as Matiere[]

      const periodesData =
        (periodesResult.data ??
          []) as Periode[]

      const notesData =
        (notesResult.data ??
          []) as Note[]

      setClasses(classesData)
      setEleves(elevesData)
      setMatieres(matieresData)
      setPeriodes(periodesData)
      setNotes(notesData)

      // Première classe
      if (
        !classeId &&
        classesData.length > 0
      ) {
        setClasseId(
          classesData[0].id,
        )
      }

      // Première période active
      if (!periodeId) {
        const periodeActive =
          periodesData.find(
            (p) => p.actif !== false,
          )

        if (periodeActive) {
          setPeriodeId(
            periodeActive.id,
          )
        }
      }

      // Année scolaire
      if (!anneeScolaire) {
        const periodeActive =
          periodesData.find(
            (p) => p.actif !== false,
          )

        if (
          periodeActive?.annee_scolaire
        ) {
          setAnneeScolaire(
            periodeActive.annee_scolaire,
          )
        } else {
          const classeActive =
            classesData.find(
              (c) => c.actif !== false,
            )

          if (
            classeActive?.annee_scolaire
          ) {
            setAnneeScolaire(
              classeActive.annee_scolaire,
            )
          }
        }
      }
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // CHARGEMENT INITIAL
  // ==========================================================

  useEffect(() => {
    void chargerDonnees()
  }, [establishmentId])

  // ==========================================================
  // ANNÉES DISPONIBLES
  // ==========================================================

  const anneesDisponibles =
    useMemo(() => {
      const valeurs =
        new Set<string>()

      classes.forEach((classe) => {
        if (
          classe.annee_scolaire
        ) {
          valeurs.add(
            classe.annee_scolaire,
          )
        }
      })

      periodes.forEach((periode) => {
        if (
          periode.annee_scolaire
        ) {
          valeurs.add(
            periode.annee_scolaire,
          )
        }
      })

      return Array.from(
        valeurs,
      ).sort()
    }, [classes, periodes])

  // ==========================================================
  // CLASSEMENT COMPLET
  // ==========================================================

  const classementComplet =
    useMemo<LigneClassement[]>(() => {
      let elevesFiltres =
        eleves.filter(
          (eleve) =>
            eleve.actif !== false,
        )

      // Classe
      if (classeId) {
        elevesFiltres =
          elevesFiltres.filter(
            (eleve) =>
              eleve.classe_id ===
              classeId,
          )
      }

      // Recherche
      const terme =
        recherche
          .trim()
          .toLowerCase()

      if (terme) {
        elevesFiltres =
          elevesFiltres.filter(
            (eleve) => {
              const nom =
                nomEleve(
                  eleve,
                ).toLowerCase()

              const matricule =
                (
                  eleve.matricule ??
                  ""
                ).toLowerCase()

              return (
                nom.includes(
                  terme,
                ) ||
                matricule.includes(
                  terme,
                )
              )
            },
          )
      }

      const lignes =
        elevesFiltres.map(
          (eleve) => {
            const classe =
              classes.find(
                (item) =>
                  item.id ===
                  eleve.classe_id,
              )

            let notesEleve =
              notes.filter(
                (note) =>
                  note.eleve_id ===
                    eleve.id &&
                  note.actif !==
                    false,
              )

            // Période
            if (periodeId) {
              notesEleve =
                notesEleve.filter(
                  (note) =>
                    note.periode_id ===
                    periodeId,
                )
            }

            // Année scolaire
            if (anneeScolaire) {
              const periode =
                periodes.find(
                  (item) =>
                    item.id ===
                    periodeId,
                )

              if (
                !periodeId ||
                !periode
              ) {
                const classeEleve =
                  classes.find(
                    (item) =>
                      item.id ===
                      eleve.classe_id,
                  )

                if (
                  classeEleve?.annee_scolaire &&
                  classeEleve.annee_scolaire !==
                    anneeScolaire
                ) {
                  notesEleve = []
                }
              }
            }

            // Regroupement par matière
            const evaluationsParMatiere =
              new Map<
                string,
                Note[]
              >()

            notesEleve.forEach(
              (note) => {
                const anciennes =
                  evaluationsParMatiere.get(
                    note.matiere_id,
                  ) ?? []

                anciennes.push(
                  note,
                )

                evaluationsParMatiere.set(
                  note.matiere_id,
                  anciennes,
                )
              },
            )

            const evaluations: EvaluationMatiere[] =
              []

            evaluationsParMatiere.forEach(
              (
                notesMatiere,
                matiereId,
              ) => {
                const matiere =
                  matieres.find(
                    (item) =>
                      item.id ===
                      matiereId,
                  )

                if (!matiere) {
                  return
                }

                let totalNote = 0
                let totalBareme = 0

                notesMatiere.forEach(
                  (note) => {
                    const valeurNote =
                      nombre(
                        note.note,
                        0,
                      )

                    const bareme =
                      nombre(
                        note.bareme,
                        20,
                      )

                    totalNote +=
                      valeurNote

                    totalBareme +=
                      bareme > 0
                        ? bareme
                        : 20
                  },
                )

                if (
                  totalBareme <= 0
                ) {
                  return
                }

                const moyenneSur20 =
                  (totalNote /
                    totalBareme) *
                  20

                const pourcentage =
                  (totalNote /
                    totalBareme) *
                  100

                const noteAvecCoefficient =
                  notesMatiere.find(
                    (note) =>
                      nombre(
                        note.coefficient,
                        0,
                      ) > 0,
                  )

                const coefficient =
                  nombre(
                    noteAvecCoefficient?.coefficient,
                    0,
                  ) ||
                  nombre(
                    matiere.coefficient,
                    0,
                  ) ||
                  1

                const points =
                  (moyenneSur20 /
                    20) *
                  coefficient

                evaluations.push({
                  matiereId,
                  matiereNom:
                    matiere.nom,
                  matiereCode:
                    matiere.code,
                  coefficient,
                  totalNote:
                    arrondir(
                      totalNote,
                    ),
                  totalBareme:
                    arrondir(
                      totalBareme,
                    ),
                  moyenneSur20:
                    arrondir(
                      moyenneSur20,
                    ),
                  pourcentage:
                    arrondir(
                      pourcentage,
                    ),
                  points:
                    arrondir(
                      points,
                    ),
                })
              },
            )

            evaluations.sort(
              (a, b) =>
                a.matiereNom.localeCompare(
                  b.matiereNom,
                  "fr",
                ),
            )

            let totalCoefficients =
              0

            let totalPoints = 0

            evaluations.forEach(
              (evaluation) => {
                totalCoefficients +=
                  evaluation.coefficient

                totalPoints +=
                  evaluation.points
              },
            )

            const moyenne =
              totalCoefficients >
              0
                ? totalPoints /
                  totalCoefficients
                : null

            const pourcentage =
              moyenne !== null
                ? (moyenne / 20) *
                  100
                : null

            return {
              eleveId: eleve.id,
              nomComplet:
                nomEleve(eleve) ||
                "Élève sans nom",
              matricule:
                eleve.matricule ||
                "—",
              classeId:
                eleve.classe_id ||
                "",
              classeNom:
                classe?.nom ||
                "Sans classe",
              evaluations,
              matieres:
                evaluations.length,
              totalCoefficients:
                arrondir(
                  totalCoefficients,
                ),
              totalPoints:
                arrondir(
                  totalPoints,
                ),
              moyenne:
                moyenne !== null
                  ? arrondir(
                      moyenne,
                    )
                  : null,
              pourcentage:
                pourcentage !== null
                  ? arrondir(
                      pourcentage,
                    )
                  : null,
              rang: null as number | null,
            }
          },
        )

      // Trier
      lignes.sort((a, b) => {
        if (
          a.moyenne === null &&
          b.moyenne === null
        ) {
          return a.nomComplet.localeCompare(
            b.nomComplet,
            "fr",
          )
        }

        if (a.moyenne === null) {
          return 1
        }

        if (b.moyenne === null) {
          return -1
        }

        if (
          b.moyenne !==
          a.moyenne
        ) {
          return (
            b.moyenne -
            a.moyenne
          )
        }

        if (
          b.matieres !==
          a.matieres
        ) {
          return (
            b.matieres -
            a.matieres
          )
        }

        return a.nomComplet.localeCompare(
          b.nomComplet,
          "fr",
        )
      })

      // Attribution des rangs
      let dernierRang = 0
      let derniereMoyenne:
        | number
        | null = null

      lignes.forEach(
        (ligne, index) => {
          if (
            ligne.moyenne ===
            null
          ) {
            ligne.rang = null
            return
          }

          if (
            derniereMoyenne !==
              null &&
            ligne.moyenne ===
              derniereMoyenne
          ) {
            ligne.rang =
              dernierRang
          } else {
            dernierRang =
              index + 1

            ligne.rang =
              dernierRang

            derniereMoyenne =
              ligne.moyenne
          }
        },
      )

      return lignes
    }, [
      eleves,
      classes,
      matieres,
      periodes,
      notes,
      classeId,
      periodeId,
      anneeScolaire,
      recherche,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques =
    useMemo(() => {
      const totalEleves =
        classementComplet.length

      const elevesEvalues =
        classementComplet.filter(
          (eleve) =>
            eleve.moyenne !==
            null,
        )

      const elevesNonEvalues =
        classementComplet.filter(
          (eleve) =>
            eleve.moyenne ===
            null,
        )

      const moyennes =
        elevesEvalues.map(
          (eleve) =>
            eleve.moyenne as number,
        )

      const moyenneClasse =
        moyennes.length > 0
          ? moyennes.reduce(
              (
                total,
                valeur,
              ) =>
                total + valeur,
              0,
            ) /
            moyennes.length
          : null

      const meilleureMoyenne =
        moyennes.length > 0
          ? Math.max(
              ...moyennes,
            )
          : null

      const plusFaibleMoyenne =
        moyennes.length > 0
          ? Math.min(
              ...moyennes,
            )
          : null

      const admis =
        elevesEvalues.filter(
          (eleve) =>
            (eleve.moyenne ??
              0) >= 10,
        ).length

      const nonAdmis =
        elevesEvalues.filter(
          (eleve) =>
            (eleve.moyenne ??
              0) < 10,
        ).length

      const tauxReussite =
        elevesEvalues.length >
        0
          ? (admis /
              elevesEvalues.length) *
            100
          : 0

      return {
        totalEleves,
        elevesEvalues:
          elevesEvalues.length,
        elevesNonEvalues:
          elevesNonEvalues.length,
        moyenneClasse:
          moyenneClasse !==
          null
            ? arrondir(
                moyenneClasse,
              )
            : null,
        meilleureMoyenne:
          meilleureMoyenne !==
          null
            ? arrondir(
                meilleureMoyenne,
              )
            : null,
        plusFaibleMoyenne:
          plusFaibleMoyenne !==
          null
            ? arrondir(
                plusFaibleMoyenne,
              )
            : null,
        admis,
        nonAdmis,
        tauxReussite:
          arrondir(
            tauxReussite,
          ),
      }
    }, [classementComplet])

  // ==========================================================
  // PREMIER ÉLÈVE
  // ==========================================================

  const premierEleve =
    useMemo(() => {
      return (
        classementComplet.find(
          (eleve) =>
            eleve.moyenne !==
            null,
        ) ?? null
      )
    }, [classementComplet])

  // ==========================================================
  // TOP 3
  // ==========================================================

  const topTrois =
    useMemo(() => {
      return classementComplet
        .filter(
          (eleve) =>
            eleve.moyenne !==
            null,
        )
        .slice(0, 3)
    }, [classementComplet])

  // ==========================================================
  // CLASSE SÉLECTIONNÉE
  // ==========================================================

  const classeSelectionnee =
    useMemo(() => {
      return (
        classes.find(
          (classe) =>
            classe.id ===
            classeId,
        ) ?? null
      )
    }, [classes, classeId])

  // ==========================================================
  // PÉRIODE SÉLECTIONNÉE
  // ==========================================================

  const periodeSelectionnee =
    useMemo(() => {
      return (
        periodes.find(
          (periode) =>
            periode.id ===
            periodeId,
        ) ?? null
      )
    }, [periodes, periodeId])

  // ==========================================================
  // ACTUALISER
  // ==========================================================

  async function actualiser() {
    await chargerDonnees()

    setMessage(
      "Classement actualisé avec succès.",
    )

    window.setTimeout(() => {
      setMessage("")
    }, 3000)
  }

  // ==========================================================
  // RÉINITIALISER
  // ==========================================================

  function reinitialiserFiltres() {
    setRecherche("")

    if (classes.length > 0) {
      setClasseId(
        classes[0].id,
      )
    } else {
      setClasseId("")
    }

    const periodeActive =
      periodes.find(
        (periode) =>
          periode.actif !== false,
      )

    setPeriodeId(
      periodeActive?.id ?? "",
    )

    setAnneeScolaire(
      periodeActive?.annee_scolaire ??
        "",
    )
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div
          style={styles.container}
        >
          <div
            style={
              styles.loadingCard
            }
          >
            <div
              style={
                styles.loadingIcon
              }
            >
              📊
            </div>

            <h2
              style={
                styles.loadingTitle
              }
            >
              Chargement du classement
            </h2>

            <p
              style={
                styles.loadingText
              }
            >
              Récupération des élèves,
              notes, matières et
              périodes...
            </p>

            <div
              style={styles.spinner}
            />
          </div>
        </div>
      </div>
    )
  }

  // ==========================================================
  // INTERFACE
  // ==========================================================

  return (
    <div
      style={styles.page}
      className="jm-classement-page"
    >
      <div
        style={styles.container}
        className="jm-classement-container jm-classement-print-area"
      >
        {/* ====================================================
            EN-TÊTE
        ==================================================== */}

        <div
          style={styles.header}
          className="jm-classement-header"
        >
          <div
            style={styles.headerLeft}
            className="jm-classement-header-left"
          >
            <button
              type="button"
              onClick={onBack}
              style={
                styles.backButton
              }
              className="jm-classement-no-print"
            >
              ← Retour
            </button>

            <div>
              <div
                style={styles.eyebrow}
              >
                JM GESTION • GESTION
                SCOLAIRE
              </div>

              <h1
                style={styles.title}
                className="jm-classement-title"
              >
                📊 Classement des
                élèves
              </h1>

              <p
                style={styles.subtitle}
              >
                Classement automatique
                selon les moyennes et
                coefficients.
              </p>
            </div>
          </div>

          <div
            style={
              styles.headerActions
            }
            className="jm-classement-header-actions jm-classement-no-print"
          >
            <button
              type="button"
              onClick={() =>
                window.print()
              }
              style={
                styles.printButton
              }
            >
              🖨️ Imprimer
            </button>

            <button
              type="button"
              onClick={() =>
                void actualiser()
              }
              style={
                styles.refreshButton
              }
            >
              🔄 Actualiser
            </button>
          </div>
        </div>

        {/* ====================================================
            MESSAGES
        ==================================================== */}

        {message && (
          <div
            style={
              styles.successCard
            }
          >
            <span>✅</span>
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div
            style={styles.errorCard}
          >
            <div
              style={styles.errorIcon}
            >
              ⚠️
            </div>

            <div
              style={
                styles.errorContent
              }
            >
              <strong>
                Impossible de charger
                le classement
              </strong>

              <p>{error}</p>

              <button
                type="button"
                onClick={() =>
                  void chargerDonnees()
                }
                style={
                  styles.retryButton
                }
              >
                🔄 Réessayer
              </button>
            </div>
          </div>
        )}

        {/* ====================================================
            FILTRES
        ==================================================== */}

        <div
          style={styles.filterCard}
          className="jm-classement-filter-card"
        >
          <div
            style={
              styles.filterHeader
            }
            className="jm-classement-filter-header"
          >
            <div>
              <h2
                style={
                  styles.filterTitle
                }
              >
                🔎 Filtres du classement
              </h2>

              <p
                style={
                  styles.filterDescription
                }
              >
                Sélectionnez la classe
                et la période à
                afficher.
              </p>
            </div>

            <button
              type="button"
              onClick={
                reinitialiserFiltres
              }
              style={
                styles.resetButton
              }
              className="jm-classement-no-print"
            >
              ↺ Réinitialiser
            </button>
          </div>

          <div
            style={
              styles.filtersGrid
            }
            className="jm-classement-filters"
          >
            <label
              style={styles.field}
            >
              <span
                style={styles.label}
              >
                Classe
              </span>

              <select
                value={classeId}
                onChange={(event) =>
                  setClasseId(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="">
                  Toutes les classes
                </option>

                {classes.map(
                  (classe) => (
                    <option
                      key={
                        classe.id
                      }
                      value={
                        classe.id
                      }
                    >
                      {classe.nom}
                      {classe.niveau
                        ? ` — ${classe.niveau}`
                        : ""}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label
              style={styles.field}
            >
              <span
                style={styles.label}
              >
                Période
              </span>

              <select
                value={periodeId}
                onChange={(event) =>
                  setPeriodeId(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="">
                  Toutes les périodes
                </option>

                {periodes.map(
                  (periode) => (
                    <option
                      key={
                        periode.id
                      }
                      value={
                        periode.id
                      }
                    >
                      {periode.nom}
                      {periode.annee_scolaire
                        ? ` — ${periode.annee_scolaire}`
                        : ""}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label
              style={styles.field}
            >
              <span
                style={styles.label}
              >
                Année scolaire
              </span>

              <select
                value={
                  anneeScolaire
                }
                onChange={(event) =>
                  setAnneeScolaire(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="">
                  Toutes les années
                </option>

                {anneesDisponibles.map(
                  (annee) => (
                    <option
                      key={annee}
                      value={annee}
                    >
                      {annee}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label
              style={styles.field}
            >
              <span
                style={styles.label}
              >
                Rechercher
              </span>

              <div
                style={
                  styles.searchWrapper
                }
              >
                <span
                  style={
                    styles.searchIcon
                  }
                >
                  🔍
                </span>

                <input
                  type="text"
                  value={
                    recherche
                  }
                  onChange={(
                    event,
                  ) =>
                    setRecherche(
                      event.target
                        .value,
                    )
                  }
                  placeholder="Nom ou matricule..."
                  style={
                    styles.searchInput
                  }
                />
              </div>
            </label>
          </div>

          <div
            style={
              styles.contextBar
            }
          >
            <div>
              <strong>
                Classe :
              </strong>{" "}
              {classeSelectionnee?.nom ||
                "Toutes les classes"}
            </div>

            <div>
              <strong>
                Période :
              </strong>{" "}
              {periodeSelectionnee?.nom ||
                "Toutes les périodes"}
            </div>

            {anneeScolaire && (
              <div>
                <strong>
                  Année :
                </strong>{" "}
                {anneeScolaire}
              </div>
            )}
          </div>
        </div>

        {/* ====================================================
            STATISTIQUES
        ==================================================== */}

        <div
          style={styles.statsGrid}
          className="jm-classement-stats"
        >
          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#eff6ff",
              }}
            >
              👨‍🎓
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Élèves
              </div>

              <div
                style={
                  styles.statValue
                }
              >
                {
                  statistiques.totalEleves
                }
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                dans la sélection
              </div>
            </div>
          </div>

          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#ecfdf5",
              }}
            >
              📝
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Évalués
              </div>

              <div
                style={
                  styles.statValue
                }
              >
                {
                  statistiques.elevesEvalues
                }
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                avec au moins une
                note
              </div>
            </div>
          </div>

          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#eef2ff",
              }}
            >
              📈
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Moyenne classe
              </div>

              <div
                style={{
                  ...styles.statValue,
                  color:
                    statistiques.moyenneClasse !==
                    null
                      ? "#2563eb"
                      : "#94a3b8",
                }}
              >
                {statistiques.moyenneClasse !==
                null
                  ? `${formatNombre(
                      statistiques.moyenneClasse,
                    )}/20`
                  : "—"}
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                moyenne générale
              </div>
            </div>
          </div>

          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#fef3c7",
              }}
            >
              🏆
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Meilleure moyenne
              </div>

              <div
                style={
                  styles.statValue
                }
              >
                {statistiques.meilleureMoyenne !==
                null
                  ? `${formatNombre(
                      statistiques.meilleureMoyenne,
                    )}/20`
                  : "—"}
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                meilleur résultat
              </div>
            </div>
          </div>

          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#dcfce7",
              }}
            >
              ✅
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Admis
              </div>

              <div
                style={{
                  ...styles.statValue,
                  color: "#15803d",
                }}
              >
                {statistiques.admis}
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                moyenne ≥ 10/20
              </div>
            </div>
          </div>

          <div
            style={styles.statCard}
            className="jm-classement-stat-card"
          >
            <div
              style={{
                ...styles.statIcon,
                background:
                  "#f0fdf4",
              }}
            >
              🎯
            </div>

            <div>
              <div
                style={
                  styles.statLabel
                }
              >
                Taux de réussite
              </div>

              <div
                style={{
                  ...styles.statValue,
                  color: "#16a34a",
                }}
              >
                {formatNombre(
                  statistiques.tauxReussite,
                )}
                %
              </div>

              <div
                style={
                  styles.statHint
                }
              >
                parmi les élèves
                évalués
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================
            TOP 3
        ==================================================== */}

        <div
          style={styles.topSection}
          className="jm-classement-top-section"
        >
          <div
            style={
              styles.sectionHeading
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                🏆 Meilleurs élèves
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Les trois premières
                places du classement.
              </p>
            </div>

            {premierEleve && (
              <div
                style={
                  styles.bestBadge
                }
              >
                ⭐ Meilleure moyenne :{" "}
                {formatNombre(
                  premierEleve.moyenne ??
                    0,
                )}
                /20
              </div>
            )}
          </div>

          {topTrois.length ===
          0 ? (
            <div
              style={
                styles.emptyTop
              }
            >
              <div
                style={
                  styles.emptyIcon
                }
              >
                📚
              </div>

              <div>
                <strong>
                  Aucun classement
                  disponible
                </strong>

                <p>
                  Les élèves
                  apparaîtront ici
                  lorsqu'ils auront
                  des notes.
                </p>
              </div>
            </div>
          ) : (
            <div
              style={styles.topGrid}
              className="jm-classement-top"
            >
              {topTrois.map(
                (eleve) => (
                  <button
                    key={
                      eleve.eleveId
                    }
                    type="button"
                    onClick={() =>
                      setSelectedEleve(
                        eleve,
                      )
                    }
                    style={{
                      ...styles.topCard,
                      ...(eleve.rang ===
                      1
                        ? styles.topCardFirst
                        : {}),
                    }}
                  >
                    <div
                      style={{
                        ...styles.topRank,
                        ...styleRang(
                          eleve.rang,
                        ),
                      }}
                    >
                      {afficherRang(
                        eleve.rang,
                      )}
                    </div>

                    <div
                      style={
                        styles.topAvatar
                      }
                    >
                      {eleve.nomComplet
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div
                      style={
                        styles.topName
                      }
                    >
                      {
                        eleve.nomComplet
                      }
                    </div>

                    <div
                      style={
                        styles.topMatricule
                      }
                    >
                      {
                        eleve.matricule
                      }
                    </div>

                    <div
                      style={{
                        ...styles.topAverage,
                        ...styleMoyenne(
                          eleve.moyenne,
                        ),
                      }}
                    >
                      {eleve.moyenne !==
                      null
                        ? `${formatNombre(
                            eleve.moyenne,
                          )}/20`
                        : "—"}
                    </div>

                    <div
                      style={
                        styles.topMention
                      }
                    >
                      {mentionMoyenne(
                        eleve.moyenne,
                      )}
                    </div>
                  </button>
                ),
              )}
            </div>
          )}
        </div>

        {/* ====================================================
            TABLEAU
        ==================================================== */}

        <div
          style={styles.tableCard}
          className="jm-classement-table-card"
        >
          <div
            style={
              styles.tableHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                📋 Classement général
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Classement par moyenne
                générale décroissante.
              </p>
            </div>

            <div
              style={
                styles.resultCount
              }
            >
              {
                classementComplet.length
              }{" "}
              élève
              {classementComplet.length !==
              1
                ? "s"
                : ""}
            </div>
          </div>

          {classementComplet.length ===
          0 ? (
            <div
              style={
                styles.emptyTable
              }
            >
              <div
                style={
                  styles.emptyTableIcon
                }
              >
                📊
              </div>

              <h3>
                Aucun élève trouvé
              </h3>

              <p>
                Aucun élève ne
                correspond aux filtres
                sélectionnés.
              </p>
            </div>
          ) : (
            <div
              style={
                styles.tableWrapper
              }
            >
              <table
                style={styles.table}
                className="jm-classement-table"
              >
                <thead>
                  <tr>
                    <th
                      style={
                        styles.th
                      }
                    >
                      Rang
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        minWidth:
                          "240px",
                      }}
                    >
                      Élève
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Matricule
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Matières
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Coefficients
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Points
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Moyenne
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      %
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Décision
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Détail
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {classementComplet.map(
                    (
                      eleve,
                      index,
                    ) => {
                      const decision =
                        decisionMoyenne(
                          eleve.moyenne,
                        )

                      const admis =
                        eleve.moyenne !==
                          null &&
                        eleve.moyenne >=
                          10

                      return (
                        <tr
                          key={
                            eleve.eleveId
                          }
                          style={
                            index %
                              2 ===
                            0
                              ? styles.evenRow
                              : styles.oddRow
                          }
                        >
                          <td
                            style={
                              styles.td
                            }
                          >
                            <span
                              style={{
                                ...styles.rankBadge,
                                ...styleRang(
                                  eleve.rang,
                                ),
                              }}
                            >
                              {afficherRang(
                                eleve.rang,
                              )}
                            </span>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <div
                              style={
                                styles.studentCell
                              }
                            >
                              <div
                                style={
                                  styles.studentAvatar
                                }
                              >
                                {eleve.nomComplet
                                  .charAt(
                                    0,
                                  )
                                  .toUpperCase()}
                              </div>

                              <div>
                                <div
                                  style={
                                    styles.studentName
                                  }
                                >
                                  {
                                    eleve.nomComplet
                                  }
                                </div>

                                <div
                                  style={
                                    styles.studentClass
                                  }
                                >
                                  {
                                    eleve.classeNom
                                  }
                                </div>
                              </div>
                            </div>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <span
                              style={
                                styles.matricule
                              }
                            >
                              {
                                eleve.matricule
                              }
                            </span>
                          </td>

                          <td
                            style={{
                              ...styles.td,
                              textAlign:
                                "center",
                            }}
                          >
                            <span
                              style={
                                styles.numberBadge
                              }
                            >
                              {
                                eleve.matieres
                              }
                            </span>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatNombre(
                              eleve.totalCoefficients,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatNombre(
                              eleve.totalPoints,
                            )}
                          </td>

                          <td
                            style={{
                              ...styles.td,
                              textAlign:
                                "center",
                            }}
                          >
                            <span
                              style={{
                                ...styles.averageValue,
                                ...styleMoyenne(
                                  eleve.moyenne,
                                ),
                              }}
                            >
                              {eleve.moyenne !==
                              null
                                ? `${formatNombre(
                                    eleve.moyenne,
                                  )}/20`
                                : "—"}
                            </span>
                          </td>

                          <td
                            style={{
                              ...styles.td,
                              textAlign:
                                "center",
                            }}
                          >
                            {eleve.pourcentage !==
                            null
                              ? `${formatNombre(
                                  eleve.pourcentage,
                                )}%`
                              : "—"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <span
                              style={{
                                ...styles.decisionBadge,
                                background:
                                  eleve.moyenne ===
                                  null
                                    ? "#f1f5f9"
                                    : admis
                                      ? "#dcfce7"
                                      : "#fee2e2",
                                color:
                                  eleve.moyenne ===
                                  null
                                    ? "#64748b"
                                    : admis
                                      ? "#166534"
                                      : "#991b1b",
                              }}
                            >
                              {decision}
                            </span>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedEleve(
                                  eleve,
                                )
                              }
                              style={
                                styles.detailButton
                              }
                            >
                              👁️ Voir
                            </button>
                          </td>
                        </tr>
                      )
                    },
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ====================================================
            PIED
        ==================================================== */}

        <div
          style={
            styles.footerInfo
          }
          className="jm-classement-footer"
        >
          <div>
            <strong>
              JM GESTION
            </strong>{" "}
            — Classement scolaire
            automatique
          </div>

          <div>
            Généré le{" "}
            {formatDate(
              new Date().toISOString(),
            )}
          </div>
        </div>
      </div>

      {/* ======================================================
          MODALE
      ====================================================== */}

      {selectedEleve && (
        <div
          style={
            styles.modalOverlay
          }
          className="jm-classement-modal"
          onClick={() =>
            setSelectedEleve(
              null,
            )
          }
        >
          <div
            style={styles.modal}
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  DÉTAIL DU CLASSEMENT
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {
                    selectedEleve.nomComplet
                  }
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Matricule :{" "}
                  {
                    selectedEleve.matricule
                  }
                  {" • "}
                  {
                    selectedEleve.classeNom
                  }
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedEleve(
                    null,
                  )
                }
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <div
              style={
                styles.modalSummary
              }
              className="jm-classement-modal-summary"
            >
              <div
                style={
                  styles.modalSummaryItem
                }
              >
                <span>Rang</span>

                <strong>
                  {afficherRang(
                    selectedEleve.rang,
                  )}
                </strong>
              </div>

              <div
                style={
                  styles.modalSummaryItem
                }
              >
                <span>Moyenne</span>

                <strong
                  style={styleMoyenne(
                    selectedEleve.moyenne,
                  )}
                >
                  {selectedEleve.moyenne !==
                  null
                    ? `${formatNombre(
                        selectedEleve.moyenne,
                      )}/20`
                    : "—"}
                </strong>
              </div>

              <div
                style={
                  styles.modalSummaryItem
                }
              >
                <span>
                  Pourcentage
                </span>

                <strong>
                  {selectedEleve.pourcentage !==
                  null
                    ? `${formatNombre(
                        selectedEleve.pourcentage,
                      )}%`
                    : "—"}
                </strong>
              </div>

              <div
                style={
                  styles.modalSummaryItem
                }
              >
                <span>
                  Décision
                </span>

                <strong>
                  {decisionMoyenne(
                    selectedEleve.moyenne,
                  )}
                </strong>
              </div>
            </div>

            <div
              style={
                styles.detailSection
              }
            >
              <div
                style={
                  styles.detailSectionHeader
                }
              >
                <div>
                  <h3
                    style={
                      styles.detailTitle
                    }
                  >
                    📚 Résultats par
                    matière
                  </h3>

                  <p
                    style={
                      styles.detailSubtitle
                    }
                  >
                    Détail des évaluations
                    prises en compte.
                  </p>
                </div>

                <div
                  style={
                    styles.detailCount
                  }
                >
                  {
                    selectedEleve
                      .evaluations
                      .length
                  }{" "}
                  matière
                  {selectedEleve
                    .evaluations
                    .length !==
                  1
                    ? "s"
                    : ""}
                </div>
              </div>

              {selectedEleve
                .evaluations.length ===
              0 ? (
                <div
                  style={
                    styles.noEvaluation
                  }
                >
                  <div>
                    📝
                  </div>

                  <p>
                    Aucune note
                    disponible pour
                    cette sélection.
                  </p>
                </div>
              ) : (
                <div
                  style={
                    styles.detailTableWrapper
                  }
                >
                  <table
                    style={
                      styles.detailTable
                    }
                  >
                    <thead>
                      <tr>
                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          Matière
                        </th>

                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          Note
                        </th>

                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          / Barème
                        </th>

                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          Moyenne /20
                        </th>

                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          Coef.
                        </th>

                        <th
                          style={
                            styles.detailTh
                          }
                        >
                          Points
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedEleve.evaluations.map(
                        (
                          evaluation,
                        ) => (
                          <tr
                            key={
                              evaluation.matiereId
                            }
                          >
                            <td
                              style={
                                styles.detailTd
                              }
                            >
                              <strong>
                                {
                                  evaluation.matiereNom
                                }
                              </strong>

                              {evaluation.matiereCode && (
                                <span
                                  style={
                                    styles.subjectCode
                                  }
                                >
                                  {
                                    evaluation.matiereCode
                                  }
                                </span>
                              )}
                            </td>

                            <td
                              style={
                                styles.detailTd
                              }
                            >
                              {formatNombre(
                                evaluation.totalNote,
                              )}
                            </td>

                            <td
                              style={
                                styles.detailTd
                              }
                            >
                              {formatNombre(
                                evaluation.totalBareme,
                              )}
                            </td>

                            <td
                              style={{
                                ...styles.detailTd,
                                fontWeight: 800,
                              }}
                            >
                              {formatNombre(
                                evaluation.moyenneSur20,
                              )}
                              /20
                            </td>

                            <td
                              style={
                                styles.detailTd
                              }
                            >
                              {formatNombre(
                                evaluation.coefficient,
                              )}
                            </td>

                            <td
                              style={{
                                ...styles.detailTd,
                                fontWeight: 800,
                              }}
                            >
                              {formatNombre(
                                evaluation.points,
                              )}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              style={
                styles.modalFooter
              }
            >
              <div>
                <strong>
                  Mention :
                </strong>{" "}
                {mentionMoyenne(
                  selectedEleve.moyenne,
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedEleve(
                    null,
                  )
                }
                style={
                  styles.modalCloseButton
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
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
    padding: "24px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: "#0f172a",
  },

  container: {
    width: "100%",
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    background: "#ffffff",
    borderRadius: "24px",
    padding: "24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    marginBottom: "20px",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 12px 35px rgba(15, 23, 42, 0.07)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
    minWidth: 0,
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    color: "#2563eb",
    letterSpacing: "0.12em",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    lineHeight: 1.2,
    fontWeight: 900,
    color: "#0f172a",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  backButton: {
    border: "1px solid #dbeafe",
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "11px 15px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  printButton: {
    border: "none",
    background: "#0f172a",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: 700,
  },

  refreshButton: {
    border: "1px solid #bfdbfe",
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "11px 16px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: 700,
  },

  successCard: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#f0fdf4",
    color: "#166534",
    border: "1px solid #bbf7d0",
    borderRadius: "14px",
    padding: "13px 16px",
    marginBottom: "18px",
    fontSize: "14px",
    fontWeight: 600,
  },

  errorCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: "14px",
    background: "#fff7ed",
    color: "#9a3412",
    border: "1px solid #fed7aa",
    borderRadius: "16px",
    padding: "17px",
    marginBottom: "18px",
  },

  errorIcon: {
    fontSize: "24px",
    flexShrink: 0,
  },

  errorContent: {
    flex: 1,
  },

  retryButton: {
    marginTop: "10px",
    border: "none",
    background: "#ea580c",
    color: "#ffffff",
    padding: "9px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
  },

  filterCard: {
    background: "#ffffff",
    borderRadius: "22px",
    padding: "22px",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
    marginBottom: "20px",
  },

  filterHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "20px",
  },

  filterTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
    color: "#0f172a",
  },

  filterDescription: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  resetButton: {
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    color: "#475569",
    padding: "9px 13px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "15px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 800,
    color: "#475569",
  },

  input: {
    width: "100%",
    height: "44px",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "11px",
    padding: "0 12px",
    background: "#ffffff",
    color: "#0f172a",
    outline: "none",
    fontSize: "14px",
  },

  searchWrapper: {
    height: "44px",
    display: "flex",
    alignItems: "center",
    border: "1px solid #cbd5e1",
    borderRadius: "11px",
    background: "#ffffff",
    overflow: "hidden",
  },

  searchIcon: {
    paddingLeft: "12px",
    fontSize: "15px",
  },

  searchInput: {
    flex: 1,
    height: "100%",
    border: "none",
    outline: "none",
    padding: "0 10px",
    fontSize: "14px",
    color: "#0f172a",
    background: "transparent",
    minWidth: 0,
  },

  contextBar: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
    marginTop: "18px",
    padding: "12px 14px",
    background: "#f8fafc",
    borderRadius: "12px",
    border: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: "13px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(6, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "17px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    minWidth: 0,
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  statLabel: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 700,
    marginBottom: "3px",
  },

  statValue: {
    color: "#0f172a",
    fontSize: "20px",
    fontWeight: 900,
    lineHeight: 1.1,
  },

  statHint: {
    color: "#94a3b8",
    fontSize: "10px",
    marginTop: "3px",
  },

  topSection: {
    background: "#ffffff",
    borderRadius: "22px",
    padding: "22px",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
    marginBottom: "20px",
  },

  sectionHeading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "17px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
    color: "#0f172a",
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  bestBadge: {
    background: "#fef3c7",
    color: "#92400e",
    border: "1px solid #fde68a",
    padding: "9px 13px",
    borderRadius: "10px",
    fontSize: "12px",
    fontWeight: 800,
  },

  topGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "15px",
  },

  topCard: {
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: "18px",
    padding: "18px",
    cursor: "pointer",
    textAlign: "center",
  },

  topCardFirst: {
    border: "1px solid #fcd34d",
    background:
      "linear-gradient(180deg, #fffbeb 0%, #ffffff 100%)",
  },

  topRank: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "7px 11px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 900,
    marginBottom: "12px",
  },

  topAvatar: {
    width: "58px",
    height: "58px",
    borderRadius: "50%",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 10px",
    fontSize: "22px",
    fontWeight: 900,
  },

  topName: {
    fontSize: "15px",
    fontWeight: 800,
    color: "#0f172a",
  },

  topMatricule: {
    fontSize: "11px",
    color: "#94a3b8",
    marginTop: "4px",
  },

  topAverage: {
    fontSize: "22px",
    marginTop: "13px",
  },

  topMention: {
    marginTop: "5px",
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  emptyTop: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    padding: "25px",
    background: "#f8fafc",
    borderRadius: "14px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "35px",
  },

  tableCard: {
    background: "#ffffff",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
    overflow: "hidden",
  },

  tableHeader: {
    padding: "22px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  resultCount: {
    background: "#eff6ff",
    color: "#1d4ed8",
    border: "1px solid #bfdbfe",
    padding: "8px 12px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: "1050px",
    borderCollapse: "collapse",
    fontSize: "13px",
  },

  th: {
    background: "#f8fafc",
    color: "#475569",
    padding: "13px 12px",
    textAlign: "left",
    fontSize: "11px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: "0.03em",
    borderBottom:
      "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 12px",
    borderBottom:
      "1px solid #f1f5f9",
    color: "#334155",
    verticalAlign: "middle",
    whiteSpace: "nowrap",
  },

  evenRow: {
    background: "#ffffff",
  },

  oddRow: {
    background: "#fafcff",
  },

  rankBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "58px",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 900,
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  studentAvatar: {
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    background: "#eff6ff",
    color: "#2563eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
    flexShrink: 0,
  },

  studentName: {
    color: "#0f172a",
    fontWeight: 800,
  },

  studentClass: {
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "2px",
  },

  matricule: {
    color: "#64748b",
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "12px",
  },

  numberBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "28px",
    height: "28px",
    borderRadius: "8px",
    background: "#f1f5f9",
    color: "#475569",
    fontWeight: 800,
  },

  averageValue: {
    fontSize: "14px",
  },

  decisionBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 800,
  },

  detailButton: {
    border: "1px solid #dbeafe",
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "7px 10px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "11px",
  },

  emptyTable: {
    minHeight: "260px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: "30px",
    color: "#64748b",
  },

  emptyTableIcon: {
    fontSize: "45px",
    marginBottom: "10px",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 9999,
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "1000px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "22px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "15px",
    padding: "22px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "0.1em",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "22px",
    fontWeight: 900,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  closeButton: {
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "23px",
    lineHeight: 1,
    cursor: "pointer",
  },

  modalSummary: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "12px",
    padding: "18px 22px",
    background: "#f8fafc",
  },

  modalSummaryItem: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  detailSection: {
    padding: "22px",
  },

  detailSectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "14px",
  },

  detailTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 800,
  },

  detailSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  detailCount: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  detailTableWrapper: {
    overflowX: "auto",
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
  },

  detailTable: {
    width: "100%",
    minWidth: "650px",
    borderCollapse: "collapse",
    fontSize: "13px",
  },

  detailTh: {
    background: "#f8fafc",
    padding: "11px",
    textAlign: "left",
    fontSize: "11px",
    fontWeight: 800,
    color: "#475569",
    borderBottom:
      "1px solid #e2e8f0",
  },

  detailTd: {
    padding: "11px",
    borderBottom:
      "1px solid #f1f5f9",
    color: "#334155",
  },

  subjectCode: {
    display: "block",
    color: "#94a3b8",
    fontSize: "10px",
    marginTop: "2px",
  },

  noEvaluation: {
    textAlign: "center",
    padding: "30px",
    background: "#f8fafc",
    borderRadius: "13px",
    color: "#64748b",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #e2e8f0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
  },

  modalCloseButton: {
    border: "none",
    background: "#0f172a",
    color: "#ffffff",
    padding: "10px 17px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
  },

  footerInfo: {
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
    padding: "18px 5px 5px",
    color: "#94a3b8",
    fontSize: "11px",
  },

  loadingCard: {
    minHeight: "430px",
    background: "#ffffff",
    borderRadius: "24px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "40px",
    boxSizing: "border-box",
    boxShadow:
      "0 12px 40px rgba(15, 23, 42, 0.08)",
    border: "1px solid #e2e8f0",
  },

  loadingIcon: {
    fontSize: "55px",
    marginBottom: "14px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "25px",
    fontWeight: 900,
    color: "#0f172a",
  },

  loadingText: {
    margin: "9px 0 20px",
    color: "#64748b",
    fontSize: "14px",
    textAlign: "center",
  },

  spinner: {
    width: "34px",
    height: "34px",
    borderRadius: "50%",
    border: "4px solid #dbeafe",
    borderTopColor: "#2563eb",
    animation:
      "jm-classement-spin 1s linear infinite",
  },
}

// ============================================================
// RESPONSIVE + IMPRESSION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-classement-eleves-style",
  )
) {
  const styleElement =
    document.createElement(
      "style",
    )

  styleElement.id =
    "jm-classement-eleves-style"

  styleElement.textContent = `
    @keyframes jm-classement-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 1200px) {
      .jm-classement-page {
        padding: 16px !important;
      }

      .jm-classement-stats {
        grid-template-columns:
          repeat(3, minmax(0, 1fr)) !important;
      }
    }

    @media (max-width: 850px) {
      .jm-classement-filters {
        grid-template-columns:
          repeat(2, minmax(0, 1fr)) !important;
      }

      .jm-classement-top {
        grid-template-columns:
          1fr !important;
      }

      .jm-classement-header {
        flex-direction: column !important;
        align-items: stretch !important;
      }

      .jm-classement-header-actions {
        justify-content: flex-start !important;
      }
    }

    @media (max-width: 600px) {
      .jm-classement-page {
        padding: 10px !important;
      }

      .jm-classement-stats {
        grid-template-columns:
          1fr !important;
      }

      .jm-classement-filters {
        grid-template-columns:
          1fr !important;
      }

      .jm-classement-header-left {
        flex-direction: column !important;
        align-items: flex-start !important;
      }

      .jm-classement-title {
        font-size: 23px !important;
      }

      .jm-classement-modal-summary {
        grid-template-columns:
          repeat(2, minmax(0, 1fr)) !important;
      }

      .jm-classement-filter-header {
        flex-direction: column !important;
        align-items: stretch !important;
      }

      .jm-classement-footer {
        flex-direction: column !important;
        align-items: flex-start !important;
      }
    }

    @media print {
      @page {
        size: A4 landscape;
        margin: 10mm;
      }

      body {
        background: #ffffff !important;
      }

      body * {
        visibility: hidden;
      }

      .jm-classement-print-area,
      .jm-classement-print-area * {
        visibility: visible;
      }

      .jm-classement-print-area {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        background: #ffffff !important;
      }

      .jm-classement-no-print {
        display: none !important;
      }

      .jm-classement-page {
        background: #ffffff !important;
        padding: 0 !important;
      }

      .jm-classement-container {
        max-width: none !important;
      }

      .jm-classement-table-card,
      .jm-classement-filter-card,
      .jm-classement-top-section {
        box-shadow: none !important;
        border: 1px solid #d1d5db !important;
      }

      .jm-classement-table {
        min-width: 0 !important;
        font-size: 9px !important;
      }

      .jm-classement-table th,
      .jm-classement-table td {
        padding: 5px !important;
      }

      .jm-classement-stats {
        grid-template-columns:
          repeat(6, 1fr) !important;
      }

      .jm-classement-stat-card {
        box-shadow: none !important;
        padding: 8px !important;
      }

      .jm-classement-top-section {
        display: none !important;
      }

      .jm-classement-header {
        box-shadow: none !important;
        border: 0 !important;
        padding: 0 0 10px !important;
      }

      .jm-classement-filter-card {
        margin-bottom: 10px !important;
        padding: 10px !important;
      }

      .jm-classement-modal {
        display: none !important;
      }
    }
  `

  document.head.appendChild(
    styleElement,
  )
}