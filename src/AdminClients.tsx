
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Client = {
  id: string
  nom: string
  type_activite: string | null
  ville: string | null
  telephone: string | null
  responsable_nom: string | null
  email: string | null
  user_id: string | null
}

type Abonnement = {
  establishment_id: string
  formule: string | null
  statut: string | null
  date_expiration: string | null
  created_at: string | null
}

type StatutClient = {
  texte: string
  categorie: "actif" | "essai" | "expire" | "attente"
}

// ============================================================
// CONSTANTES
// ============================================================

const ROUGE = "#8F1D1D"
const ROUGE_FONCE = "#5F0F0F"

const EMPTY_MESSAGE = "Aucun client enregistré pour le moment."

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

function formatDate(date: string | null | undefined): string {
  if (!date) return "Non renseignée"

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return "Non renseignée"
  }

  return parsed.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

function getStatutClient(
  client: Client,
  abonnement?: Abonnement,
): StatutClient {
  if (!client.user_id) {
    return {
      texte: "Compte à associer",
      categorie: "attente",
    }
  }

  if (!abonnement) {
    return {
      texte: "Compte créé",
      categorie: "attente",
    }
  }

  const statut = (abonnement.statut ?? "").toLowerCase().trim()

  if (
    abonnement.date_expiration &&
    new Date(abonnement.date_expiration).getTime() < Date.now()
  ) {
    return {
      texte: "Expiré",
      categorie: "expire",
    }
  }

  if (
    statut.includes("expire") ||
    statut.includes("expir")
  ) {
    return {
      texte: "Expiré",
      categorie: "expire",
    }
  }

  if (
    statut.includes("essai") ||
    statut.includes("trial")
  ) {
    return {
      texte: "En essai",
      categorie: "essai",
    }
  }

  if (
    statut.includes("actif") ||
    statut.includes("active") ||
    statut.includes("pay")
  ) {
    return {
      texte: "Actif",
      categorie: "actif",
    }
  }

  return {
    texte: abonnement.statut || "En attente",
    categorie: "attente",
  }
}

