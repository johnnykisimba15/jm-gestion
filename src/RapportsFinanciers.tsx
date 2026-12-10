
import { useEffect, useMemo, useState } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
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
  nom: string
  description: string
  montant: number
  devise: "CDF" | "USD"
  niveau: string
  periode: string
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string
  frais_id: string | null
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
  payeCDF: number
  payeUSD: number
  nombrePaiements: number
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
}

// ============================================================
// FONCTIONS UTILITAIRES
// ============================================================

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0
  }

  if (typeof value === "string") {
    const parsed = Number(
      value.replace(/\s/g, "").replace(",", "."),
    )
    return Number.isFinite(parsed) ? parsed : 0
  }

  return 0
}

function normalizeCurrency(value: unknown): "CDF" | "USD" {
  const currency = String(value ?? "").trim().toUpperCase()

  return currency === "USD" ||
    currency === "$" ||
    currency.includes("DOLLAR")
    ? "USD"
    : "CDF"
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function isCancelled(value: unknown): boolean {
  return [
    "annule",
    "annulation",
    "cancelled",
    "canceled",
  ].includes(normalizeText(value))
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
  if (!value) return "—"

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR", {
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

function percentage(paid: number, due: number): number {
  if (due <= 0) return 0

  return Math.min(
    100,
    Math.max(0, (paid / due) * 100),
  )
}

function monthLabel(month: number): string {
  return new Date(2000, month, 1).toLocaleDateString(
    "fr-FR",
    { month: "long" },
  )
}

function feeMatchesLevel(
  fee: Frais,
  classe: Classe | undefined,
): boolean {
  if (!fee.niveau.trim()) return true
  if (!classe?.niveau.trim()) return false

  return (
    normalizeText(fee.niveau) ===
    normalizeText(classe.niveau)
  )
}

function getStudentFees(
  eleve: Eleve,
  classes: Classe[],
  frais: Frais[],
): Frais[] {
  const classe = classes.find(
    (item) => item.id === eleve.classe_id,
  )

  return frais.filter(
    (fee) =>
      fee.actif &&
      feeMatchesLevel(fee, classe),
  )
}

function getStudentDue(
  eleve: Eleve,
  classes: Classe[],
  frais: Frais[],
) {
  let duCDF = 0
  let duUSD = 0

  for (const fee of getStudentFees(eleve, classes, frais)) {
    if (fee.devise === "USD") {
      duUSD += fee.montant
    } else {
      duCDF += fee.montant
    }
  }

  return { duCDF, duUSD }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function RapportsFinanciers({
  establishmentId,
  onBack,
}: Props) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")

  const currentYear = new Date().getFullYear()

  const [year, setYear] = useState(currentYear)
  const [month, setMonth] = useState("TOUS")
  const [reportType, setReportType] = useState("GLOBAL")

  // ==========================================================
  // CHARGEMENT DES DONNÉES SUPABASE
  // ==========================================================

  useEffect(() => {
    let mounted = true

    async function loadData() {
      if (!establishmentId) {
        setError("Établissement non identifié.")
        setLoading(false)
        return
      }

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
            .eq("establishment_id", establishmentId),

          supabase
            .from("classes")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("nom"),

          supabase
            .from("frais_scolaires")
            .select("*")
            .eq("establishment_id", establishmentId),

          supabase
            .from("paiements_scolaires")
            .select("*")
            .eq("establishment_id", establishmentId)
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

        if (!mounted) return

        const normalizedEleves: Eleve[] = (
          elevesResponse.data ?? []
        ).map((row: any) => ({
          id: String(row.id),
          nom: String(row.nom ?? ""),
          postnom: String(row.postnom ?? ""),
          prenom: String(row.prenom ?? ""),
          classe_id:
            row.classe_id != null
              ? String(row.classe_id)
              : null,
          statut: String(row.statut ?? ""),
        }))

        const normalizedClasses: Classe[] = (
          classesResponse.data ?? []
        ).map((row: any) => ({
          id: String(row.id),
          nom: String(row.nom ?? ""),
          niveau: String(row.niveau ?? ""),
        }))

        const normalizedFrais: Frais[] = (
          fraisResponse.data ?? []
        ).map((row: any) => ({
          id: String(row.id),
          nom: String(row.nom ?? "Frais scolaire"),
          description: String(row.description ?? ""),
          montant: toNumber(row.montant),
          devise: normalizeCurrency(row.devise),
          niveau: String(row.niveau ?? ""),
          periode: String(row.periode ?? ""),
          actif: row.actif !== false,
        }))

        const normalizedPaiements: Paiement[] = (
          paiementsResponse.data ?? []
        ).map((row: any) => ({
          id: String(row.id),
          eleve_id: String(row.eleve_id ?? ""),
          frais_id:
            row.frais_id != null
              ? String(row.frais_id)
              : null,
          montant: toNumber(row.montant),
          devise: normalizeCurrency(row.devise),
          date_paiement: String(
            row.date_paiement ?? row.created_at ?? "",
          ),
          statut: String(row.statut ?? "valide"),
        }))

        setEleves(normalizedEleves)
        setClasses(normalizedClasses)
        setFrais(normalizedFrais)
        setPaiements(normalizedPaiements)
      } catch (err) {
        console.error(
          "Erreur chargement rapports financiers :",
          err,
        )

        if (mounted) {
          setError(
            "Impossible de charger les données financières. Vérifiez les tables et les autorisations Supabase.",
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
  // FILTRAGE DES PAIEMENTS
  // ==========================================================

  const validPayments = useMemo(
    () =>
      paiements.filter(
        (payment) =>
          !isCancelled(payment.statut) &&
          payment.eleve_id !== "" &&
          payment.montant >= 0,
      ),
    [paiements],
  )

  const filteredPayments = useMemo(
    () =>
      validPayments.filter((payment) => {
        const date = new Date(payment.date_paiement)

        return (
          !Number.isNaN(date.getTime()) &&
          date.getFullYear() === year &&
          (month === "TOUS" ||
            date.getMonth() === Number(month))
        )
      }),
    [validPayments, year, month],
  )

  // ==========================================================
  // TOTAUX DES PAIEMENTS
  // ==========================================================

  const paymentTotals = useMemo(() => {
    let payeCDF = 0
    let payeUSD = 0

    for (const payment of filteredPayments) {
      if (payment.devise === "USD") {
        payeUSD += payment.montant
      } else {
        payeCDF += payment.montant
      }
    }

    return {
      payeCDF,
      payeUSD,
      nombre: filteredPayments.length,
    }
  }, [filteredPayments])

  // ==========================================================
  // TOTAUX DES FRAIS
  // ==========================================================

  const feeTotals = useMemo(() => {
    let duCDF = 0
    let duUSD = 0

    for (const eleve of eleves) {
      const due = getStudentDue(
        eleve,
        classes,
        frais,
      )

      duCDF += due.duCDF
      duUSD += due.duUSD
    }

    return { duCDF, duUSD }
  }, [eleves, classes, frais])

  const remaining = useMemo(
    () => ({
      resteCDF: Math.max(
        0,
        feeTotals.duCDF - paymentTotals.payeCDF,
      ),
      resteUSD: Math.max(
        0,
        feeTotals.duUSD - paymentTotals.payeUSD,
      ),
    }),
    [feeTotals, paymentTotals],
  )

  // ==========================================================
  // RAPPORT PAR CLASSE
  // ==========================================================

  const classReports = useMemo<RapportClasse[]>(
    () =>
      classes.map((classe) => {
        const classStudents = eleves.filter(
          (eleve) => eleve.classe_id === classe.id,
        )

        let duCDF = 0
        let duUSD = 0
        let payeCDF = 0
        let payeUSD = 0

        for (const eleve of classStudents) {
          const due = getStudentDue(
            eleve,
            classes,
            frais,
          )

          duCDF += due.duCDF
          duUSD += due.duUSD

          for (const payment of filteredPayments) {
            if (payment.eleve_id !== eleve.id) continue

            if (payment.devise === "USD") {
              payeUSD += payment.montant
            } else {
              payeCDF += payment.montant
            }
          }
        }

        return {
          classe,
          eleves: classStudents.length,
          duCDF,
          duUSD,
          payeCDF,
          payeUSD,
          resteCDF: Math.max(0, duCDF - payeCDF),
          resteUSD: Math.max(0, duUSD - payeUSD),
          tauxCDF: percentage(payeCDF, duCDF),
          tauxUSD: percentage(payeUSD, duUSD),
        }
      }),
    [classes, eleves, frais, filteredPayments],
  )

  // ==========================================================
  // RAPPORT MENSUEL
  // ==========================================================

  const monthlyReports = useMemo<RapportMensuel[]>(
    () =>
      Array.from({ length: 12 }, (_, monthIndex) => {
        const payments = validPayments.filter(
          (payment) => {
            const date = new Date(
              payment.date_paiement,
            )

            return (
              !Number.isNaN(date.getTime()) &&
              date.getFullYear() === year &&
              date.getMonth() === monthIndex
            )
          },
        )

        let payeCDF = 0
        let payeUSD = 0

        for (const payment of payments) {
          if (payment.devise === "USD") {
            payeUSD += payment.montant
          } else {
            payeCDF += payment.montant
          }
        }

        return {
          mois: monthLabel(monthIndex),
          payeCDF,
          payeUSD,
          nombrePaiements: payments.length,
        }
      }),
    [validPayments, year],
  )

  // ==========================================================
  // SITUATION FINANCIÈRE DES ÉLÈVES
  // ==========================================================

  const studentReports = useMemo<SituationEleve[]>(
    () =>
      eleves.map((eleve) => {
        const due = getStudentDue(
          eleve,
          classes,
          frais,
        )

        const studentPayments = filteredPayments.filter(
          (payment) => payment.eleve_id === eleve.id,
        )

        let payeCDF = 0
        let payeUSD = 0

        for (const payment of studentPayments) {
          if (payment.devise === "USD") {
            payeUSD += payment.montant
          } else {
            payeCDF += payment.montant
          }
        }

        return {
          eleve,
          classe:
            classes.find(
              (item) => item.id === eleve.classe_id,
            ) ?? null,
          duCDF: due.duCDF,
          duUSD: due.duUSD,
          payeCDF,
          payeUSD,
          resteCDF: Math.max(0, due.duCDF - payeCDF),
          resteUSD: Math.max(0, due.duUSD - payeUSD),
        }
      }),
    [eleves, classes, frais, filteredPayments],
  )

  // ==========================================================
  // INDICATEURS COMPLÉMENTAIRES
  // ==========================================================

  const payingStudents = useMemo(
    () =>
      new Set(
        filteredPayments.map(
          (payment) => payment.eleve_id,
        ),
      ).size,
    [filteredPayments],
  )

  const recentPayments = useMemo(
    () =>
      filteredPayments.slice(0, 10).map((payment) => ({
        payment,
        eleve:
          eleves.find(
            (eleve) => eleve.id === payment.eleve_id,
          ) ?? null,
      })),
    [filteredPayments, eleves],
  )

  const availableYears = useMemo(() => {
    const years = new Set<number>([
      currentYear,
      currentYear - 1,
      currentYear - 2,
    ])

    for (const payment of paiements) {
      const date = new Date(payment.date_paiement)

      if (!Number.isNaN(date.getTime())) {
        years.add(date.getFullYear())
      }
    }

    return Array.from(years).sort(
      (a, b) => b - a,
    )
  }, [paiements, currentYear])

  const tauxCDF = percentage(
    paymentTotals.payeCDF,
    feeTotals.duCDF,
  )

  const tauxUSD = percentage(
    paymentTotals.payeUSD,
    feeTotals.duUSD,
  )

  const periodLabel =
    month === "TOUS"
      ? "Toute l'année"
      : monthLabel(Number(month))

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    window.print()
  }

  // ==========================================================
  // EXPORT EXCEL
  // ==========================================================

  async function handleExportExcel() {
    if (exporting) return

    setExporting(true)
    setError("")

    try {
      const workbook = new ExcelJS.Workbook()

      workbook.creator = "JM DIGITAL"
      workbook.lastModifiedBy = "JM DIGITAL"
      workbook.created = new Date()
      workbook.modified = new Date()
      workbook.subject = "Rapports financiers scolaires"
      workbook.title = "JM SCHOOL - Rapports financiers"

      const red = "8F1D1D"
      const white = "FFFFFF"
      const grey = "F1F5F9"

      function styleSheet(
        worksheet: ExcelJS.Worksheet,
      ) {
        worksheet.views = [
          { state: "frozen", ySplit: 1 },
        ]

        const header = worksheet.getRow(1)

        header.height = 28

        header.eachCell((cell) => {
          cell.font = {
            bold: true,
            color: { argb: white },
            size: 10,
          }

          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: red },
          }

          cell.alignment = {
            vertical: "middle",
            horizontal: "center",
            wrapText: true,
          }

          cell.border = {
            bottom: {
              style: "medium",
              color: { argb: red },
            },
          }
        })

        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return

          row.eachCell((cell) => {
            cell.alignment = {
              vertical: "middle",
              wrapText: true,
            }

            cell.border = {
              bottom: {
                style: "hair",
                color: { argb: "E2E8F0" },
              },
            }

            if (rowNumber % 2 === 0) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: grey },
              }
            }
          })
        })

        worksheet.autoFilter = {
          from: {
            row: 1,
            column: 1,
          },
          to: {
            row: 1,
            column: Math.max(
              1,
              worksheet.columnCount,
            ),
          },
        }
      }

      // ------------------------------------------------------
      // FEUILLE : RÉSUMÉ
      // ------------------------------------------------------

      const resume = workbook.addWorksheet("Résumé")

      resume.columns = [
        { header: "Indicateur", key: "indicateur", width: 32 },
        { header: "Montant CDF", key: "cdf", width: 22 },
        { header: "Montant USD", key: "usd", width: 22 },
      ]

      resume.addRows([
        {
          indicateur: "Établissement",
          cdf: "",
          usd: "",
        },
        {
          indicateur: "Année",
          cdf: year,
          usd: "",
        },
        {
          indicateur: "Période",
          cdf: periodLabel,
          usd: "",
        },
        {
          indicateur: "Total des frais",
          cdf: feeTotals.duCDF,
          usd: feeTotals.duUSD,
        },
        {
          indicateur: "Total encaissé",
          cdf: paymentTotals.payeCDF,
          usd: paymentTotals.payeUSD,
        },
        {
          indicateur: "Reste à payer",
          cdf: remaining.resteCDF,
          usd: remaining.resteUSD,
        },
        {
          indicateur: "Taux de recouvrement",
          cdf: tauxCDF / 100,
          usd: tauxUSD / 100,
        },
        {
          indicateur: "Nombre d'élèves",
          cdf: eleves.length,
          usd: "",
        },
        {
          indicateur: "Élèves payeurs",
          cdf: payingStudents,
          usd: "",
        },
        {
          indicateur: "Nombre de paiements",
          cdf: paymentTotals.nombre,
          usd: "",
        },
      ])

      styleSheet(resume)

      resume.getColumn(2).numFmt = '#,##0.00'
      resume.getColumn(3).numFmt = '#,##0.00'
      resume.getRow(7).getCell(2).numFmt = "0.0%"
      resume.getRow(7).getCell(3).numFmt = "0.0%"

      // ------------------------------------------------------
      // FEUILLE : SITUATION DES ÉLÈVES
      // ------------------------------------------------------

      const studentsSheet = workbook.addWorksheet(
        "Situation élèves",
      )

      studentsSheet.columns = [
        { header: "Élève", key: "eleve", width: 30 },
        { header: "Classe", key: "classe", width: 20 },
        { header: "Dû CDF", key: "duCDF", width: 18 },
        { header: "Payé CDF", key: "payeCDF", width: 18 },
        { header: "Reste CDF", key: "resteCDF", width: 18 },
        { header: "Dû USD", key: "duUSD", width: 18 },
        { header: "Payé USD", key: "payeUSD", width: 18 },
        { header: "Reste USD", key: "resteUSD", width: 18 },
      ]

      studentsSheet.addRows(
        studentReports.map((item) => ({
          eleve: getName(item.eleve),
          classe: item.classe?.nom ?? "Sans classe",
          duCDF: item.duCDF,
          payeCDF: item.payeCDF,
          resteCDF: item.resteCDF,
          duUSD: item.duUSD,
          payeUSD: item.payeUSD,
          resteUSD: item.resteUSD,
        })),
      )

      styleSheet(studentsSheet)

      for (let column = 3; column <= 8; column++) {
        studentsSheet.getColumn(column).numFmt =
          '#,##0.00'
      }

      // ------------------------------------------------------
      // FEUILLE : RAPPORT PAR CLASSE
      // ------------------------------------------------------

      const classesSheet = workbook.addWorksheet(
        "Rapport par classe",
      )

      classesSheet.columns = [
        { header: "Classe", key: "classe", width: 24 },
        { header: "Niveau", key: "niveau", width: 18 },
        { header: "Élèves", key: "eleves", width: 12 },
        { header: "Dû CDF", key: "duCDF", width: 18 },
        { header: "Payé CDF", key: "payeCDF", width: 18 },
        { header: "Reste CDF", key: "resteCDF", width: 18 },
        { header: "Dû USD", key: "duUSD", width: 18 },
        { header: "Payé USD", key: "payeUSD", width: 18 },
        { header: "Reste USD", key: "resteUSD", width: 18 },
        { header: "Taux CDF", key: "tauxCDF", width: 15 },
        { header: "Taux USD", key: "tauxUSD", width: 15 },
      ]

      classesSheet.addRows(
        classReports.map((item) => ({
          classe: item.classe.nom,
          niveau: item.classe.niveau,
          eleves: item.eleves,
          duCDF: item.duCDF,
          payeCDF: item.payeCDF,
          resteCDF: item.resteCDF,
          duUSD: item.duUSD,
          payeUSD: item.payeUSD,
          resteUSD: item.resteUSD,
          tauxCDF: item.tauxCDF / 100,
          tauxUSD: item.tauxUSD / 100,
        })),
      )

      styleSheet(classesSheet)

      for (let column = 4; column <= 9; column++) {
        classesSheet.getColumn(column).numFmt =
          '#,##0.00'
      }

      classesSheet.getColumn(10).numFmt = "0.0%"
      classesSheet.getColumn(11).numFmt = "0.0%"

      // ------------------------------------------------------
      // FEUILLE : RAPPORT MENSUEL
      // ------------------------------------------------------

      const monthlySheet = workbook.addWorksheet(
        "Rapport mensuel",
      )

      monthlySheet.columns = [
        { header: "Mois", key: "mois", width: 20 },
        { header: "Paiements", key: "nombre", width: 16 },
        { header: "Total CDF", key: "cdf", width: 22 },
        { header: "Total USD", key: "usd", width: 22 },
      ]

      monthlySheet.addRows(
        monthlyReports.map((item) => ({
          mois: item.mois,
          nombre: item.nombrePaiements,
          cdf: item.payeCDF,
          usd: item.payeUSD,
        })),
      )

      styleSheet(monthlySheet)

      monthlySheet.getColumn(3).numFmt = '#,##0.00'
      monthlySheet.getColumn(4).numFmt = '#,##0.00'

      // ------------------------------------------------------
      // FEUILLE : TOUS LES PAIEMENTS DE LA PÉRIODE
      // ------------------------------------------------------

      const paymentsSheet = workbook.addWorksheet(
        "Paiements",
      )

      paymentsSheet.columns = [
        { header: "Date", key: "date", width: 18 },
        { header: "Élève", key: "eleve", width: 30 },
        { header: "Classe", key: "classe", width: 20 },
        { header: "Montant", key: "montant", width: 18 },
        { header: "Devise", key: "devise", width: 12 },
        { header: "Statut", key: "statut", width: 16 },
        { header: "Référence", key: "reference", width: 24 },
      ]

      paymentsSheet.addRows(
        filteredPayments.map((payment) => {
          const eleve = eleves.find(
            (item) => item.id === payment.eleve_id,
          )

          const classe = eleve
            ? classes.find(
                (item) => item.id === eleve.classe_id,
              )
            : null

          return {
            date: formatDate(payment.date_paiement),
            eleve: eleve
              ? getName(eleve)
              : "Élève inconnu",
            classe: classe?.nom ?? "—",
            montant: payment.montant,
            devise: payment.devise,
            statut: payment.statut || "Validé",
            reference: payment.id,
          }
        }),
      )

      styleSheet(paymentsSheet)

      paymentsSheet.getColumn(4).numFmt = '#,##0.00'

      // ------------------------------------------------------
      // FINALISATION ET TÉLÉCHARGEMENT
      // ------------------------------------------------------

      const buffer = await workbook.xlsx.writeBuffer()

      const blob = new Blob(
        [buffer as BlobPart],
        {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")

      const date = new Date()
        .toISOString()
        .slice(0, 10)

      link.href = url
      link.download = `JM-SCHOOL-rapports-financiers-${date}.xlsx`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      URL.revokeObjectURL(url)
    } catch (err) {
      console.error("Erreur export Excel :", err)

      setError(
        "Impossible de générer le fichier Excel. Réessayez ou vérifiez que la bibliothèque ExcelJS est installée.",
      )
    } finally {
      setExporting(false)
    }
  }

  // ==========================================================
  // AFFICHAGE DU CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <>
        <style>{reportStyles}</style>

        <div className="rf-page">
          <div className="rf-loading">
            <div>📊</div>
            <h2>Génération du rapport...</h2>
            <p>
              Chargement des données financières de
              l'établissement.
            </p>
          </div>
        </div>
      </>
    )
  }

  // ==========================================================
  // AFFICHAGE PRINCIPAL
  // ==========================================================

  return (
    <>
      <style>{reportStyles}</style>

      <div className="rf-page rapports-financiers-page">

        {/* BARRE D'ACTIONS */}

        <header className="rf-toolbar no-print">
          <div>
            <button
              type="button"
              className="rf-back"
              onClick={onBack}
            >
              ← Retour
            </button>

            <div className="rf-title-row">
              <div className="rf-title-icon">
                📊
              </div>

              <div>
                <h1>Rapports financiers</h1>
                <p>
                  Analyse financière de votre
                  établissement scolaire
                </p>
              </div>
            </div>
          </div>

          <div className="rf-actions">
            <button
              type="button"
              className="rf-export-button"
              onClick={handleExportExcel}
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <span className="rf-spinner" />
                  Préparation...
                </>
              ) : (
                <>
                  <span>📥</span>
                  Télécharger Excel
                </>
              )}
            </button>

            <button
              type="button"
              className="rf-print-button"
              onClick={handlePrint}
            >
              🖨️ Imprimer le rapport
            </button>
          </div>
        </header>

        {/* ERREUR */}

        {error && (
          <div className="rf-error no-print">
            <span>⚠️</span>
            {error}
          </div>
        )}

        {/* FILTRES */}

        <section className="rf-filters no-print">
          <div className="rf-filter-heading">
            <div>
              <h2>⚙️ Paramètres du rapport</h2>
              <p>
                Sélectionnez la période et le type
                de rapport à consulter.
              </p>
            </div>

            <span className="rf-filter-tag">
              FILTRES
            </span>
          </div>

          <div className="rf-filter-grid">
            <label>
              Année

              <select
                value={year}
                onChange={(event) =>
                  setYear(Number(event.target.value))
                }
              >
                {availableYears.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Mois

              <select
                value={month}
                onChange={(event) =>
                  setMonth(event.target.value)
                }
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
                      {monthLabel(index)}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              Type de rapport

              <select
                value={reportType}
                onChange={(event) =>
                  setReportType(event.target.value)
                }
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
            </label>
          </div>
        </section>

        {/* CONTENU IMPRIMABLE */}

        <main className="print-report">

          {/* EN-TÊTE DU RAPPORT */}

          <section className="rf-report-heading">
            <div>
              <div className="rf-report-badge">
                JM SCHOOL • RAPPORT FINANCIER
              </div>

              <h2>
                Situation financière — {year}
              </h2>

              <p>
                Période : {periodLabel}
              </p>
            </div>

            <div className="rf-report-meta">
              <strong>JM GESTION</strong>
              <span>Gestion scolaire</span>
              <span>Document financier</span>
            </div>
          </section>

          {/* CARTES FINANCIÈRES */}

          <section className="rf-cards">
            <ReportCard
              icon="💰"
              title="Total dû"
              main={formatCDF(feeTotals.duCDF)}
              secondary={formatUSD(feeTotals.duUSD)}
              description="Frais scolaires des élèves"
            />

            <ReportCard
              icon="💳"
              title="Total encaissé"
              main={formatCDF(paymentTotals.payeCDF)}
              secondary={formatUSD(paymentTotals.payeUSD)}
              description={`${paymentTotals.nombre} paiement(s) dans la période`}
            />

            <ReportCard
              icon="⏳"
              title="Reste à payer"
              main={formatCDF(remaining.resteCDF)}
              secondary={formatUSD(remaining.resteUSD)}
              description="Solde restant à recouvrer"
            />

            <ReportCard
              icon="👨‍🎓"
              title="Élèves payeurs"
              main={String(payingStudents)}
              description="Élèves ayant payé dans la période"
            />
          </section>

          {/* TAUX DE RECOUVREMENT */}

          <section className="rf-section">
            <div className="rf-section-heading">
              <div>
                <h2>📊 Taux de recouvrement</h2>
                <p>
                  Les montants CDF et USD sont calculés
                  séparément.
                </p>
              </div>
            </div>

            <div className="rf-recovery-grid">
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

          {/* RÉSUMÉ GLOBAL */}

          {reportType === "GLOBAL" && (
            <section className="rf-section">
              <div className="rf-section-heading">
                <div>
                  <h2>📋 Résumé financier</h2>
                  <p>
                    Vue générale de la situation
                    financière.
                  </p>
                </div>
              </div>

              <div className="rf-summary-table">
                <div className="rf-summary-header">
                  <strong>Indicateur</strong>
                  <strong>Franc congolais</strong>
                  <strong>Dollar américain</strong>
                </div>

                <div>
                  <strong>Montant total dû</strong>
                  <span>{formatCDF(feeTotals.duCDF)}</span>
                  <span>{formatUSD(feeTotals.duUSD)}</span>
                </div>

                <div>
                  <strong>Montant total payé</strong>
                  <span>{formatCDF(paymentTotals.payeCDF)}</span>
                  <span>{formatUSD(paymentTotals.payeUSD)}</span>
                </div>

                <div>
                  <strong>Reste à payer</strong>
                  <span>{formatCDF(remaining.resteCDF)}</span>
                  <span>{formatUSD(remaining.resteUSD)}</span>
                </div>

                <div className="rf-summary-total">
                  <strong>Taux de recouvrement</strong>
                  <span>{tauxCDF.toFixed(1)} %</span>
                  <span>{tauxUSD.toFixed(1)} %</span>
                </div>
              </div>
            </section>
          )}

          {/* RAPPORT PAR CLASSE */}

          {(reportType === "CLASSES" ||
            reportType === "GLOBAL") && (
            <section className="rf-section">
              <div className="rf-section-heading">
                <div>
                  <h2>🏫 Rapport par classe</h2>
                  <p>
                    Comparaison des situations
                    financières des classes.
                  </p>
                </div>
              </div>

              <div className="rf-table-wrap">
                {classReports.length === 0 ? (
                  <div className="rf-empty">
                    Aucune classe disponible.
                  </div>
                ) : (
                  <table className="rf-table">
                    <thead>
                      <tr>
                        <th>Classe</th>
                        <th>Élèves</th>
                        <th>Dû CDF</th>
                        <th>Payé CDF</th>
                        <th>Reste CDF</th>
                        <th>Dû USD</th>
                        <th>Payé USD</th>
                        <th>Reste USD</th>
                        <th>Recouvrement</th>
                      </tr>
                    </thead>

                    <tbody>
                      {classReports.map((item) => (
                        <tr key={item.classe.id}>
                          <td>
                            <strong>
                              {item.classe.nom}
                            </strong>

                            {item.classe.niveau && (
                              <small>
                                {item.classe.niveau}
                              </small>
                            )}
                          </td>

                          <td>{item.eleves}</td>
                          <td>{formatCDF(item.duCDF)}</td>
                          <td>{formatCDF(item.payeCDF)}</td>
                          <td className="rf-remaining">
                            {formatCDF(item.resteCDF)}
                          </td>
                          <td>{formatUSD(item.duUSD)}</td>
                          <td>{formatUSD(item.payeUSD)}</td>
                          <td className="rf-remaining">
                            {formatUSD(item.resteUSD)}
                          </td>

                          <td>
                            <div className="rf-rate-cell">
                              <span>
                                CDF {item.tauxCDF.toFixed(0)} %
                              </span>

                              <div className="rf-progress">
                                <i
                                  style={{
                                    width: `${item.tauxCDF}%`,
                                  }}
                                />
                              </div>

                              <span>
                                USD {item.tauxUSD.toFixed(0)} %
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {/* ÉVOLUTION MENSUELLE */}

          {(reportType === "MENSUEL" ||
            reportType === "GLOBAL") && (
            <section className="rf-section">
              <div className="rf-section-heading">
                <div>
                  <h2>📅 Évolution mensuelle</h2>
                  <p>
                    Encaissements enregistrés durant {year}.
                  </p>
                </div>
              </div>

              <div className="rf-month-grid">
                {monthlyReports.map((item) => {
                  const maxCDF = Math.max(
                    ...monthlyReports.map(
                      (m) => m.payeCDF,
                    ),
                    1,
                  )

                  const maxUSD = Math.max(
                    ...monthlyReports.map(
                      (m) => m.payeUSD,
                    ),
                    1,
                  )

                  return (
                    <div
                      className="rf-month-card"
                      key={item.mois}
                    >
                      <div className="rf-month-top">
                        <strong>{item.mois}</strong>

                        <span>
                          {item.nombrePaiements} paiement(s)
                        </span>
                      </div>

                      <div className="rf-month-currency">
                        <span>CDF</span>
                        <strong>
                          {formatCDF(item.payeCDF)}
                        </strong>
                      </div>

                      <div className="rf-month-bar">
                        <i
                          style={{
                            width: `${Math.min(
                              100,
                              (item.payeCDF / maxCDF) * 100,
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="rf-month-currency">
                        <span>USD</span>
                        <strong>
                          {formatUSD(item.payeUSD)}
                        </strong>
                      </div>

                      <div className="rf-month-bar">
                        <i
                          className="rf-usd-bar"
                          style={{
                            width: `${Math.min(
                              100,
                              (item.payeUSD / maxUSD) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* DERNIERS PAIEMENTS */}

          {(reportType === "PAIEMENTS" ||
            reportType === "GLOBAL") && (
            <section className="rf-section">
              <div className="rf-section-heading">
                <div>
                  <h2>💳 Derniers paiements</h2>
                  <p>
                    Les dix derniers paiements de la
                    période sélectionnée.
                  </p>
                </div>
              </div>

              <div className="rf-table-wrap">
                {recentPayments.length === 0 ? (
                  <div className="rf-empty">
                    Aucun paiement trouvé pour cette période.
                  </div>
                ) : (
                  <table className="rf-table rf-payment-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Élève</th>
                        <th>Classe</th>
                        <th>Montant</th>
                        <th>Statut</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentPayments.map(
                        ({ payment, eleve }) => {
                          const classe = eleve
                            ? classes.find(
                                (item) =>
                                  item.id === eleve.classe_id,
                              )
                            : null

                          return (
                            <tr key={payment.id}>
                              <td>
                                {formatDate(
                                  payment.date_paiement,
                                )}
                              </td>

                              <td>
                                <strong>
                                  {eleve
                                    ? getName(eleve)
                                    : "Élève inconnu"}
                                </strong>
                              </td>

                              <td>
                                {classe?.nom ?? "—"}
                              </td>

                              <td>
                                <strong>
                                  {payment.devise === "USD"
                                    ? formatUSD(payment.montant)
                                    : formatCDF(payment.montant)}
                                </strong>
                              </td>

                              <td>
                                <span className="rf-valid">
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

          {/* NOTE FINANCIÈRE */}

          <section className="rf-note">
            <strong>ℹ️ Note financière</strong>

            <p>
              Les montants en CDF et en USD sont conservés
              séparément. Aucun taux de change n'est appliqué
              automatiquement dans ce rapport.
            </p>

            <p>
              Les paiements annulés ne sont pas pris en
              compte dans les totaux.
            </p>
          </section>

          {/* PIED DE PAGE */}

          <footer className="rf-footer">
            <div>
              <strong>JM GESTION</strong>
              <span> — Rapports financiers scolaires</span>
            </div>

            <span>
              Généré le{" "}
              {new Date().toLocaleDateString("fr-FR")}
            </span>
          </footer>
        </main>
      </div>
    </>
  )
}

// ============================================================
// COMPOSANT CARTE FINANCIÈRE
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
    <div className="rf-card">
      <div className="rf-card-icon">
        {icon}
      </div>

      <div className="rf-card-content">
        <div className="rf-card-title">
          {title}
        </div>

        <div className="rf-card-main">
          {main}
        </div>

        {secondary && (
          <div className="rf-card-secondary">
            {secondary}
          </div>
        )}

        <div className="rf-card-description">
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// COMPOSANT TAUX DE RECOUVREMENT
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
  format: (value: number) => string
}) {
  return (
    <div className="rf-recovery-box">
      <div className="rf-recovery-header">
        <div>
          <span className="rf-currency">
            {title}
          </span>

          <div className="rf-recovery-amounts">
            {format(paid)} / {format(due)}
          </div>
        </div>

        <strong>{rate.toFixed(1)}%</strong>
      </div>

      <div className="rf-recovery-track">
        <i
          style={{
            width: `${rate}%`,
          }}
        />
      </div>
    </div>
  )
}

// ============================================================
// DESIGN JM SCHOOL
// ============================================================

const reportStyles = `
.rf-page {
  min-height: 100vh;
  background: linear-gradient(180deg, #fafafa 0%, #f1f3f5 100%);
  color: #20242c;
  padding: 24px;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  box-sizing: border-box;
}

.rf-page * {
  box-sizing: border-box;
}

.rf-toolbar {
  max-width: 1500px;
  margin: 0 auto 24px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
}

.rf-back {
  border: 0;
  background: transparent;
  color: #8f1d1d;
  cursor: pointer;
  font-weight: 800;
  padding: 4px 0;
  margin-bottom: 14px;
  font-size: 13px;
}

.rf-back:hover {
  color: #5f0f0f;
}

.rf-title-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.rf-title-icon {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  background: linear-gradient(135deg, #8f1d1d, #5f0f0f);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  box-shadow: 0 8px 20px rgba(95, 15, 15, .18);
}

.rf-title-row h1 {
  margin: 0;
  font-size: 29px;
  font-weight: 850;
  letter-spacing: -.7px;
  color: #20242c;
}

.rf-title-row p {
  margin: 5px 0 0;
  color: #747b86;
  font-size: 13px;
}

.rf-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.rf-print-button,
.rf-export-button {
  min-height: 43px;
  border-radius: 11px;
  padding: 11px 16px;
  cursor: pointer;
  font-weight: 750;
  font-size: 12px;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  transition: .2s ease;
}

.rf-print-button {
  border: 1px solid #dedfe3;
  background: #fff;
  color: #343944;
}

.rf-print-button:hover {
  border-color: #8f1d1d;
  color: #8f1d1d;
  background: #fffafa;
}

.rf-export-button {
  border: 1px solid #5f0f0f;
  background: #8f1d1d;
  color: #fff;
  box-shadow: 0 5px 14px rgba(143, 29, 29, .15);
}

.rf-export-button:hover:not(:disabled) {
  background: #5f0f0f;
  transform: translateY(-1px);
}

.rf-export-button:disabled {
  opacity: .65;
  cursor: wait;
}

.rf-spinner {
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: rf-spin .7s linear infinite;
}

@keyframes rf-spin {
  to {
    transform: rotate(360deg);
  }
}

.rf-error {
  max-width: 1500px;
  margin: 0 auto 20px;
  padding: 14px 16px;
  border-radius: 12px;
  background: #fff0f0;
  color: #8f1d1d;
  border: 1px solid #edcaca;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.rf-loading {
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  color: #747b86;
}

.rf-loading div {
  font-size: 52px;
  margin-bottom: 10px;
}

.rf-loading h2 {
  color: #252a33;
  margin: 0 0 8px;
}

.rf-loading p {
  font-size: 13px;
}

.rf-filters {
  max-width: 1500px;
  margin: 0 auto 22px;
  background: #fff;
  border: 1px solid #e5e5e8;
  border-radius: 17px;
  padding: 21px;
  box-shadow: 0 7px 25px rgba(30, 30, 30, .035);
}

.rf-filter-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 18px;
}

.rf-filters h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #272b33;
}

.rf-filters > p,
.rf-filter-heading p {
  margin: 5px 0 0;
  color: #858b95;
  font-size: 12px;
}

.rf-filter-tag {
  background: #f4e2e2;
  color: #8f1d1d;
  padding: 6px 10px;
  border-radius: 7px;
  font-size: 9px;
  font-weight: 850;
  letter-spacing: .7px;
}

.rf-filter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.rf-filter-grid label {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 12px;
  font-weight: 750;
  color: #535a65;
}

.rf-filter-grid select {
  width: 100%;
  border: 1px solid #dedfe3;
  border-radius: 10px;
  padding: 11px 12px;
  background: #fff;
  color: #252a33;
  font-size: 13px;
  outline: none;
}

.rf-filter-grid select:focus {
  border-color: #8f1d1d;
  box-shadow: 0 0 0 3px rgba(143,29,29,.08);
}

.print-report {
  max-width: 1500px;
  margin: 0 auto;
}

.rf-report-heading {
  margin: 0 0 22px;
  padding: 24px;
  background: linear-gradient(125deg, #5f0f0f, #8f1d1d);
  color: #fff;
  border-radius: 17px;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: center;
  box-shadow: 0 8px 25px rgba(95,15,15,.12);
}

.rf-report-badge {
  font-size: 9px;
  font-weight: 850;
  letter-spacing: 1.3px;
  opacity: .8;
  margin-bottom: 8px;
}

.rf-report-heading h2 {
  margin: 0;
  font-size: 23px;
  font-weight: 850;
}

.rf-report-heading p {
  margin: 6px 0 0;
  font-size: 12px;
  opacity: .85;
}

.rf-report-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  font-size: 12px;
}

.rf-report-meta strong {
  font-size: 15px;
  letter-spacing: .7px;
}

.rf-report-meta span {
  opacity: .8;
}

.rf-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
  margin-bottom: 25px;
}

.rf-card {
  background: #fff;
  border: 1px solid #e7e7e9;
  border-radius: 16px;
  padding: 18px;
  display: flex;
  gap: 13px;
  align-items: flex-start;
  box-shadow: 0 6px 20px rgba(30,30,30,.035);
  min-width: 0;
}

.rf-card-icon {
  width: 43px;
  height: 43px;
  border-radius: 12px;
  background: #f4e2e2;
  color: #8f1d1d;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 21px;
  flex-shrink: 0;
}

.rf-card-content {
  min-width: 0;
}

.rf-card-title {
  font-size: 11px;
  color: #7d838c;
  font-weight: 750;
}

.rf-card-main {
  font-size: 19px;
  font-weight: 850;
  margin-top: 4px;
  color: #252a33;
  overflow-wrap: anywhere;
}

.rf-card-secondary {
  font-size: 13px;
  color: #8f1d1d;
  font-weight: 750;
  margin-top: 3px;
}

.rf-card-description {
  margin-top: 6px;
  font-size: 10px;
  color: #999fa8;
  line-height: 1.4;
}

.rf-section {
  margin: 0 auto 25px;
}

.rf-section-heading {
  margin-bottom: 14px;
}

.rf-section-heading h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 850;
  color: #282c34;
}

.rf-section-heading p {
  margin: 5px 0 0;
  color: #858b95;
  font-size: 12px;
}

.rf-recovery-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
}

.rf-recovery-box {
  background: #fff;
  border: 1px solid #e7e7e9;
  border-radius: 16px;
  padding: 19px;
  box-shadow: 0 6px 20px rgba(30,30,30,.035);
}

.rf-recovery-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 13px;
}

.rf-recovery-header > strong {
  font-size: 27px;
  color: #8f1d1d;
  font-weight: 850;
}

.rf-currency {
  display: inline-block;
  background: #f4e2e2;
  color: #5f0f0f;
  border-radius: 7px;
  padding: 5px 9px;
  font-size: 10px;
  font-weight: 850;
}

.rf-recovery-amounts {
  margin-top: 7px;
  color: #747b86;
  font-size: 11px;
}

.rf-recovery-track {
  width: 100%;
  height: 9px;
  background: #ececef;
  border-radius: 999px;
  overflow: hidden;
}

.rf-recovery-track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #8f1d1d, #c46b6b);
  border-radius: 999px;
}

.rf-summary-table {
  background: #fff;
  border: 1px solid #e7e7e9;
  border-radius: 15px;
  overflow: hidden;
}

.rf-summary-table > div {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 10px;
  padding: 14px 17px;
  border-bottom: 1px solid #eeeeef;
  font-size: 12px;
}

.rf-summary-table > div:last-child {
  border-bottom: 0;
}

.rf-summary-table > div strong:first-child {
  color: #333842;
}

.rf-summary-table > div span {
  color: #646b75;
}

.rf-summary-table .rf-summary-header {
  background: #f8eeee;
  color: #5f0f0f;
  font-weight: 850;
}

.rf-summary-table .rf-summary-header strong {
  color: #5f0f0f;
}

.rf-summary-table .rf-summary-total {
  background: #f9f5f5;
  font-weight: 850;
}

.rf-summary-table .rf-summary-total span {
  color: #8f1d1d;
  font-weight: 850;
}

.rf-table-wrap {
  background: #fff;
  border: 1px solid #e7e7e9;
  border-radius: 15px;
  overflow-x: auto;
  box-shadow: 0 6px 20px rgba(30,30,30,.025);
}

.rf-table {
  width: 100%;
  min-width: 1050px;
  border-collapse: collapse;
}

.rf-table th {
  padding: 13px 14px;
  background: #f8eeee;
  border-bottom: 1px solid #ead6d6;
  text-align: left;
  font-size: 10px;
  color: #6d2020;
  font-weight: 850;
  white-space: nowrap;
}

.rf-table td {
  padding: 13px 14px;
  border-bottom: 1px solid #f0f0f1;
  font-size: 11px;
  color: #454b55;
  white-space: nowrap;
}

.rf-table tbody tr:hover {
  background: #fffafa;
}

.rf-table tbody tr:last-child td {
  border-bottom: 0;
}

.rf-table td strong {
  color: #292e37;
}

.rf-table td small {
  display: block;
  margin-top: 3px;
  color: #9298a1;
  font-size: 10px;
}

.rf-table .rf-remaining {
  color: #8f1d1d;
  font-weight: 750;
}

.rf-rate-cell {
  min-width: 105px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 9px;
  font-weight: 750;
  color: #707783;
}

.rf-progress {
  width: 100%;
  height: 5px;
  background: #ececef;
  border-radius: 999px;
  overflow: hidden;
}

.rf-progress i {
  display: block;
  height: 100%;
  background: #8f1d1d;
  border-radius: 999px;
}

.rf-valid {
  display: inline-flex;
  padding: 5px 8px;
  border-radius: 999px;
  background: #f4e2e2;
  color: #6d2020;
  font-size: 9px;
  font-weight: 850;
}

.rf-month-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.rf-month-card {
  background: #fff;
  border: 1px solid #e7e7e9;
  border-radius: 14px;
  padding: 15px;
  box-shadow: 0 5px 16px rgba(30,30,30,.025);
  min-width: 0;
}

.rf-month-top {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 13px;
  text-transform: capitalize;
  font-size: 12px;
  color: #303640;
}

.rf-month-top span {
  font-size: 9px;
  color: #9298a1;
  white-space: nowrap;
}

.rf-month-currency {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  color: #7b828c;
  margin-top: 8px;
}

.rf-month-currency strong {
  color: #383e47;
  text-align: right;
}

.rf-month-bar {
  height: 6px;
  background: #ececef;
  border-radius: 999px;
  overflow: hidden;
  margin-top: 5px;
}

.rf-month-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #8f1d1d, #c46b6b);
  border-radius: 999px;
}

.rf-month-bar .rf-usd-bar {
  background: #777d87;
}

.rf-empty {
  padding: 35px 20px;
  text-align: center;
  color: #858b95;
  font-size: 12px;
}

.rf-note {
  background: #f9eeee;
  border: 1px solid #ead3d3;
  color: #5f0f0f;
  border-radius: 13px;
  padding: 15px 17px;
  font-size: 11px;
}

.rf-note strong {
  font-weight: 850;
}

.rf-note p {
  margin: 6px 0 0;
  line-height: 1.5;
  color: #714343;
}

.rf-footer {
  margin: 20px 0 0;
  padding: 17px 0;
  border-top: 1px solid #e5e5e8;
  display: flex;
  justify-content: space-between;
  gap: 15px;
  color: #858b95;
  font-size: 10px;
}

.rf-footer strong {
  color: #8f1d1d;
  letter-spacing: .5px;
}

/* TABLETTES */

@media (max-width: 1100px) {
  .rf-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .rf-filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .rf-month-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* MOBILES */

@media (max-width: 700px) {
  .rf-page {
    padding: 13px;
  }

  .rf-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .rf-actions {
    display: grid;
    grid-template-columns: 1fr;
    justify-content: stretch;
  }

  .rf-print-button,
  .rf-export-button {
    width: 100%;
  }

  .rf-title-row h1 {
    font-size: 23px;
  }

  .rf-title-icon {
    width: 49px;
    height: 49px;
    font-size: 23px;
  }

  .rf-cards,
  .rf-filter-grid,
  .rf-recovery-grid,
  .rf-month-grid {
    grid-template-columns: 1fr;
  }

  .rf-report-heading {
    flex-direction: column;
    align-items: flex-start;
    padding: 19px;
  }

  .rf-report-meta {
    align-items: flex-start;
  }

  .rf-report-heading h2 {
    font-size: 19px;
  }

  .rf-filter-heading {
    align-items: flex-start;
  }

  .rf-summary-table > div {
    grid-template-columns: 1.3fr 1fr 1fr;
    gap: 6px;
    padding: 12px 9px;
    font-size: 10px;
  }

  .rf-footer {
    flex-direction: column;
  }
}

/* IMPRESSION A4 PAYSAGE */

@page {
  size: A4 landscape;
  margin: 12mm;
}

@media print {
  html,
  body,
  #root {
    width: 100% !important;
    min-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }

  body * {
    visibility: hidden !important;
  }

  .print-report,
  .print-report * {
    visibility: visible !important;
  }

  .print-report {
    display: block !important;
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
    color: #111827 !important;
    font-family: Arial, sans-serif !important;
    font-size: 9px !important;
    box-shadow: none !important;
  }

  .no-print,
  button,
  nav,
  aside {
    display: none !important;
  }

  .rf-page {
    min-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    background: #fff !important;
  }

  .rf-report-heading {
    border-radius: 0 !important;
    margin: 0 0 12px !important;
    padding: 14px !important;
    background: #8f1d1d !important;
    color: #fff !important;
    break-inside: avoid !important;
  }

  .rf-report-heading h2 {
    font-size: 18px !important;
  }

  .rf-cards {
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    gap: 7px !important;
    margin-bottom: 12px !important;
  }

  .rf-card,
  .rf-recovery-box,
  .rf-month-card {
    padding: 9px !important;
    box-shadow: none !important;
    border: 1px solid #d1d5db !important;
    break-inside: avoid !important;
  }

  .rf-card-icon {
    width: 30px !important;
    height: 30px !important;
    font-size: 15px !important;
  }

  .rf-card-main {
    font-size: 14px !important;
  }

  .rf-section {
    margin-bottom: 14px !important;
    break-inside: auto !important;
  }

  .rf-section-heading {
    margin-bottom: 7px !important;
    break-after: avoid !important;
  }

  .rf-section-heading h2 {
    font-size: 13px !important;
  }

  .rf-recovery-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
  }

  .rf-summary-table,
  .rf-table-wrap {
    overflow: visible !important;
    box-shadow: none !important;
    border: 1px solid #d1d5db !important;
  }

  .rf-summary-table > div {
    padding: 7px 9px !important;
    font-size: 9px !important;
  }

  .rf-table {
    width: 100% !important;
    min-width: 0 !important;
    border-collapse: collapse !important;
    font-size: 7px !important;
  }

  .rf-table thead {
    display: table-header-group !important;
  }

  .rf-table tr {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  .rf-table th,
  .rf-table td {
    padding: 4px !important;
    border: 1px solid #cbd5e1 !important;
    white-space: normal !important;
    color: #111827 !important;
  }

  .rf-table th {
    background: #f8eeee !important;
    color: #5f0f0f !important;
  }

  .rf-rate-cell {
    min-width: 65px !important;
  }

  .rf-month-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    gap: 6px !important;
  }

  .rf-note {
    background: #f8f8f8 !important;
    border: 1px solid #aaa !important;
    color: #222 !important;
    break-inside: avoid !important;
  }

  .rf-note p {
    color: #333 !important;
  }

  .rf-footer {
    margin-top: 10px !important;
    padding-top: 8px !important;
    border-top: 1px solid #aaa !important;
    color: #444 !important;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
`
