import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"
import { supabase } from "./lib/supabaseClient"

type NotesProps = { establishmentId: string; onBack: () => void }

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  annee_scolaire: string | null
}

type Matiere = { id: string; nom: string; code: string | null; coefficient: number | null }

type Note = {
  id: string
  establishment_id: string
  eleve_id: string
  matiere_id: string
  classe_id: string
  periode: string | null
  note: number
  note_max: number
  coefficient: number
  observation: string | null
  created_at: string
}

type FormData = {
  eleve_id: string
  classe_id: string
  matiere_id: string
  periode: string
  note: string
  note_max: string
  coefficient: string
  observation: string
}

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const BLACK = "#111111"
const WHITE = "#FFFFFF"
const GRAY = "#F5F5F5"
const BORDER = "rgba(17,17,17,.12)"

const emptyForm: FormData = {
  eleve_id: "",
  classe_id: "",
  matiere_id: "",
  periode: "Trimestre 1",
  note: "",
  note_max: "20",
  coefficient: "1",
  observation: "",
}

function fullName(e?: Eleve) {
  if (!e) return "Élève inconnu"
  return [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ")
}

function percentage(note: number, max: number) {
  return max > 0 ? (note / max) * 100 : 0
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value)
}

export default function Notes({ establishmentId, onBack }: NotesProps) {
  const [notes, setNotes] = useState<Note[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [search, setSearch] = useState("")
  const [filterClasse, setFilterClasse] = useState("toutes")
  const [filterMatiere, setFilterMatiere] = useState("toutes")
  const [filterPeriode, setFilterPeriode] = useState("toutes")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [details, setDetails] = useState<Note | null>(null)
  const [form, setForm] = useState<FormData>({ ...emptyForm })

  async function loadData() {
    setLoading(true)
    setError("")
    try {
      const [notesResult, elevesResult, classesResult, matieresResult] = await Promise.all([
        supabase.from("notes").select("id, establishment_id, eleve_id, matiere_id, classe_id, periode, note, note_max, coefficient, observation, created_at").eq("establishment_id", establishmentId).order("created_at", { ascending: false }),
        supabase.from("eleves").select("id, nom, postnom, prenom, matricule, classe_id").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
        supabase.from("classes").select("id, nom, niveau, section, annee_scolaire").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
        supabase.from("matieres").select("id, nom, code, coefficient").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
      ])
      if (notesResult.error) throw notesResult.error
      if (elevesResult.error) throw elevesResult.error
      if (classesResult.error) throw classesResult.error
      if (matieresResult.error) throw matieresResult.error
      setNotes((notesResult.data ?? []) as Note[])
      setEleves((elevesResult.data ?? []) as Eleve[])
      setClasses((classesResult.data ?? []) as Classe[])
      setMatieres((matieresResult.data ?? []) as Matiere[])
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Impossible de charger les données des notes.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadData() }, [establishmentId])

  const periodes = useMemo(() => {
    const values = new Set<string>()
    notes.forEach((n) => n.periode && values.add(n.periode))
    if (values.size === 0) ["Trimestre 1", "Trimestre 2", "Trimestre 3"].forEach((p) => values.add(p))
    return Array.from(values)
  }, [notes])

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notes.filter((item) => {
      const eleve = eleves.find((e) => e.id === item.eleve_id)
      const matiere = matieres.find((m) => m.id === item.matiere_id)
      const classe = classes.find((c) => c.id === item.classe_id)
      const haystack = [fullName(eleve), eleve?.matricule, matiere?.nom, classe?.nom, item.periode, item.observation].filter(Boolean).join(" ").toLowerCase()
      return (!q || haystack.includes(q)) &&
        (filterClasse === "toutes" || item.classe_id === filterClasse) &&
        (filterMatiere === "toutes" || item.matiere_id === filterMatiere) &&
        (filterPeriode === "toutes" || item.periode === filterPeriode)
    })
  }, [notes, eleves, matieres, classes, search, filterClasse, filterMatiere, filterPeriode])

  const stats = useMemo(() => ({
    total: notes.length,
    actifs: notes.length,
    eleves: new Set(notes.map((n) => n.eleve_id)).size,
    matieres: new Set(notes.map((n) => n.matiere_id)).size,
    classes: new Set(notes.map((n) => n.classe_id)).size,
    moyenne: notes.length ? notes.reduce((s, n) => s + percentage(Number(n.note), Number(n.note_max)), 0) / notes.length : 0,
  }), [notes])

  function openCreate() {
    setEditingId(null)
    setForm({ ...emptyForm })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function openEdit(note: Note) {
    setEditingId(note.id)
    setForm({
      eleve_id: note.eleve_id,
      classe_id: note.classe_id,
      matiere_id: note.matiere_id,
      periode: note.periode || "Trimestre 1",
      note: String(note.note),
      note_max: String(note.note_max),
      coefficient: String(note.coefficient),
      observation: note.observation || "",
    })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function closeForm() {
    if (saving) return
    setShowForm(false)
    setEditingId(null)
    setForm({ ...emptyForm })
  }

  function handleEleveChange(value: string) {
    const eleve = eleves.find((e) => e.id === value)
    setForm((f) => ({ ...f, eleve_id: value, classe_id: eleve?.classe_id || f.classe_id }))
  }

  async function saveNote(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setMessage("")
    try {
      const note = Number(form.note)
      const noteMax = Number(form.note_max)
      const coefficient = Number(form.coefficient)
      if (!form.eleve_id || !form.classe_id || !form.matiere_id) throw new Error("Veuillez sélectionner l'élève, la classe et la matière.")
      if (!Number.isFinite(note) || !Number.isFinite(noteMax) || noteMax <= 0 || note < 0 || note > noteMax) throw new Error("La note et le barème sont invalides.")
      if (!Number.isFinite(coefficient) || coefficient <= 0) throw new Error("Le coefficient doit être supérieur à 0.")
      const payload = {
        establishment_id: establishmentId,
        eleve_id: form.eleve_id,
        matiere_id: form.matiere_id,
        classe_id: form.classe_id,
        periode: form.periode.trim() || null,
        note,
        note_max: noteMax,
        coefficient,
        observation: form.observation.trim() || null,
      }
      if (editingId) {
        const { error } = await supabase.from("notes").update(payload).eq("id", editingId).eq("establishment_id", establishmentId)
        if (error) throw error
        setMessage("Note modifiée avec succès.")
      } else {
        const { error } = await supabase.from("notes").insert(payload)
        if (error) throw error
        setMessage("Note enregistrée avec succès.")
      }
      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer la note.")
    } finally {
      setSaving(false)
    }
  }

  async function deleteNote(note: Note) {
    if (!window.confirm(`Supprimer la note de ${fullName(eleves.find((e) => e.id === note.eleve_id))} ?`)) return
    try {
      const { error } = await supabase.from("notes").delete().eq("id", note.id).eq("establishment_id", establishmentId)
      if (error) throw error
      setNotes((current) => current.filter((n) => n.id !== note.id))
      setMessage("Note supprimée avec succès.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de supprimer la note.")
    }
  }

  const input: CSSProperties = { width: "100%", padding: "12px 14px", border: `1px solid ${BORDER}`, borderRadius: 10, background: WHITE, color: BLACK, boxSizing: "border-box" }
  const button: CSSProperties = { border: 0, borderRadius: 10, padding: "11px 16px", cursor: "pointer", fontWeight: 800 }

  return (
    <div style={{ minHeight: "100vh", background: WHITE, color: BLACK, padding: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", marginBottom: 22, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button onClick={onBack} style={{ ...button, background: BLACK, color: WHITE }}>← Retour</button>
          <div><h1 style={{ margin: 0, color: RED_DARK }}>📝 Notes</h1><p style={{ margin: "6px 0 0", color: "#555" }}>Gestion des notes des élèves.</p></div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => void loadData()} style={{ ...button, background: GRAY, color: BLACK }}>↻ Actualiser</button>
          <button onClick={() => window.print()} style={{ ...button, background: GRAY, color: BLACK }}>🖨️ Imprimer</button>
          <button onClick={openCreate} style={{ ...button, background: RED, color: WHITE }}>+ Ajouter une note</button>
        </div>
      </header>

      {message && <div style={{ padding: 12, marginBottom: 14, borderRadius: 10, background: "#E9F7EF", color: "#14532D" }}>✓ {message}</div>}
      {error && <div style={{ padding: 12, marginBottom: 14, borderRadius: 10, background: "#FDECEC", color: RED_DARK }}>⚠️ {error}</div>}

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginBottom: 18 }}>
        {[['📝','Total notes',stats.total],['🟢','Actives',stats.actifs],['👨‍🎓','Élèves',stats.eleves],['📚','Matières',stats.matieres],['🏫','Classes',stats.classes],['📊','Moyenne',`${formatNumber(stats.moyenne)}%`]].map(([icon,label,value]) => <div key={String(label)} style={{ border: `1px solid ${BORDER}`, borderRadius: 14, padding: 16, background: GRAY }}><div>{icon} {label}</div><strong style={{ display: "block", fontSize: 24, marginTop: 7 }}>{value}</strong></div>)}
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "minmax(220px,2fr) repeat(3,minmax(150px,1fr))", gap: 10, padding: 14, border: `1px solid ${BORDER}`, borderRadius: 14, marginBottom: 18 }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un élève, matricule, matière..." style={input} />
        <select value={filterClasse} onChange={(e) => setFilterClasse(e.target.value)} style={input}><option value="toutes">Toutes les classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <select value={filterMatiere} onChange={(e) => setFilterMatiere(e.target.value)} style={input}><option value="toutes">Toutes les matières</option>{matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
        <select value={filterPeriode} onChange={(e) => setFilterPeriode(e.target.value)} style={input}><option value="toutes">Toutes les périodes</option>{periodes.map((p) => <option key={p} value={p}>{p}</option>)}</select>
      </section>

      <section style={{ border: `1px solid ${BORDER}`, borderRadius: 14, overflow: "auto" }}>
        {loading ? <div style={{ padding: 30 }}>Chargement...</div> : filteredNotes.length === 0 ? <div style={{ padding: 40, textAlign: "center" }}>Aucune note enregistrée.</div> : <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}><thead><tr>{["Élève","Classe","Matière","Période","Note","%","Coeff.","Actions"].map((h) => <th key={h} style={{ padding: 12, textAlign: "left", background: RED_DARK, color: WHITE }}>{h}</th>)}</tr></thead><tbody>{filteredNotes.map((n) => { const e = eleves.find((x) => x.id === n.eleve_id); const c = classes.find((x) => x.id === n.classe_id); const m = matieres.find((x) => x.id === n.matiere_id); return <tr key={n.id}><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{fullName(e)}<br/><small>{e?.matricule || ""}</small></td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{c?.nom || "—"}</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{m?.nom || "—"}</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{n.periode || "—"}</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{formatNumber(n.note)} / {formatNumber(n.note_max)}</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>{formatNumber(percentage(n.note,n.note_max))}%</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}>× {formatNumber(n.coefficient)}</td><td style={{ padding: 12, borderTop: `1px solid ${BORDER}` }}><button onClick={() => setDetails(n)} style={{ ...button, background: GRAY, marginRight: 6 }}>Voir</button><button onClick={() => openEdit(n)} style={{ ...button, background: BLACK, color: WHITE, marginRight: 6 }}>Modifier</button><button onClick={() => void deleteNote(n)} style={{ ...button, background: RED, color: WHITE }}>Supprimer</button></td></tr>})}</tbody></table>}
      </section>

      {showForm && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 1000 }}><form onSubmit={saveNote} style={{ width: "min(720px,100%)", maxHeight: "90vh", overflow: "auto", background: WHITE, borderRadius: 16, padding: 22 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}><h2 style={{ margin: 0 }}>{editingId ? "Modifier la note" : "Nouvelle note"}</h2><button type="button" onClick={closeForm} style={{ ...button, background: GRAY }}>×</button></div><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>Classe<select value={form.classe_id} onChange={(e) => setForm((f) => ({ ...f, classe_id: e.target.value, eleve_id: "" }))} style={input} required><option value="">Sélectionner</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.niveau ? ` — ${c.niveau}` : ""}</option>)}</select></label>
        <label>Élève<select value={form.eleve_id} onChange={(e) => handleEleveChange(e.target.value)} style={input} required><option value="">Sélectionner</option>{eleves.filter((e) => !form.classe_id || e.classe_id === form.classe_id).map((e) => <option key={e.id} value={e.id}>{fullName(e)}{e.matricule ? ` — ${e.matricule}` : ""}</option>)}</select></label>
        <label>Matière<select value={form.matiere_id} onChange={(e) => { const m=matieres.find(x=>x.id===e.target.value); setForm((f)=>({...f,matiere_id:e.target.value,coefficient:m?.coefficient ? String(m.coefficient) : f.coefficient})) }} style={input} required><option value="">Sélectionner</option>{matieres.map((m)=><option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
        <label>Période<select value={form.periode} onChange={(e)=>setForm((f)=>({...f,periode:e.target.value}))} style={input}><option>Trimestre 1</option><option>Trimestre 2</option><option>Trimestre 3</option><option>Semestre 1</option><option>Semestre 2</option><option>Examen</option></select></label>
        <label>Note<input type="number" min="0" step="0.01" value={form.note} onChange={(e)=>setForm((f)=>({...f,note:e.target.value}))} style={input} required/></label>
        <label>Note maximale<input type="number" min="0.01" step="0.01" value={form.note_max} onChange={(e)=>setForm((f)=>({...f,note_max:e.target.value}))} style={input} required/></label>
        <label>Coefficient<input type="number" min="0.01" step="0.01" value={form.coefficient} onChange={(e)=>setForm((f)=>({...f,coefficient:e.target.value}))} style={input} required/></label>
        <label style={{ gridColumn: "1 / -1" }}>Observation<textarea value={form.observation} onChange={(e)=>setForm((f)=>({...f,observation:e.target.value}))} style={{...input,minHeight:90}}/></label>
      </div><div style={{ display:"flex",justifyContent:"flex-end",gap:8,marginTop:18 }}><button type="button" onClick={closeForm} style={{...button,background:GRAY}}>Annuler</button><button type="submit" disabled={saving} style={{...button,background:RED,color:WHITE}}>{saving ? "Enregistrement..." : "Enregistrer"}</button></div></form></div>}

      {details && <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:20,zIndex:1000 }}><div style={{ width:"min(560px,100%)",background:WHITE,borderRadius:16,padding:22 }}><div style={{display:"flex",justifyContent:"space-between"}}><h2 style={{marginTop:0}}>Détail de la note</h2><button onClick={()=>setDetails(null)} style={{...button,background:GRAY}}>×</button></div><p><strong>Élève :</strong> {fullName(eleves.find((e)=>e.id===details.eleve_id))}</p><p><strong>Classe :</strong> {classes.find((c)=>c.id===details.classe_id)?.nom || "—"}</p><p><strong>Matière :</strong> {matieres.find((m)=>m.id===details.matiere_id)?.nom || "—"}</p><p><strong>Période :</strong> {details.periode || "—"}</p><p><strong>Note :</strong> {formatNumber(details.note)} / {formatNumber(details.note_max)} ({formatNumber(percentage(details.note,details.note_max))}%)</p><p><strong>Coefficient :</strong> × {formatNumber(details.coefficient)}</p><p><strong>Observation :</strong> {details.observation || "—"}</p></div></div>}
    </div>
  )
}
