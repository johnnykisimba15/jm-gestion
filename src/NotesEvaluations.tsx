import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"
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
  created_at: string
}

type RefRow = Record<string, unknown> & { id: string }

type Establishment = {
  id: string
  nom: string
  ville: string | null
  telephone: string | null
  email: string | null
  responsable_nom: string | null
  responsable_fonction: string | null
}

type Form = {
  eleve_id: string
  matiere_id: string
  classe_id: string
  periode: string
  note: string
  note_max: string
  coefficient: string
  observation: string
}

const empty: Form = {
  eleve_id: "",
  matiere_id: "",
  classe_id: "",
  periode: "",
  note: "",
  note_max: "20",
  coefficient: "1",
  observation: "",
}

const input: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: 11,
  border: "1px solid #d1d5db",
  borderRadius: 9,
  background: "#fff",
  color: "#171717",
  marginTop: 6,
}

const btn: CSSProperties = {
  border: 0,
  borderRadius: 9,
  padding: "10px 15px",
  cursor: "pointer",
  fontWeight: 700,
}

const panel: CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 17,
  marginBottom: 16,
}

function label(row?: RefRow): string {
  if (!row) return "—"

  for (const key of [
    "nom_complet",
    "full_name",
    "nom",
    "libelle",
    "designation",
    "titre",
    "name",
  ]) {
    const value = row[key]
    if (typeof value === "string" && value.trim()) return value
  }

  for (const key of ["prenom", "matricule", "code"]) {
    const value = row[key]
    if (typeof value === "string" && value.trim()) return value
  }

  return row.id
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
}

function safeFileName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase()
}

