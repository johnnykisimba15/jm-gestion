
import {
  useCallback,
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
  niveau: string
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
  categorie: string
  montant: number
  devise: string
  niveau: string | null
  periode: string
  obligatoire: boolean
  actif: boolean
}

type Paiement = {
  id: string
  eleve_id: string
  frais_id: string
  montant: number
  devise: string
  periode: string
  date_paiement: string
  mode_paiement: string
  reference: string
  observation: string
}

type Etablissement = {
  nom: string
  ville: string
  telephone: string
  responsable_nom: string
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
  paiements: Paiement[]
}

// ============================================================
// OUTILS
// ============================================================

function toNumber(value: unknown): number {
  const result = Number(value)
  return Number.isFinite(result) ? result : 0
}

function text(value: unknown): string {
  return String(value ?? "").trim().toLowerCase()
}

function normalizeCurrency(value: unknown): string {
  const currency = text(value)

  if (currency === "$" || currency === "usd") return "USD"

  return currency.toUpperCase()
}

function formatMoney(value: number, currency: string): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)} ${currency}`
}

function getStudentName(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ].filter(Boolean).join(" ")
}

function getStatus(
  totalDuCDF: number,
  totalDuUSD: number,
  resteCDF: number,
  resteUSD: number,
): "SOLDE" | "PARTIEL" | "IMPAYÉ" {
  if (totalDuCDF <= 0 && totalDuUSD <= 0) return "SOLDE"

  if (resteCDF <= 0 && resteUSD <= 0) return "SOLDE"

  const aPaye =
    totalDuCDF > resteCDF ||
    totalDuUSD > resteUSD

  return aPaye ? "PARTIEL" : "IMPAYÉ"
}

function getPercentage(paye: number, du: number): number {
  if (du <= 0) return 0

  return Math.min(Math.max((paye / du) * 100, 0), 100)
}

function samePeriod(
  fraisPeriod: string,
  paiementPeriod: string,
): boolean {
  const frais = text(fraisPeriod)
  const paiement = text(paiementPeriod)

  if (
    frais === "toute l'année" ||
    frais === "toute l’annee" ||
    frais === "annuel" ||
    frais === "annuelle"
  ) {
    return true
  }

  return frais === paiement
}

function sameLevel(
  fraisLevel: string | null,
  studentLevel: string,
): boolean {
  if (!fraisLevel || !text(fraisLevel)) return true

  return text(fraisLevel) === text(studentLevel)
}

function formatDate(value: string): string {
  if (!value) return "Non renseignée"

  const date = new Date(`${value.slice(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString("fr-FR")
}

function safeFileName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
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
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [etablissement, setEtablissement] =
    useState<Etablissement>({
      nom: "Établissement scolaire",
      ville: "",
      telephone: "",
      responsable_nom: "",
    })

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("toutes")
  const [statusFilter, setStatusFilter] = useState("tous")

  const [selected, setSelected] = useState<SuiviEleve | null>(null)

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  const loadData = useCallback(async (showLoader = true) => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement introuvable.")
      setLoading(false)
      return
    }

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
        etablissementResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("classes")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("frais_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .eq("actif", true),

        supabase
          .from("paiements_scolaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_paiement", { ascending: false }),

        supabase
          .from("etablissements")
          .select("nom, ville, telephone, responsable_nom")
          .eq("id", establishmentId)
          .maybeSingle(),
      ])

      if (elevesResult.error) {
        throw new Error(`Élèves : ${elevesResult.error.message}`)
      }

      if (classesResult.error) {
        throw new Error(`Classes : ${classesResult.error.message}`)
      }

      if (fraisResult.error) {
        throw new Error(`Frais scolaires : ${fraisResult.error.message}`)
      }

      if (paiementsResult.error) {
        throw new Error(`Paiements scolaires : ${paiementsResult.error.message}`)
      }

      if (etablissementResult.error) {
        throw new Error(`Établissement : ${etablissementResult.error.message}`)
      }

      const elevesData = (elevesResult.data ?? []) as Record<string, unknown>[]
      const classesData = (classesResult.data ?? []) as Record<string, unknown>[]
      const fraisData = (fraisResult.data ?? []) as Record<string, unknown>[]
      const paiementsData = (paiementsResult.data ?? []) as Record<string, unknown>[]

      setEleves(
        elevesData.map((row) => ({
          id: String(row.id),
          nom: String(row.nom ?? ""),
          postnom: String(row.postnom ?? ""),
          prenom: String(row.prenom ?? ""),
          classe_id: row.classe_id != null ? String(row.classe_id) : null,
          niveau: String(row.niveau ?? ""),
          statut: String(row.statut ?? "Actif"),
        })),
      )

      setClasses(
        classesData.map((row) => ({
          id: String(row.id),
          nom: String(row.nom ?? ""),
          niveau: String(row.niveau ?? ""),
        })),
      )

      setFrais(
        fraisData.map((row) => ({
          id: String(row.id),
          nom: String(row.nom ?? "Frais scolaire"),
          categorie: String(row.categorie ?? "Scolarité"),
          montant: toNumber(row.montant),
          devise: normalizeCurrency(row.devise ?? "CDF"),
          niveau: row.niveau != null ? String(row.niveau) : null,
          periode: String(row.periode ?? "Toute l'année"),
          obligatoire: row.obligatoire !== false,
          actif: row.actif !== false,
        })),
      )

      setPaiements(
        paiementsData.map((row) => ({
          id: String(row.id),
          eleve_id: String(row.eleve_id ?? ""),
          frais_id: String(row.frais_id ?? ""),
          montant: toNumber(row.montant),
          devise: normalizeCurrency(row.devise ?? "CDF"),
          periode: String(row.periode ?? ""),
          date_paiement: String(row.date_paiement ?? ""),
          mode_paiement: String(row.mode_paiement ?? ""),
          reference: String(row.reference ?? ""),
          observation: String(row.observation ?? ""),
        })),
      )

      if (etablissementResult.data) {
        const row = etablissementResult.data as Record<string, unknown>

        setEtablissement({
          nom: String(row.nom ?? "Établissement scolaire"),
          ville: String(row.ville ?? ""),
          telephone: String(row.telephone ?? ""),
          responsable_nom: String(row.responsable_nom ?? ""),
        })
      }
    } catch (err: unknown) {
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
  }, [establishmentId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  // ==========================================================
  // CALCUL DU SUIVI INDIVIDUEL
  // ==========================================================

  const suivis = useMemo<SuiviEleve[]>(() => {
    const classMap = new Map(
      classes.map((item) => [item.id, item]),
    )

    return eleves.map((eleve) => {
      const classe = eleve.classe_id
        ? classMap.get(eleve.classe_id) ?? null
        : null

      const studentLevel = eleve.niveau || classe?.niveau || ""

      const fraisEleve = frais.filter((item) =>
        item.actif && sameLevel(item.niveau, studentLevel),
      )

      const fraisCDF = fraisEleve.filter(
        (item) => normalizeCurrency(item.devise) === "CDF",
      )

      const fraisUSD = fraisEleve.filter(
        (item) => normalizeCurrency(item.devise) === "USD",
      )

      const totalDuCDF = fraisCDF.reduce(
        (sum, item) => sum + item.montant,
        0,
      )

      const totalDuUSD = fraisUSD.reduce(
        (sum, item) => sum + item.montant,
        0,
      )

      const paiementsEleve = paiements.filter((paiement) => {
        if (paiement.eleve_id !== eleve.id) return false

        const fraisAssocie = fraisEleve.find(
          (item) => item.id === paiement.frais_id,
        )

        if (!fraisAssocie) return false

        if (
          normalizeCurrency(paiement.devise) !==
          normalizeCurrency(fraisAssocie.devise)
        ) {
          return false
        }

        return samePeriod(fraisAssocie.periode, paiement.periode)
      })

      const payeParFrais = new Map<string, number>()

      paiementsEleve.forEach((paiement) => {
        const actuel = payeParFrais.get(paiement.frais_id) ?? 0

        payeParFrais.set(
          paiement.frais_id,
          actuel + paiement.montant,
        )
      })

      const totalPayeCDF = fraisCDF.reduce(
        (sum, item) =>
          sum + Math.min(payeParFrais.get(item.id) ?? 0, item.montant),
        0,
      )

      const totalPayeUSD = fraisUSD.reduce(
        (sum, item) =>
          sum + Math.min(payeParFrais.get(item.id) ?? 0, item.montant),
        0,
      )

      const resteCDF = Math.max(totalDuCDF - totalPayeCDF, 0)
      const resteUSD = Math.max(totalDuUSD - totalPayeUSD, 0)

      const pourcentageCDF = getPercentage(totalPayeCDF, totalDuCDF)
      const pourcentageUSD = getPercentage(totalPayeUSD, totalDuUSD)

      const percentages: number[] = []

      if (totalDuCDF > 0) percentages.push(pourcentageCDF)
      if (totalDuUSD > 0) percentages.push(pourcentageUSD)

      const pourcentageGlobal =
        percentages.length > 0
          ? percentages.reduce((sum, value) => sum + value, 0) /
            percentages.length
          : 0

      return {
        eleve,
        classe,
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
          totalDuCDF,
          totalDuUSD,
          resteCDF,
          resteUSD,
        ),
        paiements: paiementsEleve,
      }
    })
  }, [eleves, classes, frais, paiements])

  // ==========================================================
  // FILTRES
  // ==========================================================

  const filtered = useMemo(() => {
    const query = text(search)

    return suivis.filter((item) => {
      const studentName = text(getStudentName(item.eleve))
      const className = text(item.classe?.nom)

      const matchesSearch =
        !query ||
        studentName.includes(query) ||
        className.includes(query)

      const matchesClass =
        classeFilter === "toutes" ||
        item.eleve.classe_id === classeFilter

      const matchesStatus =
        statusFilter === "tous" ||
        item.statut === statusFilter

      return matchesSearch && matchesClass && matchesStatus
    })
  }, [suivis, search, classeFilter, statusFilter])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => ({
    total: suivis.length,

    soldes: suivis.filter((item) => item.statut === "SOLDE").length,
    partiels: suivis.filter((item) => item.statut === "PARTIEL").length,
    impayes: suivis.filter((item) => item.statut === "IMPAYÉ").length,

    duCDF: suivis.reduce((sum, item) => sum + item.totalDuCDF, 0),
    duUSD: suivis.reduce((sum, item) => sum + item.totalDuUSD, 0),

    payeCDF: suivis.reduce((sum, item) => sum + item.totalPayeCDF, 0),
    payeUSD: suivis.reduce((sum, item) => sum + item.totalPayeUSD, 0),

    resteCDF: suivis.reduce((sum, item) => sum + item.resteCDF, 0),
    resteUSD: suivis.reduce((sum, item) => sum + item.resteUSD, 0),
  }), [suivis])

  // ==========================================================
  // TÉLÉCHARGEMENT EXCEL
  // ==========================================================

  const downloadExcel = useCallback(async () => {
    if (filtered.length === 0) {
      setError("Aucune donnée à télécharger.")
      return
    }

    setExporting(true)
    setError("")

    try {
      const workbook = new ExcelJS.Workbook()

      workbook.creator = "JM DIGITAL - JM SCHOOL"
      workbook.subject = "Suivi des frais scolaires"
      workbook.title = "Suivi frais élèves"
      workbook.created = new Date()

      const sheet = workbook.addWorksheet("Suivi des frais", {
        pageSetup: {
          paperSize: 9,
          orientation: "landscape",
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
        },
        views: [{ state: "frozen", ySplit: 5 }],
      })

      sheet.mergeCells("A1:H1")
      sheet.getCell("A1").value = etablissement.nom
      sheet.getCell("A1").font = {
        bold: true,
        size: 16,
        color: { argb: "FFFFFFFF" },
      }
      sheet.getCell("A1").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF8F1D1D" },
      }
      sheet.getCell("A1").alignment = {
        horizontal: "center",
        vertical: "middle",
      }
      sheet.getRow(1).height = 30

      sheet.mergeCells("A2:H2")
      sheet.getCell("A2").value = "SUIVI FINANCIER DES ÉLÈVES"
      sheet.getCell("A2").font = { bold: true, size: 13 }
      sheet.getCell("A2").alignment = { horizontal: "center" }

      sheet.mergeCells("A3:H3")
      sheet.getCell("A3").value =
        `Édité le ${new Date().toLocaleString("fr-FR")}` +
        (etablissement.ville ? ` • ${etablissement.ville}` : "")
      sheet.getCell("A3").alignment = { horizontal: "center" }

      sheet.mergeCells("A4:H4")
      sheet.getCell("A4").value =
        `Total dû : ${formatMoney(stats.duCDF, "CDF")} / ${formatMoney(stats.duUSD, "USD")} | ` +
        `Payé : ${formatMoney(stats.payeCDF, "CDF")} / ${formatMoney(stats.payeUSD, "USD")} | ` +
        `Reste : ${formatMoney(stats.resteCDF, "CDF")} / ${formatMoney(stats.resteUSD, "USD")}`
      sheet.getCell("A4").font = { bold: true, size: 10 }
      sheet.getCell("A4").alignment = {
        horizontal: "center",
        wrapText: true,
      }
      sheet.getRow(4).height = 30

      const header = [
        "N°",
        "NOM DE L'ÉLÈVE",
        "CLASSE",
        "TOTAL DÛ CDF",
        "TOTAL DÛ USD",
        "PAYÉ CDF",
        "PAYÉ USD",
        "RESTE CDF",
        "RESTE USD",
        "PROGRESSION",
        "STATUT",
      ]

      sheet.addRow([])
      const headerRow = sheet.addRow(header)

      headerRow.height = 28
      headerRow.eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
          size: 10,
        }
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF5F0F0F" },
        }
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        }
        cell.border = {
          top: { style: "thin", color: { argb: "FFCCCCCC" } },
          bottom: { style: "thin", color: { argb: "FFCCCCCC" } },
          left: { style: "thin", color: { argb: "FFCCCCCC" } },
          right: { style: "thin", color: { argb: "FFCCCCCC" } },
        }
      })

      filtered.forEach((item, index) => {
        const row = sheet.addRow([
          index + 1,
          getStudentName(item.eleve),
          item.classe?.nom || "Non affectée",
          item.totalDuCDF,
          item.totalDuUSD,
          item.totalPayeCDF,
          item.totalPayeUSD,
          item.resteCDF,
          item.resteUSD,
          `${Math.round(item.pourcentageGlobal)}%`,
          item.statut,
        ])

        row.eachCell((cell) => {
          cell.alignment = {
            vertical: "middle",
            horizontal: "left",
          }
          cell.border = {
            bottom: { style: "hair", color: { argb: "FFE2E8F0" } },
          }
        })

        if (index % 2 === 1) {
          row.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF8FAFC" },
            }
          })
        }

        for (const column of [4, 5, 6, 7, 8, 9]) {
          row.getCell(column).numFmt = "#,##0.00"
        }

        const statusCell = row.getCell(11)
        statusCell.font = {
          bold: true,
          color: {
            argb:
              item.statut === "SOLDE"
                ? "FF15803D"
                : item.statut === "PARTIEL"
                  ? "FFB45309"
                  : "FFB91C1C",
          },
        }
      })

      sheet.columns = [
        { width: 7 },
        { width: 30 },
        { width: 30 },
        { width: 17 },
        { width: 15 },
        { width: 17 },
        { width: 15 },
        { width: 17 },
        { width: 15 },
        { width: 15 },
        { width: 15 },
      ]

      sheet.autoFilter = {
        from: "A6",
        to: "K6",
      }

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob(
        [buffer],
        {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")

      link.href = url
      link.download =
        `Suivi_frais_eleves_${safeFileName(etablissement.nom)}_${new Date().toISOString().slice(0, 10)}.xlsx`

      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err: unknown) {
      console.error(err)
      setError(
        err instanceof Error
          ? `Téléchargement impossible : ${err.message}`
          : "Impossible de générer le fichier Excel.",
      )
    } finally {
      setExporting(false)
    }
  }, [filtered, etablissement, stats])

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printPage() {
    if (filtered.length === 0) {
      setError("Aucun élève à imprimer.")
      return
    }

    setSelected(null)
    window.setTimeout(() => window.print(), 100)
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (loading) {
    return (
      <div style={styles.loadingPage}>
        <div style={styles.loadingIcon}>👨‍🎓</div>
        <h2>Suivi frais élèves</h2>
        <p>Chargement des situations financières...</p>
      </div>
    )
  }

  // ==========================================================
  // RENDU PRINCIPAL
  // ==========================================================

  return (
    <div className="suivi-frais-page" style={styles.page}>
      {/* EN-TÊTE DESTINÉ À L'IMPRESSION */}
      <div className="suivi-frais-print-header">
        <div className="print-brand">JM SCHOOL</div>
        <h1>{etablissement.nom}</h1>
        <p>
          {etablissement.ville}
          {etablissement.telephone
            ? ` • Tél. : ${etablissement.telephone}`
            : ""}
        </p>
        <div className="print-separator" />
        <h2>ÉTAT DE SUIVI DES FRAIS SCOLAIRES</h2>
        <p>
          Date d'édition : {new Date().toLocaleDateString("fr-FR")}
        </p>
        <p>
          Responsable : {etablissement.responsable_nom || "Administration"}
        </p>
      </div>

      <header style={styles.header} className="no-print">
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

            <h1 style={styles.title}>Suivi frais élèves</h1>

            <p style={styles.subtitle}>
              Suivez les frais, paiements et soldes de chaque élève.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() => void loadData(false)}
            disabled={refreshing}
            style={styles.secondaryButton}
          >
            {refreshing ? "Actualisation..." : "↻ Actualiser"}
          </button>

          <button
            type="button"
            onClick={() => void downloadExcel()}
            disabled={exporting || filtered.length === 0}
            style={styles.downloadButton}
          >
            {exporting ? "Préparation..." : "↓ Télécharger Excel"}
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

      {error && (
        <div style={styles.errorBox} className="no-print">
          <strong>⚠️ Attention</strong>
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            style={styles.errorClose}
            aria-label="Fermer le message"
          >
            ×
          </button>
        </div>
      )}

      {/* INDICATEURS */}
      <section style={styles.statsGrid}>
        <StatCard
          icon="👨‍🎓"
          title="Élèves"
          value={String(stats.total)}
          description="élèves suivis"
          accent="#8F1D1D"
        />

        <StatCard
          icon="✓"
          title="Soldés"
          value={String(stats.soldes)}
          description="aucun reste à payer"
          accent="#15803D"
        />

        <StatCard
          icon="◷"
          title="Partiels"
          value={String(stats.partiels)}
          description="paiement en cours"
          accent="#B45309"
        />

        <StatCard
          icon="!"
          title="Impayés"
          value={String(stats.impayes)}
          description="aucun paiement effectué"
          accent="#B91C1C"
        />
      </section>

      {/* RÉSUMÉ FINANCIER */}
      <section style={styles.summaryGrid}>
        <SummaryCard
          icon="📋"
          title="Montant total dû"
          cdf={stats.duCDF}
          usd={stats.duUSD}
          accent="#8F1D1D"
        />

        <SummaryCard
          icon="💳"
          title="Montant total payé"
          cdf={stats.payeCDF}
          usd={stats.payeUSD}
          accent="#15803D"
        />

        <SummaryCard
          icon="⚠️"
          title="Reste à payer"
          cdf={stats.resteCDF}
          usd={stats.resteUSD}
          accent="#B91C1C"
        />
      </section>

      {/* FILTRES */}
      <section style={styles.filterCard} className="no-print">
        <div style={styles.filterTop}>
          <div>
            <h2 style={styles.sectionTitle}>Suivi individuel</h2>
            <p style={styles.sectionSubtitle}>
              {filtered.length} élève(s) affiché(s) sur {stats.total}
            </p>
          </div>
        </div>

        <div className="suivi-frais-filters" style={styles.filters}>
          <div style={styles.searchBox}>
            <span style={styles.searchIcon}>⌕</span>

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un élève ou une classe..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={classeFilter}
            onChange={(event) => setClasseFilter(event.target.value)}
            style={styles.select}
          >
            <option value="toutes">Toutes les classes</option>

            {classes.map((classe) => (
              <option key={classe.id} value={classe.id}>
                {classe.nom}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            style={styles.select}
          >
            <option value="tous">Tous les statuts</option>
            <option value="SOLDE">Soldé</option>
            <option value="PARTIEL">Partiel</option>
            <option value="IMPAYÉ">Impayé</option>
          </select>
        </div>
      </section>

      {/* TABLEAU DES ÉLÈVES */}
      <section style={styles.tableCard}>
        <div className="suivi-frais-table-heading">
          <div>
            <h2>Situation financière des élèves</h2>
            <p>
              {filtered.length} élève(s) • Document de suivi scolaire
            </p>
          </div>
          <span>
            Édité le {new Date().toLocaleDateString("fr-FR")}
          </span>
        </div>

        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>N°</th>
                <th style={styles.th}>Élève</th>
                <th style={styles.th}>Classe</th>
                <th style={styles.th}>Total dû</th>
                <th style={styles.th}>Payé</th>
                <th style={styles.th}>Reste</th>
                <th style={styles.th}>Progression</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th} className="no-print">Action</th>
              </tr>
            </thead>

            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} style={styles.emptyCell}>
                    <div style={styles.emptyIcon}>⌕</div>
                    <strong>Aucun élève trouvé</strong>
                    <span>
                      Modifiez vos critères de recherche.
                    </span>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <StudentRow
                    key={item.eleve.id}
                    item={item}
                    index={index + 1}
                    onDetails={() => setSelected(item)}
                  />
                ))
              )}
            </tbody>

            {filtered.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={3} style={styles.totalLabel}>
                    TOTAUX DE LA LISTE
                  </td>
                  <td style={styles.totalCell}>
                    <MoneyLines
                      cdf={filtered.reduce((sum, item) => sum + item.totalDuCDF, 0)}
                      usd={filtered.reduce((sum, item) => sum + item.totalDuUSD, 0)}
                    />
                  </td>
                  <td style={styles.totalCell}>
                    <MoneyLines
                      cdf={filtered.reduce((sum, item) => sum + item.totalPayeCDF, 0)}
                      usd={filtered.reduce((sum, item) => sum + item.totalPayeUSD, 0)}
                    />
                  </td>
                  <td style={styles.totalCell}>
                    <MoneyLines
                      cdf={filtered.reduce((sum, item) => sum + item.resteCDF, 0)}
                      usd={filtered.reduce((sum, item) => sum + item.resteUSD, 0)}
                      danger
                    />
                  </td>
                  <td style={styles.totalCell}>—</td>
                  <td style={styles.totalCell}>—</td>
                  <td className="no-print" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="suivi-frais-signatures">
          <div>
            <strong>Le comptable</strong>
            <span>Signature : __________________</span>
          </div>
          <div>
            <strong>La direction</strong>
            <span>Signature et cachet : __________________</span>
          </div>
        </div>
      </section>

      <footer className="suivi-frais-footer">
        <span>JM SCHOOL • Gestion scolaire</span>
        <span>Document généré par JM DIGITAL</span>
      </footer>

      {selected && (
        <StudentDetails
          item={selected}
          etablissement={etablissement}
          onClose={() => setSelected(null)}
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
  accent,
}: {
  icon: string
  title: string
  value: string
  description: string
  accent: string
}) {
  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          color: accent,
          background: `${accent}12`,
        }}
      >
        {icon}
      </div>

      <div style={styles.statContent}>
        <span style={styles.statTitle}>{title}</span>
        <strong style={styles.statValue}>{value}</strong>
        <span style={styles.statDescription}>{description}</span>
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
  accent,
}: {
  icon: string
  title: string
  cdf: number
  usd: number
  accent: string
}) {
  return (
    <div style={styles.summaryCard}>
      <div
        style={{
          ...styles.summaryIcon,
          color: accent,
          background: `${accent}12`,
        }}
      >
        {icon}
      </div>

      <div style={styles.summaryContent}>
        <span style={styles.summaryTitle}>{title}</span>

        <div style={styles.summaryAmounts}>
          <strong>{formatMoney(cdf, "CDF")}</strong>
          <strong>{formatMoney(usd, "USD")}</strong>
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
  index,
  onDetails,
}: {
  item: SuiviEleve
  index: number
  onDetails: () => void
}) {
  return (
    <tr>
      <td style={styles.td} className="print-number">
        {index}
      </td>

      <td style={styles.td}>
        <div style={styles.studentCell}>
          <div style={styles.avatar}>
            {item.eleve.prenom.charAt(0).toUpperCase() || "E"}
          </div>

          <div>
            <strong>{getStudentName(item.eleve)}</strong>
            <small>{item.eleve.statut || "Actif"}</small>
          </div>
        </div>
      </td>

      <td style={styles.td}>
        {item.classe?.nom || "Non affectée"}
      </td>

      <td style={styles.td}>
        <MoneyLines cdf={item.totalDuCDF} usd={item.totalDuUSD} />
      </td>

      <td style={styles.td}>
        <MoneyLines cdf={item.totalPayeCDF} usd={item.totalPayeUSD} />
      </td>

      <td style={styles.td}>
        {item.resteCDF === 0 && item.resteUSD === 0 ? (
          <span style={styles.paidText}>✓ Soldé</span>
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
          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressBar,
                width: `${item.pourcentageGlobal}%`,
              }}
            />
          </div>
          <strong>{Math.round(item.pourcentageGlobal)}%</strong>
        </div>
      </td>

      <td style={styles.td}>
        <StatusBadge status={item.statut} />
      </td>

      <td style={styles.td} className="no-print">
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
        ...(danger ? styles.moneyDanger : {}),
      }}
    >
      {cdf > 0 && <span>{formatMoney(cdf, "CDF")}</span>}
      {usd > 0 && <span>{formatMoney(usd, "USD")}</span>}
      {cdf === 0 && usd === 0 && <span>—</span>}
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

  const current = config[status]

  return (
    <span style={{ ...styles.badge, ...current.style }}>
      {current.icon} {current.label}
    </span>
  )
}

