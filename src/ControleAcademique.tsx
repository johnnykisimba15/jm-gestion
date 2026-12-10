import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type Props = { establishmentId: string; onBack: () => void }

type NoteRow = {
  id: string
  establishment_id: string
  eleve_id: string
  matiere_id: string
  classe_id: string
  periode: string
  note: number
  note_max: number
  coefficient: number
  observation: string | null
}

type RefRow = Record<string, unknown> & { id: string }
type Establishment = {
  id: string
  nom?: string | null
  ville?: string | null
  telephone?: string | null
  email?: string | null
  responsable_nom?: string | null
  responsable_fonction?: string | null
}
type ResultRow = {
  id: string
  name: string
  className: string
  count: number
  average: number
}

function label(r?: RefRow): string {
  if (!r) return "—"
  for (const key of ["nom_complet", "full_name", "nom", "libelle", "designation", "titre", "name"]) {
    const value = r[key]
    if (typeof value === "string" && value.trim()) return value.trim()
  }
  return String(r.prenom ?? r.matricule ?? r.code ?? r.id)
}

const panel: CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 17,
  marginBottom: 15,
}
const btn: CSSProperties = {
  border: 0,
  borderRadius: 9,
  padding: "10px 15px",
  cursor: "pointer",
  fontWeight: 700,
}
const cell: CSSProperties = {
  padding: "11px 12px",
  borderBottom: "1px solid #e5e7eb",
  textAlign: "left",
  verticalAlign: "middle",
}

