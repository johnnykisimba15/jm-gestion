import { useCallback, useEffect, useMemo, useState, type FormEvent, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = { establishmentId: string; onBack: () => void }
type Statut = "brouillon" | "publiee" | "terminee" | "annulee"
type Evaluation = {
  id: string; establishment_id: string; classe_id: string; matiere_id: string
  titre: string; description: string | null; instructions: string | null
  date_debut: string; date_fin: string; duree_minutes: number
  note_max: number; seuil_reussite: number; max_tentatives: number
  melanger_questions: boolean; afficher_correction: boolean; statut: Statut
  created_at: string; updated_at?: string
}
type Classe = { id: string; nom: string; niveau: string | null; section: string | null; actif: boolean | null }
type Matiere = { id: string; nom: string; code: string | null; actif: boolean | null }
type QuestionType = "qcm" | "vrai_faux" | "texte" | "nombre"
type Question = {
  id: string; evaluation_id: string; type_question: QuestionType; enonce: string
  points: number; ordre: number; obligatoire: boolean; explication: string | null
}
type Option = { id: string; question_id: string; texte: string; est_correcte: boolean; ordre: number }
type EvaluationForm = {
  titre: string; description: string; instructions: string; classe_id: string; matiere_id: string
  date_debut: string; date_fin: string; duree_minutes: string; note_max: string
  seuil_reussite: string; max_tentatives: string; melanger_questions: boolean
  afficher_correction: boolean; statut: Statut
}
type QuestionForm = { type_question: QuestionType; enonce: string; points: string; obligatoire: boolean; explication: string; options: { texte: string; est_correcte: boolean }[] }

const emptyEvaluation: EvaluationForm = {
  titre: "", description: "", instructions: "", classe_id: "", matiere_id: "",
  date_debut: "", date_fin: "", duree_minutes: "60", note_max: "20",
  seuil_reussite: "10", max_tentatives: "1", melanger_questions: false,
  afficher_correction: true, statut: "brouillon",
}
const emptyQuestion: QuestionForm = {
  type_question: "qcm", enonce: "", points: "1", obligatoire: true, explication: "",
  options: [{ texte: "", est_correcte: false }, { texte: "", est_correcte: false }],
}
const styles: Record<string, CSSProperties> = {
  page: { minHeight: "100vh", background: "#f4f7fb", padding: 24, color: "#172033", fontFamily: "Inter,system-ui,sans-serif", boxSizing: "border-box" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 22 },
  title: { fontSize: 26, fontWeight: 800 }, muted: { color: "#64748b", fontSize: 13 },
  button: { border: 0, borderRadius: 9, padding: "10px 14px", background: "#2563eb", color: "white", cursor: "pointer", fontWeight: 700 },
  secondary: { border: "1px solid #dbe3ef", borderRadius: 9, padding: "9px 13px", background: "white", color: "#334155", cursor: "pointer", fontWeight: 600 },
  danger: { border: "1px solid #fecaca", borderRadius: 8, padding: "8px 11px", background: "#fff1f2", color: "#b91c1c", cursor: "pointer" },
  card: { background: "white", border: "1px solid #e5eaf1", borderRadius: 13, padding: 18, marginBottom: 16 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12 },
  input: { width: "100%", boxSizing: "border-box", padding: "10px 11px", border: "1px solid #cbd5e1", borderRadius: 8, background: "white", color: "#172033" },
  label: { display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 },
  field: { marginBottom: 14 }, tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 760 },
  th: { textAlign: "left", padding: 12, background: "#f8fafc", color: "#475569", fontSize: 12, borderBottom: "1px solid #e5e7eb" },
  td: { padding: 12, borderBottom: "1px solid #edf1f6", fontSize: 14, verticalAlign: "middle" },
  badge: { display: "inline-block", borderRadius: 20, padding: "4px 9px", fontSize: 12, fontWeight: 700, background: "#e2e8f0", color: "#334155" },
  overlay: { position: "fixed", inset: 0, zIndex: 50, background: "rgba(15,23,42,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" },
  modal: { background: "white", borderRadius: 14, width: "min(760px,100%)", maxHeight: "92vh", overflowY: "auto", padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,.2)" },
  modalTitle: { margin: "0 0 18px", fontSize: 20, fontWeight: 800 },
  actions: { display: "flex", gap: 8, flexWrap: "wrap" },
  message: { padding: 12, borderRadius: 9, marginBottom: 14, background: "#ecfdf5", color: "#047857" },
  error: { padding: 12, borderRadius: 9, marginBottom: 14, background: "#fef2f2", color: "#b91c1c" },
}

