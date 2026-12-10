import { useEffect, useMemo, useState, type CSSProperties } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type ListesElevesProps = { establishmentId: string; onBack: () => void }
type RawRecord = Record<string, unknown>
type Eleve = {
  id: string; nom: string; postnom: string; prenom: string; sexe: string
  dateNaissance: string; lieuNaissance: string; matricule: string
  telephone: string; email: string; adresse: string; classe: string
  classeId: string; statut: string; nationalite: string; responsable: string
  telephoneResponsable: string; raw: RawRecord
}
type FilterSexe = "TOUS" | "MASCULIN" | "FEMININ"
type FilterStatut = "TOUS" | "ACTIF" | "INACTIF"
type ClasseOption = { id: string; nom: string }
type Etablissement = {
  nom: string; ville: string; telephone: string; email: string
  responsable_nom: string; responsable_fonction: string
}

const RED = "8F1D1D"
const RED_DARK = "5F0F0F"

function textValue(value: unknown): string {
  return value === null || value === undefined ? "" : String(value).trim()
}
function firstValue(row: RawRecord, keys: string[]): string {
  for (const key of keys) {
    const value = textValue(row[key])
    if (value) return value
  }
  return ""
}
function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
}
function normalizeSexe(value: string): string {
  const v = normalizeText(value)
  if (["m", "masculin", "homme", "garcon"].includes(v)) return "MASCULIN"
  if (["f", "feminin", "femme", "fille"].includes(v)) return "FEMININ"
  return value || "Non renseigné"
}
function normalizeStatut(value: string): string {
  const v = normalizeText(value)
  if (["actif", "active", "inscrit", "inscrite", "en cours"].includes(v)) return "ACTIF"
  if (["inactif", "inactive", "radie", "sorti"].includes(v)) return "INACTIF"
  return value || "Actif"
}
function formatDate(value: string): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fr-FR")
}
function getFullName(e: Eleve): string {
  return [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ").trim()
}
function getInitials(e: Eleve): string {
  const parts = getFullName(e).split(/\s+/).filter(Boolean)
  return parts.length > 1 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : (parts[0]?.slice(0, 2).toUpperCase() || "É")
}
function getClasseLabel(row: RawRecord, classeMap: Map<string, string>): string {
  const direct = firstValue(row, ["classe", "classe_nom", "classe_name", "nom_classe", "class", "class_name", "niveau_classe"])
  if (direct) return direct
  const id = firstValue(row, ["classe_id", "class_id"])
  return (id && classeMap.get(id)) || "Non affectée"
}
function mapEleve(row: RawRecord, classeMap: Map<string, string>): Eleve {
  return {
    id: firstValue(row, ["id"]) || crypto.randomUUID(),
    nom: firstValue(row, ["nom", "last_name", "lastname", "nom_famille"]),
    postnom: firstValue(row, ["postnom", "middle_name"]),
    prenom: firstValue(row, ["prenom", "prénom", "first_name", "firstname"]),
    sexe: normalizeSexe(firstValue(row, ["sexe", "genre", "gender"])),
    dateNaissance: firstValue(row, ["date_naissance", "dateNaissance", "date_naissance_eleve", "birth_date", "date_of_birth"]),
    lieuNaissance: firstValue(row, ["lieu_naissance", "lieuNaissance", "birth_place", "place_of_birth"]),
    matricule: firstValue(row, ["matricule", "numero_matricule", "numero", "student_number", "code"]),
    telephone: firstValue(row, ["telephone", "téléphone", "phone", "tel", "telephone_eleve"]),
    email: firstValue(row, ["email", "e_mail", "mail"]),
    adresse: firstValue(row, ["adresse", "address", "adresse_domicile"]),
    classe: getClasseLabel(row, classeMap),
    classeId: firstValue(row, ["classe_id", "class_id"]),
    statut: normalizeStatut(firstValue(row, ["statut", "status", "etat", "état"])),
    nationalite: firstValue(row, ["nationalite", "nationalité", "nationality"]),
    responsable: firstValue(row, ["responsable", "nom_responsable", "parent", "parent_nom", "tuteur", "tuteur_nom"]),
    telephoneResponsable: firstValue(row, ["telephone_responsable", "telephone_parent", "parent_telephone", "tuteur_telephone"]),
    raw: row,
  }
}
function safeFilePart(value: string): string {
  return normalizeText(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "etablissement"
}

export default function ListesEleves({ establishmentId, onBack }: ListesElevesProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<ClasseOption[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement>({
    nom: "", ville: "", telephone: "", email: "", responsable_nom: "", responsable_fonction: "",
  })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("TOUS")
  const [sexeFilter, setSexeFilter] = useState<FilterSexe>("TOUS")
  const [statutFilter, setStatutFilter] = useState<FilterStatut>("TOUS")
  const [selectedEleve, setSelectedEleve] = useState<Eleve | null>(null)

  async function loadData(showRefresh = false) {
    try {
      setError("")
      if (showRefresh) setRefreshing(true)
      else setLoading(true)

      const [schoolResult, classesResult, studentsResult] = await Promise.all([
        supabase.from("etablissements").select("*").eq("id", establishmentId).maybeSingle(),
        supabase.from("classes").select("*").eq("establishment_id", establishmentId),
        supabase.from("eleves").select("*").eq("establishment_id", establishmentId),
      ])
      if (schoolResult.error) throw schoolResult.error
      if (studentsResult.error) throw studentsResult.error

      const school = (schoolResult.data || {}) as RawRecord
      setEtablissement({
        nom: firstValue(school, ["nom", "name"]) || "Établissement scolaire",
        ville: firstValue(school, ["ville", "city"]),
        telephone: firstValue(school, ["telephone", "téléphone", "phone"]),
        email: firstValue(school, ["email", "e_mail"]),
        responsable_nom: firstValue(school, ["responsable_nom", "directeur_nom"]),
        responsable_fonction: firstValue(school, ["responsable_fonction", "fonction_responsable"]),
      })

      const classeMap = new Map<string, string>()
      const options: ClasseOption[] = []
      if (!classesResult.error && classesResult.data) {
        for (const item of classesResult.data as RawRecord[]) {
          const id = textValue(item.id)
          if (!id) continue
          const nom = firstValue(item, ["nom", "name", "libelle", "libellé", "designation", "classe"]) || `Classe ${id.slice(0, 8)}`
          classeMap.set(id, nom)
          options.push({ id, nom })
        }
      }
      setClasses(options.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" })))

      const mapped = ((studentsResult.data || []) as RawRecord[]).map(row => mapEleve(row, classeMap))
      mapped.sort((a, b) => getFullName(a).localeCompare(getFullName(b), "fr", { sensitivity: "base" }))
      setEleves(mapped)
    } catch (err) {
      console.error("Erreur chargement liste élèves :", err)
      setError(err instanceof Error ? err.message : "Impossible de charger la liste des élèves.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (establishmentId) void loadData()
    else { setLoading(false); setError("Aucun établissement sélectionné.") }
    // Le chargement est relancé lorsque l'établissement change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [establishmentId])

  const classesFromEleves = useMemo(() => Array.from(new Set(eleves.map(e => e.classe).filter(c => c && c !== "Non affectée"))).sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" })), [eleves])
  const allClasses = useMemo(() => Array.from(new Set([...classes.map(c => c.nom), ...classesFromEleves])).sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" })), [classes, classesFromEleves])

  const filteredEleves = useMemo(() => {
    const query = normalizeText(search)
    return eleves.filter(e => {
      const searchable = normalizeText([getFullName(e), e.nom, e.postnom, e.prenom, e.matricule, e.telephone, e.email, e.classe, e.responsable].join(" "))
      const status = normalizeText(e.statut)
      const matchesStatus = statutFilter === "TOUS" || (statutFilter === "ACTIF" ? ["actif", "active", "inscrit", "inscrite"].includes(status) : ["inactif", "inactive", "radie", "sorti"].includes(status))
      return (!query || searchable.includes(query)) &&
        (classeFilter === "TOUS" || e.classe === classeFilter) &&
        (sexeFilter === "TOUS" || e.sexe === sexeFilter) && matchesStatus
    })
  }, [eleves, search, classeFilter, sexeFilter, statutFilter])

  const stats = useMemo(() => {
    const masculin = eleves.filter(e => e.sexe === "MASCULIN").length
    const feminin = eleves.filter(e => e.sexe === "FEMININ").length
    const actifs = eleves.filter(e => ["actif", "active", "inscrit", "inscrite"].includes(normalizeText(e.statut))).length
    const inactifs = eleves.filter(e => ["inactif", "inactive", "radie", "sorti"].includes(normalizeText(e.statut))).length
    return { total: eleves.length, masculin, feminin, actifs, inactifs }
  }, [eleves])

  function resetFilters() {
    setSearch(""); setClasseFilter("TOUS"); setSexeFilter("TOUS"); setStatutFilter("TOUS")
  }

  async function exportExcel() {
  if (exporting) return

  setExporting(true)

  try {
    const workbook = new ExcelJS.Workbook()

    workbook.creator = "JM DIGITAL - JM GESTION"
    workbook.subject = "Liste des élèves"
    workbook.title = `Liste des élèves - ${etablissement.nom}`
    workbook.created = new Date()

    const sheet = workbook.addWorksheet("Liste des élèves", {
      pageSetup: {
        paperSize: 9,
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: {
          left: 0.25,
          right: 0.25,
          top: 0.5,
          bottom: 0.5,
          header: 0.2,
          footer: 0.2,
        },
      },
      views: [{ state: "frozen", ySplit: 6 }],
    })

    sheet.columns = [
      { header: "N°", key: "numero", width: 7 },
      { header: "Matricule", key: "matricule", width: 18 },
      { header: "Nom complet", key: "nom", width: 32 },
      { header: "Sexe", key: "sexe", width: 14 },
      { header: "Classe", key: "classe", width: 20 },
      { header: "Date de naissance", key: "naissance", width: 18 },
      { header: "Téléphone", key: "telephone", width: 18 },
      { header: "E-mail", key: "email", width: 28 },
      { header: "Responsable", key: "responsable", width: 25 },
      { header: "Tél. responsable", key: "telResponsable", width: 19 },
      { header: "Statut", key: "statut", width: 14 },
    ]

    // IDENTITÉ DE L'ÉTABLISSEMENT
    sheet.mergeCells("A1:K1")
    sheet.getCell("A1").value = etablissement.nom.toUpperCase()
    sheet.getCell("A1").font = {
      name: "Arial",
      size: 16,
      bold: true,
      color: { argb: "FFFFFFFF" },
    }
    sheet.getCell("A1").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${RED_DARK}` },
    }
    sheet.getCell("A1").alignment = {
      horizontal: "center",
      vertical: "middle",
    }
    sheet.getRow(1).height = 32

    sheet.mergeCells("A2:K2")
    sheet.getCell("A2").value = [
      etablissement.ville,
      etablissement.telephone,
      etablissement.email,
    ].filter(Boolean).join("  |  ")

    sheet.getCell("A2").font = {
      name: "Arial",
      size: 10,
      color: { argb: "FF444444" },
    }
    sheet.getCell("A2").alignment = { horizontal: "center" }
    sheet.getRow(2).height = 20

    sheet.mergeCells("A3:K3")
    sheet.getCell("A3").value = "LISTE OFFICIELLE DES ÉLÈVES"
    sheet.getCell("A3").font = {
      name: "Arial",
      size: 14,
      bold: true,
      color: { argb: `FF${RED}` },
    }
    sheet.getCell("A3").alignment = { horizontal: "center" }
    sheet.getRow(3).height = 25

    sheet.mergeCells("A4:K4")
    sheet.getCell("A4").value =
      `Document édité le ${new Date().toLocaleString("fr-FR")} | ${filteredEleves.length} élève(s)`

    sheet.getCell("A4").font = {
      italic: true,
      size: 9,
      color: { argb: "FF666666" },
    }
    sheet.getCell("A4").alignment = { horizontal: "center" }

    sheet.mergeCells("A5:K5")
    sheet.getCell("A5").value =
      `Filtres : Classe = ${classeFilter === "TOUS" ? "Toutes" : classeFilter} ; Sexe = ${sexeFilter} ; Statut = ${statutFilter} ; Recherche = ${search || "Aucune"}`

    sheet.getCell("A5").font = {
      size: 9,
      color: { argb: "FF555555" },
    }
    sheet.getCell("A5").alignment = {
      wrapText: true,
      vertical: "middle",
    }
    sheet.getRow(5).height = 28

    // EN-TÊTE DU TABLEAU
    const headers = [
      "N°",
      "Matricule",
      "Nom complet",
      "Sexe",
      "Classe",
      "Date de naissance",
      "Téléphone",
      "E-mail",
      "Responsable",
      "Tél. responsable",
      "Statut",
    ]

    const headerRow = sheet.getRow(6)

    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1)
      cell.value = header
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 10,
      }
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${RED}` },
      }
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      }
      cell.border = {
        top: { style: "thin", color: { argb: `FF${RED_DARK}` } },
        bottom: { style: "medium", color: { argb: `FF${RED_DARK}` } },
      }
    })

    headerRow.height = 30

    // DONNÉES DES ÉLÈVES
    filteredEleves.forEach((e, index) => {
      const row = sheet.addRow([
        index + 1,
        e.matricule || "—",
        getFullName(e) || "Nom non renseigné",
        e.sexe,
        e.classe,
        formatDate(e.dateNaissance),
        e.telephone || "—",
        e.email || "—",
        e.responsable || "—",
        e.telephoneResponsable || "—",
        e.statut,
      ])

      row.height = 24

      row.eachCell((cell, colNumber) => {
        cell.font = {
          name: "Arial",
          size: 9,
          color: { argb: "FF263247" },
        }

        cell.alignment = {
          vertical: "middle",
          horizontal:
            [1, 4, 11].includes(colNumber) ? "center" : "left",
          wrapText: true,
        }

        cell.border = {
          bottom: {
            style: "hair",
            color: { argb: "FFE1E5EA" },
          },
        }

        if (index % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF8F4F4" },
          }
        }
      })

      const statusCell = row.getCell(11)
      const isActive = normalizeText(e.statut) === "actif"

      statusCell.font = {
        bold: true,
        color: {
          argb: isActive ? "FF166534" : "FF991B1B",
        },
      }
    })

    // FILTRE SUR TOUTES LES DONNÉES
    const lastDataRow = Math.max(6, sheet.rowCount)

    if (filteredEleves.length > 0) {
      sheet.autoFilter = {
        from: "A6",
        to: `K${lastDataRow}`,
      }
    }

    // LIGNE DE TOTAL
    const totalRow = sheet.addRow([
      "TOTAL",
      "",
      `${filteredEleves.length} élève(s)`,
      "",
      "",
      "",
      "",
      "",
      `Garçons : ${filteredEleves.filter(e => e.sexe === "MASCULIN").length}`,
      `Filles : ${filteredEleves.filter(e => e.sexe === "FEMININ").length}`,
      "",
    ])

    totalRow.height = 28

    totalRow.eachCell(cell => {
      cell.font = {
        bold: true,
        color: { argb: `FF${RED_DARK}` },
        size: 10,
      }
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3E7E7" },
      }
      cell.alignment = {
        vertical: "middle",
        wrapText: true,
      }
      cell.border = {
        top: {
          style: "medium",
          color: { argb: `FF${RED_DARK}` },
        },
      }
    })

    sheet.pageSetup.printTitlesRow = "1:6"
    sheet.pageSetup.horizontalCentered = true
    sheet.pageSetup.fitToPage = true
    sheet.pageSetup.fitToWidth = 1
    sheet.pageSetup.fitToHeight = 0

    sheet.headerFooter.oddFooter =
      "&LJM GESTION - Gestion scolaire&CPage &P sur &N&RDocument généré le &D"

    // FEUILLE DES STATISTIQUES
    const summary = workbook.addWorksheet("Statistiques")

    summary.columns = [
      { header: "Indicateur", key: "indicateur", width: 35 },
      { header: "Valeur", key: "valeur", width: 22 },
    ]

    summary.mergeCells("A1:B1")
    summary.getCell("A1").value =
      `STATISTIQUES - ${etablissement.nom.toUpperCase()}`

    summary.getCell("A1").font = {
      bold: true,
      size: 14,
      color: { argb: "FFFFFFFF" },
    }
    summary.getCell("A1").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${RED_DARK}` },
    }
    summary.getCell("A1").alignment = {
      horizontal: "center",
      vertical: "middle",
    }
    summary.getRow(1).height = 30

    summary.addRows([
      { indicateur: "Indicateur", valeur: "Effectif" },
      { indicateur: "Total des élèves", valeur: stats.total },
      { indicateur: "Garçons", valeur: stats.masculin },
      { indicateur: "Filles", valeur: stats.feminin },
      { indicateur: "Élèves actifs", valeur: stats.actifs },
      { indicateur: "Élèves inactifs", valeur: stats.inactifs },
      { indicateur: "Élèves correspondant aux filtres", valeur: filteredEleves.length },
    ])

    summary.getRow(2).eachCell(cell => {
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
      }
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${RED}` },
      }
    })

    summary.eachRow((row, number) => {
      if (number > 2) {
        row.eachCell(cell => {
          cell.border = {
            bottom: {
              style: "hair",
              color: { argb: "FFE1E5EA" },
            },
          }
          cell.alignment = {
            vertical: "middle",
            wrapText: true,
          }
        })
      }
    })

    summary.pageSetup.orientation = "portrait"
    summary.pageSetup.fitToPage = true
    summary.pageSetup.fitToWidth = 1
    summary.pageSetup.fitToHeight = 1

    // TÉLÉCHARGEMENT
    const buffer = await workbook.xlsx.writeBuffer()

    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")

    link.href = url
    link.download =
      `liste-eleves-${safeFilePart(etablissement.nom)}-${new Date().toISOString().slice(0, 10)}.xlsx`

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)
  } catch (err) {
    console.error("Erreur export Excel :", err)

    window.alert(
      err instanceof Error
        ? `Échec de l'export Excel : ${err.message}`
        : "Échec de l'export Excel."
    )
  } finally {
    setExporting(false)
  }
}

  if (loading) return <div style={styles.page}><style>{printStyles}</style><div style={styles.loadingContainer}><div style={styles.loadingIcon}>👨‍🎓</div><h2 style={styles.loadingTitle}>Chargement des élèves...</h2><p style={styles.loadingText}>Récupération des données de votre établissement.</p></div></div>

  return (
    <div style={styles.page}>
      <style>{printStyles}</style>
      <header style={styles.header} className="screen-header">
        <div style={styles.headerLeft}>
          <button type="button" onClick={onBack} style={styles.backButton} className="no-print">← Retour</button>
          <div>
            <div style={styles.eyebrow}>GESTION SCOLAIRE</div>
            <h1 style={styles.title}>📋 Listes des élèves</h1>
            <p style={styles.subtitle}>Consultez, recherchez, exportez et imprimez la liste des élèves de votre établissement.</p>
          </div>
        </div>
        <div style={styles.headerActions} className="no-print">
          <button type="button" onClick={() => void loadData(true)} disabled={refreshing} style={styles.secondaryButton}>{refreshing ? "Actualisation..." : "↻ Actualiser"}</button>
          <button type="button" onClick={() => void exportExcel()} disabled={exporting || filteredEleves.length === 0} style={styles.secondaryButton}>{exporting ? "Préparation..." : "⬇ Télécharger Excel"}</button>
          <button type="button" onClick={() => window.print()} style={styles.primaryButton}>🖨️ Imprimer</button>
        </div>
      </header>

      {error && <div style={styles.errorBox} className="no-print"><strong>Impossible de charger les données</strong><p style={styles.errorText}>{error}</p><button type="button" onClick={() => void loadData()} style={styles.retryButton}>Réessayer</button></div>}

      <section className="print-school-header">
        <div className="school-brand">
          <div className="school-name">{etablissement.nom || "Établissement scolaire"}</div>
          <div>{[etablissement.ville, etablissement.telephone, etablissement.email].filter(Boolean).join(" • ")}</div>
          {etablissement.responsable_nom && <div>{etablissement.responsable_fonction || "Responsable"} : {etablissement.responsable_nom}</div>}
        </div>
        <div className="document-meta"><strong>GESTION SCOLAIRE</strong><br />Édité le {new Date().toLocaleDateString("fr-FR")}</div>
        <h2>LISTE DES ÉLÈVES</h2>
        <p>Effectif affiché : <strong>{filteredEleves.length}</strong> élève(s)</p>
      </section>

      <section style={styles.statsGrid} className="stats-grid">
        <StatCard icon="👨‍🎓" label="Total élèves" value={String(stats.total)} description="Tous les élèves" />
        <StatCard icon="👦" label="Garçons" value={String(stats.masculin)} description="Élèves masculins" />
        <StatCard icon="👧" label="Filles" value={String(stats.feminin)} description="Élèves féminins" />
        <StatCard icon="✓" label="Actifs" value={String(stats.actifs)} description="Élèves actifs" />
        <StatCard icon="Ⅱ" label="Inactifs" value={String(stats.inactifs)} description="Élèves inactifs" />
      </section>

      <section style={styles.filterCard} className="no-print">
        <div style={styles.filterHeader}>
          <div><h2 style={styles.sectionTitle}>🔎 Rechercher un élève</h2><p style={styles.sectionDescription}>Utilisez les filtres pour trouver rapidement un élève.</p></div>
          <button type="button" onClick={resetFilters} style={styles.resetButton}>Réinitialiser</button>
        </div>
        <div style={styles.filtersGrid}>
          <div style={styles.field}><label style={styles.label}>Recherche</label><input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nom, prénom, matricule..." style={styles.input} /></div>
          <div style={styles.field}><label style={styles.label}>Classe</label><select value={classeFilter} onChange={e => setClasseFilter(e.target.value)} style={styles.select}><option value="TOUS">Toutes les classes</option>{allClasses.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
          <div style={styles.field}><label style={styles.label}>Sexe</label><select value={sexeFilter} onChange={e => setSexeFilter(e.target.value as FilterSexe)} style={styles.select}><option value="TOUS">Tous</option><option value="MASCULIN">Masculin</option><option value="FEMININ">Féminin</option></select></div>
          <div style={styles.field}><label style={styles.label}>Statut</label><select value={statutFilter} onChange={e => setStatutFilter(e.target.value as FilterStatut)} style={styles.select}><option value="TOUS">Tous les statuts</option><option value="ACTIF">Actifs</option><option value="INACTIF">Inactifs</option></select></div>
        </div>
        <div style={styles.resultBar}><span><strong>{filteredEleves.length}</strong> élève(s) affiché(s)</span>{(search || classeFilter !== "TOUS" || sexeFilter !== "TOUS" || statutFilter !== "TOUS") && <span style={styles.activeFilter}>Filtres actifs</span>}</div>
      </section>

      <section style={styles.tableCard} className="table-card">
        <div style={styles.tableHeader} className="no-print"><div><h2 style={styles.sectionTitle}>👨‍🎓 Liste des élèves</h2><p style={styles.sectionDescription}>{filteredEleves.length} résultat(s) sur {eleves.length}.</p></div></div>
        {filteredEleves.length === 0 ? <div style={styles.emptyState}><div style={styles.emptyIcon}>🔍</div><h3 style={styles.emptyTitle}>Aucun élève trouvé</h3><p style={styles.emptyText}>Aucun élève ne correspond aux critères sélectionnés.</p><button type="button" onClick={resetFilters} style={styles.primaryButton} className="no-print">Réinitialiser les filtres</button></div> :
          <div style={styles.tableWrapper} className="table-wrapper"><table style={styles.table}><thead><tr>{["N°", "Élève", "Matricule", "Sexe", "Classe", "Téléphone", "Statut"].map(label => <th key={label} style={styles.th}>{label}</th>)}<th style={styles.th} className="no-print">Action</th></tr></thead>
            <tbody>{filteredEleves.map((e, index) => <tr key={e.id} style={styles.tr}>
              <td style={styles.td}>{index + 1}</td>
              <td style={styles.td}><div style={styles.studentCell}><div style={styles.avatar}>{getInitials(e)}</div><div><div style={styles.studentName}>{getFullName(e) || "Nom non renseigné"}</div>{e.email && <div style={styles.studentEmail}>{e.email}</div>}</div></div></td>
              <td style={styles.td}>{e.matricule || "—"}</td><td style={styles.td}><SexeBadge sexe={e.sexe} /></td><td style={styles.td}>{e.classe}</td><td style={styles.td}>{e.telephone || "—"}</td><td style={styles.td}><StatusBadge statut={e.statut} /></td>
              <td style={styles.td} className="no-print"><button type="button" onClick={() => setSelectedEleve(e)} style={styles.detailsButton}>Détails</button></td>
            </tr>)}</tbody></table></div>}
      </section>

      <footer style={styles.footer}><span>JM GESTION — Gestion scolaire</span><span>Liste de {filteredEleves.length} élève(s) • {new Date().toLocaleDateString("fr-FR")}</span></footer>

      {selectedEleve && <DetailsModal eleve={selectedEleve} onClose={() => setSelectedEleve(null)} />}
    </div>
  )
}

