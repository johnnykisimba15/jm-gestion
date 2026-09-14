import { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type PresencesProps = {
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

type Presence = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string
  date_presence: string
  statut: "present" | "absent" | "retard"
  observation: string | null
  created_at: string
}

type LignePresence = {
  eleve_id: string
  statut: "present" | "absent" | "retard"
  observation: string
}

const statutLabels = {
  present: "Présent",
  absent: "Absent",
  retard: "Retard",
}

const statutIcons = {
  present: "✅",
  absent: "❌",
  retard: "⏰",
}

export default function Presences({
  establishmentId,
  onBack,
}: PresencesProps) {
  const [classes, setClasses] = useState<Classe[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [presences, setPresences] = useState<Presence[]>([])

  const [classeId, setClasseId] = useState("")
  const [datePresence, setDatePresence] = useState(
    new Date().toISOString().split("T")[0]
  )

  const [lignes, setLignes] = useState<Record<string, LignePresence>>({})

  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState("tous")
  const [filtreClasse, setFiltreClasse] = useState("toutes")
  const [filtreDate, setFiltreDate] = useState("")

  const [chargement, setChargement] = useState(true)
  const [enregistrement, setEnregistrement] = useState(false)

  const [message, setMessage] = useState("")
  const [erreur, setErreur] = useState("")

  const [presenceModif, setPresenceModif] = useState<Presence | null>(null)

  // --------------------------------------------------
  // CHARGEMENT INITIAL
  // --------------------------------------------------

  useEffect(() => {
    chargerDonnees()
  }, [establishmentId])

  async function chargerDonnees() {
    setChargement(true)
    setErreur("")

    try {
      const [
        { data: classesData, error: classesError },
        { data: elevesData, error: elevesError },
        { data: presencesData, error: presencesError },
      ] = await Promise.all([
        supabase
          .from("classes")
          .select("id, nom, niveau, section")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id"
          )
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("presences")
          .select(
            "id, establishment_id, eleve_id, classe_id, date_presence, statut, observation, created_at"
          )
          .eq("establishment_id", establishmentId)
          .order("date_presence", { ascending: false }),
      ])

      if (classesError) throw classesError
      if (elevesError) throw elevesError
      if (presencesError) throw presencesError

      setClasses(classesData || [])
      setEleves(elevesData || [])
      setPresences(presencesData || [])
    } catch (error: any) {
      console.error(error)
      setErreur(
        error?.message ||
          "Impossible de charger les données."
      )
    } finally {
      setChargement(false)
    }
  }

  // --------------------------------------------------
  // ÉLÈVES DE LA CLASSE SÉLECTIONNÉE
  // --------------------------------------------------

  const elevesClasse = useMemo(() => {
    if (!classeId) return []

    return eleves
      .filter((eleve) => eleve.classe_id === classeId)
      .sort((a, b) => {
        const nomA = `${a.nom} ${a.postnom || ""} ${
          a.prenom || ""
        }`
          .trim()
          .toLowerCase()

        const nomB = `${b.nom} ${b.postnom || ""} ${
          b.prenom || ""
        }`
          .trim()
          .toLowerCase()

        return nomA.localeCompare(nomB)
      })
  }, [eleves, classeId])

  // --------------------------------------------------
  // INITIALISER UNE CLASSE
  // --------------------------------------------------

  function preparerClasse(nouvelleClasseId: string) {
    setClasseId(nouvelleClasseId)
    setMessage("")
    setErreur("")

    if (!nouvelleClasseId) {
      setLignes({})
      return
    }

    const nouvellesLignes: Record<string, LignePresence> = {}

    const elevesDeLaClasse = eleves.filter(
      (eleve) => eleve.classe_id === nouvelleClasseId
    )

    elevesDeLaClasse.forEach((eleve) => {
      nouvellesLignes[eleve.id] = {
        eleve_id: eleve.id,
        statut: "present",
        observation: "",
      }
    })

    setLignes(nouvellesLignes)
  }

  // --------------------------------------------------
  // CHANGER LE STATUT D'UN ÉLÈVE
  // --------------------------------------------------

  function changerStatut(
    eleveId: string,
    statut: "present" | "absent" | "retard"
  ) {
    setLignes((ancien) => ({
      ...ancien,
      [eleveId]: {
        ...(ancien[eleveId] || {
          eleve_id: eleveId,
          observation: "",
        }),
        statut,
      },
    }))
  }

  function changerObservation(
    eleveId: string,
    observation: string
  ) {
    setLignes((ancien) => ({
      ...ancien,
      [eleveId]: {
        ...(ancien[eleveId] || {
          eleve_id: eleveId,
          statut: "present",
        }),
        observation,
      },
    }))
  }

  // --------------------------------------------------
  // MARQUER TOUTE LA CLASSE
  // --------------------------------------------------

  function marquerTouteLaClasse(
    statut: "present" | "absent" | "retard"
  ) {
    const nouvellesLignes: Record<string, LignePresence> = {}

    elevesClasse.forEach((eleve) => {
      nouvellesLignes[eleve.id] = {
        eleve_id: eleve.id,
        statut,
        observation: lignes[eleve.id]?.observation || "",
      }
    })

    setLignes(nouvellesLignes)
  }

  // --------------------------------------------------
  // ENREGISTRER LES PRÉSENCES
  // --------------------------------------------------

  async function enregistrerPresences() {
    if (!classeId) {
      setErreur("Veuillez sélectionner une classe.")
      return
    }

    if (!datePresence) {
      setErreur("Veuillez sélectionner une date.")
      return
    }

    if (elevesClasse.length === 0) {
      setErreur(
        "Aucun élève actif n'est associé à cette classe."
      )
      return
    }

    setEnregistrement(true)
    setErreur("")
    setMessage("")

    try {
      const donnees = elevesClasse.map((eleve) => {
        const ligne = lignes[eleve.id]

        return {
          establishment_id: establishmentId,
          eleve_id: eleve.id,
          classe_id: classeId,
          date_presence: datePresence,
          statut: ligne?.statut || "present",
          observation:
            ligne?.observation?.trim() || null,
        }
      })

      const { data, error } = await supabase
        .from("presences")
        .upsert(donnees, {
          onConflict: "eleve_id,date_presence",
        })
        .select()

      if (error) throw error

      setMessage(
        `${data?.length || donnees.length} présence(s) enregistrée(s) avec succès.`
      )

      await chargerDonnees()
    } catch (error: any) {
      console.error(error)

      setErreur(
        error?.message ||
          "Impossible d'enregistrer les présences."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // --------------------------------------------------
  // MODIFIER UNE PRÉSENCE
  // --------------------------------------------------

  async function modifierPresence() {
    if (!presenceModif) return

    if (!presenceModif.date_presence) {
      setErreur("La date est obligatoire.")
      return
    }

    setEnregistrement(true)
    setErreur("")
    setMessage("")

    try {
      const { error } = await supabase
        .from("presences")
        .update({
          statut: presenceModif.statut,
          observation:
            presenceModif.observation?.trim() || null,
        })
        .eq("id", presenceModif.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setMessage("Présence modifiée avec succès.")
      setPresenceModif(null)

      await chargerDonnees()
    } catch (error: any) {
      console.error(error)

      setErreur(
        error?.message ||
          "Impossible de modifier la présence."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // --------------------------------------------------
  // SUPPRIMER
  // --------------------------------------------------

  async function supprimerPresence(id: string) {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer cette présence ?"
    )

    if (!confirmation) return

    setErreur("")
    setMessage("")

    try {
      const { error } = await supabase
        .from("presences")
        .delete()
        .eq("id", id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setMessage("Présence supprimée avec succès.")

      await chargerDonnees()
    } catch (error: any) {
      console.error(error)

      setErreur(
        error?.message ||
          "Impossible de supprimer la présence."
      )
    }
  }

  // --------------------------------------------------
  // FILTRAGE
  // --------------------------------------------------

  const presencesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase()

    return presences.filter((presence) => {
      const eleve = eleves.find(
        (item) => item.id === presence.eleve_id
      )

      const classe = classes.find(
        (item) => item.id === presence.classe_id
      )

      const nomEleve = eleve
        ? `${eleve.nom} ${eleve.postnom || ""} ${
            eleve.prenom || ""
          }`
            .trim()
            .toLowerCase()
        : ""

      const matricule =
        eleve?.matricule?.toLowerCase() || ""

      const nomClasse =
        classe?.nom?.toLowerCase() || ""

      const rechercheOK =
        !terme ||
        nomEleve.includes(terme) ||
        matricule.includes(terme) ||
        nomClasse.includes(terme)

      const statutOK =
        filtreStatut === "tous" ||
        presence.statut === filtreStatut

      const classeOK =
        filtreClasse === "toutes" ||
        presence.classe_id === filtreClasse

      const dateOK =
        !filtreDate ||
        presence.date_presence === filtreDate

      return (
        rechercheOK &&
        statutOK &&
        classeOK &&
        dateOK
      )
    })
  }, [
    presences,
    eleves,
    classes,
    recherche,
    filtreStatut,
    filtreClasse,
    filtreDate,
  ])

  // --------------------------------------------------
  // STATISTIQUES
  // --------------------------------------------------

  const statistiques = useMemo(() => {
    const total = presencesFiltrees.length

    const presents = presencesFiltrees.filter(
      (p) => p.statut === "present"
    ).length

    const absents = presencesFiltrees.filter(
      (p) => p.statut === "absent"
    ).length

    const retards = presencesFiltrees.filter(
      (p) => p.statut === "retard"
    ).length

    const taux =
      total > 0
        ? Math.round((presents / total) * 100)
        : 0

    return {
      total,
      presents,
      absents,
      retards,
      taux,
    }
  }, [presencesFiltrees])

  // --------------------------------------------------
  // NOM ÉLÈVE
  // --------------------------------------------------

  function nomEleve(eleveId: string) {
    const eleve = eleves.find(
      (item) => item.id === eleveId
    )

    if (!eleve) return "Élève inconnu"

    return `${eleve.nom} ${eleve.postnom || ""} ${
      eleve.prenom || ""
    }`
      .replace(/\s+/g, " ")
      .trim()
  }

  function nomClasse(classeIdValue: string) {
    const classe = classes.find(
      (item) => item.id === classeIdValue
    )

    if (!classe) return "Classe inconnue"

    return classe.nom
  }

  function formaterDate(date: string) {
    if (!date) return ""

    const [annee, mois, jour] = date.split("-")

    return `${jour}/${mois}/${annee}`
  }

  // --------------------------------------------------
  // IMPRESSION
  // --------------------------------------------------

  function imprimer() {
    window.print()
  }

  // --------------------------------------------------
  // RENDU
  // --------------------------------------------------

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "20px",
        fontFamily:
          "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        color: "#172033",
      }}
    >
      <style>
        {`
          * {
            box-sizing: border-box;
          }

          button,
          input,
          select,
          textarea {
            font: inherit;
          }

          button {
            cursor: pointer;
          }

          .presence-container {
            max-width: 1450px;
            margin: 0 auto;
          }

          .presence-header {
            background: white;
            border-radius: 18px;
            padding: 20px;
            margin-bottom: 18px;
            box-shadow: 0 8px 30px rgba(20, 30, 60, 0.07);
          }

          .presence-header-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            flex-wrap: wrap;
          }

          .presence-title {
            margin: 0;
            font-size: 28px;
            font-weight: 800;
          }

          .presence-subtitle {
            margin: 7px 0 0;
            color: #6b7280;
          }

          .presence-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 15px;
            margin-bottom: 18px;
          }

          .presence-card {
            background: white;
            border-radius: 16px;
            padding: 18px;
            box-shadow: 0 8px 30px rgba(20, 30, 60, 0.06);
          }

          .presence-stat-number {
            font-size: 28px;
            font-weight: 800;
            margin-top: 8px;
          }

          .presence-stat-label {
            color: #6b7280;
            font-size: 14px;
          }

          .presence-main-grid {
            display: grid;
            grid-template-columns: 1fr 1.5fr;
            gap: 18px;
            margin-bottom: 18px;
          }

          .presence-section {
            background: white;
            border-radius: 18px;
            padding: 20px;
            box-shadow: 0 8px 30px rgba(20, 30, 60, 0.06);
          }

          .presence-section-title {
            margin: 0 0 16px;
            font-size: 19px;
            font-weight: 800;
          }

          .presence-form-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
          }

          .presence-field {
            display: flex;
            flex-direction: column;
            gap: 7px;
          }

          .presence-field.full {
            grid-column: 1 / -1;
          }

          .presence-label {
            font-size: 13px;
            font-weight: 700;
            color: #4b5563;
          }

          .presence-input,
          .presence-select,
          .presence-textarea {
            width: 100%;
            border: 1px solid #d9deea;
            border-radius: 10px;
            padding: 11px 12px;
            background: white;
            outline: none;
          }

          .presence-input:focus,
          .presence-select:focus,
          .presence-textarea:focus {
            border-color: #2563eb;
            box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
          }

          .presence-textarea {
            resize: vertical;
            min-height: 70px;
          }

          .presence-actions {
            display: flex;
            gap: 9px;
            flex-wrap: wrap;
            margin-top: 15px;
          }

          .presence-button {
            border: 0;
            border-radius: 10px;
            padding: 10px 14px;
            font-weight: 700;
          }

          .presence-button.primary {
            background: #2563eb;
            color: white;
          }

          .presence-button.secondary {
            background: #eef2ff;
            color: #3730a3;
          }

          .presence-button.dark {
            background: #172033;
            color: white;
          }

          .presence-button.danger {
            background: #fee2e2;
            color: #b91c1c;
          }

          .presence-button.light {
            background: #f3f4f6;
            color: #374151;
          }

          .presence-student-list {
            max-height: 470px;
            overflow-y: auto;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
          }

          .presence-student-row {
            display: grid;
            grid-template-columns: minmax(160px, 1fr) auto minmax(150px, 220px);
            gap: 12px;
            align-items: center;
            padding: 12px;
            border-bottom: 1px solid #eef0f4;
          }

          .presence-student-row:last-child {
            border-bottom: 0;
          }

          .presence-student-name {
            font-weight: 700;
          }

          .presence-student-matricule {
            font-size: 12px;
            color: #6b7280;
            margin-top: 3px;
          }

          .presence-status-buttons {
            display: flex;
            gap: 5px;
            flex-wrap: wrap;
          }

          .presence-status {
            border: 1px solid #d9deea;
            background: white;
            border-radius: 8px;
            padding: 7px 9px;
            font-size: 12px;
            font-weight: 700;
          }

          .presence-status.active {
            background: #e0e7ff;
            border-color: #6366f1;
          }

          .presence-empty {
            padding: 30px;
            text-align: center;
            color: #6b7280;
          }

          .presence-alert {
            padding: 12px 14px;
            border-radius: 10px;
            margin-bottom: 15px;
            font-weight: 600;
          }

          .presence-alert.success {
            background: #dcfce7;
            color: #166534;
          }

          .presence-alert.error {
            background: #fee2e2;
            color: #991b1b;
          }

          .presence-table-wrapper {
            overflow-x: auto;
          }

          .presence-table {
            width: 100%;
            border-collapse: collapse;
            min-width: 850px;
          }

          .presence-table th,
          .presence-table td {
            text-align: left;
            padding: 12px;
            border-bottom: 1px solid #eef0f4;
          }

          .presence-table th {
            font-size: 12px;
            text-transform: uppercase;
            color: #6b7280;
            background: #f8fafc;
          }

          .presence-badge {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 800;
          }

          .presence-badge.present {
            background: #dcfce7;
            color: #166534;
          }

          .presence-badge.absent {
            background: #fee2e2;
            color: #991b1b;
          }

          .presence-badge.retard {
            background: #fef3c7;
            color: #92400e;
          }

          .presence-filters {
            display: grid;
            grid-template-columns: 1.5fr 1fr 1fr 1fr;
            gap: 10px;
            margin-bottom: 15px;
          }

          .presence-modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.55);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            z-index: 1000;
          }

          .presence-modal {
            width: min(550px, 100%);
            background: white;
            border-radius: 18px;
            padding: 22px;
            box-shadow: 0 20px 70px rgba(0,0,0,0.25);
          }

          @media (max-width: 1100px) {
            .presence-main-grid {
              grid-template-columns: 1fr;
            }

            .presence-grid {
              grid-template-columns: repeat(2, 1fr);
            }

            .presence-filters {
              grid-template-columns: repeat(2, 1fr);
            }
          }

          @media (max-width: 700px) {
            .presence-container {
              width: 100%;
            }

            .presence-grid {
              grid-template-columns: 1fr 1fr;
            }

            .presence-form-grid {
              grid-template-columns: 1fr;
            }

            .presence-field.full {
              grid-column: auto;
            }

            .presence-student-row {
              grid-template-columns: 1fr;
            }

            .presence-filters {
              grid-template-columns: 1fr;
            }

            .presence-title {
              font-size: 23px;
            }
          }

          @media print {
            body {
              background: white !important;
            }

            .no-print {
              display: none !important;
            }

            .presence-section {
              box-shadow: none !important;
              border: 1px solid #ddd;
            }

            .presence-header {
              box-shadow: none !important;
            }
          }
        `}
      </style>

      <div className="presence-container">
        {/* HEADER */}
        <div className="presence-header">
          <div className="presence-header-top">
            <div>
              <button
                className="presence-button light no-print"
                onClick={onBack}
                style={{ marginBottom: 12 }}
              >
                ← Retour au tableau de bord
              </button>

              <h1 className="presence-title">
                📅 Présences
              </h1>

              <p className="presence-subtitle">
                Gestion des présences, absences et retards des élèves
              </p>
            </div>

            <button
              className="presence-button dark no-print"
              onClick={imprimer}
            >
              🖨️ Imprimer
            </button>
          </div>
        </div>

        {/* ALERTES */}
        {message && (
          <div className="presence-alert success no-print">
            ✅ {message}
          </div>
        )}

        {erreur && (
          <div className="presence-alert error no-print">
            ❌ {erreur}
          </div>
        )}

        {/* STATISTIQUES */}
        <div className="presence-grid">
          <div className="presence-card">
            <div className="presence-stat-label">
              📋 Total enregistré
            </div>
            <div className="presence-stat-number">
              {statistiques.total}
            </div>
          </div>

          <div className="presence-card">
            <div className="presence-stat-label">
              ✅ Présents
            </div>
            <div className="presence-stat-number">
              {statistiques.presents}
            </div>
          </div>

          <div className="presence-card">
            <div className="presence-stat-label">
              ❌ Absents
            </div>
            <div className="presence-stat-number">
              {statistiques.absents}
            </div>
          </div>

          <div className="presence-card">
            <div className="presence-stat-label">
              📊 Taux de présence
            </div>
            <div className="presence-stat-number">
              {statistiques.taux}%
            </div>
          </div>
        </div>

        {/* SAISIE */}
        <div className="presence-main-grid no-print">
          <div className="presence-section">
            <h2 className="presence-section-title">
              📝 Nouvelle présence
            </h2>

            <div className="presence-form-grid">
              <div className="presence-field full">
                <label className="presence-label">
                  Classe
                </label>

                <select
                  className="presence-select"
                  value={classeId}
                  onChange={(e) =>
                    preparerClasse(e.target.value)
                  }
                >
                  <option value="">
                    -- Sélectionner une classe --
                  </option>

                  {classes.map((classe) => (
                    <option
                      key={classe.id}
                      value={classe.id}
                    >
                      {classe.nom}
                      {classe.niveau
                        ? ` — ${classe.niveau}`
                        : ""}
                      {classe.section
                        ? ` — ${classe.section}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="presence-field">
                <label className="presence-label">
                  Date
                </label>

                <input
                  type="date"
                  className="presence-input"
                  value={datePresence}
                  onChange={(e) =>
                    setDatePresence(e.target.value)
                  }
                />
              </div>
            </div>

            {classeId && (
              <>
                <div
                  style={{
                    marginTop: 18,
                    padding: 12,
                    background: "#f8fafc",
                    borderRadius: 10,
                  }}
                >
                  <strong>
                    {elevesClasse.length}
                  </strong>{" "}
                  élève(s) dans cette classe.
                </div>

                <div className="presence-actions">
                  <button
                    className="presence-button primary"
                    onClick={() =>
                      marquerTouteLaClasse("present")
                    }
                  >
                    ✅ Tous présents
                  </button>

                  <button
                    className="presence-button danger"
                    onClick={() =>
                      marquerTouteLaClasse("absent")
                    }
                  >
                    ❌ Tous absents
                  </button>

                  <button
                    className="presence-button secondary"
                    onClick={() =>
                      marquerTouteLaClasse("retard")
                    }
                  >
                    ⏰ Tous en retard
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="presence-section">
            <h2 className="presence-section-title">
              👨‍🎓 Élèves
            </h2>

            {!classeId ? (
              <div className="presence-empty">
                Sélectionnez une classe pour afficher les élèves.
              </div>
            ) : elevesClasse.length === 0 ? (
              <div className="presence-empty">
                Aucun élève actif dans cette classe.
              </div>
            ) : (
              <>
                <div className="presence-student-list">
                  {elevesClasse.map((eleve) => {
                    const ligne = lignes[eleve.id] || {
                      eleve_id: eleve.id,
                      statut: "present" as const,
                      observation: "",
                    }

                    return (
                      <div
                        className="presence-student-row"
                        key={eleve.id}
                      >
                        <div>
                          <div className="presence-student-name">
                            {eleve.nom}{" "}
                            {eleve.postnom || ""}{" "}
                            {eleve.prenom || ""}
                          </div>

                          {eleve.matricule && (
                            <div className="presence-student-matricule">
                              Matricule :{" "}
                              {eleve.matricule}
                            </div>
                          )}
                        </div>

                        <div className="presence-status-buttons">
                          {(
                            [
                              "present",
                              "absent",
                              "retard",
                            ] as const
                          ).map((statut) => (
                            <button
                              key={statut}
                              type="button"
                              className={`presence-status ${
                                ligne.statut === statut
                                  ? "active"
                                  : ""
                              }`}
                              onClick={() =>
                                changerStatut(
                                  eleve.id,
                                  statut
                                )
                              }
                            >
                              {statutIcons[statut]}{" "}
                              {statutLabels[statut]}
                            </button>
                          ))}
                        </div>

                        <input
                          className="presence-input"
                          placeholder="Observation..."
                          value={ligne.observation}
                          onChange={(e) =>
                            changerObservation(
                              eleve.id,
                              e.target.value
                            )
                          }
                        />
                      </div>
                    )
                  })}
                </div>

                <div className="presence-actions">
                  <button
                    className="presence-button primary"
                    disabled={enregistrement}
                    onClick={enregistrerPresences}
                  >
                    {enregistrement
                      ? "⏳ Enregistrement..."
                      : "💾 Enregistrer les présences"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* HISTORIQUE */}
        <div className="presence-section">
          <h2 className="presence-section-title">
            📋 Historique des présences
          </h2>

          <div className="presence-filters no-print">
            <input
              className="presence-input"
              placeholder="🔎 Rechercher un élève, matricule ou classe..."
              value={recherche}
              onChange={(e) =>
                setRecherche(e.target.value)
              }
            />

            <select
              className="presence-select"
              value={filtreClasse}
              onChange={(e) =>
                setFiltreClasse(e.target.value)
              }
            >
              <option value="toutes">
                Toutes les classes
              </option>

              {classes.map((classe) => (
                <option
                  key={classe.id}
                  value={classe.id}
                >
                  {classe.nom}
                </option>
              ))}
            </select>

            <select
              className="presence-select"
              value={filtreStatut}
              onChange={(e) =>
                setFiltreStatut(e.target.value)
              }
            >
              <option value="tous">
                Tous les statuts
              </option>
              <option value="present">
                Présents
              </option>
              <option value="absent">
                Absents
              </option>
              <option value="retard">
                Retards
              </option>
            </select>

            <input
              type="date"
              className="presence-input"
              value={filtreDate}
              onChange={(e) =>
                setFiltreDate(e.target.value)
              }
            />
          </div>

          {chargement ? (
            <div className="presence-empty">
              ⏳ Chargement des présences...
            </div>
          ) : presencesFiltrees.length === 0 ? (
            <div className="presence-empty">
              📭 Aucune présence trouvée.
            </div>
          ) : (
            <div className="presence-table-wrapper">
              <table className="presence-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Élève</th>
                    <th>Matricule</th>
                    <th>Classe</th>
                    <th>Statut</th>
                    <th>Observation</th>
                    <th className="no-print">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {presencesFiltrees.map((presence) => {
                    const eleve = eleves.find(
                      (item) =>
                        item.id === presence.eleve_id
                    )

                    return (
                      <tr key={presence.id}>
                        <td>
                          {formaterDate(
                            presence.date_presence
                          )}
                        </td>

                        <td>
                          <strong>
                            {nomEleve(
                              presence.eleve_id
                            )}
                          </strong>
                        </td>

                        <td>
                          {eleve?.matricule || "—"}
                        </td>

                        <td>
                          {nomClasse(
                            presence.classe_id
                          )}
                        </td>

                        <td>
                          <span
                            className={`presence-badge ${presence.statut}`}
                          >
                            {statutIcons[
                              presence.statut
                            ]}{" "}
                            {
                              statutLabels[
                                presence.statut
                              ]
                            }
                          </span>
                        </td>

                        <td>
                          {presence.observation || "—"}
                        </td>

                        <td className="no-print">
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              className="presence-button secondary"
                              onClick={() =>
                                setPresenceModif(
                                  {
                                    ...presence,
                                  }
                                )
                              }
                            >
                              ✏️ Modifier
                            </button>

                            <button
                              className="presence-button danger"
                              onClick={() =>
                                supprimerPresence(
                                  presence.id
                                )
                              }
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODALE MODIFICATION */}
      {presenceModif && (
        <div className="presence-modal-backdrop no-print">
          <div className="presence-modal">
            <h2 style={{ marginTop: 0 }}>
              ✏️ Modifier la présence
            </h2>

            <div
              style={{
                background: "#f8fafc",
                padding: 12,
                borderRadius: 10,
                marginBottom: 15,
              }}
            >
              <strong>
                {nomEleve(
                  presenceModif.eleve_id
                )}
              </strong>

              <div
                style={{
                  color: "#6b7280",
                  fontSize: 13,
                  marginTop: 4,
                }}
              >
                {nomClasse(
                  presenceModif.classe_id
                )}{" "}
                —{" "}
                {formaterDate(
                  presenceModif.date_presence
                )}
              </div>
            </div>

            <div className="presence-field">
              <label className="presence-label">
                Statut
              </label>

              <select
                className="presence-select"
                value={presenceModif.statut}
                onChange={(e) =>
                  setPresenceModif({
                    ...presenceModif,
                    statut:
                      e.target.value as
                        | "present"
                        | "absent"
                        | "retard",
                  })
                }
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
            </div>

            <div
              className="presence-field"
              style={{ marginTop: 15 }}
            >
              <label className="presence-label">
                Observation
              </label>

              <textarea
                className="presence-textarea"
                value={
                  presenceModif.observation || ""
                }
                onChange={(e) =>
                  setPresenceModif({
                    ...presenceModif,
                    observation:
                      e.target.value,
                  })
                }
                placeholder="Ajouter une observation..."
              />
            </div>

            <div className="presence-actions">
              <button
                className="presence-button light"
                onClick={() =>
                  setPresenceModif(null)
                }
              >
                Annuler
              </button>

              <button
                className="presence-button primary"
                disabled={enregistrement}
                onClick={modifierPresence}
              >
                {enregistrement
                  ? "⏳ Enregistrement..."
                  : "💾 Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}