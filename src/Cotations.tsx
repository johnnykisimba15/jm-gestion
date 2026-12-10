import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type CotationsProps = { establishmentId: string; onBack: () => void }
type Matiere = { id: string; nom: string; code: string | null }
type Classe = { id: string; nom: string; niveau: string | null; section: string | null }
type TypeEpreuve = { id: string; nom: string; code: string | null; description: string | null; coefficient: number; note_max: number; actif: boolean }
type Periode = { id: string; nom: string; annee_scolaire: string; date_debut: string | null; date_fin: string | null; ordre: number | null; actif: boolean }
type COTATION = {
  id: string; establishment_id: string; matiere_id: string; classe_id: string; type_epreuve_id: string; periode_id: string | null
  nom: string; code: string | null; annee_scolaire: string; bareme: number; coefficient: number; date_evaluation: string | null
  description: string | null; actif: boolean; created_at: string; updated_at: string | null
}
type FormData = {
  matiere_id: string; classe_id: string; type_epreuve_id: string; periode_id: string; nom: string; code: string
  annee_scolaire: string; bareme: string; coefficient: string; date_evaluation: string; description: string; actif: boolean
}
type Etablissement = { nom: string; ville: string | null; telephone: string | null; email: string | null; responsable_nom: string | null; responsable_fonction: string | null }
const emptyForm: FormData = { matiere_id: "", classe_id: "", type_epreuve_id: "", periode_id: "", nom: "", code: "", annee_scolaire: "", bareme: "20", coefficient: "1", date_evaluation: "", description: "", actif: true }