function StatCard({ icon, label, value, description }: { icon: string; label: string; value: string; description: string }) {
  return <div style={styles.statCard}><div style={styles.statIcon}>{icon}</div><div><div style={styles.statLabel}>{label}</div><div style={styles.statValue}>{value}</div><div style={styles.statDescription}>{description}</div></div></div>
}
function SexeBadge({ sexe }: { sexe: string }) {
  const value = normalizeSexe(sexe)
  return <span style={{ ...styles.badge, ...(value === "MASCULIN" ? styles.maleBadge : styles.femaleBadge) }}>{value === "MASCULIN" ? "Masculin" : value === "FEMININ" ? "Féminin" : sexe}</span>
}
function StatusBadge({ statut }: { statut: string }) {
  const active = normalizeStatut(statut) === "ACTIF"
  return <span style={{ ...styles.badge, ...(active ? styles.activeBadge : styles.inactiveBadge) }}>{active ? "● Actif" : "● Inactif"}</span>
}
function DetailsModal({ eleve, onClose }: { eleve: Eleve; onClose: () => void }) {
  return <div style={styles.modalOverlay} className="no-print" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div style={styles.modal}><div style={styles.modalHeader}><div><div style={styles.modalEyebrow}>DOSSIER ÉLÈVE</div><h2 style={styles.modalTitle}>{getFullName(eleve) || "Élève"}</h2><div style={styles.modalSubtitle}>Matricule : {eleve.matricule || "Non renseigné"}</div></div><button type="button" onClick={onClose} style={styles.closeButton} aria-label="Fermer">×</button></div>
      <div style={styles.modalBody}><div style={styles.detailGrid}>
        <DetailItem label="Nom" value={eleve.nom} /><DetailItem label="Postnom" value={eleve.postnom} /><DetailItem label="Prénom" value={eleve.prenom} /><DetailItem label="Sexe" value={eleve.sexe} /><DetailItem label="Date de naissance" value={formatDate(eleve.dateNaissance)} /><DetailItem label="Lieu de naissance" value={eleve.lieuNaissance} /><DetailItem label="Classe" value={eleve.classe} /><DetailItem label="Statut" value={eleve.statut} /><DetailItem label="Matricule" value={eleve.matricule} /><DetailItem label="Téléphone" value={eleve.telephone} /><DetailItem label="E-mail" value={eleve.email} /><DetailItem label="Nationalité" value={eleve.nationalite} /><DetailItem label="Adresse" value={eleve.adresse} full /><DetailItem label="Responsable" value={eleve.responsable} /><DetailItem label="Téléphone responsable" value={eleve.telephoneResponsable} />
      </div></div><div style={styles.modalFooter}><button type="button" onClick={onClose} style={styles.secondaryButton}>Fermer</button></div></div>
  </div>
}
function DetailItem({ label, value, full = false }: { label: string; value: string; full?: boolean }) {
  return <div style={{ ...styles.detailItem, ...(full ? styles.detailItemFull : {}) }}><div style={styles.detailLabel}>{label}</div><div style={styles.detailValue}>{value || "Non renseigné"}</div></div>
}

