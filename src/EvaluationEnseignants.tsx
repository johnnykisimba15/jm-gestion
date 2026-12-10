import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type EvaluationEnseignantsProps = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean
}

type StatutEvaluation = "brouillon" | "validee"

type EvaluationEnseignant = {
  id: string
  establishment_id: string
  enseignant_id: string
  date_evaluation: string
  periode: string | null
  ponctualite: number
  discipline: number
  preparation_cours: number
  pedagogie: number
  resultats_eleves: number
  comportement_professionnel: number
  score_total: number
  appreciation: string | null
  points_forts: string | null
  axes_amelioration: string | null
  recommandations: string | null
  evaluateur: string | null
  statut: StatutEvaluation
  created_at: string
  updated_at: string
}

type EvaluationForm = {
  enseignant_id: string
  date_evaluation: string
  periode: string
  ponctualite: string
  discipline: string
  preparation_cours: string
  pedagogie: string
  resultats_eleves: string
  comportement_professionnel: string
  appreciation: string
  points_forts: string
  axes_amelioration: string
  recommandations: string
  evaluateur: string
}

type CritereKey =
  | "ponctualite"
  | "discipline"
  | "preparation_cours"
  | "pedagogie"
  | "resultats_eleves"
  | "comportement_professionnel"

const CRITERES: { key: CritereKey; label: string; aide: string }[] = [
  { key: "ponctualite", label: "Ponctualité et assiduité", aide: "Respect des horaires, présence et régularité" },
  { key: "discipline", label: "Discipline et gestion de classe", aide: "Respect du règlement et bonne tenue de la classe" },
  { key: "preparation_cours", label: "Préparation des cours", aide: "Préparation des leçons et maîtrise des contenus" },
  { key: "pedagogie", label: "Pédagogie et méthode d’enseignement", aide: "Clarté, participation et adaptation aux élèves" },
  { key: "resultats_eleves", label: "Suivi et résultats des élèves", aide: "Évaluation, accompagnement et progression des élèves" },
  { key: "comportement_professionnel", label: "Comportement professionnel", aide: "Éthique, collaboration et relation avec les élèves" },
]

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

const emptyForm = (): EvaluationForm => ({
  enseignant_id: "",
  date_evaluation: today(),
  periode: "",
  ponctualite: "10",
  discipline: "10",
  preparation_cours: "10",
  pedagogie: "10",
  resultats_eleves: "10",
  comportement_professionnel: "10",
  appreciation: "",
  points_forts: "",
  axes_amelioration: "",
  recommandations: "",
  evaluateur: "",
})