export default function Cotations({ establishmentId, onBack }: CotationsProps) {
  const [cotations, setCotations] = useState<COTATION[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [typesEpreuves, setTypesEpreuves] = useState<TypeEpreuve[]>([])
  const [periodes, setPeriodes] = useState<Periode[]>([])
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [search, setSearch] = useState("")
  const [filterMatiere, setFilterMatiere] = useState("toutes")
  const [filterClasse, setFilterClasse] = useState("toutes")
  const [filterType, setFilterType] = useState("tous")
  const [filterPeriode, setFilterPeriode] = useState("toutes")
  const [filterAnnee, setFilterAnnee] = useState("toutes")
  const [filterStatut, setFilterStatut] = useState("tous")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [details, setDetails] = useState<COTATION | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  async function loadData() {
    setLoading(true); setError("")
    try {
      const [cotationsResult, matieresResult, classesResult, typesResult, periodesResult, etablissementResult] = await Promise.all([
        supabase.from("cotations").select("*").eq("establishment_id", establishmentId).order("annee_scolaire", { ascending: false }).order("created_at", { ascending: false }),
        supabase.from("matieres").select("id, nom, code").eq("establishment_id", establishmentId).order("nom"),
        supabase.from("classes").select("id, nom, niveau, section").eq("establishment_id", establishmentId).order("nom"),
        supabase.from("types_epreuves").select("id, nom, code, description, coefficient, note_max, actif").eq("establishment_id", establishmentId).order("nom"),
        supabase.from("periodes").select("id, nom, annee_scolaire, date_debut, date_fin, ordre, actif").eq("establishment_id", establishmentId).order("date_debut", { ascending: true }),
        supabase.from("etablissements").select("nom, ville, telephone, email, responsable_nom, responsable_fonction").eq("id", establishmentId).maybeSingle(),
      ])
      const results = [cotationsResult, matieresResult, classesResult, typesResult, periodesResult, etablissementResult]
      const labels = ["cotations", "matieres", "classes", "types_epreuves", "periodes", "etablissements"]
      results.forEach((result, index) => { if (result.error) throw new Error(`Table ${labels[index]} : ${result.error.message}`) })
      setCotations((cotationsResult.data ?? []) as COTATION[])
      setMatieres((matieresResult.data ?? []) as Matiere[])
      setClasses((classesResult.data ?? []) as Classe[])
      setTypesEpreuves((typesResult.data ?? []) as TypeEpreuve[])
      setPeriodes((periodesResult.data ?? []) as Periode[])
      setEtablissement(etablissementResult.data as Etablissement | null)
    } catch (err) {
      console.error("Erreur chargement Cotations :", err)
      setError(err instanceof Error ? err.message : "Impossible de charger les données.")
    } finally { setLoading(false) }
  }
  useEffect(() => { void loadData() }, [establishmentId])

  const anneesScolaires = useMemo(() => {
    const values = new Set<string>()
    cotations.forEach(item => { if (item.annee_scolaire) values.add(item.annee_scolaire) })
    periodes.forEach(item => { if (item.annee_scolaire) values.add(item.annee_scolaire) })
    return Array.from(values).sort()
  }, [cotations, periodes])
  const stats = useMemo(() => {
    const total = cotations.length; const actifs = cotations.filter(item => item.actif).length
    return { total, actifs, inactifs: total - actifs, matieresUtilisees: new Set(cotations.map(item => item.matiere_id)).size, classesUtilisees: new Set(cotations.map(item => item.classe_id)).size,
      coefficientMoyen: total ? cotations.reduce((sum, item) => sum + Number(item.coefficient || 0), 0) / total : 0,
      baremeMoyen: total ? cotations.reduce((sum, item) => sum + Number(item.bareme || 0), 0) / total : 0 }
  }, [cotations])
  const getMatiereName = (id: string) => matieres.find(item => item.id === id)?.nom ?? "Matière inconnue"
  const getClasseName = (id: string) => classes.find(item => item.id === id)?.nom ?? "Classe inconnue"
  const getTypeName = (id: string) => typesEpreuves.find(item => item.id === id)?.nom ?? "Type d'épreuve inconnu"
  const getPeriodeName = (id: string | null) => !id ? "Aucune période" : periodes.find(item => item.id === id)?.nom ?? "Période inconnue"

  const filteredCotations = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cotations.filter(item => {
      const matiere = matieres.find(x => x.id === item.matiere_id); const classe = classes.find(x => x.id === item.classe_id)
      const type = typesEpreuves.find(x => x.id === item.type_epreuve_id); const periode = periodes.find(x => x.id === item.periode_id)
      const searchable = [item.nom, item.code ?? "", item.annee_scolaire, item.description ?? "", matiere?.nom ?? "", classe?.nom ?? "", type?.nom ?? "", type?.description ?? "", periode?.nom ?? ""].join(" ").toLowerCase()
      return (!q || searchable.includes(q)) && (filterMatiere === "toutes" || item.matiere_id === filterMatiere) &&
        (filterClasse === "toutes" || item.classe_id === filterClasse) && (filterType === "tous" || item.type_epreuve_id === filterType) &&
        (filterPeriode === "toutes" || item.periode_id === filterPeriode) && (filterAnnee === "toutes" || item.annee_scolaire === filterAnnee) &&
        (filterStatut === "tous" || (filterStatut === "actif" && item.actif) || (filterStatut === "inactif" && !item.actif))
    })
  }, [cotations, matieres, classes, typesEpreuves, periodes, search, filterMatiere, filterClasse, filterType, filterPeriode, filterAnnee, filterStatut])

  function openCreate() { setEditingId(null); setForm({ ...emptyForm }); setError(""); setMessage(""); setShowForm(true) }
  function openEdit(item: COTATION) {
    setEditingId(item.id); setForm({ matiere_id: item.matiere_id, classe_id: item.classe_id, type_epreuve_id: item.type_epreuve_id, periode_id: item.periode_id ?? "", nom: item.nom, code: item.code ?? "", annee_scolaire: item.annee_scolaire, bareme: String(item.bareme), coefficient: String(item.coefficient), date_evaluation: item.date_evaluation ?? "", description: item.description ?? "", actif: item.actif })
    setError(""); setMessage(""); setShowForm(true)
  }
  function closeForm() { if (saving) return; setShowForm(false); setEditingId(null); setForm({ ...emptyForm }) }
  function handleTypeChange(value: string) {
    const selected = typesEpreuves.find(item => item.id === value)
    setForm(current => selected ? { ...current, type_epreuve_id: value, coefficient: String(selected.coefficient ?? current.coefficient), bareme: String(selected.note_max ?? current.bareme) } : { ...current, type_epreuve_id: value })
  }
  function validateForm() {
    if (!form.matiere_id) { setError("Veuillez sélectionner une matière."); return false }
    if (!form.classe_id) { setError("Veuillez sélectionner une classe."); return false }
    if (!form.type_epreuve_id) { setError("Veuillez sélectionner un type d'épreuve."); return false }
    if (!form.annee_scolaire.trim()) { setError("Veuillez saisir l'année scolaire."); return false }
    if (!form.nom.trim()) { setError("Veuillez saisir le nom de la cotation."); return false }
    const bareme = Number(form.bareme); if (!Number.isFinite(bareme) || bareme <= 0) { setError("Le barème doit être supérieur à 0."); return false }
    const coefficient = Number(form.coefficient); if (!Number.isFinite(coefficient) || coefficient <= 0) { setError("Le coefficient doit être supérieur à 0."); return false }
    if (form.date_evaluation && !/^\d{4}-\d{2}-\d{2}$/.test(form.date_evaluation)) { setError("La date d'évaluation est invalide."); return false }
    return true
  }
  function hasDuplicate() { return cotations.some(item => !(editingId && item.id === editingId) && item.matiere_id === form.matiere_id && item.classe_id === form.classe_id && item.type_epreuve_id === form.type_epreuve_id && item.periode_id === (form.periode_id || null) && item.annee_scolaire === form.annee_scolaire.trim() && item.nom.trim().toLowerCase() === form.nom.trim().toLowerCase()) }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("")
    if (!establishmentId?.trim()) { setError("Enregistrement impossible : l'établissement n'est pas identifié."); return }
    if (!validateForm()) return
    if (hasDuplicate()) { setError("Cette cotation existe déjà pour cette matière, cette classe, cette épreuve, cette période et cette année."); return }
    setSaving(true)
    try {
      const payload = { establishment_id: establishmentId, matiere_id: form.matiere_id, classe_id: form.classe_id, type_epreuve_id: form.type_epreuve_id, periode_id: form.periode_id || null, nom: form.nom.trim(), code: form.code.trim() || null, annee_scolaire: form.annee_scolaire.trim(), bareme: Number(form.bareme), coefficient: Number(form.coefficient), date_evaluation: form.date_evaluation || null, description: form.description.trim() || null, actif: form.actif, updated_at: new Date().toISOString() }
      if (editingId) { const { error: updateError } = await supabase.from("cotations").update(payload).eq("id", editingId).eq("establishment_id", establishmentId); if (updateError) throw updateError; setMessage("Cotation modifiée avec succès.") }
      else { const { error: insertError } = await supabase.from("cotations").insert(payload); if (insertError) throw insertError; setMessage("Cotation créée avec succès.") }
      await loadData(); closeForm()
    } catch (err) {
      console.error("Erreur enregistrement cotation :", err)
      const e = err as { message?: string; code?: string; details?: string; hint?: string }
      setError([e.message || "Impossible d'enregistrer la cotation.", e.code ? `Code : ${e.code}` : "", e.details ? `Détails : ${e.details}` : "", e.hint ? `Indication : ${e.hint}` : ""].filter(Boolean).join(" | "))
    } finally { setSaving(false) }
  }
  async function handleDelete(item: COTATION) {
    if (!window.confirm(`Voulez-vous supprimer la cotation « ${item.nom} » ?`)) return
    setError(""); setMessage("")
    try { const { error: deleteError } = await supabase.from("cotations").delete().eq("id", item.id).eq("establishment_id", establishmentId); if (deleteError) throw deleteError; setCotations(current => current.filter(element => element.id !== item.id)); setMessage("Cotation supprimée avec succès.") }
    catch (err) { console.error(err); setError(err instanceof Error ? err.message : "Impossible de supprimer la cotation.") }
  }
  async function toggleActive(item: COTATION) {
    setError(""); setMessage("")
    try { const actif = !item.actif; const { error: updateError } = await supabase.from("cotations").update({ actif, updated_at: new Date().toISOString() }).eq("id", item.id).eq("establishment_id", establishmentId); if (updateError) throw updateError; setCotations(current => current.map(element => element.id === item.id ? { ...element, actif } : element)); setMessage(actif ? "Cotation activée." : "Cotation désactivée.") }
    catch (err) { console.error(err); setError(err instanceof Error ? err.message : "Impossible de modifier le statut.") }
  }

  async function telechargerExcel() {
    if (!filteredCotations.length) { setError("Aucune cotation à exporter avec les filtres actuels."); return }
    setExporting(true); setError("")
    try {
      const workbook = new ExcelJS.Workbook(); workbook.creator = "JM Gestion"; workbook.subject = "Liste des cotations scolaires"; workbook.created = new Date()
      const sheet = workbook.addWorksheet("Cotations", { views: [{ state: "frozen", ySplit: 6 }], pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } })
      sheet.mergeCells("A1:L1"); sheet.getCell("A1").value = etablissement?.nom || "ÉTABLISSEMENT SCOLAIRE"; sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } }; sheet.getCell("A1").alignment = { horizontal: "center" }; sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }; sheet.getRow(1).height = 28
      sheet.mergeCells("A2:L2"); sheet.getCell("A2").value = [etablissement?.ville, etablissement?.telephone ? `Tél. ${etablissement.telephone}` : "", etablissement?.email || ""].filter(Boolean).join(" | ") || "Document administratif scolaire"; sheet.getCell("A2").alignment = { horizontal: "center" }; sheet.getCell("A2").font = { italic: true, color: { argb: "FF555555" }, size: 10 }
      sheet.mergeCells("A4:L4"); sheet.getCell("A4").value = "LISTE DES COTATIONS / ÉVALUATIONS"; sheet.getCell("A4").font = { bold: true, size: 14, color: { argb: "FF8F1D1D" } }; sheet.getCell("A4").alignment = { horizontal: "center" }; sheet.getRow(4).height = 24
      sheet.mergeCells("A5:L5"); sheet.getCell("A5").value = `Édité le ${new Date().toLocaleDateString("fr-FR")} • ${filteredCotations.length} cotation(s)`; sheet.getCell("A5").alignment = { horizontal: "center" }; sheet.getCell("A5").font = { italic: true, size: 9, color: { argb: "FF666666" } }
      const headers = ["N°", "Cotation", "Code", "Matière", "Classe", "Type d'épreuve", "Période", "Barème", "Coeff.", "Année scolaire", "Date", "Statut"]
      const headerRow = sheet.getRow(6); headerRow.values = headers; headerRow.height = 25
      headerRow.eachCell(cell => { cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F0F0F" } }; cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; cell.border = { top: { style: "thin", color: { argb: "FF8F1D1D" } }, bottom: { style: "thin", color: { argb: "FF8F1D1D" } }, left: { style: "thin", color: { argb: "FFD8D8D8" } }, right: { style: "thin", color: { argb: "FFD8D8D8" } } } })
      filteredCotations.forEach((item, index) => {
        const row = sheet.addRow([index + 1, item.nom, item.code || "—", getMatiereName(item.matiere_id), getClasseName(item.classe_id), getTypeName(item.type_epreuve_id), getPeriodeName(item.periode_id), Number(item.bareme), Number(item.coefficient), item.annee_scolaire, item.date_evaluation || "—", item.actif ? "Active" : "Inactive"])
        row.height = 22; row.eachCell(cell => { cell.font = { size: 9, color: { argb: "FF202020" } }; cell.alignment = { vertical: "middle", wrapText: true }; cell.border = { bottom: { style: "hair", color: { argb: "FFD9D9D9" } }, left: { style: "hair", color: { argb: "FFE5E5E5" } }, right: { style: "hair", color: { argb: "FFE5E5E5" } } } })
        if (index % 2 === 1) row.eachCell(cell => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7F7" } } })
        row.getCell(1).alignment = { horizontal: "center", vertical: "middle" }; row.getCell(8).numFmt = "0.##"; row.getCell(9).numFmt = "0.##"
        row.getCell(12).font = { bold: true, color: { argb: item.actif ? "FF166534" : "FF777777" } }
      })
      const widths = [7, 24, 12, 20, 17, 20, 17, 10, 9, 15, 14, 12]; widths.forEach((width, i) => { sheet.getColumn(i + 1).width = width })
      const totalRow = sheet.addRow([]); totalRow.getCell(1).value = "TOTAL"; totalRow.getCell(2).value = `${filteredCotations.length} cotation(s)`; totalRow.getCell(1).font = { bold: true, color: { argb: "FF8F1D1D" } }; totalRow.getCell(2).font = { bold: true }
      sheet.autoFilter = { from: "A6", to: "L6" }; sheet.pageSetup.printArea = `A1:L${sheet.rowCount}`; sheet.headerFooter.oddFooter = "&LJM Gestion&CPage &P sur &N&RDocument scolaire"
      const buffer = await workbook.xlsx.writeBuffer(); const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `Cotations_${new Date().toISOString().slice(0, 10)}.xlsx`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url)
      setMessage("Le fichier Excel des cotations a été téléchargé.")
    } catch (err) { console.error("Erreur export Excel :", err); setError(err instanceof Error ? err.message : "Impossible de générer le fichier Excel.") }
    finally { setExporting(false) }
  }
  function imprimer() { window.print() }

  return <div style={styles.page}>
    <header style={styles.header} className="cotations-no-print">
      <div style={styles.headerLeft}><button type="button" onClick={onBack} style={styles.secondaryButton}>← Retour</button><div><h1 style={styles.title}>🎯 Cotations</h1><p style={styles.subtitle}>Configurez les évaluations et leurs paramètres de notation.</p></div></div>
      <div style={styles.headerActions}><button type="button" onClick={() => void loadData()} style={styles.secondaryButton}>↻ Actualiser</button><button type="button" onClick={imprimer} style={styles.printButton}>▣ Imprimer</button><button type="button" onClick={() => void telechargerExcel()} disabled={exporting} style={styles.downloadButton}>{exporting ? "Préparation..." : "↓ Télécharger Excel"}</button><button type="button" onClick={openCreate} style={styles.primaryButton}>+ Nouvelle cotation</button></div>
    </header>
    <section className="cotations-print-heading"><div style={styles.printSchool}>{etablissement?.nom || "ÉTABLISSEMENT SCOLAIRE"}</div><div style={styles.printContact}>{[etablissement?.ville, etablissement?.telephone ? `Tél. ${etablissement.telephone}` : "", etablissement?.email || ""].filter(Boolean).join(" • ")}</div><h2 style={styles.printTitle}>LISTE DES COTATIONS / ÉVALUATIONS</h2><div style={styles.printMeta}>Date d'impression : {new Date().toLocaleDateString("fr-FR")} — {filteredCotations.length} cotation(s)</div></section>
    {message && <div style={styles.successMessage} className="cotations-no-print">✓ {message}</div>}{error && <div style={styles.errorMessage} className="cotations-no-print">⚠️ {error}</div>}
    <section style={styles.statsGrid} className="cotations-no-print"><StatCard icon="🎯" label="Total cotations" value={String(stats.total)} /><StatCard icon="🟢" label="Actives" value={String(stats.actifs)} /><StatCard icon="⚪" label="Inactives" value={String(stats.inactifs)} /><StatCard icon="📚" label="Matières" value={String(stats.matieresUtilisees)} /><StatCard icon="🏫" label="Classes" value={String(stats.classesUtilisees)} /><StatCard icon="✖️" label="Coeff. moyen" value={formatNumber(stats.coefficientMoyen)} /><StatCard icon="📊" label="Barème moyen" value={formatNumber(stats.baremeMoyen)} /></section>
    <section style={styles.filterCard} className="cotations-filters cotations-no-print">
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher une cotation..." style={styles.input} />
      <select value={filterMatiere} onChange={e => setFilterMatiere(e.target.value)} style={styles.select}><option value="toutes">Toutes les matières</option>{matieres.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
      <select value={filterClasse} onChange={e => setFilterClasse(e.target.value)} style={styles.select}><option value="toutes">Toutes les classes</option>{classes.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
      <select value={filterType} onChange={e => setFilterType(e.target.value)} style={styles.select}><option value="tous">Tous les types</option>{typesEpreuves.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
      <select value={filterPeriode} onChange={e => setFilterPeriode(e.target.value)} style={styles.select}><option value="toutes">Toutes les périodes</option>{periodes.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
      <select value={filterAnnee} onChange={e => setFilterAnnee(e.target.value)} style={styles.select}><option value="toutes">Toutes les années</option>{anneesScolaires.map(x => <option key={x} value={x}>{x}</option>)}</select>
      <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)} style={styles.select}><option value="tous">Tous les statuts</option><option value="actif">Actives</option><option value="inactif">Inactives</option></select>
      <button type="button" onClick={() => { setSearch(""); setFilterMatiere("toutes"); setFilterClasse("toutes"); setFilterType("tous"); setFilterPeriode("toutes"); setFilterAnnee("toutes"); setFilterStatut("tous") }} style={styles.secondaryButton}>Réinitialiser</button>
    </section>
    <section style={styles.tableCard} className="cotations-table-card"><div style={styles.tableHeader}><div><h2 style={styles.tableTitle}>Liste des cotations</h2><p style={styles.tableSubtitle}>{filteredCotations.length} élément{filteredCotations.length > 1 ? "s" : ""}</p></div></div>
      {loading ? <div style={styles.loading}>Chargement des cotations...</div> : filteredCotations.length === 0 ? <div style={styles.empty}><div style={styles.emptyIcon}>🎯</div><h3>Aucune cotation</h3><p>Commencez par créer une nouvelle cotation.</p><button type="button" onClick={openCreate} style={styles.primaryButton} className="cotations-no-print">+ Nouvelle cotation</button></div> :
      <div style={styles.tableWrapper}><table style={styles.table}><thead><tr>{["N°", "Cotation", "Matière", "Classe", "Épreuve", "Période", "Barème", "Coeff.", "Année", "Date", "Statut", "Actions"].map(label => <th key={label} style={styles.th}>{label}</th>)}</tr></thead><tbody>{filteredCotations.map((item, index) => <tr key={item.id}><td style={styles.td}>{index + 1}</td><td style={styles.td}><strong>{item.nom}</strong>{item.code && <div style={styles.codeText}>{item.code}</div>}</td><td style={styles.td}>{getMatiereName(item.matiere_id)}</td><td style={styles.td}>{getClasseName(item.classe_id)}</td><td style={styles.td}>{getTypeName(item.type_epreuve_id)}</td><td style={styles.td}>{getPeriodeName(item.periode_id)}</td><td style={styles.td}>/ {formatNumber(Number(item.bareme))}</td><td style={styles.td}>× {formatNumber(Number(item.coefficient))}</td><td style={styles.td}>{item.annee_scolaire}</td><td style={styles.td}>{item.date_evaluation || "—"}</td><td style={styles.td}><span style={item.actif ? styles.activeBadge : styles.inactiveBadge}>{item.actif ? "Active" : "Inactive"}</span></td><td style={styles.td} className="cotations-no-print"><div style={styles.actionGroup}><button type="button" onClick={() => setDetails(item)} style={styles.smallButton} title="Détails">👁️</button><button type="button" onClick={() => openEdit(item)} style={styles.smallButton} title="Modifier">✏️</button><button type="button" onClick={() => void toggleActive(item)} style={styles.smallButton} title={item.actif ? "Désactiver" : "Activer"}>{item.actif ? "⏸️" : "▶️"}</button><button type="button" onClick={() => void handleDelete(item)} style={styles.deleteButton} title="Supprimer">🗑️</button></div></td></tr>)}</tbody></table></div>}
      <div className="cotations-print-signatures"><div>Fait à {etablissement?.ville || "................................"}, le ....../....../............</div><div style={styles.signatureGrid} className="signature-grid"><div>Le titulaire / Enseignant<br /><br /><br />________________________</div><div>La Direction<br /><br /><br />________________________</div></div></div>
    </section>

    {showForm && <div style={styles.overlay} className="cotations-no-print"><div style={styles.modal}><div style={styles.modalHeader}><div><h2 style={styles.modalTitle}>{editingId ? "Modifier la cotation" : "Nouvelle cotation"}</h2><p style={styles.subtitle}>Définissez les paramètres de cette évaluation.</p></div><button type="button" onClick={closeForm} style={styles.closeButton}>×</button></div>
      <form onSubmit={event => void handleSubmit(event)}><div style={styles.modalBody}>
        <div style={styles.formGroup}><label style={styles.label}>Matière *</label><select value={form.matiere_id} onChange={e => setForm(c => ({ ...c, matiere_id: e.target.value }))} style={styles.input} required><option value="">Sélectionner une matière</option>{matieres.map(x => <option key={x.id} value={x.id}>{x.nom}{x.code ? ` (${x.code})` : ""}</option>)}</select></div>
        <div style={styles.formGrid}><div style={styles.formGroup}><label style={styles.label}>Classe *</label><select value={form.classe_id} onChange={e => setForm(c => ({ ...c, classe_id: e.target.value }))} style={styles.input} required><option value="">Sélectionner une classe</option>{classes.map(x => <option key={x.id} value={x.id}>{x.nom}{x.niveau ? ` — ${x.niveau}` : ""}</option>)}</select></div><div style={styles.formGroup}><label style={styles.label}>Type d'épreuve *</label><select value={form.type_epreuve_id} onChange={e => handleTypeChange(e.target.value)} style={styles.input} required><option value="">Sélectionner une épreuve</option>{typesEpreuves.map(x => <option key={x.id} value={x.id}>{x.nom}{x.code ? ` (${x.code})` : ""}</option>)}</select></div></div>
        <div style={styles.formGrid}><div style={styles.formGroup}><label style={styles.label}>Période scolaire</label><select value={form.periode_id} onChange={e => setForm(c => ({ ...c, periode_id: e.target.value }))} style={styles.input}><option value="">Aucune période</option>{periodes.filter(x => !form.annee_scolaire || x.annee_scolaire === form.annee_scolaire).map(x => <option key={x.id} value={x.id}>{x.nom} — {x.annee_scolaire}</option>)}</select></div><div style={styles.formGroup}><label style={styles.label}>Année scolaire *</label><input value={form.annee_scolaire} onChange={e => setForm(c => ({ ...c, annee_scolaire: e.target.value }))} placeholder="Ex. 2026-2027" style={styles.input} required /></div></div>
        <div style={styles.formGrid}><div style={styles.formGroup}><label style={styles.label}>Nom de la cotation *</label><input value={form.nom} onChange={e => setForm(c => ({ ...c, nom: e.target.value }))} placeholder="Ex. Interrogation 1" style={styles.input} required /></div><div style={styles.formGroup}><label style={styles.label}>Code</label><input value={form.code} onChange={e => setForm(c => ({ ...c, code: e.target.value.toUpperCase() }))} placeholder="Ex. INT1" style={styles.input} /></div></div>
        <div style={styles.formGrid}><div style={styles.formGroup}><label style={styles.label}>Barème *</label><input type="number" min="0.01" step="0.01" value={form.bareme} onChange={e => setForm(c => ({ ...c, bareme: e.target.value }))} style={styles.input} required /><small style={styles.helperText}>Exemple : 10, 20 ou 100</small></div><div style={styles.formGroup}><label style={styles.label}>Coefficient *</label><input type="number" min="0.01" step="0.01" value={form.coefficient} onChange={e => setForm(c => ({ ...c, coefficient: e.target.value }))} style={styles.input} required /></div></div>
        <div style={styles.formGroup}><label style={styles.label}>Date de l'évaluation</label><input type="date" value={form.date_evaluation} onChange={e => setForm(c => ({ ...c, date_evaluation: e.target.value }))} style={styles.input} /></div>
        <div style={styles.formGroup}><label style={styles.label}>Description</label><textarea value={form.description} onChange={e => setForm(c => ({ ...c, description: e.target.value }))} rows={4} placeholder="Description ou remarque..." style={styles.textarea} /></div>
        <label style={styles.checkboxRow}><input type="checkbox" checked={form.actif} onChange={e => setForm(c => ({ ...c, actif: e.target.checked }))} /><span>Cotation active</span></label>
      </div><div style={styles.modalFooter}><button type="button" onClick={closeForm} disabled={saving} style={styles.secondaryButton}>Annuler</button><button type="submit" disabled={saving} style={styles.primaryButton}>{saving ? "Enregistrement..." : editingId ? "Enregistrer les modifications" : "Créer la cotation"}</button></div></form></div></div>}
    {details && <div style={styles.overlay} onClick={() => setDetails(null)} className="cotations-no-print"><div style={styles.detailModal} onClick={e => e.stopPropagation()}><div style={styles.modalHeader}><div><h2 style={styles.modalTitle}>🎯 {details.nom}</h2><p style={styles.subtitle}>Détails de la cotation</p></div><button type="button" onClick={() => setDetails(null)} style={styles.closeButton}>×</button></div><div style={styles.detailBody}><div style={styles.detailGrid}><DetailItem label="Nom" value={details.nom} /><DetailItem label="Code" value={details.code ?? "—"} /><DetailItem label="Matière" value={getMatiereName(details.matiere_id)} /><DetailItem label="Classe" value={getClasseName(details.classe_id)} /><DetailItem label="Type d'épreuve" value={getTypeName(details.type_epreuve_id)} /><DetailItem label="Période" value={getPeriodeName(details.periode_id)} /><DetailItem label="Barème" value={`/${formatNumber(Number(details.bareme))}`} /><DetailItem label="Coefficient" value={`× ${formatNumber(Number(details.coefficient))}`} /><DetailItem label="Année scolaire" value={details.annee_scolaire} /><DetailItem label="Date" value={details.date_evaluation ?? "Non définie"} /><DetailItem label="Statut" value={details.actif ? "Active" : "Inactive"} /></div>{details.description && <div style={styles.descriptionBox}><h3>Description</h3><p>{details.description}</p></div>}</div><div style={styles.modalFooter}><button type="button" onClick={() => setDetails(null)} style={styles.secondaryButton}>Fermer</button><button type="button" onClick={() => { setDetails(null); openEdit(details) }} style={styles.primaryButton}>✏️ Modifier</button></div></div></div>}
    <style>{`
      .cotations-print-heading,.cotations-print-signatures{display:none}
      @media print {
        @page { size: A4 landscape; margin: 12mm 10mm 14mm; }
        html,body,#root { background:#fff !important; margin:0 !important; padding:0 !important; }
        body { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .cotations-no-print,.cotations-filters { display:none !important; }
        .cotations-print-heading { display:block !important; text-align:center; margin:0 0 16px; color:#171717; }
        .cotations-print-signatures { display:block !important; margin-top:24px; font-size:10pt; page-break-inside:avoid; }
        .cotations-table-card { border:0 !important; box-shadow:none !important; overflow:visible !important; }
        .cotations-table-card > div:first-child { display:none !important; }
        .cotations-table-card > div { overflow:visible !important; }
        table { width:100% !important; min-width:0 !important; border-collapse:collapse !important; font-size:8.5pt !important; }
        thead { display:table-header-group !important; }
        tr { page-break-inside:avoid !important; break-inside:avoid !important; }
        th { background:#8F1D1D !important; color:#fff !important; border:1px solid #777 !important; padding:7px 5px !important; font-size:8pt !important; }
        td { border:1px solid #aaa !important; padding:6px 5px !important; color:#111 !important; font-size:8pt !important; }
        .cotations-table-card table th:last-child,.cotations-table-card table td:last-child { display:none !important; }
        .cotations-print-signatures .signature-grid { display:flex; justify-content:space-between; gap:30px; margin-top:16px; }
      }
      @media (max-width:750px) { .cotations-filters { grid-template-columns:1fr !important; } }
    `}</style>
  </div>
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: string }) { return <div style={styles.statCard}><div style={styles.statIcon}>{icon}</div><div><div style={styles.statLabel}>{label}</div><div style={styles.statValue}>{value}</div></div></div> }
function DetailItem({ label, value }: { label: string; value: string }) { return <div style={styles.detailItem}><div style={styles.detailLabel}>{label}</div><div style={styles.detailValue}>{value}</div></div> }
function formatNumber(value: number): string { return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value) }

