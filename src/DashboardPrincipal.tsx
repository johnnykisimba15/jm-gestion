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

type DashboardPrincipalProps = {
  establishmentId: string
  onBack: () => void
}

type StatCard = {
  icon: string
  title: string
  value: string
  description: string
  accent: string
}

type Activite = {
  id: string
  type: string
  titre: string
  description: string
  date: string
  icon: string
}

type PresenceStats = {
  total: number
  presents: number
  absents: number
  retards: number
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DashboardPrincipal({
  establishmentId,
  onBack,
}: DashboardPrincipalProps) {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [nomEtablissement, setNomEtablissement] =
    useState("Mon établissement scolaire")

  const [totalEleves, setTotalEleves] = useState(0)
  const [totalEnseignants, setTotalEnseignants] = useState(0)
  const [totalParents, setTotalParents] = useState(0)
  const [totalClasses, setTotalClasses] = useState(0)

  const [totalFrais, setTotalFrais] = useState(0)
  const [totalPaiements, setTotalPaiements] = useState(0)

  const [presenceStats, setPresenceStats] =
    useState<PresenceStats>({
      total: 0,
      presents: 0,
      absents: 0,
      retards: 0,
    })

  const [activites, setActivites] = useState<Activite[]>([])

  const [error, setError] = useState("")

  // ==========================================================
  // UTILITAIRE — FORMAT NOMBRE
  // ==========================================================

  const formatNumber = useCallback((value: number) => {
    return new Intl.NumberFormat("fr-FR").format(value)
  }, [])

  // ==========================================================
  // UTILITAIRE — FORMAT MONNAIE
  // ==========================================================

  const formatMoney = useCallback((value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 0,
    }).format(value)
  }, [])

  // ==========================================================
  // UTILITAIRE — DATE
  // ==========================================================

  const formatDate = useCallback((date: string) => {
    if (!date) return "-"

    const parsed = new Date(date)

    if (Number.isNaN(parsed.getTime())) {
      return "-"
    }

    return parsed.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  }, [])

  // ==========================================================
  // CHARGEMENT ETABLISSEMENT
  // ==========================================================

  const loadEstablishment = useCallback(async () => {
    const { data, error: establishmentError } = await supabase
      .from("etablissements")
      .select("*")
      .eq("id", establishmentId)
      .maybeSingle()

    if (establishmentError) {
      console.warn(
        "Impossible de charger l'établissement :",
        establishmentError.message
      )
      return
    }

    if (data) {
      setNomEtablissement(
        data.nom_etablissement ||
          data.nom ||
          "Mon établissement scolaire"
      )
    }
  }, [establishmentId])

  // ==========================================================
  // COMPTEUR GENERIQUE
  // ==========================================================

  const countRows = useCallback(
    async (table: string) => {
      const result = await supabase
        .from(table)
        .select("*", {
          count: "exact",
          head: true,
        })
        .eq("establishment_id", establishmentId)

      if (result.error) {
        console.warn(
          `Erreur ${table}:`,
          result.error.message
        )

        return 0
      }

      return result.count || 0
    },
    [establishmentId]
  )

  // ==========================================================
  // CHARGER STATISTIQUES PRINCIPALES
  // ==========================================================

  const loadMainStats = useCallback(async () => {
    const [
      eleves,
      enseignants,
      parents,
      classes,
    ] = await Promise.all([
      countRows("eleves"),
      countRows("enseignants"),
      countRows("parents"),
      countRows("classes"),
    ])

    setTotalEleves(eleves)
    setTotalEnseignants(enseignants)
    setTotalParents(parents)
    setTotalClasses(classes)
  }, [countRows])

  // ==========================================================
  // CHARGER FRAIS SCOLAIRES
  // ==========================================================

  const loadFinancialStats = useCallback(async () => {
    let fraisTotal = 0
    let paiementsTotal = 0

    const fraisResponse = await supabase
      .from("frais_scolaires")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (!fraisResponse.error && fraisResponse.data) {
      fraisTotal = fraisResponse.data.reduce(
        (total: number, item: Record<string, unknown>) => {
          const montant =
            Number(item.montant) ||
            Number(item.montant_total) ||
            Number(item.total) ||
            0

          return total + montant
        },
        0
      )
    }

    const paiementsResponse = await supabase
      .from("paiements_scolaires")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (
      !paiementsResponse.error &&
      paiementsResponse.data
    ) {
      paiementsTotal = paiementsResponse.data.reduce(
        (total: number, item: Record<string, unknown>) => {
          const montant =
            Number(item.montant) ||
            Number(item.montant_paye) ||
            Number(item.montant_total) ||
            0

          return total + montant
        },
        0
      )
    }

    setTotalFrais(fraisTotal)
    setTotalPaiements(paiementsTotal)
  }, [establishmentId])

  // ==========================================================
  // CHARGER PRESENCES
  // ==========================================================

  const loadPresenceStats = useCallback(async () => {
    const response = await supabase
      .from("presences")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (response.error || !response.data) {
      setPresenceStats({
        total: 0,
        presents: 0,
        absents: 0,
        retards: 0,
      })

      return
    }

    let presents = 0
    let absents = 0
    let retards = 0

    response.data.forEach(
      (item: Record<string, unknown>) => {
        const statut = String(
          item.statut ||
            item.status ||
            ""
        ).toLowerCase()

        if (
          statut.includes("présent") ||
          statut.includes("present")
        ) {
          presents++
        } else if (
          statut.includes("absent")
        ) {
          absents++
        } else if (
          statut.includes("retard")
        ) {
          retards++
        }
      }
    )

    setPresenceStats({
      total: response.data.length,
      presents,
      absents,
      retards,
    })
  }, [establishmentId])

  // ==========================================================
  // CHARGER ACTIVITES
  // ==========================================================

  const loadActivities = useCallback(async () => {
    const result = await supabase
      .from("journal_activites")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("created_at", {
        ascending: false,
      })
      .limit(8)

    if (result.error || !result.data) {
      // Si le journal n'existe pas encore,
      // on affiche simplement les activités de démonstration.
      setActivites([])
      return
    }

    const mapped: Activite[] = result.data.map(
      (item: Record<string, unknown>) => ({
        id: String(
          item.id || Math.random()
        ),
        type: String(
          item.type ||
            item.action ||
            "Activité"
        ),
        titre: String(
          item.titre ||
            item.action ||
            "Nouvelle activité"
        ),
        description: String(
          item.description ||
            item.details ||
            ""
        ),
        date: String(
          item.created_at ||
            item.date ||
            ""
        ),
        icon: getActivityIcon(
          String(
            item.type ||
              item.action ||
              ""
          )
        ),
      })
    )

    setActivites(mapped)
  }, [establishmentId])

  // ==========================================================
  // CHARGEMENT COMPLET
  // ==========================================================

  const loadDashboard = useCallback(
    async (showRefresh = false) => {
      try {
        if (showRefresh) {
          setRefreshing(true)
        } else {
          setLoading(true)
        }

        setError("")

        await Promise.all([
          loadEstablishment(),
          loadMainStats(),
          loadFinancialStats(),
          loadPresenceStats(),
          loadActivities(),
        ])
      } catch (err) {
        console.error(err)

        setError(
          "Une erreur est survenue pendant le chargement du tableau de bord."
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [
      loadEstablishment,
      loadMainStats,
      loadFinancialStats,
      loadPresenceStats,
      loadActivities,
    ]
  )

  // ==========================================================
  // INITIALISATION
  // ==========================================================

  useEffect(() => {
    if (!establishmentId) {
      setError(
        "Identifiant de l'établissement manquant."
      )
      setLoading(false)
      return
    }

    loadDashboard()
  }, [establishmentId, loadDashboard])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const presencePercentage = useMemo(() => {
    if (!presenceStats.total) return 0

    return Math.round(
      (presenceStats.presents /
        presenceStats.total) *
        100
    )
  }, [presenceStats])

  const resteAPayer = useMemo(() => {
    return Math.max(
      totalFrais - totalPaiements,
      0
    )
  }, [totalFrais, totalPaiements])

  const stats: StatCard[] = useMemo(
    () => [
      {
        icon: "🎒",
        title: "Élèves",
        value: formatNumber(totalEleves),
        description: "Élèves enregistrés",
        accent: "#2563eb",
      },
      {
        icon: "👨‍🏫",
        title: "Enseignants",
        value: formatNumber(totalEnseignants),
        description: "Enseignants actifs",
        accent: "#7c3aed",
      },
      {
        icon: "👥",
        title: "Parents",
        value: formatNumber(totalParents),
        description: "Parents enregistrés",
        accent: "#0891b2",
      },
      {
        icon: "🏫",
        title: "Classes",
        value: formatNumber(totalClasses),
        description: "Classes disponibles",
        accent: "#059669",
      },
      {
        icon: "💰",
        title: "Frais scolaires",
        value: formatMoney(totalFrais),
        description: "Montant total enregistré",
        accent: "#d97706",
      },
      {
        icon: "💳",
        title: "Paiements",
        value: formatMoney(totalPaiements),
        description: "Montant déjà encaissé",
        accent: "#16a34a",
      },
      {
        icon: "📌",
        title: "Reste à payer",
        value: formatMoney(resteAPayer),
        description: "Montant restant",
        accent: "#dc2626",
      },
      {
        icon: "📅",
        title: "Présence",
        value: `${presencePercentage}%`,
        description: "Taux de présence",
        accent: "#0f766e",
      },
    ],
    [
      totalEleves,
      totalEnseignants,
      totalParents,
      totalClasses,
      totalFrais,
      totalPaiements,
      resteAPayer,
      presencePercentage,
      formatNumber,
      formatMoney,
    ]
  )

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>📊</div>

          <h2 style={styles.loadingTitle}>
            Chargement du tableau de bord
          </h2>

          <p style={styles.loadingText}>
            Récupération des données de votre
            établissement...
          </p>

          <div style={styles.loader} />
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      <style>{globalStyles}</style>

      {/* =====================================================
          EN-TETE
      ====================================================== */}

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>
              Gestion scolaire
              <span>›</span>
              Dashboard principal
            </div>

            <h1 style={styles.title}>
              📈 Dashboard principal
            </h1>

            <p style={styles.subtitle}>
              Vue générale de{" "}
              <strong>
                {nomEtablissement}
              </strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
          style={{
            ...styles.refreshButton,
            opacity: refreshing ? 0.65 : 1,
          }}
        >
          {refreshing ? "⟳ Actualisation..." : "🔄 Actualiser"}
        </button>
      </header>

      {/* =====================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>
          <div>
            <strong>Attention</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* =====================================================
          BIENVENUE
      ====================================================== */}

      <section style={styles.welcomeCard}>
        <div style={styles.welcomeIcon}>
          🎓
        </div>

        <div style={styles.welcomeContent}>
          <span style={styles.welcomeSmall}>
            TABLEAU DE BORD
          </span>

          <h2 style={styles.welcomeTitle}>
            Bienvenue dans votre espace de
            gestion scolaire
          </h2>

          <p style={styles.welcomeText}>
            Suivez rapidement les élèves,
            enseignants, classes, finances et
            présences de votre établissement.
          </p>
        </div>

        <div style={styles.welcomeDate}>
          <span>Aujourd'hui</span>
          <strong>
            {new Date().toLocaleDateString(
              "fr-FR",
              {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              }
            )}
          </strong>
        </div>
      </section>

      {/* =====================================================
          CARTES STATISTIQUES
      ====================================================== */}

      <section>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              📊 Vue d'ensemble
            </h2>

            <p style={styles.sectionSubtitle}>
              Les principales statistiques de
              votre établissement
            </p>
          </div>
        </div>

        <div style={styles.statsGrid}>
          {stats.map((stat) => (
            <div
              key={stat.title}
              style={{
                ...styles.statCard,
                borderTopColor:
                  stat.accent,
              }}
            >
              <div
                style={{
                  ...styles.statIcon,
                  backgroundColor: `${stat.accent}15`,
                }}
              >
                {stat.icon}
              </div>

              <div style={styles.statBody}>
                <span style={styles.statTitle}>
                  {stat.title}
                </span>

                <strong style={styles.statValue}>
                  {stat.value}
                </strong>

                <span style={styles.statDescription}>
                  {stat.description}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================
          PARTIE BASSE
      ====================================================== */}

      <div style={styles.bottomGrid}>
        {/* ===================================================
            PRESENCES
        ==================================================== */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                📅 Présences
              </h2>

              <p style={styles.panelSubtitle}>
                Situation des présences enregistrées
              </p>
            </div>

            <div style={styles.panelIcon}>
              📊
            </div>
          </div>

          <div style={styles.presenceMain}>
            <div
              style={styles.presenceCircle}
            >
              <strong>
                {presencePercentage}%
              </strong>

              <span>
                Présence
              </span>
            </div>

            <div style={styles.presenceLegend}>
              <PresenceLine
                label="Présents"
                value={presenceStats.presents}
                total={presenceStats.total}
                icon="🟢"
              />

              <PresenceLine
                label="Absents"
                value={presenceStats.absents}
                total={presenceStats.total}
                icon="🔴"
              />

              <PresenceLine
                label="Retards"
                value={presenceStats.retards}
                total={presenceStats.total}
                icon="🟠"
              />
            </div>
          </div>
        </section>

        {/* ===================================================
            FINANCES
        ==================================================== */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                💰 Situation financière
              </h2>

              <p style={styles.panelSubtitle}>
                Frais et paiements scolaires
              </p>
            </div>

            <div style={styles.panelIcon}>
              💵
            </div>
          </div>

          <div style={styles.financeList}>
            <FinanceLine
              label="Total des frais"
              value={formatMoney(totalFrais)}
              icon="💰"
            />

            <FinanceLine
              label="Total payé"
              value={formatMoney(totalPaiements)}
              icon="💳"
            />

            <FinanceLine
              label="Reste à payer"
              value={formatMoney(resteAPayer)}
              icon="📌"
              danger
            />
          </div>

          <div style={styles.financeProgress}>
            <div style={styles.financeProgressTop}>
              <span>
                Taux de paiement
              </span>

              <strong>
                {totalFrais > 0
                  ? Math.round(
                      (totalPaiements /
                        totalFrais) *
                        100
                    )
                  : 0}
                %
              </strong>
            </div>

            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressBar,
                  width: `${
                    totalFrais > 0
                      ? Math.min(
                          (totalPaiements /
                            totalFrais) *
                            100,
                          100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* =====================================================
          ACTIVITES RECENTES
      ====================================================== */}

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>
              🕐 Activités récentes
            </h2>

            <p style={styles.panelSubtitle}>
              Les dernières opérations effectuées
              dans votre établissement
            </p>
          </div>

          <span style={styles.activityCount}>
            {activites.length} activité
            {activites.length > 1 ? "s" : ""}
          </span>
        </div>

        {activites.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              🕐
            </div>

            <h3>
              Aucune activité récente
            </h3>

            <p>
              Les nouvelles activités apparaîtront
              automatiquement ici.
            </p>
          </div>
        ) : (
          <div style={styles.activitiesList}>
            {activites.map((activity) => (
              <div
                key={activity.id}
                style={styles.activityItem}
              >
                <div style={styles.activityIcon}>
                  {activity.icon}
                </div>

                <div style={styles.activityContent}>
                  <strong>
                    {activity.titre}
                  </strong>

                  <span>
                    {activity.description}
                  </span>
                </div>

                <time style={styles.activityDate}>
                  {formatDate(activity.date)}
                </time>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =====================================================
          INDICATEURS RAPIDES
      ====================================================== */}

      <section style={styles.quickGrid}>
        <QuickCard
          icon="🎒"
          title="Élèves"
          value={formatNumber(totalEleves)}
          text="élèves enregistrés"
        />

        <QuickCard
          icon="👨‍🏫"
          title="Enseignants"
          value={formatNumber(totalEnseignants)}
          text="enseignants"
        />

        <QuickCard
          icon="🏫"
          title="Classes"
          value={formatNumber(totalClasses)}
          text="classes"
        />

        <QuickCard
          icon="👥"
          title="Parents"
          value={formatNumber(totalParents)}
          text="parents"
        />
      </section>

      {/* =====================================================
          PIED
      ====================================================== */}

      <footer style={styles.footer}>
        <span>
          JM GESTION
        </span>

        <span>
          •
        </span>

        <span>
          Dashboard principal
        </span>

        <span>
          •
        </span>

        <span>
          Données synchronisées avec Supabase
        </span>
      </footer>
    </div>
  )
}

// ============================================================
// LIGNE PRESENCE
// ============================================================

function PresenceLine({
  label,
  value,
  total,
  icon,
}: {
  label: string
  value: number
  total: number
  icon: string
}) {
  const percentage =
    total > 0
      ? Math.round((value / total) * 100)
      : 0

  return (
    <div style={styles.presenceLine}>
      <div style={styles.presenceLineTop}>
        <span>
          {icon} {label}
        </span>

        <strong>
          {value}
        </strong>
      </div>

      <div style={styles.smallProgressTrack}>
        <div
          style={{
            ...styles.smallProgressBar,
            width: `${percentage}%`,
          }}
        />
      </div>
    </div>
  )
}

// ============================================================
// LIGNE FINANCE
// ============================================================

function FinanceLine({
  label,
  value,
  icon,
  danger = false,
}: {
  label: string
  value: string
  icon: string
  danger?: boolean
}) {
  return (
    <div style={styles.financeLine}>
      <div style={styles.financeLabel}>
        <span style={styles.financeIcon}>
          {icon}
        </span>

        <span>
          {label}
        </span>
      </div>

      <strong
        style={{
          ...styles.financeValue,
          ...(danger
            ? styles.financeDanger
            : {}),
        }}
      >
        {value}
      </strong>
    </div>
  )
}

// ============================================================
// QUICK CARD
// ============================================================

function QuickCard({
  icon,
  title,
  value,
  text,
}: {
  icon: string
  title: string
  value: string
  text: string
}) {
  return (
    <div style={styles.quickCard}>
      <div style={styles.quickIcon}>
        {icon}
      </div>

      <div>
        <span style={styles.quickTitle}>
          {title}
        </span>

        <strong style={styles.quickValue}>
          {value}
        </strong>

        <span style={styles.quickText}>
          {text}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// ICONES ACTIVITES
// ============================================================

function getActivityIcon(type: string) {
  const value = type.toLowerCase()

  if (
    value.includes("élève") ||
    value.includes("eleve")
  ) {
    return "🎒"
  }

  if (
    value.includes("enseign")
  ) {
    return "👨‍🏫"
  }

  if (
    value.includes("parent")
  ) {
    return "👥"
  }

  if (
    value.includes("paiement") ||
    value.includes("finance")
  ) {
    return "💳"
  }

  if (
    value.includes("note") ||
    value.includes("evaluation")
  ) {
    return "📝"
  }

  if (
    value.includes("presence") ||
    value.includes("présence")
  ) {
    return "📅"
  }

  if (
    value.includes("classe")
  ) {
    return "🏫"
  }

  if (
    value.includes("stock")
  ) {
    return "📦"
  }

  return "📌"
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
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "28px",
    color: "#0f172a",
    boxSizing: "border-box",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    marginBottom: "26px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
  },

  backButton: {
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
  },

  breadcrumb: {
    color: "#64748b",
    fontSize: "13px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "6px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 850,
    letterSpacing: "-0.7px",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "15px",
  },

  refreshButton: {
    border: "none",
    background: "#0f172a",
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 750,
    fontSize: "14px",
    boxShadow:
      "0 8px 20px rgba(15, 23, 42, 0.14)",
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    padding: "14px 16px",
    borderRadius: "12px",
    marginBottom: "20px",
  },

  welcomeCard: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
    color: "#ffffff",
    borderRadius: "20px",
    padding: "25px",
    marginBottom: "28px",
    boxShadow:
      "0 18px 40px rgba(15, 23, 42, 0.14)",
  },

  welcomeIcon: {
    width: "64px",
    height: "64px",
    borderRadius: "16px",
    background:
      "rgba(255,255,255,0.10)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "31px",
    flexShrink: 0,
  },

  welcomeContent: {
    flex: 1,
  },

  welcomeSmall: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.5px",
    color: "#cbd5e1",
  },

  welcomeTitle: {
    margin: "6px 0",
    fontSize: "22px",
    fontWeight: 800,
  },

  welcomeText: {
    margin: 0,
    color: "#cbd5e1",
    lineHeight: 1.6,
    fontSize: "14px",
  },

  welcomeDate: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "5px",
    minWidth: "190px",
  },

  sectionHeader: {
    marginBottom: "16px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
    marginBottom: "28px",
  },

  statCard: {
    background: "#ffffff",
    borderRadius: "16px",
    padding: "18px",
    border: "1px solid #e2e8f0",
    borderTop: "4px solid",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
    flexShrink: 0,
  },

  statBody: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    minWidth: 0,
  },

  statTitle: {
    color: "#64748b",
    fontSize: "13px",
    fontWeight: 700,
  },

  statValue: {
    fontSize: "24px",
    fontWeight: 850,
    color: "#0f172a",
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: "11px",
  },

  bottomGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "20px",
    marginBottom: "20px",
  },

  panel: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.045)",
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "22px",
  },

  panelTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  panelSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  panelIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  presenceMain: {
    display: "flex",
    alignItems: "center",
    gap: "28px",
  },

  presenceCircle: {
    width: "125px",
    height: "125px",
    borderRadius: "50%",
    background:
      "conic-gradient(#16a34a 0deg, #16a34a 250deg, #e2e8f0 250deg)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    flexShrink: 0,
  },

  presenceLegend: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },

  presenceLine: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  presenceLineTop: {
    display: "flex",
    justifyContent: "space-between",
    color: "#475569",
    fontSize: "13px",
  },

  smallProgressTrack: {
    height: "6px",
    background: "#e2e8f0",
    borderRadius: "99px",
    overflow: "hidden",
  },

  smallProgressBar: {
    height: "100%",
    background: "#16a34a",
    borderRadius: "99px",
  },

  financeList: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  financeLine: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "13px 0",
    borderBottom: "1px solid #f1f5f9",
  },

  financeLabel: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "#475569",
    fontSize: "14px",
  },

  financeIcon: {
    width: "32px",
    height: "32px",
    borderRadius: "9px",
    background: "#f8fafc",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  financeValue: {
    color: "#0f172a",
    fontSize: "15px",
  },

  financeDanger: {
    color: "#dc2626",
  },

  financeProgress: {
    marginTop: "20px",
  },

  financeProgressTop: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "8px",
    fontSize: "13px",
    color: "#64748b",
  },

  progressTrack: {
    height: "9px",
    borderRadius: "99px",
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressBar: {
    height: "100%",
    background: "#16a34a",
    borderRadius: "99px",
    transition: "width 0.5s ease",
  },

  activityCount: {
    background: "#f1f5f9",
    color: "#475569",
    padding: "7px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
  },

  activitiesList: {
    display: "flex",
    flexDirection: "column",
  },

  activityItem: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "14px 0",
    borderBottom: "1px solid #f1f5f9",
  },

  activityIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#f8fafc",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  activityContent: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    flex: 1,
    minWidth: 0,
  },

  activityDate: {
    color: "#94a3b8",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  emptyState: {
    textAlign: "center",
    padding: "38px 20px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "8px",
  },

  quickGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
    marginBottom: "24px",
  },

  quickCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    padding: "16px",
  },

  quickIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  quickTitle: {
    display: "block",
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  quickValue: {
    display: "block",
    color: "#0f172a",
    fontSize: "20px",
    marginTop: "2px",
  },

  quickText: {
    display: "block",
    color: "#94a3b8",
    fontSize: "11px",
  },

  footer: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    padding: "20px 10px 5px",
    color: "#94a3b8",
    fontSize: "12px",
  },

  loadingCard: {
    width: "min(500px, 90%)",
    margin: "15vh auto",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "40px",
    textAlign: "center",
    border: "1px solid #e2e8f0",
    boxShadow:
      "0 20px 50px rgba(15, 23, 42, 0.08)",
  },

  loadingIcon: {
    fontSize: "48px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "22px",
  },

  loadingText: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  loader: {
    width: "35px",
    height: "35px",
    border: "4px solid #e2e8f0",
    borderTopColor: "#0f172a",
    borderRadius: "50%",
    margin: "20px auto 0",
    animation: "jmSpin 0.8s linear infinite",
  },
}

// ============================================================
// STYLES GLOBAUX
// ============================================================

const globalStyles = `
  * {
    box-sizing: border-box;
  }

  button {
    font-family: inherit;
  }

  button:hover {
    filter: brightness(0.97);
  }

  @keyframes jmSpin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 700px) {
    .dashboard-principal {
      padding: 16px;
    }
  }
`