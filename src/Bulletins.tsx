import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type BulletinsProps = { establishmentId: string; onBack: () => void }
type Classe = { id: string; nom: string; niveau: string | null; section: string | null; annee_scolaire: string | null }
type Eleve = { id: string; nom: string; postnom: string | null; prenom: string | null; matricule: string | null; sexe: string | null; date_naissance: string | null; lieu_naissance: string | null; classe_id: string | null }
type Matiere = { id: string; nom: string; code: string | null; coefficient: number | null }
type BaremeScolaire = { id: string; establishment_id: string; classe_id: string; annee_scolaire: string; nom: string; actif: boolean }
type BaremeMatiere = { id: string; establishment_id: string; bareme_id: string; matiere_id: string; coefficient: number; actif: boolean }
type BaremeEpreuve = { id: string; establishment_id: string; bareme_matiere_id: string; nom: string; code: string | null; semestre: number; note_max: number; ordre: number; actif: boolean }
type Note = { id: string; establishment_id: string; eleve_id: string; matiere_id: string; classe_id: string; periode: string | null; note: number; note_max: number; coefficient: number | null; observation: string | null; bareme_epreuve_id: string | null; created_at: string }
type Etablissement = { id: string; nom: string; ville: string | null; telephone: string | null; responsable_nom: string | null; responsable_fonction: string | null; email: string | null }
type BulletinRow = { matiere: Matiere; obtenu: number; maximum: number; pourcentage: number; coefficient: number; pointsPonderes: number; observations: string[]; epreuves: { nom: string; obtenu: number; maximum: number }[] }

const RED = "#8F1D1D"
const DARK_RED = "#5F0F0F"
const BLACK = "#111111"
const WHITE = "#FFFFFF"
const GRAY = "#666666"
const BORDER = "#D9D9D9"
const fmt = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0)
const formatDate = (value: string | null | undefined) => {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR").format(date)
}
const fullName = (eleve?: Eleve) => eleve ? [eleve.nom, eleve.postnom, eleve.prenom].filter(Boolean).join(" ") : "Élève inconnu"
const percentage = (obtained: number, maximum: number) => maximum > 0 ? (obtained / maximum) * 100 : 0
function mentionFromPercentage(value: number) {
  if (value >= 80) return "Très bien"
  if (value >= 70) return "Bien"
  if (value >= 60) return "Assez bien"
  if (value >= 50) return "Satisfaisant"
  return "Insuffisant"
}
function decisionFromPercentage(value: number) {
  return value >= 50 ? "Résultats satisfaisants." : "L'élève doit être soumis aux dispositions prévues par l'établissement."
}