function localInputDate(value?: string) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  const offset = d.getTimezoneOffset()
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 16)
}
function labelStatus(s: Statut) {
  return ({ brouillon: "Brouillon", publiee: "Publiée", terminee: "Terminée", annulee: "Annulée" })[s]
}

export default function EvaluationsEnLigne({ establishmentId, onBack }: Props) {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [options, setOptions] = useState<Option[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("tous")
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState<EvaluationForm>(emptyEvaluation)
  const [selected, setSelected] = useState<Evaluation | null>(null)
  const [questionOpen, setQuestionOpen] = useState(false)
  const [questionEditing, setQuestionEditing] = useState<string | null>(null)
  const [questionForm, setQuestionForm] = useState<QuestionForm>(emptyQuestion)

  const loadData = useCallback(async () => {
    if (!establishmentId) { setError("Établissement non identifié."); setLoading(false); return }
    setLoading(true); setError("")
    try {
      const [e, c, m] = await Promise.all([
        supabase.from("evaluations").select("*").eq("establishment_id", establishmentId).order("created_at", { ascending: false }),
        supabase.from("classes").select("id,nom,niveau,section,actif").eq("establishment_id", establishmentId).order("nom"),
        supabase.from("matieres").select("id,nom,code,actif").eq("establishment_id", establishmentId).order("nom"),
      ])
      if (e.error) throw e.error
      if (c.error) throw c.error
      if (m.error) throw m.error
      setEvaluations((e.data ?? []) as Evaluation[])
      setClasses((c.data ?? []) as Classe[])
      setMatieres((m.data ?? []) as Matiere[])
    } catch (err) {
      console.error(err); setError(err instanceof Error ? err.message : "Chargement impossible.")
    } finally { setLoading(false) }
  }, [establishmentId])

  useEffect(() => { void loadData() }, [loadData])

  const loadQuestions = useCallback(async (evaluationId: string) => {
    const q = await supabase.from("evaluation_questions").select("*").eq("establishment_id", establishmentId).eq("evaluation_id", evaluationId).order("ordre")
    if (q.error) throw q.error
    const rows = (q.data ?? []) as Question[]
    setQuestions(rows)
    if (rows.length) {
      const o = await supabase.from("evaluation_options").select("*").eq("establishment_id", establishmentId).in("question_id", rows.map(x => x.id)).order("ordre")
      if (o.error) throw o.error
      setOptions((o.data ?? []) as Option[])
    } else setOptions([])
  }, [establishmentId])

  const filtered = useMemo(() => evaluations.filter(e => {
    const term = search.trim().toLowerCase()
    const c = classes.find(x => x.id === e.classe_id)
    const m = matieres.find(x => x.id === e.matiere_id)
    const haystack = [e.titre, e.description ?? "", c?.nom ?? "", m?.nom ?? ""].join(" ").toLowerCase()
    return (!term || haystack.includes(term)) && (statusFilter === "tous" || e.statut === statusFilter)
  }), [evaluations, classes, matieres, search, statusFilter])

  function openCreate() {
    setEditing(null)
    const now = new Date()
    const later = new Date(now.getTime() + 60 * 60 * 1000)
    setForm({ ...emptyEvaluation, date_debut: localInputDate(now.toISOString()), date_fin: localInputDate(later.toISOString()) })
    setError(""); setNotice(""); setFormOpen(true)
  }
  function openEdit(e: Evaluation) {
    setEditing(e.id)
    setForm({
      titre: e.titre, description: e.description ?? "", instructions: e.instructions ?? "",
      classe_id: e.classe_id, matiere_id: e.matiere_id, date_debut: localInputDate(e.date_debut),
      date_fin: localInputDate(e.date_fin), duree_minutes: String(e.duree_minutes),
      note_max: String(e.note_max), seuil_reussite: String(e.seuil_reussite),
      max_tentatives: String(e.max_tentatives), melanger_questions: e.melanger_questions,
      afficher_correction: e.afficher_correction, statut: e.statut,
    })
    setError(""); setNotice(""); setFormOpen(true)
  }

  async function saveEvaluation(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); setError(""); setNotice("")
    if (!form.titre.trim() || !form.classe_id || !form.matiere_id || !form.date_debut || !form.date_fin) {
      setError("Complète le titre, la classe, la matière et les deux dates."); return
    }
    const start = new Date(form.date_debut), end = new Date(form.date_fin)
    const duration = Number(form.duree_minutes), max = Number(form.note_max), pass = Number(form.seuil_reussite), attempts = Number(form.max_tentatives)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) { setError("La date de fin doit être postérieure à la date de début."); return }
    if (![duration, max, pass, attempts].every(Number.isFinite) || duration <= 0 || max <= 0 || pass < 0 || pass > max || attempts < 1) { setError("Vérifie la durée, la note maximale, le seuil et le nombre de tentatives."); return }
    setSaving(true)
    const payload = {
      establishment_id: establishmentId, titre: form.titre.trim(),
      description: form.description.trim() || null, instructions: form.instructions.trim() || null,
      classe_id: form.classe_id, matiere_id: form.matiere_id,
      date_debut: start.toISOString(), date_fin: end.toISOString(),
      duree_minutes: duration, note_max: max, seuil_reussite: pass, max_tentatives: attempts,
      melanger_questions: form.melanger_questions, afficher_correction: form.afficher_correction,
      statut: form.statut,
    }
    try {
      const result = editing
        ? await supabase.from("evaluations").update(payload).eq("id", editing).eq("establishment_id", establishmentId).select("id").maybeSingle()
        : await supabase.from("evaluations").insert(payload).select("id").single()
      if (result.error) throw result.error
      if (!result.data?.id) throw new Error("Aucune évaluation n’a été enregistrée. Vérifie les autorisations.")
      setFormOpen(false); setNotice(editing ? "Évaluation modifiée." : "Évaluation créée.")
      await loadData()
    } catch (err) { console.error(err); setError(err instanceof Error ? err.message : "Enregistrement impossible.") }
    finally { setSaving(false) }
  }

  async function deleteEvaluation(e: Evaluation) {
    if (!window.confirm(`Supprimer « ${e.titre} » et ses questions ?`)) return
    setError(""); setNotice("")
    try {
      const r = await supabase.from("evaluations").delete().eq("id", e.id).eq("establishment_id", establishmentId).select("id")
      if (r.error) throw r.error
      if (!r.data?.length) throw new Error("Suppression non effectuée : vérifie les droits d’accès.")
      if (selected?.id === e.id) { setSelected(null); setQuestions([]); setOptions([]) }
      setNotice("Évaluation supprimée."); await loadData()
    } catch (err) { setError(err instanceof Error ? err.message : "Suppression impossible.") }
  }

  async function updateStatus(e: Evaluation, statut: Statut) {
    setError(""); setNotice("")
    try {
      const r = await supabase.from("evaluations").update({ statut }).eq("id", e.id).eq("establishment_id", establishmentId).select("id").maybeSingle()
      if (r.error) throw r.error
      if (!r.data) throw new Error("Statut non modifié. Vérifie les autorisations.")
      setNotice(`Statut : ${labelStatus(statut)}.`); await loadData()
      if (selected?.id === e.id) setSelected({ ...selected, statut })
    } catch (err) { setError(err instanceof Error ? err.message : "Modification du statut impossible.") }
  }

  async function openDetails(e: Evaluation) {
    setSelected(e); setError(""); setNotice("")
    try { await loadQuestions(e.id) }
    catch (err) { setError(err instanceof Error ? err.message : "Impossible de charger les questions.") }
  }

  function startQuestionEdit(q?: Question) {
    setQuestionEditing(q?.id ?? null)
    const opts = q ? options.filter(o => o.question_id === q.id).sort((a,b) => a.ordre-b.ordre) : []
    setQuestionForm(q ? {
      type_question: q.type_question, enonce: q.enonce, points: String(q.points),
      obligatoire: q.obligatoire, explication: q.explication ?? "",
      options: opts.length ? opts.map(o => ({ texte: o.texte, est_correcte: o.est_correcte })) : emptyQuestion.options,
    } : emptyQuestion)
    setQuestionOpen(true); setError("")
  }

  async function saveQuestion(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); if (!selected) return
    setError("")
    const points = Number(questionForm.points)
    if (!questionForm.enonce.trim() || !Number.isFinite(points) || points <= 0) { setError("Saisis l’énoncé et un nombre de points positif."); return }
    const needsOptions = questionForm.type_question === "qcm" || questionForm.type_question === "vrai_faux"
    const cleanOptions = questionForm.type_question === "vrai_faux"
      ? [{ texte: "Vrai", est_correcte: questionForm.options[0]?.est_correcte ?? false }, { texte: "Faux", est_correcte: questionForm.options[1]?.est_correcte ?? false }]
      : questionForm.options.filter(o => o.texte.trim()).map(o => ({ texte: o.texte.trim(), est_correcte: o.est_correcte }))
    if (needsOptions && (cleanOptions.length < 2 || cleanOptions.filter(o => o.est_correcte).length !== 1)) {
      setError("Pour un QCM ou Vrai/Faux, ajoute au moins deux choix et coche une seule bonne réponse."); return
    }
    setSaving(true)
    try {
      const payload = {
        establishment_id: establishmentId, evaluation_id: selected.id,
        type_question: questionForm.type_question, enonce: questionForm.enonce.trim(),
        points, ordre: questionEditing ? (questions.find(q => q.id === questionEditing)?.ordre ?? questions.length + 1) : questions.length + 1,
        obligatoire: questionForm.obligatoire, explication: questionForm.explication.trim() || null,
      }
      let questionId = questionEditing
      if (questionEditing) {
        const r = await supabase.from("evaluation_questions").update(payload).eq("id", questionEditing).eq("establishment_id", establishmentId).select("id").maybeSingle()
        if (r.error) throw r.error
        if (!r.data) throw new Error("Question non modifiée.")
      } else {
        const r = await supabase.from("evaluation_questions").insert(payload).select("id").single()
        if (r.error) throw r.error
        questionId = r.data.id
      }
      if (needsOptions && questionId) {
        if (questionEditing) {
          const del = await supabase.from("evaluation_options").delete().eq("question_id", questionId).eq("establishment_id", establishmentId)
          if (del.error) throw del.error
        }
        const rows = cleanOptions.map((o, i) => ({ establishment_id: establishmentId, question_id: questionId, texte: o.texte, est_correcte: o.est_correcte, ordre: i + 1 }))
        const ins = await supabase.from("evaluation_options").insert(rows)
        if (ins.error) throw ins.error
      } else if (questionEditing && questionId) {
        const del = await supabase.from("evaluation_options").delete().eq("question_id", questionId).eq("establishment_id", establishmentId)
        if (del.error) throw del.error
      }
      setQuestionOpen(false); setNotice(questionEditing ? "Question modifiée." : "Question ajoutée.")
      await loadQuestions(selected.id)
    } catch (err) { console.error(err); setError(err instanceof Error ? err.message : "Enregistrement de la question impossible.") }
    finally { setSaving(false) }
  }

  async function deleteQuestion(q: Question) {
    if (!window.confirm("Supprimer cette question ?")) return
    try {
      const r = await supabase.from("evaluation_questions").delete().eq("id", q.id).eq("establishment_id", establishmentId).select("id")
      if (r.error) throw r.error
      if (!r.data?.length) throw new Error("Question non supprimée.")
      if (selected) await loadQuestions(selected.id)
      setNotice("Question supprimée.")
    } catch (err) { setError(err instanceof Error ? err.message : "Suppression impossible.") }
  }

  const setField = <K extends keyof EvaluationForm>(key: K, value: EvaluationForm[K]) => setForm(old => ({ ...old, [key]: value }))

  return <main style={styles.page}>
    <header style={styles.header}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button style={styles.secondary} onClick={onBack}>← Retour</button>
        <div><div style={styles.title}>Évaluations en ligne</div><div style={styles.muted}>Création, publication et gestion des questions</div></div>
      </div>
      <div style={styles.actions}>
        <button style={styles.secondary} onClick={() => void loadData()}>↻ Actualiser</button>
        <button style={styles.button} onClick={openCreate}>+ Nouvelle évaluation</button>
      </div>
    </header>

    {notice && <div style={styles.message}>{notice}</div>}
    {error && <div style={styles.error}>{error}</div>}

    <section style={styles.grid}>
      {[
        ["Total", evaluations.length],
        ["Brouillons", evaluations.filter(e => e.statut === "brouillon").length],
        ["Publiées", evaluations.filter(e => e.statut === "publiee").length],
        ["Terminées", evaluations.filter(e => e.statut === "terminee").length],
      ].map(([label, value]) => <div key={String(label)} style={styles.card}><div style={styles.muted}>{label}</div><div style={{ fontSize: 25, fontWeight: 800 }}>{value}</div></div>)}
    </section>

    <section style={styles.card}>
      <div style={{ ...styles.grid, gridTemplateColumns: "2fr 1fr" }}>
        <input style={styles.input} placeholder="Rechercher par titre, classe ou matière..." value={search} onChange={e => setSearch(e.target.value)} />
        <select style={styles.input} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="tous">Tous les statuts</option>
          <option value="brouillon">Brouillons</option><option value="publiee">Publiées</option>
          <option value="terminee">Terminées</option><option value="annulee">Annulées</option>
        </select>
      </div>
    </section>

    <section style={styles.card}>
      <h2 style={{ marginTop: 0 }}>Liste des évaluations ({filtered.length})</h2>
      {loading ? <p>Chargement…</p> : filtered.length === 0 ? <p style={styles.muted}>Aucune évaluation trouvée.</p> :
      <div style={styles.tableWrap}><table style={styles.table}>
        <thead><tr>{["Titre","Matière","Classe","Ouverture","Fermeture","Note max.","Statut","Actions"].map(x => <th key={x} style={styles.th}>{x}</th>)}</tr></thead>
        <tbody>{filtered.map(e => <tr key={e.id}>
          <td style={styles.td}><strong>{e.titre}</strong><div style={styles.muted}>{e.description}</div></td>
          <td style={styles.td}>{matieres.find(m => m.id === e.matiere_id)?.nom ?? "—"}</td>
          <td style={styles.td}>{classes.find(c => c.id === e.classe_id)?.nom ?? "—"}</td>
          <td style={styles.td}>{new Date(e.date_debut).toLocaleString("fr-FR")}</td>
          <td style={styles.td}>{new Date(e.date_fin).toLocaleString("fr-FR")}</td>
          <td style={styles.td}>{e.note_max}</td>
          <td style={styles.td}><span style={styles.badge}>{labelStatus(e.statut)}</span></td>
          <td style={styles.td}><div style={styles.actions}>
            <button style={styles.secondary} onClick={() => void openDetails(e)}>Questions</button>
            <button style={styles.secondary} onClick={() => openEdit(e)}>Modifier</button>
            {e.statut === "brouillon" && <button style={styles.secondary} onClick={() => void updateStatus(e, "publiee")}>Publier</button>}
            {e.statut === "publiee" && <button style={styles.secondary} onClick={() => void updateStatus(e, "terminee")}>Terminer</button>}
            <button style={styles.danger} onClick={() => void deleteEvaluation(e)}>Supprimer</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>}
    </section>

    {formOpen && <div style={styles.overlay}><section style={styles.modal}>
      <h2 style={styles.modalTitle}>{editing ? "Modifier l’évaluation" : "Nouvelle évaluation"}</h2>
      <form onSubmit={saveEvaluation}>
        <div style={styles.field}><label style={styles.label}>Titre *</label><input style={styles.input} value={form.titre} onChange={e => setField("titre", e.target.value)} required /></div>
        <div style={styles.field}><label style={styles.label}>Description</label><textarea style={styles.input} rows={2} value={form.description} onChange={e => setField("description", e.target.value)} /></div>
        <div style={styles.grid}>
          <div style={styles.field}><label style={styles.label}>Classe *</label><select style={styles.input} value={form.classe_id} onChange={e => setField("classe_id", e.target.value)} required><option value="">Choisir…</option>{classes.map(c => <option key={c.id} value={c.id}>{c.nom}{c.niveau ? ` - ${c.niveau}` : ""}{c.section ? ` (${c.section})` : ""}</option>)}</select></div>
          <div style={styles.field}><label style={styles.label}>Matière *</label><select style={styles.input} value={form.matiere_id} onChange={e => setField("matiere_id", e.target.value)} required><option value="">Choisir…</option>{matieres.map(m => <option key={m.id} value={m.id}>{m.nom}{m.code ? ` (${m.code})` : ""}</option>)}</select></div>
          <div style={styles.field}><label style={styles.label}>Date de début *</label><input style={styles.input} type="datetime-local" value={form.date_debut} onChange={e => setField("date_debut", e.target.value)} required /></div>
          <div style={styles.field}><label style={styles.label}>Date de fin *</label><input style={styles.input} type="datetime-local" value={form.date_fin} onChange={e => setField("date_fin", e.target.value)} required /></div>
          <div style={styles.field}><label style={styles.label}>Durée (minutes)</label><input style={styles.input} type="number" min="1" value={form.duree_minutes} onChange={e => setField("duree_minutes", e.target.value)} /></div>
          <div style={styles.field}><label style={styles.label}>Note maximale</label><input style={styles.input} type="number" min="0.01" step="0.01" value={form.note_max} onChange={e => setField("note_max", e.target.value)} /></div>
          <div style={styles.field}><label style={styles.label}>Seuil de réussite</label><input style={styles.input} type="number" min="0" step="0.01" value={form.seuil_reussite} onChange={e => setField("seuil_reussite", e.target.value)} /></div>
          <div style={styles.field}><label style={styles.label}>Nombre de tentatives</label><input style={styles.input} type="number" min="1" value={form.max_tentatives} onChange={e => setField("max_tentatives", e.target.value)} /></div>
        </div>
        <div style={styles.field}><label style={styles.label}>Instructions pour les élèves</label><textarea style={styles.input} rows={3} value={form.instructions} onChange={e => setField("instructions", e.target.value)} /></div>
        <div style={styles.grid}>
          <label><input type="checkbox" checked={form.melanger_questions} onChange={e => setField("melanger_questions", e.target.checked)} /> Mélanger les questions</label>
          <label><input type="checkbox" checked={form.afficher_correction} onChange={e => setField("afficher_correction", e.target.checked)} /> Afficher la correction</label>
          <div style={styles.field}><label style={styles.label}>Statut</label><select style={styles.input} value={form.statut} onChange={e => setField("statut", e.target.value as Statut)}><option value="brouillon">Brouillon</option><option value="publiee">Publiée</option><option value="terminee">Terminée</option><option value="annulee">Annulée</option></select></div>
        </div>
        <div style={{ ...styles.actions, justifyContent: "flex-end", marginTop: 18 }}><button type="button" style={styles.secondary} onClick={() => setFormOpen(false)} disabled={saving}>Annuler</button><button style={styles.button} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button></div>
      </form>
    </section></div>}

    {selected && <div style={styles.overlay}><section style={styles.modal}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <div><h2 style={styles.modalTitle}>{selected.titre}</h2><p style={styles.muted}>Questions de l’évaluation · {questions.length}</p></div>
        <button style={styles.secondary} onClick={() => { setSelected(null); setQuestions([]); setOptions([]) }}>Fermer</button>
      </div>
      <div style={{ ...styles.actions, marginBottom: 16 }}><button style={styles.button} onClick={() => startQuestionEdit()}>+ Ajouter une question</button></div>
      {questions.length === 0 ? <p style={styles.muted}>Aucune question pour le moment.</p> : questions.map(q => <article key={q.id} style={{ border: "1px solid #e5eaf1", borderRadius: 10, padding: 14, marginBottom: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div><strong>{q.ordre}. {q.enonce}</strong><div style={styles.muted}>{q.type_question} · {q.points} point(s){q.obligatoire ? " · Obligatoire" : ""}</div></div>
          <div style={styles.actions}><button style={styles.secondary} onClick={() => startQuestionEdit(q)}>Modifier</button><button style={styles.danger} onClick={() => void deleteQuestion(q)}>Supprimer</button></div>
        </div>
        {options.filter(o => o.question_id === q.id).sort((a,b) => a.ordre-b.ordre).map(o => <div key={o.id} style={{ marginTop: 6, color: o.est_correcte ? "#15803d" : "#475569" }}>{o.est_correcte ? "✓ " : "• "}{o.texte}</div>)}
        {q.explication && <p style={styles.muted}>Explication : {q.explication}</p>}
      </article>)}
    </section></div>}

    {questionOpen && selected && <div style={styles.overlay}><section style={styles.modal}>
      <h2 style={styles.modalTitle}>{questionEditing ? "Modifier la question" : "Ajouter une question"}</h2>
      <form onSubmit={saveQuestion}>
        <div style={styles.field}><label style={styles.label}>Type de question</label><select style={styles.input} value={questionForm.type_question} onChange={e => setQuestionForm(f => ({ ...f, type_question: e.target.value as QuestionType, options: e.target.value === "vrai_faux" ? [{ texte: "Vrai", est_correcte: false }, { texte: "Faux", est_correcte: false }] : f.options }))}><option value="qcm">Choix multiple (QCM)</option><option value="vrai_faux">Vrai / Faux</option><option value="texte">Réponse texte</option><option value="nombre">Réponse numérique</option></select></div>
        <div style={styles.field}><label style={styles.label}>Énoncé *</label><textarea style={styles.input} rows={3} value={questionForm.enonce} onChange={e => setQuestionForm(f => ({ ...f, enonce: e.target.value }))} required /></div>
        <div style={styles.grid}><div style={styles.field}><label style={styles.label}>Points</label><input style={styles.input} type="number" min="0.01" step="0.01" value={questionForm.points} onChange={e => setQuestionForm(f => ({ ...f, points: e.target.value }))} /></div><label><input type="checkbox" checked={questionForm.obligatoire} onChange={e => setQuestionForm(f => ({ ...f, obligatoire: e.target.checked }))} /> Question obligatoire</label></div>
        {(questionForm.type_question === "qcm" || questionForm.type_question === "vrai_faux") && <div style={styles.field}>
          <label style={styles.label}>Choix de réponses (une seule bonne réponse)</label>
          {questionForm.options.map((o, i) => <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input style={{ ...styles.input, flex: 1 }} value={o.texte} disabled={questionForm.type_question === "vrai_faux"} onChange={e => setQuestionForm(f => ({ ...f, options: f.options.map((x, j) => j === i ? { ...x, texte: e.target.value } : x) }))} placeholder={`Choix ${i + 1}`} />
            <label style={{ whiteSpace: "nowrap", fontSize: 13 }}><input type="radio" name="bonne-reponse" checked={o.est_correcte} onChange={() => setQuestionForm(f => ({ ...f, options: f.options.map((x, j) => ({ ...x, est_correcte: j === i })) }))} /> Correcte</label>
            {questionForm.type_question === "qcm" && <button type="button" style={styles.danger} onClick={() => setQuestionForm(f => ({ ...f, options: f.options.filter((_, j) => j !== i) }))}>×</button>}
          </div>)}
          {questionForm.type_question === "qcm" && <button type="button" style={styles.secondary} onClick={() => setQuestionForm(f => ({ ...f, options: [...f.options, { texte: "", est_correcte: false }] }))}>+ Ajouter un choix</button>}
        </div>}
        <div style={styles.field}><label style={styles.label}>Explication (facultatif)</label><textarea style={styles.input} rows={2} value={questionForm.explication} onChange={e => setQuestionForm(f => ({ ...f, explication: e.target.value }))} /></div>
        <div style={{ ...styles.actions, justifyContent: "flex-end" }}><button type="button" style={styles.secondary} onClick={() => setQuestionOpen(false)} disabled={saving}>Annuler</button><button style={styles.button} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer la question"}</button></div>
      </form>
    </section></div>}
  </main>
}
