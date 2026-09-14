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

type RapportsFinanciersProps = {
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
  created_at: string
}

type Paiement = {
  id: string
  eleve_id: string
  montant: number
  devise: "CDF" | "USD"
  date_paiement: string
  statut: string
}

type RapportClasse = {
  classe: Classe
  eleves: number

  duCDF: number
  duUSD: number

  payeCDF: number
  payeUSD: number

  resteCDF: number
  resteUSD: number

  tauxCDF: number
  tauxUSD: number
}

type RapportMensuel = {
  mois: string
  annee: number

  payeCDF: number
  payeUSD: number

  nombrePaiements: number
}

// ============================================================
// HELPERS
// ============================================================

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }

  if (typeof value === "string") {
    const parsed = Number(
      value
        .replace(/\s/g, "")
        .replace(",", "."),
    )

    return Number.isFinite(parsed)
      ? parsed
      : 0
  }

  return 0
}

function normalizeCurrency(
  value: unknown,
): "CDF" | "USD" {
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

function formatCDF(value: number): string {
  return `${value.toLocaleString("fr-FR", {
    maximumFractionDigits: 0,
  })} CDF`
}

function formatUSD(value: number): string {
  return `$ ${value.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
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

function getName(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function percentage(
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

function monthLabel(
  month: number,
): string {
  const date = new Date(
    2026,
    month,
    1,
  )

  return date.toLocaleDateString(
    "fr-FR",
    {
      month: "long",
    },
  )
}

// ============================================================
// COMPOSANT
// ============================================================

export default function RapportsFinanciers({
  establishmentId,
  onBack,
}: RapportsFinanciersProps) {
  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [frais, setFrais] =
    useState<Frais[]>([])

  const [paiements, setPaiements] =
    useState<Paiement[]>([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState("")

  const currentYear =
    new Date().getFullYear()

  const [year, setYear] =
    useState(currentYear)

  const [month, setMonth] =
    useState("TOUS")

  const [reportType, setReportType] =
    useState("GLOBAL")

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

        setEleves(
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
                  ? String(
                      row.classe_id,
                    )
                  : null,
              statut: String(
                row.statut ?? "",
              ),
            }),
          ),
        )

        setClasses(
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
          ),
        )

        setFrais(
          (fraisResponse.data ?? []).map(
            (row: any) => ({
              id: String(row.id),
              eleve_id:
                row.eleve_id != null
                  ? String(
                      row.eleve_id,
                    )
                  : null,
              classe_id:
                row.classe_id != null
                  ? String(
                      row.classe_id,
                    )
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
              devise:
                normalizeCurrency(
                  row.devise ??
                    row.currency ??
                    "CDF",
                ),
              actif:
                row.actif !== false,
              created_at: String(
                row.created_at ?? "",
              ),
            }),
          ),
        )

        setPaiements(
          (paiementsResponse.data ?? []).map(
            (row: any) => ({
              id: String(row.id),
              eleve_id: String(
                row.eleve_id ?? "",
              ),
              montant: toNumber(
                row.montant ??
                  row.montant_paye ??
                  row.amount ??
                  0,
              ),
              devise:
                normalizeCurrency(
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
                row.statut ??
                  "valide",
              ),
            }),
          ),
        )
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
  // PAIEMENTS DE LA PÉRIODE
  // ==========================================================

  const filteredPayments =
    useMemo(() => {
      return paiements.filter(
        (payment) => {
          if (
            isCancelled(
              payment.statut,
            )
          ) {
            return false
          }

          const date = new Date(
            payment.date_paiement,
          )

          if (
            Number.isNaN(
              date.getTime(),
            )
          ) {
            return false
          }

          if (
            date.getFullYear() !==
            year
          ) {
            return false
          }

          if (
            month !== "TOUS" &&
            date.getMonth() !==
              Number(month)
          ) {
            return false
          }

          return true
        },
      )
    }, [
      paiements,
      year,
      month,
    ])

  // ==========================================================
  // TOTAL PAIEMENTS
  // ==========================================================

  const paymentTotals =
    useMemo(() => {
      let payeCDF = 0
      let payeUSD = 0

      for (const payment of filteredPayments) {
        if (
          payment.devise ===
          "USD"
        ) {
          payeUSD +=
            payment.montant
        } else {
          payeCDF +=
            payment.montant
        }
      }

      return {
        payeCDF,
        payeUSD,
        nombre:
          filteredPayments.length,
      }
    }, [filteredPayments])

  // ==========================================================
  // TOTAL FRAIS
  //
  // Les frais scolaires représentent les montants
  // actuellement enregistrés. Ils ne sont pas filtrés
  // par date de paiement.
  // ==========================================================

  const feeTotals =
    useMemo(() => {
      let duCDF = 0
      let duUSD = 0

      for (const fee of frais) {
        if (!fee.actif) {
          continue
        }

        if (
          fee.devise === "USD"
        ) {
          duUSD += fee.montant
        } else {
          duCDF += fee.montant
        }
      }

      return {
        duCDF,
        duUSD,
      }
    }, [frais])

  // ==========================================================
  // RESTE
  // ==========================================================

  const remaining = useMemo(() => {
    return {
      resteCDF: Math.max(
        0,
        feeTotals.duCDF -
          paymentTotals.payeCDF,
      ),

      resteUSD: Math.max(
        0,
        feeTotals.duUSD -
          paymentTotals.payeUSD,
      ),
    }
  }, [
    feeTotals,
    paymentTotals,
  ])

  // ==========================================================
  // RAPPORT PAR CLASSE
  // ==========================================================

  const classReports =
    useMemo<RapportClasse[]>(() => {
      return classes.map(
        (classe) => {
          const classStudents =
            eleves.filter(
              (eleve) =>
                eleve.classe_id ===
                classe.id,
            )

          let duCDF = 0
          let duUSD = 0

          let payeCDF = 0
          let payeUSD = 0

          for (const eleve of classStudents) {
            const studentFees =
              frais.filter(
                (fee) =>
                  fee.actif &&
                  (
                    fee.eleve_id ===
                      eleve.id ||
                    (
                      fee.eleve_id ==
                        null &&
                      fee.classe_id ===
                        classe.id
                    )
                  ),
              )

            for (const fee of studentFees) {
              if (
                fee.devise ===
                "USD"
              ) {
                duUSD +=
                  fee.montant
              } else {
                duCDF +=
                  fee.montant
              }
            }

            const studentPayments =
              filteredPayments.filter(
                (payment) =>
                  payment.eleve_id ===
                  eleve.id,
              )

            for (const payment of studentPayments) {
              if (
                payment.devise ===
                "USD"
              ) {
                payeUSD +=
                  payment.montant
              } else {
                payeCDF +=
                  payment.montant
              }
            }
          }

          return {
            classe,
            eleves:
              classStudents.length,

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

            tauxCDF:
              percentage(
                payeCDF,
                duCDF,
              ),

            tauxUSD:
              percentage(
                payeUSD,
                duUSD,
              ),
          }
        },
      )
    }, [
      classes,
      eleves,
      frais,
      filteredPayments,
    ])

  // ==========================================================
  // RAPPORT MENSUEL
  // ==========================================================

  const monthlyReports =
    useMemo<RapportMensuel[]>(() => {
      const result: RapportMensuel[] =
        []

      for (
        let monthIndex = 0;
        monthIndex < 12;
        monthIndex++
      ) {
        const payments =
          paiements.filter(
            (payment) => {
              if (
                isCancelled(
                  payment.statut,
                )
              ) {
                return false
              }

              const date =
                new Date(
                  payment.date_paiement,
                )

              return (
                !Number.isNaN(
                  date.getTime(),
                ) &&
                date.getFullYear() ===
                  year &&
                date.getMonth() ===
                  monthIndex
              )
            },
          )

        let payeCDF = 0
        let payeUSD = 0

        for (const payment of payments) {
          if (
            payment.devise ===
            "USD"
          ) {
            payeUSD +=
              payment.montant
          } else {
            payeCDF +=
              payment.montant
          }
        }

        result.push({
          mois:
            monthLabel(
              monthIndex,
            ),

          annee: year,

          payeCDF,
          payeUSD,

          nombrePaiements:
            payments.length,
        })
      }

      return result
    }, [
      paiements,
      year,
    ])

  // ==========================================================
  // ÉLÈVES AYANT PAYÉ DANS LA PÉRIODE
  // ==========================================================

  const payingStudents =
    useMemo(() => {
      const ids =
        new Set(
          filteredPayments.map(
            (payment) =>
              payment.eleve_id,
          ),
        )

      return ids.size
    }, [filteredPayments])

  // ==========================================================
  // RAPPORT DES DERNIERS PAIEMENTS
  // ==========================================================

  const recentPayments =
    useMemo(() => {
      return filteredPayments
        .slice(0, 10)
        .map((payment) => ({
          payment,
          eleve:
            eleves.find(
              (eleve) =>
                eleve.id ===
                payment.eleve_id,
            ) ?? null,
        }))
    }, [
      filteredPayments,
      eleves,
    ])

  // ==========================================================
  // ANNÉES DISPONIBLES
  // ==========================================================

  const availableYears =
    useMemo(() => {
      const years = new Set<number>()

      years.add(currentYear)
      years.add(currentYear - 1)
      years.add(currentYear - 2)

      for (const payment of paiements) {
        const date = new Date(
          payment.date_paiement,
        )

        if (
          !Number.isNaN(
            date.getTime(),
          )
        ) {
          years.add(
            date.getFullYear(),
          )
        }
      }

      return Array.from(years).sort(
        (a, b) => b - a,
      )
    }, [
      paiements,
      currentYear,
    ])

  // ==========================================================
  // TAUX
  // ==========================================================

  const tauxCDF =
    percentage(
      paymentTotals.payeCDF,
      feeTotals.duCDF,
    )

  const tauxUSD =
    percentage(
      paymentTotals.payeUSD,
      feeTotals.duUSD,
    )

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    window.print()
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loading}>
          <div style={styles.loadingIcon}>
            📈
          </div>

          <h2>
            Génération du rapport...
          </h2>

          <p>
            Chargement des données
            financières.
          </p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <>
      <style>
        {responsiveStyles}
      </style>

      <div
        style={styles.page}
        className="rapports-financiers-page"
      >
        {/* ================================================== */}
        {/* HEADER */}
        {/* ================================================== */}

        <header style={styles.header}>
          <div>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
              className="no-print"
            >
              ← Retour
            </button>

            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>
                📈
              </div>

              <div>
                <h1 style={styles.title}>
                  Rapports financiers
                </h1>

                <p style={styles.subtitle}>
                  Analyse financière de
                  l'établissement
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            style={styles.printButton}
            className="no-print"
          >
            🖨️ Imprimer le rapport
          </button>
        </header>

        {/* ================================================== */}
        {/* ERREUR */}
        {/* ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            ⚠️ {error}
          </div>
        )}

        {/* ================================================== */}
        {/* FILTRES */}
        {/* ================================================== */}

        <section
          style={styles.filtersCard}
          className="no-print"
        >
          <div>
            <h2 style={styles.filterTitle}>
              ⚙️ Paramètres du rapport
            </h2>

            <p style={styles.filterSubtitle}>
              Sélectionnez la période et le
              type de rapport.
            </p>
          </div>

          <div
            style={styles.filters}
            className="report-filters"
          >
            <div style={styles.field}>
              <label style={styles.label}>
                Année
              </label>

              <select
                value={year}
                onChange={(event) =>
                  setYear(
                    Number(
                      event.target.value,
                    ),
                  )
                }
                style={styles.input}
              >
                {availableYears.map(
                  (item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Mois
              </label>

              <select
                value={month}
                onChange={(event) =>
                  setMonth(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="TOUS">
                  Toute l'année
                </option>

                {Array.from(
                  { length: 12 },
                  (_, index) => (
                    <option
                      key={index}
                      value={index}
                    >
                      {monthLabel(
                        index,
                      )}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Type de rapport
              </label>

              <select
                value={reportType}
                onChange={(event) =>
                  setReportType(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="GLOBAL">
                  Rapport global
                </option>

                <option value="CLASSES">
                  Par classe
                </option>

                <option value="MENSUEL">
                  Rapport mensuel
                </option>

                <option value="PAIEMENTS">
                  Paiements
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* ================================================== */}
        {/* ENTÊTE RAPPORT */}
        {/* ================================================== */}

        <section style={styles.reportHeader}>
          <div>
            <div style={styles.reportBadge}>
              RAPPORT FINANCIER
            </div>

            <h2 style={styles.reportTitle}>
              Situation financière —{" "}
              {year}
            </h2>

            <p style={styles.reportDate}>
              Période :{" "}
              {month === "TOUS"
                ? "Toute l'année"
                : monthLabel(
                    Number(month),
                  )}
            </p>
          </div>

          <div style={styles.reportMeta}>
            <strong>
              JM GESTION
            </strong>

            <span>
              Rapport scolaire
            </span>
          </div>
        </section>

        {/* ================================================== */}
        {/* CARTES */}
        {/* ================================================== */}

        <section
          style={styles.cards}
          className="report-cards"
        >
          <ReportCard
            icon="💰"
            title="Total dû"
            main={formatCDF(
              feeTotals.duCDF,
            )}
            secondary={formatUSD(
              feeTotals.duUSD,
            )}
            description="Frais scolaires enregistrés"
          />

          <ReportCard
            icon="💳"
            title="Total encaissé"
            main={formatCDF(
              paymentTotals.payeCDF,
            )}
            secondary={formatUSD(
              paymentTotals.payeUSD,
            )}
            description={`${paymentTotals.nombre} paiement(s) dans la période`}
          />

          <ReportCard
            icon="⏳"
            title="Reste à payer"
            main={formatCDF(
              remaining.resteCDF,
            )}
            secondary={formatUSD(
              remaining.resteUSD,
            )}
            description="Solde restant"
          />

          <ReportCard
            icon="👨‍🎓"
            title="Élèves payeurs"
            main={String(
              payingStudents,
            )}
            description="Élèves ayant payé dans la période"
          />
        </section>

        {/* ================================================== */}
        {/* RECOUVREMENT */}
        {/* ================================================== */}

        <section style={styles.section}>
          <div style={styles.sectionHeading}>
            <div>
              <h2 style={styles.sectionTitle}>
                📊 Taux de recouvrement
              </h2>

              <p style={styles.sectionSubtitle}>
                CDF et USD sont calculés
                séparément.
              </p>
            </div>
          </div>

          <div
            style={styles.recoveryGrid}
            className="recovery-grid"
          >
            <RecoveryBox
              title="CDF"
              rate={tauxCDF}
              paid={paymentTotals.payeCDF}
              due={feeTotals.duCDF}
              format={formatCDF}
            />

            <RecoveryBox
              title="USD"
              rate={tauxUSD}
              paid={paymentTotals.payeUSD}
              due={feeTotals.duUSD}
              format={formatUSD}
            />
          </div>
        </section>

        {/* ================================================== */}
        {/* RAPPORT GLOBAL */}
        {/* ================================================== */}

        {reportType ===
          "GLOBAL" && (
          <>
            <section style={styles.section}>
              <div
                style={
                  styles.sectionHeading
                }
              >
                <div>
                  <h2
                    style={
                      styles.sectionTitle
                    }
                  >
                    📋 Résumé financier
                  </h2>

                  <p
                    style={
                      styles.sectionSubtitle
                    }
                  >
                    Vue générale de la
                    situation financière.
                  </p>
                </div>
              </div>

              <div
                style={styles.summaryTable}
              >
                <div
                  style={
                    styles.summaryRow
                  }
                >
                  <strong>
                    Montant total dû
                  </strong>

                  <span>
                    {formatCDF(
                      feeTotals.duCDF,
                    )}
                  </span>

                  <span>
                    {formatUSD(
                      feeTotals.duUSD,
                    )}
                  </span>
                </div>

                <div
                  style={
                    styles.summaryRow
                  }
                >
                  <strong>
                    Montant total payé
                  </strong>

                  <span>
                    {formatCDF(
                      paymentTotals.payeCDF,
                    )}
                  </span>

                  <span>
                    {formatUSD(
                      paymentTotals.payeUSD,
                    )}
                  </span>
                </div>

                <div
                  style={
                    styles.summaryRow
                  }
                >
                  <strong>
                    Reste à payer
                  </strong>

                  <span>
                    {formatCDF(
                      remaining.resteCDF,
                    )}
                  </span>

                  <span>
                    {formatUSD(
                      remaining.resteUSD,
                    )}
                  </span>
                </div>

                <div
                  style={{
                    ...styles.summaryRow,
                    ...styles.summaryTotal,
                  }}
                >
                  <strong>
                    Taux de recouvrement
                  </strong>

                  <span>
                    {tauxCDF.toFixed(
                      1,
                    )}
                    %
                  </span>

                  <span>
                    {tauxUSD.toFixed(
                      1,
                    )}
                    %
                  </span>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ================================================== */}
        {/* PAR CLASSE */}
        {/* ================================================== */}

        {(reportType ===
          "CLASSES" ||
          reportType ===
            "GLOBAL") && (
          <section style={styles.section}>
            <div
              style={
                styles.sectionHeading
              }
            >
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  🏫 Rapport par classe
                </h2>

                <p
                  style={
                    styles.sectionSubtitle
                  }
                >
                  Comparaison des situations
                  financières.
                </p>
              </div>
            </div>

            <div
              style={styles.tableWrapper}
            >
              {classReports.length ===
              0 ? (
                <div
                  style={
                    styles.emptyBox
                  }
                >
                  Aucune classe disponible.
                </div>
              ) : (
                <table
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th
                        style={styles.th}
                      >
                        Classe
                      </th>

                      <th
                        style={styles.th}
                      >
                        Élèves
                      </th>

                      <th
                        style={styles.th}
                      >
                        Dû CDF
                      </th>

                      <th
                        style={styles.th}
                      >
                        Payé CDF
                      </th>

                      <th
                        style={styles.th}
                      >
                        Reste CDF
                      </th>

                      <th
                        style={styles.th}
                      >
                        Dû USD
                      </th>

                      <th
                        style={styles.th}
                      >
                        Payé USD
                      </th>

                      <th
                        style={styles.th}
                      >
                        Reste USD
                      </th>

                      <th
                        style={styles.th}
                      >
                        Recouvrement
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {classReports.map(
                      (item) => (
                        <tr
                          key={
                            item.classe
                              .id
                          }
                        >
                          <td
                            style={
                              styles.td
                            }
                          >
                            <strong>
                              {
                                item.classe
                                  .nom
                              }
                            </strong>

                            {item.classe
                              .niveau && (
                              <div
                                style={
                                  styles.smallText
                                }
                              >
                                {
                                  item.classe
                                    .niveau
                                }
                              </div>
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {
                              item.eleves
                            }
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatCDF(
                              item.duCDF,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatCDF(
                              item.payeCDF,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatCDF(
                              item.resteCDF,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatUSD(
                              item.duUSD,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatUSD(
                              item.payeUSD,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {formatUSD(
                              item.resteUSD,
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <div
                              style={
                                styles.rateCell
                              }
                            >
                              <span>
                                CDF{" "}
                                {item.tauxCDF.toFixed(
                                  0,
                                )}
                                %
                              </span>

                              <div
                                style={
                                  styles.progress
                                }
                              >
                                <div
                                  style={{
                                    ...styles.progressFill,
                                    width: `${item.tauxCDF}%`,
                                  }}
                                />
                              </div>

                              <span>
                                USD{" "}
                                {item.tauxUSD.toFixed(
                                  0,
                                )}
                                %
                              </span>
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
        )}

        {/* ================================================== */}
        {/* RAPPORT MENSUEL */}
        {/* ================================================== */}

        {(reportType ===
          "MENSUEL" ||
          reportType ===
            "GLOBAL") && (
          <section style={styles.section}>
            <div
              style={
                styles.sectionHeading
              }
            >
              <div>
                <h2
                  style={
                    styles.sectionTitle
                  }
                >
                  📅 Évolution mensuelle
                </h2>

                <p
                  style={
                    styles.sectionSubtitle
                  }
                >
                  Encaissements enregistrés
                  durant {year}.
                </p>
              </div>
            </div>

            <div
              style={styles.monthGrid}
              className="month-grid"
            >
              {monthlyReports.map(
                (item) => {
                  const total =
                    item.payeCDF +
                    item.payeUSD

                  const max =
                    Math.max(
                      ...monthlyReports.map(
                        (monthItem) =>
                          monthItem
                            .payeCDF +
                          monthItem
                            .payeUSD,
                      ),
                      1,
                    )

                  const width =
                    Math.min(
                      100,
                      (total / max) *
                        100,
                    )

                  return (
                    <div
                      key={item.mois}
                      style={
                        styles.monthCard
                      }
                    >
                      <div
                        style={
                          styles.monthTop
                        }
                      >
                        <strong>
                          {item.mois}
                        </strong>

                        <span>
                          {
                            item.nombrePaiements
                          }{" "}
                          paiement
                          {item.nombrePaiements !==
                          1
                            ? "s"
                            : ""}
                        </span>
                      </div>

                      <div
                        style={
                          styles.monthBar
                        }
                      >
                        <div
                          style={{
                            ...styles.monthBarFill,
                            width: `${width}%`,
                          }}
                        />
                      </div>

                      <div
                        style={
                          styles.monthAmounts
                        }
                      >
                        <span>
                          {formatCDF(
                            item.payeCDF,
                          )}
                        </span>

                        <span>
                          {formatUSD(
                            item.payeUSD,
                          )}
                        </span>
                      </div>
                    </div>
                  )
                },
              )}
            </div>
          </section>
        )}

        {/* ================================================== */}
        {/* PAIEMENTS */}
        {/* ================================================== */}

        {(reportType ===
          "PAIEMENTS" ||
          reportType ===
            "GLOBAL") && (
          <section style={styles.section}>
            <div
              style={
                styles.sectionHeading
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
                  Paiements enregistrés pour
                  la période sélectionnée.
                </p>
              </div>
            </div>

            <div
              style={styles.tableWrapper}
            >
              {recentPayments.length ===
              0 ? (
                <div
                  style={
                    styles.emptyBox
                  }
                >
                  Aucun paiement trouvé
                  pour cette période.
                </div>
              ) : (
                <table
                  style={styles.table}
                >
                  <thead>
                    <tr>
                      <th
                        style={styles.th}
                      >
                        Date
                      </th>

                      <th
                        style={styles.th}
                      >
                        Élève
                      </th>

                      <th
                        style={styles.th}
                      >
                        Classe
                      </th>

                      <th
                        style={styles.th}
                      >
                        Montant
                      </th>

                      <th
                        style={styles.th}
                      >
                        Statut
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentPayments.map(
                      ({
                        payment,
                        eleve,
                      }) => {
                        const classe =
                          eleve
                            ? classes.find(
                                (
                                  item,
                                ) =>
                                  item.id ===
                                  eleve.classe_id,
                              )
                            : null

                        return (
                          <tr
                            key={
                              payment.id
                            }
                          >
                            <td
                              style={
                                styles.td
                              }
                            >
                              {formatDate(
                                payment.date_paiement,
                              )}
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              <strong>
                                {eleve
                                  ? getName(
                                      eleve,
                                    )
                                  : "Élève inconnu"}
                              </strong>
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              {classe
                                ?.nom ??
                                "—"}
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              <strong>
                                {payment.devise ===
                                "USD"
                                  ? formatUSD(
                                      payment.montant,
                                    )
                                  : formatCDF(
                                      payment.montant,
                                    )}
                              </strong>
                            </td>

                            <td
                              style={
                                styles.td
                              }
                            >
                              <span
                                style={
                                  styles.validBadge
                                }
                              >
                                ✓ Validé
                              </span>
                            </td>
                          </tr>
                        )
                      },
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {/* ================================================== */}
        {/* NOTE */}
        {/* ================================================== */}

        <section
          style={styles.noteBox}
        >
          <strong>
            ℹ️ Note financière
          </strong>

          <p>
            Les montants en CDF et en USD
            sont conservés séparément.
            Aucun taux de change n'est
            appliqué automatiquement dans
            ce rapport.
          </p>
        </section>

        {/* ================================================== */}
        {/* FOOTER */}
        {/* ================================================== */}

        <footer style={styles.footer}>
          <div>
            <strong>
              JM GESTION
            </strong>

            <span>
              {" "}
              — Rapports financiers scolaires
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
// CARTE RAPPORT
// ============================================================

function ReportCard({
  icon,
  title,
  main,
  secondary,
  description,
}: {
  icon: string
  title: string
  main: string
  secondary?: string
  description: string
}) {
  return (
    <div style={styles.reportCard}>
      <div style={styles.reportCardIcon}>
        {icon}
      </div>

      <div>
        <div
          style={
            styles.reportCardTitle
          }
        >
          {title}
        </div>

        <div
          style={
            styles.reportCardMain
          }
        >
          {main}
        </div>

        {secondary && (
          <div
            style={
              styles.reportCardSecondary
            }
          >
            {secondary}
          </div>
        )}

        <div
          style={
            styles.reportCardDescription
          }
        >
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// RECOVERY BOX
// ============================================================

function RecoveryBox({
  title,
  rate,
  paid,
  due,
  format,
}: {
  title: string
  rate: number
  paid: number
  due: number
  format: (
    value: number,
  ) => string
}) {
  return (
    <div style={styles.recoveryBox}>
      <div
        style={
          styles.recoveryHeader
        }
      >
        <div>
          <span
            style={
              styles.recoveryCurrency
            }
          >
            {title}
          </span>

          <div
            style={
              styles.recoveryAmounts
            }
          >
            {format(paid)} /{" "}
            {format(due)}
          </div>
        </div>

        <strong
          style={
            styles.recoveryPercent
          }
        >
          {rate.toFixed(1)}%
        </strong>
      </div>

      <div
        style={
          styles.recoveryTrack
        }
      >
        <div
          style={{
            ...styles.recoveryFill,
            width: `${rate}%`,
          }}
        />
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
    color: "#172033",
    padding: "24px",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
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
    cursor: "pointer",
    fontWeight: 700,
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
    borderRadius: "16px",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow:
      "0 10px 25px rgba(37,99,235,.20)",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  printButton: {
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#172033",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  errorBox: {
    maxWidth: "1500px",
    margin: "0 auto 20px",
    padding: "14px",
    borderRadius: "12px",
    background: "#fee2e2",
    color: "#991b1b",
    border: "1px solid #fecaca",
  },

  loading: {
    minHeight: "70vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    color: "#64748b",
  },

  loadingIcon: {
    fontSize: "52px",
    marginBottom: "10px",
  },

  filtersCard: {
    maxWidth: "1500px",
    margin: "0 auto 22px",
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    boxShadow:
      "0 8px 25px rgba(15,23,42,.05)",
  },

  filterTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
  },

  filterSubtitle: {
    margin: "4px 0 18px",
    color: "#64748b",
    fontSize: "13px",
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, 1fr)",
    gap: "14px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#475569",
  },

  input: {
    width: "100%",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "#fff",
    color: "#172033",
    fontSize: "14px",
    outline: "none",
  },

  reportHeader: {
    maxWidth: "1500px",
    margin: "0 auto 22px",
    padding: "22px",
    background:
      "linear-gradient(135deg, #172033, #26364f)",
    color: "#fff",
    borderRadius: "18px",
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    alignItems: "center",
  },

  reportBadge: {
    display: "inline-block",
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "1px",
    opacity: 0.7,
    marginBottom: "6px",
  },

  reportTitle: {
    margin: 0,
    fontSize: "23px",
    fontWeight: 800,
  },

  reportDate: {
    margin: "5px 0 0",
    fontSize: "13px",
    opacity: 0.7,
  },

  reportMeta: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    fontSize: "13px",
  },

  cards: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  reportCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "19px",
    display: "flex",
    gap: "14px",
    alignItems: "flex-start",
    boxShadow:
      "0 8px 25px rgba(15,23,42,.05)",
  },

  reportCardIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "13px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0,
  },

  reportCardTitle: {
    fontSize: "12px",
    color: "#64748b",
    fontWeight: 700,
  },

  reportCardMain: {
    fontSize: "20px",
    fontWeight: 800,
    marginTop: "3px",
  },

  reportCardSecondary: {
    fontSize: "14px",
    color: "#2563eb",
    fontWeight: 700,
    marginTop: "2px",
  },

  reportCardDescription: {
    marginTop: "5px",
    fontSize: "11px",
    color: "#94a3b8",
  },

  section: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
  },

  sectionHeading: {
    marginBottom: "14px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 800,
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  recoveryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
  },

  recoveryBox: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "20px",
    boxShadow:
      "0 8px 25px rgba(15,23,42,.05)",
  },

  recoveryHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "14px",
  },

  recoveryCurrency: {
    display: "inline-block",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "8px",
    padding: "5px 8px",
    fontSize: "11px",
    fontWeight: 800,
  },

  recoveryAmounts: {
    marginTop: "7px",
    color: "#64748b",
    fontSize: "12px",
  },

  recoveryPercent: {
    fontSize: "28px",
    color: "#2563eb",
  },

  recoveryTrack: {
    width: "100%",
    height: "10px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  recoveryFill: {
    height: "100%",
    background:
      "linear-gradient(90deg,#2563eb,#60a5fa)",
    borderRadius: "999px",
  },

  summaryTable: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    overflow: "hidden",
  },

  summaryRow: {
    display: "grid",
    gridTemplateColumns:
      "2fr 1fr 1fr",
    gap: "10px",
    padding: "15px 18px",
    borderBottom:
      "1px solid #f1f5f9",
    fontSize: "13px",
  },

  summaryTotal: {
    background: "#f8fafc",
    borderBottom: "none",
    fontWeight: 800,
  },

  tableWrapper: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    overflowX: "auto",
    boxShadow:
      "0 8px 25px rgba(15,23,42,.04)",
  },

  table: {
    width: "100%",
    minWidth: "1050px",
    borderCollapse: "collapse",
  },

  th: {
    padding: "13px 14px",
    background: "#f8fafc",
    borderBottom:
      "1px solid #e2e8f0",
    textAlign: "left",
    fontSize: "11px",
    color: "#475569",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 14px",
    borderBottom:
      "1px solid #f1f5f9",
    fontSize: "12px",
    color: "#334155",
    whiteSpace: "nowrap",
  },

  smallText: {
    marginTop: "3px",
    color: "#94a3b8",
    fontSize: "10px",
  },

  rateCell: {
    minWidth: "105px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    fontSize: "10px",
    fontWeight: 700,
    color: "#64748b",
  },

  progress: {
    width: "100%",
    height: "5px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    background: "#2563eb",
    borderRadius: "999px",
  },

  validBadge: {
    display: "inline-flex",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#dcfce7",
    color: "#166534",
    fontSize: "10px",
    fontWeight: 800,
  },

  monthGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "12px",
  },

  monthCard: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "15px",
  },

  monthTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "10px",
    textTransform: "capitalize",
    fontSize: "13px",
  },

  monthBar: {
    height: "8px",
    background: "#e2e8f0",
    borderRadius: "999px",
    overflow: "hidden",
  },

  monthBarFill: {
    height: "100%",
    background:
      "linear-gradient(90deg,#2563eb,#60a5fa)",
    borderRadius: "999px",
  },

  monthAmounts: {
    marginTop: "9px",
    display: "flex",
    justifyContent: "space-between",
    gap: "8px",
    fontSize: "10px",
    color: "#64748b",
  },

  emptyBox: {
    padding: "45px 20px",
    textAlign: "center",
    color: "#64748b",
  },

  noteBox: {
    maxWidth: "1500px",
    margin: "0 auto 25px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    borderRadius: "14px",
    padding: "15px 17px",
    fontSize: "12px",
  },

  footer: {
    maxWidth: "1500px",
    margin: "0 auto",
    padding: "18px 0",
    borderTop:
      "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    color: "#94a3b8",
    fontSize: "11px",
  },
}

// ============================================================
// RESPONSIVE / PRINT
// ============================================================

const responsiveStyles = `
  @media (max-width: 1100px) {
    .report-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .report-filters {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .month-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }
  }

  @media (max-width: 700px) {
    .rapports-financiers-page {
      padding: 14px !important;
    }

    .report-cards {
      grid-template-columns: 1fr !important;
    }

    .report-filters {
      grid-template-columns: 1fr !important;
    }

    .recovery-grid {
      grid-template-columns: 1fr !important;
    }

    .month-grid {
      grid-template-columns: 1fr !important;
    }

    .rapports-financiers-page h1 {
      font-size: 24px !important;
    }

    .rapports-financiers-page header {
      flex-direction: column !important;
    }
  }

  @media print {
    body {
      background: #fff !important;
    }

    .no-print {
      display: none !important;
    }

    .rapports-financiers-page {
      padding: 0 !important;
      background: #fff !important;
    }

    .rapports-financiers-page section,
    .rapports-financiers-page header,
    .rapports-financiers-page footer {
      break-inside: avoid;
    }

    .rapports-financiers-page .tableWrapper {
      overflow: visible !important;
    }

    .rapports-financiers-page table {
      min-width: 0 !important;
      font-size: 8px !important;
    }

    .rapports-financiers-page th,
    .rapports-financiers-page td {
      padding: 6px !important;
    }

    .rapports-financiers-page .reportCard,
    .rapports-financiers-page .recoveryBox,
    .rapports-financiers-page .monthCard,
    .rapports-financiers-page .summaryTable,
    .rapports-financiers-page .tableWrapper {
      box-shadow: none !important;
    }
  }
`