function getActivite(value: string | null): string {
  if (!value) return "Non renseignée"

  const activite = value.toLowerCase()

  if (
    activite.includes("ecole") ||
    activite.includes("école") ||
    activite.includes("scolaire") ||
    activite.includes("enseignement")
  ) {
    return "École"
  }

  if (activite.includes("pharm")) return "Pharmacie"
  if (activite.includes("restaurant")) return "Restaurant"
  if (activite.includes("terrasse")) return "Terrasse"
  if (activite.includes("boutique")) return "Boutique"
  if (activite.includes("quincailler")) return "Quincaillerie"
  if (activite.includes("hotel") || activite.includes("hôtel")) {
    return "Maison d'hôtes"
  }
  if (activite.includes("fête") || activite.includes("fete")) {
    return "Salle de fête"
  }
  if (activite.includes("salon")) return "Salon"

  return value
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AdminClients() {
  const [clients, setClients] = useState<Client[]>([])
  const [abonnements, setAbonnements] = useState<Abonnement[]>([])

  const [search, setSearch] = useState("")
  const [filtre, setFiltre] = useState("tous")

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [subscriptionError, setSubscriptionError] = useState("")

  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [showNewClientInfo, setShowNewClientInfo] = useState(false)

  // ----------------------------------------------------------
  // CHARGEMENT DES CLIENTS ET DES ABONNEMENTS
  // ----------------------------------------------------------

  const loadClients = useCallback(async () => {
    setError("")
    setSubscriptionError("")

    try {
      const { data, error: clientsError } = await supabase
        .from("etablissements")
        .select(
          "id, nom, type_activite, ville, telephone, responsable_nom, email, user_id",
        )
        .order("nom", { ascending: true })

      if (clientsError) {
        throw clientsError
      }

      const listeClients = (data ?? []) as Client[]

      setClients(listeClients)

      const ids = listeClients.map((client) => client.id)

      if (ids.length === 0) {
        setAbonnements([])
        return
      }

      const { data: abonnementData, error: abonnementError } =
        await supabase
          .from("abonnements")
          .select(
            "establishment_id, formule, statut, date_expiration, created_at",
          )
          .in("establishment_id", ids)
          .order("created_at", { ascending: false })

      if (abonnementError) {
        setAbonnements([])
        setSubscriptionError(
          `Les clients sont chargés, mais les abonnements n'ont pas pu être récupérés : ${abonnementError.message}`,
        )
        return
      }

      setAbonnements((abonnementData ?? []) as Abonnement[])
    } catch (err) {
      console.error("Erreur chargement clients :", err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les clients.",
      )
    }
  }, [])

  useEffect(() => {
    let mounted = true

    const load = async () => {
      setLoading(true)
      await loadClients()

      if (mounted) {
        setLoading(false)
      }
    }

    void load()

    return () => {
      mounted = false
    }
  }, [loadClients])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadClients()
    setRefreshing(false)
  }

  // ----------------------------------------------------------
  // ABONNEMENT LE PLUS RECENT DE CHAQUE CLIENT
  // ----------------------------------------------------------

  const abonnementByClient = useMemo(() => {
    const map = new Map<string, Abonnement>()

    for (const abonnement of abonnements) {
      if (!map.has(abonnement.establishment_id)) {
        map.set(abonnement.establishment_id, abonnement)
      }
    }

    return map
  }, [abonnements])

  // ----------------------------------------------------------
  // RECHERCHE ET FILTRES
  // ----------------------------------------------------------

  const filteredClients = useMemo(() => {
    const terme = search.toLowerCase().trim()

    return clients.filter((client) => {
      const abonnement = abonnementByClient.get(client.id)
      const statut = getStatutClient(client, abonnement)

      const correspondRecherche =
        !terme ||
        [
          client.nom,
          client.type_activite,
          client.ville,
          client.telephone,
          client.responsable_nom,
          client.email,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(terme)

      const correspondFiltre =
        filtre === "tous" ||
        (filtre === "actifs" && statut.categorie === "actif") ||
        (filtre === "essai" && statut.categorie === "essai") ||
        (filtre === "expires" && statut.categorie === "expire") ||
        (filtre === "attente" && statut.categorie === "attente")

      return correspondRecherche && correspondFiltre
    })
  }, [clients, abonnementByClient, search, filtre])

  // ----------------------------------------------------------
  // STATISTIQUES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    const result = {
      total: clients.length,
      actifs: 0,
      essais: 0,
      expires: 0,
      attente: 0,
    }

    clients.forEach((client) => {
      const statut = getStatutClient(
        client,
        abonnementByClient.get(client.id),
      )

      if (statut.categorie === "actif") result.actifs++
      if (statut.categorie === "essai") result.essais++
      if (statut.categorie === "expire") result.expires++
      if (statut.categorie === "attente") result.attente++
    })

    return result
  }, [clients, abonnementByClient])

  // ============================================================
  // AFFICHAGE
  // ============================================================

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>ESPACE CONCEPTEUR</div>

          <h1 style={styles.title}>Clients</h1>

          <p style={styles.description}>
            Gérez les clients de JM GESTION.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing || loading}
          style={styles.refreshButton}
        >
          {refreshing ? "Actualisation..." : "↻ Actualiser"}
        </button>
      </header>

      {error && (
        <div style={styles.errorBox}>
          <strong>Erreur de chargement</strong>
          <p>{error}</p>
          <button type="button" onClick={() => void handleRefresh()}>
            Réessayer
          </button>
        </div>
      )}

      {subscriptionError && (
        <div style={styles.warningBox}>
          {subscriptionError}
        </div>
      )}

      {/* STATISTIQUES */}

      <div style={styles.statsGrid}>
        <StatCard label="Total clients" value={statistiques.total} />
        <StatCard label="Abonnements actifs" value={statistiques.actifs} />
        <StatCard label="Périodes d'essai" value={statistiques.essais} />
        <StatCard label="Abonnements expirés" value={statistiques.expires} />
        <StatCard label="En attente" value={statistiques.attente} />
      </div>

      {/* BARRE D'ACTIONS */}

      <div style={styles.toolbar}>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un client..."
          style={styles.input}
        />

        <select
          value={filtre}
          onChange={(event) => setFiltre(event.target.value)}
          style={styles.select}
        >
          <option value="tous">Tous les clients</option>
          <option value="actifs">Abonnements actifs</option>
          <option value="essai">En période d'essai</option>
          <option value="expires">Abonnements expirés</option>
          <option value="attente">En attente</option>
        </select>

        <button
          type="button"
          onClick={() => setShowNewClientInfo(true)}
          style={styles.primaryButton}
        >
          + Nouveau client
        </button>
      </div>

      {/* TABLEAU */}

      <div style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <h2>Liste des clients</h2>
          <span>{filteredClients.length} résultat(s)</span>
        </div>

        <div style={styles.tableScroll}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Client</th>
                <th style={styles.th}>Activité</th>
                <th style={styles.th}>Ville</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th}>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={styles.empty}>
                    Chargement des clients...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={5} style={styles.empty}>
                    {clients.length === 0
                      ? EMPTY_MESSAGE
                      : "Aucun client ne correspond à votre recherche."}
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const abonnement = abonnementByClient.get(client.id)
                  const statut = getStatutClient(client, abonnement)

                  return (
                    <tr key={client.id}>
                      <td style={styles.td}>
                        <strong style={styles.clientName}>
                          {client.nom || "Établissement sans nom"}
                        </strong>

                        <small style={styles.subText}>
                          {client.email || client.telephone || "Contact non renseigné"}
                        </small>
                      </td>

                      <td style={styles.td}>
                        {getActivite(client.type_activite)}
                      </td>

                      <td style={styles.td}>
                        {client.ville || "Non renseignée"}
                      </td>

                      <td style={styles.td}>
                        <Status statut={statut} />
                      </td>

                      <td style={styles.td}>
                        <button
                          type="button"
                          style={styles.smallButton}
                          onClick={() => setSelectedClient(client)}
                        >
                          Voir
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FICHE CLIENT */}

      {selectedClient && (
        <Modal
          title="Fiche du client"
          onClose={() => setSelectedClient(null)}
        >
          <div style={styles.details}>
            <Detail label="Établissement" value={selectedClient.nom} />
            <Detail
              label="Activité"
              value={getActivite(selectedClient.type_activite)}
            />
            <Detail label="Ville" value={selectedClient.ville} />
            <Detail
              label="Téléphone"
              value={selectedClient.telephone}
            />
            <Detail
              label="Responsable"
              value={selectedClient.responsable_nom}
            />
            <Detail label="Adresse e-mail" value={selectedClient.email} />
            <Detail
              label="Identifiant du compte"
              value={selectedClient.user_id}
            />

            {(() => {
              const abonnement = abonnementByClient.get(selectedClient.id)
              const statut = getStatutClient(selectedClient, abonnement)

              return (
                <>
                  <Detail label="Statut" value={statut.texte} />
                  <Detail
                    label="Formule"
                    value={abonnement?.formule}
                  />
                  <Detail
                    label="Expiration"
                    value={formatDate(abonnement?.date_expiration)}
                  />
                </>
              )
            })()}
          </div>

          <button
            type="button"
            style={styles.closeButton}
            onClick={() => setSelectedClient(null)}
          >
            Fermer
          </button>
        </Modal>
      )}

      {/* INFORMATION NOUVEAU CLIENT */}

      {showNewClientInfo && (
        <Modal
          title="Ajouter un nouveau client"
          onClose={() => setShowNewClientInfo(false)}
        >
          <p style={styles.modalText}>
            Pour qu'un client puisse accéder à JM GESTION avec son propre
            compte, il doit d'abord créer son compte depuis la page
            d'inscription de l'application.
          </p>

          <p style={styles.modalText}>
            Après son inscription et l'enregistrement de son établissement,
            celui-ci apparaîtra automatiquement dans cette liste.
          </p>

          <p style={styles.modalNote}>
            Cette méthode permet de conserver le lien entre le compte
            utilisateur et son établissement dans Supabase.
          </p>

          <button
            type="button"
            style={styles.closeButton}
            onClick={() => setShowNewClientInfo(false)}
          >
            Compris
          </button>
        </Modal>
      )}

      <footer style={styles.footer}>
        JM DIGITAL — Administration de JM GESTION
      </footer>
    </div>
  )
}

