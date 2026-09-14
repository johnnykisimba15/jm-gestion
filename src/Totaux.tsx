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

type Eleve = {
  id: string
  nom?: string | null
  postnom?: string | null
  prenom?: string | null
  classe_id?: string | null
  statut?: string | null
}

type Classe = {
  id: string
  nom?: string | null
  niveau?: string | null
}

type Frais = {
  id: string
  eleve_id?: string | null
  classe_id?: string | null
  libelle?: string | null
  montant?: number | null
  montant_du?: number | null
  amount?: number | null
  devise?: string | null
  actif?: boolean | null
  obligatoire?: boolean | null
}

type Paiement = {
  id: string
  eleve_id?: string | null
  montant?: number | null
  montant_paye?: number | null
  amount?: number | null
  devise?: string | null
  date_paiement?: string | null
  statut?: string | null
}

type Devise = {
  id: string
  code: string
  nom?: string | null
  symbole?: string | null
  taux_vers_cdf?: number | null
  actif?: boolean | null
}

type Props = {
  establishmentId: string
  onBack: () => void
}

type CurrencyTotals = {
  du: number
  paye: number
  reste: number
  taux: number
}

// ============================================================
// UTILITAIRES
// ============================================================

function numberValue(
  value: unknown,
): number {
  const number = Number(value)

  return Number.isFinite(number)
    ? number
    : 0
}

function normalizeCurrency(
  value: unknown,
): string {
  const currency = String(
    value ?? "CDF",
  )
    .trim()
    .toUpperCase()

  if (
    currency === "$" ||
    currency === "US$" ||
    currency === "DOLLAR" ||
    currency === "DOLLARS"
  ) {
    return "USD"
  }

  if (
    currency === "FC" ||
    currency === "FCFA" ||
    currency === "FRANC"
  ) {
    return "CDF"
  }

  return currency || "CDF"
}

function formatMoney(
  value: number,
): string {
  return new Intl.NumberFormat(
    "fr-FR",
    {
      maximumFractionDigits: 2,
    },
  ).format(value)
}

function formatPercent(
  value: number,
): string {
  return `${Math.max(
    0,
    Math.min(100, value),
  ).toFixed(1)} %`
}

function studentName(
  eleve: Eleve,
): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || "Élève sans nom"
}

function isCancelled(
  statut: unknown,
): boolean {
  const value = String(
    statut ?? "",
  )
    .trim()
    .toLowerCase()

  return [
    "annule",
    "annulé",
    "annulée",
    "annulee",
    "cancelled",
    "cancel",
  ].includes(value)
}

function emptyCurrency(): CurrencyTotals {
  return {
    du: 0,
    paye: 0,
    reste: 0,
    taux: 0,
  }
}

// ============================================================
// COMPOSANT
// ============================================================

