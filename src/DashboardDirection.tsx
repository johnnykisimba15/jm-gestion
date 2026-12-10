import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

type DashboardDirectionProps = {
  establishmentId: string
  onBack: () => void
}

type DirectionStats = {
  eleves: number
  enseignants: number
  parents: number
  classes: number
  matieres: number
}

type PresenceStats = {
  total: number
  presents: number
  absents: number
  retards: number
}

type NoteStats = {
  total: number
  notes: number
  moyenne: number
}

type FinanceStats = {
  fraisCDF: number
  fraisUSD: number
  paiementsCDF: number
  paiementsUSD: number
}

type Activite = {
  id: string
  titre: string
  description: string
  date: string
  icon: string
}

type Indicateur = {
  titre: string
  valeur: string
  description: string
  icon: string
  niveau: "excellent" | "bon" | "attention"
}

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"

export default function DashboardDirection({
  establishmentId,
  onBack,
}: DashboardDirectionProps) {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const [nomEtablissement, setNomEtablissement] = useState(
    "Mon établissement scolaire"
  )

  const [stats, setStats] = useState<DirectionStats>({
    eleves: 0,
    enseignants: 0,
    parents: 0,
    classes: 0,
    matieres: 0,
  })

  const [presence, setPresence] = useState<PresenceStats>({
    total: 0,
    presents: 0,
    absents: 0,
    retards: 0,
  })

  const [notes, setNotes] = useState<NoteStats>({
    total: 0,
    notes: 0,
    moyenne: 0,
  })

  const [finances, setFinances] = useState<FinanceStats>({
    fraisCDF: 0,
    fraisUSD: 0,
    paiementsCDF: 0,
    paiementsUSD: 0,
  })

  const [activites, setActivites] = useState<Activite[]>([])
  const [dateActuelle, setDateActuelle] = useState(new Date())

  const formatNumber = useCallback((value: number) => {
    return new Intl.NumberFormat("fr-FR").format(value)
  }, [])

  const formatMoney = useCallback((value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(value)
  }, [])

  const formatDate = useCallback((value: string) => {
    if (!value) return "-"

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return "-"

    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  }, [])

  const loadEstablishment = useCallback(async () => {
    const { data, error } = await supabase
      .from("etablissements")
      .select("nom, nom_etablissement")
      .eq("id", establishmentId)
      .maybeSingle()

    if (error) {
      console.warn("Erreur établissement :", error.message)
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

  const countTable = useCallback(
    async (table: string) => {
      const { count, error } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("establishment_id", establishmentId)

      if (error) {
        console.warn(`Erreur table ${table} :`, error.message)
        return 0
      }

      return count || 0
    },
    [establishmentId]
  )

  const loadStats = useCallback(async () => {
    const [
      eleves,
      enseignants,
      parents,
      classes,
      matieres,
    ] = await Promise.all([
      countTable("eleves"),
      countTable("enseignants"),
      countTable("parents"),
      countTable("classes"),
      countTable("matieres"),
    ])

    setStats({
      eleves,
      enseignants,
      parents,
      classes,
      matieres,
    })
  }, [countTable])

  // Les frais et paiements sont totalisés séparément par devise.
  const loadFinances = useCallback(async () => {
    const [fraisResponse, paiementsResponse] = await Promise.all([
      supabase
        .from("frais_scolaires")
        .select("montant, devise")
        .eq("establishment_id", establishmentId),

      supabase
        .from("paiements_scolaires")
        .select("montant, devise")
        .eq("establishment_id", establishmentId),
    ])

    if (fraisResponse.error) {
      console.warn("Erreur frais scolaires :", fraisResponse.error.message)
    }

    if (paiementsResponse.error) {
      console.warn("Erreur paiements scolaires :", paiementsResponse.error.message)
    }

    let fraisCDF = 0
    let fraisUSD = 0
    let paiementsCDF = 0
    let paiementsUSD = 0

    ;(fraisResponse.data || []).forEach((item) => {
      const montant = Number(item.montant) || 0
      const devise = String(item.devise || "CDF").toUpperCase()

      if (devise === "USD") fraisUSD += montant
      else fraisCDF += montant
    })

    ;(paiementsResponse.data || []).forEach((item) => {
      const montant = Number(item.montant) || 0
      const devise = String(item.devise || "CDF").toUpperCase()

      if (devise === "USD") paiementsUSD += montant
      else paiementsCDF += montant
    })

    setFinances({
      fraisCDF,
      fraisUSD,
      paiementsCDF,
      paiementsUSD,
    })
  }, [establishmentId])

  // Présences du jour uniquement.
  const loadPresence = useCallback(async () => {
    const today = new Date()
    const dateDuJour = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-")

    const { data, error } = await supabase
      .from("presences")
      .select("statut, date_presence")
      .eq("establishment_id", establishmentId)
      .eq("date_presence", dateDuJour)

    if (error || !data) {
      console.warn("Erreur présences :", error?.message)

      setPresence({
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

    data.forEach((item) => {
      const statut = String(item.statut || "").toLowerCase()

      if (statut.includes("présent") || statut.includes("present")) {
        presents++
      } else if (statut.includes("absent")) {
        absents++
      } else if (statut.includes("retard")) {
        retards++
      }
    })

    setPresence({
      total: data.length,
      presents,
      absents,
      retards,
    })
  }, [establishmentId])

  const loadNotes = useCallback(async () => {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (error || !data) {
      console.warn("Erreur notes :", error?.message)

      setNotes({
        total: 0,
        notes: 0,
        moyenne: 0,
      })
      return
    }

    const valeurs: number[] = []

    data.forEach((item: Record<string, unknown>) => {
      const valeur =
        Number(item.note) ||
        Number(item.valeur) ||
        Number(item.moyenne) ||
        0

      if (valeur > 0) valeurs.push(valeur)
    })

    const moyenne =
      valeurs.length > 0
        ? valeurs.reduce((total, value) => total + value, 0) /
          valeurs.length
        : 0

    setNotes({
      total: data.length,
      notes: valeurs.length,
      moyenne,
    })
  }, [establishmentId])

  const loadActivities = useCallback(async () => {
    const { data, error } = await supabase
      .from("journal_activites")
      .select("id, module, action, description, created_at")
      .eq("establishment_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(8)

    if (error || !data) {
      console.warn("Erreur journal activités :", error?.message)
      setActivites([])
      return
    }

    setActivites(
      data.map((item) => ({
        id: String(item.id),
        titre: String(item.action || item.module || "Activité"),
        description: String(item.description || item.module || ""),
        date: String(item.created_at || ""),
        icon: getActivityIcon(
          `${item.module || ""} ${item.action || ""}`
        ),
      }))
    )
  }, [establishmentId])

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true)
        else setLoading(true)

        setError("")

        await Promise.all([
          loadEstablishment(),
          loadStats(),
          loadFinances(),
          loadPresence(),
          loadNotes(),
          loadActivities(),
        ])
      } catch (err) {
        console.error("Erreur dashboard direction :", err)
        setError(
          "Impossible de charger toutes les données du tableau de bord."
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [
      loadEstablishment,
      loadStats,
      loadFinances,
      loadPresence,
      loadNotes,
      loadActivities,
    ]
  )

  useEffect(() => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    void loadDashboard()
  }, [establishmentId, loadDashboard])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDateActuelle(new Date())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  const tauxPresence = useMemo(() => {
    if (!presence.total) return 0

    return Math.round((presence.presents / presence.total) * 100)
  }, [presence])

  const tauxPaiementCDF = useMemo(() => {
    if (!finances.fraisCDF) return 0

    return Math.min(
      Math.round((finances.paiementsCDF / finances.fraisCDF) * 100),
      100
    )
  }, [finances])

  const tauxPaiementUSD = useMemo(() => {
    if (!finances.fraisUSD) return 0

    return Math.min(
      Math.round((finances.paiementsUSD / finances.fraisUSD) * 100),
      100
    )
  }, [finances])

  const indicateurs: Indicateur[] = useMemo(
    () => [
      {
        titre: "Présence scolaire",
        valeur: `${tauxPresence}%`,
        description: "Taux de présence du jour",
        icon: "📅",
        niveau:
          tauxPresence >= 90
            ? "excellent"
            : tauxPresence >= 75
              ? "bon"
              : "attention",
      },
      {
        titre: "Encaissement CDF",
        valeur: `${tauxPaiementCDF}%`,
        description: "Progression des frais en CDF",
        icon: "💰",
        niveau:
          tauxPaiementCDF >= 80
            ? "excellent"
            : tauxPaiementCDF >= 60
              ? "bon"
              : "attention",
      },
      {
        titre: "Performance académique",
        valeur:
          notes.notes > 0 ? `${notes.moyenne.toFixed(1)}/20` : "—",
        description: "Moyenne des notes disponibles",
        icon: "📝",
        niveau:
          notes.moyenne >= 14
            ? "excellent"
            : notes.moyenne >= 10
              ? "bon"
              : "attention",
      },
    ],
    [tauxPresence, tauxPaiementCDF, notes]
  )

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>🎓</div>
          <h2 style={styles.loadingTitle}>Préparation du dashboard</h2>
          <p style={styles.loadingText}>
            La direction récupère les informations de l'établissement...
          </p>
          <div style={styles.loader} />
        </div>
      </div>
    )
  }
    return (
    <div style={styles.page}>
      <style>{globalStyles}</style>

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button type="button" onClick={onBack} style={styles.backButton}>
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>
              Gestion scolaire <span>›</span> Direction
            </div>

            <h1 style={styles.title}>🎓 Dashboard Direction</h1>

            <p style={styles.subtitle}>
              Pilotage stratégique de <strong>{nomEtablissement}</strong>
            </p>
          </div>
        </div>

        <div style={styles.headerRight}>
          <div style={styles.clockBox}>
            <span>
              {dateActuelle.toLocaleDateString("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <strong>{dateActuelle.toLocaleTimeString("fr-FR")}</strong>
          </div>

          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            disabled={refreshing}
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.6 : 1,
            }}
          >
            {refreshing ? "⟳ Actualisation..." : "↻ Actualiser"}
          </button>
        </div>
      </header>

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>
          <div>
            <strong>Attention</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      <section style={styles.hero}>
        <div style={styles.heroIcon}>🏫</div>

        <div style={styles.heroContent}>
          <span style={styles.heroLabel}>ESPACE DE DIRECTION</span>
          <h2 style={styles.heroTitle}>
            Vue stratégique de votre établissement
          </h2>
          <p style={styles.heroText}>
            Retrouvez les indicateurs essentiels pour suivre les activités
            pédagogiques, administratives et financières.
          </p>
        </div>

        <div style={styles.heroStats}>
          <span>Élèves</span>
          <strong>{formatNumber(stats.eleves)}</strong>
          <small>actuellement enregistrés</small>
        </div>
      </section>

      <section>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>📊 Indicateurs principaux</h2>
          <p style={styles.sectionSubtitle}>
            Situation actuelle de l'établissement
          </p>
        </div>

        <div style={styles.mainStatsGrid}>
          <DirectionCard
            icon="🎒"
            title="Élèves"
            value={formatNumber(stats.eleves)}
            description="Effectif total"
          />
          <DirectionCard
            icon="👨‍🏫"
            title="Enseignants"
            value={formatNumber(stats.enseignants)}
            description="Personnel enseignant"
          />
          <DirectionCard
            icon="👥"
            title="Parents"
            value={formatNumber(stats.parents)}
            description="Parents enregistrés"
          />
          <DirectionCard
            icon="🏫"
            title="Classes"
            value={formatNumber(stats.classes)}
            description="Classes disponibles"
          />
          <DirectionCard
            icon="📚"
            title="Matières"
            value={formatNumber(stats.matieres)}
            description="Matières configurées"
          />
        </div>
      </section>

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>🎯 Indicateurs de performance</h2>
            <p style={styles.panelSubtitle}>
              Les principaux indicateurs de pilotage
            </p>
          </div>
          <span style={styles.panelBadge}>Direction</span>
        </div>

        <div style={styles.indicatorsGrid}>
          {indicateurs.map((indicateur) => (
            <IndicatorCard key={indicateur.titre} data={indicateur} />
          ))}
        </div>
      </section>

      <div style={styles.twoColumns}>
        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>📅 Présences du jour</h2>
              <p style={styles.panelSubtitle}>
                Suivi des présences enregistrées aujourd'hui
              </p>
            </div>
            <div style={styles.bigPercentage}>{tauxPresence}%</div>
          </div>

          <div style={styles.presenceBar}>
            <div
              style={{
                ...styles.presenceBarFill,
                width: `${tauxPresence}%`,
              }}
            />
          </div>

          <div style={styles.presenceStats}>
            <MiniStat
              icon="🟢"
              label="Présents"
              value={presence.presents}
            />
            <MiniStat
              icon="🔴"
              label="Absents"
              value={presence.absents}
            />
            <MiniStat
              icon="🟠"
              label="Retards"
              value={presence.retards}
            />
          </div>

          <p style={styles.helperText}>
            Total des enregistrements : {presence.total}
          </p>
        </section>

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>💰 Finances scolaires</h2>
              <p style={styles.panelSubtitle}>
                Frais et paiements présentés par devise
              </p>
            </div>
            <div style={styles.moneyIcon}>💵</div>
          </div>

          <div style={styles.currencyBlock}>
            <div style={styles.currencyHeader}>
              <strong>Franc congolais (CDF)</strong>
              <span>{tauxPaiementCDF}% encaissé</span>
            </div>
            <FinanceRow
              label="Total des frais"
              value={`${formatMoney(finances.fraisCDF)} CDF`}
            />
            <FinanceRow
              label="Total encaissé"
              value={`${formatMoney(finances.paiementsCDF)} CDF`}
            />
            <FinanceRow
              label="Différence indicative"
              value={`${formatMoney(
                Math.max(finances.fraisCDF - finances.paiementsCDF, 0)
              )} CDF`}
              danger
            />
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${tauxPaiementCDF}%`,
                }}
              />
            </div>
          </div>

          <div style={styles.currencyBlock}>
            <div style={styles.currencyHeader}>
              <strong>Dollars américains (USD)</strong>
              <span>{tauxPaiementUSD}% encaissé</span>
            </div>
            <FinanceRow
              label="Total des frais"
              value={`${formatMoney(finances.fraisUSD)} USD`}
            />
            <FinanceRow
              label="Total encaissé"
              value={`${formatMoney(finances.paiementsUSD)} USD`}
            />
            <FinanceRow
              label="Différence indicative"
              value={`${formatMoney(
                Math.max(finances.fraisUSD - finances.paiementsUSD, 0)
              )} USD`}
              danger
            />
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${tauxPaiementUSD}%`,
                }}
              />
            </div>
          </div>

          <p style={styles.helperText}>
            Ces différences sont indicatives : elles ne constituent pas un
            calcul individuel des dettes des élèves.
          </p>
        </section>
      </div>

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>📝 Performance académique</h2>
            <p style={styles.panelSubtitle}>
              Résumé des évaluations enregistrées
            </p>
          </div>
          <div style={styles.academicBadge}>🎓</div>
        </div>

        <div style={styles.academicGrid}>
          <AcademicCard
            icon="📝"
            title="Évaluations"
            value={formatNumber(notes.total)}
            description="Notes enregistrées"
          />
          <AcademicCard
            icon="📊"
            title="Notes valides"
            value={formatNumber(notes.notes)}
            description="Notes prises en compte"
          />
          <AcademicCard
            icon="⭐"
            title="Moyenne générale"
            value={
              notes.notes > 0 ? `${notes.moyenne.toFixed(1)}/20` : "—"
            }
            description="Moyenne calculée"
          />
        </div>
      </section>

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>🕐 Activités récentes</h2>
            <p style={styles.panelSubtitle}>
              Dernières opérations enregistrées
            </p>
          </div>
          <span style={styles.activityBadge}>
            {activites.length} activité{activites.length > 1 ? "s" : ""}
          </span>
        </div>

        {activites.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>🕐</div>
            <h3>Aucune activité récente</h3>
            <p>Les nouvelles activités apparaîtront ici automatiquement.</p>
          </div>
        ) : (
          <div style={styles.activityList}>
            {activites.map((activity) => (
              <div key={activity.id} style={styles.activityItem}>
                <div style={styles.activityIcon}>{activity.icon}</div>
                <div style={styles.activityContent}>
                  <strong>{activity.titre}</strong>
                  <span>{activity.description}</span>
                </div>
                <time style={styles.activityDate}>
                  {formatDate(activity.date)}
                </time>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={styles.summaryCard}>
        <div style={styles.summaryIcon}>👔</div>
        <div style={styles.summaryContent}>
          <span style={styles.summaryLabel}>RÉSUMÉ DE DIRECTION</span>
          <h3 style={styles.summaryTitle}>
            {stats.eleves > 0
              ? `L'établissement compte ${formatNumber(stats.eleves)} élèves`
              : "Aucun élève enregistré"}
          </h3>
          <p style={styles.summaryText}>
            {stats.classes} classe{stats.classes > 1 ? "s" : ""} •{" "}
            {stats.enseignants} enseignant
            {stats.enseignants > 1 ? "s" : ""} • {stats.parents} parent
            {stats.parents > 1 ? "s" : ""}
          </p>
        </div>
        <div style={styles.summaryDate}>
          Dernière actualisation
          <strong>{dateActuelle.toLocaleTimeString("fr-FR")}</strong>
        </div>
      </section>

      <footer style={styles.footer}>
        <strong>JM GESTION</strong>
        <span>•</span>
        <span>Dashboard Direction</span>
        <span>•</span>
        <span>Gestion scolaire professionnelle</span>
      </footer>
    </div>
  )
}

function DirectionCard({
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
    <div style={styles.directionCard}>
      <div style={styles.directionIcon}>{icon}</div>
      <div style={styles.directionBody}>
        <span style={styles.directionTitle}>{title}</span>
        <strong style={styles.directionValue}>{value}</strong>
        <span style={styles.directionDescription}>{description}</span>
      </div>
    </div>
  )
}

function IndicatorCard({ data }: { data: Indicateur }) {
  const status =
    data.niveau === "excellent"
      ? { label: "Excellent", style: styles.statusExcellent }
      : data.niveau === "bon"
        ? { label: "Bon", style: styles.statusGood }
        : { label: "Attention", style: styles.statusAttention }

  return (
    <div style={styles.indicatorCard}>
      <div style={styles.indicatorTop}>
        <div style={styles.indicatorIcon}>{data.icon}</div>
        <span style={{ ...styles.statusBadge, ...status.style }}>
          {status.label}
        </span>
      </div>
      <span style={styles.indicatorTitle}>{data.titre}</span>
      <strong style={styles.indicatorValue}>{data.valeur}</strong>
      <span style={styles.indicatorDescription}>{data.description}</span>
    </div>
  )
}

function MiniStat({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: number
}) {
  return (
    <div style={styles.miniStat}>
      <span style={styles.miniIcon}>{icon}</span>
      <div>
        <span style={styles.miniLabel}>{label}</span>
        <strong style={styles.miniValue}>{value}</strong>
      </div>
    </div>
  )
}

function FinanceRow({
  label,
  value,
  danger = false,
}: {
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <div style={styles.financeRow}>
      <span>{label}</span>
      <strong
        style={{
          ...styles.financeValue,
          ...(danger ? styles.financeDanger : {}),
        }}
      >
        {value}
      </strong>
    </div>
  )
}

function AcademicCard({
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
    <div style={styles.academicCard}>
      <div style={styles.academicIcon}>{icon}</div>
      <div>
        <span style={styles.academicTitle}>{title}</span>
        <strong style={styles.academicValue}>{value}</strong>
        <span style={styles.academicDescription}>{description}</span>
      </div>
    </div>
  )
}

function getActivityIcon(type: string) {
  const value = type.toLowerCase()

  if (value.includes("élève") || value.includes("eleve")) return "🎒"
  if (value.includes("enseign")) return "👨‍🏫"
  if (value.includes("parent")) return "👥"
  if (value.includes("paiement") || value.includes("finance")) return "💳"
  if (value.includes("note") || value.includes("evaluation")) return "📝"
  if (value.includes("presence") || value.includes("présence")) return "📅"
  if (value.includes("classe")) return "🏫"
  if (value.includes("stock")) return "📦"

  return "📌"
}
const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f7f7f8",
    padding: "28px",
    color: "#202124",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "25px",
    flexWrap: "wrap",
    background: "#ffffff",
    border: "1px solid #e9e9e9",
    borderRadius: "16px",
    padding: "22px",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "18px",
  },

  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },

  backButton: {
    border: "1px solid #e5e5e5",
    background: "#ffffff",
    color: "#333333",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
  },

  breadcrumb: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#888888",
    fontSize: "13px",
    marginBottom: "6px",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 850,
    letterSpacing: "-0.7px",
    color: "#202124",
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#777777",
    fontSize: "14px",
  },

  clockBox: {
    background: "#fafafa",
    border: "1px solid #eeeeee",
    borderRadius: "11px",
    padding: "9px 13px",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "3px",
    color: "#777777",
    fontSize: "11px",
  },

  refreshButton: {
    border: "none",
    background: RED,
    color: "#ffffff",
    padding: "12px 18px",
    borderRadius: "11px",
    cursor: "pointer",
    fontWeight: 750,
    fontSize: "14px",
  },

  errorBox: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    padding: "14px 16px",
    borderRadius: "12px",
    marginBottom: "20px",
  },

  hero: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    background: "#ffffff",
    color: "#202124",
    padding: "26px",
    border: "1px solid #e9e9e9",
    borderLeft: `5px solid ${RED}`,
    borderRadius: "18px",
    marginBottom: "28px",
    boxShadow: "0 5px 18px rgba(0,0,0,0.035)",
    flexWrap: "wrap",
  },

  heroIcon: {
    width: "65px",
    height: "65px",
    borderRadius: "17px",
    background: "#f8eaea",
    color: RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "31px",
    flexShrink: 0,
  },

  heroContent: {
    flex: 1,
    minWidth: "220px",
  },

  heroLabel: {
    fontSize: "11px",
    fontWeight: 850,
    letterSpacing: "1.5px",
    color: RED,
  },

  heroTitle: {
    margin: "6px 0",
    fontSize: "23px",
    fontWeight: 850,
    color: "#202124",
  },

  heroText: {
    margin: 0,
    color: "#777777",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  heroStats: {
    minWidth: "170px",
    padding: "15px",
    borderRadius: "14px",
    background: "#faf5f5",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    color: "#777777",
    fontSize: "12px",
  },

  sectionHeader: {
    marginBottom: "15px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
    color: "#202124",
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#888888",
    fontSize: "14px",
  },

  mainStatsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "15px",
    marginBottom: "22px",
  },

  directionCard: {
    background: "#ffffff",
    border: "1px solid #e9e9e9",
    borderTop: `3px solid ${RED}`,
    borderRadius: "15px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    boxShadow: "0 4px 15px rgba(0,0,0,0.025)",
  },

  directionIcon: {
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    background: "#f8eaea",
    color: RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
    flexShrink: 0,
  },

  directionBody: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },

  directionTitle: {
    color: "#777777",
    fontSize: "13px",
    fontWeight: 700,
  },

  directionValue: {
    fontSize: "25px",
    fontWeight: 850,
    color: "#202124",
  },

  directionDescription: {
    color: "#999999",
    fontSize: "11px",
  },

  panel: {
    background: "#ffffff",
    border: "1px solid #e9e9e9",
    borderRadius: "17px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 4px 15px rgba(0,0,0,0.025)",
    minWidth: 0,
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
    flexWrap: "wrap",
  },

  panelTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
    color: "#202124",
  },

  panelSubtitle: {
    margin: "5px 0 0",
    color: "#888888",
    fontSize: "13px",
  },

  panelBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#f8eaea",
    color: RED,
    fontSize: "12px",
    fontWeight: 750,
  },

  indicatorsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "15px",
  },

  indicatorCard: {
    border: "1px solid #eeeeee",
    borderRadius: "14px",
    padding: "17px",
    background: "#fafafa",
  },

  indicatorTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    marginBottom: "15px",
  },

  indicatorIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "12px",
    background: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  statusBadge: {
    padding: "5px 8px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  statusExcellent: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusGood: {
    background: "#dbeafe",
    color: "#1d4ed8",
  },

  statusAttention: {
    background: "#fef3c7",
    color: "#92400e",
  },

  indicatorTitle: {
    display: "block",
    color: "#777777",
    fontSize: "12px",
    fontWeight: 700,
  },

  indicatorValue: {
    display: "block",
    margin: "4px 0",
    fontSize: "25px",
    fontWeight: 850,
    color: "#202124",
  },

  indicatorDescription: {
    color: "#999999",
    fontSize: "11px",
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
    gap: "20px",
  },

  bigPercentage: {
    fontSize: "26px",
    fontWeight: 850,
    color: RED,
  },

  presenceBar: {
    height: "12px",
    borderRadius: "999px",
    background: "#eeeeee",
    overflow: "hidden",
    marginBottom: "20px",
  },

  presenceBarFill: {
    height: "100%",
    background: "#16a34a",
    borderRadius: "999px",
    transition: "width 0.5s ease",
  },

  presenceStats: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "10px",
  },

  miniStat: {
    border: "1px solid #eeeeee",
    borderRadius: "12px",
    padding: "11px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
  },

  miniIcon: {
    fontSize: "17px",
  },

  miniLabel: {
    display: "block",
    color: "#888888",
    fontSize: "10px",
  },

  miniValue: {
    display: "block",
    fontSize: "16px",
    color: "#202124",
  },

  helperText: {
    color: "#999999",
    fontSize: "11px",
    lineHeight: 1.5,
    margin: "12px 0 0",
  },

  moneyIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#f8eaea",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  currencyBlock: {
    border: "1px solid #eeeeee",
    borderRadius: "13px",
    padding: "13px",
    marginBottom: "14px",
    background: "#ffffff",
  },

  currencyHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    color: RED_DARK,
    fontSize: "13px",
    marginBottom: "5px",
  },

  financeRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    padding: "11px 0",
    borderBottom: "1px solid #f1f1f1",
    color: "#666666",
    fontSize: "13px",
  },

  financeValue: {
    fontSize: "13px",
    color: "#202124",
    textAlign: "right",
  },

  financeDanger: {
    color: RED,
  },

  progressTrack: {
    height: "8px",
    background: "#eeeeee",
    borderRadius: "999px",
    overflow: "hidden",
    marginTop: "12px",
  },

  progressFill: {
    height: "100%",
    background: RED,
    borderRadius: "999px",
    transition: "width 0.5s ease",
  },

  academicBadge: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#f8eaea",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  academicGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
  },

  academicCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "17px",
    background: "#fafafa",
    border: "1px solid #eeeeee",
    borderRadius: "14px",
  },

  academicIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "12px",
    background: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  academicTitle: {
    display: "block",
    color: "#777777",
    fontSize: "12px",
    fontWeight: 700,
  },

  academicValue: {
    display: "block",
    fontSize: "21px",
    margin: "2px 0",
    color: "#202124",
  },

  academicDescription: {
    display: "block",
    color: "#999999",
    fontSize: "11px",
  },

  activityBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#f8eaea",
    color: RED,
    fontSize: "12px",
    fontWeight: 750,
  },

  activityList: {
    display: "flex",
    flexDirection: "column",
  },

  activityItem: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "14px 0",
    borderBottom: "1px solid #f1f1f1",
    minWidth: 0,
  },

  activityIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#f8eaea",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  activityContent: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    minWidth: 0,
    overflowWrap: "anywhere",
  },

  activityDate: {
    color: "#999999",
    fontSize: "11px",
    whiteSpace: "nowrap",
  },

  emptyState: {
    textAlign: "center",
    padding: "35px 20px",
    color: "#777777",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "8px",
  },

  summaryCard: {
    display: "flex",
    alignItems: "center",
    gap: "17px",
    flexWrap: "wrap",
    background: "#ffffff",
    border: "1px solid #e9e9e9",
    borderLeft: `4px solid ${RED}`,
    borderRadius: "17px",
    padding: "21px",
    marginBottom: "20px",
  },

  summaryIcon: {
    width: "55px",
    height: "55px",
    borderRadius: "15px",
    background: "#f8eaea",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    flexShrink: 0,
  },

  summaryContent: {
    flex: 1,
    minWidth: "180px",
  },

  summaryLabel: {
    color: RED,
    fontSize: "10px",
    fontWeight: 850,
    letterSpacing: "1px",
  },

  summaryTitle: {
    margin: "4px 0",
    fontSize: "18px",
    color: "#202124",
  },

  summaryText: {
    margin: 0,
    color: "#777777",
    fontSize: "13px",
  },

  summaryDate: {
    marginLeft: "auto",
    textAlign: "right",
    color: "#999999",
    fontSize: "11px",
  },

  footer: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    padding: "18px 10px 4px",
    color: "#999999",
    fontSize: "12px",
  },

  loadingCard: {
    width: "min(500px, 90%)",
    margin: "15vh auto",
    background: "#ffffff",
    borderRadius: "20px",
    padding: "40px",
    textAlign: "center",
    border: "1px solid #e9e9e9",
    boxShadow: "0 20px 50px rgba(0,0,0,0.06)",
  },

  loadingIcon: {
    fontSize: "48px",
    marginBottom: "15px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#202124",
  },

  loadingText: {
    color: "#777777",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  loader: {
    width: "35px",
    height: "35px",
    border: "4px solid #eeeeee",
    borderTopColor: RED,
    borderRadius: "50%",
    margin: "20px auto 0",
    animation: "jmDirectionSpin 0.8s linear infinite",
  },
}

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

  @keyframes jmDirectionSpin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 760px) {
    .dashboard-direction {
      padding: 16px;
    }
  }
`