function nomComplet(e: Enseignant) {
  return [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ").trim()
}

function dateFR(value: string) {
  if (!value) return "—"
  const [y, m, d] = value.slice(0, 10).split("-")
  return y && m && d ? `${d}/${m}/${y}` : value
}

function noteColor(score: number) {
  if (score >= 80) return "#15803d"
  if (score >= 60) return "#b45309"
  return "#b91c1c"
}

function appreciationAutomatique(score: number) {
  if (score >= 90) return "Excellent"
  if (score >= 80) return "Très bien"
  if (score >= 70) return "Bien"
  if (score >= 60) return "Assez bien"
  if (score >= 50) return "Passable"
  return "Insuffisant"
}

// ============================================================
// COMPOSANT
// ============================================================

export default function EvaluationEnseignants({
  establishmentId,
  onBack,
}: EvaluationEnseignantsProps) {
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [evaluations, setEvaluations] = useState<EvaluationEnseignant[]>([])
  const [chargement, setChargement] = useState(true)
  const [actualisation, setActualisation] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState("")
  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState<"tous" | StatutEvaluation>("tous")
  const [filtreEnseignant, setFiltreEnseignant] = useState("tous")
  const [dateDebut, setDateDebut] = useState("")
  const [dateFin, setDateFin] = useState("")
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [editionId, setEditionId] = useState<string | null>(null)
  const [detail, setDetail] = useState<EvaluationEnseignant | null>(null)
  const [form, setForm] = useState<EvaluationForm>(emptyForm)

  const chargerDonnees = useCallback(async (modeActualisation = false) => {
    if (!establishmentId) {
      setErreur("Identifiant de l’établissement manquant.")
      setChargement(false)
      return
    }
    if (modeActualisation) setActualisation(true)
    else setChargement(true)
    setErreur("")

    try {
      const [enseignantsResult, evaluationsResult] = await Promise.all([
        supabase
          .from("enseignants")
          .select("id, nom, postnom, prenom, matricule, actif")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
        supabase
          .from("evaluations_enseignants")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_evaluation", { ascending: false })
          .order("created_at", { ascending: false }),
      ])

      if (enseignantsResult.error) {
        throw new Error(`Chargement des enseignants : ${enseignantsResult.error.message}`)
      }
      if (evaluationsResult.error) {
        throw new Error(`Chargement des évaluations : ${evaluationsResult.error.message}`)
      }
      setEnseignants((enseignantsResult.data ?? []) as Enseignant[])
      setEvaluations((evaluationsResult.data ?? []) as EvaluationEnseignant[])
    } catch (e) {
      console.error(e)
      setErreur(e instanceof Error ? e.message : "Impossible de charger les évaluations.")
    } finally {
      setChargement(false)
      setActualisation(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  const enseignantsMap = useMemo(() => {
    const map = new Map<string, Enseignant>()
    enseignants.forEach((e) => map.set(e.id, e))
    return map
  }, [enseignants])

  const evaluationsFiltrees = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr")
    return evaluations.filter((evaluation) => {
      const enseignant = enseignantsMap.get(evaluation.enseignant_id)
      const nom = enseignant ? nomComplet(enseignant) : "Enseignant inconnu"
      const texte = `${nom} ${enseignant?.matricule ?? ""} ${evaluation.periode ?? ""} ${evaluation.appreciation ?? ""}`.toLocaleLowerCase("fr")
      const rechercheOK = !q || texte.includes(q)
      const statutOK = filtreStatut === "tous" || evaluation.statut === filtreStatut
      const enseignantOK = filtreEnseignant === "tous" || evaluation.enseignant_id === filtreEnseignant
      const debutOK = !dateDebut || evaluation.date_evaluation >= dateDebut
      const finOK = !dateFin || evaluation.date_evaluation <= dateFin
      return rechercheOK && statutOK && enseignantOK && debutOK && finOK
    })
  }, [evaluations, enseignantsMap, recherche, filtreStatut, filtreEnseignant, dateDebut, dateFin])

  const statistiques = useMemo(() => {
    const total = evaluations.length
    const validees = evaluations.filter((e) => e.statut === "validee").length
    const brouillons = total - validees
    const moyenne = total
      ? evaluations.reduce((sum, e) => sum + Number(e.score_total || 0), 0) / total
      : 0
    const enseignantsEvalues = new Set(evaluations.map((e) => e.enseignant_id)).size
    return { total, validees, brouillons, moyenne, enseignantsEvalues }
  }, [evaluations])

  const scoreFormulaire = useMemo(() => {
    return CRITERES.reduce((sum, c) => sum + (Number(form[c.key]) || 0), 0)
  }, [form])

  function ouvrirCreation() {
    setEditionId(null)
    setForm(emptyForm())
    setErreur("")
    setMessage("")
    setFormulaireOuvert(true)
  }

  function ouvrirModification(evaluation: EvaluationEnseignant) {
    setEditionId(evaluation.id)
    setForm({
      enseignant_id: evaluation.enseignant_id,
      date_evaluation: evaluation.date_evaluation,
      periode: evaluation.periode ?? "",
      ponctualite: String(evaluation.ponctualite),
      discipline: String(evaluation.discipline),
      preparation_cours: String(evaluation.preparation_cours),
      pedagogie: String(evaluation.pedagogie),
      resultats_eleves: String(evaluation.resultats_eleves),
      comportement_professionnel: String(evaluation.comportement_professionnel),
      appreciation: evaluation.appreciation ?? "",
      points_forts: evaluation.points_forts ?? "",
      axes_amelioration: evaluation.axes_amelioration ?? "",
      recommandations: evaluation.recommandations ?? "",
      evaluateur: evaluation.evaluateur ?? "",
    })
    setDetail(null)
    setErreur("")
    setMessage("")
    setFormulaireOuvert(true)
  }

  function modifierNote(key: CritereKey, value: string) {
    if (value === "") {
      setForm((old) => ({ ...old, [key]: "" }))
      return
    }
    const number = Number(value)
    if (!Number.isFinite(number)) return
    setForm((old) => ({ ...old, [key]: String(Math.min(20, Math.max(0, number))) }))
  }

  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErreur("")
    setMessage("")

    if (!establishmentId) return setErreur("Identifiant de l’établissement manquant.")
    if (!form.enseignant_id) return setErreur("Veuillez sélectionner un enseignant.")
    if (!form.date_evaluation) return setErreur("Veuillez sélectionner la date de l’évaluation.")

    const notes = CRITERES.map((c) => Number(form[c.key]))
    if (notes.some((n) => !Number.isFinite(n) || n < 0 || n > 20)) {
      return setErreur("Chaque critère doit être noté entre 0 et 20.")
    }
    const score = notes.reduce((sum, n) => sum + n, 0)

    const donnees = {
      establishment_id: establishmentId,
      enseignant_id: form.enseignant_id,
      date_evaluation: form.date_evaluation,
      periode: form.periode.trim() || null,
      ponctualite: notes[0],
      discipline: notes[1],
      preparation_cours: notes[2],
      pedagogie: notes[3],
      resultats_eleves: notes[4],
      comportement_professionnel: notes[5],
      score_total: score,
      appreciation: form.appreciation.trim() || null,
      points_forts: form.points_forts.trim() || null,
      axes_amelioration: form.axes_amelioration.trim() || null,
      recommandations: form.recommandations.trim() || null,
      evaluateur: form.evaluateur.trim() || null,
    }

    try {
      setSauvegarde(true)
      if (editionId) {
        const { data, error } = await supabase
          .from("evaluations_enseignants")
          .update(donnees)
          .eq("id", editionId)
          .eq("establishment_id", establishmentId)
          .select("id")
          .maybeSingle()
        if (error) throw error
        if (!data) throw new Error("Aucune évaluation modifiée. Vérifiez vos droits d’accès.")
        setMessage("Évaluation modifiée avec succès.")
      } else {
        const { data, error } = await supabase
          .from("evaluations_enseignants")
          .insert({ ...donnees, statut: "brouillon" })
          .select("id")
          .single()
        if (error) throw error
        if (!data) throw new Error("L’évaluation n’a pas été enregistrée.")
        setMessage("Évaluation enregistrée en brouillon.")
      }
      setFormulaireOuvert(false)
      setEditionId(null)
      await chargerDonnees(true)
    } catch (e) {
      console.error(e)
      setErreur(e instanceof Error ? e.message : "Erreur pendant l’enregistrement.")
    } finally {
      setSauvegarde(false)
    }
  }

  async function changerStatut(evaluation: EvaluationEnseignant, statut: StatutEvaluation) {
    const confirmation = statut === "validee"
      ? window.confirm("Valider définitivement cette évaluation ?")
      : window.confirm("Remettre cette évaluation en brouillon ?")
    if (!confirmation) return
    setErreur("")
    setMessage("")
    const { data, error } = await supabase
      .from("evaluations_enseignants")
      .update({ statut })
      .eq("id", evaluation.id)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle()
    if (error || !data) {
      setErreur(error?.message ?? "Le statut n’a pas été modifié. Vérifiez vos droits d’accès.")
      return
    }
    setMessage(statut === "validee" ? "Évaluation validée." : "Évaluation remise en brouillon.")
    await chargerDonnees(true)
    setDetail(null)
  }

  async function supprimer(evaluation: EvaluationEnseignant) {
    if (!window.confirm("Supprimer définitivement cette évaluation ? Cette action est irréversible.")) return
    setErreur("")
    setMessage("")
    const { data, error } = await supabase
      .from("evaluations_enseignants")
      .delete()
      .eq("id", evaluation.id)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle()
    if (error || !data) {
      setErreur(error?.message ?? "Aucune évaluation supprimée. Vérifiez vos droits d’accès.")
      return
    }
    setMessage("Évaluation supprimée.")
    setDetail(null)
    await chargerDonnees(true)
  }

  function imprimer() {
    window.print()
  }

  return (
    <div style={styles.page}>
      <style>{`
        * { box-sizing: border-box; }
        .ee-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
        .ee-filters { display:grid; grid-template-columns:2fr 1fr 1fr 1fr 1fr; gap:12px; }
        .ee-table-wrap { overflow-x:auto; }
        .ee-table { width:100%; min-width:850px; border-collapse:collapse; }
        .ee-table th { text-align:left; color:#64748b; font-size:12px; font-weight:700; padding:13px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; }
        .ee-table td { padding:14px 12px; border-bottom:1px solid #edf2f7; color:#263449; font-size:13px; vertical-align:middle; }
        .ee-table tr:last-child td { border-bottom:0; }
        .ee-modal-backdrop { position:fixed; inset:0; z-index:1000; background:rgba(15,23,42,.55); display:flex; align-items:center; justify-content:center; padding:18px; overflow:auto; }
        .ee-modal { width:min(850px,100%); max-height:94vh; overflow:auto; background:white; border-radius:18px; box-shadow:0 24px 70px rgba(0,0,0,.22); }
        .ee-criteria { display:grid; grid-template-columns:1fr 120px; gap:12px; align-items:center; padding:12px 0; border-bottom:1px solid #edf2f7; }
        .ee-two-cols { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        @media(max-width:900px) { .ee-filters { grid-template-columns:repeat(2,minmax(0,1fr)); } .ee-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:600px) { .ee-filters,.ee-two-cols { grid-template-columns:1fr; } .ee-header { flex-direction:column; align-items:stretch !important; } .ee-actions { display:grid !important; grid-template-columns:1fr 1fr; } .ee-stats { gap:8px; } .ee-stat { padding:13px !important; } .ee-criteria { grid-template-columns:1fr 90px; } }
        @media print { body { background:white !important; } .no-print { display:none !important; } .ee-page { padding:0 !important; } .ee-card { border:0 !important; box-shadow:none !important; } .ee-table { min-width:0 !important; } .ee-table th,.ee-table td { padding:7px 5px !important; font-size:10px !important; } }
      `}</style>

      <div className="ee-page" style={styles.container}>
        <div className="ee-header" style={styles.header}>
          <div>
            <button className="no-print" onClick={onBack} style={styles.backButton}>← Retour</button>
            <div style={styles.titleRow}>
              <div style={styles.titleIcon}>🧑‍🏫</div>
              <div>
                <h1 style={styles.title}>Évaluation des enseignants</h1>
                <p style={styles.subtitle}>Suivi des performances, appréciations et recommandations du personnel enseignant</p>
              </div>
            </div>
          </div>
          <div className="ee-actions no-print" style={styles.actions}>
            <button onClick={() => void chargerDonnees(true)} disabled={actualisation} style={styles.secondaryButton}>{actualisation ? "Actualisation…" : "↻ Actualiser"}</button>
            <button onClick={imprimer} style={styles.secondaryButton}>🖨 Imprimer</button>
            <button onClick={ouvrirCreation} style={styles.primaryButton}>＋ Nouvelle évaluation</button>
          </div>
        </div>

        {erreur && <div className="no-print" style={styles.error}>⚠️ {erreur}</div>}
        {message && <div className="no-print" style={styles.success}>✓ {message}</div>}

        <div className="ee-stats" style={{ marginBottom: 18 }}>
          <StatCard icon="📋" label="Évaluations" value={statistiques.total} detail="Enregistrées" />
          <StatCard icon="✓" label="Validées" value={statistiques.validees} detail="Évaluations confirmées" />
          <StatCard icon="📝" label="Brouillons" value={statistiques.brouillons} detail="En attente de validation" />
          <StatCard icon="📊" label="Moyenne générale" value={`${statistiques.moyenne.toFixed(1)}/100`} detail={`${statistiques.enseignantsEvalues} enseignant(s) évalué(s)`} />
        </div>

        <section className="ee-card" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2 style={styles.sectionTitle}>Historique des évaluations</h2>
              <p style={styles.sectionSubtitle}>Consultez, modifiez, validez ou imprimez les fiches d’évaluation.</p>
            </div>
            <span style={styles.counter}>{evaluationsFiltrees.length} résultat(s)</span>
          </div>

          <div className="ee-filters no-print" style={styles.filterPanel}>
            <Field label="Recherche">
              <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, matricule, période…" style={styles.input} />
            </Field>
            <Field label="Enseignant">
              <select value={filtreEnseignant} onChange={(e) => setFiltreEnseignant(e.target.value)} style={styles.input}>
                <option value="tous">Tous</option>
                {enseignants.map((e) => <option key={e.id} value={e.id}>{nomComplet(e)}</option>)}
              </select>
            </Field>
            <Field label="Statut">
              <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value as "tous" | StatutEvaluation)} style={styles.input}>
                <option value="tous">Tous</option><option value="brouillon">Brouillon</option><option value="validee">Validée</option>
              </select>
            </Field>
            <Field label="Du">
              <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} style={styles.input} />
            </Field>
            <Field label="Au">
              <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} style={styles.input} />
            </Field>
          </div>

          {chargement ? (
            <div style={styles.empty}>Chargement des évaluations…</div>
          ) : enseignants.length === 0 ? (
            <div style={styles.empty}>Aucun enseignant n’est enregistré dans cet établissement.</div>
          ) : evaluationsFiltrees.length === 0 ? (
            <div style={styles.empty}>
              <div style={{ fontSize: 34, marginBottom: 8 }}>📋</div>
              <strong>Aucune évaluation trouvée</strong>
              <p style={{ margin: "7px 0 14px", color: "#64748b" }}>Créez une première fiche ou modifiez vos filtres.</p>
              <button onClick={ouvrirCreation} style={styles.primaryButton}>＋ Créer une évaluation</button>
            </div>
          ) : (
            <div className="ee-table-wrap">
              <table className="ee-table">
                <thead><tr><th>ENSEIGNANT</th><th>DATE</th><th>PÉRIODE</th><th>SCORE</th><th>APPRÉCIATION</th><th>STATUT</th><th className="no-print">ACTIONS</th></tr></thead>
                <tbody>
                  {evaluationsFiltrees.map((evaluation) => {
                    const enseignant = enseignantsMap.get(evaluation.enseignant_id)
                    return (
                      <tr key={evaluation.id}>
                        <td><strong>{enseignant ? nomComplet(enseignant) : "Enseignant inconnu"}</strong><div style={styles.muted}>{enseignant?.matricule || "Sans matricule"}</div></td>
                        <td>{dateFR(evaluation.date_evaluation)}</td>
                        <td>{evaluation.periode || "—"}</td>
                        <td><strong style={{ color: noteColor(Number(evaluation.score_total)) }}>{Number(evaluation.score_total).toFixed(1)}/100</strong></td>
                        <td>{evaluation.appreciation || appreciationAutomatique(Number(evaluation.score_total))}</td>
                        <td><Status statut={evaluation.statut} /></td>
                        <td className="no-print"><div style={styles.rowActions}>
                          <button title="Consulter" onClick={() => setDetail(evaluation)} style={styles.iconButton}>👁</button>
                          <button title="Modifier" onClick={() => ouvrirModification(evaluation)} style={styles.iconButton}>✏️</button>
                          {evaluation.statut === "brouillon" ? <button title="Valider" onClick={() => void changerStatut(evaluation, "validee")} style={styles.iconButton}>✓</button> : <button title="Remettre en brouillon" onClick={() => void changerStatut(evaluation, "brouillon")} style={styles.iconButton}>↶</button>}
                          <button title="Supprimer" onClick={() => void supprimer(evaluation)} style={styles.iconButton}>🗑</button>
                        </div></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {formulaireOuvert && (
          <div className="ee-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !sauvegarde) setFormulaireOuvert(false) }}>
            <div className="ee-modal" role="dialog" aria-modal="true" aria-labelledby="ee-form-title">
              <div style={styles.modalHeader}>
                <div><h2 id="ee-form-title" style={styles.modalTitle}>{editionId ? "Modifier l’évaluation" : "Nouvelle évaluation"}</h2><p style={styles.sectionSubtitle}>Attribuez une note de 0 à 20 à chaque critère.</p></div>
                <button onClick={() => setFormulaireOuvert(false)} disabled={sauvegarde} style={styles.closeButton}>×</button>
              </div>
              <form onSubmit={enregistrer}>
                <div style={styles.modalBody}>
                  <div className="ee-two-cols">
                    <Field label="Enseignant *">
                      <select required value={form.enseignant_id} onChange={(e) => setForm((old) => ({ ...old, enseignant_id: e.target.value }))} style={styles.input}>
                        <option value="">Sélectionner un enseignant</option>
                        {enseignants.map((e) => <option key={e.id} value={e.id}>{nomComplet(e)}{e.matricule ? ` · ${e.matricule}` : ""}{!e.actif ? " (inactif)" : ""}</option>)}
                      </select>
                    </Field>
                    <Field label="Date d’évaluation *"><input required type="date" value={form.date_evaluation} onChange={(e) => setForm((old) => ({ ...old, date_evaluation: e.target.value }))} style={styles.input} /></Field>
                    <Field label="Période"><input value={form.periode} onChange={(e) => setForm((old) => ({ ...old, periode: e.target.value }))} placeholder="Ex. : 1er trimestre 2026-2027" style={styles.input} /></Field>
                    <Field label="Évaluateur"><input value={form.evaluateur} onChange={(e) => setForm((old) => ({ ...old, evaluateur: e.target.value }))} placeholder="Nom du directeur / évaluateur" style={styles.input} /></Field>
                  </div>

                  <div style={styles.criteriaHeader}><div><h3 style={styles.subTitle}>Grille de notation</h3><p style={styles.sectionSubtitle}>Chaque critère est noté sur 20 points.</p></div><div style={styles.scorePill}><span style={{ color: noteColor(scoreFormulaire * 1) }}>{scoreFormulaire.toFixed(1)}</span><small>/ 100</small></div></div>
                  {CRITERES.map((critere) => (
                    <div className="ee-criteria" key={critere.key}>
                      <div><strong style={{ fontSize: 13, color: "#243247" }}>{critere.label}</strong><div style={styles.muted}>{critere.aide}</div></div>
                      <div><input aria-label={`${critere.label}, sur 20`} type="number" min="0" max="20" step="0.5" required value={form[critere.key]} onChange={(e) => modifierNote(critere.key, e.target.value)} style={{ ...styles.input, textAlign: "center", fontWeight: 800 }} /><div style={{ textAlign: "center", fontSize: 10, color: "#94a3b8", marginTop: 3 }}>sur 20</div></div>
                    </div>
                  ))}

                  <div style={{ ...styles.autoAppreciation, marginTop: 12 }}>Appréciation indicative : <strong>{appreciationAutomatique(scoreFormulaire)}</strong></div>
                  <div style={{ marginTop: 16 }} className="ee-two-cols">
                    <Field label="Appréciation générale"><textarea value={form.appreciation} onChange={(e) => setForm((old) => ({ ...old, appreciation: e.target.value }))} rows={3} placeholder="Votre appréciation globale…" style={styles.textarea} /></Field>
                    <Field label="Points forts"><textarea value={form.points_forts} onChange={(e) => setForm((old) => ({ ...old, points_forts: e.target.value }))} rows={3} placeholder="Compétences et réussites constatées…" style={styles.textarea} /></Field>
                    <Field label="Axes d’amélioration"><textarea value={form.axes_amelioration} onChange={(e) => setForm((old) => ({ ...old, axes_amelioration: e.target.value }))} rows={3} placeholder="Points à renforcer…" style={styles.textarea} /></Field>
                    <Field label="Recommandations"><textarea value={form.recommandations} onChange={(e) => setForm((old) => ({ ...old, recommandations: e.target.value }))} rows={3} placeholder="Mesures d’accompagnement proposées…" style={styles.textarea} /></Field>
                  </div>
                </div>
                <div style={styles.modalFooter}><button type="button" onClick={() => setFormulaireOuvert(false)} disabled={sauvegarde} style={styles.secondaryButton}>Annuler</button><button type="submit" disabled={sauvegarde} style={styles.primaryButton}>{sauvegarde ? "Enregistrement…" : editionId ? "Enregistrer les modifications" : "Enregistrer en brouillon"}</button></div>
              </form>
            </div>
          </div>
        )}

        {detail && (
          <div className="ee-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setDetail(null) }}>
            <div className="ee-modal" role="dialog" aria-modal="true" aria-labelledby="ee-detail-title">
              <div style={styles.modalHeader}>
                <div><h2 id="ee-detail-title" style={styles.modalTitle}>Fiche d’évaluation</h2><p style={styles.sectionSubtitle}>{nomComplet(enseignantsMap.get(detail.enseignant_id) ?? { id: "", nom: "Enseignant inconnu", postnom: null, prenom: null, matricule: null, actif: false })}</p></div>
                <button onClick={() => setDetail(null)} style={styles.closeButton}>×</button>
              </div>
              <div style={styles.modalBody}>
                <div style={styles.detailTop}><div><span style={styles.muted}>Date</span><strong>{dateFR(detail.date_evaluation)}</strong></div><div><span style={styles.muted}>Période</span><strong>{detail.periode || "—"}</strong></div><div><span style={styles.muted}>Évaluateur</span><strong>{detail.evaluateur || "—"}</strong></div><div><span style={styles.muted}>Statut</span><Status statut={detail.statut} /></div></div>
                <div style={styles.detailScore}><strong style={{ fontSize: 34, color: noteColor(Number(detail.score_total)) }}>{Number(detail.score_total).toFixed(1)}<small style={{ fontSize: 15, color: "#64748b" }}>/100</small></strong><span>{detail.appreciation || appreciationAutomatique(Number(detail.score_total))}</span></div>
                {CRITERES.map((c) => <div key={c.key} style={styles.detailCriterion}><span>{c.label}</span><strong>{Number(detail[c.key]).toFixed(1)}/20</strong></div>)}
                <DetailText title="Appréciation générale" value={detail.appreciation} /><DetailText title="Points forts" value={detail.points_forts} /><DetailText title="Axes d’amélioration" value={detail.axes_amelioration} /><DetailText title="Recommandations" value={detail.recommandations} />
              </div>
              <div className="no-print" style={styles.modalFooter}><button onClick={() => { setDetail(null); window.setTimeout(imprimer, 0) }} style={styles.secondaryButton}>🖨 Imprimer</button><button onClick={() => ouvrirModification(detail)} style={styles.secondaryButton}>✏️ Modifier</button>{detail.statut === "brouillon" ? <button onClick={() => void changerStatut(detail, "validee")} style={styles.primaryButton}>✓ Valider</button> : <button onClick={() => void changerStatut(detail, "brouillon")} style={styles.secondaryButton}>Remettre en brouillon</button>}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label style={styles.field}><span style={styles.label}>{label}</span>{children}</label>
}

function StatCard({ icon, label, value, detail }: { icon: string; label: string; value: string | number; detail: string }) {
  return <div className="ee-stat" style={styles.statCard}><div style={styles.statTop}><span style={styles.statIcon}>{icon}</span><span style={styles.statLabel}>{label}</span></div><div style={styles.statValue}>{value}</div><div style={styles.statDetail}>{detail}</div></div>
}

function Status({ statut }: { statut: StatutEvaluation }) {
  const validee = statut === "validee"
  return <span style={{ ...styles.status, background: validee ? "#dcfce7" : "#fff7ed", color: validee ? "#166534" : "#9a3412" }}>{validee ? "✓ Validée" : "● Brouillon"}</span>
}

function DetailText({ title, value }: { title: string; value: string | null }) {
  if (!value) return null
  return <div style={styles.detailText}><strong>{title}</strong><p>{value}</p></div>
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: { minHeight: "100%", background: "#f4f7fb", padding: "24px 16px 40px", color: "#1e293b" },
  container: { width: "100%", maxWidth: 1450, margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, marginBottom: 22 },
  backButton: { border: 0, background: "transparent", color: "#475569", fontWeight: 700, cursor: "pointer", padding: "7px 0", marginBottom: 10 },
  titleRow: { display: "flex", alignItems: "center", gap: 14 },
  titleIcon: { width: 54, height: 54, borderRadius: 16, background: "#e8efff", display: "grid", placeItems: "center", fontSize: 27 },
  title: { margin: 0, fontSize: 25, fontWeight: 850, letterSpacing: "-0.5px", color: "#172554" },
  subtitle: { margin: "5px 0 0", fontSize: 13, color: "#64748b" },
  actions: { display: "flex", flexWrap: "wrap", gap: 9, alignItems: "center" },
  primaryButton: { border: 0, borderRadius: 9, background: "#2457d6", color: "white", fontWeight: 750, padding: "11px 15px", cursor: "pointer", fontSize: 13 },
  secondaryButton: { border: "1px solid #d7dfeb", borderRadius: 9, background: "white", color: "#334155", fontWeight: 700, padding: "10px 13px", cursor: "pointer", fontSize: 13 },
  error: { border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", padding: "12px 15px", borderRadius: 10, marginBottom: 14, fontSize: 13 },
  success: { border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", padding: "12px 15px", borderRadius: 10, marginBottom: 14, fontSize: 13 },
  card: { background: "white", border: "1px solid #e5eaf2", borderRadius: 15, boxShadow: "0 3px 14px rgba(15,23,42,.035)", padding: 20 },
  statCard: { background: "white", border: "1px solid #e5eaf2", borderRadius: 13, padding: 17, boxShadow: "0 3px 12px rgba(15,23,42,.025)" },
  statTop: { display: "flex", alignItems: "center", gap: 8 },
  statIcon: { width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 9, background: "#eef2ff", color: "#3155b7", fontWeight: 800 },
  statLabel: { color: "#64748b", fontSize: 12, fontWeight: 700 },
  statValue: { marginTop: 12, fontSize: 27, fontWeight: 850, color: "#172554" },
  statDetail: { marginTop: 3, fontSize: 11, color: "#94a3b8" },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 17 },
  sectionTitle: { margin: 0, fontSize: 17, color: "#1e293b", fontWeight: 800 },
  sectionSubtitle: { margin: "4px 0 0", fontSize: 12, color: "#8491a5" },
  counter: { background: "#f1f5f9", color: "#475569", padding: "6px 10px", borderRadius: 20, fontSize: 11, fontWeight: 750, whiteSpace: "nowrap" },
  filterPanel: { background: "#f8fafc", border: "1px solid #e8edf4", borderRadius: 11, padding: 13, marginBottom: 16 },
  field: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: { fontSize: 11, fontWeight: 750, color: "#526176" },
  input: { width: "100%", minWidth: 0, border: "1px solid #dbe3ee", borderRadius: 8, background: "white", color: "#1e293b", padding: "10px 11px", fontSize: 13, outlineColor: "#7c9cf4" },
  textarea: { width: "100%", resize: "vertical", border: "1px solid #dbe3ee", borderRadius: 8, background: "white", color: "#1e293b", padding: "10px 11px", fontSize: 13, fontFamily: "inherit", outlineColor: "#7c9cf4" },
  muted: { color: "#94a3b8", fontSize: 11, marginTop: 4 },
  rowActions: { display: "flex", alignItems: "center", gap: 4 },
  iconButton: { border: "1px solid #e2e8f0", background: "white", borderRadius: 7, width: 30, height: 30, cursor: "pointer", display: "grid", placeItems: "center" },
  status: { display: "inline-flex", alignItems: "center", borderRadius: 20, padding: "5px 8px", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" },
  empty: { textAlign: "center", padding: "48px 15px", color: "#64748b", fontSize: 13 },
  modalHeader: { padding: "19px 22px", borderBottom: "1px solid #e8edf4", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, position: "sticky", top: 0, background: "white", zIndex: 2 },
  modalTitle: { margin: 0, fontSize: 19, fontWeight: 850, color: "#172554" },
  closeButton: { border: 0, background: "#f1f5f9", color: "#475569", borderRadius: 9, width: 34, height: 34, fontSize: 23, cursor: "pointer" },
  modalBody: { padding: "20px 22px" },
  modalFooter: { padding: "15px 22px", borderTop: "1px solid #e8edf4", display: "flex", justifyContent: "flex-end", gap: 9, position: "sticky", bottom: 0, background: "white" },
  criteriaHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22, paddingBottom: 9, borderBottom: "1px solid #e2e8f0" },
  subTitle: { margin: 0, fontSize: 14, fontWeight: 850, color: "#263449" },
  scorePill: { background: "#eff6ff", borderRadius: 10, padding: "7px 12px", fontSize: 19, fontWeight: 900, color: "#1d4ed8" },
  autoAppreciation: { padding: "10px 12px", borderRadius: 8, background: "#f8fafc", color: "#64748b", fontSize: 12 },
  detailTop: { display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10, padding: 13, background: "#f8fafc", borderRadius: 10 },
  detailScore: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 4px", borderBottom: "1px solid #e2e8f0", color: "#475569", fontWeight: 750 },
  detailCriterion: { display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 3px", borderBottom: "1px solid #f1f5f9", fontSize: 13 },
  detailText: { marginTop: 14, padding: 12, borderRadius: 9, background: "#f8fafc", fontSize: 12, color: "#475569" },
}
