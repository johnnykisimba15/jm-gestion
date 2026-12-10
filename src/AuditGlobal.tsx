import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

interface AuditGlobalProps {
  establishmentId: string
  onBack: () => void
}

type AuditAction =
  | "connexion"
  | "creation"
  | "modification"
  | "suppression"
  | "paiement"
  | "vente"
  | "depense"
  | "reservation"
  | "validation"
  | "export"
  | "impression"
  | "parametre"
  | "autre"

type AuditEntry = {
  id: string
  establishment_id: string
  user_id?: string | null
  utilisateur?: string | null
  action: AuditAction | string
  module?: string | null
  description?: string | null
  reference?: string | null
  niveau?: "info" | "succes" | "avertissement" | "critique" | string
  ip_address?: string | null
  created_at: string
}

// ============================================================
// CONSTANTES
// ============================================================

const ACTIONS: {
  value: string
  label: string
  icon: string
}[] = [
  {
    value: "toutes",
    label: "Toutes les actions",
    icon: "📋",
  },
  {
    value: "connexion",
    label: "Connexions",
    icon: "🔐",
  },
  {
    value: "creation",
    label: "Créations",
    icon: "➕",
  },
  {
    value: "modification",
    label: "Modifications",
    icon: "✏️",
  },
  {
    value: "suppression",
    label: "Suppressions",
    icon: "🗑️",
  },
  {
    value: "paiement",
    label: "Paiements",
    icon: "💳",
  },
  {
    value: "vente",
    label: "Ventes",
    icon: "🛒",
  },
  {
    value: "depense",
    label: "Dépenses",
    icon: "💸",
  },
  {
    value: "reservation",
    label: "Réservations",
    icon: "📅",
  },
  {
    value: "validation",
    label: "Validations",
    icon: "✅",
  },
  {
    value: "export",
    label: "Exports",
    icon: "📤",
  },
  {
    value: "impression",
    label: "Impressions",
    icon: "🖨️",
  },
  {
    value: "parametre",
    label: "Paramètres",
    icon: "⚙️",
  },
  {
    value: "autre",
    label: "Autres",
    icon: "📌",
  },
]

const NIVEAUX = [
  {
    value: "tous",
    label: "Tous les niveaux",
  },
  {
    value: "info",
    label: "Information",
  },
  {
    value: "succes",
    label: "Succès",
  },
  {
    value: "avertissement",
    label: "Avertissement",
  },
  {
    value: "critique",
    label: "Critique",
  },
]

// ============================================================
// HELPERS
// ============================================================

function formatDate(
  dateString: string,
): string {
  if (!dateString) {
    return "-"
  }

  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return dateString
  }

  return date.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    },
  )
}

function formatTime(
  dateString: string,
): string {
  if (!dateString) {
    return "-"
  }

  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return "-"
  }

  return date.toLocaleTimeString(
    "fr-FR",
    {
      hour: "2-digit",
      minute: "2-digit",
    },
  )
}

function formatDateTime(
  dateString: string,
): string {
  return `${formatDate(
    dateString,
  )} à ${formatTime(dateString)}`
}

function actionLabel(
  action: string,
): string {
  return (
    ACTIONS.find(
      (item) =>
        item.value === action,
    )?.label ||
    action
  )
}

function actionIcon(
  action: string,
): string {
  return (
    ACTIONS.find(
      (item) =>
        item.value === action,
    )?.icon || "📌"
  )
}

function niveauLabel(
  niveau?: string | null,
): string {
  if (niveau === "succes") {
    return "Succès"
  }

  if (niveau === "avertissement") {
    return "Avertissement"
  }

  if (niveau === "critique") {
    return "Critique"
  }

  return "Information"
}

function getToday(): string {
  return new Date()
    .toISOString()
    .slice(0, 10)
}

function getMonthStart(): string {
  const date = new Date()

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    1,
  )
    .toISOString()
    .slice(0, 10)
}