// ============================================================
// COMPOSANTS SECONDAIRES
// ============================================================

function StatCard({
  label,
  value,
}: {
  label: string
  value: number
}) {
  return (
    <div style={styles.statCard}>
      <span style={styles.statLabel}>{label}</span>
      <strong style={styles.statValue}>{value}</strong>
    </div>
  )
}

function Status({ statut }: { statut: StatutClient }) {
  const statusStyles: Record<StatutClient["categorie"], CSSProperties> = {
    actif: styles.statusActive,
    essai: styles.statusTrial,
    expire: styles.statusExpired,
    attente: styles.statusPending,
  }

  return (
    <span style={{ ...styles.status, ...statusStyles[statut.categorie] }}>
      ● {statut.texte}
    </span>
  )
}

function Detail({
  label,
  value,
}: {
  label: string
  value: string | null | undefined
}) {
  return (
    <div style={styles.detailRow}>
      <span style={styles.detailLabel}>{label}</span>
      <strong style={styles.detailValue}>{value || "Non renseigné"}</strong>
    </div>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div
      style={styles.overlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        style={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-client-modal-title"
      >
        <div style={styles.modalHeader}>
          <h2 id="admin-client-modal-title">{title}</h2>

          <button
            type="button"
            onClick={onClose}
            style={styles.modalClose}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>

        {children}
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: 25,
    background: "#F7F8FA",
    color: "#171717",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15,
    marginBottom: 25,
  },

  eyebrow: {
    color: ROUGE,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 2,
    marginBottom: 8,
  },

  title: {
    fontSize: 27,
    margin: 0,
    fontWeight: 800,
  },

  description: {
    color: "#6B7280",
    margin: "7px 0 0",
    fontSize: 14,
  },

  refreshButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#333333",
    cursor: "pointer",
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 13,
    marginBottom: 22,
  },

  statCard: {
    padding: 17,
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: 13,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },

  statLabel: {
    color: "#6B7280",
    fontSize: 12,
    fontWeight: 600,
  },

  statValue: {
    fontSize: 25,
    color: ROUGE,
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18,
  },

  input: {
    flex: "1 1 240px",
    minWidth: 0,
    maxWidth: 500,
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    outlineColor: ROUGE,
    background: "#FFFFFF",
    fontSize: 13,
    boxSizing: "border-box",
  },

  select: {
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#FFFFFF",
    fontSize: 13,
    color: "#333333",
  },

  primaryButton: {
    padding: "13px 17px",
    border: "none",
    borderRadius: 10,
    background: ROUGE,
    color: "#FFFFFF",
    fontWeight: 800,
    cursor: "pointer",
  },

  tableCard: {
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: 15,
    overflow: "hidden",
  },

  tableHeader: {
    padding: "17px 20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    borderBottom: "1px solid #E5E7EB",
  },

  tableHeaderTitle: {
    margin: 0,
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 650,
  },

  tableScroll: {
    width: "100%",
    overflowX: "auto",
  },

  th: {
    padding: 14,
    background: "#171717",
    color: "#FFFFFF",
    textAlign: "left",
    fontSize: 12,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  td: {
    padding: 15,
    borderBottom: "1px solid #EEEEEE",
    fontSize: 13,
    verticalAlign: "middle",
  },

  clientName: {
    display: "block",
    color: "#171717",
    marginBottom: 5,
  },

  subText: {
    display: "block",
    color: "#888888",
    fontSize: 11,
    overflowWrap: "anywhere",
  },

  status: {
    display: "inline-block",
    padding: "6px 9px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusActive: {
    color: "#166534",
    background: "#DCFCE7",
  },

  statusTrial: {
    color: "#92400E",
    background: "#FEF3C7",
  },

  statusExpired: {
    color: "#991B1B",
    background: "#FEE2E2",
  },

  statusPending: {
    color: "#525252",
    background: "#E5E7EB",
  },

  smallButton: {
    padding: "8px 13px",
    borderRadius: 8,
    border: `1px solid ${ROUGE}`,
    background: "#FCEEEE",
    color: ROUGE,
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 12,
  },

  empty: {
    textAlign: "center",
    padding: 35,
    color: "#6B7280",
    fontSize: 13,
  },

  errorBox: {
    background: "#FEE2E2",
    border: "1px solid #FCA5A5",
    color: "#991B1B",
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },

  warningBox: {
    background: "#FEF3C7",
    border: "1px solid #FDE68A",
    color: "#92400E",
    padding: 13,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 12,
  },

  details: {
    display: "flex",
    flexDirection: "column",
    gap: 0,
    marginBottom: 20,
  },

  detailRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 15,
    padding: "12px 0",
    borderBottom: "1px solid #EEEEEE",
    fontSize: 13,
  },

  detailLabel: {
    color: "#6B7280",
    flex: "0 0 40%",
  },

  detailValue: {
    textAlign: "right",
    overflowWrap: "anywhere",
    maxWidth: "60%",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    background: "rgba(0,0,0,0.55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 15,
  },

  modal: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "85vh",
    overflowY: "auto",
    background: "#FFFFFF",
    borderRadius: 16,
    padding: 22,
    boxSizing: "border-box",
    boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    marginBottom: 20,
  },

  modalClose: {
    border: "none",
    background: "#F3F4F6",
    borderRadius: 8,
    width: 34,
    height: 34,
    fontSize: 23,
    cursor: "pointer",
    color: "#333333",
  },

  modalText: {
    color: "#4B5563",
    fontSize: 13,
    lineHeight: 1.7,
  },

  modalNote: {
    padding: 13,
    background: "#FCEEEE",
    color: ROUGE_FONCE,
    borderRadius: 9,
    fontSize: 12,
    lineHeight: 1.6,
  },

  closeButton: {
    width: "100%",
    marginTop: 15,
    padding: 12,
    border: "none",
    borderRadius: 9,
    background: ROUGE,
    color: "#FFFFFF",
    fontWeight: 800,
    cursor: "pointer",
  },

  footer: {
    marginTop: 25,
    textAlign: "center",
    color: "#9CA3AF",
    fontSize: 11,
  },
}
