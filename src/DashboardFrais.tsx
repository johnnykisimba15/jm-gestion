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

type DashboardFraisProps = {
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
  devise: "CDF" | "USD"
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string
  montant: number
  devise: "CDF" | "USD"
  date_paiement: string
  statut: string
}

type SituationEleve = {
  eleve: Eleve
  classe: Classe | null

  duCDF: number
  duUSD: number

  payeCDF: number
  payeUSD: number

  resteCDF: number
  resteUSD: number

  tauxCDF: number
  tauxUSD: number

  statut: "SOLDE" | "PARTIEL" | "IMPAYÉ" | "AUCUN"
}

type ClasseStat = {
  classe: Classe | null
  eleves: number

  duCDF: number
  duUSD: number

  payeCDF: number
  payeUSD: number

  resteCDF: number
  resteUSD: number

  soldes: number
  partiels: number
  impayes: number

  tauxCDF: number
  tauxUSD: number
}

// ============================================================
// HELPERS
// ============================================================

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }

  if (typeof value === "string") {
    const cleaned = value
      .replace(/\s/g, "")
      .replace(",", ".")

    const parsed = Number(cleaned)

    return Number.isFinite(parsed) ? parsed : 0
  }

  return 0
}

function normalizeCurrency(value: unknown): "CDF" | "USD" {
  const currency = String(value ?? "")
    .trim()
    .toUpperCase()

  if (
    currency === "USD" ||
    currency === "$" ||
    currency.includes("DOLLAR")
  ) {
    return "USD"
  }

  return "CDF"
}