export default function Bulletins({ establishmentId, onBack }: BulletinsProps) {
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null)
  const [classes, setClasses] = useState<Classe[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [baremes, setBaremes] = useState<BaremeScolaire[]>([])
  const [baremesMatieres, setBaremesMatieres] = useState<BaremeMatiere[]>([])
  const [baremesEpreuves, setBaremesEpreuves] = useState<BaremeEpreuve[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [classeId, setClasseId] = useState("")
  const [eleveId, setEleveId] = useState("")
  const [semestre, setSemestre] = useState("1")
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")

  const loadData = useCallback(async () => {
    setLoading(true); setError("")
    try {
      const [etablissementResult, classesResult, elevesResult, matieresResult, baremesResult, baremesMatieresResult, baremesEpreuvesResult, notesResult] = await Promise.all([
        supabase.from("etablissements").select("id, nom, ville, telephone, responsable_nom, responsable_fonction, email").eq("id", establishmentId).maybeSingle(),
        supabase.from("classes").select("id, nom, niveau, section, annee_scolaire").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
        supabase.from("eleves").select("id, nom, postnom, prenom, matricule, sexe, date_naissance, lieu_naissance, classe_id").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
        supabase.from("matieres").select("id, nom, code, coefficient").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
        supabase.from("baremes_scolaires").select("id, establishment_id, classe_id, annee_scolaire, nom, actif").eq("establishment_id", establishmentId).eq("actif", true),
        supabase.from("baremes_matieres").select("id, establishment_id, bareme_id, matiere_id, coefficient, actif").eq("establishment_id", establishmentId).eq("actif", true),
        supabase.from("baremes_epreuves").select("id, establishment_id, bareme_matiere_id, nom, code, semestre, note_max, ordre, actif").eq("establishment_id", establishmentId).eq("actif", true).order("ordre"),
        supabase.from("notes").select("id, establishment_id, eleve_id, matiere_id, classe_id, periode, note, note_max, coefficient, observation, bareme_epreuve_id, created_at").eq("establishment_id", establishmentId).order("created_at", { ascending: true }),
      ])
      const failure = [etablissementResult, classesResult, elevesResult, matieresResult, baremesResult, baremesMatieresResult, baremesEpreuvesResult, notesResult].find((result) => result.error)
      if (failure?.error) throw failure.error
      setEtablissement((etablissementResult.data as Etablissement | null) ?? null)
      setClasses((classesResult.data ?? []) as Classe[]); setEleves((elevesResult.data ?? []) as Eleve[])
      setMatieres((matieresResult.data ?? []) as Matiere[]); setBaremes((baremesResult.data ?? []) as BaremeScolaire[])
      setBaremesMatieres((baremesMatieresResult.data ?? []) as BaremeMatiere[])
      setBaremesEpreuves((baremesEpreuvesResult.data ?? []) as BaremeEpreuve[]); setNotes((notesResult.data ?? []) as Note[])
    } catch (err) {
      console.error("Erreur chargement bulletins :", err)
      setError(err instanceof Error ? err.message : "Impossible de charger les données scolaires.")
    } finally { setLoading(false) }
  }, [establishmentId])

  useEffect(() => { void loadData() }, [loadData])
  useEffect(() => {
    if (!classeId && classes.length) setClasseId(classes[0].id)
    else if (classeId && !classes.some((item) => item.id === classeId)) setClasseId(classes[0]?.id ?? "")
  }, [classes, classeId])
  const elevesClasse = useMemo(() => eleves.filter((eleve) => !classeId || eleve.classe_id === classeId), [eleves, classeId])
  useEffect(() => {
    if (!eleveId && elevesClasse.length) setEleveId(elevesClasse[0].id)
    else if (eleveId && !elevesClasse.some((eleve) => eleve.id === eleveId)) setEleveId(elevesClasse[0]?.id ?? "")
  }, [elevesClasse, eleveId])

  const classeSelectionnee = classes.find((item) => item.id === classeId)
  const eleveSelectionne = eleves.find((item) => item.id === eleveId)
  const baremeSelectionne = useMemo(() => {
    if (!classeSelectionnee) return null
    return baremes.find((item) => item.classe_id === classeSelectionnee.id && item.annee_scolaire === classeSelectionnee.annee_scolaire)
      ?? baremes.find((item) => item.classe_id === classeSelectionnee.id) ?? null
  }, [baremes, classeSelectionnee])
  const baremesMatieresClasse = useMemo(() => baremesMatieres.filter((item) => item.bareme_id === baremeSelectionne?.id), [baremesMatieres, baremeSelectionne])
  const epreuvesSemestre = useMemo(() => {
    const ids = new Set(baremesMatieresClasse.map((item) => item.id))
    return baremesEpreuves.filter((item) => ids.has(item.bareme_matiere_id) && item.semestre === Number(semestre))
  }, [baremesEpreuves, baremesMatieresClasse, semestre])
  const idsEpreuves = useMemo(() => new Set(epreuvesSemestre.map((item) => item.id)), [epreuvesSemestre])
  const notesSemestre = useMemo(() => notes.filter((note) => note.classe_id === classeId && note.bareme_epreuve_id !== null && idsEpreuves.has(note.bareme_epreuve_id)), [notes, classeId, idsEpreuves])
  const anciennesNotesSansBareme = useMemo(() => notes.filter((note) => note.classe_id === classeId && note.eleve_id === eleveId && note.bareme_epreuve_id === null), [notes, classeId, eleveId])

  const rows = useMemo<BulletinRow[]>(() => {
    if (!eleveId || !classeId) return []
    return baremesMatieresClasse.map((baremeMatiere) => {
      const matiere = matieres.find((item) => item.id === baremeMatiere.matiere_id)
      if (!matiere) return null
      const epreuves = epreuvesSemestre.filter((item) => item.bareme_matiere_id === baremeMatiere.id).sort((a, b) => a.ordre - b.ordre)
      const details = epreuves.map((epreuve) => {
        const note = notesSemestre.find((item) => item.eleve_id === eleveId && item.matiere_id === matiere.id && item.bareme_epreuve_id === epreuve.id)
        return { nom: epreuve.nom, obtenu: note ? Number(note.note || 0) : 0, maximum: Number(epreuve.note_max || 0) }
      })
      const obtenu = details.reduce((sum, item) => sum + item.obtenu, 0)
      const maximum = details.reduce((sum, item) => sum + item.maximum, 0)
      const coefficient = Number(baremeMatiere.coefficient || 1)
      const pourcentage = percentage(obtenu, maximum)
      const observations = notesSemestre.filter((note) => note.eleve_id === eleveId && note.matiere_id === matiere.id && note.observation?.trim()).map((note) => note.observation!.trim())
      return { matiere, obtenu, maximum, pourcentage, coefficient, pointsPonderes: pourcentage * coefficient, observations, epreuves: details }
    }).filter((row): row is BulletinRow => row !== null)
  }, [eleveId, classeId, baremesMatieresClasse, epreuvesSemestre, notesSemestre, matieres])

  const totals = useMemo(() => {
    const totalObtenu = rows.reduce((sum, row) => sum + row.obtenu, 0)
    const totalMaximum = rows.reduce((sum, row) => sum + row.maximum, 0)
    const totalCoefficients = rows.filter((row) => row.maximum > 0).reduce((sum, row) => sum + row.coefficient, 0)
    const totalPointsPonderes = rows.reduce((sum, row) => sum + row.pointsPonderes, 0)
    return { totalObtenu, totalMaximum, totalCoefficients, totalPointsPonderes, moyennePonderee: totalCoefficients > 0 ? totalPointsPonderes / totalCoefficients : 0 }
  }, [rows])
  const classement = useMemo(() => {
    if (!classeId || !elevesClasse.length) return { place: null as number | null, total: 0 }
    const scores = elevesClasse.map((eleve) => {
      let pointsPonderes = 0; let coefficients = 0
      for (const baremeMatiere of baremesMatieresClasse) {
        const matiere = matieres.find((item) => item.id === baremeMatiere.matiere_id)
        if (!matiere) continue
        const epreuves = epreuvesSemestre.filter((item) => item.bareme_matiere_id === baremeMatiere.id)
        const maximum = epreuves.reduce((sum, item) => sum + Number(item.note_max || 0), 0)
        if (maximum <= 0) continue
        const eleveNotes = notesSemestre.filter((note) => note.eleve_id === eleve.id && note.matiere_id === matiere.id)
        if (!eleveNotes.length) continue
        const obtenu = eleveNotes.reduce((sum, note) => sum + Number(note.note || 0), 0)
        const coefficient = Number(baremeMatiere.coefficient || 1)
        pointsPonderes += percentage(obtenu, maximum) * coefficient; coefficients += coefficient
      }
      return { eleveId: eleve.id, score: coefficients > 0 ? pointsPonderes / coefficients : -1 }
    }).filter((item) => item.score >= 0).sort((a, b) => b.score - a.score)
    const index = scores.findIndex((item) => item.eleveId === eleveId)
    return { place: index >= 0 ? index + 1 : null, total: scores.length }
  }, [classeId, elevesClasse, eleveId, baremesMatieresClasse, epreuvesSemestre, notesSemestre, matieres])

  const mention = mentionFromPercentage(totals.moyennePonderee)
  const decision = decisionFromPercentage(totals.moyennePonderee)
  const canGenerate = Boolean(eleveSelectionne && classeSelectionnee && baremeSelectionne)

  const exportExcel = async () => {
    if (!canGenerate || !eleveSelectionne || !classeSelectionnee) return
    setExporting(true)
    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM GESTION"; workbook.created = new Date()
      const sheet = workbook.addWorksheet("Bulletin", { views: [{ state: "frozen", ySplit: 7 }] })
      sheet.columns = [
        { header: "N°", key: "numero", width: 7 },
        { header: "Branches / matières", key: "matiere", width: 30 },
        { header: "Points obtenus", key: "obtenu", width: 16 },
        { header: "Maxima", key: "maximum", width: 13 },
        { header: "Pourcentage", key: "pourcentage", width: 15 },
        { header: "Coefficient", key: "coefficient", width: 13 },
        { header: "Observation", key: "observation", width: 35 },
      ]
      sheet.mergeCells("A1:G1"); sheet.getCell("A1").value = etablissement?.nom ?? "ÉTABLISSEMENT SCOLAIRE"
      sheet.mergeCells("A2:G2"); sheet.getCell("A2").value = [etablissement?.ville, etablissement?.telephone ? `Tél. : ${etablissement.telephone}` : "", etablissement?.email ?? ""].filter(Boolean).join(" | ")
      sheet.mergeCells("A3:G3"); sheet.getCell("A3").value = "BULLETIN SCOLAIRE"
      sheet.mergeCells("A4:G4"); sheet.getCell("A4").value = `Année scolaire : ${classeSelectionnee.annee_scolaire ?? "—"} | ${semestre === "1" ? "Premier semestre" : "Deuxième semestre"}`
      sheet.mergeCells("A5:G5"); sheet.getCell("A5").value = `Élève : ${fullName(eleveSelectionne)} | Matricule : ${eleveSelectionne.matricule ?? "—"}`
      sheet.mergeCells("A6:G6"); sheet.getCell("A6").value = `Classe : ${classeSelectionnee.nom}${classeSelectionnee.section ? ` — ${classeSelectionnee.section}` : ""} | Place : ${classement.place ? `${classement.place}/${classement.total}` : "—"}`
      for (const rowNumber of [1, 2, 3, 4, 5, 6]) {
        const cell = sheet.getCell(rowNumber, 1); cell.alignment = { horizontal: "center", vertical: "middle" }
        cell.font = { name: "Arial", size: rowNumber === 3 ? 16 : rowNumber === 1 ? 14 : 10, bold: true, color: { argb: rowNumber === 3 ? "FF8F1D1D" : "FF111111" } }
      }
      sheet.getRow(1).height = 25; sheet.getRow(3).height = 30
      const headerRow = sheet.getRow(8)
      headerRow.values = ["N°", "Branches / matières", "Points obtenus", "Maxima", "Pourcentage", "Coefficient", "Observation"]
      headerRow.height = 28
      headerRow.eachCell((cell) => { cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F0F0F" } }; cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } } })
      rows.forEach((row, index) => {
        const excelRow = sheet.addRow([index + 1, row.matiere.nom, row.obtenu, row.maximum, row.maximum > 0 ? row.pourcentage / 100 : null, row.coefficient, row.observations.join(" • ") || "—"])
        excelRow.height = 24
        excelRow.eachCell((cell, colNumber) => {
          cell.border = { top: { style: "thin", color: { argb: "FFD9D9D9" } }, bottom: { style: "thin", color: { argb: "FFD9D9D9" } }, left: { style: "thin", color: { argb: "FFD9D9D9" } }, right: { style: "thin", color: { argb: "FFD9D9D9" } } }
          cell.alignment = { vertical: "middle", horizontal: [1, 3, 4, 5, 6].includes(colNumber) ? "center" : "left", wrapText: true }
          if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8F3F3" } }
        })
        excelRow.getCell(5).numFmt = "0.00%"
      })
      const totalRow = sheet.addRow(["", "TOTAUX", totals.totalObtenu, totals.totalMaximum, totals.totalMaximum > 0 ? totals.totalObtenu / totals.totalMaximum : null, totals.totalCoefficients, ""])
      totalRow.font = { bold: true }; totalRow.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } }; cell.border = { top: { style: "thin" }, bottom: { style: "double" }, left: { style: "thin" }, right: { style: "thin" } } })
      totalRow.getCell(5).numFmt = "0.00%"
      sheet.addRow([]); sheet.addRow(["Moyenne pondérée", `${fmt(totals.moyennePonderee)} %`]); sheet.addRow(["Mention", mention]); sheet.addRow(["Décision / appréciation", decision]); sheet.addRow(["Place", classement.place ? `${classement.place} / ${classement.total}` : "—"])
      sheet.autoFilter = { from: "A8", to: "G8" }
      sheet.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } }
      sheet.headerFooter.oddFooter = "&C JM GESTION — Bulletin scolaire"
      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob); const link = document.createElement("a")
      const safeName = fullName(eleveSelectionne).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_")
      link.href = url; link.download = `Bulletin_${safeName}_S${semestre}.xlsx`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url)
    } catch (err) {
      console.error("Erreur export bulletin :", err)
      setError(err instanceof Error ? `Échec du téléchargement : ${err.message}` : "Impossible de générer le fichier Excel.")
    } finally { setExporting(false) }
  }

  const imprimer = () => window.print()
  const styles: Record<string, CSSProperties> = {
    page: { minHeight: "100vh", background: "#F3F3F3", color: BLACK, padding: 24 },
    controls: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 18 },
    label: { display: "grid", gap: 6, fontWeight: 800, fontSize: 13 },
    select: { width: "100%", padding: "10px 12px", border: `1px solid ${BORDER}`, borderRadius: 8, background: WHITE, color: BLACK, boxSizing: "border-box" },
    button: { border: 0, borderRadius: 8, padding: "10px 15px", fontWeight: 800, cursor: "pointer" },
  }

  return <>
    <style>{`
      @page { size: A4 portrait; margin: 10mm; }
      @media print {
        html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body * { visibility: hidden !important; }
        .bulletin-print, .bulletin-print * { visibility: visible !important; }
        .bulletin-print { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; background: #fff !important; color: #111 !important; border: 0 !important; box-shadow: none !important; }
        .no-print { display: none !important; }
        .bulletin-table { width: 100% !important; font-size: 9px !important; border-collapse: collapse !important; }
        .bulletin-table thead { display: table-header-group; }
        .bulletin-table tr { break-inside: avoid; page-break-inside: avoid; }
        .bulletin-table th, .bulletin-table td { padding: 4px !important; }
        .bulletin-signatures { break-inside: avoid; page-break-inside: avoid; }
      }
    `}</style>
    <div style={styles.page}>
      <div className="no-print">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
          <div>
            <button onClick={onBack} style={{ ...styles.button, background: BLACK, color: WHITE, marginBottom: 10 }}>← Retour</button>
            <h1 style={{ margin: 0, color: DARK_RED }}>Bulletins scolaires</h1>
            <p style={{ margin: "5px 0 0", color: GRAY }}>Bulletins calculés selon les barèmes configurés par classe et par matière.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => void loadData()} disabled={loading} style={{ ...styles.button, background: BLACK, color: WHITE, opacity: loading ? 0.6 : 1 }}>↻ Actualiser</button>
            <button onClick={exportExcel} disabled={!canGenerate || exporting} style={{ ...styles.button, background: "#166534", color: WHITE, opacity: canGenerate && !exporting ? 1 : 0.5 }}>{exporting ? "Préparation…" : "⬇ Télécharger Excel"}</button>
            <button onClick={imprimer} disabled={!canGenerate} style={{ ...styles.button, background: RED, color: WHITE, opacity: canGenerate ? 1 : 0.5 }}>🖨️ Imprimer le bulletin</button>
          </div>
        </div>
        {error && <div role="alert" style={{ padding: 12, borderRadius: 8, background: "#FDECEC", color: DARK_RED, marginBottom: 15, fontWeight: 700 }}>⚠️ {error}</div>}
        {!loading && <div style={styles.controls}>
          <label style={styles.label}>Classe<select value={classeId} onChange={(event) => setClasseId(event.target.value)} style={styles.select}><option value="">Sélectionner une classe</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.nom}{item.niveau ? ` — ${item.niveau}` : ""}</option>)}</select></label>
          <label style={styles.label}>Élève<select value={eleveId} onChange={(event) => setEleveId(event.target.value)} style={styles.select}><option value="">Sélectionner un élève</option>{elevesClasse.map((item) => <option key={item.id} value={item.id}>{fullName(item)}{item.matricule ? ` — ${item.matricule}` : ""}</option>)}</select></label>
          <label style={styles.label}>Semestre<select value={semestre} onChange={(event) => setSemestre(event.target.value)} style={styles.select}><option value="1">Premier semestre</option><option value="2">Deuxième semestre</option></select></label>
        </div>}
      </div>
      {loading ? <div className="no-print">Chargement des données scolaires…</div> : !eleveSelectionne ? <div className="no-print">Sélectionnez une classe et un élève pour afficher son bulletin.</div> : !baremeSelectionne ? <div className="no-print"><div style={{ padding: 15, background: "#FFF4E5", border: "1px solid #E7B66A", borderRadius: 8 }}>Aucun barème actif n'a été trouvé pour cette classe et cette année scolaire. Configurez d'abord le barème dans le module « Configuration des barèmes ».</div></div> : <div className="bulletin-print" style={{ maxWidth: 1100, margin: "0 auto", background: WHITE, padding: 24, border: `1px solid ${BORDER}` }}>
        <div style={{ textAlign: "center", borderBottom: `2px solid ${BLACK}`, paddingBottom: 12, marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</div>
          <div style={{ fontSize: 11, fontWeight: 700, marginTop: 3 }}>MINISTÈRE DE L’ÉDUCATION NATIONALE<br />ET NOUVELLE CITOYENNETÉ</div>
          <h1 style={{ margin: "12px 0 4px", fontSize: 21, color: DARK_RED }}>BULLETIN SCOLAIRE</h1>
          <div style={{ fontWeight: 800, fontSize: 12 }}>ANNÉE SCOLAIRE {classeSelectionnee?.annee_scolaire ?? "—"}</div>
          <div style={{ fontWeight: 700, fontSize: 12, marginTop: 5 }}>{semestre === "1" ? "PREMIER SEMESTRE" : "DEUXIÈME SEMESTRE"}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 7, fontSize: 12, marginBottom: 15 }}>
          <div><strong>École :</strong> {etablissement?.nom ?? "—"}</div><div><strong>Ville :</strong> {etablissement?.ville ?? "—"}</div>
          <div><strong>Élève :</strong> {fullName(eleveSelectionne)}</div><div><strong>Matricule :</strong> {eleveSelectionne.matricule ?? "—"}</div>
          <div><strong>Sexe :</strong> {eleveSelectionne.sexe ?? "—"}</div><div><strong>Date de naissance :</strong> {formatDate(eleveSelectionne.date_naissance)}</div>
          <div><strong>Lieu de naissance :</strong> {eleveSelectionne.lieu_naissance ?? "—"}</div><div><strong>Classe :</strong> {classeSelectionnee?.nom ?? "—"}{classeSelectionnee?.section ? ` — ${classeSelectionnee.section}` : ""}</div>
          <div><strong>Option / niveau :</strong> {classeSelectionnee?.niveau ?? "—"}</div><div><strong>Place :</strong> {classement.place ? `${classement.place} / ${classement.total}` : "—"}</div>
        </div>
        {epreuvesSemestre.length === 0 ? <div style={{ border: `1px solid ${BLACK}`, padding: 15, textAlign: "center", fontSize: 12 }}>Aucune épreuve n'est configurée pour ce semestre.</div> : <table className="bulletin-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
          <thead><tr>{["N°", "BRANCHES / MATIÈRES", "POINTS OBTENUS", "MAXIMA", "%", "COEF.", "OBSERVATION"].map((title) => <th key={title} style={{ border: `1px solid ${BLACK}`, padding: 7, background: DARK_RED, color: WHITE, textAlign: title === "BRANCHES / MATIÈRES" ? "left" : "center" }}>{title}</th>)}</tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.matiere.id}>
            <td style={{ border: `1px solid ${BLACK}`, padding: 6, textAlign: "center" }}>{index + 1}</td>
            <td style={{ border: `1px solid ${BLACK}`, padding: 6 }}><strong>{row.matiere.nom}</strong>{row.matiere.code ? ` (${row.matiere.code})` : ""}{row.epreuves.length > 0 && <div style={{ fontSize: 9, color: GRAY, marginTop: 3 }}>{row.epreuves.map((epreuve, idx) => <div key={`${epreuve.nom}-${idx}`}>{epreuve.nom}: {fmt(epreuve.obtenu)} / {fmt(epreuve.maximum)}</div>)}</div>}</td>
            <td style={{ border: `1px solid ${BLACK}`, padding: 6, textAlign: "center" }}>{fmt(row.obtenu)}</td><td style={{ border: `1px solid ${BLACK}`, padding: 6, textAlign: "center" }}>{fmt(row.maximum)}</td>
            <td style={{ border: `1px solid ${BLACK}`, padding: 6, textAlign: "center" }}>{row.maximum > 0 ? `${fmt(row.pourcentage)} %` : "—"}</td><td style={{ border: `1px solid ${BLACK}`, padding: 6, textAlign: "center" }}>{fmt(row.coefficient)}</td>
            <td style={{ border: `1px solid ${BLACK}`, padding: 6 }}>{row.observations.join(" • ") || "—"}</td>
          </tr>)}
          <tr style={{ fontWeight: 800, background: "#F3F3F3" }}><td colSpan={2} style={{ border: `1px solid ${BLACK}`, padding: 7 }}>TOTAUX</td><td style={{ border: `1px solid ${BLACK}`, padding: 7, textAlign: "center" }}>{fmt(totals.totalObtenu)}</td><td style={{ border: `1px solid ${BLACK}`, padding: 7, textAlign: "center" }}>{fmt(totals.totalMaximum)}</td><td style={{ border: `1px solid ${BLACK}`, padding: 7, textAlign: "center" }}>{fmt(percentage(totals.totalObtenu, totals.totalMaximum))} %</td><td style={{ border: `1px solid ${BLACK}`, padding: 7, textAlign: "center" }}>{fmt(totals.totalCoefficients)}</td><td style={{ border: `1px solid ${BLACK}`, padding: 7 }}>—</td></tr>
          </tbody></table>}
        <div style={{ marginTop: 14, border: `1px solid ${BLACK}`, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          <div style={{ padding: 10, borderRight: `1px solid ${BLACK}` }}><strong>MOYENNE PONDÉRÉE</strong><div>{fmt(totals.moyennePonderee)} %</div></div>
          <div style={{ padding: 10, borderRight: `1px solid ${BLACK}` }}><strong>POURCENTAGE</strong><div>{fmt(percentage(totals.totalObtenu, totals.totalMaximum))} %</div></div>
          <div style={{ padding: 10, borderRight: `1px solid ${BLACK}` }}><strong>PLACE / NBRE</strong><div>{classement.place ? `${classement.place} / ${classement.total}` : "—"}</div></div>
          <div style={{ padding: 10 }}><strong>MENTION</strong><div>{mention}</div></div>
        </div>
        <div style={{ marginTop: 12, border: `1px solid ${BLACK}`, padding: 11, fontSize: 12 }}><strong>DÉCISION / APPRÉCIATION :</strong> {decision}</div>
        {anciennesNotesSansBareme.length > 0 && <div className="no-print" style={{ marginTop: 12, padding: 10, border: "1px solid #E7B66A", background: "#FFF4E5", color: "#704214", fontSize: 12, borderRadius: 6 }}>Attention : cet élève possède {anciennesNotesSansBareme.length} ancienne(s) note(s) qui ne sont pas reliées à une épreuve du nouveau barème. Elles ne sont pas intégrées dans ce bulletin. Elles restent conservées dans la base de données.</div>}
        <div className="bulletin-signatures" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20, marginTop: 40, textAlign: "center", fontSize: 11 }}>
          <div>Titulaire de classe<div style={{ height: 55 }} />______________________</div><div>Signature du parent<div style={{ height: 55 }} />______________________</div><div>Chef d’établissement<div style={{ height: 55 }} />______________________</div>
        </div>
        <div style={{ marginTop: 25, paddingTop: 10, borderTop: `1px solid ${BORDER}`, textAlign: "center", fontSize: 9, color: GRAY }}>{etablissement?.nom ?? "Établissement scolaire"}{etablissement?.telephone ? ` — Tél. : ${etablissement.telephone}` : ""}<br />Bulletin généré par JM SCHOOL — JM GESTION</div>
      </div>}
    </div>
  </>
}
