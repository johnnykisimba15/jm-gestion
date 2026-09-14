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

interface NouveautesProps {
  establishmentId: string
  onBack: () => void
}

interface Nouveaute {
  id: string
  establishment_id: string | null
  titre: string
  description: string | null
  contenu: string | null
  categorie: string | null
  version: string | null
  date_publication: string
  image_url: string | null
  lien: string | null
  important: boolean
  actif: boolean
  created_at?: string
  updated_at?: string
}

// ============================================================
// CATÉGORIES
// ============================================================

const categories = [
  "Toutes",
  "Nouveauté",
  "Amélioration",
  "Correction",
  "Sécurité",
  "Information",
]

// ============================================================
// NOUVEAUTÉS DE SECOURS
// Affichées si la table Supabase est vide.
// ============================================================

const nouveautesSecours: Nouveaute[] = [
  {
    id: "demo-1",
    establishment_id: null,
    titre: "Bienvenue dans JM GESTION",
    description:
      "Découvrez la nouvelle génération de gestion professionnelle.",
    contenu:
      "JM GESTION rassemble vos outils de gestion dans une seule plateforme simple, moderne et évolutive.",
    categorie: "Nouveauté",
    version: "1.0",
    date_publication: new Date().toISOString(),
    image_url: null,
    lien: null,
    important: true,
    actif: true,
  },
  {
    id: "demo-2",
    establishment_id: null,
    titre: "Gestion scolaire améliorée",
    description:
      "Les modules scolaires sont progressivement enrichis.",
    contenu:
      "La plateforme permet de gérer les élèves, enseignants, classes, matières, frais scolaires, paiements, présences, notes et bulletins.",
    categorie: "Amélioration",
    version: "1.0",
    date_publication: new Date(
      Date.now() - 86400000 * 3,
    ).toISOString(),
    image_url: null,
    lien: null,
    important: false,
    actif: true,
  },
  {
    id: "demo-3",
    establishment_id: null,
    titre: "Nouveaux modules de gestion",
    description:
      "De nouveaux modules sont ajoutés progressivement à JM GESTION.",
    contenu:
      "Les modules clients, stock, ventes, factures, paiements, dépenses, rapports et journal permettent de centraliser les activités de votre établissement.",
    categorie: "Nouveauté",
    version: "1.0",
    date_publication: new Date(
      Date.now() - 86400000 * 7,
    ).toISOString(),
    image_url: null,
    lien: null,
    important: false,
    actif: true,
  },
]

// ============================================================
// UTILITAIRES
// ============================================================

function formatDate(dateString: string) {
  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue"
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date)
}

function formatDateCourte(dateString: string) {
  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return ""
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}

function getCategorieIcon(categorie: string | null) {
  switch (categorie) {
    case "Nouveauté":
      return "✨"

    case "Amélioration":
      return "🚀"

    case "Correction":
      return "🔧"

    case "Sécurité":
      return "🛡️"

    case "Information":
      return "ℹ️"

    default:
      return "📢"
  }
}

