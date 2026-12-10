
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

type Etablissement = {
  id: string
  nom: string
  type_activite: string | null
  ville: string | null
  telephone: string | null
  responsable_nom: string | null
  responsable_fonction: string | null
  email: string | null
  user_id: string | null
}

type StatutEtablissement = "actif" | "suspendu" | "inconnu"

// ============================================================
// CONSTANTES
// ============================================================

const ROUGE = "#8F1D1D"

function getActivite(value: string | null): string {
  if (!value) return "Non renseignée"

  const activite = value.toLowerCase()

  if (
    activite.includes("ecole") ||
    activite.includes("école") ||
    activite.includes("scolaire") ||
    activite.includes("enseignement")
  ) return "École"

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

function getStatut(_etablissement: Etablissement): StatutEtablissement {
  // Le champ statut n'existe pas dans les colonnes actuellement connues.
  return "inconnu"
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AdminEtablissements() {
  const [etablissements, setEtablissements] = useState<Etablissement[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<Etablissement | null>(null)

  // ----------------------------------------------------------
  // CHARGEMENT SUPABASE
  // ----------------------------------------------------------

  const loadEtablissements = useCallback(async () => {
    setError("")

    try {
      const { data, error: queryError } = await supabase
        .from("etablissements")
        .select(
          "id, nom, type_activite, ville, telephone, responsable_nom, responsable_fonction, email, user_id",
        )
        .order("nom", { ascending: true })

      if (queryError) throw queryError

      setEtablissements((data ?? []) as Etablissement[])
    } catch (err) {
      console.error("Erreur chargement établissements :", err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les établissements.",
      )
    }
  }, [])

  useEffect(() => {
    let mounted = true

    const load = async () => {
      setLoading(true)
      await loadEtablissements()

      if (mounted) setLoading(false)
    }

    void load()

    return () => {
      mounted = false
    }
  }, [loadEtablissements])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadEtablissements()
    setRefreshing(false)
  }

  // ----------------------------------------------------------
  // RECHERCHE
  // ----------------------------------------------------------

  const filtered = useMemo(() => {
    const terme = search.toLowerCase().trim()

    if (!terme) return etablissements

    return etablissements.filter((item) =>
      [
        item.nom,
        item.type_activite,
        item.ville,
        item.responsable_nom,
        item.responsable_fonction,
        item.telephone,
        item.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(terme),
    )
  }, [etablissements, search])

  // ----------------------------------------------------------
  // STATISTIQUES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    return {
      total: etablissements.length,
      actifs: etablissements.filter(
        (item) => getStatut(item) === "actif",
      ).length,
      suspendus: etablissements.filter(
        (item) => getStatut(item) === "suspendu",
      ).length,
    }
  }, [etablissements])

  // ============================================================
  // AFFICHAGE
  // ============================================================

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>ESPACE CONCEPTEUR</div>
          <h1 style={styles.title}>Établissements</h1>
          <p style={styles.description}>
            Vue globale des établissements enregistrés.
          </p>
        </div>

        <button
          type="button"
          style={styles.refreshButton}
          onClick={() => void handleRefresh()}
          disabled={refreshing || loading}
        >
          {refreshing ? "Actualisation..." : "↻ Actualiser"}
        </button>
      </header>

      {error && (
        <div style={styles.errorBox}>
          <strong>Erreur de chargement</strong>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void handleRefresh()}
          >
            Réessayer
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <div style={styles.cards}>
        <Card
          icon="🏢"
          label="Total"
          value={statistiques.total}
          color="#171717"
        />

        <Card
          icon="🟢"
          label="Actifs"
          value={statistiques.actifs}
          color="#16803C"
        />

        <Card
          icon="⏸️"
          label="Suspendus"
          value={statistiques.suspendus}
          color="#B45309"
        />
      </div>

      {/* RECHERCHE */}

      <div style={styles.toolbar}>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un établissement..."
          style={styles.input}
        />

        <span style={styles.resultCount}>
          {filtered.length} établissement(s)
        </span>
      </div>

      {/* TABLEAU */}

      <div style={styles.tableCard}>
        <div style={styles.tableScroll}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Établissement</th>
                <th style={styles.th}>Activité</th>
                <th style={styles.th}>Ville</th>
                <th style={styles.th}>Responsable</th>
                <th style={styles.th}>Statut</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={styles.empty}>
                    Chargement des établissements...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={styles.empty}>
                    {etablissements.length === 0
                      ? "Aucun établissement enregistré."
                      : "Aucun résultat trouvé."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td style={styles.td}>
                      <button
                        type="button"
                        style={styles.nameButton}
                        onClick={() => setSelected(item)}
                      >
                        {item.nom || "Sans nom"}
                      </button>

                      <small style={styles.subText}>
                        {item.email || item.telephone || "Contact non renseigné"}
                      </small>
                    </td>

                    <td style={styles.td}>
                      {getActivite(item.type_activite)}
                    </td>

                    <td style={styles.td}>
                      {item.ville || "Non renseignée"}
                    </td>

                    <td style={styles.td}>
                      {item.responsable_nom || "Non renseigné"}
                    </td>

                    <td style={styles.td}>
                      <Status statut={getStatut(item)} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FICHE ETABLISSEMENT */}

      {selected && (
        <div
          style={styles.overlay}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelected(null)
            }
          }}
        >
          <div
            style={styles.modal}
            role="dialog"
            aria-modal="true"
          >
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>
                Fiche établissement
              </h2>

              <button
                type="button"
                style={styles.closeIcon}
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </div>

            <Detail label="Nom" value={selected.nom} />
            <Detail
              label="Activité"
              value={getActivite(selected.type_activite)}
            />
            <Detail label="Ville" value={selected.ville} />
            <Detail label="Responsable" value={selected.responsable_nom} />
            <Detail
              label="Fonction"
              value={selected.responsable_fonction}
            />
            <Detail label="Téléphone" value={selected.telephone} />
            <Detail label="E-mail" value={selected.email} />
            <Detail label="Compte utilisateur" value={selected.user_id} />

            <div style={styles.modalNote}>
              Le statut de suspension ne peut pas encore être déterminé
              automatiquement : la structure de la table fournie ne contient
              pas de colonne de statut.
            </div>

            <button
              type="button"
              style={styles.closeButton}
              onClick={() => setSelected(null)}
            >
              Fermer
            </button>
          </div>
        </div>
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

function Card({
  icon,
  label,
  value,
  color,
}: {
  icon: string
  label: string
  value: number
  color: string
}) {
  return (
    <div style={styles.card}>
      <span style={styles.cardIcon}>{icon}</span>

      <div>
        <small style={styles.cardLabel}>{label}</small>
        <strong style={{ ...styles.cardValue, color }}>
          {value}
        </strong>
      </div>
    </div>
  )
}

function Status({ statut }: { statut: StatutEtablissement }) {
  if (statut === "actif") {
    return <span style={styles.active}>● Actif</span>
  }

  if (statut === "suspendu") {
    return <span style={styles.suspended}>● Suspendu</span>
  }

  return <span style={styles.unknown}>● À vérifier</span>
}

function Detail({
  label,
  value,
}: {
  label: string
  value: string | null
}) {
  return (
    <div style={styles.detailRow}>
      <span style={styles.detailLabel}>{label}</span>
      <strong style={styles.detailValue}>
        {value || "Non renseigné"}
      </strong>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    background: "#F7F8FA",
    minHeight: "100%",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
    color: "#171717",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15,
    marginBottom: 22,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 2,
    color: ROUGE,
    marginBottom: 8,
  },

  title: {
    fontSize: 27,
    fontWeight: 800,
    margin: 0,
  },

  description: {
    color: "#6B7280",
    fontSize: 14,
    marginTop: 7,
  },

  refreshButton: {
    padding: "11px 16px",
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#FFFFFF",
    cursor: "pointer",
    fontWeight: 700,
    color: "#333333",
  },

  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: 15,
    margin: "22px 0",
  },

  card: {
    padding: 20,
    borderRadius: 15,
    background: "#FFFFFF",
    border: "1px solid #E5E7EB",
    display: "flex",
    gap: 14,
    alignItems: "center",
  },

  cardIcon: {
    fontSize: 27,
  },

  cardLabel: {
    display: "block",
    color: "#6B7280",
    fontSize: 12,
    marginBottom: 6,
  },

  cardValue: {
    display: "block",
    fontSize: 25,
    fontWeight: 800,
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18,
  },

  input: {
    flex: "1 1 260px",
    maxWidth: 500,
    minWidth: 0,
    padding: 13,
    border: "1px solid #D1D5DB",
    borderRadius: 10,
    background: "#FFFFFF",
    outlineColor: ROUGE,
    fontSize: 13,
    boxSizing: "border-box",
  },

  resultCount: {
    fontSize: 12,
    color: "#6B7280",
  },

  tableCard: {
    overflow: "hidden",
    background: "#FFFFFF",
    borderRadius: 16,
    border: "1px solid #E5E7EB",
  },

  tableScroll: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 700,
    borderCollapse: "collapse",
  },

  th: {
    padding: 14,
    background: "#171717",
    color: "#FFFFFF",
    textAlign: "left",
    fontSize: 12,
    whiteSpace: "nowrap",
  },

  td: {
    padding: 14,
    borderBottom: "1px solid #E5E7EB",
    fontSize: 13,
    verticalAlign: "middle",
  },

  nameButton: {
    display: "block",
    padding: 0,
    border: "none",
    background: "transparent",
    color: ROUGE,
    fontWeight: 800,
    textAlign: "left",
    cursor: "pointer",
  },

  subText: {
    display: "block",
    color: "#888888",
    fontSize: 11,
    marginTop: 5,
  },

  active: {
    color: "#16803C",
    background: "#DCFCE7",
    padding: "6px 9px",
    borderRadius: 20,
    fontWeight: 700,
    fontSize: 11,
    whiteSpace: "nowrap",
  },

  suspended: {
    color: "#991B1B",
    background: "#FEE2E2",
    padding: "6px 9px",
    borderRadius: 20,
    fontWeight: 700,
    fontSize: 11,
  },

  unknown: {
    color: "#92400E",
    background: "#FEF3C7",
    padding: "6px 9px",
    borderRadius: 20,
    fontWeight: 700,
    fontSize: 11,
  },

  empty: {
    textAlign: "center",
    padding: 35,
    color: "#6B7280",
    fontSize: 13,
  },

  errorBox: {
    padding: 15,
    marginBottom: 15,
    background: "#FEE2E2",
    color: "#991B1B",
    border: "1px solid #FCA5A5",
    borderRadius: 10,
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
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  modalTitle: {
    margin: 0,
    fontSize: 19,
  },

  closeIcon: {
    border: "none",
    background: "#F3F4F6",
    borderRadius: 8,
    width: 34,
    height: 34,
    fontSize: 23,
    cursor: "pointer",
  },

  detailRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
    padding: "12px 0",
    borderBottom: "1px solid #EEEEEE",
    fontSize: 13,
  },

  detailLabel: {
    color: "#6B7280",
  },

  detailValue: {
    textAlign: "right",
    overflowWrap: "anywhere",
    maxWidth: "60%",
  },

  modalNote: {
    marginTop: 17,
    padding: 12,
    background: "#FEF3C7",
    color: "#92400E",
    borderRadius: 9,
    fontSize: 12,
    lineHeight: 1.6,
  },

  closeButton: {
    width: "100%",
    marginTop: 18,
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
