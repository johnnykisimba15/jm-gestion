import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

type DashboardPrincipalProps = {
  establishmentId: string
}

type StatCard = {
  key: string
  code: string
  title: string
  value: string
  description: string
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

const RED = "#8F1D1D"
const DARK_RED = "#5F0F0F"

const BLACK = "#111111"
const WHITE = "#FFFFFF"
const BORDER = "rgba(17,17,17,.12)"
const MUTED = "rgba(17,17,17,.62)"
const SOFT_RED = "#F4E2E2"
const PAGE_BG = "#F7F7F7"
const RED_DARK = "#7A1A12"

export default function DashboardPrincipal({
  establishmentId,
}: DashboardPrincipalProps) {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [nomEtablissement, setNomEtablissement] = useState(
    "Mon établissement scolaire",
  )
  const [logoEtablissement, setLogoEtablissement] = useState<string | null>(null)
  const [totalEleves, setTotalEleves] = useState(0)
  const [totalEnseignants, setTotalEnseignants] = useState(0)
  const [totalParents, setTotalParents] = useState(0)
  const [totalClasses, setTotalClasses] = useState(0)
  const [totalFrais, setTotalFrais] = useState(0)
  const [totalPaiements, setTotalPaiements] = useState(0)
  const [presenceStats, setPresenceStats] = useState<PresenceStats>({
    total: 0,
    presents: 0,
    absents: 0,
    retards: 0,
  })
  const [activites, setActivites] = useState<Activite[]>([])
  const [error, setError] = useState("")

  const formatNumber = useCallback(
    (value: number) =>
      new Intl.NumberFormat("fr-FR").format(value),
    [],
  )

  const formatMoney = useCallback(
    (value: number) =>
      new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 0,
      }).format(value),
    [],
  )

  const formatDate = useCallback((value: string) => {
    if (!value) return "-"
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return "-"
    return parsed.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  }, [])

  const loadEstablishment = useCallback(async () => {
    const { data, error: establishmentError } = await supabase
      .from("etablissements")
      .select("*")
      .eq("id", establishmentId)
      .maybeSingle()

    if (establishmentError) {
      console.warn(
        "Impossible de charger l'établissement :",
        establishmentError.message,
      )
      return
    }

    if (data) {
      setNomEtablissement(
        data.nom_etablissement ||
          data.nom ||
          "Mon établissement scolaire",
      )
      const logo = typeof data.logo_url === "string" ? data.logo_url.trim() : ""
      setLogoEtablissement(logo || null)
    }
  }, [establishmentId])

  const countRows = useCallback(
    async (table: string) => {
      const result = await supabase
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("establishment_id", establishmentId)

      if (result.error) {
        console.warn(`Erreur ${table}:`, result.error.message)
        return 0
      }

      return result.count || 0
    },
    [establishmentId],
  )

  const loadMainStats = useCallback(async () => {
    const [eleves, enseignants, parents, classes] = await Promise.all([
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

  const loadFinancialStats = useCallback(async () => {
    let fraisTotal = 0
    let paiementsTotal = 0

    const fraisResponse = await supabase
      .from("frais_scolaires")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (!fraisResponse.error && fraisResponse.data) {
      fraisTotal = fraisResponse.data.reduce(
        (total: number, item: Record<string, unknown>) =>
          total +
          (Number(item.montant) ||
            Number(item.montant_total) ||
            Number(item.total) ||
            0),
        0,
      )
    }

    const paiementsResponse = await supabase
      .from("paiements_scolaires")
      .select("*")
      .eq("establishment_id", establishmentId)

    if (!paiementsResponse.error && paiementsResponse.data) {
      paiementsTotal = paiementsResponse.data.reduce(
        (total: number, item: Record<string, unknown>) =>
          total +
          (Number(item.montant) ||
            Number(item.montant_paye) ||
            Number(item.montant_total) ||
            0),
        0,
      )
    }

    setTotalFrais(fraisTotal)
    setTotalPaiements(paiementsTotal)
  }, [establishmentId])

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

    response.data.forEach((item: Record<string, unknown>) => {
      const statut = String(
        item.statut || item.status || "",
      ).toLowerCase()

      if (statut.includes("présent") || statut.includes("present")) {
        presents++
      } else if (statut.includes("absent")) {
        absents++
      } else if (statut.includes("retard")) {
        retards++
      }
    })

    setPresenceStats({
      total: response.data.length,
      presents,
      absents,
      retards,
    })
  }, [establishmentId])

  const loadActivities = useCallback(async () => {
    const result = await supabase
      .from("journal_activites")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(8)

    if (result.error || !result.data) {
      setActivites([])
      return
    }

    setActivites(
      result.data.map((item: Record<string, unknown>) => ({
        id: String(item.id || `${Date.now()}-${Math.random()}`),
        type: String(item.type || item.action || "Activité"),
        titre: String(
          item.titre || item.action || "Nouvelle activité",
        ),
        description: String(
          item.description || item.details || "",
        ),
        date: String(item.created_at || item.date || ""),
        icon: getActivityGlyph(
          String(item.type || item.action || ""),
        ),
      })),
    )
  }, [establishmentId])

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
          "Une erreur est survenue pendant le chargement du tableau de bord.",
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [
      loadActivities,
      loadEstablishment,
      loadFinancialStats,
      loadMainStats,
      loadPresenceStats,
    ],
  )

  useEffect(() => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    void loadDashboard()
  }, [establishmentId, loadDashboard])

  const presencePercentage = useMemo(() => {
    if (!presenceStats.total) return 0
    return Math.round(
      (presenceStats.presents / presenceStats.total) * 100,
    )
  }, [presenceStats])

  const resteAPayer = useMemo(
    () => Math.max(totalFrais - totalPaiements, 0),
    [totalFrais, totalPaiements],
  )

  const paymentPercentage = useMemo(() => {
    if (!totalFrais) return 0
    return Math.min(
      Math.round((totalPaiements / totalFrais) * 100),
      100,
    )
  }, [totalFrais, totalPaiements])

  const openHelpCenter = useCallback(() => {
    window.history.pushState({}, "", "/client/ecole/assistant")
    window.dispatchEvent(new PopStateEvent("popstate"))
  }, [])

  const requestDemoWhatsApp = useCallback(() => {
    const phone = "243817259728"
    const message = encodeURIComponent(
      `Bonjour JM GESTION, je souhaite demander une démonstration de la solution pour ${nomEtablissement}.`,
    )
    window.open(`https://wa.me/${phone}?text=${message}`, "_blank", "noopener,noreferrer")
  }, [nomEtablissement])

  const stats: StatCard[] = useMemo(
    () => [
      {
        key: "eleves",
        code: "ELV",
        title: "Total élèves",
        value: formatNumber(totalEleves),
        description: "Tous les élèves enregistrés",
      },
      {
        key: "enseignants",
        code: "ENS",
        title: "Enseignants",
        value: formatNumber(totalEnseignants),
        description: "Personnel pédagogique",
      },
      {
        key: "parents",
        code: "PAR",
        title: "Parents",
        value: formatNumber(totalParents),
        description: "Comptes parents",
      },
      {
        key: "classes",
        code: "CLS",
        title: "Classes",
        value: formatNumber(totalClasses),
        description: "Classes disponibles",
      },
      {
        key: "presence",
        code: "PRS",
        title: "Présence",
        value: `${presencePercentage}%`,
        description: "Taux de présence enregistré",
      },
    ],
    [
      totalEleves,
      totalEnseignants,
      totalParents,
      totalClasses,
      presencePercentage,
      formatNumber,
    ],
  )

  if (loading) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingLogo}>JM</div>
          <div style={styles.loadingBrand}>JM SCHOOL</div>
          <h2 style={styles.loadingTitle}>
            Préparation de votre tableau de bord
          </h2>
          <p style={styles.loadingText}>
            Récupération des données de votre établissement...
          </p>
          <div style={styles.loader} />
        </div>
      </div>
    )
  }

  return (
    <div style={styles.page} className="jm-school-dashboard">
      <style>{globalStyles}</style>

      {/* =========================
          BANDEAU PRINCIPAL
      ========================= */}
      <header style={styles.heroHeader}>
        <div style={styles.heroIdentity}>
          <div style={styles.heroLogoWrap}>
            <img
              src={logoEtablissement || "/jm-digital-logo.png"}
              alt={nomEtablissement}
              style={styles.heroLogo}
            />
          </div>
          <div>
            <div style={styles.heroEyebrow}>JM SCHOOL</div>
            <h1 style={styles.heroTitle}>Tableau de bord principal</h1>
            <p style={styles.heroSubtitle}>
              {nomEtablissement} — Vue générale de votre établissement.
            </p>
          </div>
        </div>

        <div style={styles.heroRight}>
          <span style={styles.heroPill}>JM SCHOOL</span>
          <span style={styles.heroDate}>
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
        </div>
      </header>

      {/* =========================
          AIDE
      ========================= */}
      <section style={styles.helpBanner}>
        <div style={styles.helpIcon}>?</div>
        <div style={styles.helpContent}>
          <strong>Besoin d'aide ? Votre assistance JM SCHOOL</strong>
          <span>Manuel PDF, demande de démonstration WhatsApp et centre d'aide.</span>
        </div>
        <div style={styles.helpActions}>
          <a
            href="/jm-gestion-manuel.pdf"
            download="JM-GESTION-Manuel.pdf"
            style={styles.helpLink}
          >
            ⬇ Manuel PDF
          </a>
          <button type="button" style={styles.helpOutlineButton} onClick={requestDemoWhatsApp}>
            💬 Démo WhatsApp
          </button>
          <button type="button" style={styles.helpOutlineButton} onClick={openHelpCenter}>
            ? Centre d'aide
          </button>
          <button type="button" style={styles.helpButton} onClick={openHelpCenter} aria-label="Ouvrir le centre d'aide">
            →
          </button>
        </div>
      </section>

      {error && (
        <section style={styles.errorBox}>
          <span style={styles.errorIcon}>!</span>
          <div>
            <strong>Attention</strong>
            <p>{error}</p>
          </div>
        </section>
      )}

      {/* =========================
          BIENVENUE
      ========================= */}
      <section style={styles.welcomeCard}>
        <div style={styles.welcomeDecor} />
        <div style={styles.welcomeTopLine}>
          <span style={styles.welcomeBadge}>BIEN DÉMARRER</span>
        </div>

        <h2 style={styles.welcomeTitle}>
          Bienvenue sur JM SCHOOL
        </h2>

        <p style={styles.welcomeText}>
          Avant vos premières opérations, configurez l'année scolaire,
          les classes et les frais. Le parcours de gestion vous permet
          ensuite de suivre les élèves, les enseignants, les présences,
          les évaluations et les paiements.
        </p>

        <div style={styles.welcomeActions}>
          <a
            href="/jm-gestion-manuel.pdf"
            download="JM-GESTION-Manuel.pdf"
            style={styles.primaryButtonLink}
          >
            ⬇ Télécharger le manuel PDF
          </a>
          <button type="button" style={styles.whatsappButton} onClick={requestDemoWhatsApp}>
            💬 Demander une démonstration
          </button>
          <button type="button" style={styles.helpCenterButton} onClick={openHelpCenter}>
            ? Ouvrir le centre d'aide
          </button>
          <button type="button" style={styles.secondaryButton} onClick={() => loadDashboard(true)} disabled={refreshing}>
            {refreshing ? "Actualisation..." : "Actualiser les données"}
          </button>
        </div>
      </section>

      {/* =========================
          STATISTIQUES
      ========================= */}
      <section>
        <div style={styles.sectionHeading}>
          <div>
            <span style={styles.sectionEyebrow}>SYNTHÈSE</span>
            <h2 style={styles.sectionTitle}>Vue d'ensemble</h2>
            <p style={styles.sectionSubtitle}>
              Les principaux indicateurs de votre établissement.
            </p>
          </div>
        </div>

        <div style={styles.statsGrid}>
          {stats.map((stat) => (
            <div key={stat.key} style={styles.statCard}>
              <div style={styles.statTopBand} />
              <div style={styles.statIcon}>{stat.code}</div>
              <div style={styles.statBody}>
                <span style={styles.statTitle}>{stat.title}</span>
                <strong style={styles.statValue}>{stat.value}</strong>
                <span style={styles.statDescription}>
                  {stat.description}
                </span>
              </div>
            </div>
          ))}
                  </div>
      </section>

      {/* =========================
          PANNEAUX PRINCIPAUX
      ========================= */}
      <div style={styles.bottomGrid}>
        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <span style={styles.sectionEyebrow}>ASSIDUITÉ</span>
              <h2 style={styles.panelTitle}>Présences</h2>
              <p style={styles.panelSubtitle}>
                Situation des présences enregistrées.
              </p>
            </div>
            <span style={styles.panelIcon}>PRS</span>
          </div>

          <div style={styles.presenceMain}>
            <div
              style={{
                ...styles.presenceCircle,
                background: `conic-gradient(${RED} ${presencePercentage * 3.6}deg, ${BORDER} ${presencePercentage * 3.6}deg 360deg)`,
              }}
            >
              <div style={styles.presenceCircleInner}>
                <strong>{presencePercentage}%</strong>
                <span>Présence</span>
              </div>
            </div>

            <div style={styles.presenceLegend}>
              <PresenceLine
                label="Présents"
                value={presenceStats.presents}
                total={presenceStats.total}
              />
              <PresenceLine
                label="Absents"
                value={presenceStats.absents}
                total={presenceStats.total}
              />
              <PresenceLine
                label="Retards"
                value={presenceStats.retards}
                total={presenceStats.total}
              />
            </div>
          </div>
        </section>

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <span style={styles.sectionEyebrow}>FINANCES</span>
              <h2 style={styles.panelTitle}>Situation financière</h2>
              <p style={styles.panelSubtitle}>
                Frais et paiements scolaires.
              </p>
            </div>
            <span style={styles.panelIcon}>CDF</span>
          </div>

          <FinanceLine
            label="Total des frais"
            value={`${formatMoney(totalFrais)} CDF`}
          />
          <FinanceLine
            label="Total payé"
            value={`${formatMoney(totalPaiements)} CDF`}
          />
          <FinanceLine
            label="Reste à payer"
            value={`${formatMoney(resteAPayer)} CDF`}
            danger
          />

          <div style={styles.financeProgress}>
            <div style={styles.financeProgressTop}>
              <span>Taux de paiement</span>
              <strong>{paymentPercentage}%</strong>
            </div>
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressBar,
                  width: `${paymentPercentage}%`,
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* =========================
          ACTIVITÉS
      ========================= */}
      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <span style={styles.sectionEyebrow}>SUIVI</span>
            <h2 style={styles.panelTitle}>Activités récentes</h2>
            <p style={styles.panelSubtitle}>
              Les dernières opérations de votre établissement.
            </p>
          </div>
          <span style={styles.countBadge}>
            {activites.length} activité{activites.length > 1 ? "s" : ""}
          </span>
        </div>

        {activites.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyGlyph}>—</div>
            <strong>Aucune activité récente</strong>
            <span>
              Les nouvelles opérations apparaîtront automatiquement ici.
            </span>
          </div>
        ) : (
          <div style={styles.activityList}>
            {activites.map((activity) => (
              <div key={activity.id} style={styles.activityItem}>
                <div style={styles.activityIcon}>{activity.icon}</div>
                <div style={styles.activityContent}>
                  <strong>{activity.titre}</strong>
                  <span>
                    {activity.description || activity.type}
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

      {/* =========================
          ACTIONS RAPIDES
      ========================= */}
      <section>
        <div style={styles.sectionHeading}>
          <div>
            <span style={styles.sectionEyebrow}>ACCÈS RAPIDE</span>
            <h2 style={styles.sectionTitle}>Principales fonctions</h2>
          </div>
        </div>

        <div style={styles.quickGrid}>
          <QuickCard code="ELV" title="Élèves" value={formatNumber(totalEleves)} text="enregistrés" />
          <QuickCard code="ENS" title="Enseignants" value={formatNumber(totalEnseignants)} text="personnel pédagogique" />
          <QuickCard code="CLS" title="Classes" value={formatNumber(totalClasses)} text="classes disponibles" />
          <QuickCard code="PAR" title="Parents" value={formatNumber(totalParents)} text="comptes enregistrés" />
        </div>
      </section>

      <button
        type="button"
        style={styles.assistantButton}
        onClick={requestDemoWhatsApp}
        aria-label="Demander une démonstration WhatsApp"
      >
        <span style={styles.assistantIcon}>💬</span>
        <span>Démo WhatsApp</span>
      </button>

      <footer style={styles.footer}>
        <span>JM SCHOOL</span>
        <span>•</span>
        <span>{nomEtablissement}</span>
        <span>•</span>
        <span>Gestion scolaire professionnelle</span>
      </footer>
    </div>
  )
}

function PresenceLine({
  label,
  value,
  total,
}: {
  label: string
  value: number
  total: number
}) {
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0

  return (
    <div style={styles.presenceLine}>
      <div style={styles.presenceLineTop}>
        <span>{label}</span>
        <strong>{value}</strong>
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

function FinanceLine({
  label,
  value,
  danger = false,
}: {
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <div style={styles.financeLine}>
      <span style={styles.financeLabel}>{label}</span>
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

function QuickCard({
  code,
  title,
  value,
  text,
}: {
  code: string
  title: string
  value: string
  text: string
}) {
  return (
    <div style={styles.quickCard}>
      <div style={styles.quickIcon}>{code}</div>
      <div style={styles.quickBody}>
        <span style={styles.quickTitle}>{title}</span>
        <strong style={styles.quickValue}>{value}</strong>
        <span style={styles.quickText}>{text}</span>
      </div>
    </div>
  )
}

function getActivityGlyph(type: string) {
  const value = type.toLowerCase()

  if (value.includes("élève") || value.includes("eleve")) return "ELV"
  if (value.includes("enseign")) return "ENS"
  if (value.includes("parent")) return "PAR"
  if (value.includes("paiement") || value.includes("finance")) return "PAY"
  if (value.includes("note") || value.includes("evaluation")) return "NOT"
  if (value.includes("presence") || value.includes("présence")) return "PRS"
  if (value.includes("classe")) return "CLS"
  if (value.includes("stock")) return "STK"

  return "ACT"
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: PAGE_BG,
    color: BLACK,
    padding: "0 0 38px",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  heroHeader: {
    position: "relative",
    overflow: "hidden",
    minHeight: 114,
    marginBottom: 18,
    padding: "24px 26px",
    borderRadius: 22,
    background:
      `radial-gradient(circle at 94% 38%, rgba(143,29,29,.24), transparent 20%), linear-gradient(120deg, #101010 0%, #311111 70%, ${BLACK} 100%)`,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
  },

  heroIdentity: { display: "flex", alignItems: "center", gap: 13, minWidth: 0 },

  heroLogoWrap: {
    width: 58, height: 58, borderRadius: 16, background: WHITE, padding: 5,
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    boxShadow: "0 10px 24px rgba(0,0,0,.18)",
  },

  heroLogo: { width: "100%", height: "100%", objectFit: "contain", borderRadius: 12 },

  heroEyebrow: {
  color: RED,
  fontSize: 10,
  fontWeight: 950,
  letterSpacing: 1.5,
  marginBottom: 6,
},

heroTitle: {
  margin: 0,
  fontSize: "clamp(28px, 3.2vw, 38px)",
  lineHeight: 1.05,
  fontWeight: 950,
  letterSpacing: -1.2,
  color: BLACK,
},

heroSubtitle: {
  margin: "7px 0 0",
  color: MUTED,
  fontSize: 12.5,
},
  heroRight: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 9,
    minWidth: 155,
  },

  heroPill: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    padding: "7px 11px",
    background: WHITE,
    color: BLACK,
    fontSize: 10,
    fontWeight: 950,
  },

heroDate: {
  color: MUTED,
  fontSize: 10.5,
  textTransform: "capitalize",
},
  helpBanner: {
    minHeight: 82,
    display: "flex",
    alignItems: "center",
    gap: 13,
    marginBottom: 18,
    padding: "12px 15px",
    borderRadius: 16,
    border: `1px solid rgba(180,35,24,.55)`,
    background: BLACK,
    color: WHITE,
  },

  helpIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    background: WHITE,
    color: RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    fontWeight: 950,
    flexShrink: 0,
  },

  helpContent: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    minWidth: 0,
    flex: 1,
  },

  helpActions: { display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" },

  helpLink: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    padding: "8px 11px", borderRadius: 10, background: WHITE, color: BLACK,
    border: `1px solid ${WHITE}`, textDecoration: "none", fontSize: 10, fontWeight: 950,
  },

  helpOutlineButton: {
    border: "1px solid rgba(255,255,255,.35)", background: "rgba(255,255,255,.08)",
    color: WHITE, borderRadius: 10, padding: "8px 10px", cursor: "pointer",
    fontSize: 10, fontWeight: 900,
  },

  helpButton: {
    width: 36,
    height: 36,
    borderRadius: "50%",
    border: "none",
    background: RED,
    color: WHITE,
    fontSize: 20,
    fontWeight: 950,
    cursor: "pointer",
    flexShrink: 0,
  },

  errorBox: {
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
    border: `1px solid ${RED}`,
    borderRadius: 14,
    background: SOFT_RED,
    padding: 13,
    marginBottom: 18,
    color: DARK_RED,
    fontSize: 12,
  },

  errorIcon: {
    width: 23,
    height: 23,
    borderRadius: "50%",
    background: RED,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 950,
    flexShrink: 0,
  },

  welcomeCard: {
    position: "relative",
    overflow: "hidden",
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 20,
    padding: "22px 22px 21px",
    marginBottom: 24,
    boxShadow: "0 11px 28px rgba(17,17,17,0.06)",
  },

  welcomeDecor: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: "50%",
    right: -74,
    top: -72,
    border: `28px solid ${SOFT_RED}`,
    opacity: 0.95,
  },

  welcomeTopLine: {
    position: "relative",
    zIndex: 1,
  },

  welcomeBadge: {
    display: "inline-flex",
    background: SOFT_RED,
    color: DARK_RED,
    borderRadius: 999,
    border: `1px solid ${RED}`,
    padding: "6px 10px",
    fontSize: 9.5,
    fontWeight: 950,
    letterSpacing: 0.7,
  },

  welcomeTitle: {
    position: "relative",
    zIndex: 1,
    margin: "9px 0 7px",
    fontSize: 23,
    lineHeight: 1.15,
    color: BLACK,
    fontWeight: 950,
  },

  welcomeText: {
    position: "relative",
    zIndex: 1,
    margin: 0,
    maxWidth: 1040,
    color: MUTED,
    lineHeight: 1.65,
    fontSize: 12.5,
  },

  welcomeActions: {
    position: "relative",
    zIndex: 1,
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },

  primaryButton: {
    border: "none",
    background: RED,
    color: WHITE,
    borderRadius: 10,
    padding: "10px 14px",
    fontWeight: 900,
    fontSize: 11.5,
    cursor: "pointer",
  },

  primaryButtonLink: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    border: "none", background: RED, color: WHITE, borderRadius: 10,
    padding: "10px 14px", fontWeight: 900, fontSize: 11.5, textDecoration: "none",
  },

  whatsappButton: {
    border: `1px solid ${RED_DARK}`, background: BLACK, color: WHITE, borderRadius: 10,
    padding: "10px 14px", fontWeight: 900, fontSize: 11.5, cursor: "pointer",
  },

  helpCenterButton: {
    border: `1px solid ${RED}`, background: WHITE, color: DARK_RED, borderRadius: 10,
    padding: "10px 14px", fontWeight: 900, fontSize: 11.5, cursor: "pointer",
  },

  secondaryButton: {
    border: `1px solid ${BORDER}`,
    background: WHITE,
    color: BLACK,
    borderRadius: 10,
    padding: "10px 14px",
    fontWeight: 900,
    fontSize: 11.5,
    cursor: "pointer",
  },

  sectionHeading: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 11,
  },

  sectionEyebrow: {
    display: "block",
    color: RED,
        fontSize: 9,
    fontWeight: 950,
    letterSpacing: 1.25,
    marginBottom: 3,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 20,
    lineHeight: 1.15,
    fontWeight: 950,
    color: BLACK,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: MUTED,
    fontSize: 11.5,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    gap: 12,
    marginBottom: 24,
  },

  statCard: {
    position: "relative",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    gap: 11,
    minHeight: 112,
    padding: "15px 14px",
    borderRadius: 16,
    border: `1px solid ${BORDER}`,
    background: WHITE,
    boxShadow: "0 8px 23px rgba(17,17,17,0.05)",
  },

  statTopBand: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 3,
    background: RED,
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
    background: SOFT_RED,
    border: `1px solid ${RED}`,
    color: DARK_RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 10,
    fontWeight: 950,
    letterSpacing: 0.4,
    flexShrink: 0,
  },

  statBody: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
  },

  statTitle: {
    color: MUTED,
    fontSize: 10.5,
    fontWeight: 850,
  },

  statValue: {
    color: BLACK,
    fontSize: 25,
    lineHeight: 1.05,
    fontWeight: 950,
  },

  statDescription: {
    color: MUTED,
    fontSize: 9.5,
    lineHeight: 1.35,
  },

  bottomGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 15,
    marginBottom: 2,
  },

  panel: {
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 17,
    padding: 18,
    marginBottom: 15,
    boxShadow: "0 8px 22px rgba(17,17,17,0.045)",
  },

  panelHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 17,
  },

  panelTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 950,
    color: BLACK,
  },

  panelSubtitle: {
    margin: "4px 0 0",
    color: MUTED,
    fontSize: 11,
  },

  panelIcon: {
    minWidth: 40,
    height: 40,
    padding: "0 8px",
    borderRadius: 11,
    background: BLACK,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 9,
    fontWeight: 950,
  },

  presenceMain: {
    display: "flex",
    alignItems: "center",
    gap: 22,
  },

  presenceCircle: {
    width: 120,
    height: 120,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  presenceCircleInner: {
    width: 88,
    height: 88,
    borderRadius: "50%",
    background: WHITE,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: BLACK,
  },

  presenceLegend: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 13,
  },

  presenceLine: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },

  presenceLineTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    color: MUTED,
    fontSize: 10.5,
  },

  smallProgressTrack: {
    height: 6,
    borderRadius: 999,
    background: "#E8EDF5",
    overflow: "hidden",
  },

  smallProgressBar: {
    height: "100%",
    background: RED,
    borderRadius: 999,
  },

  financeLine: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "12px 0",
    borderBottom: `1px solid ${BORDER}`,
  },

  financeLabel: {
    color: MUTED,
    fontSize: 11.5,
  },

  financeValue: {
    color: BLACK,
    fontSize: 12.5,
    fontWeight: 950,
    whiteSpace: "nowrap",
  },

  financeDanger: {
    color: RED,
  },

  financeProgress: {
    marginTop: 15,
  },

  financeProgressTop: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 6,
    color: MUTED,
    fontSize: 10.5,
  },

  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    background: "#E8EDF5",
  },

  progressBar: {
    height: "100%",
    borderRadius: 999,
    background: RED,
  },

  countBadge: {
    padding: "6px 9px",
    borderRadius: 999,
    background: SOFT_RED,
    color: DARK_RED,
    border: `1px solid ${RED}`,
    fontSize: 9.5,
    fontWeight: 950,
    whiteSpace: "nowrap",
  },

  activityList: {
    display: "flex",
    flexDirection: "column",
  },

  activityItem: {
    display: "flex",
    alignItems: "center",
    gap: 11,
    padding: "11px 0",
    borderBottom: `1px solid ${BORDER}`,
  },

  activityIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    background: SOFT_RED,
    border: `1px solid ${RED}`,
    color: DARK_RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 8.5,
    fontWeight: 950,
    flexShrink: 0,
  },

  activityContent: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
    flex: 1,
  },

  activityDate: {
    color: MUTED,
    fontSize: 9.5,
    whiteSpace: "nowrap",
  },

  emptyState: {
    textAlign: "center",
    padding: "32px 15px",
    color: MUTED,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 5,
    fontSize: 11,
  },

  emptyGlyph: {
    width: 42,
    height: 42,
    borderRadius: 12,
    border: `1px solid ${RED}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: RED,
    fontWeight: 950,
    marginBottom: 5,
  },

  quickGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 11,
  },

  quickCard: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    minHeight: 78,
    padding: "12px 13px",
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 14,
    boxShadow: "0 6px 18px rgba(17,17,17,0.04)",
  },

  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    background: BLACK,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 8.5,
    fontWeight: 950,
    flexShrink: 0,
  },

  quickBody: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 1,
  },

  quickTitle: {
    color: MUTED,
    fontSize: 9.5,
    fontWeight: 850,
  },

  quickValue: {
    color: BLACK,
    fontSize: 18,
    lineHeight: 1.1,
    fontWeight: 950,
  },

  quickText: {
    color: MUTED,
    fontSize: 9,
  },

  assistantButton: {
    position: "fixed",
    right: 18,
    bottom: 18,
    zIndex: 40,
    display: "flex",
    alignItems: "center",
    gap: 8,
    border: `1px solid ${WHITE}`,
    borderRadius: 999,
    background: BLACK,
    color: WHITE,
    padding: "8px 13px 8px 8px",
    boxShadow: "0 11px 28px rgba(17,17,17,0.18)",
    cursor: "pointer",
    fontSize: 10.5,
    fontWeight: 950,
  },

  assistantIcon: {
    width: 25,
    height: 25,
    borderRadius: "50%",
    background: WHITE,
    color: RED,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 14,
    fontWeight: 950,
  },

  footer: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    padding: "21px 10px 4px",
    color: MUTED,
    fontSize: 9.5,
  },

  loadingPage: {
    minHeight: "100vh",
    background: BLACK,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  loadingCard: {
    width: "min(460px, 100%)",
    background: WHITE,
    color: BLACK,
    borderRadius: 20,
    padding: 32,
    textAlign: "center",
    border: `1px solid ${RED}`,
  },

  loadingLogo: {
    width: 55,
    height: 55,
    margin: "0 auto 12px",
    borderRadius: 15,
    background: RED,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 950,
    fontSize: 17,
  },

  loadingBrand: {
    color: RED,
    fontSize: 10,
    fontWeight: 950,
    letterSpacing: 1.2,
  },

  loadingTitle: {
    margin: "10px 0 6px",
    fontSize: 19,
    fontWeight: 950,
  },

  loadingText: {
    margin: 0,
    color: MUTED,
    fontSize: 11,
    lineHeight: 1.55,
  },

  loader: {
    width: 28,
    height: 28,
    margin: "19px auto 0",
    borderRadius: "50%",
    border: `3px solid ${BORDER}`,
    borderTopColor: RED,
    animation: "jm-school-spin .8s linear infinite",
  },
}

const globalStyles = `
  * { box-sizing: border-box; }

  button,
  input,
  select,
  textarea { font: inherit; }

  button { transition: transform .16s ease, box-shadow .16s ease, opacity .16s ease; }
  button:hover { transform: translateY(-1px); }
  button:active { transform: translateY(0); }
  button:focus-visible { outline: 3px solid rgba(180,35,24,.22); outline-offset: 2px; }

  @keyframes jm-school-spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 1180px) {
    .jm-school-dashboard { padding-top: 0; }
    .jm-school-dashboard .statsGrid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }

  @media (max-width: 900px) {
    .jm-school-dashboard .bottomGrid { grid-template-columns: 1fr; }
    .jm-school-dashboard .quickGrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .jm-school-dashboard .heroHeader { align-items: flex-start; }
  }

  @media (max-width: 680px) {
    .jm-school-dashboard .heroRight { display: none; }
    .jm-school-dashboard .statsGrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .jm-school-dashboard .helpBanner { align-items: flex-start; flex-wrap: wrap; }
    .jm-school-dashboard .helpActions { justify-content: flex-start; width: 100%; }
  }

  @media (max-width: 480px) {
    .jm-school-dashboard .statsGrid,
    .jm-school-dashboard .quickGrid { grid-template-columns: 1fr; }
    .jm-school-dashboard .presenceMain { flex-direction: column; align-items: flex-start; }
    .jm-school-dashboard .welcomeActions { flex-direction: column; }
    .jm-school-dashboard .welcomeActions button { width: 100%; }
  }
`