const printStyles = `
@page { size: A4 landscape; margin: 12mm 10mm 14mm; }
.print-school-header { display:none; }
@media print {
  html, body { background:#fff !important; margin:0 !important; padding:0 !important; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
  .no-print { display:none !important; }
  .print-school-header { display:block !important; border-bottom:3px solid #8F1D1D; padding:0 0 10px; margin-bottom:12px; color:#222; }
  .print-school-header .school-brand { text-align:center; font-size:9px; line-height:1.5; }
  .print-school-header .school-name { color:#5F0F0F; font-size:16px; font-weight:800; text-transform:uppercase; }
  .print-school-header .document-meta { text-align:right; font-size:8px; margin-top:5px; }
  .print-school-header h2 { text-align:center; color:#5F0F0F; font-size:15px; margin:9px 0 3px; letter-spacing:1px; }
  .print-school-header p { text-align:center; font-size:9px; margin:0; }
  .screen-header { display:none !important; }
  .stats-grid { display:grid !important; grid-template-columns:repeat(5,1fr) !important; gap:5px !important; margin:0 0 10px !important; }
  .stats-grid > div { border:1px solid #ddd !important; border-radius:3px !important; padding:6px !important; box-shadow:none !important; }
  .stats-grid > div > div:first-child { display:none !important; }
  .stats-grid > div > div:last-child { font-size:8px !important; }
  .stats-grid > div > div:last-child > div:nth-child(2) { font-size:14px !important; }
  .table-card { border:0 !important; border-radius:0 !important; box-shadow:none !important; overflow:visible !important; }
  .table-wrapper { overflow:visible !important; }
  table { width:100% !important; min-width:0 !important; border-collapse:collapse !important; font-size:8px !important; }
  thead { display:table-header-group; }
  tfoot { display:table-footer-group; }
  tr { break-inside:avoid; page-break-inside:avoid; }
  th { background:#8F1D1D !important; color:#fff !important; font-size:8px !important; padding:6px 5px !important; border:1px solid #6b1717 !important; }
  td { font-size:8px !important; padding:5px !important; border:1px solid #ddd !important; color:#222 !important; }
  .table-card table tbody tr:nth-child(even) { background:#faf4f4 !important; }
  .studentCell { display:block !important; }
  .avatar { display:none !important; }
  .studentName { font-weight:700 !important; }
  .badge { background:transparent !important; color:#222 !important; padding:0 !important; }
  footer { display:flex !important; border-top:1px solid #aaa; margin-top:10px; padding-top:5px !important; color:#555 !important; font-size:8px !important; }
}
`