function getCategorieStyle(categorie: string | null) {
  switch (categorie) {
    case "Nouveauté":
      return styles.badgeBlue

    case "Amélioration":
      return styles.badgeGreen

    case "Correction":
      return styles.badgeOrange

    case "Sécurité":
      return styles.badgeRed

    case "Information":
      return styles.badgePurple

    default:
      return styles.badgeGray
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Nouveautes({
  establishmentId,
  onBack,
}: NouveautesProps) {
  const [nouveautes, setNouveautes] =
    useState<Nouveaute[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState("")

  const [recherche, setRecherche] = useState("")

  const [categorieActive, setCategorieActive] =
    useState("Toutes")

  const [selection, setSelection] =
    useState<Nouveaute | null>(null)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    let actif = true

    async function chargerNouveautes() {
      setLoading(true)
      setError("")

      try {
        const { data, error: supabaseError } =
          await supabase
            .from("nouveautes")
            .select(
              `
                id,
                establishment_id,
                titre,
                description,
                contenu,
                categorie,
                version,
                date_publication,
                image_url,
                lien,
                important,
                actif,
                created_at,
                updated_at
              `,
            )
            .eq("actif", true)
            .or(
              `establishment_id.eq.${establishmentId},establishment_id.is.null`,
            )
            .order("important", {
              ascending: false,
            })
            .order("date_publication", {
              ascending: false,
            })

        if (supabaseError) {
          throw supabaseError
        }

        if (!actif) {
          return
        }

        if (data && data.length > 0) {
          setNouveautes(data as Nouveaute[])
        } else {
          setNouveautes(nouveautesSecours)
        }
      } catch (err) {
        console.error(
          "Erreur chargement nouveautés :",
          err,
        )

        if (!actif) {
          return
        }

        setError(
          "Impossible de charger les nouveautés depuis la base de données. Les informations générales sont affichées.",
        )

        setNouveautes(nouveautesSecours)
      } finally {
        if (actif) {
          setLoading(false)
        }
      }
    }

    chargerNouveautes()

    return () => {
      actif = false
    }
  }, [establishmentId])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const nouveautesFiltrees = useMemo(() => {
    const terme = recherche
      .trim()
      .toLowerCase()

    return nouveautes.filter((item) => {
      const correspondCategorie =
        categorieActive === "Toutes" ||
        item.categorie === categorieActive

      const texteRecherche = [
        item.titre,
        item.description,
        item.contenu,
        item.categorie,
        item.version,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      const correspondRecherche =
        !terme ||
        texteRecherche.includes(terme)

      return (
        correspondCategorie &&
        correspondRecherche
      )
    })
  }, [
    nouveautes,
    recherche,
    categorieActive,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const nombreTotal = nouveautes.length

  const nombreImportantes = nouveautes.filter(
    (item) => item.important,
  ).length

  const nombreNouveautes = nouveautes.filter(
    (item) => item.categorie === "Nouveauté",
  ).length

  const nombreAmeliorations = nouveautes.filter(
    (item) => item.categorie === "Amélioration",
  ).length

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          EN-TÊTE
      ====================================================== */}

      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.headerEyebrow}>
              JM GESTION
            </div>

            <h1 style={styles.headerTitle}>
              ✨ Nouveautés
            </h1>

            <p style={styles.headerSubtitle}>
              Découvrez les nouvelles fonctionnalités,
              améliorations et informations de votre
              plateforme.
            </p>
          </div>
        </div>

        <div style={styles.headerIcon}>
          ✨
        </div>
      </div>

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="📰"
          label="Total"
          value={String(nombreTotal)}
          description="publications disponibles"
        />

        <StatCard
          icon="⭐"
          label="Important"
          value={String(nombreImportantes)}
          description="informations importantes"
        />

        <StatCard
          icon="✨"
          label="Nouveautés"
          value={String(nombreNouveautes)}
          description="nouvelles fonctionnalités"
        />

        <StatCard
          icon="🚀"
          label="Améliorations"
          value={String(nombreAmeliorations)}
          description="évolutions de la plateforme"
        />
      </div>

      {/* ======================================================
          RECHERCHE + FILTRES
      ====================================================== */}

      <div style={styles.toolbar}>
        <div style={styles.searchBox}>
          <span style={styles.searchIcon}>
            🔎
          </span>

          <input
            value={recherche}
            onChange={(event) =>
              setRecherche(event.target.value)
            }
            placeholder="Rechercher une nouveauté..."
            style={styles.searchInput}
          />

          {recherche && (
            <button
              type="button"
              onClick={() => setRecherche("")}
              style={styles.clearSearch}
            >
              ×
            </button>
          )}
        </div>

        <div style={styles.categoryList}>
          {categories.map((categorie) => (
            <button
              key={categorie}
              type="button"
              onClick={() =>
                setCategorieActive(categorie)
              }
              style={{
                ...styles.categoryButton,
                ...(categorieActive === categorie
                  ? styles.categoryButtonActive
                  : {}),
              }}
            >
              {categorie}
            </button>
          ))}
        </div>
      </div>

      {/* ======================================================
          MESSAGE ERREUR / INFORMATION
      ====================================================== */}

      {error && (
        <div style={styles.infoMessage}>
          <span style={styles.infoMessageIcon}>
            ℹ️
          </span>

          <div>
            <strong>Information</strong>

            <p style={styles.infoMessageText}>
              {error}
            </p>
          </div>
        </div>
      )}

      {/* ======================================================
          CHARGEMENT
      ====================================================== */}

      {loading ? (
        <Loading />
      ) : nouveautesFiltrees.length === 0 ? (
        <EmptyState
          recherche={recherche}
          categorie={categorieActive}
          onReset={() => {
            setRecherche("")
            setCategorieActive("Toutes")
          }}
        />
      ) : (
        <div style={styles.contentGrid}>
          {nouveautesFiltrees.map((item) => (
            <NouveauteCard
              key={item.id}
              nouveaute={item}
              onOpen={() => setSelection(item)}
            />
          ))}
        </div>
      )}

      {/* ======================================================
          MODAL DÉTAIL
      ====================================================== */}

      {selection && (
        <DetailModal
          nouveaute={selection}
          onClose={() => setSelection(null)}
        />
      )}
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div style={styles.statDescription}>
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CARTE NOUVEAUTÉ
// ============================================================

function NouveauteCard({
  nouveaute,
  onOpen,
}: {
  nouveaute: Nouveaute
  onOpen: () => void
}) {
  return (
    <article
      style={{
        ...styles.newsCard,
        ...(nouveaute.important
          ? styles.newsCardImportant
          : {}),
      }}
    >
      {/* Image ou icône */}

      {nouveaute.image_url ? (
        <div style={styles.newsImageContainer}>
          <img
            src={nouveaute.image_url}
            alt={nouveaute.titre}
            style={styles.newsImage}
          />
        </div>
      ) : (
        <div style={styles.newsIconContainer}>
          <span style={styles.newsIcon}>
            {getCategorieIcon(
              nouveaute.categorie,
            )}
          </span>
        </div>
      )}

      <div style={styles.newsBody}>
        <div style={styles.newsTop}>
          <div
            style={{
              ...styles.categoryBadge,
              ...getCategorieStyle(
                nouveaute.categorie,
              ),
            }}
          >
            {getCategorieIcon(
              nouveaute.categorie,
            )}{" "}
            {nouveaute.categorie ||
              "Information"}
          </div>

          {nouveaute.important && (
            <span style={styles.importantBadge}>
              ⭐ Important
            </span>
          )}
        </div>

        <h2 style={styles.newsTitle}>
          {nouveaute.titre}
        </h2>

        {nouveaute.description && (
          <p style={styles.newsDescription}>
            {nouveaute.description}
          </p>
        )}

        <div style={styles.newsMeta}>
          <span>
            📅{" "}
            {formatDateCourte(
              nouveaute.date_publication,
            )}
          </span>

          {nouveaute.version && (
            <span>
              🏷️ v{nouveaute.version}
            </span>
          )}
        </div>

        <div style={styles.newsFooter}>
          <button
            type="button"
            onClick={onOpen}
            style={styles.readButton}
          >
            Lire la suite →
          </button>

          {nouveaute.lien && (
            <a
              href={nouveaute.lien}
              target="_blank"
              rel="noreferrer"
              style={styles.linkButton}
            >
              🔗 Ouvrir le lien
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

// ============================================================
// MODAL DÉTAIL
// ============================================================

function DetailModal({
  nouveaute,
  onClose,
}: {
  nouveaute: Nouveaute
  onClose: () => void
}) {
  return (
    <div
      style={styles.modalOverlay}
      onMouseDown={onClose}
    >
      <div
        style={styles.modal}
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <div style={styles.modalHeader}>
          <div>
            <div
              style={{
                ...styles.categoryBadge,
                ...getCategorieStyle(
                  nouveaute.categorie,
                ),
              }}
            >
              {getCategorieIcon(
                nouveaute.categorie,
              )}{" "}
              {nouveaute.categorie ||
                "Information"}
            </div>

            <h2 style={styles.modalTitle}>
              {nouveaute.titre}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>

        {nouveaute.important && (
          <div style={styles.importantMessage}>
            ⭐ Cette information est marquée
            comme importante.
          </div>
        )}

        <div style={styles.modalMeta}>
          <span>
            📅 Publié le{" "}
            {formatDate(
              nouveaute.date_publication,
            )}
          </span>

          {nouveaute.version && (
            <span>
              🏷️ Version {nouveaute.version}
            </span>
          )}
        </div>

        {nouveaute.description && (
          <p style={styles.modalDescription}>
            {nouveaute.description}
          </p>
        )}

        <div style={styles.modalContent}>
          {nouveaute.contenu ||
            "Aucun contenu détaillé disponible pour cette publication."}
        </div>

        {nouveaute.lien && (
          <div style={styles.modalLinkContainer}>
            <a
              href={nouveaute.lien}
              target="_blank"
              rel="noreferrer"
              style={styles.modalLink}
            >
              🔗 Ouvrir la ressource
            </a>
          </div>
        )}

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={onClose}
            style={styles.closeModalButton}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CHARGEMENT
// ============================================================

function Loading() {
  return (
    <div style={styles.loadingContainer}>
      <div style={styles.loadingSpinner}>
        ⟳
      </div>

      <h3 style={styles.loadingTitle}>
        Chargement des nouveautés...
      </h3>

      <p style={styles.loadingText}>
        Nous récupérons les dernières informations
        de JM GESTION.
      </p>
    </div>
  )
}

// ============================================================
// ÉTAT VIDE
// ============================================================

function EmptyState({
  recherche,
  categorie,
  onReset,
}: {
  recherche: string
  categorie: string
  onReset: () => void
}) {
  return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>
        🔎
      </div>

      <h2 style={styles.emptyTitle}>
        Aucune nouveauté trouvée
      </h2>

      <p style={styles.emptyText}>
        {recherche
          ? `Aucun résultat pour « ${recherche} ».`
          : `Aucune publication dans la catégorie « ${categorie} ».`}
      </p>

      <button
        type="button"
        onClick={onReset}
        style={styles.resetButton}
      >
        Réinitialiser les filtres
      </button>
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
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    padding: "26px",
    marginBottom: "22px",
    borderRadius: "22px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
    color: "#ffffff",
    boxShadow:
      "0 14px 35px rgba(15, 23, 42, 0.18)",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
    minWidth: 0,
  },

  backButton: {
    border: "1px solid rgba(255,255,255,0.25)",
    background: "rgba(255,255,255,0.12)",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  headerEyebrow: {
    fontSize: "12px",
    fontWeight: 800,
    letterSpacing: "1.8px",
    opacity: 0.7,
    marginBottom: "5px",
  },

  headerTitle: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
  },

  headerSubtitle: {
    margin: "8px 0 0",
    maxWidth: "720px",
    color: "rgba(255,255,255,0.78)",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  headerIcon: {
    width: "72px",
    height: "72px",
    borderRadius: "20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(255,255,255,0.12)",
    fontSize: "34px",
    flexShrink: 0,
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
    gap: "14px",
    padding: "18px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.06)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "22px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statLabel: {
    fontSize: "12px",
    color: "#64748b",
    fontWeight: 700,
  },

  statValue: {
    marginTop: "2px",
    fontSize: "25px",
    fontWeight: 900,
    color: "#0f172a",
  },

  statDescription: {
    marginTop: "2px",
    fontSize: "11px",
    color: "#94a3b8",
  },

  toolbar: {
    padding: "18px",
    background: "#ffffff",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    marginBottom: "20px",
    boxShadow:
      "0 6px 20px rgba(15, 23, 42, 0.05)",
  },

  searchBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minHeight: "48px",
    padding: "0 14px",
    border: "1px solid #cbd5e1",
    borderRadius: "13px",
    background: "#f8fafc",
    boxSizing: "border-box",
  },

  searchIcon: {
    fontSize: "17px",
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    background: "transparent",
    fontSize: "14px",
    color: "#0f172a",
  },

  clearSearch: {
    border: "none",
    background: "transparent",
    color: "#64748b",
    fontSize: "22px",
    cursor: "pointer",
    lineHeight: 1,
  },

  categoryList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "14px",
  },

  categoryButton: {
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    color: "#475569",
    padding: "8px 13px",
    borderRadius: "999px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 700,
  },

  categoryButtonActive: {
    background: "#1d4ed8",
    color: "#ffffff",
    borderColor: "#1d4ed8",
  },

  infoMessage: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e3a8a",
  },

  infoMessageIcon: {
    fontSize: "20px",
  },

  infoMessageText: {
    margin: "4px 0 0",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  contentGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "18px",
  },

  newsCard: {
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.06)",
    transition:
      "transform 0.2s ease, box-shadow 0.2s ease",
  },

  newsCardImportant: {
    border:
      "1px solid rgba(245, 158, 11, 0.55)",
    boxShadow:
      "0 10px 28px rgba(245, 158, 11, 0.10)",
  },

  newsImageContainer: {
    width: "100%",
    height: "190px",
    overflow: "hidden",
    background: "#f1f5f9",
  },

  newsImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },

  newsIconContainer: {
    height: "145px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
  },

  newsIcon: {
    width: "78px",
    height: "78px",
    borderRadius: "24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#ffffff",
    fontSize: "36px",
    boxShadow:
      "0 8px 20px rgba(30, 64, 175, 0.12)",
  },

  newsBody: {
    padding: "20px",
  },

  newsTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    flexWrap: "wrap",
  },

  categoryBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 800,
  },

  badgeBlue: {
    background: "#dbeafe",
    color: "#1d4ed8",
  },

  badgeGreen: {
    background: "#dcfce7",
    color: "#15803d",
  },

  badgeOrange: {
    background: "#ffedd5",
    color: "#c2410c",
  },

  badgeRed: {
    background: "#fee2e2",
    color: "#b91c1c",
  },

  badgePurple: {
    background: "#f3e8ff",
    color: "#7e22ce",
  },

  badgeGray: {
    background: "#f1f5f9",
    color: "#475569",
  },

  importantBadge: {
    fontSize: "11px",
    fontWeight: 800,
    color: "#b45309",
    background: "#fef3c7",
    padding: "6px 9px",
    borderRadius: "999px",
  },

  newsTitle: {
    margin: "14px 0 8px",
    color: "#0f172a",
    fontSize: "20px",
    lineHeight: 1.3,
  },

  newsDescription: {
    margin: 0,
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  newsMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    marginTop: "15px",
    color: "#94a3b8",
    fontSize: "11px",
    fontWeight: 700,
  },

  newsFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "18px",
    paddingTop: "15px",
    borderTop: "1px solid #f1f5f9",
  },

  readButton: {
    border: "none",
    background: "#1d4ed8",
    color: "#ffffff",
    padding: "10px 15px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "12px",
  },

  linkButton: {
    color: "#1d4ed8",
    textDecoration: "none",
    fontSize: "12px",
    fontWeight: 800,
  },

  loadingContainer: {
    minHeight: "300px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    background: "#ffffff",
    borderRadius: "20px",
    border: "1px solid #e2e8f0",
  },

  loadingSpinner: {
    fontSize: "36px",
    animation: "spin 1s linear infinite",
  },

  loadingTitle: {
    margin: "14px 0 5px",
    color: "#0f172a",
  },

  loadingText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },

  emptyState: {
    padding: "70px 20px",
    textAlign: "center",
    background: "#ffffff",
    borderRadius: "20px",
    border: "1px solid #e2e8f0",
  },

  emptyIcon: {
    fontSize: "46px",
    marginBottom: "12px",
  },

  emptyTitle: {
    margin: 0,
    color: "#0f172a",
  },

  emptyText: {
    margin: "8px auto 20px",
    maxWidth: "500px",
    color: "#64748b",
    fontSize: "14px",
  },

  resetButton: {
    border: "none",
    background: "#1d4ed8",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    background: "rgba(15, 23, 42, 0.62)",
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "760px",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "22px",
    boxShadow:
      "0 30px 80px rgba(15, 23, 42, 0.30)",
    padding: "24px",
    boxSizing: "border-box",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "20px",
  },

  modalTitle: {
    margin: "12px 0 0",
    color: "#0f172a",
    fontSize: "26px",
    lineHeight: 1.3,
  },

  closeButton: {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    color: "#475569",
    cursor: "pointer",
    fontSize: "25px",
    lineHeight: 1,
    flexShrink: 0,
  },

  importantMessage: {
    marginTop: "18px",
    padding: "12px 14px",
    borderRadius: "12px",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    color: "#92400e",
    fontSize: "13px",
    fontWeight: 700,
  },

  modalMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "14px",
    marginTop: "18px",
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  modalDescription: {
    margin: "20px 0 0",
    padding: "15px",
    borderRadius: "13px",
    background: "#f8fafc",
    color: "#334155",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  modalContent: {
    marginTop: "20px",
    color: "#334155",
    fontSize: "14px",
    lineHeight: 1.8,
    whiteSpace: "pre-wrap",
  },

  modalLinkContainer: {
    marginTop: "20px",
  },

  modalLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    color: "#1d4ed8",
    textDecoration: "none",
    fontWeight: 800,
    fontSize: "13px",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: "24px",
    paddingTop: "18px",
    borderTop: "1px solid #e2e8f0",
  },

  closeModalButton: {
    border: "none",
    background: "#0f172a",
    color: "#ffffff",
    padding: "11px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 800,
  },
}

// ============================================================
// ANIMATION GLOBALE
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-nouveautes-animation",
  )
) {
  const style = document.createElement("style")

  style.id = "jm-nouveautes-animation"

  style.textContent = `
    @keyframes spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    @media (max-width: 1000px) {
      .jm-nouveautes-page {
        padding: 16px;
      }
    }
  `

  document.head.appendChild(style)
}