const styles: Record<string, CSSProperties> = {
  page: { minHeight: "100vh", background: "#f7f8fa", padding: "24px", color: "#172033", fontFamily: "Inter, system-ui, sans-serif", boxSizing: "border-box" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "20px", marginBottom: "24px", flexWrap: "wrap" }, headerLeft: { display: "flex", alignItems: "center", gap: "16px" }, headerActions: { display: "flex", gap: "9px", flexWrap: "wrap" },
  title: { margin: 0, fontSize: "28px", fontWeight: 800 }, subtitle: { margin: "5px 0 0", color: "#64748b", fontSize: "14px" },
  primaryButton: { border: "none", background: "linear-gradient(135deg, #8F1D1D, #5F0F0F)", color: "#fff", padding: "11px 16px", borderRadius: "10px", cursor: "pointer", fontWeight: 700 },
  printButton: { border: "1px solid #8F1D1D", background: "#fff", color: "#8F1D1D", padding: "10px 14px", borderRadius: "10px", cursor: "pointer", fontWeight: 700 },
  downloadButton: { border: "none", background: "#166534", color: "#fff", padding: "10px 14px", borderRadius: "10px", cursor: "pointer", fontWeight: 700 },
  secondaryButton: { border: "1px solid #dbe3ef", background: "#fff", color: "#334155", padding: "10px 14px", borderRadius: "10px", cursor: "pointer", fontWeight: 600 },
  successMessage: { background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#047857", padding: "13px 16px", borderRadius: "10px", marginBottom: "18px", fontWeight: 600 }, errorMessage: { background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "13px 16px", borderRadius: "10px", marginBottom: "18px", fontWeight: 600 },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "14px", marginBottom: "20px" }, statCard: { background: "#fff", border: "1px solid #e6ebf2", borderRadius: "14px", padding: "17px", display: "flex", alignItems: "center", gap: "13px" }, statIcon: { width: "44px", height: "44px", borderRadius: "11px", background: "#F4E2E2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px" }, statLabel: { color: "#64748b", fontSize: "12px", marginBottom: "3px" }, statValue: { fontSize: "21px", fontWeight: 800 },
  filterCard: { background: "#fff", border: "1px solid #e6ebf2", borderRadius: "14px", padding: "16px", marginBottom: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px", alignItems: "center" }, input: { width: "100%", boxSizing: "border-box", border: "1px solid #dbe3ef", borderRadius: "10px", padding: "11px 12px", fontSize: "14px", outline: "none", background: "#fff", color: "#172033" }, select: { width: "100%", border: "1px solid #dbe3ef", borderRadius: "10px", padding: "11px 12px", background: "#fff", color: "#334155" },
  tableCard: { background: "#fff", border: "1px solid #e6ebf2", borderRadius: "14px", overflow: "hidden" }, tableHeader: { padding: "18px 20px", borderBottom: "1px solid #edf1f6" }, tableTitle: { margin: 0, fontSize: "18px", fontWeight: 800 }, tableSubtitle: { margin: "4px 0 0", color: "#64748b", fontSize: "13px" }, tableWrapper: { overflowX: "auto" }, table: { width: "100%", borderCollapse: "collapse", minWidth: "1100px" }, th: { textAlign: "left", padding: "13px 12px", background: "#5F0F0F", color: "#fff", fontSize: "11px", fontWeight: 800, textTransform: "uppercase", borderBottom: "1px solid #e5e7eb", whiteSpace: "nowrap" }, td: { padding: "12px", borderBottom: "1px solid #edf1f6", fontSize: "13px", verticalAlign: "middle" }, codeText: { color: "#64748b", fontSize: "11px", marginTop: "3px" },
  loading: { minHeight: "280px", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }, empty: { minHeight: "280px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#64748b", padding: "30px" }, emptyIcon: { fontSize: "44px", marginBottom: "10px" }, activeBadge: { display: "inline-flex", padding: "6px 9px", borderRadius: "999px", background: "#dcfce7", color: "#166534", fontSize: "12px", fontWeight: 700 }, inactiveBadge: { display: "inline-flex", padding: "6px 9px", borderRadius: "999px", background: "#f1f5f9", color: "#64748b", fontSize: "12px", fontWeight: 700 }, actionGroup: { display: "flex", gap: "6px", flexWrap: "wrap" }, smallButton: { width: "34px", height: "34px", border: "1px solid #dbe3ef", borderRadius: "8px", background: "#fff", cursor: "pointer" }, deleteButton: { width: "34px", height: "34px", border: "1px solid #fecaca", borderRadius: "8px", background: "#fff", color: "#dc2626", cursor: "pointer" },
  overlay: { position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.58)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", zIndex: 1000 }, modal: { width: "min(800px, 100%)", maxHeight: "92vh", overflowY: "auto", background: "#fff", borderRadius: "18px" }, detailModal: { width: "min(760px, 100%)", maxHeight: "92vh", overflowY: "auto", background: "#fff", borderRadius: "18px" }, modalHeader: { padding: "20px 22px", borderBottom: "1px solid #edf1f6", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "15px" }, modalTitle: { margin: 0, fontSize: "21px", fontWeight: 800 }, closeButton: { width: "36px", height: "36px", border: "none", borderRadius: "9px", background: "#f1f5f9", color: "#334155", fontSize: "24px", cursor: "pointer" }, modalBody: { padding: "22px" }, formGroup: { marginBottom: "17px" }, formGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" }, label: { display: "block", marginBottom: "7px", fontSize: "13px", fontWeight: 700, color: "#334155" }, textarea: { width: "100%", boxSizing: "border-box", border: "1px solid #dbe3ef", borderRadius: "10px", padding: "11px 12px", fontSize: "14px", resize: "vertical", fontFamily: "inherit" }, helperText: { display: "block", marginTop: "5px", color: "#64748b", fontSize: "12px" }, checkboxRow: { display: "flex", alignItems: "center", gap: "9px", color: "#334155", fontWeight: 600, fontSize: "14px", cursor: "pointer" }, modalFooter: { padding: "16px 22px", borderTop: "1px solid #edf1f6", display: "flex", justifyContent: "flex-end", gap: "10px", flexWrap: "wrap" }, detailBody: { padding: "22px" }, detailGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }, detailItem: { padding: "14px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px" }, detailLabel: { color: "#64748b", fontSize: "12px", marginBottom: "5px" }, detailValue: { color: "#172033", fontWeight: 700 }, descriptionBox: { marginTop: "16px", padding: "15px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px" },
  printSchool: { fontSize: "17pt", fontWeight: 800, color: "#8F1D1D", textTransform: "uppercase" }, printContact: { fontSize: "9pt", marginTop: "3px" }, printTitle: { fontSize: "13pt", margin: "13px 0 5px", letterSpacing: "0.5px" }, printMeta: { fontSize: "9pt", color: "#444" }, signatureGrid: { display: "flex", justifyContent: "space-between", gap: "30px", marginTop: "20px", textAlign: "center" },
}