// ============================================================
// MODAL DÉTAILS
// ============================================================

function StudentDetails({
  item,
  etablissement,
  onClose,
}: {
  item: SuiviEleve
  etablissement: Etablissement
  onClose: () => void
}) {
  return (
    <div
      style={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div style={styles.modal}>
        <div className="detail-print-header">
          <strong>{etablissement.nom}</strong>
          <span>FICHE INDIVIDUELLE DE SUIVI FINANCIER</span>
          <small>{etablissement.ville}</small>
        </div>

        <div style={styles.modalHeader}>
          <div>
            <span style={styles.modalEyebrow}>SUIVI FINANCIER</span>
            <h2 style={styles.modalTitle}>
              {getStudentName(item.eleve)}
            </h2>
            <p style={styles.modalSubtitle}>
              {item.classe?.nom || "Classe non affectée"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={styles.closeButton}
            className="no-print"
          >
            ×
          </button>
        </div>

        <div style={styles.profile}>
          <div style={styles.bigAvatar}>
            {item.eleve.prenom.charAt(0).toUpperCase() || "E"}
          </div>

          <div style={styles.profileInfo}>
            <strong>{getStudentName(item.eleve)}</strong>
            <span>
              Classe : {item.classe?.nom || "Non affectée"}
            </span>
            <span>
              Niveau : {item.eleve.niveau || item.classe?.niveau || "Non renseigné"}
            </span>
            <span>Statut : {item.eleve.statut || "Actif"}</span>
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
          <div style={styles.progressHeader}>
            <strong>Progression globale</strong>
            <strong>{Math.round(item.pourcentageGlobal)}%</strong>
          </div>

          <div style={styles.progressLargeTrack}>
            <div
              style={{
                ...styles.progressLargeBar,
                width: `${item.pourcentageGlobal}%`,
              }}
            />
          </div>
        </div>

        <div style={styles.currencySection}>
          <h3 style={styles.currencySectionTitle}>
            Situation par devise
          </h3>

          <div style={styles.currencyGrid}>
            <CurrencyDetail
              currency="CDF"
              total={item.totalDuCDF}
              paid={item.totalPayeCDF}
              remaining={item.resteCDF}
              percentage={item.pourcentageCDF}
            />

            <CurrencyDetail
              currency="USD"
              total={item.totalDuUSD}
              paid={item.totalPayeUSD}
              remaining={item.resteUSD}
              percentage={item.pourcentageUSD}
            />
          </div>
        </div>

        <div style={styles.paymentSection}>
          <h3 style={styles.currencySectionTitle}>
            Historique des paiements ({item.paiements.length})
          </h3>

          {item.paiements.length === 0 ? (
            <p style={styles.noPayments}>
              Aucun paiement enregistré pour cet élève.
            </p>
          ) : (
            <div style={styles.paymentList}>
              {item.paiements.map((paiement) => (
                <div key={paiement.id} style={styles.paymentRow}>
                  <div>
                    <strong>
                      {formatMoney(paiement.montant, paiement.devise)}
                    </strong>
                    <span>{formatDate(paiement.date_paiement)}</span>
                  </div>

                  <div>
                    <span>{paiement.mode_paiement || "—"}</span>
                    <small>{paiement.periode || "—"}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={styles.modalStatus}>
          <StatusBadge status={item.statut} />
        </div>

        <div style={styles.modalFooter} className="no-print">
          <button
            type="button"
            onClick={() => window.print()}
            style={styles.primaryButton}
          >
            🖨️ Imprimer la fiche
          </button>

          <button
            type="button"
            onClick={onClose}
            style={styles.secondaryButton}
          >
            Fermer
          </button>
        </div>

        <div className="detail-print-footer">
          Édité le {new Date().toLocaleDateString("fr-FR")} • JM DIGITAL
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
        ...(danger ? styles.detailCardDanger : {}),
      }}
    >
      <span>{title}</span>
      <strong>{formatMoney(cdf, "CDF")}</strong>
      <strong>{formatMoney(usd, "USD")}</strong>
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
        <strong>{currency}</strong>
        <span>{Math.round(percentage)}%</span>
      </div>

      <div style={styles.currencyRows}>
        <div>
          <span>Total dû</span>
          <strong>{formatMoney(total, currency)}</strong>
        </div>

        <div>
          <span>Payé</span>
          <strong>{formatMoney(paid, currency)}</strong>
        </div>

        <div>
          <span>Reste</span>
          <strong
            style={{
              color: remaining > 0 ? "#B91C1C" : "#15803D",
            }}
          >
            {formatMoney(remaining, currency)}
          </strong>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#F5F6F8",
    padding: 24,
    color: "#20242D",
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  loadingPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "#F5F6F8",
    color: "#20242D",
  },

  loadingIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 32,
    marginBottom: 15,
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    flexWrap: "wrap",
    marginBottom: 25,
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 17,
  },

  backButton: {
    border: "1px solid #E1E3E8",
    background: "#FFFFFF",
    color: "#333A46",
    padding: "11px 15px",
    borderRadius: 11,
    cursor: "pointer",
    fontWeight: 750,
  },

  eyebrow: {
    color: "#8F1D1D",
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.2,
    marginBottom: 6,
  },

  title: {
    margin: 0,
    fontSize: 29,
    fontWeight: 850,
    lineHeight: 1.2,
    color: "#20242D",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#737B89",
    fontSize: 13,
  },

  headerActions: {
    display: "flex",
    gap: 9,
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background: "#8F1D1D",
    color: "#FFFFFF",
    padding: "11px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  downloadButton: {
    border: "none",
    background: "#20242D",
    color: "#FFFFFF",
    padding: "11px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 800,
  },

  secondaryButton: {
    border: "1px solid #E1E3E8",
    background: "#FFFFFF",
    color: "#333A46",
    padding: "11px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 750,
  },

  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    background: "#FFF1F2",
    border: "1px solid #FECDD3",
    color: "#9F1239",
    padding: 14,
    borderRadius: 12,
    marginBottom: 18,
  },

  errorClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "#9F1239",
    fontSize: 22,
    cursor: "pointer",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
    gap: 14,
    marginBottom: 16,
  },

  statCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E9EC",
    borderRadius: 15,
    padding: 17,
    display: "flex",
    alignItems: "center",
    gap: 13,
    boxShadow: "0 3px 12px rgba(20,25,35,.035)",
  },

  statIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    fontWeight: 900,
    flexShrink: 0,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },

  statTitle: {
    fontSize: 12,
    color: "#737B89",
    fontWeight: 700,
  },

  statValue: {
    fontSize: 25,
    lineHeight: 1.1,
    color: "#20242D",
  },

  statDescription: {
    fontSize: 10,
    color: "#939AA5",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(235px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },

  summaryCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E9EC",
    borderRadius: 15,
    padding: 18,
    display: "flex",
    alignItems: "center",
    gap: 13,
    boxShadow: "0 3px 12px rgba(20,25,35,.035)",
  },

  summaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 21,
    flexShrink: 0,
  },

  summaryContent: {
    minWidth: 0,
  },

  summaryTitle: {
    color: "#737B89",
    fontSize: 11,
    fontWeight: 800,
  },

  summaryAmounts: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    marginTop: 5,
    fontSize: 14,
    color: "#252A33",
  },

  filterCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E9EC",
    borderRadius: 15,
    padding: 19,
    marginBottom: 15,
  },

  filterTop: {
    marginBottom: 15,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 850,
    color: "#20242D",
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#818895",
    fontSize: 12,
  },

  filters: {
    display: "grid",
    gridTemplateColumns: "minmax(250px, 2fr) minmax(180px, 1fr) minmax(180px, 1fr)",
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
    fontSize: 21,
    color: "#8F1D1D",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #E0E3E8",
    borderRadius: 10,
    padding: "12px 12px 12px 40px",
    outline: "none",
    fontSize: 13,
    background: "#FFFFFF",
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #E0E3E8",
    borderRadius: 10,
    padding: 12,
    background: "#FFFFFF",
    color: "#333A46",
    outline: "none",
    fontSize: 12,
  },

  tableCard: {
    background: "#FFFFFF",
    border: "1px solid #E9E9EC",
    borderRadius: 15,
    overflow: "hidden",
    boxShadow: "0 3px 12px rgba(20,25,35,.035)",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 1050,
    borderCollapse: "collapse",
  },

  th: {
    background: "#F8F5F5",
    color: "#6B3030",
    padding: "13px 12px",
    textAlign: "left",
    fontSize: 10,
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    borderBottom: "1px solid #E8DADA",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px 12px",
    borderBottom: "1px solid #EFF0F2",
    fontSize: 12,
    verticalAlign: "middle",
    color: "#343A45",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    minWidth: 175,
  },

  avatar: {
    width: 35,
    height: 35,
    borderRadius: 10,
    background: "#F4E2E2",
    color: "#8F1D1D",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
    flexShrink: 0,
  },

  moneyLines: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    fontSize: 11,
    fontWeight: 650,
    whiteSpace: "nowrap",
  },

  moneyDanger: {
    color: "#B91C1C",
    fontWeight: 800,
  },

  paidText: {
    color: "#15803D",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  progressCell: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    minWidth: 105,
    fontSize: 11,
  },

  progressTrack: {
    width: 65,
    height: 7,
    borderRadius: 20,
    overflow: "hidden",
    background: "#E8EAED",
  },

  progressBar: {
    height: "100%",
    borderRadius: 20,
    background: "#15803D",
  },

  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "6px 9px",
    borderRadius: 7,
    fontSize: 10,
    fontWeight: 850,
    whiteSpace: "nowrap",
  },

  badgeSuccess: {
    background: "#E5F5E9",
    color: "#166534",
  },

  badgeWarning: {
    background: "#FFF4D9",
    color: "#92400E",
  },

  badgeDanger: {
    background: "#FCE8E8",
    color: "#991B1B",
  },

  detailsButton: {
    border: "1px solid #E7D5D5",
    background: "#FFFFFF",
    color: "#8F1D1D",
    borderRadius: 8,
    padding: "7px 10px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 11,
    whiteSpace: "nowrap",
  },

  emptyCell: {
    padding: 55,
    textAlign: "center",
    color: "#737B89",
  },

  emptyIcon: {
    fontSize: 34,
    marginBottom: 10,
  },

  totalLabel: {
    padding: 14,
    background: "#F8F5F5",
    color: "#5F0F0F",
    fontWeight: 900,
    fontSize: 11,
    borderTop: "2px solid #8F1D1D",
  },

  totalCell: {
    padding: 12,
    background: "#F8F5F5",
    borderTop: "2px solid #8F1D1D",
    fontWeight: 800,
    fontSize: 11,
    verticalAlign: "middle",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(15,18,25,.65)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },

  modal: {
    width: "min(780px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#FFFFFF",
    borderRadius: 18,
    padding: 23,
    boxShadow: "0 25px 70px rgba(15,23,42,.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 18,
  },

  modalEyebrow: {
    color: "#8F1D1D",
    fontSize: 10,
    fontWeight: 900,
    letterSpacing: 1,
  },

  modalTitle: {
    margin: "6px 0 3px",
    fontSize: 22,
    color: "#20242D",
  },

  modalSubtitle: {
    margin: 0,
    color: "#737B89",
    fontSize: 12,
  },

  closeButton: {
    width: 37,
    height: 37,
    borderRadius: 10,
    border: "1px solid #E1E3E8",
    background: "#FFFFFF",
    cursor: "pointer",
    fontSize: 22,
    color: "#444B56",
  },

  profile: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    background: "#F8F5F5",
    border: "1px solid #F0E2E2",
    borderRadius: 13,
    padding: 15,
    marginBottom: 17,
  },

  profileInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: 12,
  },

  bigAvatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    background: "#F4E2E2",
    color: "#8F1D1D",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    fontWeight: 900,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 10,
    marginBottom: 17,
  },

  detailCard: {
    padding: 14,
    borderRadius: 12,
    border: "1px solid #E9E9EC",
    background: "#FAFAFB",
    display: "flex",
    flexDirection: "column",
    gap: 5,
    fontSize: 12,
  },

  detailCardDanger: {
    background: "#FFF7F7",
    borderColor: "#F2D0D0",
  },

  progressSection: {
    background: "#F8F5F5",
    padding: 15,
    borderRadius: 12,
    marginBottom: 17,
  },

  progressHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 9,
    fontSize: 12,
  },

  progressLargeTrack: {
    width: "100%",
    height: 9,
    borderRadius: 20,
    overflow: "hidden",
    background: "#E4E6E9",
  },

  progressLargeBar: {
    height: "100%",
    borderRadius: 20,
    background: "#15803D",
  },

  currencySection: {
    marginBottom: 15,
  },

  currencySectionTitle: {
    margin: "0 0 10px",
    fontSize: 14,
    color: "#292E37",
  },

  currencyGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: 10,
  },

  currencyCard: {
    border: "1px solid #E9E9EC",
    borderRadius: 12,
    padding: 14,
  },

  currencyHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 12,
    color: "#8F1D1D",
    fontSize: 12,
  },

  currencyRows: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    fontSize: 11,
  },

  paymentSection: {
    marginTop: 17,
  },

  paymentList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },

  paymentRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    padding: 12,
    border: "1px solid #E9E9EC",
    borderRadius: 10,
    background: "#FFFFFF",
    fontSize: 12,
  },

  noPayments: {
    color: "#737B89",
    fontSize: 12,
  },

  modalStatus: {
    display: "flex",
    justifyContent: "center",
    margin: "17px 0",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    borderTop: "1px solid #E9E9EC",
    paddingTop: 15,
  },
}

