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

type RapportPresencesProps = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
}

type StatutPresence =
  | "present"
  | "absent"
  | "retard"

type Presence = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string
  date_presence: string
  statut: StatutPresence
  observation: string | null
  created_at: string
}

type LigneRapport = {
  eleveId: string
  nomComplet: string
  matricule: string
  classeId: string
  classeNom: string
  total: number
  presents: number
  absents: number
  retards: number
  taux: number
}

// ============================================================
// CONSTANTES
// ============================================================

const statutLabels: Record<
  StatutPresence,
  string
> = {
  present: "Présent",
  absent: "Absent",
  retard: "Retard",
}

const statutIcons: Record<
  StatutPresence,
  string
> = {
  present: "✅",
  absent: "❌",
  retard: "⏰",
}

// ============================================================
// OUTILS
// ============================================================

function formatDate(date: string) {
  if (!date) return "-"

  const parts = date.split("-")

  if (parts.length !== 3) {
    return date
  }

  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function getToday() {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0")
  const day = String(
    date.getDate(),
  ).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function getFirstDayOfMonth() {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0")

  return `${year}-${month}-01`
}

function getNomComplet(eleve: Eleve) {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function calculerTaux(
  presents: number,
  total: number,
) {
  if (total === 0) {
    return 0
  }

  return Math.round(
    (presents / total) * 100,
  )
}

function getTauxStyle(
  taux: number,
): CSSProperties {
  if (taux >= 90) {
    return {
      color: "#15803d",
      background: "#dcfce7",
    }
  }

  if (taux >= 75) {
    return {
      color: "#a16207",
      background: "#fef9c3",
    }
  }

  return {
    color: "#b91c1c",
    background: "#fee2e2",
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function RapportPresences({
  establishmentId,
  onBack,
}: RapportPresencesProps) {
  // ----------------------------------------------------------
  // ETATS
  // ----------------------------------------------------------

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [presences, setPresences] =
    useState<Presence[]>([])

  const [dateDebut, setDateDebut] =
    useState(getFirstDayOfMonth())

  const [dateFin, setDateFin] =
    useState(getToday())

  const [classeId, setClasseId] =
    useState("")

  const [recherche, setRecherche] =
    useState("")

  const [chargement, setChargement] =
    useState(true)

  const [erreur, setErreur] =
    useState("")

  const [actualisation, setActualisation] =
    useState(false)

  const [
    eleveSelectionne,
    setEleveSelectionne,
  ] = useState<string | null>(null)

  // ----------------------------------------------------------
  // CHARGEMENT DES DONNEES
  // ----------------------------------------------------------

  async function chargerDonnees() {
    if (!establishmentId) {
      setErreur(
        "Identifiant de l'établissement manquant.",
      )
      setChargement(false)
      return
    }

    try {
      setErreur("")

      const [
        classesResult,
        elevesResult,
        presencesResult,
      ] = await Promise.all([
        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("presences")
          .select(
            "id, establishment_id, eleve_id, classe_id, date_presence, statut, observation, created_at",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_presence", {
            ascending: false,
          }),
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

      if (presencesResult.error) {
        throw new Error(
          `Erreur présences : ${presencesResult.error.message}`,
        )
      }

      setClasses(
        (classesResult.data ??
          []) as Classe[],
      )

      setEleves(
        (elevesResult.data ??
          []) as Eleve[],
      )

      setPresences(
        (presencesResult.data ??
          []) as Presence[],
      )
    } catch (error) {
      console.error(error)

      if (error instanceof Error) {
        setErreur(error.message)
      } else {
        setErreur(
          "Impossible de charger le rapport des présences.",
        )
      }
    } finally {
      setChargement(false)
      setActualisation(false)
    }
  }

  useEffect(() => {
    void chargerDonnees()
  }, [establishmentId])

  // ----------------------------------------------------------
  // MAP DES CLASSES
  // ----------------------------------------------------------

  const classesMap = useMemo(() => {
    const map = new Map<string, Classe>()

    classes.forEach((classe) => {
      map.set(classe.id, classe)
    })

    return map
  }, [classes])

  // ----------------------------------------------------------
  // PERIODE VALIDEE
  // ----------------------------------------------------------

  const periodeValide = useMemo(() => {
    if (!dateDebut || !dateFin) {
      return true
    }

    return dateDebut <= dateFin
  }, [dateDebut, dateFin])

  // ----------------------------------------------------------
  // PRESENCES FILTREES
  // ----------------------------------------------------------

  const presencesFiltrees = useMemo(() => {
    if (!periodeValide) {
      return []
    }

    return presences.filter(
      (presence) => {
        const dateOK =
          (!dateDebut ||
            presence.date_presence >=
              dateDebut) &&
          (!dateFin ||
            presence.date_presence <=
              dateFin)

        const classeOK =
          !classeId ||
          presence.classe_id === classeId

        return dateOK && classeOK
      },
    )
  }, [
    presences,
    dateDebut,
    dateFin,
    classeId,
    periodeValide,
  ])

  // ----------------------------------------------------------
  // MAP DES PRESENCES PAR ELEVE
  // ----------------------------------------------------------

  const presencesParEleve = useMemo(() => {
    const map = new Map<
      string,
      Presence[]
    >()

    presencesFiltrees.forEach(
      (presence) => {
        const liste =
          map.get(presence.eleve_id) ??
          []

        liste.push(presence)

        map.set(
          presence.eleve_id,
          liste,
        )
      },
    )

    return map
  }, [presencesFiltrees])

  // ----------------------------------------------------------
  // RAPPORT PAR ELEVE
  // ----------------------------------------------------------

  const rapport = useMemo(() => {
    const lignes: LigneRapport[] = []

    eleves.forEach((eleve) => {
      if (!eleve.classe_id) {
        return
      }

      if (
        classeId &&
        eleve.classe_id !== classeId
      ) {
        return
      }

      const classe = classesMap.get(
        eleve.classe_id,
      )

      const liste =
        presencesParEleve.get(
          eleve.id,
        ) ?? []

      const presents = liste.filter(
        (p) => p.statut === "present",
      ).length

      const absents = liste.filter(
        (p) => p.statut === "absent",
      ).length

      const retards = liste.filter(
        (p) => p.statut === "retard",
      ).length

      const total =
        presents +
        absents +
        retards

      if (total === 0) {
        return
      }

      const nomComplet =
        getNomComplet(eleve)

      const rechercheNormalisee =
        recherche
          .trim()
          .toLowerCase()

      if (rechercheNormalisee) {
        const texte = [
          nomComplet,
          eleve.matricule ?? "",
          classe?.nom ?? "",
        ]
          .join(" ")
          .toLowerCase()

        if (
          !texte.includes(
            rechercheNormalisee,
          )
        ) {
          return
        }
      }

      lignes.push({
        eleveId: eleve.id,
        nomComplet,
        matricule:
          eleve.matricule ?? "-",
        classeId: eleve.classe_id,
        classeNom:
          classe?.nom ??
          "Classe inconnue",
        total,
        presents,
        absents,
        retards,
        taux: calculerTaux(
          presents,
          total,
        ),
      })
    })

    lignes.sort((a, b) =>
      a.nomComplet.localeCompare(
        b.nomComplet,
        "fr",
      ),
    )

    return lignes
  }, [
    eleves,
    classeId,
    classesMap,
    presencesParEleve,
    recherche,
  ])

  // ----------------------------------------------------------
  // STATISTIQUES GENERALES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    const total =
      presencesFiltrees.length

    const presents =
      presencesFiltrees.filter(
        (p) => p.statut === "present",
      ).length

    const absents =
      presencesFiltrees.filter(
        (p) => p.statut === "absent",
      ).length

    const retards =
      presencesFiltrees.filter(
        (p) => p.statut === "retard",
      ).length

    const taux = calculerTaux(
      presents,
      total,
    )

    return {
      total,
      presents,
      absents,
      retards,
      taux,
      eleves: rapport.length,
    }
  }, [
    presencesFiltrees,
    rapport.length,
  ])

  // ----------------------------------------------------------
  // ELEVE SELECTIONNE
  // ----------------------------------------------------------

  const detailEleve = useMemo(() => {
    if (!eleveSelectionne) {
      return null
    }

    const eleve = eleves.find(
      (item) =>
        item.id ===
        eleveSelectionne,
    )

    if (!eleve) {
      return null
    }

    const classe = eleve.classe_id
      ? classesMap.get(
          eleve.classe_id,
        )
      : undefined

    const lignes =
      presencesParEleve.get(
        eleve.id,
      ) ?? []

    const triees = [...lignes].sort(
      (a, b) =>
        b.date_presence.localeCompare(
          a.date_presence,
        ),
    )

    return {
      eleve,
      classe,
      lignes: triees,
    }
  }, [
    eleveSelectionne,
    eleves,
    classesMap,
    presencesParEleve,
  ])

  // ----------------------------------------------------------
  // ACTUALISER
  // ----------------------------------------------------------

  async function actualiser() {
    setActualisation(true)

    await chargerDonnees()
  }

  // ----------------------------------------------------------
  // RESET FILTRES
  // ----------------------------------------------------------

  function reinitialiserFiltres() {
    setDateDebut(
      getFirstDayOfMonth(),
    )

    setDateFin(getToday())
    setClasseId("")
    setRecherche("")
  }

  // ----------------------------------------------------------
  // IMPRESSION
  // ----------------------------------------------------------

  function imprimer() {
    window.print()
  }

  // ----------------------------------------------------------
  // RENDU
  // ----------------------------------------------------------

  return (
    <div style={styles.page}>
      <style>
        {`
          * {
            box-sizing: border-box;
          }

          @media print {
            body {
              background: white !important;
            }

            .rapport-no-print {
              display: none !important;
            }

            .rapport-print {
              box-shadow: none !important;
              border: none !important;
            }

            .rapport-page {
              padding: 0 !important;
              background: white !important;
            }

            .rapport-table {
              font-size: 11px !important;
            }

            .rapport-table th,
            .rapport-table td {
              padding: 7px 5px !important;
            }
          }

          @media (max-width: 900px) {
            .rapport-filter-grid {
              grid-template-columns: 1fr 1fr !important;
            }

            .rapport-stats {
              grid-template-columns: repeat(2, 1fr) !important;
            }
          }

          @media (max-width: 600px) {
            .rapport-filter-grid {
              grid-template-columns: 1fr !important;
            }

            .rapport-stats {
              grid-template-columns: 1fr 1fr !important;
            }

            .rapport-header {
              flex-direction: column !important;
              align-items: stretch !important;
            }

            .rapport-actions {
              width: 100% !important;
            }

            .rapport-actions button {
              flex: 1 !important;
            }

            .rapport-table-wrapper {
              overflow-x: auto !important;
            }

            .rapport-table {
              min-width: 850px !important;
            }
          }
        `}
      </style>

      <div style={styles.container}>
        {/* ================================================== */}
        {/* EN-TETE */}
        {/* ================================================== */}

        <div
          className="rapport-header"
          style={styles.header}
        >
          <div>
            <button
              className="rapport-no-print"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>
                📊
              </div>

              <div>
                <h1 style={styles.title}>
                  Rapport des présences
                </h1>

                <p style={styles.subtitle}>
                  Analyse détaillée de
                  l'assiduité des élèves
                </p>
              </div>
            </div>
          </div>

          <div
            className="rapport-no-print rapport-actions"
            style={styles.actions}
          >
            <button
              onClick={actualiser}
              disabled={actualisation}
              style={styles.secondaryButton}
            >
              🔄{" "}
              {actualisation
                ? "Actualisation..."
                : "Actualiser"}
            </button>

            <button
              onClick={imprimer}
              style={styles.primaryButton}
            >
              🖨️ Imprimer
            </button>
          </div>
        </div>

        {/* ================================================== */}
        {/* ERREUR */}
        {/* ================================================== */}

        {erreur && (
          <div
            className="rapport-no-print"
            style={styles.error}
          >
            <strong>
              ⚠️ Erreur
            </strong>

            <div
              style={{
                marginTop: 5,
              }}
            >
              {erreur}
            </div>

            <button
              onClick={actualiser}
              style={styles.errorButton}
            >
              Réessayer
            </button>
          </div>
        )}

        {/* ================================================== */}
        {/* CONTENU IMPRIMABLE */}
        {/* ================================================== */}

        <div
          className="rapport-page rapport-print"
          style={styles.printArea}
        >
          {/* En-tête impression */}

          <div style={styles.printHeader}>
            <div>
              <div style={styles.printLogo}>
                JM GESTION
              </div>

              <h2
                style={styles.printTitle}
              >
                RAPPORT DES PRÉSENCES
              </h2>

              <p
                style={styles.printPeriod}
              >
                Période :
                {" "}
                {dateDebut
                  ? formatDate(
                      dateDebut,
                    )
                  : "Toutes les dates"}
                {" "}
                →{" "}
                {dateFin
                  ? formatDate(dateFin)
                  : "Toutes les dates"}
              </p>

              {classeId && (
                <p
                  style={
                    styles.printPeriod
                  }
                >
                  Classe :
                  {" "}
                  {classesMap.get(
                    classeId,
                  )?.nom ??
                    "Classe inconnue"}
                </p>
              )}
            </div>

            <div
              style={styles.printDate}
            >
              Généré le
              <br />

              <strong>
                {formatDate(
                  getToday(),
                )}
              </strong>
            </div>
          </div>

          {/* ================================================= */}
          {/* FILTRES */}
          {/* ================================================= */}

          <div
            className="rapport-no-print"
            style={styles.filterCard}
          >
            <div
              style={styles.sectionTitle}
            >
              🔎 Filtres du rapport
            </div>

            {!periodeValide && (
              <div
                style={styles.warning}
              >
                ⚠️ La date de début doit
                être antérieure ou égale
                à la date de fin.
              </div>
            )}

            <div
              className="rapport-filter-grid"
              style={styles.filterGrid}
            >
              <div style={styles.field}>
                <label
                  style={styles.label}
                >
                  Date début
                </label>

                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) =>
                    setDateDebut(
                      e.target.value,
                    )
                  }
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label
                  style={styles.label}
                >
                  Date fin
                </label>

                <input
                  type="date"
                  value={dateFin}
                  onChange={(e) =>
                    setDateFin(
                      e.target.value,
                    )
                  }
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label
                  style={styles.label}
                >
                  Classe
                </label>

                <select
                  value={classeId}
                  onChange={(e) =>
                    setClasseId(
                      e.target.value,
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
                        key={classe.id}
                        value={classe.id}
                      >
                        {classe.nom}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div style={styles.field}>
                <label
                  style={styles.label}
                >
                  Rechercher
                </label>

                <input
                  type="text"
                  value={recherche}
                  onChange={(e) =>
                    setRecherche(
                      e.target.value,
                    )
                  }
                  placeholder="Nom, matricule, classe..."
                  style={styles.input}
                />
              </div>
            </div>

            <div
              style={styles.filterActions}
            >
              <button
                onClick={
                  reinitialiserFiltres
                }
                style={
                  styles.resetButton
                }
              >
                ↺ Réinitialiser
              </button>
            </div>
          </div>

          {/* ================================================= */}
          {/* STATISTIQUES */}
          {/* ================================================= */}

          <div
            className="rapport-stats"
            style={styles.statsGrid}
          >
            <StatCard
              icon="👥"
              label="Élèves concernés"
              value={
                statistiques.eleves
              }
              description="élèves dans le rapport"
            />

            <StatCard
              icon="📝"
              label="Enregistrements"
              value={
                statistiques.total
              }
              description="présences enregistrées"
            />

            <StatCard
              icon="✅"
              label="Présents"
              value={
                statistiques.presents
              }
              description="présences"
            />

            <StatCard
              icon="❌"
              label="Absents"
              value={
                statistiques.absents
              }
              description="absences"
            />

            <StatCard
              icon="⏰"
              label="Retards"
              value={
                statistiques.retards
              }
              description="retards"
            />

            <StatCard
              icon="📈"
              label="Taux de présence"
              value={`${statistiques.taux}%`}
              description="assiduité globale"
            />
          </div>

          {/* ================================================= */}
          {/* TITRE TABLEAU */}
          {/* ================================================= */}

          <div
            style={styles.tableHeader}
          >
            <div>
              <h2
                style={styles.tableTitle}
              >
                📋 Détail par élève
              </h2>

              <p
                style={styles.tableSubtitle}
              >
                {rapport.length} élève
                {rapport.length > 1
                  ? "s"
                  : ""}{" "}
                affiché
                {rapport.length > 1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {/* ================================================= */}
          {/* CHARGEMENT */}
          {/* ================================================= */}

          {chargement ? (
            <div
              style={styles.emptyState}
            >
              <div
                style={
                  styles.loadingIcon
                }
              >
                ⏳
              </div>

              <h3
                style={styles.emptyTitle}
              >
                Chargement du rapport...
              </h3>

              <p
                style={styles.emptyText}
              >
                Récupération des données
                de présence.
              </p>
            </div>
          ) : !periodeValide ? (
            <div
              style={styles.emptyState}
            >
              <div
                style={
                  styles.loadingIcon
                }
              >
                📅
              </div>

              <h3
                style={styles.emptyTitle}
              >
                Période invalide
              </h3>

              <p
                style={styles.emptyText}
              >
                Vérifiez les dates
                sélectionnées.
              </p>
            </div>
          ) : rapport.length === 0 ? (
            <div
              style={styles.emptyState}
            >
              <div
                style={
                  styles.loadingIcon
                }
              >
                📭
              </div>

              <h3
                style={styles.emptyTitle}
              >
                Aucun résultat
              </h3>

              <p
                style={styles.emptyText}
              >
                Aucune présence ne
                correspond aux filtres
                sélectionnés.
              </p>
            </div>
          ) : (
            <div
              className="rapport-table-wrapper"
              style={
                styles.tableWrapper
              }
            >
              <table
                className="rapport-table"
                style={styles.table}
              >
                <thead>
                  <tr>
                    <th style={styles.th}>
                      #
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        textAlign: "left",
                      }}
                    >
                      Élève
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        textAlign: "left",
                      }}
                    >
                      Classe
                    </th>

                    <th style={styles.th}>
                      Total
                    </th>

                    <th style={styles.th}>
                      Présents
                    </th>

                    <th style={styles.th}>
                      Absents
                    </th>

                    <th style={styles.th}>
                      Retards
                    </th>

                    <th style={styles.th}>
                      Taux
                    </th>

                    <th
                      className="rapport-no-print"
                      style={styles.th}
                    >
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rapport.map(
                    (
                      ligne,
                      index,
                    ) => (
                      <tr
                        key={
                          ligne.eleveId
                        }
                      >
                        <td
                          style={
                            styles.td
                          }
                        >
                          {index + 1}
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            textAlign:
                              "left",
                          }}
                        >
                          <div
                            style={
                              styles.studentName
                            }
                          >
                            {
                              ligne.nomComplet
                            }
                          </div>

                          <div
                            style={
                              styles.studentMatricule
                            }
                          >
                            Matricule :{" "}
                            {
                              ligne.matricule
                            }
                          </div>
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            textAlign:
                              "left",
                          }}
                        >
                          <span
                            style={
                              styles.classBadge
                            }
                          >
                            {
                              ligne.classeNom
                            }
                          </span>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <strong>
                            {
                              ligne.total
                            }
                          </strong>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <span
                            style={{
                              ...styles.numberBadge,
                              ...styles.presentBadge,
                            }}
                          >
                            {
                              ligne.presents
                            }
                          </span>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <span
                            style={{
                              ...styles.numberBadge,
                              ...styles.absentBadge,
                            }}
                          >
                            {
                              ligne.absents
                            }
                          </span>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <span
                            style={{
                              ...styles.numberBadge,
                              ...styles.retardBadge,
                            }}
                          >
                            {
                              ligne.retards
                            }
                          </span>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <span
                            style={{
                              ...styles.tauxBadge,
                              ...getTauxStyle(
                                ligne.taux,
                              ),
                            }}
                          >
                            {ligne.taux}%
                          </span>
                        </td>

                        <td
                          className="rapport-no-print"
                          style={
                            styles.td
                          }
                        >
                          <button
                            onClick={() =>
                              setEleveSelectionne(
                                ligne.eleveId,
                              )
                            }
                            style={
                              styles.detailButton
                            }
                          >
                            👁️ Détails
                          </button>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ================================================= */}
          {/* RESUME FINAL */}
          {/* ================================================= */}

          {!chargement &&
            rapport.length > 0 && (
              <div
                style={
                  styles.summaryBox
                }
              >
                <div>
                  <strong>
                    Résumé du rapport
                  </strong>

                  <div
                    style={
                      styles.summaryDescription
                    }
                  >
                    {
                      statistiques.eleves
                    }{" "}
                    élève
                    {statistiques.eleves >
                    1
                      ? "s"
                      : ""}{" "}
                    concerné
                    {statistiques.eleves >
                    1
                      ? "s"
                      : ""}
                    ,{" "}
                    {
                      statistiques.total
                    }{" "}
                    enregistrement
                    {statistiques.total >
                    1
                      ? "s"
                      : ""}{" "}
                    de présence.
                  </div>
                </div>

                <div
                  style={
                    styles.summaryPercentage
                  }
                >
                  {
                    statistiques.taux
                  }%

                  <small>
                    taux de présence
                  </small>
                </div>
              </div>
            )}
        </div>
      </div>

      {/* ==================================================== */}
      {/* MODAL DETAIL ELEVE */}
      {/* ==================================================== */}

      {detailEleve && (
        <div
          className="rapport-no-print"
          style={
            styles.modalOverlay
          }
          onClick={() =>
            setEleveSelectionne(null)
          }
        >
          <div
            style={styles.modal}
            onClick={(e) =>
              e.stopPropagation()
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
                    styles.modalIcon
                  }
                >
                  👨‍🎓
                </div>

                <div>
                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {getNomComplet(
                      detailEleve.eleve,
                    )}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {detailEleve
                      .classe?.nom ??
                      "Classe inconnue"}
                    {" • "}
                    Matricule :{" "}
                    {detailEleve.eleve
                      .matricule ?? "-"}
                  </p>
                </div>
              </div>

              <button
                onClick={() =>
                  setEleveSelectionne(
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
                styles.modalStats
              }
            >
              {(() => {
                const lignes =
                  detailEleve.lignes

                const presents =
                  lignes.filter(
                    (p) =>
                      p.statut ===
                      "present",
                  ).length

                const absents =
                  lignes.filter(
                    (p) =>
                      p.statut ===
                      "absent",
                  ).length

                const retards =
                  lignes.filter(
                    (p) =>
                      p.statut ===
                      "retard",
                  ).length

                const taux =
                  calculerTaux(
                    presents,
                    lignes.length,
                  )

                return (
                  <>
                    <MiniStat
                      label="Total"
                      value={
                        lignes.length
                      }
                      icon="📝"
                    />

                    <MiniStat
                      label="Présents"
                      value={
                        presents
                      }
                      icon="✅"
                    />

                    <MiniStat
                      label="Absents"
                      value={
                        absents
                      }
                      icon="❌"
                    />

                    <MiniStat
                      label="Retards"
                      value={
                        retards
                      }
                      icon="⏰"
                    />

                    <MiniStat
                      label="Taux"
                      value={`${taux}%`}
                      icon="📈"
                    />
                  </>
                )
              })()}
            </div>

            <div
              style={
                styles.modalTableWrapper
              }
            >
              <table
                style={
                  styles.modalTable
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        styles.th
                      }
                    >
                      Date
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Statut
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Observation
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {detailEleve.lignes.map(
                    (presence) => (
                      <tr
                        key={
                          presence.id
                        }
                      >
                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatDate(
                            presence.date_presence,
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(presence.statut ===
                              "present"
                                ? styles.statusPresent
                                : presence.statut ===
                                  "absent"
                                ? styles.statusAbsent
                                : styles.statusRetard),
                            }}
                          >
                            {
                              statutIcons[
                                presence
                                  .statut
                              ]
                            }{" "}
                            {
                              statutLabels[
                                presence
                                  .statut
                              ]
                            }
                          </span>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {presence.observation ||
                            "-"}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>

            {detailEleve.lignes
              .length === 0 && (
              <div
                style={
                  styles.modalEmpty
                }
              >
                Aucune présence
                enregistrée pour cet
                élève sur la période.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: number | string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div
        style={styles.statContent}
      >
        <div
          style={styles.statLabel}
        >
          {label}
        </div>

        <div
          style={styles.statValue}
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
// MINI STAT
// ============================================================

function MiniStat({
  label,
  value,
  icon,
}: {
  label: string
  value: number | string
  icon: string
}) {
  return (
    <div style={styles.miniStat}>
      <div
        style={
          styles.miniStatIcon
        }
      >
        {icon}
      </div>

      <div>
        <div
          style={
            styles.miniStatLabel
          }
        >
          {label}
        </div>

        <div
          style={
            styles.miniStatValue
          }
        >
          {value}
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
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
    padding: "24px",
    color: "#0f172a",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-end",
    gap: "20px",
    marginBottom: "24px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    cursor: "pointer",
    padding: "0",
    marginBottom: "14px",
    fontSize: "14px",
    fontWeight: 600,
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
    background:
      "linear-gradient(135deg, #4f46e5, #7c3aed)",
    boxShadow:
      "0 10px 25px rgba(79, 70, 229, 0.22)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  actions: {
    display: "flex",
    gap: "10px",
  },

  primaryButton: {
    border: "none",
    borderRadius: "11px",
    padding: "12px 18px",
    background:
      "linear-gradient(135deg, #4f46e5, #7c3aed)",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
    boxShadow:
      "0 8px 20px rgba(79, 70, 229, 0.2)",
  },

  secondaryButton: {
    border:
      "1px solid #cbd5e1",
    borderRadius: "11px",
    padding: "12px 18px",
    background: "#fff",
    color: "#334155",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
  },

  error: {
    background: "#fef2f2",
    border:
      "1px solid #fecaca",
    color: "#991b1b",
    padding: "16px",
    borderRadius: "14px",
    marginBottom: "20px",
  },

  errorButton: {
    marginTop: "12px",
    border: "none",
    borderRadius: "9px",
    padding: "9px 14px",
    background: "#dc2626",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },

  printArea: {
    background: "#fff",
    borderRadius: "20px",
    padding: "24px",
    boxShadow:
      "0 15px 45px rgba(15, 23, 42, 0.08)",
    border:
      "1px solid #e2e8f0",
  },

  printHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    gap: "20px",
    paddingBottom: "20px",
    borderBottom:
      "1px solid #e2e8f0",
    marginBottom: "20px",
  },

  printLogo: {
    fontWeight: 900,
    fontSize: "14px",
    color: "#4f46e5",
    letterSpacing: "1px",
    marginBottom: "6px",
  },

  printTitle: {
    margin: 0,
    fontSize: "22px",
    fontWeight: 800,
  },

  printPeriod: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  printDate: {
    textAlign: "right",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  filterCard: {
    background: "#f8fafc",
    border:
      "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "18px",
    marginBottom: "20px",
  },

  sectionTitle: {
    fontWeight: 800,
    fontSize: "15px",
    marginBottom: "15px",
  },

  warning: {
    background: "#fffbeb",
    color: "#92400e",
    border:
      "1px solid #fde68a",
    padding: "11px 13px",
    borderRadius: "10px",
    marginBottom: "14px",
    fontSize: "13px",
    fontWeight: 600,
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "14px",
  },

  field: {
    minWidth: 0,
  },

  label: {
    display: "block",
    marginBottom: "7px",
    fontSize: "12px",
    fontWeight: 700,
    color: "#475569",
  },

  input: {
    width: "100%",
    height: "43px",
    border:
      "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#fff",
    color: "#0f172a",
    outline: "none",
    fontSize: "13px",
  },

  filterActions: {
    display: "flex",
    justifyContent:
      "flex-end",
    marginTop: "14px",
  },

  resetButton: {
    border:
      "1px solid #cbd5e1",
    background: "#fff",
    color: "#475569",
    borderRadius: "9px",
    padding: "9px 14px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "13px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(6, minmax(0, 1fr))",
    gap: "13px",
    marginBottom: "24px",
  },

  statCard: {
    background: "#fff",
    border:
      "1px solid #e2e8f0",
    borderRadius: "15px",
    padding: "15px",
    display: "flex",
    alignItems: "center",
    gap: "11px",
    minWidth: 0,
  },

  statIcon: {
    width: "42px",
    height: "42px",
    minWidth: "42px",
    borderRadius: "11px",
    background: "#eef2ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  statContent: {
    minWidth: 0,
  },

  statLabel: {
    fontSize: "11px",
    color: "#64748b",
    fontWeight: 700,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 900,
    marginTop: "2px",
  },

  statDescription: {
    fontSize: "10px",
    color: "#94a3b8",
    marginTop: "1px",
  },

  tableHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "center",
    marginBottom: "13px",
  },

  tableTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
  },

  tableSubtitle: {
    margin: "4px 0 0",
    fontSize: "12px",
    color: "#64748b",
  },

  tableWrapper: {
    width: "100%",
    overflow: "hidden",
    border:
      "1px solid #e2e8f0",
    borderRadius: "15px",
  },

  table: {
    width: "100%",
    borderCollapse:
      "collapse",
    fontSize: "13px",
  },

  th: {
    background: "#f8fafc",
    color: "#475569",
    fontWeight: 800,
    padding: "12px 9px",
    borderBottom:
      "1px solid #e2e8f0",
    textAlign: "center",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "12px 9px",
    borderBottom:
      "1px solid #f1f5f9",
    textAlign: "center",
    color: "#334155",
    verticalAlign: "middle",
  },

  studentName: {
    fontWeight: 800,
    color: "#0f172a",
  },

  studentMatricule: {
    fontSize: "11px",
    color: "#94a3b8",
    marginTop: "3px",
  },

  classBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "8px",
    background: "#f1f5f9",
    color: "#475569",
    fontWeight: 700,
    fontSize: "11px",
  },

  numberBadge: {
    display: "inline-flex",
    minWidth: "30px",
    height: "27px",
    padding: "0 7px",
    borderRadius: "7px",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
  },

  presentBadge: {
    background: "#dcfce7",
    color: "#15803d",
  },

  absentBadge: {
    background: "#fee2e2",
    color: "#b91c1c",
  },

  retardBadge: {
    background: "#fef3c7",
    color: "#a16207",
  },

  tauxBadge: {
    display: "inline-flex",
    minWidth: "52px",
    height: "29px",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    fontWeight: 900,
    fontSize: "12px",
  },

  detailButton: {
    border:
      "1px solid #c7d2fe",
    background: "#eef2ff",
    color: "#4338ca",
    borderRadius: "8px",
    padding: "7px 10px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "11px",
  },

  emptyState: {
    textAlign: "center",
    padding: "70px 20px",
    border:
      "1px dashed #cbd5e1",
    borderRadius: "15px",
    background: "#f8fafc",
  },

  loadingIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  emptyText: {
    color: "#64748b",
    fontSize: "13px",
    marginTop: "7px",
  },

  summaryBox: {
    marginTop: "20px",
    borderRadius: "14px",
    padding: "17px 19px",
    background:
      "linear-gradient(135deg, #eef2ff, #f5f3ff)",
    border:
      "1px solid #ddd6fe",
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "20px",
  },

  summaryDescription: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "5px",
  },

  summaryPercentage: {
    fontSize: "25px",
    fontWeight: 900,
    color: "#4f46e5",
    textAlign: "right",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 9999,
  },

  modal: {
    width: "100%",
    maxWidth: "900px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: "20px",
    boxShadow:
      "0 30px 80px rgba(15, 23, 42, 0.3)",
    padding: "22px",
  },

  // ==========================================================
  // CORRECTION N°9 :
  // modalHeader ne doit apparaître qu'une seule fois.
  // ==========================================================

  modalHeader: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
  },

  modalIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "12px",
    background: "#eef2ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    float: "left",
    marginRight: "12px",
  },

  modalTitle: {
    margin: 0,
    paddingTop: "2px",
    fontSize: "19px",
    fontWeight: 900,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  closeButton: {
    width: "35px",
    height: "35px",
    border: "none",
    borderRadius: "9px",
    background: "#f1f5f9",
    color: "#475569",
    cursor: "pointer",
    fontSize: "24px",
    lineHeight: 1,
  },

  modalStats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(5, minmax(0, 1fr))",
    gap: "10px",
    marginBottom: "20px",
  },

  miniStat: {
    border:
      "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "11px",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    background: "#f8fafc",
  },

  miniStatIcon: {
    fontSize: "17px",
  },

  miniStatLabel: {
    fontSize: "10px",
    color: "#64748b",
    fontWeight: 700,
  },

  miniStatValue: {
    fontSize: "17px",
    fontWeight: 900,
    marginTop: "2px",
  },

  modalTableWrapper: {
    overflowX: "auto",
    border:
      "1px solid #e2e8f0",
    borderRadius: "12px",
  },

  modalTable: {
    width: "100%",
    borderCollapse:
      "collapse",
    fontSize: "12px",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "5px 8px",
    borderRadius: "7px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  statusPresent: {
    background: "#dcfce7",
    color: "#15803d",
  },

  statusAbsent: {
    background: "#fee2e2",
    color: "#b91c1c",
  },

  statusRetard: {
    background: "#fef3c7",
    color: "#a16207",
  },

  modalEmpty: {
    textAlign: "center",
    padding: "30px",
    color: "#64748b",
    fontSize: "13px",
  },
}