const styles: Record<string, CSSProperties> = {
  page: { minHeight: "100vh", background: "linear-gradient(180deg,#faf8f8 0%,#f1eeee 100%)", color: "#242020", padding: 26, boxSizing: "border-box", fontFamily: "Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 18, marginBottom: 22 },
  headerLeft: { display: "flex", alignItems: "flex-start", gap: 14 },
  backButton: { border: "1px solid #ddd0d0", background: "#fff", color: "#352929", borderRadius: 10, padding: "10px 13px", cursor: "pointer", fontWeight: 700 },
  eyebrow: { color: RED, fontSize: 11, fontWeight: 850, letterSpacing: 1.2, marginBottom: 5 },
  title: { margin: 0, fontSize: 28, lineHeight: 1.2, fontWeight: 850, color: "#211919" },
  subtitle: { margin: "7px 0 0", color: "#746767", fontSize: 13, lineHeight: 1.5 },
  headerActions: { display: "flex", gap: 9, flexWrap: "wrap" },
  primaryButton: { border: 0, background: `linear-gradient(135deg,#${RED},#${RED_DARK})`, color: "#fff", borderRadius: 10, padding: "11px 15px", cursor: "pointer", fontWeight: 800, fontSize: 13 },
  secondaryButton: { border: "1px solid #d9cccc", background: "#fff", color: "#3b3030", borderRadius: 10, padding: "10px 14px", cursor: "pointer", fontWeight: 750, fontSize: 13 },
  errorBox: { padding: 15, marginBottom: 18, borderRadius: 12, border: "1px solid #e8baba", background: "#fff5f5", color: "#8b1d1d" },
  errorText: { margin: "6px 0 10px", fontSize: 13 },
  retryButton: { border: "1px solid #e3baba", background: "#fff", color: RED, borderRadius: 8, padding: "7px 11px", cursor: "pointer", fontWeight: 700 },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", gap: 12, marginBottom: 18 },
  statCard: { background: "#fff", border: "1px solid #eadfdf", borderRadius: 14, padding: 14, display: "flex", gap: 11, alignItems: "center", boxShadow: "0 4px 14px rgba(65,20,20,.045)" },
  statIcon: { width: 40, height: 40, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: "#f7e9e9", color: RED, fontSize: 19, flexShrink: 0 },
  statLabel: { fontSize: 11, color: "#766767", fontWeight: 700 },
  statValue: { marginTop: 2, fontSize: 23, fontWeight: 850, color: RED_DARK },
  statDescription: { marginTop: 1, fontSize: 10, color: "#a08f8f" },
  filterCard: { background: "#fff", border: "1px solid #eadfdf", borderRadius: 15, padding: 18, marginBottom: 18, boxShadow: "0 4px 14px rgba(65,20,20,.04)" },
  filterHeader: { display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 15 },
  sectionTitle: { margin: 0, color: "#302323", fontSize: 17, fontWeight: 850 },
  sectionDescription: { margin: "5px 0 0", color: "#817171", fontSize: 12 },
  resetButton: { border: 0, background: "#f5eeee", color: RED_DARK, borderRadius: 8, padding: "8px 11px", cursor: "pointer", fontWeight: 750 },
  filtersGrid: { display: "grid", gridTemplateColumns: "minmax(220px,2fr) repeat(3,minmax(140px,1fr))", gap: 12 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 12, color: "#594949", fontWeight: 800 },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #ddcece", borderRadius: 9, padding: "10px 11px", outlineColor: RED, fontSize: 13, color: "#302323", background: "#fff" },
  select: { width: "100%", boxSizing: "border-box", border: "1px solid #ddcece", borderRadius: 9, padding: "10px 11px", outlineColor: RED, fontSize: 13, color: "#302323", background: "#fff" },
  resultBar: { display: "flex", justifyContent: "space-between", gap: 10, marginTop: 14, paddingTop: 12, borderTop: "1px solid #f0e8e8", color: "#766767", fontSize: 12 },
  activeFilter: { color: RED_DARK, background: "#f7e9e9", borderRadius: 20, padding: "4px 9px", fontWeight: 750, fontSize: 10 },
  tableCard: { background: "#fff", border: "1px solid #eadfdf", borderRadius: 15, overflow: "hidden", boxShadow: "0 4px 14px rgba(65,20,20,.04)" },
  tableHeader: { padding: "17px 19px", borderBottom: "1px solid #f0e8e8" },
  tableWrapper: { width: "100%", overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 900 },
  th: { textAlign: "left", padding: "12px 13px", background: "#f7eeee", color: RED_DARK, fontSize: 10, textTransform: "uppercase", letterSpacing: ".4px", fontWeight: 850, borderBottom: "1px solid #e7d6d6", whiteSpace: "nowrap" },
  tr: { borderBottom: "1px solid #f1eaea" },
  td: { padding: "11px 13px", color: "#453939", fontSize: 12, verticalAlign: "middle" },
  studentCell: { display: "flex", alignItems: "center", gap: 9 },
  avatar: { width: 35, height: 35, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "#f5e4e4", color: RED, fontSize: 11, fontWeight: 850, flexShrink: 0 },
  studentName: { fontWeight: 800, color: "#302323", fontSize: 12 },
  studentEmail: { marginTop: 2, fontSize: 10, color: "#9b8888" },
  badge: { display: "inline-flex", borderRadius: 20, padding: "4px 8px", fontSize: 10, fontWeight: 750, whiteSpace: "nowrap" },
  maleBadge: { background: "#f1eeee", color: "#574646" },
  femaleBadge: { background: "#f7e9e9", color: RED },
  activeBadge: { background: "#edf7ef", color: "#24683b" },
  inactiveBadge: { background: "#fbeeee", color: "#a12b2b" },
  detailsButton: { border: "1px solid #ddcece", background: "#fff", color: RED_DARK, borderRadius: 8, padding: "6px 9px", cursor: "pointer", fontSize: 11, fontWeight: 750 },
  emptyState: { padding: 55, textAlign: "center" },
  emptyIcon: { fontSize: 38, marginBottom: 8 },
  emptyTitle: { margin: 0, fontSize: 18, color: "#302323" },
  emptyText: { color: "#817171", fontSize: 12, margin: "8px 0 16px" },
  footer: { display: "flex", justifyContent: "space-between", gap: 12, padding: "16px 3px 4px", color: "#8f7d7d", fontSize: 10 },
  loadingContainer: { minHeight: "70vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" },
  loadingIcon: { width: 65, height: 65, borderRadius: 18, background: "#f7e9e9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, marginBottom: 16 },
  loadingTitle: { margin: 0, fontSize: 21, color: "#302323" },
  loadingText: { marginTop: 7, color: "#817171", fontSize: 12 },
  modalOverlay: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(30,12,12,.58)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 },
  modal: { width: "100%", maxWidth: 760, maxHeight: "90vh", overflowY: "auto", background: "#fff", borderRadius: 16, boxShadow: "0 24px 60px rgba(20,5,5,.25)" },
  modalHeader: { display: "flex", justifyContent: "space-between", gap: 12, padding: 19, borderBottom: "1px solid #f0e8e8" },
  modalEyebrow: { fontSize: 10, color: RED, letterSpacing: 1, fontWeight: 850 },
  modalTitle: { margin: "4px 0", fontSize: 19, color: "#302323" },
  modalSubtitle: { color: "#817171", fontSize: 11 },
  closeButton: { border: 0, background: "#f5eeee", color: RED_DARK, width: 34, height: 34, borderRadius: 9, cursor: "pointer", fontSize: 22 },
  modalBody: { padding: 19 },
  detailGrid: { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 },
  detailItem: { border: "1px solid #eee3e3", borderRadius: 10, padding: 11, background: "#fdfbfb" },
  detailItemFull: { gridColumn: "1 / -1" },
  detailLabel: { color: "#9b8888", fontSize: 9, textTransform: "uppercase", letterSpacing: ".4px", fontWeight: 800, marginBottom: 4 },
  detailValue: { color: "#403333", fontSize: 12, fontWeight: 700, overflowWrap: "anywhere" },
  modalFooter: { display: "flex", justifyContent: "flex-end", padding: "14px 19px", borderTop: "1px solid #f0e8e8" },
}