// ============================================================
// RESPONSIVE + IMPRESSION PROFESSIONNELLE
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById("suivi-frais-eleves-style")
) {
  const style = document.createElement("style")

  style.id = "suivi-frais-eleves-style"

  style.innerHTML = `
    .suivi-frais-page button {
      transition: background .18s ease, border-color .18s ease, transform .18s ease;
    }

    .suivi-frais-page button:hover:not(:disabled) {
      transform: translateY(-1px);
    }

    .suivi-frais-page button:disabled {
      opacity: .55;
      cursor: not-allowed;
    }

    .suivi-frais-page input:focus,
    .suivi-frais-page select:focus {
      border-color: #8F1D1D !important;
      box-shadow: 0 0 0 3px rgba(143,29,29,.10);
    }

    .suivi-frais-page tbody tr:hover {
      background: #FCF8F8;
    }

    .suivi-frais-print-header,
    .suivi-frais-table-heading,
    .suivi-frais-signatures,
    .suivi-frais-footer,
    .detail-print-header,
    .detail-print-footer {
      display: none;
    }

    @media (max-width: 850px) {
      .suivi-frais-page {
        padding: 15px !important;
      }

      .suivi-frais-filters {
        grid-template-columns: 1fr !important;
      }
    }

    @media (max-width: 650px) {
      .suivi-frais-page h1 {
        font-size: 23px !important;
      }

      .suivi-frais-page header {
        align-items: flex-start !important;
      }

      .suivi-frais-page header > div {
        flex-wrap: wrap;
      }

      .suivi-frais-page .detail-grid {
        grid-template-columns: 1fr !important;
      }

      .suivi-frais-page .currency-grid {
        grid-template-columns: 1fr !important;
      }

      .suivi-frais-page .modal {
        padding: 15px !important;
      }
    }

    @media print {
      @page {
        size: A4 landscape;
        margin: 10mm;
      }

      html,
      body {
        background: #FFFFFF !important;
        margin: 0 !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      body * {
        visibility: hidden !important;
      }

      .suivi-frais-page,
      .suivi-frais-page * {
        visibility: visible !important;
      }

      .suivi-frais-page {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        min-height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        background: #FFFFFF !important;
        color: #111111 !important;
        font-family: Arial, sans-serif !important;
      }

      .no-print,
      .suivi-frais-page button,
      .suivi-frais-page input,
      .suivi-frais-page select,
      .suivi-frais-page .suivi-frais-filters {
        display: none !important;
      }

      .suivi-frais-print-header {
        display: block !important;
        text-align: center !important;
        margin-bottom: 14px !important;
        color: #111111 !important;
      }

      .suivi-frais-print-header .print-brand {
        color: #8F1D1D !important;
        font-size: 11px !important;
        font-weight: bold !important;
        letter-spacing: 2px !important;
      }

      .suivi-frais-print-header h1 {
        font-size: 19px !important;
        margin: 4px 0 !important;
      }

      .suivi-frais-print-header h2 {
        font-size: 14px !important;
        margin: 10px 0 5px !important;
      }

      .suivi-frais-print-header p {
        font-size: 10px !important;
        margin: 3px 0 !important;
      }

      .print-separator {
        border-bottom: 2px solid #8F1D1D !important;
        margin: 8px 0 !important;
      }

      .suivi-frais-page section {
        box-shadow: none !important;
      }

      .suivi-frais-page .statsGrid,
      .suivi-frais-page .summaryGrid {
        break-inside: avoid !important;
      }

      .suivi-frais-page > section[style] {
        margin-bottom: 8px !important;
      }

      .suivi-frais-page .tableCard {
        border: none !important;
        border-radius: 0 !important;
        overflow: visible !important;
        box-shadow: none !important;
      }

      .suivi-frais-table-heading {
        display: flex !important;
        justify-content: space-between !important;
        align-items: flex-end !important;
        border-bottom: 1px solid #8F1D1D !important;
        padding: 8px 0 !important;
        margin-bottom: 5px !important;
      }

      .suivi-frais-table-heading h2 {
        font-size: 13px !important;
        margin: 0 0 3px !important;
      }

      .suivi-frais-table-heading p,
      .suivi-frais-table-heading span {
        font-size: 9px !important;
        margin: 0 !important;
      }

      .suivi-frais-page .tableWrapper {
        overflow: visible !important;
      }

      .suivi-frais-page table {
        width: 100% !important;
        min-width: 0 !important;
        border-collapse: collapse !important;
        table-layout: auto !important;
        font-size: 8px !important;
      }

      .suivi-frais-page thead {
        display: table-header-group !important;
      }

      .suivi-frais-page tfoot {
        display: table-row-group !important;
      }

      .suivi-frais-page tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }

      .suivi-frais-page th {
        background: #8F1D1D !important;
        color: #FFFFFF !important;
        font-size: 8px !important;
        padding: 7px 5px !important;
        border: 1px solid #8F1D1D !important;
      }

      .suivi-frais-page td {
        color: #111111 !important;
        font-size: 8px !important;
        padding: 6px 5px !important;
        border: 1px solid #D8D8D8 !important;
      }

      .suivi-frais-page .avatar,
      .suivi-frais-page .progressTrack {
        display: none !important;
      }

      .suivi-frais-page .studentCell {
        min-width: 0 !important;
      }

      .suivi-frais-page .moneyLines {
        font-size: 8px !important;
      }

      .suivi-frais-page .badge {
        border: 1px solid #BBBBBB !important;
        background: #FFFFFF !important;
        color: #111111 !important;
        padding: 2px 4px !important;
        font-size: 8px !important;
      }

      .suivi-frais-page .totalLabel,
      .suivi-frais-page .totalCell {
        background: #F4E2E2 !important;
        color: #111111 !important;
      }

      .suivi-frais-signatures {
        display: flex !important;
        justify-content: space-between !important;
        margin: 30px 15px 10px !important;
        font-size: 9px !important;
      }

      .suivi-frais-signatures div {
        display: flex !important;
        flex-direction: column !important;
        gap: 22px !important;
        min-width: 220px !important;
      }

      .suivi-frais-footer {
        display: flex !important;
        justify-content: space-between !important;
        border-top: 1px solid #DDDDDD !important;
        padding-top: 7px !important;
        margin-top: 12px !important;
        font-size: 8px !important;
        color: #555555 !important;
      }

      /* Impression de la fiche individuelle depuis la fenêtre modale */
      body:has(.suivi-frais-page .overlay) .suivi-frais-page {
        visibility: hidden !important;
      }

      body:has(.suivi-frais-page .overlay) .suivi-frais-page .overlay,
      body:has(.suivi-frais-page .overlay) .suivi-frais-page .overlay * {
        visibility: visible !important;
      }

      body:has(.suivi-frais-page .overlay) .suivi-frais-page .overlay {
        position: absolute !important;
        inset: 0 !important;
        display: block !important;
        padding: 0 !important;
        background: #FFFFFF !important;
      }

      body:has(.suivi-frais-page .overlay) .suivi-frais-page .modal {
        width: 100% !important;
        max-height: none !important;
        overflow: visible !important;
        padding: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }

      body:has(.suivi-frais-page .overlay) .detail-print-header,
      body:has(.suivi-frais-page .overlay) .detail-print-footer {
        display: flex !important;
      }

      .detail-print-header {
        flex-direction: column !important;
        text-align: center !important;
        gap: 5px !important;
        margin-bottom: 15px !important;
        border-bottom: 2px solid #8F1D1D !important;
        padding-bottom: 10px !important;
      }

      .detail-print-footer {
        justify-content: center !important;
        border-top: 1px solid #DDDDDD !important;
        padding-top: 8px !important;
        margin-top: 15px !important;
        font-size: 9px !important;
      }

      .suivi-frais-page .overlay button {
        display: none !important;
      }
    }
  `

  document.head.appendChild(style)
}