export default function NotesEvaluations({
  establishmentId,
  onBack,
}: Props) {
  const [rows, setRows] = useState<NoteRow[]>([])
  const [eleves, setEleves] = useState<RefRow[]>([])
  const [matieres, setMatieres] = useState<RefRow[]>([])
  const [classes, setClasses] = useState<RefRow[]>([])
  const [establishment, setEstablishment] = useState<Establishment | null>(null)

  const [form, setForm] = useState<Form>(empty)
  const [editing, setEditing] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [period, setPeriod] = useState("Toutes")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const [notesResult, elevesResult, matieresResult, classesResult, establishmentResult] =
        await Promise.all([
          supabase
            .from("notes")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("created_at", { ascending: false }),
          supabase
            .from("eleves")
            .select("*")
            .eq("establishment_id", establishmentId),
          supabase
            .from("matieres")
            .select("*")
            .eq("establishment_id", establishmentId),
          supabase
            .from("classes")
            .select("*")
            .eq("establishment_id", establishmentId),
          supabase
            .from("etablissements")
            .select(
              "id, nom, ville, telephone, email, responsable_nom, responsable_fonction",
            )
            .eq("id", establishmentId)
            .maybeSingle(),
        ])

      const failed = [
        notesResult,
        elevesResult,
        matieresResult,
        classesResult,
        establishmentResult,
      ].find((result) => result.error)

      if (failed?.error) throw failed.error

      setRows((notesResult.data ?? []) as NoteRow[])
      setEleves((elevesResult.data ?? []) as RefRow[])
      setMatieres((matieresResult.data ?? []) as RefRow[])
      setClasses((classesResult.data ?? []) as RefRow[])
      setEstablishment(
        (establishmentResult.data as Establishment | null) ?? null,
      )
    } catch (err) {
      console.error("Erreur de chargement des notes :", err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void load()
  }, [load])

  const periods = useMemo(
    () => [...new Set(rows.map((row) => row.periode).filter(Boolean))].sort(),
    [rows],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr")
    return rows.filter((row) => {
      const student = label(eleves.find((item) => item.id === row.eleve_id))
      const subject = label(matieres.find((item) => item.id === row.matiere_id))
      const classroom = label(classes.find((item) => item.id === row.classe_id))
      const searchable =
        `${student} ${subject} ${classroom} ${row.periode} ${row.observation ?? ""}`.toLocaleLowerCase("fr")

      return (
        (period === "Toutes" || row.periode === period) &&
        (!query || searchable.includes(query))
      )
    })
  }, [rows, period, search, eleves, matieres, classes])

  const average = useMemo(() => {
    if (!rows.length) return 0
    const validRows = rows.filter((row) => Number(row.note_max) > 0)
    if (!validRows.length) return 0
    return (
      validRows.reduce(
        (sum, row) =>
          sum +
          (Number(row.note) / Number(row.note_max)) * 20,
        0,
      ) / validRows.length
    )
  }, [rows])

  const filteredAverage = useMemo(() => {
    const validRows = filtered.filter((row) => Number(row.note_max) > 0)
    if (!validRows.length) return 0
    return (
      validRows.reduce(
        (sum, row) =>
          sum +
          (Number(row.note) / Number(row.note_max)) * 20,
        0,
      ) / validRows.length
    )
  }, [filtered])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((old) => ({ ...old, [key]: value }))
  }

  function edit(row: NoteRow) {
    setEditing(row.id)
    setForm({
      eleve_id: row.eleve_id,
      matiere_id: row.matiere_id,
      classe_id: row.classe_id,
      periode: row.periode,
      note: String(row.note),
      note_max: String(row.note_max),
      coefficient: String(row.coefficient),
      observation: row.observation ?? "",
    })
    setError("")
    setSuccess("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function cancelEdit() {
    setForm(empty)
    setEditing(null)
    setError("")
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (!establishmentId.trim()) {
      setError("L'établissement n'est pas identifié. Rechargez la page.")
      return
    }

    const score = Number(form.note)
    const maximum = Number(form.note_max)
    const coefficient = Number(form.coefficient)

    if (
      !form.eleve_id ||
      !form.matiere_id ||
      !form.classe_id ||
      !form.periode.trim()
    ) {
      setError("Sélectionnez l’élève, la matière, la classe et la période.")
      return
    }

    if (
      ![score, maximum, coefficient].every(Number.isFinite) ||
      maximum <= 0 ||
      score < 0 ||
      score > maximum ||
      coefficient <= 0
    ) {
      setError(
        "La note doit être comprise entre 0 et le maximum ; le maximum et le coefficient doivent être positifs.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        eleve_id: form.eleve_id,
        matiere_id: form.matiere_id,
        classe_id: form.classe_id,
        periode: form.periode.trim(),
        note: score,
        note_max: maximum,
        coefficient,
        observation: form.observation.trim() || null,
      }

      const result = editing
        ? await supabase
            .from("notes")
            .update(payload)
            .eq("id", editing)
            .eq("establishment_id", establishmentId)
        : await supabase.from("notes").insert(payload)

      if (result.error) throw result.error

      setSuccess(editing ? "Note modifiée avec succès." : "Note enregistrée avec succès.")
      setForm(empty)
      setEditing(null)
      await load()
    } catch (err) {
      console.error("Erreur d'enregistrement :", err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer cette note.",
      )
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: NoteRow) {
    if (!window.confirm("Voulez-vous vraiment supprimer cette note ?")) return

    setError("")
    setSuccess("")

    try {
      const { error: deleteError } = await supabase
        .from("notes")
        .delete()
        .eq("id", row.id)
        .eq("establishment_id", establishmentId)

      if (deleteError) throw deleteError

      setSuccess("Note supprimée avec succès.")
      if (editing === row.id) cancelEdit()
      await load()
    } catch (err) {
      console.error("Erreur de suppression :", err)
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer cette note.",
      )
    }
  }

  async function exportExcel() {
    if (!filtered.length) {
      setError("Aucune note à télécharger pour les filtres sélectionnés.")
      return
    }

    setExporting(true)
    setError("")

    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM Gestion"
      workbook.subject = "Relevé des notes et évaluations"
      workbook.created = new Date()

      const sheet = workbook.addWorksheet("Notes et évaluations", {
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
        views: [{ state: "frozen", ySplit: 5 }],
      })

      sheet.columns = [
        { header: "N°", key: "numero", width: 7 },
        { header: "Élève", key: "eleve", width: 28 },
        { header: "Matière", key: "matiere", width: 22 },
        { header: "Classe", key: "classe", width: 18 },
        { header: "Période", key: "periode", width: 18 },
        { header: "Note obtenue", key: "note", width: 15 },
        { header: "Note maximale", key: "maximum", width: 16 },
        { header: "Coefficient", key: "coefficient", width: 14 },
        { header: "Résultat /20", key: "sur20", width: 15 },
        { header: "Observation", key: "observation", width: 32 },
      ]

      sheet.mergeCells("A1:J1")
      sheet.getCell("A1").value = establishment?.nom || "ÉTABLISSEMENT SCOLAIRE"
      sheet.getCell("A1").font = {
        name: "Arial",
        size: 16,
        bold: true,
        color: { argb: "FFFFFFFF" },
      }
      sheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" }
      sheet.getCell("A1").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF8F1D1D" },
      }
      sheet.getRow(1).height = 30

      sheet.mergeCells("A2:J2")
      sheet.getCell("A2").value = [
        establishment?.ville,
        establishment?.telephone ? `Tél. : ${establishment.telephone}` : "",
        establishment?.email,
      ]
        .filter(Boolean)
        .join(" | ")
      sheet.getCell("A2").font = { name: "Arial", size: 10, color: { argb: "FF444444" } }
      sheet.getCell("A2").alignment = { horizontal: "center" }
      sheet.getRow(2).height = 20

      sheet.mergeCells("A3:J3")
      sheet.getCell("A3").value = "RELEVÉ DES NOTES ET ÉVALUATIONS"
      sheet.getCell("A3").font = {
        name: "Arial",
        size: 13,
        bold: true,
        color: { argb: "FF8F1D1D" },
      }
      sheet.getCell("A3").alignment = { horizontal: "center" }
      sheet.getRow(3).height = 24

      sheet.mergeCells("A4:J4")
      sheet.getCell("A4").value = `Période : ${period} | ${filtered.length} note(s) | Moyenne normalisée : ${formatNumber(filteredAverage)}/20 | Édité le ${new Date().toLocaleDateString("fr-FR")}`
      sheet.getCell("A4").font = { name: "Arial", size: 10, italic: true }
      sheet.getCell("A4").alignment = { horizontal: "center" }
      sheet.getRow(4).height = 21

      const headerRow = sheet.getRow(5)
      headerRow.values = [
        "N°",
        "Élève",
        "Matière",
        "Classe",
        "Période",
        "Note obtenue",
        "Note maximale",
        "Coefficient",
        "Résultat /20",
        "Observation",
      ]
      headerRow.height = 28
      headerRow.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } }
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5F0F0F" } }
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
        cell.border = {
          top: { style: "thin", color: { argb: "FF8F1D1D" } },
          bottom: { style: "thin", color: { argb: "FF8F1D1D" } },
          left: { style: "thin", color: { argb: "FFD1D5DB" } },
          right: { style: "thin", color: { argb: "FFD1D5DB" } },
        }
      })

      filtered.forEach((row, index) => {
        const values = [
          index + 1,
          label(eleves.find((item) => item.id === row.eleve_id)),
          label(matieres.find((item) => item.id === row.matiere_id)),
          label(classes.find((item) => item.id === row.classe_id)),
          row.periode,
          Number(row.note),
          Number(row.note_max),
          Number(row.coefficient),
          Number(row.note_max) > 0 ? (Number(row.note) / Number(row.note_max)) * 20 : 0,
          row.observation ?? "",
        ]

        const excelRow = sheet.addRow(values)
        excelRow.height = 22
        excelRow.eachCell((cell) => {
          cell.font = { name: "Arial", size: 10, color: { argb: "FF171717" } }
          cell.alignment = { vertical: "middle", wrapText: true }
          cell.border = {
            bottom: { style: "hair", color: { argb: "FFD1D5DB" } },
            left: { style: "hair", color: { argb: "FFE5E7EB" } },
            right: { style: "hair", color: { argb: "FFE5E7EB" } },
          }
          if (index % 2 === 1) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFAF5F5" },
            }
          }
        })

        excelRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" }
        ;[6, 7, 8, 9].forEach((columnNumber) => {
          excelRow.getCell(columnNumber).alignment = {
            horizontal: "center",
            vertical: "middle",
          }
          excelRow.getCell(columnNumber).numFmt = "0.00"
        })
      })

      sheet.autoFilter = {
        from: { row: 5, column: 1 },
        to: { row: 5, column: 10 },
      }
      sheet.pageSetup.printArea = `A1:J${sheet.rowCount}`
      sheet.pageSetup.printTitlesRow = "5:5"
      sheet.headerFooter.oddFooter = "&LJM Gestion&CPage &P sur &N&RDocument scolaire"

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      const schoolName = safeFileName(establishment?.nom || "etablissement")
      link.href = url
      link.download = `notes_evaluations_${schoolName}_${new Date().toISOString().slice(0, 10)}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setSuccess("Fichier Excel téléchargé avec succès.")
    } catch (err) {
      console.error("Erreur export Excel :", err)
      setError(
        err instanceof Error
          ? `Échec du téléchargement Excel : ${err.message}`
          : "Échec du téléchargement Excel.",
      )
    } finally {
      setExporting(false)
    }
  }

  function printNotes() {
    if (!filtered.length) {
      setError("Aucune note à imprimer pour les filtres sélectionnés.")
      return
    }
    setError("")
    window.print()
  }

  const options = (list: RefRow[]) =>
    list.map((row) => (
      <option key={row.id} value={row.id}>
        {label(row)}
      </option>
    ))

  return (
    <main className="notes-page" style={pageStyle}>
      <div className="notes-screen-container" style={containerStyle}>
        <header className="screen-header" style={screenHeaderStyle}>
          <div>
            <b style={{ color: "#8F1D1D", letterSpacing: 1 }}>JM GESTION</b>
            <h1 style={{ margin: "5px 0", fontSize: 27 }}>Notes & évaluations</h1>
            <span style={{ color: "#6b7280" }}>
              Saisie, suivi et édition des résultats scolaires
            </span>
          </div>
          <div className="toolbar">
            <button
              type="button"
              onClick={() => void load()}
              style={{ ...btn, background: "#fff", color: "#333", border: "1px solid #d1d5db" }}
            >
              ↻ Actualiser
            </button>
            <button
              type="button"
              onClick={onBack}
              style={{ ...btn, background: "#18181b", color: "#fff" }}
            >
              ← Retour
            </button>
          </div>
        </header>

        <section className="screen-only stats-grid" style={statsGridStyle}>
          <div style={panel}>
            <span style={mutedStyle}>Notes enregistrées</span>
            <h2 style={statValueStyle}>{rows.length}</h2>
          </div>
          <div style={panel}>
            <span style={mutedStyle}>Moyenne normalisée /20</span>
            <h2 style={{ ...statValueStyle, color: "#8F1D1D" }}>{formatNumber(average)}</h2>
          </div>
          <div style={panel}>
            <span style={mutedStyle}>Élèves référencés</span>
            <h2 style={statValueStyle}>{eleves.length}</h2>
          </div>
        </section>

        {error && (
          <p className="screen-only" role="alert" style={errorStyle}>
            ⚠️ {error}
          </p>
        )}
        {success && (
          <p className="screen-only" style={successStyle}>
            ✓ {success}
          </p>
        )}

        <form className="screen-only" onSubmit={(event) => void submit(event)} style={panel}>
          <h2 style={sectionTitleStyle}>{editing ? "Modifier la note" : "Enregistrer une note"}</h2>
          <div style={formGridStyle}>
            <label style={fieldLabelStyle}>
              Élève *
              <select required value={form.eleve_id} onChange={(event) => set("eleve_id", event.target.value)} style={input}>
                <option value="">Choisir un élève</option>
                {options(eleves)}
              </select>
            </label>
            <label style={fieldLabelStyle}>
              Matière *
              <select required value={form.matiere_id} onChange={(event) => set("matiere_id", event.target.value)} style={input}>
                <option value="">Choisir une matière</option>
                {options(matieres)}
              </select>
            </label>
            <label style={fieldLabelStyle}>
              Classe *
              <select required value={form.classe_id} onChange={(event) => set("classe_id", event.target.value)} style={input}>
                <option value="">Choisir une classe</option>
                {options(classes)}
              </select>
            </label>
            <label style={fieldLabelStyle}>
              Période *
              <input required value={form.periode} onChange={(event) => set("periode", event.target.value)} placeholder="Trimestre 1" style={input} />
            </label>
            <label style={fieldLabelStyle}>
              Note obtenue *
              <input required type="number" min="0" step=".01" value={form.note} onChange={(event) => set("note", event.target.value)} style={input} />
            </label>
            <label style={fieldLabelStyle}>
              Note maximale *
              <input required type="number" min=".01" step=".01" value={form.note_max} onChange={(event) => set("note_max", event.target.value)} style={input} />
            </label>
            <label style={fieldLabelStyle}>
              Coefficient *
              <input required type="number" min=".01" step=".01" value={form.coefficient} onChange={(event) => set("coefficient", event.target.value)} style={input} />
            </label>
            <label style={{ ...fieldLabelStyle, gridColumn: "1 / -1" }}>
              Observation
              <textarea rows={2} value={form.observation} onChange={(event) => set("observation", event.target.value)} style={input} />
            </label>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button type="submit" disabled={saving} style={{ ...btn, background: "#8F1D1D", color: "#fff" }}>
              {saving ? "Enregistrement…" : editing ? "Mettre à jour" : "Enregistrer"}
            </button>
            {editing && (
              <button type="button" onClick={cancelEdit} style={{ ...btn, background: "#e5e7eb", color: "#222" }}>
                Annuler
              </button>
            )}
          </div>
        </form>

        <section className="notes-report" style={panel}>
          <div className="screen-only report-toolbar" style={reportToolbarStyle}>
            <div>
              <h2 style={sectionTitleStyle}>Historique des notes</h2>
              <p style={mutedStyle}>
                {filtered.length} résultat(s) affiché(s)
              </p>
            </div>
            <div className="toolbar">
              <input
                aria-label="Rechercher une note"
                placeholder="Rechercher un élève, matière..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                style={{ ...input, width: 235, marginTop: 0 }}
              />
              <select
                aria-label="Filtrer par période"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                style={{ ...input, width: 170, marginTop: 0 }}
              >
                <option value="Toutes">Toutes les périodes</option>
                {periods.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void exportExcel()}
                disabled={exporting || loading}
                style={{ ...btn, background: "#166534", color: "#fff" }}
              >
                {exporting ? "Préparation…" : "⬇ Télécharger Excel"}
              </button>
              <button
                type="button"
                onClick={printNotes}
                disabled={loading}
                style={{ ...btn, background: "#8F1D1D", color: "#fff" }}
              >
                🖨 Imprimer
              </button>
            </div>
          </div>

          <div className="print-only print-heading">
            <div className="print-school-name">{establishment?.nom || "ÉTABLISSEMENT SCOLAIRE"}</div>
            <div className="print-school-details">
              {[establishment?.ville, establishment?.telephone ? `Tél. : ${establishment.telephone}` : "", establishment?.email]
                .filter(Boolean)
                .join(" | ") || " "}
            </div>
            <div className="print-document-title">RELEVÉ DES NOTES ET ÉVALUATIONS</div>
            <div className="print-document-meta">
              Période : {period} &nbsp;|&nbsp; Nombre de notes : {filtered.length}
              &nbsp;|&nbsp; Date d'édition : {new Date().toLocaleDateString("fr-FR")}
            </div>
          </div>

          {loading ? (
            <div className="screen-only" style={{ padding: 30, textAlign: "center", color: "#6b7280" }}>
              Chargement des notes…
            </div>
          ) : (
            <>
              <div className="print-summary">
                <span><strong>Nombre de notes :</strong> {filtered.length}</span>
                <span><strong>Moyenne normalisée :</strong> {formatNumber(filteredAverage)} / 20</span>
              </div>
              <div className="notes-table-wrap">
                <table className="notes-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 850 }}>
                  <thead>
                    <tr>
                      {["N°", "Élève", "Matière", "Classe", "Période", "Note", "Sur", "Coeff.", "/20", "Observation"].map((heading) => (
                        <th key={heading}>{heading}</th>
                      ))}
                      <th className="screen-only">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, index) => (
                      <tr key={row.id}>
                        <td className="center">{index + 1}</td>
                        <td>{label(eleves.find((item) => item.id === row.eleve_id))}</td>
                        <td>{label(matieres.find((item) => item.id === row.matiere_id))}</td>
                        <td>{label(classes.find((item) => item.id === row.classe_id))}</td>
                        <td>{row.periode}</td>
                        <td className="center">{formatNumber(Number(row.note))}</td>
                        <td className="center">{formatNumber(Number(row.note_max))}</td>
                        <td className="center">{formatNumber(Number(row.coefficient))}</td>
                        <td className="center strong">{Number(row.note_max) > 0 ? formatNumber((Number(row.note) / Number(row.note_max)) * 20) : "—"}</td>
                        <td>{row.observation || "—"}</td>
                        <td className="screen-only" style={{ whiteSpace: "nowrap" }}>
                          <button type="button" onClick={() => edit(row)} style={{ ...btn, padding: "6px 9px", marginRight: 5, background: "#F4E2E2", color: "#5F0F0F" }}>Modifier</button>
                          <button type="button" onClick={() => void remove(row)} style={{ ...btn, padding: "6px 9px", background: "#fee2e2", color: "#991b1b" }}>Supprimer</button>
                        </td>
                      </tr>
                    ))}
                    {!filtered.length && (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: 22 }}>
                          Aucune note trouvée pour les critères sélectionnés.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="print-signatures">
                <div>
                  <strong>L'enseignant(e)</strong>
                  <span>Nom, signature et date</span>
                </div>
                <div>
                  <strong>La direction</strong>
                  <span>Nom, signature et cachet</span>
                </div>
              </div>
              <div className="print-footer">
                Document généré par JM Gestion — {establishment?.nom || "Établissement scolaire"}
              </div>
            </>
          )}
        </section>
      </div>

      <style>{`
        .print-only { display: none; }
        .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .notes-table th, .notes-table td {
          border: 1px solid #d1d5db;
          padding: 9px 10px;
          text-align: left;
          vertical-align: middle;
          font-size: 12px;
        }
        .notes-table th {
          background: #5F0F0F;
          color: #fff;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: .25px;
          white-space: nowrap;
        }
        .notes-table tbody tr:nth-child(even) { background: #faf5f5; }
        .notes-table .center { text-align: center; }
        .notes-table .strong { font-weight: 800; color: #8F1D1D; }
        @media (max-width: 760px) {
          .report-toolbar { align-items: stretch !important; }
          .report-toolbar .toolbar { width: 100%; }
          .report-toolbar input, .report-toolbar select { width: 100% !important; }
        }
        @page {
          size: A4 landscape;
          margin: 13mm 12mm 15mm;
        }
        @media print {
          html, body {
            background: #fff !important;
            color: #111 !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * { visibility: hidden !important; }
          .notes-report, .notes-report * { visibility: visible !important; }
          .notes-page {
            min-height: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
          }
          .notes-screen-container {
            max-width: none !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .notes-report {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
            background: #fff !important;
          }
          .screen-only, .screen-header, button, input, select, textarea {
            display: none !important;
          }
          .print-only { display: block !important; }
          .print-heading {
            text-align: center;
            margin: 0 0 13px;
            color: #111 !important;
          }
          .print-school-name {
            color: #8F1D1D !important;
            font-size: 18pt;
            font-weight: 800;
            text-transform: uppercase;
            margin-bottom: 3px;
          }
          .print-school-details { font-size: 9pt; margin-bottom: 9px; }
          .print-document-title {
            font-size: 14pt;
            font-weight: 800;
            border-top: 2px solid #8F1D1D;
            border-bottom: 1px solid #8F1D1D;
            padding: 6px 0;
            margin-bottom: 6px;
          }
          .print-document-meta { font-size: 9pt; }
          .print-summary {
            display: flex !important;
            justify-content: space-between;
            gap: 15px;
            font-size: 9pt;
            margin: 7px 0;
            padding: 7px 9px;
            border: 1px solid #d1d5db;
            background: #faf5f5 !important;
          }
          .notes-table-wrap { overflow: visible !important; width: 100% !important; }
          .notes-table {
            width: 100% !important;
            min-width: 0 !important;
            border-collapse: collapse !important;
            table-layout: auto;
          }
          .notes-table thead { display: table-header-group !important; }
          .notes-table tfoot { display: table-footer-group !important; }
          .notes-table tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .notes-table th, .notes-table td {
            visibility: visible !important;
            border: 1px solid #777 !important;
            padding: 6px 5px !important;
            font-size: 8pt !important;
            color: #111 !important;
            overflow-wrap: anywhere;
          }
          .notes-table th {
            background: #5F0F0F !important;
            color: #fff !important;
          }
          .notes-table tbody tr:nth-child(even) { background: #faf5f5 !important; }
          .notes-table .strong { color: #8F1D1D !important; }
          .print-signatures {
            display: flex !important;
            justify-content: space-between;
            gap: 45px;
            margin: 28px 8px 0;
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .print-signatures > div {
            width: 42%;
            min-height: 65px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 38px;
            font-size: 9pt;
          }
          .print-signatures span { font-size: 8pt; color: #444 !important; }
          .print-footer {
            display: block !important;
            margin-top: 14px;
            padding-top: 5px;
            border-top: 1px solid #aaa;
            text-align: center;
            font-size: 7pt;
            color: #555 !important;
          }
        }
      `}</style>
    </main>
  )
}

const pageStyle: CSSProperties = {
  background: "#f5f6f8",
  minHeight: "100vh",
  padding: 20,
  color: "#171717",
  fontFamily: "Inter, system-ui, sans-serif",
  boxSizing: "border-box",
}

const containerStyle: CSSProperties = { maxWidth: 1250, margin: "auto" }
const screenHeaderStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 14,
  marginBottom: 20,
}
const statsGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
  gap: 12,
  marginBottom: 16,
}
const statValueStyle: CSSProperties = { margin: "8px 0 0", fontSize: 26, fontWeight: 800 }
const mutedStyle: CSSProperties = { color: "#6b7280", fontSize: 13 }
const sectionTitleStyle: CSSProperties = { margin: "0 0 14px", fontSize: 19, fontWeight: 800 }
const formGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
  gap: 12,
}
const fieldLabelStyle: CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 700,
  color: "#374151",
}
const reportToolbarStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap",
  marginBottom: 15,
}
const errorStyle: CSSProperties = {
  background: "#fee2e2",
  padding: 12,
  color: "#991b1b",
  borderRadius: 9,
}
const successStyle: CSSProperties = {
  background: "#dcfce7",
  padding: 12,
  color: "#166534",
  borderRadius: 9,
}