export default function ControleAcademique({ establishmentId, onBack }: Props) {
  const [notes, setNotes] = useState<NoteRow[]>([])
  const [eleves, setEleves] = useState<RefRow[]>([])
  const [classes, setClasses] = useState<RefRow[]>([])
  const [establishment, setEstablishment] = useState<Establishment | null>(null)
  const [period, setPeriod] = useState("Toutes")
  const [classe, setClasse] = useState("Toutes")
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    const [notesResult, studentsResult, classesResult, establishmentResult] = await Promise.all([
      supabase.from("notes").select("*").eq("establishment_id", establishmentId),
      supabase.from("eleves").select("*").eq("establishment_id", establishmentId),
      supabase.from("classes").select("*").eq("establishment_id", establishmentId),
      supabase
        .from("etablissements")
        .select("id,nom,ville,telephone,email,responsable_nom,responsable_fonction")
        .eq("id", establishmentId)
        .maybeSingle(),
    ])

    const failed = [notesResult, studentsResult, classesResult, establishmentResult].find((result) => result.error)
    if (failed?.error) {
      setError(failed.error.message)
    } else {
      setNotes((notesResult.data ?? []) as NoteRow[])
      setEleves((studentsResult.data ?? []) as RefRow[])
      setClasses((classesResult.data ?? []) as RefRow[])
      setEstablishment((establishmentResult.data ?? null) as Establishment | null)
    }
    setLoading(false)
  }, [establishmentId])

  useEffect(() => {
    void load()
  }, [load])

  const periods = useMemo(
    () => [...new Set(notes.map((note) => note.periode).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")),
    [notes],
  )

  const scoped = useMemo(
    () => notes.filter((note) => (period === "Toutes" || note.periode === period) && (classe === "Toutes" || note.classe_id === classe)),
    [notes, period, classe],
  )

  const results = useMemo<ResultRow[]>(() => {
    const grouped = new Map<string, NoteRow[]>()
    scoped.forEach((note) => grouped.set(note.eleve_id, [...(grouped.get(note.eleve_id) ?? []), note]))

    return [...grouped.entries()]
      .map(([id, rows]) => {
        const validRows = rows.filter((row) => Number(row.note_max) > 0 && Number(row.coefficient) > 0)
        const coefficientTotal = validRows.reduce((sum, row) => sum + Number(row.coefficient), 0)
        const weightedTotal = validRows.reduce(
          (sum, row) => sum + (Number(row.note) / Number(row.note_max)) * 20 * Number(row.coefficient),
          0,
        )
        return {
          id,
          name: label(eleves.find((student) => student.id === id)),
          className: label(classes.find((item) => item.id === rows[0]?.classe_id)),
          count: rows.length,
          average: coefficientTotal > 0 ? weightedTotal / coefficientTotal : 0,
        }
      })
      .sort((a, b) => a.average - b.average)
  }, [scoped, eleves, classes])

  const average = results.length ? results.reduce((sum, result) => sum + result.average, 0) / results.length : 0
  const atRisk = results.filter((result) => result.average < 10)
  const missing = eleves.filter((student) => {
    const belongsToSelectedClass = classe === "Toutes" || notes.some((note) => note.classe_id === classe && note.eleve_id === student.id)
    return belongsToSelectedClass && !scoped.some((note) => note.eleve_id === student.id)
  }).length
  const usedClasses = classes.filter((item) => notes.some((note) => note.classe_id === item.id))
  const selectedPeriodLabel = period === "Toutes" ? "Toutes les périodes" : period
  const selectedClassLabel = classe === "Toutes" ? "Toutes les classes" : label(classes.find((item) => item.id === classe))

  const exportExcel = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM Digital — JM Gestion"
      workbook.created = new Date()
      workbook.subject = "Contrôle académique"
      workbook.title = "Rapport du contrôle académique"

      const sheet = workbook.addWorksheet("Contrôle académique", {
        pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
        views: [{ state: "frozen", ySplit: 7 }],
      })
      sheet.columns = [
        { header: "N°", key: "number", width: 8 },
        { header: "Élève", key: "student", width: 34 },
        { header: "Classe", key: "className", width: 24 },
        { header: "Nombre de notes", key: "count", width: 18 },
        { header: "Moyenne /20", key: "average", width: 17 },
        { header: "Décision de suivi", key: "status", width: 25 },
      ]
      sheet.mergeCells("A1:F1")
      sheet.getCell("A1").value = establishment?.nom || "ÉTABLISSEMENT SCOLAIRE"
      sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } }
      sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" }
      sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }
      sheet.getRow(1).height = 30
      sheet.mergeCells("A2:F2")
      sheet.getCell("A2").value = [establishment?.ville, establishment?.telephone, establishment?.email].filter(Boolean).join("  |  ")
      sheet.getCell("A2").alignment = { horizontal: "center" }
      sheet.getCell("A2").font = { size: 10, color: { argb: "FF555555" } }
      sheet.mergeCells("A3:F3")
      sheet.getCell("A3").value = "RAPPORT DU CONTRÔLE ACADÉMIQUE"
      sheet.getCell("A3").font = { bold: true, size: 14, color: { argb: "FF8F1D1D" } }
      sheet.getCell("A3").alignment = { horizontal: "center" }
      sheet.mergeCells("A4:F4")
      sheet.getCell("A4").value = `Période : ${selectedPeriodLabel}     |     Classe : ${selectedClassLabel}`
      sheet.getCell("A4").alignment = { horizontal: "center" }
      sheet.getCell("A4").font = { italic: true, size: 10 }
      sheet.mergeCells("A5:F5")
      sheet.getCell("A5").value = `Élèves évalués : ${results.length}    |    Moyenne générale : ${average.toFixed(2)}/20    |    Sous 10/20 : ${atRisk.length}    |    Sans note : ${missing}`
      sheet.getCell("A5").alignment = { horizontal: "center" }
      sheet.getCell("A5").font = { bold: true, size: 10 }
      sheet.addRow([])
      const headerRow = sheet.addRow(["N°", "Élève", "Classe", "Nombre de notes", "Moyenne /20", "Décision de suivi"])
      headerRow.height = 24
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F0F0F" } }
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
        cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
      })
      results.forEach((result, index) => {
        const row = sheet.addRow([
          index + 1,
          result.name,
          result.className,
          result.count,
          Number(result.average.toFixed(2)),
          result.average < 10 ? "À accompagner" : "Moyenne atteinte",
        ])
        row.eachCell((cell, columnNumber) => {
          cell.border = { bottom: { style: "hair", color: { argb: "FFD1D5DB" } }, left: { style: "thin", color: { argb: "FFE5E7EB" } }, right: { style: "thin", color: { argb: "FFE5E7EB" } } }
          cell.alignment = { vertical: "middle", horizontal: [1, 4, 5].includes(columnNumber) ? "center" : "left" }
        })
        if (index % 2 === 1) row.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF9FAFB" } } })
        const averageCell = row.getCell(5)
        averageCell.font = { bold: true, color: { argb: result.average < 10 ? "FFB91C1C" : "FF166534" } }
      })
      sheet.autoFilter = { from: "A7", to: "F7" }
      sheet.pageSetup.printArea = `A1:F${Math.max(sheet.rowCount, 8)}`
      sheet.pageSetup.margins = { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
      sheet.headerFooter.oddFooter = "&LJM Gestion&CContrôle académique&RPage &P / &N"

      const riskSheet = workbook.addWorksheet("Élèves à accompagner", {
        pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
        views: [{ state: "frozen", ySplit: 6 }],
      })
      riskSheet.columns = [
        { header: "N°", key: "number", width: 8 },
        { header: "Élève", key: "student", width: 36 },
        { header: "Classe", key: "className", width: 26 },
        { header: "Moyenne /20", key: "average", width: 18 },
        { header: "Suivi recommandé", key: "followup", width: 35 },
      ]
      riskSheet.mergeCells("A1:E1")
      riskSheet.getCell("A1").value = establishment?.nom || "ÉTABLISSEMENT SCOLAIRE"
      riskSheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } }
      riskSheet.getCell("A1").alignment = { horizontal: "center" }
      riskSheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF8F1D1D" } }
      riskSheet.getRow(1).height = 30
      riskSheet.mergeCells("A2:E2")
      riskSheet.getCell("A2").value = "LISTE DES ÉLÈVES À ACCOMPAGNER"
      riskSheet.getCell("A2").font = { bold: true, size: 14, color: { argb: "FF8F1D1D" } }
      riskSheet.getCell("A2").alignment = { horizontal: "center" }
      riskSheet.mergeCells("A3:E3")
      riskSheet.getCell("A3").value = `Période : ${selectedPeriodLabel}     |     Classe : ${selectedClassLabel}`
      riskSheet.getCell("A3").alignment = { horizontal: "center" }
      riskSheet.addRow([])
      const riskHeader = riskSheet.addRow(["N°", "Élève", "Classe", "Moyenne /20", "Suivi recommandé"])
      riskHeader.height = 24
      riskHeader.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F0F0F" } }
        cell.alignment = { horizontal: "center", vertical: "middle" }
        cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } }
      })
      atRisk.forEach((result, index) => {
        const row = riskSheet.addRow([index + 1, result.name, result.className, Number(result.average.toFixed(2)), "Renforcement et suivi pédagogique"])
        row.eachCell((cell) => {
          cell.border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } }
          cell.alignment = { vertical: "middle" }
        })
        row.getCell(4).font = { bold: true, color: { argb: "FFB91C1C" } }
      })
      if (!atRisk.length) riskSheet.addRow(["", "Aucun élève sous 10/20 pour cette sélection."])
      riskSheet.autoFilter = { from: "A5", to: "E5" }
      riskSheet.pageSetup.printArea = `A1:E${Math.max(riskSheet.rowCount, 6)}`
      riskSheet.pageSetup.margins = { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
      riskSheet.headerFooter.oddFooter = "&LJM Gestion&CÉlèves à accompagner&RPage &P / &N"

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `controle-academique-${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (exportError) {
      setError(exportError instanceof Error ? `Erreur lors de l’export Excel : ${exportError.message}` : "Impossible de générer le fichier Excel.")
    } finally {
      setExporting(false)
    }
  }

  return (
    <main className="ca-page" style={{ background: "#f5f6f8", minHeight: "100vh", padding: 20, color: "#171717" }}>
      <style>{`
        @page { size: A4 landscape; margin: 12mm 12mm 14mm; }
        @media print {
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body * { visibility: hidden !important; }
          #controle-academique-print, #controle-academique-print * { visibility: visible !important; }
          #controle-academique-print { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
          .ca-no-print { display: none !important; }
          .ca-print-header { display: block !important; }
          .ca-print-table { width: 100% !important; border-collapse: collapse !important; font-size: 10pt !important; }
          .ca-print-table thead { display: table-header-group !important; }
          .ca-print-table tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .ca-print-table th, .ca-print-table td { border: 1px solid #777 !important; padding: 7px 8px !important; }
          .ca-print-table th { background: #5F0F0F !important; color: #fff !important; }
          .ca-print-section { break-inside: avoid-page; page-break-inside: avoid; }
          .ca-print-footer { display: flex !important; justify-content: space-between !important; gap: 20px !important; margin-top: 34px !important; font-size: 10pt !important; }
          .ca-print-footer > div { width: 32% !important; text-align: center !important; padding-top: 8px !important; border-top: 1px solid #555 !important; }
          .ca-page { padding: 0 !important; }
        }
      `}</style>

      <div style={{ maxWidth: 1200, margin: "auto" }}>
        <header className="ca-no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <div>
            <b style={{ color: "#8F1D1D", letterSpacing: 1 }}>JM SCHOOL</b>
            <h1 style={{ margin: "5px 0" }}>Contrôle académique</h1>
            <span style={{ color: "#6b7280" }}>Suivi des résultats et repérage des élèves à accompagner</span>
          </div>
          <button onClick={onBack} style={{ ...btn, background: "#18181b", color: "white" }}>← Retour</button>
        </header>

        <section className="ca-no-print" style={{ ...panel, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
          <label style={{ flex: 1, minWidth: 200, fontWeight: 600 }}>Période
            <select value={period} onChange={(event) => setPeriod(event.target.value)} style={{ display: "block", width: "100%", padding: 11, marginTop: 5, border: "1px solid #d1d5db", borderRadius: 9, background: "white" }}>
              <option value="Toutes">Toutes</option>
              {periods.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 200, fontWeight: 600 }}>Classe
            <select value={classe} onChange={(event) => setClasse(event.target.value)} style={{ display: "block", width: "100%", padding: 11, marginTop: 5, border: "1px solid #d1d5db", borderRadius: 9, background: "white" }}>
              <option value="Toutes">Toutes les classes</option>
              {usedClasses.map((item) => <option key={item.id} value={item.id}>{label(item)}</option>)}
            </select>
          </label>
          <button onClick={() => void load()} style={{ ...btn, background: "#8F1D1D", color: "white" }}>Actualiser</button>
          <button onClick={() => window.print()} style={{ ...btn, background: "#18181b", color: "white" }}>Imprimer</button>
          <button onClick={() => void exportExcel()} disabled={exporting || loading} style={{ ...btn, background: "#166534", color: "white", opacity: exporting || loading ? 0.65 : 1 }}>
            {exporting ? "Préparation…" : "Télécharger Excel"}
          </button>
        </section>

        {error && <p className="ca-no-print" role="alert" style={{ background: "#fee2e2", color: "#991b1b", padding: 12, borderRadius: 8 }}>{error}</p>}
        {loading ? <p className="ca-no-print">Chargement du contrôle académique…</p> : (
          <div id="controle-academique-print">
            <div className="ca-print-header" style={{ display: "none", textAlign: "center", marginBottom: 18, paddingBottom: 12, borderBottom: "2px solid #8F1D1D" }}>
              <h2 style={{ margin: "0 0 5px", color: "#8F1D1D", textTransform: "uppercase" }}>{establishment?.nom || "Établissement scolaire"}</h2>
              <div style={{ fontSize: 10, color: "#444" }}>
                {[establishment?.ville, establishment?.telephone, establishment?.email].filter(Boolean).join("  |  ")}
              </div>
              {establishment?.responsable_nom && <div style={{ fontSize: 10, marginTop: 3 }}>{establishment.responsable_fonction || "Responsable"} : {establishment.responsable_nom}</div>}
              <h1 style={{ fontSize: 17, margin: "14px 0 5px" }}>RAPPORT DU CONTRÔLE ACADÉMIQUE</h1>
              <div style={{ fontSize: 10 }}>Période : {selectedPeriodLabel} — Classe : {selectedClassLabel}</div>
              <div style={{ fontSize: 10, marginTop: 4 }}>Édité le {new Date().toLocaleDateString("fr-FR")}</div>
            </div>

            <section className="ca-print-section" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 15 }}>
              <div style={{ ...panel, margin: 0, padding: 12 }}><div style={{ color: "#6b7280", fontSize: 12 }}>Élèves évalués</div><h2 style={{ margin: "5px 0 0" }}>{results.length}</h2></div>
              <div style={{ ...panel, margin: 0, padding: 12 }}><div style={{ color: "#6b7280", fontSize: 12 }}>Moyenne générale /20</div><h2 style={{ color: "#8F1D1D", margin: "5px 0 0" }}>{average.toFixed(2)}</h2></div>
              <div style={{ ...panel, margin: 0, padding: 12 }}><div style={{ color: "#6b7280", fontSize: 12 }}>Sous 10/20</div><h2 style={{ color: "#b91c1c", margin: "5px 0 0" }}>{atRisk.length}</h2></div>
              <div style={{ ...panel, margin: 0, padding: 12 }}><div style={{ color: "#6b7280", fontSize: 12 }}>Élèves sans note</div><h2 style={{ margin: "5px 0 0" }}>{missing}</h2></div>
            </section>

            <section style={{ ...panel, padding: 0, overflow: "hidden" }}>
              <h2 style={{ margin: 0, padding: "15px 17px", fontSize: 17, borderBottom: "1px solid #e5e7eb" }}>Résultats par élève</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="ca-print-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}>
                  <thead><tr style={{ background: "#5F0F0F", color: "white", textAlign: "left" }}>
                    {["N°", "Élève", "Classe", "Nombre de notes", "Moyenne /20", "Suivi"].map((heading) => <th key={heading} style={{ ...cell, color: "white", fontWeight: 700 }}>{heading}</th>)}
                  </tr></thead>
                  <tbody>
                    {results.map((result, index) => <tr key={result.id} style={{ background: index % 2 ? "#fafafa" : "white" }}>
                      <td style={cell}>{index + 1}</td>
                      <td style={cell}>{result.name}</td>
                      <td style={cell}>{result.className}</td>
                      <td style={{ ...cell, textAlign: "center" }}>{result.count}</td>
                      <td style={{ ...cell, fontWeight: 800, color: result.average < 10 ? "#b91c1c" : "#166534" }}>{result.average.toFixed(2)}</td>
                      <td style={cell}>{result.average < 10 ? "À accompagner" : "Moyenne atteinte"}</td>
                    </tr>)}
                  </tbody>
                </table>
                {!results.length && <p style={{ padding: 15, margin: 0 }}>Aucun résultat pour cette sélection.</p>}
              </div>
            </section>

            <section className="ca-print-section" style={panel}>
              <h2 style={{ marginTop: 0, fontSize: 17 }}>Élèves à accompagner</h2>
              {atRisk.length ? (
                <table className="ca-print-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr style={{ background: "#5F0F0F", color: "white", textAlign: "left" }}>
                    {["Élève", "Classe", "Moyenne /20", "Suivi recommandé"].map((heading) => <th key={heading} style={{ ...cell, color: "white" }}>{heading}</th>)}
                  </tr></thead>
                  <tbody>{atRisk.map((result) => <tr key={result.id}>
                    <td style={cell}>{result.name}</td><td style={cell}>{result.className}</td>
                    <td style={{ ...cell, color: "#b91c1c", fontWeight: 800 }}>{result.average.toFixed(2)}</td>
                    <td style={cell}>Renforcement et suivi pédagogique</td>
                  </tr>)}</tbody>
                </table>
              ) : <p style={{ color: "#166534" }}>Aucun élève sous 10/20 dans cette sélection.</p>}
              <small style={{ color: "#6b7280", display: "block", marginTop: 12 }}>
                Calcul : chaque note est ramenée sur 20, pondérée par son coefficient, puis divisée par la somme des coefficients. Les élèves sans note ne sont pas inclus dans la moyenne.
              </small>
            </section>

            <footer className="ca-print-footer" style={{ display: "none" }}>
              <div>Le titulaire de classe</div><div>La direction des études</div><div>La direction</div>
            </footer>
          </div>
        )}
      </div>
    </main>
  )
}