export default function Totaux({
  establishmentId,
  onBack,
}: Props) {
  const [eleves, setEleves] = useState<Eleve[]>(
    [],
  )

  const [classes, setClasses] = useState<Classe[]>(
    [],
  )

  const [frais, setFrais] = useState<Frais[]>(
    [],
  )

  const [paiements, setPaiements] =
    useState<Paiement[]>([])

  const [devises, setDevises] =
    useState<Devise[]>([])

  const [loading, setLoading] =
    useState(true)

  const [errorMessage, setErrorMessage] =
    useState("")

  const [message, setMessage] =
    useState("")

  const [search, setSearch] =
    useState("")

  const [selectedClasse, setSelectedClasse] =
    useState("TOUTES")

  const [selectedCurrency, setSelectedCurrency] =
    useState("TOUTES")

  const [period, setPeriod] =
    useState("TOUTE")

  const [refreshing, setRefreshing] =
    useState(false)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadData = useCallback(
    async () => {
      if (!establishmentId) {
        setLoading(false)
        return
      }

      setLoading(true)
      setErrorMessage("")

      try {
        const [
          elevesResult,
          classesResult,
          fraisResult,
          paiementsResult,
          devisesResult,
        ] = await Promise.all([
          supabase
            .from("eleves")
            .select(
              "id, nom, postnom, prenom, classe_id, statut",
            )
            .eq(
              "establishment_id",
              establishmentId,
            ),

          supabase
            .from("classes")
            .select(
              "id, nom, niveau",
            )
            .eq(
              "establishment_id",
              establishmentId,
            ),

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
            ),

          supabase
            .from("devises_taux")
            .select("*")
            .eq(
              "establishment_id",
              establishmentId,
            ),
        ])

        if (elevesResult.error) {
          throw elevesResult.error
        }

        if (classesResult.error) {
          throw classesResult.error
        }

        if (fraisResult.error) {
          throw fraisResult.error
        }

        if (paiementsResult.error) {
          throw paiementsResult.error
        }

        if (devisesResult.error) {
          throw devisesResult.error
        }

        setEleves(
          (elevesResult.data ??
            []) as Eleve[],
        )

        setClasses(
          (classesResult.data ??
            []) as Classe[],
        )

        setFrais(
          (fraisResult.data ??
            []) as Frais[],
        )

        setPaiements(
          (paiementsResult.data ??
            []) as Paiement[],
        )

        setDevises(
          (devisesResult.data ??
            []) as Devise[],
        )
      } catch (error) {
        console.error(
          "Erreur chargement totaux :",
          error,
        )

        setErrorMessage(
          "Impossible de charger les données financières. Vérifie les tables Supabase utilisées par les modules financiers.",
        )
      } finally {
        setLoading(false)
      }
    },
    [establishmentId],
  )

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // ACTUALISATION
  // ==========================================================

  async function refresh() {
    setRefreshing(true)
    setMessage("")

    await loadData()

    setRefreshing(false)
    setMessage(
      "Les totaux ont été actualisés.",
    )
  }

  // ==========================================================
  // FILTRAGE DES ÉLÈVES
  // ==========================================================

  const filteredEleves = useMemo(() => {
    const term = search
      .trim()
      .toLowerCase()

    return eleves.filter((eleve) => {
      const name =
        studentName(eleve).toLowerCase()

      const matchesSearch =
        !term ||
        name.includes(term)

      const matchesClasse =
        selectedClasse === "TOUTES" ||
        eleve.classe_id ===
          selectedClasse

      return (
        matchesSearch &&
        matchesClasse
      )
    })
  }, [
    eleves,
    search,
    selectedClasse,
  ])

  const filteredEleveIds = useMemo(
    () =>
      new Set(
        filteredEleves.map(
          (eleve) => eleve.id,
        ),
      ),
    [filteredEleves],
  )

  // ==========================================================
  // PÉRIODE
  // ==========================================================

  function paymentMatchesPeriod(
    paiement: Paiement,
  ): boolean {
    if (period === "TOUTE") {
      return true
    }

    if (!paiement.date_paiement) {
      return false
    }

    const date = new Date(
      paiement.date_paiement,
    )

    if (Number.isNaN(date.getTime())) {
      return false
    }

    const now = new Date()

    if (period === "MOIS") {
      return (
        date.getFullYear() ===
          now.getFullYear() &&
        date.getMonth() ===
          now.getMonth()
      )
    }

    if (period === "ANNEE") {
      return (
        date.getFullYear() ===
        now.getFullYear()
      )
    }

    return true
  }

  // ==========================================================
  // TOTALS
  // ==========================================================

  const totals = useMemo(() => {
    const cdf = emptyCurrency()
    const usd = emptyCurrency()

    for (const eleve of filteredEleves) {
      const eleveFrais =
        frais.filter(
          (item) =>
            item.actif !== false &&
            (
              item.eleve_id ===
                eleve.id ||
              (
                !item.eleve_id &&
                item.classe_id ===
                  eleve.classe_id
              )
            ),
        )

      for (const item of eleveFrais) {
        const currency =
          normalizeCurrency(
            item.devise,
          )

        const amount =
          numberValue(
            item.montant ??
              item.montant_du ??
              item.amount,
          )

        if (currency === "USD") {
          usd.du += amount
        } else {
          cdf.du += amount
        }
      }
    }

    const filteredPayments =
      paiements.filter(
        (paiement) =>
          paiement.eleve_id &&
          filteredEleveIds.has(
            paiement.eleve_id,
          ) &&
          !isCancelled(
            paiement.statut,
          ) &&
          paymentMatchesPeriod(
            paiement,
          ),
      )

    for (const paiement of filteredPayments) {
      const currency =
        normalizeCurrency(
          paiement.devise,
        )

      const amount =
        numberValue(
          paiement.montant ??
            paiement.montant_paye ??
            paiement.amount,
        )

      if (currency === "USD") {
        usd.paye += amount
      } else {
        cdf.paye += amount
      }
    }

    cdf.reste = Math.max(
      0,
      cdf.du - cdf.paye,
    )

    usd.reste = Math.max(
      0,
      usd.du - usd.paye,
    )

    cdf.taux =
      cdf.du > 0
        ? (cdf.paye / cdf.du) * 100
        : 0

    usd.taux =
      usd.du > 0
        ? (usd.paye / usd.du) * 100
        : 0

    return {
      cdf,
      usd,
      eleves: filteredEleves.length,
      paiements: filteredPayments.length,
    }
  }, [
    filteredEleves,
    filteredEleveIds,
    frais,
    paiements,
    period,
  ])

  // ==========================================================
  // TAUX GLOBAL
  // ==========================================================

  const globalRate = useMemo(() => {
    const totalDu =
      totals.cdf.du +
      totals.usd.du

    const totalPaye =
      totals.cdf.paye +
      totals.usd.paye

    if (totalDu <= 0) {
      return 0
    }

    return (
      (totalPaye / totalDu) *
      100
    )
  }, [totals])

  // ==========================================================
  // ÉTAT DES ÉLÈVES
  // ==========================================================

  const studentStatuses = useMemo(() => {
    let soldes = 0
    let partiels = 0
    let impayes = 0

    for (const eleve of filteredEleves) {
      let duCDF = 0
      let duUSD = 0

      let payeCDF = 0
      let payeUSD = 0

      const eleveFrais =
        frais.filter(
          (item) =>
            item.actif !== false &&
            (
              item.eleve_id ===
                eleve.id ||
              (
                !item.eleve_id &&
                item.classe_id ===
                  eleve.classe_id
              )
            ),
        )

      for (const item of eleveFrais) {
        const currency =
          normalizeCurrency(
            item.devise,
          )

        const amount =
          numberValue(
            item.montant ??
              item.montant_du ??
              item.amount,
          )

        if (currency === "USD") {
          duUSD += amount
        } else {
          duCDF += amount
        }
      }

      for (const paiement of paiements) {
        if (
          paiement.eleve_id !==
            eleve.id ||
          isCancelled(
            paiement.statut,
          ) ||
          !paymentMatchesPeriod(
            paiement,
          )
        ) {
          continue
        }

        const currency =
          normalizeCurrency(
            paiement.devise,
          )

        const amount =
          numberValue(
            paiement.montant ??
              paiement.montant_paye ??
              paiement.amount,
          )

        if (currency === "USD") {
          payeUSD += amount
        } else {
          payeCDF += amount
        }
      }

      const resteCDF =
        Math.max(
          0,
          duCDF - payeCDF,
        )

      const resteUSD =
        Math.max(
          0,
          duUSD - payeUSD,
        )

      const duTotal =
        duCDF + duUSD

      const resteTotal =
        resteCDF + resteUSD

      if (duTotal <= 0) {
        continue
      }

      if (resteTotal <= 0) {
        soldes++
      } else if (
        payeCDF > 0 ||
        payeUSD > 0
      ) {
        partiels++
      } else {
        impayes++
      }
    }

    return {
      soldes,
      partiels,
      impayes,
    }
  }, [
    filteredEleves,
    frais,
    paiements,
    period,
  ])

  // ==========================================================
  // TOTALS PAR CLASSE
  // ==========================================================

  const classTotals = useMemo(() => {
    return classes
      .map((classe) => {
        const classEleves =
          filteredEleves.filter(
            (eleve) =>
              eleve.classe_id ===
              classe.id,
          )

        let duCDF = 0
        let duUSD = 0
        let payeCDF = 0
        let payeUSD = 0

        for (const eleve of classEleves) {
          const eleveFrais =
            frais.filter(
              (item) =>
                item.actif !== false &&
                (
                  item.eleve_id ===
                    eleve.id ||
                  (
                    !item.eleve_id &&
                    item.classe_id ===
                      classe.id
                  )
                ),
            )

          for (const item of eleveFrais) {
            const currency =
              normalizeCurrency(
                item.devise,
              )

            const amount =
              numberValue(
                item.montant ??
                  item.montant_du ??
                  item.amount,
              )

            if (
              currency ===
              "USD"
            ) {
              duUSD += amount
            } else {
              duCDF += amount
            }
          }

          for (const paiement of paiements) {
            if (
              paiement.eleve_id !==
                eleve.id ||
              isCancelled(
                paiement.statut,
              ) ||
              !paymentMatchesPeriod(
                paiement,
              )
            ) {
              continue
            }

            const currency =
              normalizeCurrency(
                paiement.devise,
              )

            const amount =
              numberValue(
                paiement.montant ??
                  paiement.montant_paye ??
                  paiement.amount,
              )

            if (
              currency ===
              "USD"
            ) {
              payeUSD += amount
            } else {
              payeCDF += amount
            }
          }
        }

        const totalDu =
          duCDF + duUSD

        const totalPaye =
          payeCDF + payeUSD

        const taux =
          totalDu > 0
            ? (totalPaye /
                totalDu) *
              100
            : 0

        return {
          id: classe.id,
          nom:
            classe.nom ||
            classe.niveau ||
            "Classe",
          eleves:
            classEleves.length,
          duCDF,
          duUSD,
          payeCDF,
          payeUSD,
          resteCDF: Math.max(
            0,
            duCDF - payeCDF,
          ),
          resteUSD: Math.max(
            0,
            duUSD - payeUSD,
          ),
          taux,
        }
      })
      .filter(
        (item) =>
          item.eleves > 0 ||
          item.duCDF > 0 ||
          item.duUSD > 0,
      )
      .sort(
        (a, b) =>
          b.taux - a.taux,
      )
  }, [
    classes,
    filteredEleves,
    frais,
    paiements,
    period,
  ])

  // ==========================================================
  // DEVISES
  // ==========================================================

  const activeCurrencies =
    useMemo(
      () =>
        devises.filter(
          (item) =>
            item.actif !== false,
        ),
      [devises],
    )

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printPage() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* =====================================================
          HEADER
      ===================================================== */}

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
              JM GESTION
            </div>

            <h1 style={styles.title}>
              🧮 Totaux financiers
            </h1>

            <p style={styles.subtitle}>
              Synthèse générale des frais et
              paiements scolaires
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={refresh}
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

      {/* =====================================================
          MESSAGES
      ===================================================== */}

      {message && (
        <div style={styles.successMessage}>
          ✓ {message}
        </div>
      )}

      {errorMessage && (
        <div style={styles.errorMessage}>
          ⚠️ {errorMessage}
        </div>
      )}

      {/* =====================================================
          FILTRES
      ===================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.filterTitle}>
          🔎 Filtres de synthèse
        </div>

        <div style={styles.filtersGrid}>
          <div style={styles.field}>
            <label style={styles.label}>
              Rechercher un élève
            </label>

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Nom, postnom ou prénom..."
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Classe
            </label>

            <select
              value={selectedClasse}
              onChange={(event) =>
                setSelectedClasse(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="TOUTES">
                Toutes les classes
              </option>

              {classes.map((classe) => (
                <option
                  key={classe.id}
                  value={classe.id}
                >
                  {classe.nom ||
                    classe.niveau ||
                    "Classe"}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Devise
            </label>

            <select
              value={selectedCurrency}
              onChange={(event) =>
                setSelectedCurrency(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="TOUTES">
                Toutes les devises
              </option>

              <option value="CDF">
                CDF
              </option>

              <option value="USD">
                USD
              </option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>
              Période des paiements
            </label>

            <select
              value={period}
              onChange={(event) =>
                setPeriod(
                  event.target.value,
                )
              }
              style={styles.input}
            >
              <option value="TOUTE">
                Toute la période
              </option>

              <option value="MOIS">
                Mois en cours
              </option>

              <option value="ANNEE">
                Année en cours
              </option>
            </select>
          </div>
        </div>

        <div style={styles.filterInfo}>
          {filteredEleves.length} élève
          {filteredEleves.length !== 1
            ? "s"
            : ""} sélectionné
          {filteredEleves.length !== 1
            ? "s"
            : ""}
        </div>
      </section>

      {loading ? (
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            ⟳
          </div>

          <strong>
            Calcul des totaux...
          </strong>

          <span>
            Chargement des données
            financières
          </span>
        </div>
      ) : (
        <>
          {/* =================================================
              GRANDES CARTES
          ================================================= */}

          <section style={styles.mainCards}>
            <div
              style={{
                ...styles.mainCard,
                ...styles.cardCDF,
              }}
            >
              <div style={styles.mainCardTop}>
                <div
                  style={
                    styles.mainCardIcon
                  }
                >
                  FC
                </div>

                <span style={styles.mainCardCode}>
                  CDF
                </span>
              </div>

              <div style={styles.mainCardTitle}>
                Total dû
              </div>

              <div style={styles.mainCardValue}>
                {formatMoney(
                  totals.cdf.du,
                )}
              </div>

              <div style={styles.mainCardBottom}>
                <span>
                  Payé
                </span>

                <strong>
                  {formatMoney(
                    totals.cdf.paye,
                  )}{" "}
                  CDF
                </strong>
              </div>

              <div style={styles.progress}>
                <div
                  style={{
                    ...styles.progressFill,
                    width: `${Math.min(
                      100,
                      totals.cdf.taux,
                    )}%`,
                  }}
                />
              </div>

              <div style={styles.rateLine}>
                <span>
                  Récupération
                </span>

                <strong>
                  {formatPercent(
                    totals.cdf.taux,
                  )}
                </strong>
              </div>
            </div>

            <div
              style={{
                ...styles.mainCard,
                ...styles.cardUSD,
              }}
            >
              <div style={styles.mainCardTop}>
                <div
                  style={
                    styles.mainCardIconUSD
                  }
                >
                  $
                </div>

                <span style={styles.mainCardCode}>
                  USD
                </span>
              </div>

              <div style={styles.mainCardTitle}>
                Total dû
              </div>

              <div style={styles.mainCardValue}>
                {formatMoney(
                  totals.usd.du,
                )}
              </div>

              <div style={styles.mainCardBottom}>
                <span>
                  Payé
                </span>

                <strong>
                  {formatMoney(
                    totals.usd.paye,
                  )}{" "}
                  USD
                </strong>
              </div>

              <div style={styles.progress}>
                <div
                  style={{
                    ...styles.progressFill,
                    width: `${Math.min(
                      100,
                      totals.usd.taux,
                    )}%`,
                  }}
                />
              </div>

              <div style={styles.rateLine}>
                <span>
                  Récupération
                </span>

                <strong>
                  {formatPercent(
                    totals.usd.taux,
                  )}
                </strong>
              </div>
            </div>

            <div
              style={{
                ...styles.mainCard,
                ...styles.cardReste,
              }}
            >
              <div style={styles.mainCardTop}>
                <div
                  style={
                    styles.mainCardIcon
                  }
                >
                  ⏳
                </div>

                <span style={styles.mainCardCode}>
                  RESTE
                </span>
              </div>

              <div style={styles.mainCardTitle}>
                Reste à payer
              </div>

              <div style={styles.doubleAmount}>
                <strong>
                  {formatMoney(
                    totals.cdf.reste,
                  )}
                </strong>

                <span>
                  CDF
                </span>
              </div>

              <div style={styles.doubleAmount}>
                <strong>
                  {formatMoney(
                    totals.usd.reste,
                  )}
                </strong>

                <span>
                  USD
                </span>
              </div>

              <div style={styles.mainCardBottom}>
                <span>
                  Taux global
                </span>

                <strong>
                  {formatPercent(
                    globalRate,
                  )}
                </strong>
              </div>
            </div>
          </section>

          {/* =================================================
              STATISTIQUES
          ================================================= */}

          <section style={styles.statsGrid}>
            <div style={styles.statCard}>
              <div style={styles.statIcon}>
                👨‍🎓
              </div>

              <div>
                <span style={styles.statLabel}>
                  Élèves analysés
                </span>

                <strong style={styles.statValue}>
                  {totals.eleves}
                </strong>
              </div>
            </div>

            <div style={styles.statCard}>
              <div style={styles.statIcon}>
                💳
              </div>

              <div>
                <span style={styles.statLabel}>
                  Paiements retenus
                </span>

                <strong style={styles.statValue}>
                  {totals.paiements}
                </strong>
              </div>
            </div>

            <div style={styles.statCard}>
              <div
                style={{
                  ...styles.statIcon,
                  ...styles.greenIcon,
                }}
              >
                ✓
              </div>

              <div>
                <span style={styles.statLabel}>
                  Élèves soldés
                </span>

                <strong style={styles.statValue}>
                  {studentStatuses.soldes}
                </strong>
              </div>
            </div>

            <div style={styles.statCard}>
              <div
                style={{
                  ...styles.statIcon,
                  ...styles.orangeIcon,
                }}
              >
                ◐
              </div>

              <div>
                <span style={styles.statLabel}>
                  Paiements partiels
                </span>

                <strong style={styles.statValue}>
                  {studentStatuses.partiels}
                </strong>
              </div>
            </div>

            <div style={styles.statCard}>
              <div
                style={{
                  ...styles.statIcon,
                  ...styles.redIcon,
                }}
              >
                !
              </div>

              <div>
                <span style={styles.statLabel}>
                  Élèves impayés
                </span>

                <strong style={styles.statValue}>
                  {studentStatuses.impayes}
                </strong>
              </div>
            </div>
          </section>

          {/* =================================================
              SYNTHÈSE
          ================================================= */}

          <section style={styles.twoColumns}>
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div>
                  <h2 style={styles.cardTitle}>
                    📊 Synthèse financière
                  </h2>

                  <p style={styles.cardSubtitle}>
                    Vue générale des montants
                  </p>
                </div>
              </div>

              <div style={styles.summaryList}>
                <div style={styles.summaryRow}>
                  <div>
                    <strong>
                      CDF
                    </strong>

                    <span>
                      Total dû
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.cdf.du,
                    )}{" "}
                    CDF
                  </strong>
                </div>

                <div style={styles.summaryRow}>
                  <div>
                    <strong>
                      CDF
                    </strong>

                    <span>
                      Total payé
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.cdf.paye,
                    )}{" "}
                    CDF
                  </strong>
                </div>

                <div
                  style={{
                    ...styles.summaryRow,
                    ...styles.remainingRow,
                  }}
                >
                  <div>
                    <strong>
                      CDF
                    </strong>

                    <span>
                      Reste
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.cdf.reste,
                    )}{" "}
                    CDF
                  </strong>
                </div>

                <div style={styles.separator} />

                <div style={styles.summaryRow}>
                  <div>
                    <strong>
                      USD
                    </strong>

                    <span>
                      Total dû
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.usd.du,
                    )}{" "}
                    USD
                  </strong>
                </div>

                <div style={styles.summaryRow}>
                  <div>
                    <strong>
                      USD
                    </strong>

                    <span>
                      Total payé
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.usd.paye,
                    )}{" "}
                    USD
                  </strong>
                </div>

                <div
                  style={{
                    ...styles.summaryRow,
                    ...styles.remainingRow,
                  }}
                >
                  <div>
                    <strong>
                      USD
                    </strong>

                    <span>
                      Reste
                    </span>
                  </div>

                  <strong>
                    {formatMoney(
                      totals.usd.reste,
                    )}{" "}
                    USD
                  </strong>
                </div>
              </div>
            </div>

            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div>
                  <h2 style={styles.cardTitle}>
                    🎯 Taux de recouvrement
                  </h2>

                  <p style={styles.cardSubtitle}>
                    Progression des paiements
                  </p>
                </div>
              </div>

              <div style={styles.gauge}>
                <div
                  style={{
                    ...styles.gaugeCircle,
                    background: `conic-gradient(#111827 ${globalRate * 3.6}deg, #eaecf0 0deg)`,
                  }}
                >
                  <div
                    style={
                      styles.gaugeInner
                    }
                  >
                    <strong>
                      {Math.round(
                        globalRate,
                      )}
                      %
                    </strong>

                    <span>
                      récupéré
                    </span>
                  </div>
                </div>
              </div>

              <div style={styles.currencyRates}>
                <div>
                  <span>
                    CDF
                  </span>

                  <strong>
                    {formatPercent(
                      totals.cdf.taux,
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    USD
                  </span>

                  <strong>
                    {formatPercent(
                      totals.usd.taux,
                    )}
                  </strong>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================
              CLASSES
          ================================================= */}

          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>
                  🏫 Totaux par classe
                </h2>

                <p style={styles.cardSubtitle}>
                  Classement selon le taux de
                  recouvrement
                </p>
              </div>
            </div>

            {classTotals.length === 0 ? (
              <div style={styles.empty}>
                <div style={styles.emptyIcon}>
                  🏫
                </div>

                <strong>
                  Aucune donnée de classe
                </strong>

                <p>
                  Les données apparaîtront
                  lorsqu'elles seront
                  disponibles.
                </p>
              </div>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>
                        Classe
                      </th>

                      <th style={styles.th}>
                        Élèves
                      </th>

                      <th style={styles.th}>
                        Dû CDF
                      </th>

                      <th style={styles.th}>
                        Payé CDF
                      </th>

                      <th style={styles.th}>
                        Reste CDF
                      </th>

                      <th style={styles.th}>
                        Dû USD
                      </th>

                      <th style={styles.th}>
                        Payé USD
                      </th>

                      <th style={styles.th}>
                        Taux
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {classTotals.map(
                      (item) => (
                        <tr key={item.id}>
                          <td
                            style={styles.td}
                          >
                            <strong>
                              {item.nom}
                            </strong>
                          </td>

                          <td
                            style={styles.td}
                          >
                            {item.eleves}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {formatMoney(
                              item.duCDF,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {formatMoney(
                              item.payeCDF,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {formatMoney(
                              item.resteCDF,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {formatMoney(
                              item.duUSD,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {formatMoney(
                              item.payeUSD,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            <div
                              style={
                                styles.classRate
                              }
                            >
                              <div
                                style={
                                  styles.miniProgress
                                }
                              >
                                <div
                                  style={{
                                    ...styles.miniProgressFill,
                                    width: `${Math.min(
                                      100,
                                      item.taux,
                                    )}%`,
                                  }}
                                />
                              </div>

                              <strong>
                                {formatPercent(
                                  item.taux,
                                )}
                              </strong>
                            </div>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* =================================================
              DEVISES CONFIGURÉES
          ================================================= */}

          <section style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <h2 style={styles.cardTitle}>
                  💱 Devises configurées
                </h2>

                <p style={styles.cardSubtitle}>
                  Informations provenant du
                  module Devise & taux
                </p>
              </div>
            </div>

            {activeCurrencies.length ===
            0 ? (
              <div style={styles.emptySmall}>
                Aucune devise active
                configurée.
              </div>
            ) : (
              <div style={styles.currencyGrid}>
                {activeCurrencies.map(
                  (devise) => (
                    <div
                      key={devise.id}
                      style={
                        styles.currencyCard
                      }
                    >
                      <div
                        style={
                          styles.currencySymbol
                        }
                      >
                        {devise.symbole ||
                          devise.code}
                      </div>

                      <div>
                        <strong>
                          {devise.code}
                        </strong>

                        <span>
                          {devise.nom ||
                            "Devise"}
                        </span>
                      </div>

                      <div
                        style={
                          styles.currencyRate
                        }
                      >
                        {formatMoney(
                          numberValue(
                            devise.taux_vers_cdf,
                          ),
                        )}{" "}
                        CDF
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </section>

          {/* =================================================
              NOTE
          ================================================= */}

          <div style={styles.noteBox}>
            <span>
              ℹ️
            </span>

            <div>
              <strong>
                Important
              </strong>

              <p>
                Les montants en CDF et USD
                restent séparés. Aucun taux de
                change n'est appliqué
                automatiquement aux anciens
                paiements ou aux anciens frais.
              </p>
            </div>
          </div>
        </>
      )}

      {/* =====================================================
          FOOTER
      ===================================================== */}

      <footer style={styles.footer}>
        <span>
          JM GESTION • Totaux financiers
        </span>

        <span>
          {new Date().getFullYear()}
        </span>
      </footer>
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
      "linear-gradient(135deg, #f5f7fb 0%, #eef2f7 100%)",
    color: "#172033",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    maxWidth: "1400px",
    margin: "0 auto 22px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "15px",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.8px",
    color: "#667085",
    marginBottom: "4px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 850,
    color: "#101828",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#667085",
    fontSize: "14px",
  },

  backButton: {
    border: "1px solid #d0d5dd",
    background: "#fff",
    color: "#344054",
    borderRadius: "10px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },

  headerActions: {
    display: "flex",
    gap: "9px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #111827, #344054)",
    color: "#fff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  secondaryButton: {
    border: "1px solid #d0d5dd",
    background: "#fff",
    color: "#344054",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  successMessage: {
    maxWidth: "1400px",
    margin: "0 auto 15px",
    padding: "12px 15px",
    borderRadius: "10px",
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    fontWeight: 650,
  },

  errorMessage: {
    maxWidth: "1400px",
    margin: "0 auto 15px",
    padding: "12px 15px",
    borderRadius: "10px",
    background: "#fef3f2",
    border: "1px solid #fecdca",
    color: "#b42318",
    fontWeight: 650,
  },

  filterCard: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    padding: "18px",
    background: "#fff",
    border: "1px solid #eaecf0",
    borderRadius: "15px",
    boxShadow:
      "0 3px 12px rgba(16,24,40,0.04)",
  },

  filterTitle: {
    fontSize: "15px",
    fontWeight: 800,
    marginBottom: "14px",
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "12px",
  },

  field: {
    minWidth: 0,
  },

  label: {
    display: "block",
    marginBottom: "6px",
    color: "#475467",
    fontSize: "12px",
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d0d5dd",
    borderRadius: "9px",
    background: "#fff",
    color: "#101828",
    outline: "none",
    fontSize: "13px",
  },

  filterInfo: {
    marginTop: "12px",
    color: "#667085",
    fontSize: "12px",
  },

  loading: {
    maxWidth: "1400px",
    margin: "80px auto",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    color: "#667085",
  },

  loadingIcon: {
    fontSize: "35px",
  },

  mainCards: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(280px, 1fr))",
    gap: "15px",
  },

  mainCard: {
    borderRadius: "17px",
    padding: "21px",
    border: "1px solid #eaecf0",
    background: "#fff",
    boxShadow:
      "0 5px 18px rgba(16,24,40,0.06)",
  },

  cardCDF: {
    background:
      "linear-gradient(145deg, #ffffff, #f7faff)",
  },

  cardUSD: {
    background:
      "linear-gradient(145deg, #ffffff, #f7fcf9)",
  },

  cardReste: {
    background:
      "linear-gradient(145deg, #ffffff, #fffaf4)",
  },

  mainCardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "20px",
  },

  mainCardIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "11px",
    background: "#eef4ff",
    color: "#175cd3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
  },

  mainCardIconUSD: {
    width: "43px",
    height: "43px",
    borderRadius: "11px",
    background: "#ecfdf3",
    color: "#067647",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    fontSize: "20px",
  },

  mainCardCode: {
    color: "#667085",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1px",
  },

  mainCardTitle: {
    color: "#667085",
    fontSize: "12px",
    fontWeight: 700,
  },

  mainCardValue: {
    fontSize: "28px",
    fontWeight: 850,
    color: "#101828",
    margin: "5px 0 14px",
  },

  mainCardBottom: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "#667085",
    fontSize: "12px",
  },

  progress: {
    height: "7px",
    background: "#eaecf0",
    borderRadius: "99px",
    overflow: "hidden",
    margin: "14px 0 8px",
  },

  progressFill: {
    height: "100%",
    background: "#344054",
    borderRadius: "99px",
    transition: "width .3s ease",
  },

  rateLine: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "11px",
    color: "#667085",
  },

  doubleAmount: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
    margin: "7px 0",
  },

  statsGrid: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
  },

  statCard: {
    background: "#fff",
    border: "1px solid #eaecf0",
    borderRadius: "13px",
    padding: "15px",
    display: "flex",
    alignItems: "center",
    gap: "11px",
  },

  statIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "10px",
    background: "#f2f4f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    flexShrink: 0,
  },

  greenIcon: {
    background: "#ecfdf3",
    color: "#067647",
  },

  orangeIcon: {
    background: "#fffaeb",
    color: "#b54708",
  },

  redIcon: {
    background: "#fef3f2",
    color: "#b42318",
  },

  statLabel: {
    display: "block",
    color: "#667085",
    fontSize: "11px",
    fontWeight: 650,
  },

  statValue: {
    display: "block",
    marginTop: "3px",
    color: "#101828",
    fontSize: "19px",
    fontWeight: 850,
  },

  twoColumns: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(320px, 1fr))",
    gap: "18px",
  },

  card: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    background: "#fff",
    border: "1px solid #eaecf0",
    borderRadius: "15px",
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(16,24,40,0.04)",
  },

  cardHeader: {
    padding: "17px 20px",
    borderBottom: "1px solid #eaecf0",
  },

  cardTitle: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 800,
    color: "#101828",
  },

  cardSubtitle: {
    margin: "4px 0 0",
    color: "#667085",
    fontSize: "11px",
  },

  summaryList: {
    padding: "7px 20px 16px",
  },

  summaryRow: {
    padding: "12px 0",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    borderBottom: "1px solid #f2f4f7",
    fontSize: "13px",
  },

  remainingRow: {
    color: "#b54708",
  },

  separator: {
    height: "10px",
  },

  gauge: {
    display: "flex",
    justifyContent: "center",
    padding: "25px 20px 12px",
  },

  gaugeCircle: {
    width: "150px",
    height: "150px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  gaugeInner: {
    width: "116px",
    height: "116px",
    borderRadius: "50%",
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },

  currencyRates: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "12px",
    padding: "0 20px 20px",
  },

  classRate: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: "110px",
  },

  miniProgress: {
    width: "55px",
    height: "6px",
    background: "#eaecf0",
    borderRadius: "99px",
    overflow: "hidden",
  },

  miniProgressFill: {
    height: "100%",
    background: "#344054",
    borderRadius: "99px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "950px",
  },

  th: {
    padding: "11px 14px",
    textAlign: "left",
    background: "#f9fafb",
    color: "#667085",
    fontSize: "10px",
    fontWeight: 800,
    textTransform: "uppercase",
    borderBottom: "1px solid #eaecf0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 14px",
    borderBottom: "1px solid #f2f4f7",
    color: "#344054",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  empty: {
    padding: "45px 20px",
    textAlign: "center",
    color: "#667085",
  },

  emptyIcon: {
    fontSize: "35px",
    marginBottom: "8px",
  },

  emptySmall: {
    padding: "25px 20px",
    textAlign: "center",
    color: "#667085",
    fontSize: "13px",
  },

  currencyGrid: {
    padding: "16px 20px 20px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "10px",
  },

  currencyCard: {
    padding: "12px",
    border: "1px solid #eaecf0",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  currencySymbol: {
    width: "38px",
    height: "38px",
    borderRadius: "9px",
    background: "#f2f4f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
  },

  currencyCardText: {
    flex: 1,
  },

  currencyRate: {
    marginLeft: "auto",
    fontWeight: 750,
    fontSize: "12px",
  },

  noteBox: {
    maxWidth: "1400px",
    margin: "0 auto",
    padding: "14px 16px",
    borderRadius: "11px",
    border: "1px solid #b2ddff",
    background: "#eff8ff",
    color: "#344054",
    display: "flex",
    gap: "10px",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  footer: {
    maxWidth: "1400px",
    margin: "22px auto 0",
    padding: "14px 0",
    display: "flex",
    justifyContent: "space-between",
    color: "#98a2b3",
    fontSize: "11px",
    flexWrap: "wrap",
  },
}