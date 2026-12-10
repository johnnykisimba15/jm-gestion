
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import ExcelJS from "exceljs"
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
}

type Classe = {
  id: string
  nom: string
  niveau: string
}

type Frais = {
  id: string
  nom: string
  categorie: string
  description: string
  montant: number
  devise: "CDF" | "USD"
  niveau: string
  periode: string
  obligatoire: boolean
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string
  frais_id: string | null
  montant: number
  devise: "CDF" | "USD"
  periode: string
  mode_paiement: string
  reference: string
  date_paiement: string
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
  statut: "SOLDE" | "PARTIEL" | "IMPAYÉ" | "AUCUN"
}

type ClasseStat = {
  classe: Classe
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
    const parsed = Number(
      value.replace(/\s/g, "").replace(",", "."),
    )

    return Number.isFinite(parsed) ? parsed : 0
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

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function formatMoney(
  value: number,
  devise: "CDF" | "USD",
): string {
  const amount = Number.isFinite(value) ? value : 0

  if (devise === "USD") {
    return `$ ${amount.toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }

  return `${amount.toLocaleString("fr-FR", {
    maximumFractionDigits: 0,
  })} CDF`
}

function formatNumber(value: number): string {
  return value.toLocaleString("fr-FR")
}

function formatDate(value: string): string {
  if (!value) return "—"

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
  if (due <= 0) return 0

  return Math.min(
    100,
    Math.max(0, (paid / due) * 100),
  )
}

function fraisConcerneClasse(
  frais: Frais,
  classe: Classe | null,
): boolean {
  if (!frais.niveau.trim()) return true
  if (!classe?.niveau.trim()) return false

  return (
    normalizeText(frais.niveau) ===
    normalizeText(classe.niveau)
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
  const [exporting, setExporting] = useState(false)

  // ==========================================================
  // CHARGEMENT DES DONNÉES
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
            .select("id, nom, postnom, prenom, classe_id")
            .eq("establishment_id", establishmentId),

          supabase
            .from("classes")
            .select("id, nom, niveau")
            .eq("establishment_id", establishmentId)
            .order("nom"),

          supabase
            .from("frais_scolaires")
            .select(
              "id, nom, categorie, description, montant, devise, niveau, periode, obligatoire, actif",
            )
            .eq("establishment_id", establishmentId),

          supabase
            .from("paiements_scolaires")
            .select(
              "id, eleve_id, frais_id, montant, devise, periode, mode_paiement, reference, date_paiement",
            )
            .eq("establishment_id", establishmentId)
            .order("date_paiement", {
              ascending: false,
            }),
        ])

        if (elevesResponse.error) throw elevesResponse.error
        if (classesResponse.error) throw classesResponse.error
        if (fraisResponse.error) throw fraisResponse.error
        if (paiementsResponse.error) throw paiementsResponse.error

        if (!mounted) return

        const mappedEleves: Eleve[] =
          (elevesResponse.data ?? []).map((row) => ({
            id: String(row.id),
            nom: String(row.nom ?? ""),
            postnom: String(row.postnom ?? ""),
            prenom: String(row.prenom ?? ""),
            classe_id: row.classe_id
              ? String(row.classe_id)
              : null,
          }))

        const mappedClasses: Classe[] =
          (classesResponse.data ?? []).map((row) => ({
            id: String(row.id),
            nom: String(row.nom ?? ""),
            niveau: String(row.niveau ?? ""),
          }))

        const mappedFrais: Frais[] =
          (fraisResponse.data ?? []).map((row) => ({
            id: String(row.id),
            nom: String(row.nom ?? ""),
            categorie: String(row.categorie ?? ""),
            description: String(row.description ?? ""),
            montant: toNumber(row.montant),
            devise: normalizeCurrency(row.devise),
            niveau: String(row.niveau ?? ""),
            periode: String(row.periode ?? ""),
            obligatoire: Boolean(row.obligatoire),
            actif: row.actif !== false,
          }))

        const mappedPaiements: Paiement[] =
          (paiementsResponse.data ?? []).map((row) => ({
            id: String(row.id),
            eleve_id: String(row.eleve_id ?? ""),
            frais_id: row.frais_id
              ? String(row.frais_id)
              : null,
            montant: toNumber(row.montant),
            devise: normalizeCurrency(row.devise),
            periode: String(row.periode ?? ""),
            mode_paiement: String(row.mode_paiement ?? ""),
            reference: String(row.reference ?? ""),
            date_paiement: String(row.date_paiement ?? ""),
          }))

        setEleves(mappedEleves)
        setClasses(mappedClasses)
        setFrais(mappedFrais)
        setPaiements(mappedPaiements)
      } catch (err) {
        console.error("Erreur chargement DashboardFrais :", err)

        if (mounted) {
          setError(
            "Impossible de charger les données financières. Vérifiez les tables et les colonnes Supabase.",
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
  // SITUATION FINANCIÈRE PAR ÉLÈVE
  // ==========================================================

  const situations = useMemo<SituationEleve[]>(() => {
    return eleves.map((eleve) => {
      const classe =
        classes.find((item) => item.id === eleve.classe_id) ?? null

      const eleveFrais = frais.filter(
        (item) =>
          item.actif &&
          fraisConcerneClasse(item, classe),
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

      const elevePaiements = paiements.filter(
        (item) => item.eleve_id === eleve.id,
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

      const resteCDF = Math.max(0, duCDF - payeCDF)
      const resteUSD = Math.max(0, duUSD - payeUSD)

      const hasDue = duCDF > 0 || duUSD > 0

      let statut: SituationEleve["statut"] = "AUCUN"

      if (hasDue) {
        if (resteCDF <= 0 && resteUSD <= 0) {
          statut = "SOLDE"
        } else if (payeCDF > 0 || payeUSD > 0) {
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
        statut,
      }
    })
  }, [eleves, classes, frais, paiements])

  // ==========================================================
  // FILTRES
  // ==========================================================

  const filteredSituations = useMemo(() => {
    const term = normalizeText(search)

    return situations.filter((item) => {
      const name = normalizeText(getEleveName(item.eleve))

      const matchesSearch = !term || name.includes(term)

      const matchesClasse =
        classeFilter === "TOUTES" ||
        item.eleve.classe_id === classeFilter

      const matchesStatus =
        statusFilter === "TOUS" ||
        item.statut === statusFilter

      return matchesSearch && matchesClasse && matchesStatus
    })
  }, [situations, search, classeFilter, statusFilter])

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

      if (item.statut === "SOLDE") soldes++
      if (item.statut === "PARTIEL") partiels++
      if (item.statut === "IMPAYÉ") impayes++
    }

    const tauxCDF = getPercentage(payeCDF, duCDF)
    const tauxUSD = getPercentage(payeUSD, duUSD)

    const taux = []

    if (duCDF > 0) taux.push(tauxCDF)
    if (duUSD > 0) taux.push(tauxUSD)

    const tauxMoyen =
      taux.length > 0
        ? taux.reduce((sum, value) => sum + value, 0) / taux.length
        : 0

    return {
      totalEleves: situations.length,
      avecFrais: situations.filter(
        (item) => item.duCDF > 0 || item.duUSD > 0,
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

  const classStats = useMemo<ClasseStat[]>(() => {
    return classes
      .map((classe) => {
        const items = situations.filter(
          (item) => item.eleve.classe_id === classe.id,
        )

        if (items.length === 0) return null

        const duCDF = items.reduce((sum, item) => sum + item.duCDF, 0)
        const duUSD = items.reduce((sum, item) => sum + item.duUSD, 0)
        const payeCDF = items.reduce((sum, item) => sum + item.payeCDF, 0)
        const payeUSD = items.reduce((sum, item) => sum + item.payeUSD, 0)
        const resteCDF = items.reduce((sum, item) => sum + item.resteCDF, 0)
        const resteUSD = items.reduce((sum, item) => sum + item.resteUSD, 0)

        return {
          classe,
          eleves: items.length,
          duCDF,
          duUSD,
          payeCDF,
          payeUSD,
          resteCDF,
          resteUSD,
          soldes: items.filter((item) => item.statut === "SOLDE").length,
          partiels: items.filter((item) => item.statut === "PARTIEL").length,
          impayes: items.filter((item) => item.statut === "IMPAYÉ").length,
          tauxCDF: getPercentage(payeCDF, duCDF),
          tauxUSD: getPercentage(payeUSD, duUSD),
        }
      })
      .filter((item): item is ClasseStat => item !== null)
      .sort((a, b) => b.eleves - a.eleves)
  }, [classes, situations])

  // ==========================================================
  // PRINCIPAUX RESTES À PAYER
  // ==========================================================

  const topDebtors = useMemo(() => {
    return [...situations]
      .filter((item) => item.resteCDF > 0 || item.resteUSD > 0)
      .sort((a, b) => {
        const resteA = a.resteCDF + a.resteUSD
        const resteB = b.resteCDF + b.resteUSD

        return resteB - resteA
      })
      .slice(0, 8)
  }, [situations])

  // ==========================================================
  // DERNIERS PAIEMENTS
  // ==========================================================

  const recentPayments = useMemo(() => {
    return [...paiements]
      .sort(
        (a, b) =>
          new Date(b.date_paiement).getTime() -
          new Date(a.date_paiement).getTime(),
      )
      .slice(0, 8)
      .map((payment) => ({
        payment,
        eleve:
          eleves.find((item) => item.id === payment.eleve_id) ?? null,
      }))
  }, [paiements, eleves])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    document.title = "JM SCHOOL - Dashboard frais"
    window.print()
  }

  // ==========================================================
  // EXPORT EXCEL
  // ==========================================================

  async function handleDownload() {
    if (exporting) return

    setExporting(true)

    try {
      const workbook = new ExcelJS.Workbook()

      workbook.creator = "JM DIGITAL - JM SCHOOL"
      workbook.subject = "Rapport financier scolaire"
      workbook.title = "Dashboard frais"
      workbook.created = new Date()

      const red = "8F1D1D"
      const lightRed = "F4E2E2"
      const white = "FFFFFF"

      function styleHeader(sheet: ExcelJS.Worksheet) {
        const header = sheet.getRow(1)

        header.height = 28

        header.eachCell((cell) => {
          cell.font = {
            bold: true,
            color: { argb: white },
            size: 11,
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

        if (sheet.columnCount > 0 && sheet.rowCount > 1) {
          sheet.autoFilter = {
            from: "A1",
            to: {
              row: 1,
              column: sheet.columnCount,
            },
          }
        }

        sheet.views = [{ state: "frozen", ySplit: 1 }]
      }

      function styleRows(sheet: ExcelJS.Worksheet) {
        for (
          let rowNumber = 2;
          rowNumber <= sheet.rowCount;
          rowNumber++
        ) {
          const row = sheet.getRow(rowNumber)

          row.eachCell((cell) => {
            cell.alignment = {
              vertical: "middle",
              wrapText: true,
            }

            cell.border = {
              bottom: {
                style: "thin",
                color: { argb: "E5E5E5" },
              },
            }

            if (rowNumber % 2 === 0) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: lightRed },
              }
            }
          })
        }
      }

      // FEUILLE 1 : RÉSUMÉ

      const resume = workbook.addWorksheet("Résumé")

      resume.columns = [
        { header: "Indicateur", key: "indicateur", width: 32 },
        { header: "Valeur", key: "valeur", width: 25 },
      ]

      resume.addRows([
        ["Établissement", "JM SCHOOL"],
        ["Date du rapport", new Date().toLocaleDateString("fr-FR")],
        ["Nombre total d'élèves", globalStats.totalEleves],
        ["Élèves avec frais", globalStats.avecFrais],
        ["Élèves soldés", globalStats.soldes],
        ["Élèves partiels", globalStats.partiels],
        ["Élèves impayés", globalStats.impayes],
        ["Total dû CDF", globalStats.duCDF],
        ["Total payé CDF", globalStats.payeCDF],
        ["Reste CDF", globalStats.resteCDF],
        ["Total dû USD", globalStats.duUSD],
        ["Total payé USD", globalStats.payeUSD],
        ["Reste USD", globalStats.resteUSD],
        ["Recouvrement CDF", `${globalStats.tauxCDF.toFixed(1)} %`],
        ["Recouvrement USD", `${globalStats.tauxUSD.toFixed(1)} %`],
        ["Taux moyen", `${globalStats.tauxMoyen.toFixed(1)} %`],
      ])

      styleHeader(resume)
      styleRows(resume)

      // FEUILLE 2 : SITUATION DES ÉLÈVES

      const elevesSheet = workbook.addWorksheet("Situation élèves")

      elevesSheet.columns = [
        { header: "Élève", key: "eleve", width: 32 },
        { header: "Classe", key: "classe", width: 20 },
        { header: "Dû CDF", key: "duCDF", width: 18 },
        { header: "Payé CDF", key: "payeCDF", width: 18 },
        { header: "Reste CDF", key: "resteCDF", width: 18 },
        { header: "Dû USD", key: "duUSD", width: 18 },
        { header: "Payé USD", key: "payeUSD", width: 18 },
        { header: "Reste USD", key: "resteUSD", width: 18 },
        { header: "Situation", key: "statut", width: 16 },
      ]

      filteredSituations.forEach((item) => {
        elevesSheet.addRow({
          eleve: getEleveName(item.eleve),
          classe: item.classe?.nom ?? "Sans classe",
          duCDF: item.duCDF,
          payeCDF: item.payeCDF,
          resteCDF: item.resteCDF,
          duUSD: item.duUSD,
          payeUSD: item.payeUSD,
          resteUSD: item.resteUSD,
          statut: item.statut,
        })
      })

      styleHeader(elevesSheet)
      styleRows(elevesSheet)

      // FEUILLE 3 : STATISTIQUES PAR CLASSE

      const classesSheet = workbook.addWorksheet("Classes")

      classesSheet.columns = [
        { header: "Classe", key: "classe", width: 24 },
        { header: "Nombre d'élèves", key: "eleves", width: 18 },
        { header: "Dû CDF", key: "duCDF", width: 18 },
        { header: "Payé CDF", key: "payeCDF", width: 18 },
        { header: "Reste CDF", key: "resteCDF", width: 18 },
        { header: "Dû USD", key: "duUSD", width: 18 },
        { header: "Payé USD", key: "payeUSD", width: 18 },
        { header: "Reste USD", key: "resteUSD", width: 18 },
        { header: "Soldés", key: "soldes", width: 12 },
        { header: "Partiels", key: "partiels", width: 12 },
        { header: "Impayés", key: "impayes", width: 12 },
        { header: "Recouvrement CDF", key: "tauxCDF", width: 20 },
        { header: "Recouvrement USD", key: "tauxUSD", width: 20 },
      ]

      classStats.forEach((item) => {
        classesSheet.addRow({
          classe: item.classe.nom,
          eleves: item.eleves,
          duCDF: item.duCDF,
          payeCDF: item.payeCDF,
          resteCDF: item.resteCDF,
          duUSD: item.duUSD,
          payeUSD: item.payeUSD,
          resteUSD: item.resteUSD,
          soldes: item.soldes,
          partiels: item.partiels,
          impayes: item.impayes,
          tauxCDF: `${item.tauxCDF.toFixed(1)} %`,
          tauxUSD: `${item.tauxUSD.toFixed(1)} %`,
        })
      })

      styleHeader(classesSheet)
      styleRows(classesSheet)

      // FEUILLE 4 : TOUS LES PAIEMENTS

      const paiementsSheet = workbook.addWorksheet("Paiements")

      paiementsSheet.columns = [
        { header: "Date", key: "date", width: 18 },
        { header: "Élève", key: "eleve", width: 32 },
        { header: "Montant", key: "montant", width: 18 },
        { header: "Devise", key: "devise", width: 12 },
        { header: "Mode de paiement", key: "mode", width: 22 },
        { header: "Référence", key: "reference", width: 24 },
        { header: "Période", key: "periode", width: 22 },
      ]

      paiements.forEach((payment) => {
        const eleve = eleves.find(
          (item) => item.id === payment.eleve_id,
        )

        paiementsSheet.addRow({
          date: formatDate(payment.date_paiement),
          eleve: eleve ? getEleveName(eleve) : "Élève inconnu",
          montant: payment.montant,
          devise: payment.devise,
          mode: payment.mode_paiement,
          reference: payment.reference,
          periode: payment.periode,
        })
      })

      styleHeader(paiementsSheet)
      styleRows(paiementsSheet)

      // FEUILLE 5 : TOUS LES RESTES À PAYER

      const restesSheet = workbook.addWorksheet("Restes à payer")

      restesSheet.columns = [
        { header: "Rang", key: "rang", width: 12 },
        { header: "Élève", key: "eleve", width: 32 },
        { header: "Classe", key: "classe", width: 22 },
        { header: "Reste CDF", key: "resteCDF", width: 20 },
        { header: "Reste USD", key: "resteUSD", width: 20 },
        { header: "Situation", key: "statut", width: 18 },
      ]

      const allDebtors = [...situations]
        .filter((item) => item.resteCDF > 0 || item.resteUSD > 0)
        .sort((a, b) => {
          return (
            b.resteCDF + b.resteUSD -
            (a.resteCDF + a.resteUSD)
          )
        })

      allDebtors.forEach((item, index) => {
        restesSheet.addRow({
          rang: index + 1,
          eleve: getEleveName(item.eleve),
          classe: item.classe?.nom ?? "Sans classe",
          resteCDF: item.resteCDF,
          resteUSD: item.resteUSD,
          statut: item.statut,
        })
      })

      styleHeader(restesSheet)
      styleRows(restesSheet)

      // TÉLÉCHARGEMENT

      const buffer = await workbook.xlsx.writeBuffer()

      const blob = new Blob(
        [buffer],
        {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      const date = new Date().toISOString().slice(0, 10)

      link.href = url
      link.download = `JM-SCHOOL-Dashboard-Frais-${date}.xlsx`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      window.setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 1000)
    } catch (err) {
      console.error("Erreur export DashboardFrais :", err)

      window.alert(
        "Impossible de télécharger le rapport Excel. Veuillez réessayer.",
      )
    } finally {
      setExporting(false)
    }
  }

  // ==========================================================
  // ÉTAT DE CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingBox}>
          <div style={{ fontSize: 48 }}>📊</div>
          <h2>Chargement du tableau de bord...</h2>
          <p>Préparation des statistiques financières.</p>
        </div>
      </div>
    )
  }

  // ==========================================================
  // AFFICHAGE PRINCIPAL
  // ==========================================================

  return (
    <>
      <style>{responsiveStyles}</style>

      <div
        style={styles.page}
        className="dashboard-frais-page"
      >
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
              <div style={styles.titleIcon}>📊</div>

              <div>
                <h1 style={styles.title}>Dashboard frais</h1>

                <p style={styles.subtitle}>
                  Vue globale de la situation financière scolaire
                </p>
              </div>
            </div>
          </div>

          <div className="dashboard-actions no-print">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={exporting}
              style={{
                ...styles.downloadButton,
                opacity: exporting ? 0.65 : 1,
                cursor: exporting ? "wait" : "pointer",
              }}
            >
              {exporting ? "⏳ Préparation..." : "⬇️ Télécharger Excel"}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              style={styles.printButton}
            >
              🖨️ Imprimer le rapport
            </button>
          </div>
        </header>

        {error && (
          <div style={styles.errorBox}>
            ⚠️ {error}
          </div>
        )}

        {/* INDICATEURS */}

        <section
          style={styles.cardsGrid}
          className="dashboard-cards-grid"
        >
          <StatCard
            icon="👨‍🎓"
            title="Élèves"
            value={formatNumber(globalStats.totalEleves)}
            description={`${globalStats.avecFrais} avec frais enregistrés`}
          />

          <StatCard
            icon="💰"
            title="Total dû"
            value={formatMoney(globalStats.duCDF, "CDF")}
            secondaryValue={formatMoney(globalStats.duUSD, "USD")}
            description="Montant total des frais actifs"
          />

          <StatCard
            icon="💳"
            title="Total payé"
            value={formatMoney(globalStats.payeCDF, "CDF")}
            secondaryValue={formatMoney(globalStats.payeUSD, "USD")}
            description="Paiements enregistrés"
          />

          <StatCard
            icon="⏳"
            title="Reste à payer"
            value={formatMoney(globalStats.resteCDF, "CDF")}
            secondaryValue={formatMoney(globalStats.resteUSD, "USD")}
            description="Solde restant"
          />
        </section>

        {/* RECOUVREMENT */}

        <section style={styles.section}>
          <SectionTitle
            title="📈 Taux de recouvrement"
            subtitle="Suivi des paiements par devise"
          />

          <div
            style={styles.recoveryGrid}
            className="recovery-grid"
          >
            <RecoveryCard
              title="Recouvrement CDF"
              rate={globalStats.tauxCDF}
              paid={globalStats.payeCDF}
              due={globalStats.duCDF}
              devise="CDF"
            />

            <RecoveryCard
              title="Recouvrement USD"
              rate={globalStats.tauxUSD}
              paid={globalStats.payeUSD}
              due={globalStats.duUSD}
              devise="USD"
            />

            <div style={styles.averageCard}>
              <div style={styles.averageIcon}>🎯</div>
              <div>
                <div style={styles.averageLabel}>Taux moyen</div>
                <div style={styles.averageValue}>
                  {globalStats.tauxMoyen.toFixed(1)}%
                </div>
                <div style={styles.averageDescription}>
                  Moyenne des taux par devise
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STATUT DES ÉLÈVES */}

        <section style={styles.section}>
          <SectionTitle
            title="👥 Situation des élèves"
            subtitle="Répartition selon le niveau de paiement"
          />

          <div
            style={styles.statusGrid}
            className="status-grid"
          >
            <StatusCard
              icon="✅"
              title="Soldés"
              value={globalStats.soldes}
              percentage={getPercentage(
                globalStats.soldes,
                globalStats.avecFrais,
              )}
            />

            <StatusCard
              icon="🟡"
              title="Partiels"
              value={globalStats.partiels}
              percentage={getPercentage(
                globalStats.partiels,
                globalStats.avecFrais,
              )}
            />

            <StatusCard
              icon="🔴"
              title="Impayés"
              value={globalStats.impayes}
              percentage={getPercentage(
                globalStats.impayes,
                globalStats.avecFrais,
              )}
            />
          </div>
        </section>

        {/* FILTRES */}

        <section
          style={styles.filterSection}
          className="no-print"
        >
          <SectionTitle
            title="🔎 Analyse détaillée"
            subtitle="Filtrez les situations financières"
          />

          <div
            style={styles.filters}
            className="dashboard-filters"
          >
            <div style={styles.field}>
              <label style={styles.label}>
                Rechercher un élève
              </label>

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom, postnom ou prénom..."
                style={styles.input}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Classe</label>

              <select
                value={classeFilter}
                onChange={(event) => setClasseFilter(event.target.value)}
                style={styles.input}
              >
                <option value="TOUTES">Toutes les classes</option>

                {classes.map((classe) => (
                  <option key={classe.id} value={classe.id}>
                    {classe.nom}
                    {classe.niveau ? ` — ${classe.niveau}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Situation</label>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                style={styles.input}
              >
                <option value="TOUS">Toutes</option>
                <option value="SOLDE">Soldés</option>
                <option value="PARTIEL">Partiels</option>
                <option value="IMPAYÉ">Impayés</option>
                <option value="AUCUN">Aucun frais</option>
              </select>
            </div>

            <div style={styles.resultCount}>
              <strong>{filteredSituations.length}</strong>
              <span>résultat(s)</span>
            </div>
          </div>
        </section>

        {/* TABLEAU DES ÉLÈVES */}

        <section style={styles.section}>
          <SectionTitle
            title="📋 Situation financière des élèves"
            subtitle="Détail des frais, paiements et soldes"
          />

          <div style={styles.tableWrapper}>
            {filteredSituations.length === 0 ? (
              <EmptyState message="Aucun élève ne correspond aux filtres sélectionnés." />
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    {[
                      "Élève",
                      "Classe",
                      "Dû CDF",
                      "Payé CDF",
                      "Reste CDF",
                      "Dû USD",
                      "Payé USD",
                      "Reste USD",
                      "Situation",
                    ].map((label) => (
                      <th key={label} style={styles.th}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredSituations.map((item) => (
                    <tr key={item.eleve.id}>
                      <td style={styles.td}>
                        <strong>
                          {getEleveName(item.eleve) || "Sans nom"}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        {item.classe?.nom ?? "Sans classe"}
                      </td>

                      <td style={styles.td}>
                        {formatMoney(item.duCDF, "CDF")}
                      </td>

                      <td style={styles.td}>
                        {formatMoney(item.payeCDF, "CDF")}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {formatMoney(item.resteCDF, "CDF")}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        {formatMoney(item.duUSD, "USD")}
                      </td>

                      <td style={styles.td}>
                        {formatMoney(item.payeUSD, "USD")}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {formatMoney(item.resteUSD, "USD")}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        <StatusBadge status={item.statut} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* STATISTIQUES PAR CLASSE */}

        <section style={styles.section}>
          <SectionTitle
            title="🏫 Statistiques par classe"
            subtitle="Performance financière de chaque classe"
          />

          <div style={styles.tableWrapper}>
            {classStats.length === 0 ? (
              <EmptyState message="Aucune statistique disponible pour les classes." />
            ) : (
              <table style={styles.table}>
                <thead>
                  <tr>
                    {[
                      "Classe",
                      "Élèves",
                      "Dû CDF",
                      "Payé CDF",
                      "Reste CDF",
                      "Dû USD",
                      "Payé USD",
                      "Reste USD",
                      "Soldés",
                      "Partiels",
                      "Impayés",
                      "Recouvrement",
                    ].map((label) => (
                      <th key={label} style={styles.th}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {classStats.map((item) => (
                    <tr key={item.classe.id}>
                      <td style={styles.td}>
                        <strong>{item.classe.nom}</strong>
                      </td>

                      <td style={styles.td}>{item.eleves}</td>
                      <td style={styles.td}>
                        {formatMoney(item.duCDF, "CDF")}
                      </td>
                      <td style={styles.td}>
                        {formatMoney(item.payeCDF, "CDF")}
                      </td>
                      <td style={styles.td}>
                        {formatMoney(item.resteCDF, "CDF")}
                      </td>
                      <td style={styles.td}>
                        {formatMoney(item.duUSD, "USD")}
                      </td>
                      <td style={styles.td}>
                        {formatMoney(item.payeUSD, "USD")}
                      </td>
                      <td style={styles.td}>
                        {formatMoney(item.resteUSD, "USD")}
                      </td>
                      <td style={styles.td}>{item.soldes}</td>
                      <td style={styles.td}>{item.partiels}</td>
                      <td style={styles.td}>{item.impayes}</td>

                      <td style={styles.td}>
                        <div style={styles.miniRecovery}>
                          <span>
                            CDF {item.tauxCDF.toFixed(0)}%
                          </span>
                          <ProgressBar value={item.tauxCDF} />

                          <span>
                            USD {item.tauxUSD.toFixed(0)}%
                          </span>
                          <ProgressBar value={item.tauxUSD} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* RESTES ET DERNIERS PAIEMENTS */}

        <div
          style={styles.twoColumns}
          className="dashboard-two-columns"
        >
          <section style={styles.section}>
            <SectionTitle
              title="🔴 Principaux restes à payer"
              subtitle="Élèves ayant les soldes les plus importants"
            />

            <div style={styles.listCard}>
              {topDebtors.length === 0 ? (
                <div style={styles.emptySmall}>
                  Aucun reste à payer 🎉
                </div>
              ) : (
                topDebtors.map((item, index) => (
                  <div key={item.eleve.id} style={styles.debtorRow}>
                    <div style={styles.rank}>{index + 1}</div>

                    <div style={styles.debtorInfo}>
                      <strong>{getEleveName(item.eleve)}</strong>
                      <span style={styles.muted}>
                        {item.classe?.nom ?? "Sans classe"}
                      </span>
                    </div>

                    <div style={styles.debtorAmount}>
                      {item.resteCDF > 0 && (
                        <span>
                          {formatMoney(item.resteCDF, "CDF")}
                        </span>
                      )}

                      {item.resteUSD > 0 && (
                        <span>
                          {formatMoney(item.resteUSD, "USD")}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section style={styles.section}>
            <SectionTitle
              title="💳 Derniers paiements"
              subtitle="Dernières opérations enregistrées"
            />

            <div style={styles.listCard}>
              {recentPayments.length === 0 ? (
                <div style={styles.emptySmall}>
                  Aucun paiement enregistré.
                </div>
              ) : (
                recentPayments.map(({ payment, eleve }) => (
                  <div key={payment.id} style={styles.paymentRow}>
                    <div style={styles.paymentIcon}>💳</div>

                    <div style={styles.paymentInfo}>
                      <strong>
                        {eleve
                          ? getEleveName(eleve)
                          : "Élève inconnu"}
                      </strong>

                      <span style={styles.muted}>
                        {formatDate(payment.date_paiement)}
                        {payment.mode_paiement
                          ? ` · ${payment.mode_paiement}`
                          : ""}
                      </span>
                    </div>

                    <div style={styles.paymentAmount}>
                      {formatMoney(payment.montant, payment.devise)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <footer style={styles.footer}>
          <div>
            <strong>JM SCHOOL</strong>
            {" "}— Dashboard financier scolaire
          </div>

          <div>
            Généré le {new Date().toLocaleDateString("fr-FR")}
          </div>
        </footer>
      </div>
    </>
  )
}

// ============================================================
// COMPOSANTS SECONDAIRES
// ============================================================

function SectionTitle({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}) {
  return (
    <div style={styles.sectionHeader}>
      <div>
        <h2 style={styles.sectionTitle}>{title}</h2>
        <p style={styles.sectionSubtitle}>{subtitle}</p>
      </div>
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div style={styles.emptyBox}>
      <div style={styles.emptyIcon}>🔎</div>
      <h3>Aucun résultat</h3>
      <p>{message}</p>
    </div>
  )
}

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
    <div style={styles.statCard}>
      <div style={styles.statIcon}>{icon}</div>

      <div style={styles.statContent}>
        <div style={styles.statTitle}>{title}</div>
        <div style={styles.statValue}>{value}</div>

        {secondaryValue && (
          <div style={styles.statSecondary}>
            {secondaryValue}
          </div>
        )}

        <div style={styles.statDescription}>
          {description}
        </div>
      </div>
    </div>
  )
}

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
    <div style={styles.recoveryCard}>
      <div style={styles.recoveryTop}>
        <div>
          <div style={styles.recoveryTitle}>{title}</div>

          <div style={styles.recoveryNumbers}>
            {formatMoney(paid, devise)}
            {" / "}
            {formatMoney(due, devise)}
          </div>
        </div>

        <div style={styles.recoveryRate}>
          {rate.toFixed(1)}%
        </div>
      </div>

      <ProgressBar value={rate} large />
    </div>
  )
}

function ProgressBar({
  value,
  large = false,
}: {
  value: number
  large?: boolean
}) {
  const safeValue = Math.min(100, Math.max(0, value))

  return (
    <div
      style={{
        ...styles.progressTrack,
        height: large ? "10px" : "5px",
      }}
    >
      <div
        style={{
          ...styles.progressFill,
          width: `${safeValue}%`,
        }}
      />
    </div>
  )
}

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
    <div style={styles.statusCard}>
      <div style={styles.statusIcon}>{icon}</div>

      <div style={styles.statusContent}>
        <div style={styles.statusTitle}>{title}</div>
        <div style={styles.statusValue}>
          {formatNumber(value)}
        </div>
        <div style={styles.statusPercentage}>
          {percentage.toFixed(1)}%
        </div>
      </div>
    </div>
  )
}

function StatusBadge({
  status,
}: {
  status: SituationEleve["statut"]
}) {
  const config = {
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
        background: item.background,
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

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #fafafa 0%, #f1f1f1 100%)",
    color: "#222222",
    padding: "24px",
    fontFamily: "Inter, system-ui, sans-serif",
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
    color: "#555555",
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
    background: "linear-gradient(135deg, #8F1D1D, #5F0F0F)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
    color: "#222222",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#777777",
    fontSize: "14px",
  },

  downloadButton: {
    border: "none",
    background: "#8F1D1D",
    color: "#FFFFFF",
    borderRadius: "10px",
    padding: "12px 18px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    boxShadow: "0 4px 12px rgba(143,29,29,0.18)",
  },

  printButton: {
    border: "1px solid #8F1D1D",
    background: "#FFFFFF",
    color: "#8F1D1D",
    borderRadius: "10px",
    padding: "12px 18px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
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
    color: "#555555",
  },

  cardsGrid: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "16px",
  },

  statCard: {
    background: "#fff",
    border: "1px solid #eeeeee",
    borderRadius: "18px",
    padding: "20px",
    display: "flex",
    alignItems: "flex-start",
    gap: "15px",
    boxShadow: "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    flexShrink: 0,
    borderRadius: "13px",
    background: "#F4E2E2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "23px",
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    color: "#777777",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "5px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 800,
    color: "#222222",
  },

  statSecondary: {
    marginTop: "3px",
    fontSize: "15px",
    fontWeight: 700,
    color: "#8F1D1D",
  },

  statDescription: {
    marginTop: "7px",
    color: "#999999",
    fontSize: "12px",
  },

  section: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    minWidth: 0,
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
    color: "#252525",
  },

  sectionSubtitle: {
    margin: "4px 0 0",
    color: "#777777",
    fontSize: "13px",
  },

  recoveryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  recoveryCard: {
    background: "#fff",
    border: "1px solid #eeeeee",
    borderRadius: "18px",
    padding: "20px",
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
    color: "#777777",
    fontSize: "12px",
  },

  recoveryRate: {
    fontSize: "26px",
    fontWeight: 800,
    color: "#8F1D1D",
  },

  averageCard: {
    background: "linear-gradient(135deg, #5F0F0F, #8F1D1D)",
    color: "#fff",
    borderRadius: "18px",
    padding: "20px",
    display: "flex",
    alignItems: "center",
    gap: "15px",
  },

  averageIcon: {
    width: "52px",
    height: "52px",
    borderRadius: "14px",
    background: "rgba(255,255,255,0.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
  },

  averageLabel: {
    fontSize: "13px",
    opacity: 0.85,
    fontWeight: 700,
  },

  averageValue: {
    fontSize: "28px",
    fontWeight: 800,
    marginTop: "2px",
  },

  averageDescription: {
    fontSize: "11px",
    opacity: 0.8,
    marginTop: "3px",
  },

  statusGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "16px",
  },

  statusCard: {
    background: "#fff",
    border: "1px solid #eeeeee",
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
    color: "#777777",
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
    color: "#999999",
    marginTop: "2px",
  },

  filterSection: {
    maxWidth: "1500px",
    margin: "0 auto 24px",
    background: "#fff",
    border: "1px solid #eeeeee",
    borderRadius: "18px",
    padding: "20px",
  },

  filters: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr auto",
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
    color: "#555555",
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cccccc",
    background: "#fff",
    color: "#222222",
    borderRadius: "10px",
    padding: "11px 12px",
    fontSize: "14px",
  },

  resultCount: {
    height: "42px",
    padding: "0 15px",
    borderRadius: "10px",
    background: "#F4E2E2",
    color: "#8F1D1D",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    minWidth: "90px",
  },

  tableWrapper: {
    background: "#fff",
    border: "1px solid #eeeeee",
    borderRadius: "18px",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1050px",
  },

  th: {
    background: "#8F1D1D",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 800,
    textAlign: "left",
    padding: "13px 14px",
    borderBottom: "1px solid #5F0F0F",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 14px",
    fontSize: "13px",
    color: "#333333",
    whiteSpace: "nowrap",
    borderBottom: "1px solid #eeeeee",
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
    display: "grid",
    gap: "4px",
    fontSize: "10px",
    color: "#777777",
    fontWeight: 700,
  },

  progressTrack: {
    width: "100%",
    height: "5px",
    background: "#eeeeee",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #5F0F0F, #8F1D1D)",
    borderRadius: "999px",
    transition: "width 0.3s ease",
  },

  emptyBox: {
    padding: "50px 20px",
    textAlign: "center",
    color: "#777777",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "10px",
  },

  twoColumns: {
    maxWidth: "1500px",
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "20px",
  },

  listCard: {
    background: "#fff",
    border: "1px solid #eeeeee",
    borderRadius: "18px",
    overflow: "hidden",
  },

  debtorRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 15px",
    borderBottom: "1px solid #eeeeee",
  },

  rank: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    background: "#F4E2E2",
    color: "#8F1D1D",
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

  muted: {
    color: "#777777",
    fontSize: "11px",
  },

  debtorAmount: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "2px",
    color: "#8F1D1D",
    fontSize: "12px",
    fontWeight: 800,
    textAlign: "right",
  },

  emptySmall: {
    padding: "30px 20px",
    textAlign: "center",
    color: "#777777",
    fontSize: "13px",
  },

  paymentRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 15px",
    borderBottom: "1px solid #eeeeee",
  },

  paymentIcon: {
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    background: "#F4E2E2",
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
    borderTop: "1px solid #dddddd",
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    color: "#888888",
    fontSize: "12px",
  },
}

// ============================================================
// RESPONSIVE ET IMPRESSION
// ============================================================

const responsiveStyles = `
  .dashboard-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  @media (max-width: 1100px) {
    .dashboard-cards-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .recovery-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .dashboard-filters {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }

    .dashboard-two-columns {
      grid-template-columns: 1fr !important;
    }
  }

  @media (max-width: 700px) {
    .dashboard-frais-page {
      padding: 14px !important;
    }

    .dashboard-cards-grid,
    .recovery-grid,
    .status-grid,
    .dashboard-filters {
      grid-template-columns: 1fr !important;
    }

    .dashboard-frais-page h1 {
      font-size: 24px !important;
    }

    .dashboard-frais-page header {
      flex-wrap: wrap;
    }

    .dashboard-actions {
      width: 100%;
    }

    .dashboard-actions button {
      flex: 1;
    }

    .dashboard-frais-page footer {
      flex-direction: column;
    }
  }

  @page {
    size: A4 landscape;
    margin: 12mm;
  }

  @media print {
    html,
    body {
      background: #ffffff !important;
      color: #222222 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .no-print {
      display: none !important;
    }

    .dashboard-actions {
      display: none !important;
    }

    .dashboard-frais-page {
      padding: 0 !important;
      background: #ffffff !important;
      color: #222222 !important;
      width: 100% !important;
    }

    .dashboard-frais-page header {
      display: block !important;
      margin-bottom: 18px !important;
      border-bottom: 2px solid #8F1D1D;
      padding-bottom: 12px !important;
    }

    .dashboard-frais-page header::after {
      content: "JM SCHOOL — RAPPORT FINANCIER SCOLAIRE";
      display: block;
      margin-top: 12px;
      color: #8F1D1D;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1px;
    }

    .dashboard-frais-page h1 {
      font-size: 23px !important;
      color: #8F1D1D !important;
    }

    .dashboard-frais-page section {
      margin-bottom: 18px !important;
      break-inside: auto !important;
    }

    .dashboard-frais-page .tableWrapper {
      overflow: visible !important;
      border: 1px solid #cccccc !important;
      box-shadow: none !important;
    }

    .dashboard-frais-page table {
      width: 100% !important;
      min-width: 0 !important;
      border-collapse: collapse !important;
      font-size: 8px !important;
    }

    .dashboard-frais-page th {
      background: #8F1D1D !important;
      color: white !important;
      padding: 7px 5px !important;
    }

    .dashboard-frais-page td {
      padding: 6px 5px !important;
      color: #222222 !important;
      border-bottom: 1px solid #dddddd !important;
      white-space: normal !important;
    }

    .dashboard-frais-page .statCard,
    .dashboard-frais-page .recoveryCard,
    .dashboard-frais-page .averageCard,
    .dashboard-frais-page .statusCard,
    .dashboard-frais-page .listCard {
      box-shadow: none !important;
      border: 1px solid #cccccc !important;
      break-inside: avoid;
    }

    .dashboard-frais-page .footer {
      border-top: 1px solid #cccccc !important;
      margin-top: 20px !important;
    }

    .dashboard-frais-page tr {
      break-inside: avoid;
    }
  }
`