function normalizeStatus(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function isCancelled(value: unknown): boolean {
  const status = normalizeStatus(value)

  return (
    status === "annule" ||
    status === "cancelled" ||
    status === "canceled"
  )
}

function formatMoney(
  value: number,
  devise: "CDF" | "USD",
): string {
  if (!Number.isFinite(value)) {
    value = 0
  }

  if (devise === "USD") {
    return `$ ${value.toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }

  return `${value.toLocaleString("fr-FR", {
    maximumFractionDigits: 0,
  })} CDF`
}

function formatNumber(value: number): string {
  return value.toLocaleString("fr-FR")
}

function formatDate(value: string): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function getEleveName(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function getPercentage(
  paid: number,
  due: number,
): number {
  if (due <= 0) {
    return 0
  }

  return Math.min(
    100,
    Math.max(0, (paid / due) * 100),
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DashboardFrais({
  establishmentId,
  onBack,
}: DashboardFraisProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("TOUTES")
  const [statusFilter, setStatusFilter] = useState("TOUS")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    let mounted = true

    async function loadData() {
      setLoading(true)
      setError("")

      try {
        const [
          elevesResponse,
          classesResponse,
          fraisResponse,
          paiementsResponse,
        ] = await Promise.all([
          supabase
            .from("eleves")
            .select("*")
            .eq(
              "establishment_id",
              establishmentId,
            ),

          supabase
            .from("classes")
            .select("*")
            .eq(
              "establishment_id",
              establishmentId,
            )
            .order("nom"),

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

        if (elevesResponse.error) {
          throw elevesResponse.error
        }

        if (classesResponse.error) {
          throw classesResponse.error
        }

        if (fraisResponse.error) {
          throw fraisResponse.error
        }

        if (paiementsResponse.error) {
          throw paiementsResponse.error
        }

        if (!mounted) {
          return
        }

        const mappedEleves: Eleve[] =
          (elevesResponse.data ?? []).map(
            (row: any) => ({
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
                row.statut ?? "",
              ),
            }),
          )

        const mappedClasses: Classe[] =
          (classesResponse.data ?? []).map(
            (row: any) => ({
              id: String(row.id),
              nom: String(
                row.nom ?? "",
              ),
              niveau: String(
                row.niveau ?? "",
              ),
            }),
          )

        const mappedFrais: Frais[] =
          (fraisResponse.data ?? []).map(
            (row: any) => ({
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
                  row.description ??
                  "Frais scolaire",
              ),

              montant: toNumber(
                row.montant ??
                  row.montant_du ??
                  row.amount ??
                  0,
              ),

              devise: normalizeCurrency(
                row.devise ??
                  row.currency ??
                  "CDF",
              ),

              actif:
                row.actif !== false,
            }),
          )

        const mappedPaiements: Paiement[] =
          (paiementsResponse.data ?? []).map(
            (row: any) => ({
              id: String(row.id),

              eleve_id: String(
                row.eleve_id ?? "",
              ),

              montant: toNumber(
                row.montant ??
                  row.amount ??
                  row.montant_paye ??
                  0,
              ),

              devise: normalizeCurrency(
                row.devise ??
                  row.currency ??
                  "CDF",
              ),

              date_paiement: String(
                row.date_paiement ??
                  row.date ??
                  row.created_at ??
                  "",
              ),

              statut: String(
                row.statut ?? "valide",
              ),
            }),
          )

        setEleves(mappedEleves)
        setClasses(mappedClasses)
        setFrais(mappedFrais)
        setPaiements(mappedPaiements)
      } catch (err) {
        console.error(err)

        if (mounted) {
          setError(
            "Impossible de charger les données financières.",
          )
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    void loadData()

    return () => {
      mounted = false
    }
  }, [establishmentId])

  // ==========================================================
  // SITUATION DE CHAQUE ÉLÈVE
  // ==========================================================

  const situations = useMemo<SituationEleve[]>(() => {
    return eleves.map((eleve) => {
      const classe =
        classes.find(
          (item) =>
            item.id ===
            eleve.classe_id,
        ) ?? null

      const eleveFrais = frais.filter(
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

      let duCDF = 0
      let duUSD = 0

      for (const item of eleveFrais) {
        if (item.devise === "USD") {
          duUSD += item.montant
        } else {
          duCDF += item.montant
        }
      }

      const elevePaiements =
        paiements.filter(
          (item) =>
            item.eleve_id ===
              eleve.id &&
            !isCancelled(
              item.statut,
            ),
        )

      let payeCDF = 0
      let payeUSD = 0

      for (const item of elevePaiements) {
        if (item.devise === "USD") {
          payeUSD += item.montant
        } else {
          payeCDF += item.montant
        }
      }

      const resteCDF = Math.max(
        0,
        duCDF - payeCDF,
      )

      const resteUSD = Math.max(
        0,
        duUSD - payeUSD,
      )

      const tauxCDF = getPercentage(
        payeCDF,
        duCDF,
      )

      const tauxUSD = getPercentage(
        payeUSD,
        duUSD,
      )

      let statut:
        SituationEleve["statut"] =
        "AUCUN"

      const hasDue =
        duCDF > 0 ||
        duUSD > 0

      if (hasDue) {
        const totalReste =
          resteCDF +
          resteUSD

        if (totalReste <= 0) {
          statut = "SOLDE"
        } else if (
          payeCDF > 0 ||
          payeUSD > 0
        ) {
          statut = "PARTIEL"
        } else {
          statut = "IMPAYÉ"
        }
      }

      return {
        eleve,
        classe,

        duCDF,
        duUSD,

        payeCDF,
        payeUSD,

        resteCDF,
        resteUSD,

        tauxCDF,
        tauxUSD,

        statut,
      }
    })
  }, [
    eleves,
    classes,
    frais,
    paiements,
  ])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredSituations =
    useMemo(() => {
      const term =
        search
          .trim()
          .toLowerCase()

      return situations.filter(
        (item) => {
          const name =
            getEleveName(
              item.eleve,
            ).toLowerCase()

          const matchesSearch =
            !term ||
            name.includes(term)

          const matchesClasse =
            classeFilter ===
              "TOUTES" ||
            item.eleve
              .classe_id ===
              classeFilter

          const matchesStatus =
            statusFilter ===
              "TOUS" ||
            item.statut ===
              statusFilter

          return (
            matchesSearch &&
            matchesClasse &&
            matchesStatus
          )
        },
      )
    }, [
      situations,
      search,
      classeFilter,
      statusFilter,
    ])

  // ==========================================================
  // STATISTIQUES GLOBALES
  // ==========================================================

  const globalStats = useMemo(() => {
    let duCDF = 0
    let duUSD = 0

    let payeCDF = 0
    let payeUSD = 0

    let resteCDF = 0
    let resteUSD = 0

    let soldes = 0
    let partiels = 0
    let impayes = 0

    for (const item of situations) {
      duCDF += item.duCDF
      duUSD += item.duUSD

      payeCDF += item.payeCDF
      payeUSD += item.payeUSD

      resteCDF += item.resteCDF
      resteUSD += item.resteUSD

      if (item.statut === "SOLDE") {
        soldes++
      }

      if (item.statut === "PARTIEL") {
        partiels++
      }

      if (item.statut === "IMPAYÉ") {
        impayes++
      }
    }

    const tauxCDF =
      getPercentage(
        payeCDF,
        duCDF,
      )

    const tauxUSD =
      getPercentage(
        payeUSD,
        duUSD,
      )

    const rates: number[] = []

    if (duCDF > 0) {
      rates.push(tauxCDF)
    }

    if (duUSD > 0) {
      rates.push(tauxUSD)
    }

    const tauxMoyen =
      rates.length > 0
        ? rates.reduce(
            (sum, value) =>
              sum + value,
            0,
          ) /
          rates.length
        : 0

    return {
      totalEleves:
        situations.length,

      avecFrais:
        situations.filter(
          (item) =>
            item.duCDF > 0 ||
            item.duUSD > 0,
        ).length,

      duCDF,
      duUSD,

      payeCDF,
      payeUSD,

      resteCDF,
      resteUSD,

      soldes,
      partiels,
      impayes,

      tauxCDF,
      tauxUSD,
      tauxMoyen,
    }
  }, [situations])

  // ==========================================================
  // STATISTIQUES PAR CLASSE
  // ==========================================================

  const classStats =
    useMemo<ClasseStat[]>(() => {
      const result: ClasseStat[] =
        []

      for (const classe of classes) {
        const items =
          situations.filter(
            (item) =>
              item.eleve
                .classe_id ===
              classe.id,
          )

        if (items.length === 0) {
          continue
        }

        let duCDF = 0
        let duUSD = 0

        let payeCDF = 0
        let payeUSD = 0

        let resteCDF = 0
        let resteUSD = 0

        let soldes = 0
        let partiels = 0
        let impayes = 0

        for (const item of items) {
          duCDF += item.duCDF
          duUSD += item.duUSD

          payeCDF += item.payeCDF
          payeUSD += item.payeUSD

          resteCDF += item.resteCDF
          resteUSD += item.resteUSD

          if (
            item.statut ===
            "SOLDE"
          ) {
            soldes++
          }

          if (
            item.statut ===
            "PARTIEL"
          ) {
            partiels++
          }

          if (
            item.statut ===
            "IMPAYÉ"
          ) {
            impayes++
          }
        }

        result.push({
          classe,
          eleves:
            items.length,

          duCDF,
          duUSD,

          payeCDF,
          payeUSD,

          resteCDF,
          resteUSD,

          soldes,
          partiels,
          impayes,

          tauxCDF:
            getPercentage(
              payeCDF,
              duCDF,
            ),

          tauxUSD:
            getPercentage(
              payeUSD,
              duUSD,
            ),
        })
      }

      return result.sort(
        (a, b) =>
          b.eleves -
          a.eleves,
      )
    }, [
      classes,
      situations,
    ])

  // ==========================================================
  // TOP IMPAYÉS
  // ==========================================================

  const topDebtors =
    useMemo(() => {
      return [...situations]
        .filter(
          (item) =>
            item.resteCDF > 0 ||
            item.resteUSD > 0,
        )
        .sort((a, b) => {
          const resteA =
            a.resteCDF +
            a.resteUSD

          const resteB =
            b.resteCDF +
            b.resteUSD

          return (
            resteB -
            resteA
          )
        })
        .slice(0, 8)
    }, [situations])

  // ==========================================================
  // DERNIERS PAIEMENTS
  // ==========================================================

  const recentPayments =
    useMemo(() => {
      return paiements
        .filter(
          (item) =>
            !isCancelled(
              item.statut,
            ),
        )
        .slice(0, 8)
        .map((payment) => ({
          payment,
          eleve:
            eleves.find(
              (item) =>
                item.id ===
                payment.eleve_id,
            ) ?? null,
        }))
    }, [
      paiements,
      eleves,
    ])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    window.print()
  }

  // ==========================================================
  // RENDU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div
          style={styles.loadingBox}
        >
          <div
            style={
              styles.loadingIcon
            }
          >
            📊
          </div>

          <h2>
            Chargement du dashboard...
          </h2>

          <p>
            Préparation des
            statistiques
            financières.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU PRINCIPAL
  // ==========================================================

  return (
    <>
      <style>
        {responsiveStyles}
      </style>

      <div
        style={styles.page}
        className="dashboard-frais-page"
      >
        {/* ================================================== */}
        {/* EN-TÊTE */}
        {/* ================================================== */}

        <header
          style={styles.header}
        >
          <div>
            <button
              type="button"
              onClick={onBack}
              style={
                styles.backButton
              }
              className="no-print"
            >
              ← Retour
            </button>

            <div
              style={
                styles.titleRow
              }
            >
              <div
                style={
                  styles.titleIcon
                }
              >
                📊
              </div>

              <div>
                <h1
                  style={
                    styles.title
                  }
                >
                  Dashboard frais
                </h1>

                <p
                  style={
                    styles.subtitle
                  }
                >
                  Vue globale de la
                  situation
                  financière
                  scolaire
                </p>
              </div>
            </div>
          </div>

          <div
            style={
              styles.headerActions
            }
            className="no-print"
          >
            <button
              type="button"
              onClick={
                handlePrint
              }
              style={
                styles.printButton
              }
            >
              🖨️ Imprimer
            </button>
          </div>
        </header>

        {/* ================================================== */}
        {/* ERREUR */}
        {/* ================================================== */}

        {error && (
          <div
            style={
              styles.errorBox
            }
          >
            ⚠️ {error}
          </div>
        )}

        {/* ================================================== */}
        {/* INDICATEURS PRINCIPAUX */}
        {/* ================================================== */}

        <section
          style={
            styles.cardsGrid
          }
          className="dashboard-cards-grid"
        >
          <StatCard
            icon="👨‍🎓"
            title="Élèves"
            value={formatNumber(
              globalStats.totalEleves,
            )}
            description={`${globalStats.avecFrais} avec frais enregistrés`}
          />

          <StatCard
            icon="💰"
            title="Total dû"
            value={formatMoney(
              globalStats.duCDF,
              "CDF",
            )}
            secondaryValue={formatMoney(
              globalStats.duUSD,
              "USD",
            )}
            description="Montant total des frais"
          />

          <StatCard
            icon="💳"
            title="Total payé"
            value={formatMoney(
              globalStats.payeCDF,
              "CDF",
            )}
            secondaryValue={formatMoney(
              globalStats.payeUSD,
              "USD",
            )}
            description="Paiements enregistrés"
          />

          <StatCard
            icon="⏳"
            title="Reste à payer"
            value={formatMoney(
              globalStats.resteCDF,
              "CDF",
            )}
            secondaryValue={formatMoney(
              globalStats.resteUSD,
              "USD",
            )}
            description="Solde restant"
          />
        </section>

        {/* ================================================== */}
        {/* RECOUVREMENT */}
        {/* ================================================== */}

        <section
          style={styles.section}
        >
          <div
            style={
              styles.sectionHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                📈 Taux de recouvrement
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Suivi des paiements par
                devise
              </p>
            </div>
          </div>

          <div
            style={
              styles.recoveryGrid
            }
            className="recovery-grid"
          >
            <RecoveryCard
              title="Recouvrement CDF"
              rate={
                globalStats.tauxCDF
              }
              paid={
                globalStats.payeCDF
              }
              due={
                globalStats.duCDF
              }
              devise="CDF"
            />

            <RecoveryCard
              title="Recouvrement USD"
              rate={
                globalStats.tauxUSD
              }
              paid={
                globalStats.payeUSD
              }
              due={
                globalStats.duUSD
              }
              devise="USD"
            />

            <div
              style={
                styles.averageCard
              }
            >
              <div
                style={
                  styles.averageIcon
                }
              >
                🎯
              </div>

              <div>
                <div
                  style={
                    styles.averageLabel
                  }
                >
                  Taux moyen
                </div>

                <div
                  style={
                    styles.averageValue
                  }
                >
                  {globalStats.tauxMoyen.toFixed(
                    1,
                  )}
                  %
                </div>

                <div
                  style={
                    styles.averageDescription
                  }
                >
                  Moyenne des taux CDF et
                  USD
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================== */}
        {/* STATUT DES ÉLÈVES */}
        {/* ================================================== */}

        <section
          style={styles.section}
        >
          <div
            style={
              styles.sectionHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                👥 Situation des élèves
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Répartition selon le
                niveau de paiement
              </p>
            </div>
          </div>

          <div
            style={
              styles.statusGrid
            }
            className="status-grid"
          >
            <StatusCard
              icon="✅"
              title="Soldés"
              value={
                globalStats.soldes
              }
              percentage={
                globalStats.avecFrais >
                0
                  ? (globalStats.soldes /
                      globalStats.avecFrais) *
                    100
                  : 0
              }
            />

            <StatusCard
              icon="🟡"
              title="Partiels"
              value={
                globalStats.partiels
              }
              percentage={
                globalStats.avecFrais >
                0
                  ? (globalStats.partiels /
                      globalStats.avecFrais) *
                    100
                  : 0
              }
            />

            <StatusCard
              icon="🔴"
              title="Impayés"
              value={
                globalStats.impayes
              }
              percentage={
                globalStats.avecFrais >
                0
                  ? (globalStats.impayes /
                      globalStats.avecFrais) *
                    100
                  : 0
              }
            />
          </div>
        </section>

        {/* ================================================== */}
        {/* FILTRES */}
        {/* ================================================== */}

        <section
          style={
            styles.filterSection
          }
          className="no-print"
        >
          <div
            style={
              styles.filterHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                🔎 Analyse détaillée
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Filtrez les situations
                financières
              </p>
            </div>
          </div>

          <div
            style={
              styles.filters
            }
            className="dashboard-filters"
          >
            <div
              style={
                styles.field
              }
            >
              <label
                style={
                  styles.label
                }
              >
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
                style={
                  styles.input
                }
              />
            </div>

            <div
              style={
                styles.field
              }
            >
              <label
                style={
                  styles.label
                }
              >
                Classe
              </label>

              <select
                value={
                  classeFilter
                }
                onChange={(event) =>
                  setClasseFilter(
                    event.target.value,
                  )
                }
                style={
                  styles.input
                }
              >
                <option value="TOUTES">
                  Toutes les classes
                </option>

                {classes.map(
                  (classe) => (
                    <option
                      key={
                        classe.id
                      }
                      value={
                        classe.id
                      }
                    >
                      {classe.nom}
                      {classe.niveau
                        ? ` — ${classe.niveau}`
                        : ""}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div
              style={
                styles.field
              }
            >
              <label
                style={
                  styles.label
                }
              >
                Situation
              </label>

              <select
                value={
                  statusFilter
                }
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value,
                  )
                }
                style={
                  styles.input
                }
              >
                <option value="TOUS">
                  Toutes
                </option>

                <option value="SOLDE">
                  Soldés
                </option>

                <option value="PARTIEL">
                  Partiels
                </option>

                <option value="IMPAYÉ">
                  Impayés
                </option>

                <option value="AUCUN">
                  Aucun frais
                </option>
              </select>
            </div>

            <div
              style={
                styles.resultCount
              }
            >
              <strong>
                {
                  filteredSituations.length
                }
              </strong>

              <span>
                résultat
                {filteredSituations.length !==
                1
                  ? "s"
                  : ""}
              </span>
            </div>
          </div>
        </section>

        {/* ================================================== */}
        {/* TABLEAU ÉLÈVES */}
        {/* ================================================== */}

        <section
          style={styles.section}
        >
          <div
            style={
              styles.sectionHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                📋 Situation financière des
                élèves
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Données détaillées
              </p>
            </div>
          </div>

          <div
            style={
              styles.tableWrapper
            }
          >
            {filteredSituations.length ===
            0 ? (
              <div
                style={
                  styles.emptyBox
                }
              >
                <div
                  style={
                    styles.emptyIcon
                  }
                >
                  🔎
                </div>

                <h3>
                  Aucun résultat
                </h3>

                <p>
                  Aucun élève ne
                  correspond aux
                  filtres sélectionnés.
                </p>
              </div>
            ) : (
              <table
                style={
                  styles.table
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        styles.th
                      }
                    >
                      Élève
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Classe
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Dû CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Payé CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Reste CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Dû USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Payé USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Reste USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Situation
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSituations.map(
                    (item) => (
                      <tr
                        key={
                          item.eleve.id
                        }
                        style={
                          styles.tr
                        }
                      >
                        <td
                          style={
                            styles.td
                          }
                        >
                          <strong>
                            {getEleveName(
                              item.eleve,
                            )}
                          </strong>
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {item.classe
                            ?.nom ??
                            "Sans classe"}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.duCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.payeCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            fontWeight: 700,
                          }}
                        >
                          {formatMoney(
                            item.resteCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.duUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.payeUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            fontWeight: 700,
                          }}
                        >
                          {formatMoney(
                            item.resteUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <StatusBadge
                            status={
                              item.statut
                            }
                          />
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* ================================================== */}
        {/* STATISTIQUES PAR CLASSE */}
        {/* ================================================== */}

        <section
          style={styles.section}
        >
          <div
            style={
              styles.sectionHeader
            }
          >
            <div>
              <h2
                style={
                  styles.sectionTitle
                }
              >
                🏫 Statistiques par classe
              </h2>

              <p
                style={
                  styles.sectionSubtitle
                }
              >
                Performance financière de
                chaque classe
              </p>
            </div>
          </div>

          <div
            style={
              styles.tableWrapper
            }
          >
            {classStats.length ===
            0 ? (
              <div
                style={
                  styles.emptyBox
                }
              >
                <div
                  style={
                    styles.emptyIcon
                  }
                >
                  🏫
                </div>

                <h3>
                  Aucune statistique
                </h3>

                <p>
                  Les statistiques
                  apparaîtront lorsque
                  les classes et les
                  élèves seront
                  enregistrés.
                </p>
              </div>
            ) : (
              <table
                style={
                  styles.table
                }
              >
                <thead>
                  <tr>
                    <th
                      style={
                        styles.th
                      }
                    >
                      Classe
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Élèves
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Dû CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Payé CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Reste CDF
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Dû USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Payé USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Reste USD
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Soldés
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Partiels
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Impayés
                    </th>

                    <th
                      style={
                        styles.th
                      }
                    >
                      Recouvrement
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {classStats.map(
                    (item) => (
                      <tr
                        key={
                          item.classe
                            ?.id ??
                          "sans-classe"
                        }
                        style={
                          styles.tr
                        }
                      >
                        <td
                          style={{
                            ...styles.td,
                            fontWeight: 700,
                          }}
                        >
                          {item.classe
                            ?.nom ??
                            "Sans classe"}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {item.eleves}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.duCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.payeCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.resteCDF,
                            "CDF",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.duUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.payeUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {formatMoney(
                            item.resteUSD,
                            "USD",
                          )}
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            fontWeight: 700,
                          }}
                        >
                          {item.soldes}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {item.partiels}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          {item.impayes}
                        </td>

                        <td
                          style={
                            styles.td
                          }
                        >
                          <div
                            style={
                              styles.miniRecovery
                            }
                          >
                            <div
                              style={
                                styles.miniRecoveryText
                              }
                            >
                              CDF{" "}
                              {item.tauxCDF.toFixed(
                                0,
                              )}
                              %
                            </div>

                            <div
                              style={
                                styles.progressTrack
                              }
                            >
                              <div
                                style={{
                                  ...styles.progressFill,
                                  width: `${item.tauxCDF}%`,
                                }}
                              />
                            </div>

                            <div
                              style={
                                styles.miniRecoveryText
                              }
                            >
                              USD{" "}
                              {item.tauxUSD.toFixed(
                                0,
                              )}
                              %
                            </div>
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* ================================================== */}
        {/* DEUX COLONNES */}
        {/* ================================================== */}

        <div
          style={
            styles.twoColumns
          }
          className="dashboard-two-columns"
        >
          {/* TOP IMPAYÉS */}

          <section
            style={styles.section}
          >
            <div
              style={
                styles.sectionHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  🔴 Principaux restes à
                  payer
                </h2>

                <p
                  style={
                    styles.sectionSubtitle
                  }
                >
                  Élèves ayant les soldes
                  les plus importants
                </p>
              </div>
            </div>

            <div
              style={
                styles.listCard
              }
            >
              {topDebtors.length ===
              0 ? (
                <div
                  style={
                    styles.emptySmall
                  }
                >
                  Aucun reste à payer 🎉
                </div>
              ) : (
                topDebtors.map(
                  (
                    item,
                    index,
                  ) => (
                    <div
                      key={
                        item.eleve.id
                      }
                      style={
                        styles.debtorRow
                      }
                    >
                      <div
                        style={
                          styles.rank
                        }
                      >
                        {index + 1}
                      </div>

                      <div
                        style={
                          styles.debtorInfo
                        }
                      >
                        <strong>
                          {getEleveName(
                            item.eleve,
                          )}
                        </strong>

                        <span
                          style={
                            styles.debtorInfoSpan
                          }
                        >
                          {item.classe
                            ?.nom ??
                            "Sans classe"}
                        </span>
                      </div>

                      <div
                        style={
                          styles.debtorAmount
                        }
                      >
                        {item.resteCDF >
                          0 && (
                          <span>
                            {formatMoney(
                              item.resteCDF,
                              "CDF",
                            )}
                          </span>
                        )}

                        {item.resteUSD >
                          0 && (
                          <span>
                            {formatMoney(
                              item.resteUSD,
                              "USD",
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  ),
                )
              )}
            </div>
          </section>

          {/* DERNIERS PAIEMENTS */}

          <section
            style={styles.section}
          >
            <div
              style={
                styles.sectionHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  💳 Derniers paiements
                </h2>

                <p
                  style={
                    styles.sectionSubtitle
                  }
                >
                  Dernières opérations
                  enregistrées
                </p>
              </div>
            </div>

            <div
              style={
                styles.listCard
              }
            >
              {recentPayments.length ===
              0 ? (
                <div
                  style={
                    styles.emptySmall
                  }
                >
                  Aucun paiement
                  enregistré.
                </div>
              ) : (
                recentPayments.map(
                  ({
                    payment,
                    eleve,
                  }) => (
                    <div
                      key={
                        payment.id
                      }
                      style={
                        styles.paymentRow
                      }
                    >
                      <div
                        style={
                          styles.paymentIcon
                        }
                      >
                        💳
                      </div>

                      <div
                        style={
                          styles.paymentInfo
                        }
                      >
                        <strong>
                          {eleve
                            ? getEleveName(
                                eleve,
                              )
                            : "Élève inconnu"}
                        </strong>

                        <span
                          style={
                            styles.debtorInfoSpan
                          }
                        >
                          {formatDate(
                            payment.date_paiement,
                          )}
                        </span>
                      </div>

                      <div
                        style={
                          styles.paymentAmount
                        }
                      >
                        {formatMoney(
                          payment.montant,
                          payment.devise,
                        )}
                      </div>
                    </div>
                  ),
                )
              )}
            </div>
          </section>
        </div>

        {/* ================================================== */}
        {/* PIED */}
        {/* ================================================== */}

        <footer
          style={styles.footer}
        >
          <div>
            <strong>
              JM GESTION
            </strong>

            <span>
              {" "}
              — Dashboard financier
              scolaire
            </span>
          </div>

          <div>
            Généré le{" "}
            {new Date().toLocaleDateString(
              "fr-FR",
            )}
          </div>
        </footer>
      </div>
    </>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
  icon,
  title,
  value,
  secondaryValue,
  description,
}: {
  icon: string
  title: string
  value: string
  secondaryValue?: string
  description: string
}) {
  return (
    <div
      style={styles.statCard}
    >
      <div
        style={styles.statIcon}
      >
        {icon}
      </div>

      <div
        style={
          styles.statContent
        }
      >
        <div
          style={
            styles.statTitle
          }
        >
          {title}
        </div>

        <div
          style={
            styles.statValue
          }
        >
          {value}
        </div>

        {secondaryValue && (
          <div
            style={
              styles.statSecondary
            }
          >
            {secondaryValue}
          </div>
        )}

        <div
          style={
            styles.statDescription
          }
        >
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// CARTE RECOUVREMENT
// ============================================================

function RecoveryCard({
  title,
  rate,
  paid,
  due,
  devise,
}: {
  title: string
  rate: number
  paid: number
  due: number
  devise: "CDF" | "USD"
}) {
  return (
    <div
      style={
        styles.recoveryCard
      }
    >
      <div
        style={
          styles.recoveryTop
        }
      >
        <div>
          <div
            style={
              styles.recoveryTitle
            }
          >
            {title}
          </div>

          <div
            style={
              styles.recoveryNumbers
            }
          >
            {formatMoney(
              paid,
              devise,
            )}{" "}
            /{" "}
            {formatMoney(
              due,
              devise,
            )}
          </div>
        </div>

        <div
          style={
            styles.recoveryRate
          }
        >
          {rate.toFixed(1)}%
        </div>
      </div>

      <div
        style={
          styles.progressTrackLarge
        }
      >
        <div
          style={{
            ...styles.progressFillLarge,
            width: `${rate}%`,
          }}
        />
      </div>
    </div>
  )
}

// ============================================================
// CARTE STATUT
// ============================================================

function StatusCard({
  icon,
  title,
  value,
  percentage,
}: {
  icon: string
  title: string
  value: number
  percentage: number
}) {
  return (
    <div
      style={styles.statusCard}
    >
      <div
        style={styles.statusIcon}
      >
        {icon}
      </div>

      <div
        style={
          styles.statusContent
        }
      >
        <div
          style={
            styles.statusTitle
          }
        >
          {title}
        </div>

        <div
          style={
            styles.statusValue
          }
        >
          {formatNumber(value)}
        </div>

        <div
          style={
            styles.statusPercentage
          }
        >
          {percentage.toFixed(1)}%
        </div>
      </div>
    </div>
  )
}

// ============================================================
// BADGE STATUT
// ============================================================

function StatusBadge({
  status,
}: {
  status: SituationEleve["statut"]
}) {
  const config: Record<
    SituationEleve["statut"],
    {
      label: string
      background: string
      color: string
    }
  > = {
    SOLDE: {
      label: "SOLDE",
      background: "#dcfce7",
      color: "#166534",
    },

    PARTIEL: {
      label: "PARTIEL",
      background: "#fef3c7",
      color: "#92400e",
    },

    IMPAYÉ: {
      label: "IMPAYÉ",
      background: "#fee2e2",
      color: "#991b1b",
    },

    AUCUN: {
      label: "AUCUN FRAIS",
      background: "#f1f5f9",
      color: "#475569",
    },
  }

  const item = config[status]

  return (
    <span
      style={{
        ...styles.statusBadge,
        background:
          item.background,
        color: item.color,
      }}
    >
      {item.label}
    </span>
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
    color: "#172033",
    padding: "24px",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

  header: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
  },

  backButton: {
    border: "none",
    background: "transparent",
    color: "#475569",
    fontWeight: 700,
    cursor: "pointer",
    padding: "4px 0",
    marginBottom: "14px",
    fontSize: "14px",
  },

  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  titleIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "16px",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 10px 25px rgba(37, 99, 235, 0.20)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "10px",
  },

  printButton: {
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#172033",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
  },

  errorBox: {
    maxWidth: "1500px",
    margin: "0 auto 20px",
    padding: "14px 16px",
    borderRadius: "12px",
    background: "#fee2e2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    fontWeight: 600,
  },

  loadingBox: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#475569",
  },

  loadingIcon: {
    fontSize: "52px",
    marginBottom: "10px",
  },

  cardsGrid: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  statCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    display: "flex",
    alignItems: "flex-start",
    gap: "15px",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    flexShrink: 0,
    borderRadius: "13px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "23px",
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    color: "#64748b",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "5px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 800,
    color: "#172033",
  },

  statSecondary: {
    marginTop: "2px",
    fontSize: "15px",
    fontWeight: 700,
    color: "#2563eb",
  },

  statDescription: {
    marginTop: "7px",
    color: "#94a3b8",
    fontSize: "12px",
  },

  section: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "14px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
    color: "#172033",
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  recoveryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  recoveryCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  recoveryTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "center",
    marginBottom: "16px",
  },

  recoveryTitle: {
    fontWeight: 800,
    fontSize: "15px",
  },

  recoveryNumbers: {
    marginTop: "5px",
    color: "#64748b",
    fontSize: "12px",
  },

  recoveryRate: {
    fontSize: "26px",
    fontWeight: 800,
    color: "#2563eb",
  },

  progressTrackLarge: {
    width: "100%",
    height: "10px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFillLarge: {
    height: "100%",
    background:
      "linear-gradient(90deg, #2563eb, #60a5fa)",
    borderRadius: "999px",
    transition: "width 0.3s ease",
  },

  averageCard: {
    background:
      "linear-gradient(135deg, #172033, #26364f)",
    color: "#fff",
    borderRadius: "18px",
    padding: "20px",
    display: "flex",
    alignItems: "center",
    gap: "15px",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.10)",
  },

  averageIcon: {
    width: "52px",
    height: "52px",
    borderRadius: "14px",
    background:
      "rgba(255,255,255,0.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
    flexShrink: 0,
  },

  averageLabel: {
    fontSize: "13px",
    opacity: 0.75,
    fontWeight: 700,
  },

  averageValue: {
    fontSize: "28px",
    fontWeight: 800,
    marginTop: "2px",
  },

  averageDescription: {
    fontSize: "11px",
    opacity: 0.65,
    marginTop: "3px",
  },

  statusGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  statusCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    display: "flex",
    alignItems: "center",
    gap: "15px",
  },

  statusIcon: {
    fontSize: "30px",
  },

  statusContent: {
    minWidth: 0,
  },

  statusTitle: {
    color: "#64748b",
    fontWeight: 700,
    fontSize: "13px",
  },

  statusValue: {
    fontSize: "27px",
    fontWeight: 800,
    marginTop: "2px",
  },

  statusPercentage: {
    fontSize: "12px",
    color: "#94a3b8",
    marginTop: "2px",
  },

  filterSection: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.04)",
  },

  filterHeader: {
    marginBottom: "18px",
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "2fr 1fr 1fr auto",
    gap: "14px",
    alignItems: "end",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    color: "#475569",
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#172033",
    borderRadius: "10px",
    padding: "11px 12px",
    outline: "none",
    fontSize: "14px",
  },

  resultCount: {
    height: "42px",
    padding: "0 15px",
    borderRadius: "10px",
    background: "#eff6ff",
    color: "#1d4ed8",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    minWidth: "90px",
  },

  tableWrapper: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    overflowX: "auto",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.04)",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1050px",
  },

  th: {
    background: "#f8fafc",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 800,
    textAlign: "left",
    padding: "13px 14px",
    borderBottom:
      "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  tr: {
    borderBottom:
      "1px solid #f1f5f9",
  },

  td: {
    padding: "13px 14px",
    fontSize: "13px",
    color: "#334155",
    whiteSpace: "nowrap",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "999px",
    padding: "6px 9px",
    fontSize: "10px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  miniRecovery: {
    minWidth: "100px",
  },

  miniRecoveryText: {
    fontSize: "10px",
    color: "#64748b",
    fontWeight: 700,
    marginBottom: "3px",
  },

  progressTrack: {
    width: "100%",
    height: "5px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
    marginBottom: "5px",
  },

  progressFill: {
    height: "100%",
    background: "#2563eb",
    borderRadius: "999px",
  },

  emptyBox: {
    padding: "50px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  twoColumns: {
    maxWidth: "1500px",
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "20px",
  },

  listCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.04)",
  },

  debtorRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 15px",
    borderBottom:
      "1px solid #f1f5f9",
  },

  rank: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    background: "#fee2e2",
    color: "#991b1b",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    fontSize: "12px",
    flexShrink: 0,
  },

  debtorInfo: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    flex: 1,
  },

  debtorInfoSpan: {
    color: "#64748b",
    fontSize: "11px",
  },

  debtorAmount: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "2px",
    color: "#991b1b",
    fontSize: "12px",
    fontWeight: 800,
    textAlign: "right",
  },

  emptySmall: {
    padding: "30px 20px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
  },

  paymentRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 15px",
    borderBottom:
      "1px solid #f1f5f9",
  },

  paymentIcon: {
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  paymentInfo: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    flex: 1,
  },

  paymentAmount: {
    fontWeight: 800,
    fontSize: "13px",
    color: "#166534",
    whiteSpace: "nowrap",
  },

  footer: {
    maxWidth: "1500px",
    margin: "30px auto 0",
    padding: "18px 0",
    borderTop:
      "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    color: "#94a3b8",
    fontSize: "12px",
  },
}

// ============================================================
// RESPONSIVE + IMPRESSION
// ============================================================

const responsiveStyles = `
  * {
    box-sizing: border-box;
  }

  @media (max-width: 1100px) {
    .dashboard-cards-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .recovery-grid {
      grid-template-columns: 1fr 1fr !important;
    }

    .dashboard-filters {
      grid-template-columns: 1fr 1fr !important;
    }

    .dashboard-two-columns {
      grid-template-columns: 1fr !important;
    }
  }

  @media (max-width: 700px) {
    .dashboard-frais-page {
      padding: 14px !important;
    }

    .dashboard-cards-grid {
      grid-template-columns: 1fr !important;
    }

    .recovery-grid {
      grid-template-columns: 1fr !important;
    }

    .status-grid {
      grid-template-columns: 1fr !important;
    }

    .dashboard-filters {
      grid-template-columns: 1fr !important;
    }

    .dashboard-frais-page h1 {
      font-size: 24px !important;
    }

    .dashboard-frais-page .titleIcon {
      width: 48px;
      height: 48px;
    }
  }

  @media print {
    body {
      background: white !important;
    }

    .no-print {
      display: none !important;
    }

    .dashboard-frais-page {
      padding: 0 !important;
      background: white !important;
    }

    .dashboard-frais-page section,
    .dashboard-frais-page header,
    .dashboard-frais-page footer {
      break-inside: avoid;
    }

    .dashboard-frais-page {
      font-size: 10px !important;
    }

    .dashboard-frais-page .statCard,
    .dashboard-frais-page .recoveryCard,
    .dashboard-frais-page .averageCard,
    .dashboard-frais-page .statusCard,
    .dashboard-frais-page .tableWrapper,
    .dashboard-frais-page .listCard {
      box-shadow: none !important;
    }

    .dashboard-frais-page .tableWrapper {
      overflow: visible !important;
    }

    .dashboard-frais-page table {
      min-width: 0 !important;
      font-size: 9px !important;
    }

    .dashboard-frais-page th,
    .dashboard-frais-page td {
      padding: 6px !important;
    }
  }
`