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

interface DashboardSuccursalesProps {
  establishmentId: string
  onBack: () => void
}

type Periode = "jour" | "mois" | "annee"

type Succursale = {
  id: string
  establishment_id: string
  nom: string
  code?: string | null
  ville?: string | null
  adresse?: string | null
  telephone?: string | null
  email?: string | null
  responsable?: string | null
  description?: string | null
  actif: boolean
  created_at?: string
}

type Mouvement = {
  id: string
  establishment_id: string
  succursale_id: string
  type: "vente" | "depense" | "paiement" | "autre"
  montant: number
  devise: string
  libelle?: string | null
  date_mouvement: string
  created_at?: string
}

type SuccursaleStat = {
  succursale: Succursale
  ventesCDF: number
  ventesUSD: number
  depensesCDF: number
  depensesUSD: number
  paiementsCDF: number
  paiementsUSD: number
  autresCDF: number
  autresUSD: number
  nombreVentes: number
  nombreDepenses: number
  nombrePaiements: number
  nombreAutres: number
  beneficeCDF: number
  beneficeUSD: number
}

// ============================================================
// CONSTANTES
// ============================================================

const PERIODES: {
  value: Periode
  label: string
}[] = [
  {
    value: "jour",
    label: "Aujourd'hui",
  },
  {
    value: "mois",
    label: "Ce mois",
  },
  {
    value: "annee",
    label: "Cette année",
  },
]

// ============================================================
// HELPERS
// ============================================================

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value || 0)
}

function formatMoney(
  value: number,
  devise: string,
): string {
  return `${formatNumber(value)} ${devise}`
}

function getStartDate(period: Periode): string {
  const now = new Date()

  if (period === "jour") {
    return now.toISOString().slice(0, 10)
  }

  if (period === "mois") {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    )
      .toISOString()
      .slice(0, 10)
  }

  return new Date(
    now.getFullYear(),
    0,
    1,
  )
    .toISOString()
    .slice(0, 10)
}

function getEndDate(): string {
  return new Date()
    .toISOString()
    .slice(0, 10)
}

