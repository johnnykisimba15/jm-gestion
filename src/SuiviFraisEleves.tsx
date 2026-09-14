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

type SuiviFraisElevesProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  classe_id: string | null
  statut: string
}

type Classe = {
  id: string
  nom: string
  niveau: string
}

type Frais = {
  id: string
  eleve_id: string | null
  classe_id: string | null
  libelle: string
  montant: number
  devise: string
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string | null
  montant: number
  devise: string
  date_paiement: string
  statut: string
}

type SuiviEleve = {
  eleve: Eleve
  classe: Classe | null

  totalDuCDF: number
  totalDuUSD: number

  totalPayeCDF: number
  totalPayeUSD: number

  resteCDF: number
  resteUSD: number

  pourcentageCDF: number
  pourcentageUSD: number

  pourcentageGlobal: number

  statut: "SOLDE" | "PARTIEL" | "IMPAYÉ"
}

// ============================================================
// OUTILS
// ============================================================

function toNumber(value: unknown): number {
  const result = Number(value)

  return Number.isFinite(result)
    ? result
    : 0
}

function text(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
}

function formatMoney(
  value: number,
  currency: string,
): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)} ${currency}`
}

function getStudentName(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function getStatus(
  totalDu: number,
  reste: number,
): "SOLDE" | "PARTIEL" | "IMPAYÉ" {
  if (totalDu <= 0 || reste <= 0) {
    return "SOLDE"
  }

  if (reste < totalDu) {
    return "PARTIEL"
  }

  return "IMPAYÉ"
}

function getPercentage(
  paye: number,
  du: number,
): number {
  if (du <= 0) {
    return 0
  }

  return Math.min(
    Math.max((paye / du) * 100, 0),
    100,
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function SuiviFraisEleves({
  establishmentId,
  onBack,
}: SuiviFraisElevesProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] =
    useState<Paiement[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] =
    useState(false)

  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] =
    useState("toutes")
  const [statusFilter, setStatusFilter] =
    useState("tous")

  const [selected, setSelected] =
    useState<SuiviEleve | null>(null)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData(
    showLoader = true,
  ) {
    if (showLoader) {
      setLoading(true)
    } else {
      setRefreshing(true)
    }

    setError("")

    try {
      const [
        elevesResult,
        classesResult,
        fraisResult,
        paiementsResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("classes")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("frais_scolaires")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          ),

        supabase
          .from("paiements_scolaires")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_paiement", {
            ascending: false,
          }),
      ])

      if (elevesResult.error) {
        throw new Error(
          `Élèves : ${elevesResult.error.message}`,
        )
      }

      if (classesResult.error) {
        throw new Error(
          `Classes : ${classesResult.error.message}`,
        )
      }

      if (fraisResult.error) {
        throw new Error(
          `Frais scolaires : ${fraisResult.error.message}`,
        )
      }

      if (paiementsResult.error) {
        throw new Error(
          `Paiements : ${paiementsResult.error.message}`,
        )
      }

      const elevesData =
        (elevesResult.data ??
          []) as Record<string, unknown>[]

      const classesData =
        (classesResult.data ??
          []) as Record<string, unknown>[]

      const fraisData =
        (fraisResult.data ??
          []) as Record<string, unknown>[]

      const paiementsData =
        (paiementsResult.data ??
          []) as Record<string, unknown>[]

      setEleves(
        elevesData.map((row) => ({
          id: String(row.id),
          nom: String(
            row.nom ?? "",
          ),
          postnom: String(
            row.postnom ?? "",
          ),
          prenom: String(
            row.prenom ?? "",
          ),
          classe_id:
            row.classe_id != null
              ? String(row.classe_id)
              : null,
          statut: String(
            row.statut ?? "actif",
          ),
        })),
      )

      setClasses(
        classesData.map((row) => ({
          id: String(row.id),
          nom: String(
            row.nom ?? "",
          ),
          niveau: String(
            row.niveau ?? "",
          ),
        })),
      )

      setFrais(
        fraisData.map((row) => ({
          id: String(row.id),
          eleve_id:
            row.eleve_id != null
              ? String(row.eleve_id)
              : null,
          classe_id:
            row.classe_id != null
              ? String(row.classe_id)
              : null,
          libelle: String(
            row.libelle ??
              row.nom ??
              row.designation ??
              "Frais scolaire",
          ),
          montant: toNumber(
            row.montant ??
              row.montant_du ??
              row.amount,
          ),
          devise: String(
            row.devise ??
              row.currency ??
              "CDF",
          ).toUpperCase(),
          actif:
            row.actif !== false,
        })),
      )

      setPaiements(
        paiementsData.map((row) => ({
          id: String(row.id),
          eleve_id:
            row.eleve_id != null
              ? String(row.eleve_id)
              : null,
          montant: toNumber(
            row.montant ??
              row.amount ??
              row.montant_paye,
          ),
          devise: String(
            row.devise ??
              row.currency ??
              "CDF",
          ).toUpperCase(),
          date_paiement: String(
            row.date_paiement ??
              row.date ??
              row.created_at ??
              "",
          ),
          statut: String(
            row.statut ??
              row.status ??
              "payé",
          ),
        })),
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Erreur lors du chargement des données.",
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // CALCUL DU SUIVI
  // ==========================================================

  const suivis = useMemo<
    SuiviEleve[]
  >(() => {
    const classMap = new Map(
      classes.map((item) => [
        item.id,
        item,
      ]),
    )

    return eleves.map((eleve) => {
      const fraisEleve = frais.filter(
        (item) =>
          item.actif &&
          (
            item.eleve_id ===
              eleve.id ||
            (
              item.eleve_id == null &&
              item.classe_id ===
                eleve.classe_id
            )
          ),
      )

      const fraisCDF =
        fraisEleve.filter(
          (item) =>
            text(item.devise) ===
            "cdf",
        )

      const fraisUSD =
        fraisEleve.filter(
          (item) =>
            text(item.devise) ===
              "usd" ||
            text(item.devise) ===
              "$",
        )

      const totalDuCDF =
        fraisCDF.reduce(
          (sum, item) =>
            sum + item.montant,
          0,
        )

      const totalDuUSD =
        fraisUSD.reduce(
          (sum, item) =>
            sum + item.montant,
          0,
        )

      const paiementsEleve =
        paiements.filter((item) => {
          if (
            item.eleve_id !==
            eleve.id
          ) {
            return false
          }

          const status =
            text(item.statut)

          return ![
            "annule",
            "annulé",
            "cancelled",
          ].includes(status)
        })

      const totalPayeCDF =
        paiementsEleve
          .filter(
            (item) =>
              text(item.devise) ===
              "cdf",
          )
          .reduce(
            (sum, item) =>
              sum + item.montant,
            0,
          )

      const totalPayeUSD =
        paiementsEleve
          .filter(
            (item) =>
              text(item.devise) ===
                "usd" ||
              text(item.devise) ===
                "$",
          )
          .reduce(
            (sum, item) =>
              sum + item.montant,
            0,
          )

      const resteCDF = Math.max(
        totalDuCDF -
          totalPayeCDF,
        0,
      )

      const resteUSD = Math.max(
        totalDuUSD -
          totalPayeUSD,
        0,
      )

      const pourcentageCDF =
        getPercentage(
          totalPayeCDF,
          totalDuCDF,
        )

      const pourcentageUSD =
        getPercentage(
          totalPayeUSD,
          totalDuUSD,
        )

      const totalDuGlobal =
        totalDuCDF +
        totalDuUSD

      const totalPayeGlobal =
        Math.min(
          totalDuGlobal,
          totalPayeCDF +
            totalPayeUSD,
        )

      const pourcentageGlobal =
        getPercentage(
          totalPayeGlobal,
          totalDuGlobal,
        )

      return {
        eleve,
        classe:
          eleve.classe_id
            ? classMap.get(
                eleve.classe_id,
              ) ?? null
            : null,

        totalDuCDF,
        totalDuUSD,

        totalPayeCDF,
        totalPayeUSD,

        resteCDF,
        resteUSD,

        pourcentageCDF,
        pourcentageUSD,

        pourcentageGlobal,

        statut: getStatus(
          totalDuGlobal,
          resteCDF +
            resteUSD,
        ),
      }
    })
  }, [
    eleves,
    classes,
    frais,
    paiements,
  ])

  // ==========================================================
  // FILTRES
  // ==========================================================

  const filtered = useMemo(() => {
    const query =
      text(search)

    return suivis.filter(
      (item) => {
        const studentName =
          text(
            getStudentName(
              item.eleve,
            ),
          )

        const className =
          text(
            item.classe?.nom,
          )

        const matchesSearch =
          !query ||
          studentName.includes(
            query,
          ) ||
          className.includes(
            query,
          )

        const matchesClass =
          classeFilter ===
            "toutes" ||
          item.eleve.classe_id ===
            classeFilter

        const matchesStatus =
          statusFilter ===
            "tous" ||
          item.statut ===
            statusFilter

        return (
          matchesSearch &&
          matchesClass &&
          matchesStatus
        )
      },
    )
  }, [
    suivis,
    search,
    classeFilter,
    statusFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total =
      suivis.length

    const soldes =
      suivis.filter(
        (item) =>
          item.statut ===
          "SOLDE",
      ).length

    const partiels =
      suivis.filter(
        (item) =>
          item.statut ===
          "PARTIEL",
      ).length

    const impayes =
      suivis.filter(
        (item) =>
          item.statut ===
          "IMPAYÉ",
      ).length

    const duCDF =
      suivis.reduce(
        (sum, item) =>
          sum + item.totalDuCDF,
        0,
      )

    const duUSD =
      suivis.reduce(
        (sum, item) =>
          sum + item.totalDuUSD,
        0,
      )

    const payeCDF =
      suivis.reduce(
        (sum, item) =>
          sum + item.totalPayeCDF,
        0,
      )

    const payeUSD =
      suivis.reduce(
        (sum, item) =>
          sum + item.totalPayeUSD,
        0,
      )

    const resteCDF =
      suivis.reduce(
        (sum, item) =>
          sum + item.resteCDF,
        0,
      )

    const resteUSD =
      suivis.reduce(
        (sum, item) =>
          sum + item.resteUSD,
        0,
      )

    return {
      total,
      soldes,
      partiels,
      impayes,
      duCDF,
      duUSD,
      payeCDF,
      payeUSD,
      resteCDF,
      resteUSD,
    }
  }, [suivis])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printPage() {
    window.print()
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.loadingIcon}>
          👨‍🎓
        </div>

        <h2>
          Suivi frais élèves
        </h2>

        <p>
          Chargement des situations
          financières...
        </p>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div
      className="suivi-frais-page"
      style={styles.page}
    >
      {/* ======================================================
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
            <div style={styles.eyebrow}>
              💰 FINANCES SCOLAIRES
            </div>

            <h1 style={styles.title}>
              Suivi frais élèves
            </h1>

            <p style={styles.subtitle}>
              Suivez les frais, paiements
              et soldes de chaque élève.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void loadData(false)
            }
            disabled={refreshing}
            style={styles.secondaryButton}
          >
            {refreshing
              ? "Actualisation..."
              : "↻ Actualiser"}
          </button>

          <button
            type="button"
            onClick={printPage}
            style={styles.primaryButton}
          >
            🖨️ Imprimer
          </button>
        </div>
      </header>

      {/* ======================================================
          ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <strong>
            ⚠️ Attention
          </strong>

          <span>{error}</span>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          title="Élèves"
          value={String(stats.total)}
          description="élèves suivis"
        />

        <StatCard
          icon="✅"
          title="Soldés"
          value={String(stats.soldes)}
          description="aucun reste"
        />

        <StatCard
          icon="🟠"
          title="Partiels"
          value={String(stats.partiels)}
          description="paiement en cours"
        />

        <StatCard
          icon="🔴"
          title="Impayés"
          value={String(stats.impayes)}
          description="aucun paiement"
        />
      </section>

      {/* ======================================================
          RÉSUMÉ
      ====================================================== */}

      <section style={styles.summaryGrid}>
        <SummaryCard
          icon="📋"
          title="Montant total dû"
          cdf={stats.duCDF}
          usd={stats.duUSD}
        />

        <SummaryCard
          icon="💳"
          title="Montant total payé"
          cdf={stats.payeCDF}
          usd={stats.payeUSD}
        />

        <SummaryCard
          icon="⚠️"
          title="Reste à payer"
          cdf={stats.resteCDF}
          usd={stats.resteUSD}
        />
      </section>

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.filterTop}>
          <div>
            <h2 style={styles.sectionTitle}>
              Suivi individuel
            </h2>

            <p style={styles.sectionSubtitle}>
              {filtered.length} élève(s)
              affiché(s)
            </p>
          </div>
        </div>

        <div
          className="suivi-frais-filters"
          style={styles.filters}
        >
          <div style={styles.searchBox}>
            <span style={styles.searchIcon}>
              🔍
            </span>

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Rechercher un élève ou une classe..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={classeFilter}
            onChange={(event) =>
              setClasseFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="toutes">
              Toutes les classes
            </option>

            {classes.map((classe) => (
              <option
                key={classe.id}
                value={classe.id}
              >
                {classe.nom}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value,
              )
            }
            style={styles.select}
          >
            <option value="tous">
              Tous les statuts
            </option>

            <option value="SOLDE">
              Soldé
            </option>

            <option value="PARTIEL">
              Partiel
            </option>

            <option value="IMPAYÉ">
              Impayé
            </option>
          </select>
        </div>
      </section>

      {/* ======================================================
          TABLE
      ====================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>
                  Élève
                </th>

                <th style={styles.th}>
                  Classe
                </th>

                <th style={styles.th}>
                  Total dû
                </th>

                <th style={styles.th}>
                  Payé
                </th>

                <th style={styles.th}>
                  Reste
                </th>

                <th style={styles.th}>
                  Progression
                </th>

                <th style={styles.th}>
                  Statut
                </th>

                <th style={styles.th}>
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={styles.emptyCell}
                  >
                    <div style={styles.emptyIcon}>
                      🔎
                    </div>

                    <strong>
                      Aucun élève trouvé
                    </strong>

                    <span>
                      Modifiez vos critères
                      de recherche.
                    </span>
                  </td>
                </tr>
              ) : (
                filtered.map(
                  (item) => (
                    <StudentRow
                      key={
                        item.eleve.id
                      }
                      item={item}
                      onDetails={() =>
                        setSelected(
                          item,
                        )
                      }
                    />
                  ),
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ======================================================
          MODAL
      ====================================================== */}

      {selected && (
        <StudentDetails
          item={selected}
          onClose={() =>
            setSelected(null)
          }
        />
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
          style={styles.statDescription}
        >
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// SUMMARY CARD
// ============================================================

function SummaryCard({
  icon,
  title,
  cdf,
  usd,
}: {
  icon: string
  title: string
  cdf: number
  usd: number
}) {
  return (
    <div style={styles.summaryCard}>
      <div style={styles.summaryIcon}>
        {icon}
      </div>

      <div>
        <span style={styles.summaryTitle}>
          {title}
        </span>

        <div style={styles.summaryAmounts}>
          <strong>
            {formatMoney(
              cdf,
              "CDF",
            )}
          </strong>

          <strong>
            {formatMoney(
              usd,
              "USD",
            )}
          </strong>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// STUDENT ROW
// ============================================================

function StudentRow({
  item,
  onDetails,
}: {
  item: SuiviEleve
  onDetails: () => void
}) {
  return (
    <tr>
      <td style={styles.td}>
        <div style={styles.studentCell}>
          <div style={styles.avatar}>
            {item.eleve.prenom
              .charAt(0)
              .toUpperCase() ||
              "E"}
          </div>

          <div>
            <strong>
              {getStudentName(
                item.eleve,
              )}
            </strong>

            <small>
              {item.eleve.statut ||
                "Actif"}
            </small>
          </div>
        </div>
      </td>

      <td style={styles.td}>
        {item.classe?.nom ||
          "Non affectée"}
      </td>

      <td style={styles.td}>
        <MoneyLines
          cdf={item.totalDuCDF}
          usd={item.totalDuUSD}
        />
      </td>

      <td style={styles.td}>
        <MoneyLines
          cdf={item.totalPayeCDF}
          usd={item.totalPayeUSD}
        />
      </td>

      <td style={styles.td}>
        {item.resteCDF === 0 &&
        item.resteUSD === 0 ? (
          <span style={styles.paidText}>
            ✓ Soldé
          </span>
        ) : (
          <MoneyLines
            cdf={item.resteCDF}
            usd={item.resteUSD}
            danger
          />
        )}
      </td>

      <td style={styles.td}>
        <div style={styles.progressCell}>
          <div
            style={styles.progressTrack}
          >
            <div
              style={{
                ...styles.progressBar,
                width: `${item.pourcentageGlobal}%`,
              }}
            />
          </div>

          <strong>
            {Math.round(
              item.pourcentageGlobal,
            )}
            %
          </strong>
        </div>
      </td>

      <td style={styles.td}>
        <StatusBadge
          status={item.statut}
        />
      </td>

      <td style={styles.td}>
        <button
          type="button"
          onClick={onDetails}
          style={styles.detailsButton}
        >
          👁️ Détail
        </button>
      </td>
    </tr>
  )
}

// ============================================================
// MONEY LINES
// ============================================================

function MoneyLines({
  cdf,
  usd,
  danger = false,
}: {
  cdf: number
  usd: number
  danger?: boolean
}) {
  return (
    <div
      style={{
        ...styles.moneyLines,
        ...(danger
          ? styles.moneyDanger
          : {}),
      }}
    >
      {cdf > 0 && (
        <span>
          {formatMoney(cdf, "CDF")}
        </span>
      )}

      {usd > 0 && (
        <span>
          {formatMoney(usd, "USD")}
        </span>
      )}

      {cdf === 0 &&
        usd === 0 && (
          <span>—</span>
        )}
    </div>
  )
}

// ============================================================
// STATUS BADGE
// ============================================================

function StatusBadge({
  status,
}: {
  status: SuiviEleve["statut"]
}) {
  const config = {
    SOLDE: {
      icon: "✓",
      label: "Soldé",
      style: styles.badgeSuccess,
    },

    PARTIEL: {
      icon: "!",
      label: "Partiel",
      style: styles.badgeWarning,
    },

    IMPAYÉ: {
      icon: "×",
      label: "Impayé",
      style: styles.badgeDanger,
    },
  }

  const current =
    config[status]

  return (
    <span
      style={{
        ...styles.badge,
        ...current.style,
      }}
    >
      {current.icon}{" "}
      {current.label}
    </span>
  )
}

// ============================================================
// MODAL DÉTAILS
// ============================================================

function StudentDetails({
  item,
  onClose,
}: {
  item: SuiviEleve
  onClose: () => void
}) {
  return (
    <div
      style={styles.overlay}
      onMouseDown={(event) => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose()
        }
      }}
    >
      <div style={styles.modal}>
        <div style={styles.modalHeader}>
          <div>
            <span
              style={styles.modalEyebrow}
            >
              SUIVI FINANCIER
            </span>

            <h2 style={styles.modalTitle}>
              {getStudentName(
                item.eleve,
              )}
            </h2>

            <p style={styles.modalSubtitle}>
              {item.classe?.nom ||
                "Classe non affectée"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
          >
            ×
          </button>
        </div>

        <div style={styles.profile}>
          <div style={styles.bigAvatar}>
            {item.eleve.prenom
              .charAt(0)
              .toUpperCase() ||
              "E"}
          </div>

          <div>
            <strong>
              {getStudentName(
                item.eleve,
              )}
            </strong>

            <span>
              Classe :{" "}
              {item.classe?.nom ||
                "Non affectée"}
            </span>

            <span>
              Statut :{" "}
              {item.eleve.statut ||
                "Actif"}
            </span>
          </div>
        </div>

        <div style={styles.detailGrid}>
          <DetailCard
            title="Total dû"
            cdf={item.totalDuCDF}
            usd={item.totalDuUSD}
          />

          <DetailCard
            title="Total payé"
            cdf={item.totalPayeCDF}
            usd={item.totalPayeUSD}
          />

          <DetailCard
            title="Reste à payer"
            cdf={item.resteCDF}
            usd={item.resteUSD}
            danger
          />
        </div>

        <div style={styles.progressSection}>
          <div
            style={styles.progressHeader}
          >
            <strong>
              Progression globale
            </strong>

            <strong>
              {Math.round(
                item.pourcentageGlobal,
              )}
              %
            </strong>
          </div>

          <div
            style={styles.progressLargeTrack}
          >
            <div
              style={{
                ...styles.progressLargeBar,
                width: `${item.pourcentageGlobal}%`,
              }}
            />
          </div>
        </div>

        <div style={styles.currencySection}>
          <h3
            style={
              styles.currencySectionTitle
            }
          >
            Situation par devise
          </h3>

          <div style={styles.currencyGrid}>
            <CurrencyDetail
              currency="CDF"
              total={item.totalDuCDF}
              paid={item.totalPayeCDF}
              remaining={
                item.resteCDF
              }
              percentage={
                item.pourcentageCDF
              }
            />

            <CurrencyDetail
              currency="USD"
              total={item.totalDuUSD}
              paid={item.totalPayeUSD}
              remaining={
                item.resteUSD
              }
              percentage={
                item.pourcentageUSD
              }
            />
          </div>
        </div>

        <div style={styles.modalStatus}>
          <StatusBadge
            status={item.statut}
          />
        </div>

        <div style={styles.modalFooter}>
          <button
            type="button"
            onClick={() =>
              window.print()
            }
            style={styles.primaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={onClose}
            style={styles.secondaryButton}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DETAIL CARD
// ============================================================

function DetailCard({
  title,
  cdf,
  usd,
  danger = false,
}: {
  title: string
  cdf: number
  usd: number
  danger?: boolean
}) {
  return (
    <div
      style={{
        ...styles.detailCard,
        ...(danger
          ? styles.detailCardDanger
          : {}),
      }}
    >
      <span>{title}</span>

      <strong>
        {formatMoney(
          cdf,
          "CDF",
        )}
      </strong>

      <strong>
        {formatMoney(
          usd,
          "USD",
        )}
      </strong>
    </div>
  )
}

// ============================================================
// CURRENCY DETAIL
// ============================================================

function CurrencyDetail({
  currency,
  total,
  paid,
  remaining,
  percentage,
}: {
  currency: string
  total: number
  paid: number
  remaining: number
  percentage: number
}) {
  return (
    <div style={styles.currencyCard}>
      <div style={styles.currencyHeader}>
        <strong>
          {currency}
        </strong>

        <span>
          {Math.round(
            percentage,
          )}
          %
        </span>
      </div>

      <div style={styles.currencyRows}>
        <div>
          <span>Total dû</span>
          <strong>
            {formatMoney(
              total,
              currency,
            )}
          </strong>
        </div>

        <div>
          <span>Payé</span>
          <strong>
            {formatMoney(
              paid,
              currency,
            )}
          </strong>
        </div>

        <div>
          <span>Reste</span>
          <strong
            style={{
              color:
                remaining > 0
                  ? "#dc2626"
                  : "#16a34a",
            }}
          >
            {formatMoney(
              remaining,
              currency,
            )}
          </strong>
        </div>
      </div>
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
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: 24,
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  loadingPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
    color: "#172033",
  },

  loadingIcon: {
    width: 70,
    height: 70,
    borderRadius: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#e8eefc",
    fontSize: 32,
    marginBottom: 15,
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    flexWrap: "wrap",
    marginBottom: 24,
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 17,
  },

  backButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 15px",
    borderRadius: 12,
    cursor: "pointer",
    fontWeight: 750,
  },

  eyebrow: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 850,
    letterSpacing: 1.1,
    marginBottom: 4,
  },

  title: {
    margin: 0,
    fontSize: 30,
    fontWeight: 850,
    lineHeight: 1.2,
  },

  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  headerActions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 750,
  },

  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    padding: 14,
    borderRadius: 14,
    marginBottom: 18,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 15,
    marginBottom: 16,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 18,
    display: "flex",
    alignItems: "center",
    gap: 13,
    boxShadow:
      "0 6px 20px rgba(15,23,42,.05)",
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 23,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },

  statTitle: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: 700,
  },

  statValue: {
    fontSize: 25,
    lineHeight: 1.1,
  },

  statDescription: {
    fontSize: 11,
    color: "#94a3b8",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(250px, 1fr))",
    gap: 15,
    marginBottom: 20,
  },

  summaryCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 19,
    display: "flex",
    alignItems: "center",
    gap: 14,
    boxShadow:
      "0 6px 20px rgba(15,23,42,.04)",
  },

  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
  },

  summaryTitle: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 800,
  },

  summaryAmounts: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    marginTop: 5,
    fontSize: 14,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
  },

  filterTop: {
    marginBottom: 15,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 850,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 2fr) minmax(180px, 1fr) minmax(180px, 1fr)",
    gap: 10,
  },

  searchBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },

  searchIcon: {
    position: "absolute",
    left: 13,
    fontSize: 15,
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe2ea",
    borderRadius: 11,
    padding: "12px 12px 12px 38px",
    outline: "none",
    fontSize: 14,
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe2ea",
    borderRadius: 11,
    padding: 12,
    background: "#ffffff",
    color: "#334155",
    outline: "none",
    fontSize: 13,
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 6px 20px rgba(15,23,42,.04)",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 1100,
    borderCollapse: "collapse",
  },

  th: {
    background: "#f8fafc",
    color: "#64748b",
    padding: "14px 15px",
    textAlign: "left",
    fontSize: 11,
    fontWeight: 850,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    borderBottom:
      "1px solid #e2e8f0",
  },

  td: {
    padding: "14px 15px",
    borderBottom:
      "1px solid #edf1f5",
    fontSize: 13,
    verticalAlign: "middle",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: "#e8eefc",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  moneyLines: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    fontSize: 12,
  },

  moneyDanger: {
    color: "#dc2626",
    fontWeight: 750,
  },

  paidText: {
    color: "#16a34a",
    fontWeight: 800,
  },

  progressCell: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 115,
  },

  progressTrack: {
    width: 75,
    height: 7,
    borderRadius: 20,
    overflow: "hidden",
    background: "#e2e8f0",
  },

  progressBar: {
    height: "100%",
    borderRadius: 20,
    background: "#16a34a",
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "6px 9px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 850,
  },

  badgeSuccess: {
    background: "#dcfce7",
    color: "#166534",
  },

  badgeWarning: {
    background: "#fef3c7",
    color: "#92400e",
  },

  badgeDanger: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  detailsButton: {
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    color: "#2563eb",
    borderRadius: 9,
    padding: "7px 11px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 12,
  },

  emptyCell: {
    padding: 60,
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 10,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background:
      "rgba(15,23,42,.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  modal: {
    width: "min(780px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 22,
    padding: 24,
    boxShadow:
      "0 30px 80px rgba(15,23,42,.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 20,
  },

  modalEyebrow: {
    color: "#2563eb",
    fontSize: 11,
    fontWeight: 850,
    letterSpacing: 1,
  },

  modalTitle: {
    margin: "5px 0 2px",
    fontSize: 24,
  },

  modalSubtitle: {
    margin: 0,
    color: "#64748b",
    fontSize: 13,
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    border: "1px solid #dbe2ea",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: 22,
  },

  profile: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    background: "#f8fafc",
    borderRadius: 15,
    padding: 16,
    marginBottom: 18,
  },

  bigAvatar: {
    width: 55,
    height: 55,
    borderRadius: 16,
    background: "#e8eefc",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    fontWeight: 850,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: 12,
    marginBottom: 18,
  },

  detailCard: {
    padding: 16,
    borderRadius: 15,
    border: "1px solid #e2e8f0",
    background: "#f8fafc",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },

  detailCardDanger: {
    background: "#fff7f7",
    borderColor: "#fecaca",
  },

  progressSection: {
    background: "#f8fafc",
    padding: 17,
    borderRadius: 15,
    marginBottom: 18,
  },

  progressHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 9,
    fontSize: 13,
  },

  progressLargeTrack: {
    width: "100%",
    height: 10,
    borderRadius: 20,
    overflow: "hidden",
    background: "#e2e8f0",
  },

  progressLargeBar: {
    height: "100%",
    borderRadius: 20,
    background: "#16a34a",
  },

  currencySection: {
    marginBottom: 15,
  },

  currencySectionTitle: {
    margin: "0 0 10px",
    fontSize: 15,
  },

  currencyGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, 1fr)",
    gap: 12,
  },

  currencyCard: {
    border: "1px solid #e2e8f0",
    borderRadius: 15,
    padding: 15,
  },

  currencyHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  currencyRows: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
  },

  modalStatus: {
    display: "flex",
    justifyContent: "center",
    margin: "18px 0",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    borderTop:
      "1px solid #e2e8f0",
    paddingTop: 17,
  },
}

// ============================================================
// RESPONSIVE + IMPRESSION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "suivi-frais-eleves-style",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "suivi-frais-eleves-style"

  style.innerHTML = `
    @media (max-width: 850px) {
      .suivi-frais-filters {
        grid-template-columns: 1fr !important;
      }
    }

    @media (max-width: 700px) {
      .suivi-frais-page {
        padding: 14px !important;
      }
    }

    @media print {
      body {
        background: white !important;
      }

      button {
        display: none !important;
      }

      .suivi-frais-page {
        padding: 0 !important;
        background: white !important;
      }
    }
  `

  document.head.appendChild(style)
}