function getYearStart(): string {
  const date = new Date()

  return new Date(
    date.getFullYear(),
    0,
    1,
  )
    .toISOString()
    .slice(0, 10)
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AuditGlobal({
  establishmentId,
  onBack,
}: AuditGlobalProps) {
  // ----------------------------------------------------------
  // STATES
  // ----------------------------------------------------------

  const [audits, setAudits] =
    useState<AuditEntry[]>([])

  const [chargement, setChargement] =
    useState(true)

  const [erreur, setErreur] =
    useState("")

  const [recherche, setRecherche] =
    useState("")

  const [actionFiltre, setActionFiltre] =
    useState("toutes")

  const [niveauFiltre, setNiveauFiltre] =
    useState("tous")

  const [moduleFiltre, setModuleFiltre] =
    useState("tous")

  const [dateDebut, setDateDebut] =
    useState(getMonthStart())

  const [dateFin, setDateFin] =
    useState(getToday())

  const [auditSelectionne, setAuditSelectionne] =
    useState<AuditEntry | null>(null)

  const [actualisation, setActualisation] =
    useState(false)

  // ==========================================================
  // CHARGER LES AUDITS
  // ==========================================================

  const chargerAudits = useCallback(
    async () => {
      try {
        setChargement(true)
        setErreur("")

        const {
          data,
          error,
        } = await supabase
          .from("audit_global")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .gte(
            "created_at",
            `${dateDebut}T00:00:00`,
          )
          .lte(
            "created_at",
            `${dateFin}T23:59:59`,
          )
          .order("created_at", {
            ascending: false,
          })
          .limit(1000)

        if (error) {
          throw error
        }

        setAudits(
          (data || []) as AuditEntry[],
        )
      } catch (error) {
        console.error(error)

        setErreur(
          error instanceof Error
            ? error.message
            : "Impossible de charger l'audit global.",
        )

        setAudits([])
      } finally {
        setChargement(false)
      }
    },
    [
      establishmentId,
      dateDebut,
      dateFin,
    ],
  )

  useEffect(() => {
    chargerAudits()
  }, [chargerAudits])

  // ==========================================================
  // ACTUALISATION
  // ==========================================================

  async function actualiser() {
    setActualisation(true)

    await chargerAudits()

    setTimeout(() => {
      setActualisation(false)
    }, 500)
  }

  // ==========================================================
  // MODULES DISPONIBLES
  // ==========================================================

  const modules = useMemo(() => {
    const values = audits
      .map(
        (audit) =>
          audit.module || "",
      )
      .filter(Boolean)

    return Array.from(
      new Set(values),
    ).sort()
  }, [audits])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const auditsFiltres = useMemo(() => {
    const terme =
      recherche
        .trim()
        .toLowerCase()

    return audits.filter(
      (audit) => {
        if (
          actionFiltre !==
            "toutes" &&
          audit.action !==
            actionFiltre
        ) {
          return false
        }

        if (
          niveauFiltre !==
            "tous" &&
          audit.niveau !==
            niveauFiltre
        ) {
          return false
        }

        if (
          moduleFiltre !==
            "tous" &&
          audit.module !==
            moduleFiltre
        ) {
          return false
        }

        if (!terme) {
          return true
        }

        const contenu = [
          audit.utilisateur,
          audit.module,
          audit.action,
          audit.description,
          audit.reference,
          audit.ip_address,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()

        return contenu.includes(
          terme,
        )
      },
    )
  }, [
    audits,
    recherche,
    actionFiltre,
    niveauFiltre,
    moduleFiltre,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    return {
      total: audits.length,

      connexions:
        audits.filter(
          (item) =>
            item.action ===
            "connexion",
        ).length,

      creations:
        audits.filter(
          (item) =>
            item.action ===
            "creation",
        ).length,

      modifications:
        audits.filter(
          (item) =>
            item.action ===
            "modification",
        ).length,

      suppressions:
        audits.filter(
          (item) =>
            item.action ===
            "suppression",
        ).length,

      paiements:
        audits.filter(
          (item) =>
            item.action ===
            "paiement",
        ).length,

      avertissements:
        audits.filter(
          (item) =>
            item.niveau ===
            "avertissement",
        ).length,

      critiques:
        audits.filter(
          (item) =>
            item.niveau ===
            "critique",
        ).length,
    }
  }, [audits])

  // ==========================================================
  // ACTIVITÉ PAR UTILISATEUR
  // ==========================================================

  const utilisateurs = useMemo(() => {
    const compteur =
      new Map<string, number>()

    audits.forEach((audit) => {
      const nom =
        audit.utilisateur ||
        "Utilisateur inconnu"

      compteur.set(
        nom,
        (compteur.get(nom) || 0) +
          1,
      )
    })

    return Array.from(
      compteur.entries(),
    )
      .map(
        ([nom, nombre]) => ({
          nom,
          nombre,
        }),
      )
      .sort(
        (a, b) =>
          b.nombre - a.nombre,
      )
      .slice(0, 8)
  }, [audits])

  // ==========================================================
  // ACTIVITÉ PAR MODULE
  // ==========================================================

  const activiteModules = useMemo(() => {
    const compteur =
      new Map<string, number>()

    audits.forEach((audit) => {
      const module =
        audit.module ||
        "Autre"

      compteur.set(
        module,
        (compteur.get(module) || 0) +
          1,
      )
    })

    return Array.from(
      compteur.entries(),
    )
      .map(
        ([module, nombre]) => ({
          module,
          nombre,
        }),
      )
      .sort(
        (a, b) =>
          b.nombre - a.nombre,
      )
      .slice(0, 8)
  }, [audits])

  // ==========================================================
  // EXPORT CSV
  // ==========================================================

  function exporterCSV() {
    if (auditsFiltres.length === 0) {
      return
    }

    const entetes = [
      "Date",
      "Utilisateur",
      "Action",
      "Module",
      "Niveau",
      "Description",
      "Reference",
      "Adresse IP",
    ]

    const lignes =
      auditsFiltres.map(
        (audit) => [
          formatDateTime(
            audit.created_at,
          ),
          audit.utilisateur ||
            "",
          actionLabel(
            audit.action,
          ),
          audit.module || "",
          niveauLabel(
            audit.niveau,
          ),
          audit.description ||
            "",
          audit.reference || "",
          audit.ip_address || "",
        ],
      )

    const contenu = [
      entetes,
      ...lignes,
    ]
      .map((ligne) =>
        ligne
          .map((cellule) =>
            `"${String(
              cellule,
            ).replaceAll(
              '"',
              '""',
            )}"`,
          )
          .join(","),
      )
      .join("\n")

    const blob = new Blob(
      [contenu],
      {
        type: "text/csv;charset=utf-8;",
      },
    )

    const url =
      URL.createObjectURL(blob)

    const lien =
      document.createElement(
        "a",
      )

    lien.href = url
    lien.download =
      `audit-global-${getToday()}.csv`

    document.body.appendChild(
      lien,
    )

    lien.click()

    document.body.removeChild(
      lien,
    )

    URL.revokeObjectURL(url)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerAudit() {
    const fenetre =
      window.open(
        "",
        "_blank",
        "width=1100,height=800",
      )

    if (!fenetre) {
      return
    }

    const lignes =
      auditsFiltres
        .map(
          (audit) => `
            <tr>
              <td>${formatDateTime(
                audit.created_at,
              )}</td>
              <td>${audit.utilisateur || "-"}</td>
              <td>${actionLabel(
                audit.action,
              )}</td>
              <td>${audit.module || "-"}</td>
              <td>${niveauLabel(
                audit.niveau,
              )}</td>
              <td>${audit.description || "-"}</td>
            </tr>
          `,
        )
        .join("")

    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>Audit global</title>

        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 30px;
            color: #172033;
          }

          h1 {
            margin-bottom: 5px;
          }

          p {
            color: #64748b;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }

          th,
          td {
            border: 1px solid #dbe3ee;
            padding: 9px;
            text-align: left;
            font-size: 12px;
          }

          th {
            background: #f1f5f9;
          }

          @media print {
            body {
              padding: 10px;
            }
          }
        </style>
      </head>

      <body>
        <h1>Audit global — JM GESTION</h1>

        <p>
          Période :
          ${dateDebut}
          au
          ${dateFin}
        </p>

        <p>
          Nombre d'activités :
          ${auditsFiltres.length}
        </p>

        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Utilisateur</th>
              <th>Action</th>
              <th>Module</th>
              <th>Niveau</th>
              <th>Description</th>
            </tr>
          </thead>

          <tbody>
            ${lignes}
          </tbody>
        </table>
      </body>
      </html>
    `)

    fenetre.document.close()

    fenetre.focus()

    setTimeout(() => {
      fenetre.print()
    }, 300)
  }

  // ==========================================================
  // RACCOURCIS DE DATE
  // ==========================================================

  function periodeAujourdHui() {
    const aujourdHui =
      getToday()

    setDateDebut(
      aujourdHui,
    )

    setDateFin(
      aujourdHui,
    )
  }

  function periodeMois() {
    setDateDebut(
      getMonthStart(),
    )

    setDateFin(
      getToday(),
    )
  }

  function periodeAnnee() {
    setDateDebut(
      getYearStart(),
    )

    setDateFin(
      getToday(),
    )
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (chargement) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            🔎
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement de l'audit...
          </h2>

          <p style={styles.loadingText}>
            Récupération des activités de
            votre établissement.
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
          HEADER
      ====================================================== */}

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
            <div style={styles.titleIcon}>
              🔎
            </div>

            <div>
              <h1 style={styles.title}>
                Audit global
              </h1>

              <p style={styles.subtitle}>
                Suivez et contrôlez toutes les
                activités importantes de votre
                établissement.
              </p>
            </div>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={exporterCSV}
            style={styles.secondaryButton}
          >
            📤 Exporter CSV
          </button>

          <button
            type="button"
            onClick={imprimerAudit}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={actualiser}
            style={styles.primaryButton}
          >
            {actualisation
              ? "⏳..."
              : "🔄 Actualiser"}
          </button>
        </div>
      </div>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {erreur && (
        <div style={styles.errorBox}>
          <div style={styles.errorIcon}>
            ⚠️
          </div>

          <div>
            <strong>
              Impossible de charger l'audit
            </strong>

            <p style={styles.errorText}>
              {erreur}
            </p>
          </div>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="📋"
          title="Activités"
          value={String(
            statistiques.total,
          )}
          description="Actions enregistrées"
        />

        <StatCard
          icon="🔐"
          title="Connexions"
          value={String(
            statistiques.connexions,
          )}
          description="Connexions enregistrées"
        />

        <StatCard
          icon="➕"
          title="Créations"
          value={String(
            statistiques.creations,
          )}
          description="Nouveaux éléments"
        />

        <StatCard
          icon="✏️"
          title="Modifications"
          value={String(
            statistiques.modifications,
          )}
          description="Éléments modifiés"
        />

        <StatCard
          icon="🗑️"
          title="Suppressions"
          value={String(
            statistiques.suppressions,
          )}
          description="Éléments supprimés"
        />

        <StatCard
          icon="💳"
          title="Paiements"
          value={String(
            statistiques.paiements,
          )}
          description="Actions de paiement"
        />

        <StatCard
          icon="⚠️"
          title="Avertissements"
          value={String(
            statistiques.avertissements,
          )}
          description="Actions à surveiller"
        />

        <StatCard
          icon="🚨"
          title="Critiques"
          value={String(
            statistiques.critiques,
          )}
          description="Actions critiques"
        />
      </div>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <div style={styles.filterCard}>
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.filterTitle}>
              Filtres de l'audit
            </h2>

            <p style={styles.filterSubtitle}>
              Affinez les activités à afficher.
            </p>
          </div>
        </div>

        <div style={styles.filterGrid}>
          <div style={styles.field}>
            <label style={styles.label}>
              Recherche
            </label>

            <input
              value={recherche}
              onChange={(event) =>
                setRecherche(
                  event.target.value,
                )
              }
              placeholder="Utilisateur, description, référence..."
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Action
            </label>

            <select
              value={actionFiltre}
              onChange={(event) =>
                setActionFiltre(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              {ACTIONS.map(
                (action) => (
                  <option
                    key={action.value}
                    value={action.value}
                  >
                    {action.icon}{" "}
                    {action.label}
                  </option>
                ),
              )}
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Niveau
            </label>

            <select
              value={niveauFiltre}
              onChange={(event) =>
                setNiveauFiltre(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              {NIVEAUX.map(
                (niveau) => (
                  <option
                    key={niveau.value}
                    value={niveau.value}
                  >
                    {niveau.label}
                  </option>
                ),
              )}
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Module
            </label>

            <select
              value={moduleFiltre}
              onChange={(event) =>
                setModuleFiltre(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="tous">
                Tous les modules
              </option>

              {modules.map(
                (module) => (
                  <option
                    key={module}
                    value={module}
                  >
                    {module}
                  </option>
                ),
              )}
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Date début
            </label>

            <input
              type="date"
              value={dateDebut}
              onChange={(event) =>
                setDateDebut(
                  event.target.value,
                )
              }
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Date fin
            </label>

            <input
              type="date"
              value={dateFin}
              onChange={(event) =>
                setDateFin(
                  event.target.value,
                )
              }
              style={styles.input}
            />
          </div>
        </div>

        <div style={styles.quickDates}>
          <span style={styles.quickLabel}>
            Périodes rapides :
          </span>

          <button
            type="button"
            onClick={
              periodeAujourdHui
            }
            style={styles.quickButton}
          >
            Aujourd'hui
          </button>

          <button
            type="button"
            onClick={periodeMois}
            style={styles.quickButton}
          >
            Ce mois
          </button>

          <button
            type="button"
            onClick={periodeAnnee}
            style={styles.quickButton}
          >
            Cette année
          </button>
        </div>
      </div>

      {/* ======================================================
          ANALYSE
      ====================================================== */}

      <div style={styles.analysisGrid}>
        <div style={styles.analysisCard}>
          <div style={styles.analysisHeader}>
            <div>
              <h2 style={styles.analysisTitle}>
                👥 Activité des utilisateurs
              </h2>

              <p style={styles.analysisSubtitle}>
                Utilisateurs ayant généré le plus
                d'actions.
              </p>
            </div>
          </div>

          {utilisateurs.length === 0 ? (
            <EmptySmall />
          ) : (
            <div style={styles.list}>
              {utilisateurs.map(
                (item, index) => (
                  <div
                    key={item.nom}
                    style={styles.listRow}
                  >
                    <div
                      style={
                        styles.rankCircle
                      }
                    >
                      {index + 1}
                    </div>

                    <div
                      style={
                        styles.listInfo
                      }
                    >
                      <strong>
                        {item.nom}
                      </strong>

                      <span>
                        {item.nombre}{" "}
                        activité
                        {item.nombre >
                        1
                          ? "s"
                          : ""}
                      </span>
                    </div>

                    <div
                      style={
                        styles.listCount
                      }
                    >
                      {item.nombre}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </div>

        <div style={styles.analysisCard}>
          <div style={styles.analysisHeader}>
            <div>
              <h2 style={styles.analysisTitle}>
                📊 Activité par module
              </h2>

              <p style={styles.analysisSubtitle}>
                Modules ayant généré le plus
                d'activités.
              </p>
            </div>
          </div>

          {activiteModules.length ===
          0 ? (
            <EmptySmall />
          ) : (
            <div style={styles.list}>
              {activiteModules.map(
                (item) => {
                  const maximum =
                    activiteModules[0]
                      ?.nombre || 1

                  const pourcentage =
                    Math.round(
                      (item.nombre /
                        maximum) *
                        100,
                    )

                  return (
                    <div
                      key={item.module}
                      style={
                        styles.moduleRow
                      }
                    >
                      <div
                        style={
                          styles.moduleTop
                        }
                      >
                        <strong>
                          {item.module}
                        </strong>

                        <span>
                          {item.nombre}
                        </span>
                      </div>

                      <div
                        style={
                          styles.progress
                        }
                      >
                        <div
                          style={{
                            ...styles.progressBar,
                            width: `${pourcentage}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                },
              )}
            </div>
          )}
        </div>
      </div>

      {/* ======================================================
          TABLEAU AUDIT
      ====================================================== */}

      <section style={styles.auditSection}>
        <div style={styles.auditHeader}>
          <div>
            <h2 style={styles.auditTitle}>
              Journal d'audit
            </h2>

            <p style={styles.auditSubtitle}>
              {auditsFiltres.length} activité
              {auditsFiltres.length >
              1
                ? "s"
                : ""}{" "}
              affichée
              {auditsFiltres.length >
              1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {auditsFiltres.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              🔎
            </div>

            <h3 style={styles.emptyTitle}>
              Aucun résultat
            </h3>

            <p style={styles.emptyText}>
              Aucune activité ne correspond
              aux filtres sélectionnés.
            </p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Date
                  </th>

                  <th style={styles.th}>
                    Utilisateur
                  </th>

                  <th style={styles.th}>
                    Action
                  </th>

                  <th style={styles.th}>
                    Module
                  </th>

                  <th style={styles.th}>
                    Description
                  </th>

                  <th style={styles.th}>
                    Niveau
                  </th>

                  <th style={styles.th}>
                    Détails
                  </th>
                </tr>
              </thead>

              <tbody>
                {auditsFiltres.map(
                  (audit) => (
                    <tr
                      key={audit.id}
                      style={styles.tr}
                    >
                      <td
                        style={
                          styles.td
                        }
                      >
                        <div
                          style={
                            styles.dateCell
                          }
                        >
                          <strong>
                            {formatDate(
                              audit.created_at,
                            )}
                          </strong>

                          <span>
                            {formatTime(
                              audit.created_at,
                            )}
                          </span>
                        </div>
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        <div
                          style={
                            styles.userCell
                          }
                        >
                          <div
                            style={
                              styles.userAvatar
                            }
                          >
                            👤
                          </div>

                          <div>
                            <strong>
                              {audit.utilisateur ||
                                "Utilisateur"}
                            </strong>

                            {audit.user_id && (
                              <span
                                style={
                                  styles.smallText
                                }
                              >
                                {audit.user_id.slice(
                                  0,
                                  8,
                                )}
                                ...
                              </span>
                            )}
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
                            styles.actionBadge
                          }
                        >
                          {actionIcon(
                            audit.action,
                          )}{" "}
                          {actionLabel(
                            audit.action,
                          )}
                        </span>
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        <span
                          style={
                            styles.moduleBadge
                          }
                        >
                          {audit.module ||
                            "—"}
                        </span>
                      </td>

                      <td
                        style={{
                          ...styles.td,
                          maxWidth:
                            "320px",
                        }}
                      >
                        <div
                          style={
                            styles.descriptionCell
                          }
                        >
                          <strong>
                            {audit.description ||
                              "Aucune description"}
                          </strong>

                          {audit.reference && (
                            <span>
                              Réf.{" "}
                              {
                                audit.reference
                              }
                            </span>
                          )}
                        </div>
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        <span
                          style={{
                            ...styles.levelBadge,
                            ...(audit.niveau ===
                            "critique"
                              ? styles.levelCritical
                              : audit.niveau ===
                                "avertissement"
                              ? styles.levelWarning
                              : audit.niveau ===
                                "succes"
                              ? styles.levelSuccess
                              : styles.levelInfo),
                          }}
                        >
                          {niveauLabel(
                            audit.niveau,
                          )}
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
                            setAuditSelectionne(
                              audit,
                            )
                          }
                          style={
                            styles.detailButton
                          }
                        >
                          Voir
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ======================================================
          MODAL DETAILS
      ====================================================== */}

      {auditSelectionne && (
        <div
          style={styles.modalOverlay}
          onClick={() =>
            setAuditSelectionne(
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
              style={styles.modalHeader}
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  Détails de l'activité
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Informations complètes de
                  l'action enregistrée.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setAuditSelectionne(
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
                styles.detailGrid
              }
            >
              <DetailItem
                label="Date"
                value={formatDateTime(
                  auditSelectionne.created_at,
                )}
              />

              <DetailItem
                label="Utilisateur"
                value={
                  auditSelectionne.utilisateur ||
                  "Non renseigné"
                }
              />

              <DetailItem
                label="Action"
                value={`${actionIcon(
                  auditSelectionne.action,
                )} ${actionLabel(
                  auditSelectionne.action,
                )}`}
              />

              <DetailItem
                label="Module"
                value={
                  auditSelectionne.module ||
                  "Non renseigné"
                }
              />

              <DetailItem
                label="Niveau"
                value={niveauLabel(
                  auditSelectionne.niveau,
                )}
              />

              <DetailItem
                label="Référence"
                value={
                  auditSelectionne.reference ||
                  "Aucune"
                }
              />

              <DetailItem
                label="Adresse IP"
                value={
                  auditSelectionne.ip_address ||
                  "Non disponible"
                }
              />

              <DetailItem
                label="ID utilisateur"
                value={
                  auditSelectionne.user_id ||
                  "Non disponible"
                }
              />
            </div>

            <div
              style={
                styles.descriptionBox
              }
            >
              <span
                style={
                  styles.descriptionLabel
                }
              >
                Description
              </span>

              <p
                style={
                  styles.descriptionText
                }
              >
                {auditSelectionne.description ||
                  "Aucune description disponible."}
              </p>
            </div>

            <div
              style={
                styles.modalFooter
              }
            >
              <button
                type="button"
                onClick={() =>
                  setAuditSelectionne(
                    null,
                  )
                }
                style={
                  styles.primaryButton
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
// STAT CARD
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

      <div style={styles.statContent}>
        <span style={styles.statTitle}>
          {title}
        </span>

        <strong style={styles.statValue}>
          {value}
        </strong>

        <span
          style={
            styles.statDescription
          }
        >
          {description}
        </span>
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
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.detailItem}>
      <span style={styles.detailLabel}>
        {label}
      </span>

      <strong style={styles.detailValue}>
        {value}
      </strong>
    </div>
  )
}

// ============================================================
// EMPTY SMALL
// ============================================================

function EmptySmall() {
  return (
    <div style={styles.emptySmall}>
      <span>📊</span>

      <p>
        Aucune activité disponible.
      </p>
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
    padding: "24px",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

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
    borderRadius: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #7c3aed, #4f46e5)",
    boxShadow:
      "0 12px 28px rgba(79, 70, 229, 0.20)",
    fontSize: "28px",
    flexShrink: 0,
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.2,
    fontWeight: 800,
    letterSpacing: "-0.7px",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    alignItems: "center",
  },

  primaryButton: {
    border: "none",
    borderRadius: "11px",
    padding: "11px 16px",
    background: "#172033",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },

  secondaryButton: {
    border: "1px solid #dbe3ee",
    borderRadius: "11px",
    padding: "10px 14px",
    background: "#ffffff",
    color: "#334155",
    fontWeight: 700,
    cursor: "pointer",
  },

  errorBox: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    padding: "15px 17px",
    marginBottom: "18px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    borderRadius: "14px",
    color: "#9a3412",
  },

  errorIcon: {
    fontSize: "20px",
  },

  errorText: {
    margin: "4px 0 0",
    color: "#9a3412",
    fontSize: "13px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "17px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "17px",
    boxShadow:
      "0 8px 28px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f1f5f9",
    fontSize: "21px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  statTitle: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 700,
  },

  statValue: {
    color: "#172033",
    fontSize: "22px",
    fontWeight: 800,
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: "10px",
  },

  filterCard: {
    padding: "18px",
    marginBottom: "20px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    boxShadow:
      "0 8px 28px rgba(15, 23, 42, 0.04)",
  },

  filterHeader: {
    marginBottom: "15px",
  },

  filterTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  filterSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "13px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "11px",
    fontWeight: 800,
    color: "#475569",
  },

  input: {
    width: "100%",
    height: "41px",
    padding: "0 11px",
    boxSizing: "border-box",
    border: "1px solid #dbe3ee",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    fontSize: "13px",
  },

  quickDates: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    flexWrap: "wrap",
    marginTop: "15px",
    paddingTop: "14px",
    borderTop: "1px solid #eef2f7",
  },

  quickLabel: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  quickButton: {
    border: "1px solid #dbe3ee",
    borderRadius: "9px",
    background: "#f8fafc",
    color: "#475569",
    padding: "7px 10px",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },

  analysisGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  analysisCard: {
    padding: "18px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    boxShadow:
      "0 8px 28px rgba(15, 23, 42, 0.04)",
  },

  analysisHeader: {
    marginBottom: "14px",
  },

  analysisTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
  },

  analysisSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  list: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  listRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "9px",
    borderRadius: "10px",
    background: "#f8fafc",
  },

  rankCircle: {
    width: "29px",
    height: "29px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#e0e7ff",
    color: "#4338ca",
    fontSize: "11px",
    fontWeight: 800,
  },

  listInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  listCount: {
    fontSize: "15px",
    fontWeight: 800,
    color: "#172033",
  },

  moduleRow: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  moduleTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    fontSize: "12px",
  },

  progress: {
    height: "7px",
    borderRadius: "999px",
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressBar: {
    height: "100%",
    borderRadius: "999px",
    background:
      "linear-gradient(90deg, #6366f1, #8b5cf6)",
  },

  auditSection: {
    marginBottom: "25px",
  },

  auditHeader: {
    marginBottom: "14px",
  },

  auditTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  auditSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  tableWrapper: {
    overflowX: "auto",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    boxShadow:
      "0 8px 28px rgba(15, 23, 42, 0.04)",
  },

  table: {
    width: "100%",
    minWidth: "1050px",
    borderCollapse: "collapse",
  },

  th: {
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "11px",
    fontWeight: 800,
    textAlign: "left",
    borderBottom:
      "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom:
      "1px solid #eef2f7",
  },

  td: {
    padding: "12px 14px",
    fontSize: "12px",
    verticalAlign: "middle",
  },

  dateCell: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  userCell: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  userAvatar: {
    width: "31px",
    height: "31px",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f1f5f9",
  },

  smallText: {
    display: "block",
    marginTop: "2px",
    color: "#94a3b8",
    fontSize: "9px",
  },

  actionBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "6px 8px",
    borderRadius: "8px",
    background: "#eef2ff",
    color: "#4338ca",
    fontSize: "10px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  moduleBadge: {
    display: "inline-block",
    padding: "5px 8px",
    borderRadius: "7px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "10px",
    fontWeight: 700,
  },

  descriptionCell: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    overflow: "hidden",
  },

  levelBadge: {
    display: "inline-block",
    padding: "6px 8px",
    borderRadius: "8px",
    fontSize: "10px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  levelInfo: {
    background: "#e0f2fe",
    color: "#0369a1",
  },

  levelSuccess: {
    background: "#dcfce7",
    color: "#166534",
  },

  levelWarning: {
    background: "#fef3c7",
    color: "#92400e",
  },

  levelCritical: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  detailButton: {
    border: "1px solid #c7d2fe",
    background: "#eef2ff",
    color: "#4338ca",
    borderRadius: "8px",
    padding: "6px 9px",
    fontSize: "10px",
    fontWeight: 800,
    cursor: "pointer",
  },

  emptyState: {
    padding: "50px 20px",
    textAlign: "center",
    background: "#ffffff",
    border: "1px dashed #cbd5e1",
    borderRadius: "18px",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "8px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
  },

  emptyText: {
    maxWidth: "520px",
    margin: "8px auto 0",
    color: "#64748b",
    fontSize: "13px",
  },

  emptySmall: {
    minHeight: "150px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#94a3b8",
    fontSize: "13px",
  },

  loadingCard: {
    maxWidth: "500px",
    margin: "100px auto",
    padding: "40px 25px",
    textAlign: "center",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    boxShadow:
      "0 15px 40px rgba(15, 23, 42, 0.08)",
  },

  loadingIcon: {
    fontSize: "42px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  loadingText: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    background:
      "rgba(15, 23, 42, 0.58)",
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "720px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    padding: "20px",
    borderBottom:
      "1px solid #eef2f7",
  },

  modalTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 800,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  closeButton: {
    width: "34px",
    height: "34px",
    border: "none",
    borderRadius: "10px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "23px",
    cursor: "pointer",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    padding: "20px",
  },

  detailItem: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "12px",
    borderRadius: "11px",
    background: "#f8fafc",
  },

  detailLabel: {
    color: "#64748b",
    fontSize: "10px",
    fontWeight: 700,
  },

  detailValue: {
    color: "#172033",
    fontSize: "12px",
    wordBreak: "break-word",
  },

  descriptionBox: {
    margin: "0 20px 20px",
    padding: "14px",
    borderRadius: "12px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  descriptionLabel: {
    display: "block",
    marginBottom: "7px",
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 800,
  },

  descriptionText: {
    margin: 0,
    color: "#334155",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    padding: "15px 20px",
    borderTop:
      "1px solid #eef2f7",
  },
}
