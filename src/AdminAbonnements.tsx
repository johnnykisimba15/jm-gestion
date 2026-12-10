
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Abonnement = {
  establishment_id: string
  formule: string | null
  statut: string | null
  date_expiration: string | null
  created_at: string | null
}

type Etablissement = {
  id: string
  nom: string
}

type StatutAbonnement =
  | "Actif"
  | "Expire bientôt"
  | "Expiré"
  | "Suspendu"
  | "En attente"
  | "Inconnu"

type AbonnementAffiche = {
  id: string
  client: string
  plan: string
  debut: string | null
  expiration: string | null
  statut: StatutAbonnement
  dateExpiration: Date | null
}

// ============================================================
// HELPERS
// ============================================================

function formaterDate(date: string | null): string {
  if (!date) return "—"

  const valeur = new Date(date)

  if (Number.isNaN(valeur.getTime())) return "—"

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

function determinerStatut(
  statut: string | null,
  dateExpiration: string | null,
): StatutAbonnement {
  const statutNormalise = (statut ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")

  if (
    statutNormalise.includes("suspend") ||
    statutNormalise.includes("bloque")
  ) {
    return "Suspendu"
  }

  if (
    statutNormalise.includes("attente") ||
    statutNormalise.includes("pending")
  ) {
    return "En attente"
  }

  if (
    statutNormalise.includes("expire") ||
    statutNormalise.includes("expired")
  ) {
    return "Expiré"
  }

  if (
    statutNormalise.includes("annule") ||
    statutNormalise.includes("cancel")
  ) {
    return "Suspendu"
  }

  if (!dateExpiration) {
    if (
      statutNormalise === "actif" ||
      statutNormalise === "active" ||
      statutNormalise === "paye" ||
      statutNormalise === "paid"
    ) {
      return "Actif"
    }

    return "Inconnu"
  }

  const expiration = new Date(dateExpiration)

  if (Number.isNaN(expiration.getTime())) {
    return "Inconnu"
  }

  const maintenant = new Date()
  maintenant.setHours(0, 0, 0, 0)

  expiration.setHours(0, 0, 0, 0)

  const difference =
    expiration.getTime() - maintenant.getTime()

  const joursRestants = Math.ceil(
    difference / (1000 * 60 * 60 * 24),
  )

  if (joursRestants < 0) return "Expiré"
  if (joursRestants <= 7) return "Expire bientôt"

  if (
    statutNormalise === "actif" ||
    statutNormalise === "active" ||
    statutNormalise === "paye" ||
    statutNormalise === "paid" ||
    statutNormalise === "essai" ||
    statutNormalise === "trial"
  ) {
    return "Actif"
  }

  return "En attente"
}

function couleurStatut(statut: StatutAbonnement): CSSProperties {
  switch (statut) {
    case "Actif":
      return {
        background: "#E7F7EC",
        color: "#16803C",
      }

    case "Expire bientôt":
      return {
        background: "#FFF4DB",
        color: "#A16207",
      }

    case "Expiré":
      return {
        background: "#FCE8E8",
        color: "#B42318",
      }

    case "Suspendu":
      return {
        background: "#F1E8E8",
        color: "#8F1D1D",
      }

    case "En attente":
      return {
        background: "#F3F4F6",
        color: "#4B5563",
      }

    default:
      return {
        background: "#F3F4F6",
        color: "#6B7280",
      }
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AdminAbonnements() {
  const [abonnements, setAbonnements] = useState<AbonnementAffiche[]>([])
  const [recherche, setRecherche] = useState("")
  const [filtre, setFiltre] = useState("Tous")
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState("")

  const chargerAbonnements = useCallback(async () => {
    setChargement(true)
    setErreur("")

    try {
      const { data: abonnementsData, error: abonnementsError } =
        await supabase
          .from("abonnements")
          .select(
            "establishment_id, formule, statut, date_expiration, created_at",
          )
          .order("created_at", { ascending: false })

      if (abonnementsError) throw abonnementsError

      const lignes = (abonnementsData ?? []) as Abonnement[]

      if (lignes.length === 0) {
        setAbonnements([])
        return
      }

      const ids = [
        ...new Set(
          lignes
            .map((item) => item.establishment_id)
            .filter(Boolean),
        ),
      ]

      const { data: etablissementsData, error: etablissementsError } =
        await supabase
          .from("etablissements")
          .select("id, nom")
          .in("id", ids)

      if (etablissementsError) throw etablissementsError

      const etablissements = (etablissementsData ?? []) as Etablissement[]

      const nomsParId = new Map(
        etablissements.map((item) => [item.id, item.nom]),
      )

      const resultat: AbonnementAffiche[] = lignes.map(
        (item, index) => {
          const expiration = item.date_expiration

          return {
            id: `${item.establishment_id}-${item.created_at ?? index}`,
            client:
              nomsParId.get(item.establishment_id) ??
              "Établissement non identifié",
            plan: item.formule || "Non défini",
            debut: item.created_at,
            expiration,
            dateExpiration: expiration
              ? new Date(expiration)
              : null,
            statut: determinerStatut(item.statut, expiration),
          }
        },
      )

      setAbonnements(resultat)
    } catch (error) {
      console.error("Erreur chargement abonnements :", error)
      setErreur(
        "Impossible de charger les abonnements. Vérifie la connexion Supabase et les autorisations.",
      )
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    void chargerAbonnements()
  }, [chargerAbonnements])

  // ============================================================
  // STATISTIQUES
  // ============================================================

  const statistiques = useMemo(() => {
    return {
      actifs: abonnements.filter(
        (item) => item.statut === "Actif",
      ).length,

      bientot: abonnements.filter(
        (item) => item.statut === "Expire bientôt",
      ).length,

      expires: abonnements.filter(
        (item) => item.statut === "Expiré",
      ).length,
    }
  }, [abonnements])

  // ============================================================
  // RECHERCHE ET FILTRES
  // ============================================================

  const abonnementsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase()

    return abonnements.filter((item) => {
      const correspondRecherche =
        item.client.toLowerCase().includes(terme) ||
        item.plan.toLowerCase().includes(terme)

      const correspondFiltre =
        filtre === "Tous" || item.statut === filtre

      return correspondRecherche && correspondFiltre
    })
  }, [abonnements, recherche, filtre])

  // ============================================================
  // AFFICHAGE
  // ============================================================

  return (
    <div style={styles.page}>
      <style>{`
        .jm-abonnements-page {
          box-sizing: border-box;
          width: 100%;
        }

        .jm-abonnements-page * {
          box-sizing: border-box;
        }

        .jm-abonnements-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          flex-wrap: wrap;
        }

        .jm-abonnements-cards {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin: 24px 0;
        }

        .jm-abonnements-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 16px;
        }

        .jm-abonnements-search {
          flex: 1;
          min-width: 200px;
          max-width: 380px;
          padding: 11px 14px;
          border: 1px solid #E5E7EB;
          border-radius: 10px;
          font-size: 14px;
          outline: none;
          background: white;
          color: #111827;
        }

        .jm-abonnements-search:focus,
        .jm-abonnements-select:focus {
          border-color: #8F1D1D;
          box-shadow: 0 0 0 3px #F4E2E2;
        }

        .jm-abonnements-select {
          padding: 11px 14px;
          border: 1px solid #E5E7EB;
          border-radius: 10px;
          background: white;
          color: #333;
          font-size: 14px;
          outline: none;
        }

        .jm-abonnements-refresh {
          padding: 11px 16px;
          border: none;
          border-radius: 10px;
          background: #8F1D1D;
          color: white;
          font-weight: 700;
          cursor: pointer;
        }

        .jm-abonnements-refresh:hover {
          background: #5F0F0F;
        }

        .jm-abonnements-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 700px;
        }

        .jm-abonnements-table th {
          padding: 15px;
          background: #5F0F0F;
          color: white;
          text-align: left;
          font-size: 13px;
          white-space: nowrap;
        }

        .jm-abonnements-table td {
          padding: 15px;
          border-bottom: 1px solid #EEEEEE;
          font-size: 13px;
          color: #374151;
        }

        .jm-abonnements-table tbody tr:hover {
          background: #FFF9F9;
        }

        .jm-abonnements-empty {
          padding: 40px 20px;
          text-align: center;
          color: #6B7280;
        }

        @media (max-width: 760px) {
          .jm-abonnements-cards {
            grid-template-columns: 1fr;
          }

          .jm-abonnements-toolbar {
            align-items: stretch;
            flex-direction: column;
          }

          .jm-abonnements-search {
            max-width: none;
            width: 100%;
          }

          .jm-abonnements-select,
          .jm-abonnements-refresh {
            width: 100%;
          }
        }

        @media (max-width: 480px) {
          .jm-abonnements-page {
            padding: 15px !important;
          }
        }
      `}</style>

      <div className="jm-abonnements-page" style={styles.content}>
        {/* EN-TÊTE */}

        <div className="jm-abonnements-header">
          <div>
            <div style={styles.breadcrumb}>
              ESPACE CONCEPTEUR
            </div>

            <h1 style={styles.title}>
              Abonnements
            </h1>

            <p style={styles.description}>
              Gestion des abonnements des clients JM GESTION.
            </p>
          </div>

          <div style={styles.adminBadge}>
            🛡️ Administrateur JM
          </div>
        </div>

        {/* STATISTIQUES */}

        <div className="jm-abonnements-cards">
          <Card
            icon="🟢"
            title="Actifs"
            value={statistiques.actifs}
            color="#16803C"
            background="#E7F7EC"
          />

          <Card
            icon="⏰"
            title="Expirent bientôt"
            value={statistiques.bientot}
            color="#A16207"
            background="#FFF4DB"
          />

          <Card
            icon="🔴"
            title="Expirés"
            value={statistiques.expires}
            color="#B42318"
            background="#FCE8E8"
          />
        </div>

        {/* LISTE DES ABONNEMENTS */}

        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Liste des abonnements
              </h2>

              <p style={styles.sectionDescription}>
                Suivi des formules et des dates d'expiration.
              </p>
            </div>

            <span style={styles.totalBadge}>
              {abonnements.length} abonnement(s)
            </span>
          </div>

          <div className="jm-abonnements-toolbar">
            <input
              className="jm-abonnements-search"
              type="search"
              placeholder="Rechercher un client ou un plan..."
              value={recherche}
              onChange={(event) => setRecherche(event.target.value)}
            />

            <select
              className="jm-abonnements-select"
              value={filtre}
              onChange={(event) => setFiltre(event.target.value)}
            >
              <option value="Tous">Tous les statuts</option>
              <option value="Actif">Actifs</option>
              <option value="Expire bientôt">Expirent bientôt</option>
              <option value="Expiré">Expirés</option>
              <option value="Suspendu">Suspendus</option>
              <option value="En attente">En attente</option>
              <option value="Inconnu">À vérifier</option>
            </select>

            <button
              type="button"
              className="jm-abonnements-refresh"
              onClick={() => void chargerAbonnements()}
              disabled={chargement}
            >
              {chargement ? "Chargement..." : "↻ Actualiser"}
            </button>
          </div>

          {erreur && (
            <div style={styles.error}>
              ⚠️ {erreur}
              <button
                type="button"
                onClick={() => void chargerAbonnements()}
                style={styles.retryButton}
              >
                Réessayer
              </button>
            </div>
          )}

          <div style={styles.tableCard}>
            {chargement ? (
              <div className="jm-abonnements-empty">
                <div style={styles.loadingIcon}>⏳</div>
                Chargement des abonnements...
              </div>
            ) : abonnementsFiltres.length === 0 ? (
              <div className="jm-abonnements-empty">
                <div style={styles.emptyIcon}>📋</div>

                <strong style={styles.emptyTitle}>
                  {abonnements.length === 0
                    ? "Aucun abonnement enregistré"
                    : "Aucun résultat trouvé"}
                </strong>

                <p style={styles.emptyText}>
                  {abonnements.length === 0
                    ? "Les abonnements des établissements apparaîtront ici dès leur enregistrement."
                    : "Essaie de modifier ta recherche ou ton filtre."}
                </p>
              </div>
            ) : (
              <div style={styles.tableScroll}>
                <table className="jm-abonnements-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Plan</th>
                      <th>Début</th>
                      <th>Expiration</th>
                      <th>Statut</th>
                    </tr>
                  </thead>

                  <tbody>
                    {abonnementsFiltres.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong style={styles.clientName}>
                            {item.client}
                          </strong>
                        </td>

                        <td>
                          <span style={styles.planBadge}>
                            {item.plan}
                          </span>
                        </td>

                        <td>{formaterDate(item.debut)}</td>

                        <td>
                          <span
                            style={{
                              color:
                                item.statut === "Expiré"
                                  ? "#B42318"
                                  : "#374151",
                              fontWeight: 600,
                            }}
                          >
                            {formaterDate(item.expiration)}
                          </span>
                        </td>

                        <td>
                          <span
                            style={{
                              ...styles.status,
                              ...couleurStatut(item.statut),
                            }}
                          >
                            {item.statut}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {!chargement && abonnementsFiltres.length > 0 && (
            <p style={styles.resultsText}>
              Affichage de {abonnementsFiltres.length} résultat(s)
              sur {abonnements.length} abonnement(s).
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function Card({
  icon,
  title,
  value,
  color,
  background,
}: {
  icon: string
  title: string
  value: number
  color: string
  background: string
}) {
  return (
    <div style={styles.card}>
      <div
        style={{
          ...styles.cardIcon,
          background,
        }}
      >
        {icon}
      </div>

      <div style={styles.cardContent}>
        <span style={styles.cardTitle}>{title}</span>

        <strong
          style={{
            ...styles.cardValue,
            color,
          }}
        >
          {value}
        </strong>
      </div>
    </div>
  )
}

// ============================================================
// STYLES JM GESTION
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    width: "100%",
    padding: 0,
    background: "#F7F8FA",
    color: "#111827",
  },

  content: {
    padding: 25,
    maxWidth: 1500,
    margin: "0 auto",
  },

  breadcrumb: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: "#8F1D1D",
    marginBottom: 9,
  },

  title: {
    fontSize: 27,
    fontWeight: 800,
    color: "#111111",
    margin: 0,
  },

  description: {
    color: "#6B7280",
    fontSize: 14,
    marginTop: 8,
  },

  adminBadge: {
    padding: "10px 15px",
    borderRadius: 10,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  card: {
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: 15,
    padding: 19,
    display: "flex",
    alignItems: "center",
    gap: 15,
    boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
  },

  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    flexShrink: 0,
  },

  cardContent: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
  },

  cardTitle: {
    color: "#6B7280",
    fontSize: 12,
    fontWeight: 600,
  },

  cardValue: {
    fontSize: 25,
    fontWeight: 800,
  },

  section: {
    marginTop: 28,
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 800,
    margin: 0,
    color: "#111111",
  },

  sectionDescription: {
    color: "#6B7280",
    fontSize: 12,
    marginTop: 6,
  },

  totalBadge: {
    background: "#F4E2E2",
    color: "#8F1D1D",
    padding: "8px 12px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700,
  },

  tableCard: {
    overflow: "hidden",
    background: "#FFFFFF",
    borderRadius: 15,
    border: "1px solid #E5E7EB",
    boxShadow: "0 2px 8px rgba(0,0,0,0.025)",
  },

  tableScroll: {
    width: "100%",
    overflowX: "auto",
  },

  clientName: {
    color: "#111827",
    fontWeight: 700,
  },

  planBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: 7,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontWeight: 700,
    fontSize: 12,
  },

  status: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 12,
  },

  loadingIcon: {
    fontSize: 27,
    marginBottom: 12,
  },

  emptyTitle: {
    display: "block",
    color: "#374151",
    fontSize: 14,
  },

  emptyText: {
    color: "#9CA3AF",
    fontSize: 12,
    marginTop: 8,
  },

  error: {
    padding: 14,
    marginBottom: 15,
    background: "#FCE8E8",
    color: "#B42318",
    borderRadius: 10,
    fontSize: 13,
  },

  retryButton: {
    marginLeft: 10,
    border: "none",
    background: "transparent",
    color: "#8F1D1D",
    fontWeight: 800,
    cursor: "pointer",
  },

  resultsText: {
    color: "#9CA3AF",
    fontSize: 12,
    marginTop: 12,
  },
}
