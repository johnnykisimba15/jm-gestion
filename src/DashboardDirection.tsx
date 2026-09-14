import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// PROPS
// ============================================================

type DashboardDirectionProps = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// TYPES
// ============================================================

type DirectionStats = {
  eleves: number
  enseignants: number
  parents: number
  classes: number
  matieres: number
  paiements: number
  frais: number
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

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DashboardDirection({
  establishmentId,
  onBack,
}: DashboardDirectionProps) {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const [nomEtablissement, setNomEtablissement] =
    useState("Mon établissement scolaire")

  const [stats, setStats] =
    useState<DirectionStats>({
      eleves: 0,
      enseignants: 0,
      parents: 0,
      classes: 0,
      matieres: 0,
      paiements: 0,
      frais: 0,
    })

  const [presence, setPresence] =
    useState<PresenceStats>({
      total: 0,
      presents: 0,
      absents: 0,
      retards: 0,
    })

  const [notes, setNotes] =
    useState<NoteStats>({
      total: 0,
      notes: 0,
      moyenne: 0,
    })

  const [activites, setActivites] =
    useState<Activite[]>([])

  const [dateActuelle, setDateActuelle] =
    useState(new Date())

  // ==========================================================
  // FORMAT NOMBRE
  // ==========================================================

  const formatNumber = useCallback(
    (value: number) => {
      return new Intl.NumberFormat("fr-FR").format(
        value
      )
    },
    []
  )

  // ==========================================================
  // FORMAT MONNAIE
  // ==========================================================

  const formatMoney = useCallback(
    (value: number) => {
      return new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 0,
      }).format(value)
    },
    []
  )

  // ==========================================================
  // FORMAT DATE
  // ==========================================================

  const formatDate = useCallback(
    (value: string) => {
      if (!value) return "-"

      const date = new Date(value)

      if (Number.isNaN(date.getTime())) {
        return "-"
      }

      return date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    },
    []
  )

  // ==========================================================
  // CHARGER ETABLISSEMENT
  // ==========================================================

  const loadEstablishment = useCallback(
    async () => {
      const { data, error } = await supabase
        .from("etablissements")
        .select("*")
        .eq("id", establishmentId)
        .maybeSingle()

      if (error) {
        console.warn(
          "Erreur établissement:",
          error.message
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
    },
    [establishmentId]
  )

  // ==========================================================
  // COMPTER LES ELEMENTS
  // ==========================================================

  const countTable = useCallback(
    async (table: string) => {
      const { count, error } = await supabase
        .from(table)
        .select("*", {
          count: "exact",
          head: true,
        })
        .eq(
          "establishment_id",
          establishmentId
        )

      if (error) {
        console.warn(
          `Erreur table ${table}:`,
          error.message
        )

        return 0
      }

      return count || 0
    },
    [establishmentId]
  )

  // ==========================================================
  // CHARGER STATISTIQUES
  // ==========================================================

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

    let frais = 0
    let paiements = 0

    // --------------------------------------------------------
    // FRAIS
    // --------------------------------------------------------

    const fraisResponse = await supabase
      .from("frais_scolaires")
      .select("*")
      .eq(
        "establishment_id",
        establishmentId
      )

    if (
      !fraisResponse.error &&
      fraisResponse.data
    ) {
      frais = fraisResponse.data.reduce(
        (
          total: number,
          item: Record<string, unknown>
        ) => {
          return (
            total +
            (Number(item.montant) ||
              Number(item.montant_total) ||
              Number(item.total) ||
              0)
          )
        },
        0
      )
    }

    // --------------------------------------------------------
    // PAIEMENTS
    // --------------------------------------------------------

    const paiementsResponse = await supabase
      .from("paiements_scolaires")
      .select("*")
      .eq(
        "establishment_id",
        establishmentId
      )

    if (
      !paiementsResponse.error &&
      paiementsResponse.data
    ) {
      paiements =
        paiementsResponse.data.reduce(
          (
            total: number,
            item: Record<string, unknown>
          ) => {
            return (
              total +
              (Number(item.montant) ||
                Number(item.montant_paye) ||
                Number(item.montant_total) ||
                0)
            )
          },
          0
        )
    }

    setStats({
      eleves,
      enseignants,
      parents,
      classes,
      matieres,
      paiements,
      frais,
    })
  }, [countTable, establishmentId])

  // ==========================================================
  // CHARGER PRESENCES
  // ==========================================================

  const loadPresence = useCallback(
    async () => {
      const { data, error } = await supabase
        .from("presences")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId
        )

      if (error || !data) {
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

      data.forEach(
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

      setPresence({
        total: data.length,
        presents,
        absents,
        retards,
      })
    },
    [establishmentId]
  )

  // ==========================================================
  // CHARGER NOTES
  // ==========================================================

  const loadNotes = useCallback(
    async () => {
      const { data, error } = await supabase
        .from("notes")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId
        )

      if (error || !data) {
        setNotes({
          total: 0,
          notes: 0,
          moyenne: 0,
        })

        return
      }

      const valeurs: number[] = []

      data.forEach(
        (item: Record<string, unknown>) => {
          const valeur =
            Number(item.note) ||
            Number(item.valeur) ||
            Number(item.moyenne) ||
            0

          if (valeur > 0) {
            valeurs.push(valeur)
          }
        }
      )

      const moyenne =
        valeurs.length > 0
          ? valeurs.reduce(
              (total, value) =>
                total + value,
              0
            ) / valeurs.length
          : 0

      setNotes({
        total: data.length,
        notes: valeurs.length,
        moyenne,
      })
    },
    [establishmentId]
  )

  // ==========================================================
  // CHARGER ACTIVITES
  // ==========================================================

  const loadActivities = useCallback(
    async () => {
      const { data, error } = await supabase
        .from("journal_activites")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId
        )
        .order("created_at", {
          ascending: false,
        })
        .limit(8)

      if (error || !data) {
        setActivites([])
        return
      }

      const result: Activite[] =
        data.map(
          (
            item: Record<string, unknown>
          ) => ({
            id: String(
              item.id ||
                Math.random()
            ),
            titre: String(
              item.titre ||
                item.action ||
                "Activité"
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

      setActivites(result)
    },
    [establishmentId]
  )

  // ==========================================================
  // CHARGEMENT GLOBAL
  // ==========================================================

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true)
        } else {
          setLoading(true)
        }

        setError("")

        await Promise.all([
          loadEstablishment(),
          loadStats(),
          loadPresence(),
          loadNotes(),
          loadActivities(),
        ])
      } catch (err) {
        console.error(err)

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
      loadPresence,
      loadNotes,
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
  }, [
    establishmentId,
    loadDashboard,
  ])

  // ==========================================================
  // HORLOGE
  // ==========================================================

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDateActuelle(new Date())
    }, 1000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  // ==========================================================
  // CALCULS
  // ==========================================================

  const tauxPresence = useMemo(() => {
    if (!presence.total) return 0

    return Math.round(
      (presence.presents /
        presence.total) *
        100
    )
  }, [presence])

  const tauxPaiement = useMemo(() => {
    if (!stats.frais) return 0

    return Math.min(
      Math.round(
        (stats.paiements /
          stats.frais) *
          100
      ),
      100
    )
  }, [stats])

  const resteAPayer = useMemo(() => {
    return Math.max(
      stats.frais -
        stats.paiements,
      0
    )
  }, [stats])

  const indicateurs: Indicateur[] =
    useMemo(
      () => [
        {
          titre: "Présence scolaire",
          valeur: `${tauxPresence}%`,
          description:
            "Taux global de présence",
          icon: "📅",
          niveau:
            tauxPresence >= 90
              ? "excellent"
              : tauxPresence >= 75
              ? "bon"
              : "attention",
        },
        {
          titre: "Paiements scolaires",
          valeur: `${tauxPaiement}%`,
          description:
            "Frais déjà encaissés",
          icon: "💰",
          niveau:
            tauxPaiement >= 80
              ? "excellent"
              : tauxPaiement >= 60
              ? "bon"
              : "attention",
        },
        {
          titre: "Performance académique",
          valeur:
            notes.notes > 0
              ? `${notes.moyenne.toFixed(
                  1
                )}/20`
              : "—",
          description:
            "Moyenne générale",
          icon: "📝",
          niveau:
            notes.moyenne >= 14
              ? "excellent"
              : notes.moyenne >= 10
              ? "bon"
              : "attention",
        },
      ],
      [
        tauxPresence,
        tauxPaiement,
        notes,
      ]
    )

  // ==========================================================
  // LOADING
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            🎓
          </div>

          <h2 style={styles.loadingTitle}>
            Préparation du dashboard
          </h2>

          <p style={styles.loadingText}>
            La direction récupère les
            informations de l'établissement...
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
          HEADER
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
              Direction
            </div>

            <h1 style={styles.title}>
              🎓 Dashboard Direction
            </h1>

            <p style={styles.subtitle}>
              Pilotage stratégique de{" "}
              <strong>
                {nomEtablissement}
              </strong>
            </p>
          </div>
        </div>

        <div style={styles.headerRight}>
          <div style={styles.clockBox}>
            <span>
              {dateActuelle.toLocaleDateString(
                "fr-FR",
                {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }
              )}
            </span>

            <strong>
              {dateActuelle.toLocaleTimeString(
                "fr-FR"
              )}
            </strong>
          </div>

          <button
            type="button"
            onClick={() =>
              loadDashboard(true)
            }
            disabled={refreshing}
            style={{
              ...styles.refreshButton,
              opacity: refreshing
                ? 0.6
                : 1,
            }}
          >
            {refreshing
              ? "⟳ Actualisation..."
              : "🔄 Actualiser"}
          </button>
        </div>
      </header>

      {/* =====================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span style={styles.errorIcon}>
            ⚠️
          </span>

          <div>
            <strong>
              Attention
            </strong>

            <p>{error}</p>
          </div>
        </div>
      )}

      {/* =====================================================
          BANNIERE DIRECTION
      ====================================================== */}

      <section style={styles.hero}>
        <div style={styles.heroIcon}>
          🏫
        </div>

        <div style={styles.heroContent}>
          <span style={styles.heroLabel}>
            ESPACE DE DIRECTION
          </span>

          <h2 style={styles.heroTitle}>
            Vue stratégique de votre
            établissement
          </h2>

          <p style={styles.heroText}>
            Retrouvez ici les indicateurs
            essentiels permettant de suivre
            les activités pédagogiques,
            administratives et financières.
          </p>
        </div>

        <div style={styles.heroStats}>
          <span>
            Élèves
          </span>

          <strong>
            {formatNumber(stats.eleves)}
          </strong>

          <small>
            actuellement enregistrés
          </small>
        </div>
      </section>

      {/* =====================================================
          INDICATEURS PRINCIPAUX
      ====================================================== */}

      <section>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              📊 Indicateurs principaux
            </h2>

            <p style={styles.sectionSubtitle}>
              Situation actuelle de
              l'établissement
            </p>
          </div>
        </div>

        <div style={styles.mainStatsGrid}>
          <DirectionCard
            icon="🎒"
            title="Élèves"
            value={formatNumber(
              stats.eleves
            )}
            description="Effectif total"
            accent="#2563eb"
          />

          <DirectionCard
            icon="👨‍🏫"
            title="Enseignants"
            value={formatNumber(
              stats.enseignants
            )}
            description="Personnel enseignant"
            accent="#7c3aed"
          />

          <DirectionCard
            icon="👥"
            title="Parents"
            value={formatNumber(
              stats.parents
            )}
            description="Parents enregistrés"
            accent="#0891b2"
          />

          <DirectionCard
            icon="🏫"
            title="Classes"
            value={formatNumber(
              stats.classes
            )}
            description="Classes disponibles"
            accent="#059669"
          />

          <DirectionCard
            icon="📚"
            title="Matières"
            value={formatNumber(
              stats.matieres
            )}
            description="Matières configurées"
            accent="#d97706"
          />
        </div>
      </section>

      {/* =====================================================
          INDICATEURS DE PERFORMANCE
      ====================================================== */}

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>
              🎯 Indicateurs de performance
            </h2>

            <p style={styles.panelSubtitle}>
              Les principaux indicateurs de
              pilotage
            </p>
          </div>

          <span style={styles.panelBadge}>
            Direction
          </span>
        </div>

        <div style={styles.indicatorsGrid}>
          {indicateurs.map(
            (indicateur) => (
              <IndicatorCard
                key={indicateur.titre}
                data={indicateur}
              />
            )
          )}
        </div>
      </section>

      {/* =====================================================
          PRESENCES + FINANCES
      ====================================================== */}

      <div style={styles.twoColumns}>
        {/* PRESENCES */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                📅 Présences
              </h2>

              <p style={styles.panelSubtitle}>
                Suivi global des présences
              </p>
            </div>

            <div style={styles.bigPercentage}>
              {tauxPresence}%
            </div>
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
        </section>

        {/* FINANCES */}

        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2 style={styles.panelTitle}>
                💰 Finances scolaires
              </h2>

              <p style={styles.panelSubtitle}>
                Situation des frais et
                paiements
              </p>
            </div>

            <div style={styles.moneyIcon}>
              💵
            </div>
          </div>

          <FinanceRow
            icon="💰"
            label="Total des frais"
            value={formatMoney(
              stats.frais
            )}
          />

          <FinanceRow
            icon="💳"
            label="Total encaissé"
            value={formatMoney(
              stats.paiements
            )}
          />

          <FinanceRow
            icon="📌"
            label="Reste à payer"
            value={formatMoney(
              resteAPayer
            )}
            danger
          />

          <div style={styles.paymentProgress}>
            <div
              style={
                styles.paymentProgressTop
              }
            >
              <span>
                Taux d'encaissement
              </span>

              <strong>
                {tauxPaiement}%
              </strong>
            </div>

            <div
              style={styles.progressTrack}
            >
              <div
                style={{
                  ...styles.progressFill,
                  width: `${tauxPaiement}%`,
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* =====================================================
          PERFORMANCE ACADEMIQUE
      ====================================================== */}

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>
              📝 Performance académique
            </h2>

            <p style={styles.panelSubtitle}>
              Résumé des évaluations
              enregistrées
            </p>
          </div>

          <div style={styles.academicBadge}>
            🎓
          </div>
        </div>

        <div style={styles.academicGrid}>
          <AcademicCard
            icon="📝"
            title="Évaluations"
            value={formatNumber(
              notes.total
            )}
            description="Notes enregistrées"
          />

          <AcademicCard
            icon="📊"
            title="Notes valides"
            value={formatNumber(
              notes.notes
            )}
            description="Notes prises en compte"
          />

          <AcademicCard
            icon="⭐"
            title="Moyenne générale"
            value={
              notes.notes > 0
                ? `${notes.moyenne.toFixed(
                    1
                  )}/20`
                : "—"
            }
            description="Moyenne calculée"
          />
        </div>
      </section>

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
              Dernières opérations enregistrées
            </p>
          </div>

          <span style={styles.activityBadge}>
            {activites.length} activité
            {activites.length > 1
              ? "s"
              : ""}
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
              Les nouvelles activités
              apparaîtront ici
              automatiquement.
            </p>
          </div>
        ) : (
          <div style={styles.activityList}>
            {activites.map(
              (activity) => (
                <div
                  key={activity.id}
                  style={styles.activityItem}
                >
                  <div
                    style={
                      styles.activityIcon
                    }
                  >
                    {activity.icon}
                  </div>

                  <div
                    style={
                      styles.activityContent
                    }
                  >
                    <strong>
                      {activity.titre}
                    </strong>

                    <span>
                      {activity.description}
                    </span>
                  </div>

                  <time
                    style={
                      styles.activityDate
                    }
                  >
                    {formatDate(
                      activity.date
                    )}
                  </time>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* =====================================================
          RESUME FINAL
      ====================================================== */}

      <section style={styles.summaryCard}>
        <div style={styles.summaryIcon}>
          👔
        </div>

        <div>
          <span style={styles.summaryLabel}>
            RÉSUMÉ DE DIRECTION
          </span>

          <h3 style={styles.summaryTitle}>
            {stats.eleves > 0
              ? `L'établissement compte ${formatNumber(
                  stats.eleves
                )} élèves`
              : "Aucun élève enregistré"}
          </h3>

          <p style={styles.summaryText}>
            {stats.classes} classe
            {stats.classes > 1
              ? "s"
              : ""} •{" "}
            {stats.enseignants} enseignant
            {stats.enseignants > 1
              ? "s"
              : ""} •{" "}
            {stats.parents} parent
            {stats.parents > 1
              ? "s"
              : ""}
          </p>
        </div>

        <div style={styles.summaryDate}>
          Dernière actualisation
          <strong>
            {dateActuelle.toLocaleTimeString(
              "fr-FR"
            )}
          </strong>
        </div>
      </section>

      {/* =====================================================
          FOOTER
      ====================================================== */}

      <footer style={styles.footer}>
        <span>JM GESTION</span>
        <span>•</span>
        <span>Dashboard Direction</span>
        <span>•</span>
        <span>
          Gestion scolaire professionnelle
        </span>
      </footer>
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function DirectionCard({
  icon,
  title,
  value,
  description,
  accent,
}: {
  icon: string
  title: string
  value: string
  description: string
  accent: string
}) {
  return (
    <div
      style={{
        ...styles.directionCard,
        borderTopColor: accent,
      }}
    >
      <div
        style={{
          ...styles.directionIcon,
          backgroundColor: `${accent}16`,
        }}
      >
        {icon}
      </div>

      <div style={styles.directionBody}>
        <span style={styles.directionTitle}>
          {title}
        </span>

        <strong style={styles.directionValue}>
          {value}
        </strong>

        <span
          style={styles.directionDescription}
        >
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// INDICATEUR
// ============================================================

function IndicatorCard({
  data,
}: {
  data: Indicateur
}) {
  const status =
    data.niveau === "excellent"
      ? {
          label: "Excellent",
          className:
            styles.statusExcellent,
        }
      : data.niveau === "bon"
      ? {
          label: "Bon",
          className: styles.statusGood,
        }
      : {
          label: "Attention",
          className:
            styles.statusAttention,
        }

  return (
    <div style={styles.indicatorCard}>
      <div style={styles.indicatorTop}>
        <div style={styles.indicatorIcon}>
          {data.icon}
        </div>

        <span
          style={{
            ...styles.statusBadge,
            ...status.className,
          }}
        >
          {status.label}
        </span>
      </div>

      <span style={styles.indicatorTitle}>
        {data.titre}
      </span>

      <strong style={styles.indicatorValue}>
        {data.valeur}
      </strong>

      <span style={styles.indicatorDescription}>
        {data.description}
      </span>
    </div>
  )
}

// ============================================================
// MINI STAT
// ============================================================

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
      <span style={styles.miniIcon}>
        {icon}
      </span>

      <div>
        <span style={styles.miniLabel}>
          {label}
        </span>

        <strong style={styles.miniValue}>
          {value}
        </strong>
      </div>
    </div>
  )
}

// ============================================================
// FINANCE ROW
// ============================================================

function FinanceRow({
  icon,
  label,
  value,
  danger = false,
}: {
  icon: string
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <div style={styles.financeRow}>
      <div style={styles.financeLeft}>
        <span style={styles.financeIcon}>
          {icon}
        </span>

        <span>{label}</span>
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
// ACADEMIC CARD
// ============================================================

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
      <div style={styles.academicIcon}>
        {icon}
      </div>

      <div>
        <span style={styles.academicTitle}>
          {title}
        </span>

        <strong style={styles.academicValue}>
          {value}
        </strong>

        <span
          style={styles.academicDescription}
        >
          {description}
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
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#64748b",
    fontSize: "13px",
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

  clockBox: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "11px",
    padding: "9px 13px",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "2px",
    color: "#64748b",
    fontSize: "11px",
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

  errorIcon: {
    fontSize: "20px",
  },

  hero: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    background:
      "linear-gradient(135deg, #172554 0%, #1e3a8a 100%)",
    color: "#ffffff",
    padding: "26px",
    borderRadius: "20px",
    marginBottom: "28px",
    boxShadow:
      "0 18px 40px rgba(30, 58, 138, 0.16)",
  },

  heroIcon: {
    width: "65px",
    height: "65px",
    borderRadius: "17px",
    background:
      "rgba(255,255,255,0.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "31px",
    flexShrink: 0,
  },

  heroContent: {
    flex: 1,
  },

  heroLabel: {
    fontSize: "11px",
    fontWeight: 850,
    letterSpacing: "1.5px",
    color: "#bfdbfe",
  },

  heroTitle: {
    margin: "6px 0",
    fontSize: "23px",
    fontWeight: 850,
  },

  heroText: {
    margin: 0,
    color: "#dbeafe",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  heroStats: {
    minWidth: "170px",
    padding: "15px",
    borderRadius: "14px",
    background:
      "rgba(255,255,255,0.09)",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
  },

  sectionHeader: {
    marginBottom: "15px",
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

  mainStatsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "15px",
    marginBottom: "22px",
  },

  directionCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderTop: "4px solid",
    borderRadius: "16px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    boxShadow:
      "0 5px 18px rgba(15,23,42,0.045)",
  },

  directionIcon: {
    width: "50px",
    height: "50px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
    flexShrink: 0,
  },

  directionBody: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  directionTitle: {
    color: "#64748b",
    fontSize: "13px",
    fontWeight: 700,
  },

  directionValue: {
    fontSize: "25px",
    fontWeight: 850,
  },

  directionDescription: {
    color: "#94a3b8",
    fontSize: "11px",
  },

  panel: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 5px 18px rgba(15,23,42,0.045)",
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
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

  panelBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "12px",
    fontWeight: 750,
  },

  indicatorsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "15px",
  },

  indicatorCard: {
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    padding: "17px",
    background: "#f8fafc",
  },

  indicatorTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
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
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  indicatorValue: {
    display: "block",
    margin: "4px 0",
    fontSize: "25px",
    fontWeight: 850,
  },

  indicatorDescription: {
    color: "#94a3b8",
    fontSize: "11px",
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "20px",
  },

  bigPercentage: {
    fontSize: "26px",
    fontWeight: 850,
    color: "#16a34a",
  },

  presenceBar: {
    height: "12px",
    borderRadius: "999px",
    background: "#e2e8f0",
    overflow: "hidden",
    marginBottom: "20px",
  },

  presenceBarFill: {
    height: "100%",
    background:
      "linear-gradient(90deg, #16a34a, #22c55e)",
    borderRadius: "999px",
    transition: "width 0.5s ease",
  },

  presenceStats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: "10px",
  },

  miniStat: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "11px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  miniIcon: {
    fontSize: "17px",
  },

  miniLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "10px",
  },

  miniValue: {
    display: "block",
    fontSize: "16px",
  },

  moneyIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#ecfdf5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  financeRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "13px 0",
    borderBottom: "1px solid #f1f5f9",
  },

  financeLeft: {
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
    fontSize: "15px",
    color: "#0f172a",
  },

  financeDanger: {
    color: "#dc2626",
  },

  paymentProgress: {
    marginTop: "18px",
  },

  paymentProgressTop: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "7px",
    color: "#64748b",
    fontSize: "12px",
  },

  progressTrack: {
    height: "9px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    background: "#16a34a",
    borderRadius: "999px",
    transition: "width 0.5s ease",
  },

  academicBadge: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
  },

  academicGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
  },

  academicCard: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "17px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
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
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  academicValue: {
    display: "block",
    fontSize: "21px",
    margin: "2px 0",
  },

  academicDescription: {
    display: "block",
    color: "#94a3b8",
    fontSize: "11px",
  },

  activityBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#475569",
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
    borderBottom:
      "1px solid #f1f5f9",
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
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },

  activityDate: {
    color: "#94a3b8",
    fontSize: "11px",
    whiteSpace: "nowrap",
  },

  emptyState: {
    textAlign: "center",
    padding: "35px 20px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "38px",
    marginBottom: "8px",
  },

  summaryCard: {
    display: "flex",
    alignItems: "center",
    gap: "17px",
    background:
      "linear-gradient(135deg, #ffffff, #f8fafc)",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "21px",
    marginBottom: "20px",
  },

  summaryIcon: {
    width: "55px",
    height: "55px",
    borderRadius: "15px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
  },

  summaryLabel: {
    color: "#64748b",
    fontSize: "10px",
    fontWeight: 850,
    letterSpacing: "1px",
  },

  summaryTitle: {
    margin: "4px 0",
    fontSize: "18px",
  },

  summaryText: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
  },

  summaryDate: {
    marginLeft: "auto",
    textAlign: "right",
    color: "#94a3b8",
    fontSize: "11px",
  },

  footer: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    padding: "18px 10px 4px",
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
      "0 20px 50px rgba(15,23,42,0.08)",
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
    borderTopColor: "#1d4ed8",
    borderRadius: "50%",
    margin: "20px auto 0",
    animation:
      "jmDirectionSpin 0.8s linear infinite",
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