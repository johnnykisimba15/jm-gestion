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

type PresenceEnseignantsProps = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean
}

type StatutPresence =
  | "present"
  | "absent"
  | "retard"

type PresenceEnseignant = {
  id: string
  establishment_id: string
  enseignant_id: string
  date_presence: string
  statut: StatutPresence
  observation: string | null
  created_at: string
}

type LignePresence = {
  enseignantId: string
  statut: StatutPresence
  observation: string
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

function formatDate(date: string) {
  if (!date) return "-"

  const parts = date.split("-")

  if (parts.length !== 3) {
    return date
  }

  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function getNomComplet(
  enseignant: Enseignant,
) {
  return [
    enseignant.nom,
    enseignant.postnom,
    enseignant.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

// ============================================================
// COMPOSANT
// ============================================================

export default function PresenceEnseignants({
  establishmentId,
  onBack,
}: PresenceEnseignantsProps) {
  // ----------------------------------------------------------
  // ETATS
  // ----------------------------------------------------------

  const [enseignants, setEnseignants] =
    useState<Enseignant[]>([])

  const [presences, setPresences] =
    useState<PresenceEnseignant[]>([])

  const [datePresence, setDatePresence] =
    useState(getToday())

  const [lignes, setLignes] =
    useState<LignePresence[]>([])

  const [recherche, setRecherche] =
    useState("")

  const [filtreStatut, setFiltreStatut] =
    useState<"tous" | StatutPresence>(
      "tous",
    )

  const [dateDebut, setDateDebut] =
    useState(getToday())

  const [dateFin, setDateFin] =
    useState(getToday())

  const [chargement, setChargement] =
    useState(true)

  const [sauvegarde, setSauvegarde] =
    useState(false)

  const [actualisation, setActualisation] =
    useState(false)

  const [erreur, setErreur] =
    useState("")

  const [message, setMessage] =
    useState("")

  const [modeModification, setModeModification] =
    useState(false)

  // ----------------------------------------------------------
  // CHARGER ENSEIGNANTS
  // ----------------------------------------------------------

  async function chargerEnseignants() {
    const { data, error } =
      await supabase
        .from("enseignants")
        .select(
          "id, nom, postnom, prenom, matricule, actif",
        )
        .eq(
          "establishment_id",
          establishmentId,
        )
        .eq("actif", true)
        .order("nom")

    if (error) {
      throw new Error(
        `Erreur enseignants : ${error.message}`,
      )
    }

    setEnseignants(
      (data ?? []) as Enseignant[],
    )
  }

  // ----------------------------------------------------------
  // CHARGER PRESENCES
  // ----------------------------------------------------------

  async function chargerPresences() {
    const { data, error } =
      await supabase
        .from("presence_enseignants")
        .select(
          "id, establishment_id, enseignant_id, date_presence, statut, observation, created_at",
        )
        .eq(
          "establishment_id",
          establishmentId,
        )
        .order("date_presence", {
          ascending: false,
        })

    if (error) {
      throw new Error(
        `Erreur présences enseignants : ${error.message}`,
      )
    }

    setPresences(
      (data ?? []) as PresenceEnseignant[],
    )
  }

  // ----------------------------------------------------------
  // CHARGEMENT INITIAL
  // ----------------------------------------------------------

  async function chargerDonnees() {
    try {
      setChargement(true)
      setErreur("")
      setMessage("")

      await Promise.all([
        chargerEnseignants(),
        chargerPresences(),
      ])
    } catch (error) {
      console.error(error)

      if (error instanceof Error) {
        setErreur(error.message)
      } else {
        setErreur(
          "Impossible de charger les données.",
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
  // PREPARER LA JOURNEE
  // ----------------------------------------------------------

  useEffect(() => {
    if (enseignants.length === 0) {
      setLignes([])
      return
    }

    const existantes = presences.filter(
      (presence) =>
        presence.date_presence ===
        datePresence,
    )

    const nouvellesLignes =
      enseignants.map((enseignant) => {
        const existante =
          existantes.find(
            (presence) =>
              presence.enseignant_id ===
              enseignant.id,
          )

        return {
          enseignantId: enseignant.id,
          statut:
            existante?.statut ??
            "present",
          observation:
            existante?.observation ?? "",
        }
      })

    setLignes(nouvellesLignes)

    setModeModification(
      existantes.length > 0,
    )
  }, [
    datePresence,
    enseignants,
    presences,
  ])

  // ----------------------------------------------------------
  // MAP ENSEIGNANTS
  // ----------------------------------------------------------

  const enseignantsMap = useMemo(() => {
    const map = new Map<
      string,
      Enseignant
    >()

    enseignants.forEach((enseignant) => {
      map.set(
        enseignant.id,
        enseignant,
      )
    })

    return map
  }, [enseignants])

  // ----------------------------------------------------------
  // LIGNES FILTREES
  // ----------------------------------------------------------

  const lignesFiltrees = useMemo(() => {
    return lignes.filter((ligne) => {
      const enseignant =
        enseignantsMap.get(
          ligne.enseignantId,
        )

      if (!enseignant) {
        return false
      }

      const texte = [
        enseignant.nom,
        enseignant.postnom ?? "",
        enseignant.prenom ?? "",
        enseignant.matricule ?? "",
      ]
        .join(" ")
        .toLowerCase()

      const rechercheOK =
        !recherche.trim() ||
        texte.includes(
          recherche
            .trim()
            .toLowerCase(),
        )

      const statutOK =
        filtreStatut === "tous" ||
        ligne.statut === filtreStatut

      return rechercheOK && statutOK
    })
  }, [
    lignes,
    enseignantsMap,
    recherche,
    filtreStatut,
  ])

  // ----------------------------------------------------------
  // STATISTIQUES JOUR
  // ----------------------------------------------------------

  const statistiquesJour = useMemo(() => {
    const total = lignes.length

    const presents = lignes.filter(
      (ligne) =>
        ligne.statut === "present",
    ).length

    const absents = lignes.filter(
      (ligne) =>
        ligne.statut === "absent",
    ).length

    const retards = lignes.filter(
      (ligne) =>
        ligne.statut === "retard",
    ).length

    const taux =
      total === 0
        ? 0
        : Math.round(
            (presents / total) * 100,
          )

    return {
      total,
      presents,
      absents,
      retards,
      taux,
    }
  }, [lignes])

  // ----------------------------------------------------------
  // STATISTIQUES PERIODE
  // ----------------------------------------------------------

  const statistiquesPeriode =
    useMemo(() => {
      const donnees = presences.filter(
        (presence) => {
          return (
            presence.date_presence >=
              dateDebut &&
            presence.date_presence <=
              dateFin
          )
        },
      )

      const presents = donnees.filter(
        (presence) =>
          presence.statut === "present",
      ).length

      const absents = donnees.filter(
        (presence) =>
          presence.statut === "absent",
      ).length

      const retards = donnees.filter(
        (presence) =>
          presence.statut === "retard",
      ).length

      const total = donnees.length

      const taux =
        total === 0
          ? 0
          : Math.round(
              (presents / total) * 100,
            )

      return {
        total,
        presents,
        absents,
        retards,
        taux,
      }
    }, [
      presences,
      dateDebut,
      dateFin,
    ])

  // ----------------------------------------------------------
  // MODIFIER UNE LIGNE
  // ----------------------------------------------------------

  function modifierStatut(
    enseignantId: string,
    statut: StatutPresence,
  ) {
    setLignes((anciennes) =>
      anciennes.map((ligne) =>
        ligne.enseignantId ===
        enseignantId
          ? {
              ...ligne,
              statut,
            }
          : ligne,
      ),
    )
  }

  function modifierObservation(
    enseignantId: string,
    observation: string,
  ) {
    setLignes((anciennes) =>
      anciennes.map((ligne) =>
        ligne.enseignantId ===
        enseignantId
          ? {
              ...ligne,
              observation,
            }
          : ligne,
      ),
    )
  }

  // ----------------------------------------------------------
  // MARQUER TOUT
  // ----------------------------------------------------------

  function marquerTous(
    statut: StatutPresence,
  ) {
    setLignes((anciennes) =>
      anciennes.map((ligne) => ({
        ...ligne,
        statut,
      })),
    )
  }

  // ----------------------------------------------------------
  // SAUVEGARDER
  // ----------------------------------------------------------

  async function sauvegarder() {
    if (!establishmentId) {
      setErreur(
        "Identifiant de l'établissement manquant.",
      )
      return
    }

    if (!datePresence) {
      setErreur(
        "Veuillez sélectionner une date.",
      )
      return
    }

    if (lignes.length === 0) {
      setErreur(
        "Aucun enseignant à enregistrer.",
      )
      return
    }

    try {
      setSauvegarde(true)
      setErreur("")
      setMessage("")

      const donnees = lignes.map(
        (ligne) => ({
          establishment_id:
            establishmentId,
          enseignant_id:
            ligne.enseignantId,
          date_presence:
            datePresence,
          statut: ligne.statut,
          observation:
            ligne.observation.trim() ||
            null,
        }),
      )

      const { error } =
        await supabase
          .from("presence_enseignants")
          .upsert(donnees, {
            onConflict:
              "enseignant_id,date_presence",
          })

      if (error) {
        throw new Error(error.message)
      }

      setMessage(
        `Présences du ${formatDate(
          datePresence,
        )} enregistrées avec succès.`,
      )

      await chargerPresences()

      setModeModification(true)
    } catch (error) {
      console.error(error)

      if (error instanceof Error) {
        setErreur(
          `Erreur d'enregistrement : ${error.message}`,
        )
      } else {
        setErreur(
          "Impossible d'enregistrer les présences.",
        )
      }
    } finally {
      setSauvegarde(false)
    }
  }

  // ----------------------------------------------------------
  // ACTUALISER
  // ----------------------------------------------------------

  async function actualiser() {
    setActualisation(true)
    await chargerDonnees()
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

          @media (max-width: 1000px) {
            .enseignants-stats {
              grid-template-columns: repeat(2, 1fr) !important;
            }

            .enseignants-filters {
              grid-template-columns: 1fr 1fr !important;
            }
          }

          @media (max-width: 650px) {
            .enseignants-filters {
              grid-template-columns: 1fr !important;
            }

            .enseignants-stats {
              grid-template-columns: 1fr 1fr !important;
            }

            .enseignants-header {
              flex-direction: column !important;
              align-items: stretch !important;
            }

            .enseignants-actions {
              width: 100% !important;
            }

            .enseignants-actions button {
              flex: 1 !important;
            }

            .enseignants-table-wrapper {
              overflow-x: auto !important;
            }

            .enseignants-table {
              min-width: 1000px !important;
            }
          }

          @media print {
            body {
              background: white !important;
            }

            .no-print {
              display: none !important;
            }

            .print-area {
              box-shadow: none !important;
              border: none !important;
              padding: 0 !important;
            }
          }
        `}
      </style>

      <div style={styles.container}>
        {/* ================================================== */}
        {/* HEADER */}
        {/* ================================================== */}

        <div
          className="enseignants-header"
          style={styles.header}
        >
          <div>
            <button
              className="no-print"
              onClick={onBack}
              style={styles.backButton}
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>
                👨‍🏫
              </div>

              <div>
                <h1 style={styles.title}>
                  Présence des enseignants
                </h1>

                <p style={styles.subtitle}>
                  Gestion quotidienne de la
                  présence du personnel enseignant
                </p>
              </div>
            </div>
          </div>

          <div
            className="enseignants-actions no-print"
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
        {/* MESSAGES */}
        {/* ================================================== */}

        {erreur && (
          <div
            className="no-print"
            style={styles.error}
          >
            ⚠️ <strong>{erreur}</strong>
          </div>
        )}

        {message && (
          <div
            className="no-print"
            style={styles.success}
          >
            ✅ {message}
          </div>
        )}

        {/* ================================================== */}
        {/* ZONE IMPRESSION */}
        {/* ================================================== */}

        <div
          className="print-area"
          style={styles.card}
        >
          {/* ================================================= */}
          {/* CONTROLE DATE */}
          {/* ================================================= */}

          <div
            className="no-print"
            style={styles.dateCard}
          >
            <div style={styles.dateInfo}>
              <div style={styles.dateIcon}>
                📅
              </div>

              <div>
                <div style={styles.dateLabel}>
                  Date de présence
                </div>

                <div style={styles.dateDescription}>
                  Sélectionnez la journée à
                  enregistrer.
                </div>
              </div>
            </div>

            <input
              type="date"
              value={datePresence}
              onChange={(e) =>
                setDatePresence(
                  e.target.value,
                )
              }
              style={styles.dateInput}
            />
          </div>

          {/* ================================================= */}
          {/* EN-TETE IMPRESSION */}
          {/* ================================================= */}

          <div style={styles.printHeader}>
            <div>
              <div style={styles.logoText}>
                JM GESTION
              </div>

              <h2 style={styles.printTitle}>
                FEUILLE DE PRÉSENCE DES
                ENSEIGNANTS
              </h2>

              <p style={styles.printSubtitle}>
                Date :{" "}
                <strong>
                  {formatDate(
                    datePresence,
                  )}
                </strong>
              </p>
            </div>

            <div style={styles.printDate}>
              Document généré le
              <br />
              <strong>
                {formatDate(getToday())}
              </strong>
            </div>
          </div>

          {/* ================================================= */}
          {/* STATISTIQUES */}
          {/* ================================================= */}

          <div
            className="enseignants-stats"
            style={styles.statsGrid}
          >
            <StatCard
              icon="👨‍🏫"
              title="Enseignants"
              value={
                statistiquesJour.total
              }
              description="à enregistrer"
            />

            <StatCard
              icon="✅"
              title="Présents"
              value={
                statistiquesJour.presents
              }
              description="présents"
            />

            <StatCard
              icon="❌"
              title="Absents"
              value={
                statistiquesJour.absents
              }
              description="absents"
            />

            <StatCard
              icon="⏰"
              title="Retards"
              value={
                statistiquesJour.retards
              }
              description="retards"
            />

            <StatCard
              icon="📈"
              title="Taux"
              value={`${statistiquesJour.taux}%`}
              description="présence"
            />
          </div>

          {/* ================================================= */}
          {/* ACTIONS DE MARQUAGE */}
          {/* ================================================= */}

          <div
            className="no-print"
            style={styles.quickActions}
          >
            <div>
              <div style={styles.quickTitle}>
                Marquage rapide
              </div>

              <div style={styles.quickDescription}>
                Appliquer le même statut à tous
                les enseignants.
              </div>
            </div>

            <div style={styles.quickButtons}>
              <button
                onClick={() =>
                  marquerTous("present")
                }
                style={styles.presentButton}
              >
                ✅ Tous présents
              </button>

              <button
                onClick={() =>
                  marquerTous("absent")
                }
                style={styles.absentButton}
              >
                ❌ Tous absents
              </button>

              <button
                onClick={() =>
                  marquerTous("retard")
                }
                style={styles.retardButton}
              >
                ⏰ Tous en retard
              </button>
            </div>
          </div>

          {/* ================================================= */}
          {/* FILTRES */}
          {/* ================================================= */}

          <div
            className="no-print"
            style={styles.filterCard}
          >
            <div style={styles.filterTitle}>
              🔎 Rechercher / filtrer
            </div>

            <div
              className="enseignants-filters"
              style={styles.filterGrid}
            >
              <div>
                <label style={styles.label}>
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
                  placeholder="Nom, prénom, matricule..."
                  style={styles.input}
                />
              </div>

              <div>
                <label style={styles.label}>
                  Statut
                </label>

                <select
                  value={filtreStatut}
                  onChange={(e) =>
                    setFiltreStatut(
                      e.target.value as
                        | "tous"
                        | StatutPresence,
                    )
                  }
                  style={styles.input}
                >
                  <option value="tous">
                    Tous les statuts
                  </option>

                  <option value="present">
                    ✅ Présent
                  </option>

                  <option value="absent">
                    ❌ Absent
                  </option>

                  <option value="retard">
                    ⏰ Retard
                  </option>
                </select>
              </div>

              <div>
                <label style={styles.label}>
                  Date début — statistiques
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

              <div>
                <label style={styles.label}>
                  Date fin — statistiques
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
            </div>
          </div>

          {/* ================================================= */}
          {/* TABLEAU */}
          {/* ================================================= */}

          {chargement ? (
            <div style={styles.loading}>
              <div style={styles.loadingIcon}>
                ⏳
              </div>

              <strong>
                Chargement des enseignants...
              </strong>
            </div>
          ) : enseignants.length === 0 ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>
                👨‍🏫
              </div>

              <h3 style={styles.emptyTitle}>
                Aucun enseignant
              </h3>

              <p style={styles.emptyText}>
                Aucun enseignant actif n'a été
                trouvé pour cet établissement.
              </p>
            </div>
          ) : (
            <div
              className="enseignants-table-wrapper"
              style={styles.tableWrapper}
            >
              <table
                className="enseignants-table"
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
                      Enseignant
                    </th>

                    <th style={styles.th}>
                      Matricule
                    </th>

                    <th style={styles.th}>
                      Statut
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        minWidth: "260px",
                      }}
                    >
                      Observation
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {lignesFiltrees.map(
                    (ligne, index) => {
                      const enseignant =
                        enseignantsMap.get(
                          ligne.enseignantId,
                        )

                      if (!enseignant) {
                        return null
                      }

                      return (
                        <tr
                          key={
                            ligne.enseignantId
                          }
                        >
                          <td style={styles.td}>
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
                                styles.name
                              }
                            >
                              {getNomComplet(
                                enseignant,
                              )}
                            </div>

                            {enseignant.matricule && (
                              <div
                                style={
                                  styles.matricule
                                }
                              >
                                Matricule :{" "}
                                {
                                  enseignant.matricule
                                }
                              </div>
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {enseignant.matricule ??
                              "-"}
                          </td>

                          <td
                            style={styles.td}
                          >
                            <select
                              value={
                                ligne.statut
                              }
                              onChange={(e) =>
                                modifierStatut(
                                  ligne.enseignantId,
                                  e.target
                                    .value as StatutPresence,
                                )
                              }
                              className="no-print"
                              style={{
                                ...styles.statusSelect,
                                ...(ligne.statut ===
                                "present"
                                  ? styles.statusPresent
                                  : ligne.statut ===
                                    "absent"
                                  ? styles.statusAbsent
                                  : styles.statusRetard),
                              }}
                            >
                              <option value="present">
                                ✅ Présent
                              </option>

                              <option value="absent">
                                ❌ Absent
                              </option>

                              <option value="retard">
                                ⏰ Retard
                              </option>
                            </select>

                            <span
                              className="print-only"
                              style={
                                styles.printStatus
                              }
                            >
                              {
                                statutIcons[
                                  ligne.statut
                                ]
                              }{" "}
                              {
                                statutLabels[
                                  ligne.statut
                                ]
                              }
                            </span>
                          </td>

                          <td
                            style={styles.td}
                          >
                            <input
                              type="text"
                              value={
                                ligne.observation
                              }
                              onChange={(e) =>
                                modifierObservation(
                                  ligne.enseignantId,
                                  e.target.value,
                                )
                              }
                              placeholder="Ajouter une observation..."
                              className="no-print"
                              style={
                                styles.observationInput
                              }
                            />

                            <span className="print-only">
                              {ligne.observation ||
                                "-"}
                            </span>
                          </td>
                        </tr>
                      )
                    },
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ================================================= */}
          {/* BOUTON ENREGISTRER */}
          {/* ================================================= */}

          <div
            className="no-print"
            style={styles.saveArea}
          >
            <div>
              {modeModification ? (
                <span style={styles.editInfo}>
                  ✏️ Une présence existe déjà pour
                  cette date. L'enregistrement
                  mettra les données à jour.
                </span>
              ) : (
                <span style={styles.saveInfo}>
                  💾 Vérifiez les statuts avant
                  d'enregistrer.
                </span>
              )}
            </div>

            <button
              onClick={sauvegarder}
              disabled={
                sauvegarde ||
                lignes.length === 0
              }
              style={{
                ...styles.saveButton,
                opacity:
                  sauvegarde ||
                  lignes.length === 0
                    ? 0.6
                    : 1,
              }}
            >
              💾{" "}
              {sauvegarde
                ? "Enregistrement..."
                : modeModification
                ? "Mettre à jour"
                : "Enregistrer les présences"}
            </button>
          </div>

          {/* ================================================= */}
          {/* STATISTIQUES PERIODE */}
          {/* ================================================= */}

          <div style={styles.periodCard}>
            <div>
              <div
                style={
                  styles.periodTitle
                }
              >
                📊 Résumé de la période
              </div>

              <div
                style={
                  styles.periodDescription
                }
              >
                Du{" "}
                <strong>
                  {formatDate(
                    dateDebut,
                  )}
                </strong>{" "}
                au{" "}
                <strong>
                  {formatDate(
                    dateFin,
                  )}
                </strong>
              </div>
            </div>

            <div
              style={
                styles.periodStats
              }
            >
              <span>
                Présents :{" "}
                <strong>
                  {
                    statistiquesPeriode.presents
                  }
                </strong>
              </span>

              <span>
                Absents :{" "}
                <strong>
                  {
                    statistiquesPeriode.absents
                  }
                </strong>
              </span>

              <span>
                Retards :{" "}
                <strong>
                  {
                    statistiquesPeriode.retards
                  }
                </strong>
              </span>

              <span
                style={
                  styles.periodRate
                }
              >
                Taux :{" "}
                <strong>
                  {statistiquesPeriode.taux}%
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>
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
  value: number | string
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
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    padding: "24px",
    background:
      "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
    color: "#0f172a",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  container: {
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: "20px",
    marginBottom: "22px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    cursor: "pointer",
    padding: "0",
    marginBottom: "12px",
    fontSize: "14px",
    fontWeight: 700,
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
    background:
      "linear-gradient(135deg, #4f46e5, #7c3aed)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 10px 25px rgba(79,70,229,.2)",
  },

  title: {
    margin: 0,
    fontSize: "29px",
    fontWeight: 900,
  },

  subtitle: {
    margin: "5px 0 0",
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
    padding: "12px 17px",
    background:
      "linear-gradient(135deg, #4f46e5, #7c3aed)",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "11px",
    padding: "12px 17px",
    background: "#fff",
    color: "#334155",
    cursor: "pointer",
    fontWeight: 800,
  },

  error: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    padding: "14px",
    borderRadius: "12px",
    marginBottom: "16px",
  },

  success: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "14px",
    borderRadius: "12px",
    marginBottom: "16px",
  },

  card: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "24px",
    boxShadow:
      "0 15px 45px rgba(15,23,42,.08)",
  },

  dateCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    padding: "17px",
    borderRadius: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    marginBottom: "20px",
  },

  dateInfo: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  dateIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "11px",
    background: "#eef2ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  dateLabel: {
    fontWeight: 800,
    fontSize: "14px",
  },

  dateDescription: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "3px",
  },

  dateInput: {
    height: "43px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#fff",
    fontSize: "14px",
    fontWeight: 700,
  },

  printHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    paddingBottom: "18px",
    borderBottom: "1px solid #e2e8f0",
    marginBottom: "20px",
  },

  logoText: {
    color: "#4f46e5",
    fontWeight: 900,
    fontSize: "14px",
    letterSpacing: "1px",
  },

  printTitle: {
    margin: "5px 0 0",
    fontSize: "21px",
    fontWeight: 900,
  },

  printSubtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  printDate: {
    textAlign: "right",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.6,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(5, minmax(0, 1fr))",
    gap: "12px",
    marginBottom: "20px",
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px",
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
    background: "#fff",
  },

  statIcon: {
    width: "40px",
    height: "40px",
    minWidth: "40px",
    borderRadius: "10px",
    background: "#eef2ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "19px",
  },

  statTitle: {
    fontSize: "11px",
    color: "#64748b",
    fontWeight: 700,
  },

  statValue: {
    fontSize: "21px",
    fontWeight: 900,
    marginTop: "2px",
  },

  statDescription: {
    fontSize: "10px",
    color: "#94a3b8",
  },

  quickActions: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    padding: "15px",
    borderRadius: "13px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    marginBottom: "18px",
  },

  quickTitle: {
    fontWeight: 800,
    fontSize: "13px",
  },

  quickDescription: {
    color: "#64748b",
    fontSize: "11px",
    marginTop: "3px",
  },

  quickButtons: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
  },

  presentButton: {
    border: "1px solid #bbf7d0",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "8px",
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "11px",
  },

  absentButton: {
    border: "1px solid #fecaca",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "8px",
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "11px",
  },

  retardButton: {
    border: "1px solid #fde68a",
    background: "#fef3c7",
    color: "#92400e",
    borderRadius: "8px",
    padding: "8px 11px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "11px",
  },

  filterCard: {
    padding: "17px",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    background: "#fff",
    marginBottom: "18px",
  },

  filterTitle: {
    fontWeight: 800,
    fontSize: "14px",
    marginBottom: "13px",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "12px",
  },

  label: {
    display: "block",
    fontSize: "11px",
    fontWeight: 800,
    color: "#475569",
    marginBottom: "6px",
  },

  input: {
    width: "100%",
    height: "40px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    padding: "0 10px",
    background: "#fff",
    color: "#0f172a",
    fontSize: "12px",
    outline: "none",
  },

  tableWrapper: {
    width: "100%",
    overflow: "hidden",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "12px",
  },

  th: {
    padding: "12px 9px",
    background: "#f8fafc",
    color: "#475569",
    borderBottom: "1px solid #e2e8f0",
    fontWeight: 800,
    textAlign: "center",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "11px 9px",
    borderBottom: "1px solid #f1f5f9",
    textAlign: "center",
    color: "#334155",
    verticalAlign: "middle",
  },

  name: {
    fontWeight: 800,
    color: "#0f172a",
  },

  matricule: {
    fontSize: "10px",
    color: "#94a3b8",
    marginTop: "3px",
  },

  statusSelect: {
    minWidth: "125px",
    height: "35px",
    borderRadius: "8px",
    padding: "0 8px",
    fontWeight: 800,
    cursor: "pointer",
    outline: "none",
  },

  statusPresent: {
    background: "#dcfce7",
    color: "#166534",
    border: "1px solid #bbf7d0",
  },

  statusAbsent: {
    background: "#fee2e2",
    color: "#991b1b",
    border: "1px solid #fecaca",
  },

  statusRetard: {
    background: "#fef3c7",
    color: "#92400e",
    border: "1px solid #fde68a",
  },

  printStatus: {
    fontWeight: 700,
  },

  observationInput: {
    width: "100%",
    minWidth: "220px",
    height: "35px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    padding: "0 9px",
    fontSize: "11px",
  },

  saveArea: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginTop: "18px",
    paddingTop: "18px",
    borderTop: "1px solid #e2e8f0",
  },

  saveInfo: {
    color: "#64748b",
    fontSize: "12px",
  },

  editInfo: {
    color: "#92400e",
    fontSize: "12px",
  },

  saveButton: {
    border: "none",
    borderRadius: "11px",
    padding: "12px 18px",
    background:
      "linear-gradient(135deg, #16a34a, #15803d)",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 800,
  },

  periodCard: {
    marginTop: "20px",
    padding: "17px",
    borderRadius: "14px",
    background:
      "linear-gradient(135deg, #eef2ff, #f5f3ff)",
    border: "1px solid #ddd6fe",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
  },

  periodTitle: {
    fontWeight: 900,
    fontSize: "14px",
  },

  periodDescription: {
    color: "#64748b",
    fontSize: "11px",
    marginTop: "4px",
  },

  periodStats: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: "12px",
    fontSize: "12px",
    color: "#475569",
  },

  periodRate: {
    color: "#4338ca",
  },

  loading: {
    textAlign: "center",
    padding: "60px 20px",
    color: "#64748b",
  },

  loadingIcon: {
    fontSize: "35px",
    marginBottom: "10px",
  },

  empty: {
    textAlign: "center",
    padding: "60px 20px",
    background: "#f8fafc",
    border: "1px dashed #cbd5e1",
    borderRadius: "14px",
  },

  emptyIcon: {
    fontSize: "40px",
  },

  emptyTitle: {
    margin: "10px 0 5px",
    fontSize: "18px",
    fontWeight: 900,
  },

  emptyText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },
}