function getInitialStats(
  succursale: Succursale,
): SuccursaleStat {
  return {
    succursale,

    ventesCDF: 0,
    ventesUSD: 0,

    depensesCDF: 0,
    depensesUSD: 0,

    paiementsCDF: 0,
    paiementsUSD: 0,

    autresCDF: 0,
    autresUSD: 0,

    nombreVentes: 0,
    nombreDepenses: 0,
    nombrePaiements: 0,
    nombreAutres: 0,

    beneficeCDF: 0,
    beneficeUSD: 0,
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DashboardSuccursales({
  establishmentId,
  onBack,
}: DashboardSuccursalesProps) {
  // ----------------------------------------------------------
  // STATES
  // ----------------------------------------------------------

  const [succursales, setSuccursales] = useState<
    Succursale[]
  >([])

  const [mouvements, setMouvements] = useState<
    Mouvement[]
  >([])

  const [periode, setPeriode] =
    useState<Periode>("mois")

  const [recherche, setRecherche] =
    useState("")

  const [succursaleSelectionnee, setSuccursaleSelectionnee] =
    useState<string>("toutes")

  const [chargement, setChargement] =
    useState(true)

  const [erreur, setErreur] =
    useState("")

  const [actualise, setActualise] =
    useState(false)

  // ----------------------------------------------------------
  // CHARGEMENT DES SUCCURSALES
  // ----------------------------------------------------------

  const chargerSuccursales = useCallback(
    async () => {
      const { data, error } = await supabase
        .from("succursales")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("nom", {
          ascending: true,
        })

      if (error) {
        throw error
      }

      setSuccursales(
        (data || []) as Succursale[],
      )
    },
    [establishmentId],
  )

  // ----------------------------------------------------------
  // CHARGEMENT DES MOUVEMENTS
  // ----------------------------------------------------------

  const chargerMouvements = useCallback(
    async () => {
      const debut = getStartDate(periode)
      const fin = getEndDate()

      const { data, error } = await supabase
        .from("succursales_mouvements")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .gte("date_mouvement", debut)
        .lte("date_mouvement", fin)
        .order("date_mouvement", {
          ascending: false,
        })

      if (error) {
        // La table peut ne pas encore exister.
        // Dans ce cas, on garde simplement les
        // statistiques des succursales à zéro.
        console.warn(
          "succursales_mouvements:",
          error.message,
        )

        setMouvements([])
        return
      }

      setMouvements(
        (data || []) as Mouvement[],
      )
    },
    [establishmentId, periode],
  )

  // ----------------------------------------------------------
  // CHARGEMENT GLOBAL
  // ----------------------------------------------------------

  const chargerDonnees = useCallback(
    async () => {
      try {
        setChargement(true)
        setErreur("")

        await Promise.all([
          chargerSuccursales(),
          chargerMouvements(),
        ])
      } catch (error) {
        console.error(error)

        setErreur(
          error instanceof Error
            ? error.message
            : "Impossible de charger les données.",
        )
      } finally {
        setChargement(false)
      }
    },
    [
      chargerSuccursales,
      chargerMouvements,
    ],
  )

  useEffect(() => {
    chargerDonnees()
  }, [chargerDonnees])

  // ----------------------------------------------------------
  // ACTUALISATION
  // ----------------------------------------------------------

  async function actualiser() {
    setActualise(true)

    await chargerDonnees()

    setTimeout(() => {
      setActualise(false)
    }, 600)
  }

  // ----------------------------------------------------------
  // STATISTIQUES PAR SUCCURSALE
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    const resultat = new Map<
      string,
      SuccursaleStat
    >()

    succursales.forEach((succursale) => {
      resultat.set(
        succursale.id,
        getInitialStats(succursale),
      )
    })

    mouvements.forEach((mouvement) => {
      const stat = resultat.get(
        mouvement.succursale_id,
      )

      if (!stat) {
        return
      }

      const montant = Number(
        mouvement.montant || 0,
      )

      const devise =
        (
          mouvement.devise || "USD"
        ).toUpperCase()

      if (mouvement.type === "vente") {
        if (devise === "CDF") {
          stat.ventesCDF += montant
        } else {
          stat.ventesUSD += montant
        }

        stat.nombreVentes += 1
      }

      if (mouvement.type === "depense") {
        if (devise === "CDF") {
          stat.depensesCDF += montant
        } else {
          stat.depensesUSD += montant
        }

        stat.nombreDepenses += 1
      }

      if (mouvement.type === "paiement") {
        if (devise === "CDF") {
          stat.paiementsCDF += montant
        } else {
          stat.paiementsUSD += montant
        }

        stat.nombrePaiements += 1
      }

      if (mouvement.type === "autre") {
        if (devise === "CDF") {
          stat.autresCDF += montant
        } else {
          stat.autresUSD += montant
        }

        stat.nombreAutres += 1
      }
    })

    resultat.forEach((stat) => {
      stat.beneficeCDF =
        stat.ventesCDF -
        stat.depensesCDF

      stat.beneficeUSD =
        stat.ventesUSD -
        stat.depensesUSD
    })

    return Array.from(
      resultat.values(),
    )
  }, [succursales, mouvements])

  // ----------------------------------------------------------
  // FILTRAGE
  // ----------------------------------------------------------

  const statistiquesFiltrees = useMemo(() => {
    const rechercheNormalisee =
      recherche.trim().toLowerCase()

    return statistiques.filter((stat) => {
      const correspondSuccursale =
        succursaleSelectionnee ===
          "toutes" ||
        stat.succursale.id ===
          succursaleSelectionnee

      if (!correspondSuccursale) {
        return false
      }

      if (!rechercheNormalisee) {
        return true
      }

      const texte = [
        stat.succursale.nom,
        stat.succursale.code,
        stat.succursale.ville,
        stat.succursale.responsable,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return texte.includes(
        rechercheNormalisee,
      )
    })
  }, [
    statistiques,
    recherche,
    succursaleSelectionnee,
  ])

  // ----------------------------------------------------------
  // STATISTIQUES GÉNÉRALES
  // ----------------------------------------------------------

  const resume = useMemo(() => {
    return statistiques.reduce(
      (total, stat) => {
        total.ventesCDF += stat.ventesCDF
        total.ventesUSD += stat.ventesUSD

        total.depensesCDF +=
          stat.depensesCDF

        total.depensesUSD +=
          stat.depensesUSD

        total.paiementsCDF +=
          stat.paiementsCDF

        total.paiementsUSD +=
          stat.paiementsUSD

        total.beneficeCDF +=
          stat.beneficeCDF

        total.beneficeUSD +=
          stat.beneficeUSD

        total.nombreVentes +=
          stat.nombreVentes

        total.nombreDepenses +=
          stat.nombreDepenses

        total.nombrePaiements +=
          stat.nombrePaiements

        return total
      },
      {
        ventesCDF: 0,
        ventesUSD: 0,

        depensesCDF: 0,
        depensesUSD: 0,

        paiementsCDF: 0,
        paiementsUSD: 0,

        beneficeCDF: 0,
        beneficeUSD: 0,

        nombreVentes: 0,
        nombreDepenses: 0,
        nombrePaiements: 0,
      },
    )
  }, [statistiques])

  // ----------------------------------------------------------
  // CLASSEMENT
  // ----------------------------------------------------------

  const classement = useMemo(() => {
    return [...statistiques]
      .sort((a, b) => {
        const totalA =
          a.ventesUSD +
          a.ventesCDF

        const totalB =
          b.ventesUSD +
          b.ventesCDF

        return totalB - totalA
      })
      .slice(0, 5)
  }, [statistiques])

  // ----------------------------------------------------------
  // PERIODE LABEL
  // ----------------------------------------------------------

  const periodeLabel =
    PERIODES.find(
      (item) =>
        item.value === periode,
    )?.label || "Ce mois"

  // ============================================================
  // AFFICHAGE CHARGEMENT
  // ============================================================

  if (chargement) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            📊
          </div>

          <h2 style={styles.loadingTitle}>
            Chargement du dashboard...
          </h2>

          <p style={styles.loadingText}>
            Préparation des statistiques des
            succursales.
          </p>
        </div>
      </div>
    )
  }

  // ============================================================
  // RENDER
  // ============================================================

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
              📊
            </div>

            <div>
              <h1 style={styles.title}>
                Dashboard succursales
              </h1>

              <p style={styles.subtitle}>
                Suivez les performances de vos
                succursales en un seul endroit.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={actualiser}
          style={styles.refreshButton}
          disabled={actualise}
        >
          {actualise
            ? "⏳ Actualisation..."
            : "🔄 Actualiser"}
        </button>
      </div>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {erreur && (
        <div style={styles.errorBox}>
          <strong>⚠️ Attention</strong>

          <span>{erreur}</span>
        </div>
      )}

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <div style={styles.filterCard}>
        <div style={styles.filterGroup}>
          <label style={styles.label}>
            Période
          </label>

          <div style={styles.periodButtons}>
            {PERIODES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  setPeriode(item.value)
                }
                style={{
                  ...styles.periodButton,
                  ...(periode ===
                  item.value
                    ? styles.periodButtonActive
                    : {}),
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div style={styles.filterGroup}>
          <label style={styles.label}>
            Succursale
          </label>

          <select
            value={succursaleSelectionnee}
            onChange={(event) =>
              setSuccursaleSelectionnee(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="toutes">
              Toutes les succursales
            </option>

            {succursales.map(
              (succursale) => (
                <option
                  key={succursale.id}
                  value={succursale.id}
                >
                  {succursale.nom}
                </option>
              ),
            )}
          </select>
        </div>

        <div style={styles.filterGroupSearch}>
          <label style={styles.label}>
            Rechercher
          </label>

          <input
            type="text"
            value={recherche}
            onChange={(event) =>
              setRecherche(
                event.target.value,
              )
            }
            placeholder="Nom, ville, responsable..."
            style={styles.input}
          />
        </div>
      </div>

      {/* ======================================================
          PERIODE
      ====================================================== */}

      <div style={styles.periodInfo}>
        <span>
          📅 Période analysée :
        </span>

        <strong>{periodeLabel}</strong>
      </div>

      {/* ======================================================
          CARTES PRINCIPALES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="🏢"
          title="Succursales"
          value={String(
            succursales.length,
          )}
          description={`${succursales.filter(
            (item) => item.actif,
          ).length} actives`}
        />

        <StatCard
          icon="💰"
          title="Chiffre d'affaires"
          value={formatMoney(
            resume.ventesUSD,
            "USD",
          )}
          description={`${formatNumber(
            resume.ventesCDF,
          )} CDF`}
        />

        <StatCard
          icon="💸"
          title="Dépenses"
          value={formatMoney(
            resume.depensesUSD,
            "USD",
          )}
          description={`${formatNumber(
            resume.depensesCDF,
          )} CDF`}
        />

        <StatCard
          icon="📈"
          title="Bénéfice"
          value={formatMoney(
            resume.beneficeUSD,
            "USD",
          )}
          description={`${formatNumber(
            resume.beneficeCDF,
          )} CDF`}
        />
      </div>

      {/* ======================================================
          ACTIVITÉ
      ====================================================== */}

      <div style={styles.activityGrid}>
        <InfoCard
          icon="🛒"
          title="Ventes"
          value={formatNumber(
            resume.nombreVentes,
          )}
          description="Opérations enregistrées"
        />

        <InfoCard
          icon="💳"
          title="Paiements"
          value={formatNumber(
            resume.nombrePaiements,
          )}
          description="Paiements enregistrés"
        />

        <InfoCard
          icon="🧾"
          title="Dépenses"
          value={formatNumber(
            resume.nombreDepenses,
          )}
          description="Dépenses enregistrées"
        />

        <InfoCard
          icon="🟢"
          title="Succursales actives"
          value={formatNumber(
            succursales.filter(
              (item) => item.actif,
            ).length,
          )}
          description="Succursales opérationnelles"
        />
      </div>

      {/* ======================================================
          PERFORMANCE
      ====================================================== */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Performance des succursales
            </h2>

            <p style={styles.sectionSubtitle}>
              Comparaison des ventes, dépenses et
              bénéfices.
            </p>
          </div>
        </div>

        {statistiquesFiltrees.length ===
        0 ? (
          <EmptyState />
        ) : (
          <div style={styles.branchGrid}>
            {statistiquesFiltrees.map(
              (stat) => (
                <SuccursaleCard
                  key={
                    stat.succursale.id
                  }
                  stat={stat}
                />
              ),
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          CLASSEMENT
      ====================================================== */}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              🏆 Classement des succursales
            </h2>

            <p style={styles.sectionSubtitle}>
              Les meilleures performances selon
              le chiffre d'affaires.
            </p>
          </div>
        </div>

        {classement.length === 0 ? (
          <EmptyState />
        ) : (
          <div style={styles.rankingCard}>
            {classement.map(
              (stat, index) => {
                const position =
                  index + 1

                return (
                  <div
                    key={
                      stat.succursale.id
                    }
                    style={
                      styles.rankingRow
                    }
                  >
                    <div
                      style={
                        styles.rankingPosition
                      }
                    >
                      {position === 1
                        ? "🥇"
                        : position === 2
                        ? "🥈"
                        : position ===
                          3
                        ? "🥉"
                        : `#${position}`}
                    </div>

                    <div
                      style={
                        styles.rankingInfo
                      }
                    >
                      <strong>
                        {
                          stat
                            .succursale
                            .nom
                        }
                      </strong>

                      <span>
                        {stat.succursale
                          .ville ||
                          "Ville non définie"}
                      </span>
                    </div>

                    <div
                      style={
                        styles.rankingValue
                      }
                    >
                      <strong>
                        {formatMoney(
                          stat.ventesUSD,
                          "USD",
                        )}
                      </strong>

                      <span>
                        {formatNumber(
                          stat.ventesCDF,
                        )}{" "}
                        CDF
                      </span>
                    </div>
                  </div>
                )
              },
            )}
          </div>
        )}
      </section>

      {/* ======================================================
          INFORMATIONS
      ====================================================== */}

      <section style={styles.infoSection}>
        <div style={styles.infoIcon}>
          💡
        </div>

        <div>
          <h3 style={styles.infoTitle}>
            À propos des statistiques
          </h3>

          <p style={styles.infoText}>
            Les indicateurs financiers sont
            calculés à partir des mouvements
            associés à chaque succursale.
            Les ventes diminuées des dépenses
            permettent d'obtenir le bénéfice.
          </p>

          <p style={styles.infoText}>
            Les données apparaîtront
            automatiquement lorsque les modules
            Ventes, Dépenses et Paiements seront
            reliés aux succursales.
          </p>
        </div>
      </section>
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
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

        <span style={styles.statDescription}>
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CARTE INFO
// ============================================================

function InfoCard({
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
    <div style={styles.infoCardSmall}>
      <div style={styles.infoCardIcon}>
        {icon}
      </div>

      <div>
        <span style={styles.infoCardTitle}>
          {title}
        </span>

        <strong style={styles.infoCardValue}>
          {value}
        </strong>

        <span
          style={
            styles.infoCardDescription
          }
        >
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// CARTE SUCCURSALE
// ============================================================

function SuccursaleCard({
  stat,
}: {
  stat: SuccursaleStat
}) {
  const totalOperations =
    stat.nombreVentes +
    stat.nombreDepenses +
    stat.nombrePaiements +
    stat.nombreAutres

  return (
    <div style={styles.branchCard}>
      <div style={styles.branchHeader}>
        <div>
          <div style={styles.branchTitleRow}>
            <div style={styles.branchIcon}>
              🏢
            </div>

            <div>
              <h3 style={styles.branchTitle}>
                {stat.succursale.nom}
              </h3>

              <p style={styles.branchMeta}>
                {stat.succursale.code
                  ? `Code : ${stat.succursale.code}`
                  : stat.succursale.ville ||
                    "Succursale"}
              </p>
            </div>
          </div>
        </div>

        <span
          style={{
            ...styles.statusBadge,
            ...(stat.succursale.actif
              ? styles.statusActive
              : styles.statusInactive),
          }}
        >
          {stat.succursale.actif
            ? "Active"
            : "Inactive"}
        </span>
      </div>

      <div style={styles.branchMetrics}>
        <div style={styles.branchMetric}>
          <span>Ventes USD</span>

          <strong>
            {formatMoney(
              stat.ventesUSD,
              "USD",
            )}
          </strong>
        </div>

        <div style={styles.branchMetric}>
          <span>Ventes CDF</span>

          <strong>
            {formatNumber(
              stat.ventesCDF,
            )}{" "}
            CDF
          </strong>
        </div>

        <div style={styles.branchMetric}>
          <span>Dépenses USD</span>

          <strong>
            {formatMoney(
              stat.depensesUSD,
              "USD",
            )}
          </strong>
        </div>

        <div style={styles.branchMetric}>
          <span>Dépenses CDF</span>

          <strong>
            {formatNumber(
              stat.depensesCDF,
            )}{" "}
            CDF
          </strong>
        </div>
      </div>

      <div style={styles.branchProfit}>
        <div>
          <span>Bénéfice USD</span>

          <strong>
            {formatMoney(
              stat.beneficeUSD,
              "USD",
            )}
          </strong>
        </div>

        <div>
          <span>Bénéfice CDF</span>

          <strong>
            {formatNumber(
              stat.beneficeCDF,
            )}{" "}
            CDF
          </strong>
        </div>
      </div>

      <div style={styles.branchFooter}>
        <span>
          🛒 {stat.nombreVentes} ventes
        </span>

        <span>
          🧾 {stat.nombreDepenses} dépenses
        </span>

        <span>
          💳 {stat.nombrePaiements} paiements
        </span>

        <span>
          📊 {totalOperations} opérations
        </span>
      </div>
    </div>
  )
}

// ============================================================
// EMPTY STATE
// ============================================================

function EmptyState() {
  return (
    <div style={styles.emptyState}>
      <div style={styles.emptyIcon}>
        📊
      </div>

      <h3 style={styles.emptyTitle}>
        Aucune donnée disponible
      </h3>

      <p style={styles.emptyText}>
        Aucune succursale ne correspond aux
        critères sélectionnés ou aucune donnée
        financière n'est encore enregistrée.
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
    fontSize: "28px",
    background:
      "linear-gradient(135deg, #2563eb, #4f46e5)",
    boxShadow:
      "0 12px 28px rgba(37, 99, 235, 0.20)",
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

  refreshButton: {
    border: "none",
    borderRadius: "12px",
    padding: "12px 18px",
    background: "#172033",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow:
      "0 8px 20px rgba(15, 23, 42, 0.15)",
  },

  errorBox: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
    flexWrap: "wrap",
    padding: "14px 16px",
    marginBottom: "18px",
    borderRadius: "14px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
  },

  filterCard: {
    display: "grid",
    gridTemplateColumns:
      "minmax(180px, 0.8fr) minmax(220px, 1fr) minmax(240px, 1.2fr)",
    gap: "16px",
    padding: "18px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    boxShadow:
      "0 8px 30px rgba(15, 23, 42, 0.05)",
    marginBottom: "14px",
  },

  filterGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  filterGroupSearch: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 800,
    color: "#475569",
  },

  periodButtons: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
  },

  periodButton: {
    border: "1px solid #dbe3ee",
    background: "#f8fafc",
    color: "#475569",
    borderRadius: "10px",
    padding: "9px 11px",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 700,
  },

  periodButtonActive: {
    background: "#2563eb",
    borderColor: "#2563eb",
    color: "#ffffff",
  },

  select: {
    width: "100%",
    height: "42px",
    padding: "0 12px",
    borderRadius: "10px",
    border: "1px solid #dbe3ee",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    boxSizing: "border-box",
  },

  input: {
    width: "100%",
    height: "42px",
    padding: "0 12px",
    borderRadius: "10px",
    border: "1px solid #dbe3ee",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    boxSizing: "border-box",
  },

  periodInfo: {
    display: "flex",
    gap: "7px",
    alignItems: "center",
    padding: "12px 15px",
    marginBottom: "18px",
    color: "#475569",
    fontSize: "13px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "16px",
    marginBottom: "16px",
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
      "0 8px 30px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    fontSize: "23px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },

  statTitle: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#64748b",
  },

  statValue: {
    fontSize: "21px",
    fontWeight: 800,
    color: "#172033",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  statDescription: {
    fontSize: "11px",
    color: "#94a3b8",
  },

  activityGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "26px",
  },

  infoCardSmall: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
  },

  infoCardIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
    fontSize: "20px",
    flexShrink: 0,
  },

  infoCardTitle: {
    display: "block",
    fontSize: "12px",
    color: "#64748b",
    fontWeight: 700,
  },

  infoCardValue: {
    display: "block",
    marginTop: "2px",
    fontSize: "19px",
    color: "#172033",
    fontWeight: 800,
  },

  infoCardDescription: {
    display: "block",
    marginTop: "2px",
    fontSize: "10px",
    color: "#94a3b8",
  },

  section: {
    marginBottom: "28px",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "14px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
    color: "#172033",
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  branchGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
  },

  branchCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "18px",
    boxShadow:
      "0 8px 30px rgba(15, 23, 42, 0.05)",
  },

  branchHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "12px",
    marginBottom: "18px",
  },

  branchTitleRow: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
  },

  branchIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eef2ff",
    fontSize: "21px",
  },

  branchTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
  },

  branchMeta: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  statusBadge: {
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusActive: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusInactive: {
    background: "#f1f5f9",
    color: "#64748b",
  },

  branchMetrics: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "10px",
    marginBottom: "12px",
  },

  branchMetric: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    padding: "11px",
    borderRadius: "11px",
    background: "#f8fafc",
  },

  branchProfit: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "10px",
    padding: "13px",
    marginBottom: "12px",
    borderRadius: "12px",
    background:
      "linear-gradient(135deg, #ecfdf5, #f0fdf4)",
    border: "1px solid #bbf7d0",
  },

  branchFooter: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    paddingTop: "12px",
    borderTop: "1px solid #eef2f7",
    color: "#64748b",
    fontSize: "11px",
  },

  rankingCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow:
      "0 8px 30px rgba(15, 23, 42, 0.05)",
  },

  rankingRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    padding: "15px 18px",
    borderBottom: "1px solid #eef2f7",
  },

  rankingPosition: {
    width: "40px",
    minWidth: "40px",
    textAlign: "center",
    fontSize: "18px",
    fontWeight: 800,
  },

  rankingInfo: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },

  rankingValue: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "3px",
  },

  infoSection: {
    display: "flex",
    gap: "14px",
    padding: "18px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "16px",
    marginBottom: "20px",
  },

  infoIcon: {
    fontSize: "24px",
    flexShrink: 0,
  },

  infoTitle: {
    margin: 0,
    fontSize: "15px",
    fontWeight: 800,
    color: "#1e3a8a",
  },

  infoText: {
    margin: "6px 0 0",
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  emptyState: {
    textAlign: "center",
    padding: "50px 20px",
    background: "#ffffff",
    border: "1px dashed #cbd5e1",
    borderRadius: "18px",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
  },

  emptyText: {
    maxWidth: "550px",
    margin: "8px auto 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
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
}

// ============================================================
// RESPONSIVE
// ============================================================

if (
  typeof document !==
  "undefined"
) {
  const styleId =
    "dashboard-succursales-responsive"

  if (
    !document.getElementById(
      styleId,
    )
  ) {
    const style =
      document.createElement(
        "style",
      )

    style.id = styleId

    style.textContent = `
      @media (max-width: 1100px) {
        .dashboard-succursales-page {
          padding: 18px !important;
        }
      }

      @media (max-width: 900px) {
        .dashboard-succursales-page {
          padding: 15px !important;
        }
      }
    `

    document.head.appendChild(style)
  }
}