
import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// PROPS ET TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  annee_scolaire: string | null
}

type Attribution = {
  id: string
  classe_id: string
  matiere_id: string
  annee_scolaire: string
}

type Matiere = {
  id: string
  nom: string
}

type Evaluation = {
  id?: string
  nom: string
  code: string
  semestre: number
  note_max: number
  ordre: number
  actif: boolean
}

type MatiereBareme = {
  matiere_id: string
  nom: string
  attribution_id: string
  bareme_matiere_id?: string
  coefficient: number | null
  evaluations: Evaluation[]
}

type ConfigurationRow = {
  id: string
  matiere_id: string
  coefficient: number | string
}

type EvaluationRow = {
  id: string
  bareme_matiere_id: string
  nom: string
  code: string | null
  semestre: number
  note_max: number | string
  ordre: number
  actif: boolean
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 22,
    maxWidth: 1200,
    margin: "0 auto",
    color: "#1e293b",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 22,
  },
  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 850,
    color: "#172554",
  },
  subtitle: {
    color: "#64748b",
    fontSize: 13,
    marginTop: 6,
  },
  card: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
  },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 750,
    color: "#475569",
    marginBottom: 7,
  },
  input: {
    width: "100%",
    minWidth: 0,
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    fontSize: 13,
    background: "white",
    color: "#1e293b",
    boxSizing: "border-box",
  },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 15px",
    background: "#2457d6",
    color: "white",
    fontWeight: 750,
    cursor: "pointer",
    fontSize: 13,
  },
  secondary: {
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "9px 13px",
    background: "white",
    color: "#334155",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 12,
  },
  danger: {
    border: "1px solid #fecaca",
    borderRadius: 8,
    padding: "8px 11px",
    background: "#fff1f2",
    color: "#be123c",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 12,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
    gap: 14,
  },
  message: {
    padding: 12,
    borderRadius: 9,
    marginBottom: 14,
    fontSize: 13,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: 11,
    background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0",
    color: "#475569",
  },
  td: {
    padding: 11,
    borderBottom: "1px solid #e2e8f0",
  },
}

// ============================================================
// COMPOSANT
// ============================================================

export default function ConfigurationBaremes({
  establishmentId,
  onBack,
}: Props) {
  const [classes, setClasses] = useState<Classe[]>([])
  const [attributions, setAttributions] = useState<Attribution[]>([])
  const [matieres, setMatieres] = useState<MatiereBareme[]>([])

  const [classeId, setClasseId] = useState("")
  const [annee, setAnnee] = useState("")
  const [matiereId, setMatiereId] = useState("")
  const [semestre, setSemestre] = useState(1)

  const [baremeId, setBaremeId] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const [nouvelleEvaluation, setNouvelleEvaluation] = useState({
    nom: "",
    note_max: "10",
  })

  // ==========================================================
  // ANNÉES ET CLASSES
  // Les années proviennent directement de la table classes.
  // ==========================================================

  const annees = useMemo(() => {
    return Array.from(
      new Set(
        classes
          .map((c) => c.annee_scolaire)
          .filter((a): a is string => Boolean(a)),
      ),
    ).sort()
  }, [classes])

  const classesDisponibles = useMemo(() => {
    if (!annee) return []

    return classes.filter(
      (c) => c.annee_scolaire === annee,
    )
  }, [classes, annee])

  const matiereActive = matieres.find(
    (m) => m.matiere_id === matiereId,
  )

  const totalSemestre = matiereActive
    ? matiereActive.evaluations
        .filter((e) => e.actif && e.semestre === semestre)
        .reduce((total, e) => total + Number(e.note_max || 0), 0)
    : 0

  // ==========================================================
  // CHARGEMENT INITIAL
  // ==========================================================

  const chargerInitial = async () => {
    setLoading(true)
    setError("")

    const [classesResult, attributionsResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id,nom,annee_scolaire")
        .eq("establishment_id", establishmentId)
        .eq("actif", true)
        .order("nom"),

      supabase
        .from("attributions_cours")
        .select("id,classe_id,matiere_id,annee_scolaire")
        .eq("establishment_id", establishmentId)
        .eq("actif", true),
    ])

    if (classesResult.error) {
      setError(classesResult.error.message)
      setLoading(false)
      return
    }

    if (attributionsResult.error) {
      setError(attributionsResult.error.message)
      setLoading(false)
      return
    }

    setClasses((classesResult.data || []) as Classe[])
    setAttributions((attributionsResult.data || []) as Attribution[])
    setLoading(false)
  }

  useEffect(() => {
    void chargerInitial()
  }, [establishmentId])

  // Sélection automatique de la dernière année disponible.
  useEffect(() => {
    if (annees.length === 0) {
      setAnnee("")
      return
    }

    if (!annee || !annees.includes(annee)) {
      setAnnee(annees[annees.length - 1])
    }
  }, [annees, annee])

  // Vérifier que la classe appartient toujours à l'année choisie.
  useEffect(() => {
    if (
      classeId &&
      !classesDisponibles.some((c) => c.id === classeId)
    ) {
      setClasseId("")
    }
  }, [classeId, classesDisponibles])

  // ==========================================================
  // CHARGEMENT DU BARÈME DE LA CLASSE
  // ==========================================================

  const chargerBareme = async () => {
    if (!classeId || !annee) {
      setMatieres([])
      setBaremeId("")
      setMatiereId("")
      return
    }

    setLoading(true)
    setError("")
    setMessage("")

    const cours = attributions.filter(
      (a) =>
        a.classe_id === classeId &&
        a.annee_scolaire === annee,
    )

    const matiereIds = Array.from(
      new Set(cours.map((a) => a.matiere_id)),
    )

    if (matiereIds.length === 0) {
      setMatieres([])
      setBaremeId("")
      setMatiereId("")
      setLoading(false)
      return
    }

    const [matieresResult, baremeResult] = await Promise.all([
      supabase
        .from("matieres")
        .select("id,nom")
        .eq("establishment_id", establishmentId)
        .in("id", matiereIds),

      supabase
        .from("baremes_scolaires")
        .select("id")
        .eq("establishment_id", establishmentId)
        .eq("classe_id", classeId)
        .eq("annee_scolaire", annee)
        .maybeSingle(),
    ])

    if (matieresResult.error) {
      setError(matieresResult.error.message)
      setLoading(false)
      return
    }

    if (baremeResult.error) {
      setError(baremeResult.error.message)
      setLoading(false)
      return
    }

    const noms = (matieresResult.data || []) as Matiere[]
    const nouveauBaremeId = baremeResult.data?.id || ""

    setBaremeId(nouveauBaremeId)

    let configurations: ConfigurationRow[] = []
    let evaluations: EvaluationRow[] = []

    if (nouveauBaremeId) {
      const configResult = await supabase
        .from("baremes_matieres")
        .select("id,matiere_id,coefficient")
        .eq("establishment_id", establishmentId)
        .eq("bareme_id", nouveauBaremeId)

      if (configResult.error) {
        setError(configResult.error.message)
        setLoading(false)
        return
      }

      configurations = (configResult.data || []) as ConfigurationRow[]

      const configIds = configurations.map((c) => c.id)

      if (configIds.length > 0) {
        const evaluationResult = await supabase
          .from("baremes_epreuves")
          .select(
            "id,bareme_matiere_id,nom,code,semestre,note_max,ordre,actif",
          )
          .eq("establishment_id", establishmentId)
          .in("bareme_matiere_id", configIds)
          .order("ordre")

        if (evaluationResult.error) {
          setError(evaluationResult.error.message)
          setLoading(false)
          return
        }

        evaluations = (evaluationResult.data || []) as EvaluationRow[]
      }
    }

    // Une matière ne doit apparaître qu'une seule fois,
    // même si plusieurs enseignants lui sont attribués.
    const coursUniques = Array.from(
      new Map(
        cours.map((c) => [c.matiere_id, c]),
      ).values(),
    )

    const resultat: MatiereBareme[] = []

for (const coursItem of coursUniques) {
  const nom = noms.find(
    (m) => m.id === coursItem.matiere_id,
  )

  if (!nom) continue

  const config = configurations.find(
    (c) => c.matiere_id === coursItem.matiere_id,
  )

  const evaluationsMatiere: Evaluation[] = evaluations
    .filter(
      (e) => e.bareme_matiere_id === config?.id,
    )
    .map((e) => ({
      id: e.id,
      nom: e.nom,
      code: e.code || "",
      semestre: Number(e.semestre),
      note_max: Number(e.note_max),
      ordre: Number(e.ordre),
      actif: Boolean(e.actif),
    }))

  resultat.push({
    matiere_id: coursItem.matiere_id,
    nom: nom.nom,
    attribution_id: coursItem.id,
    ...(config?.id
      ? { bareme_matiere_id: config.id }
      : {}),
    coefficient: config
      ? Number(config.coefficient)
      : null,
    evaluations: evaluationsMatiere,
  })
}

    setMatieres(resultat)

    setMatiereId((ancienneId) =>
      resultat.some((m) => m.matiere_id === ancienneId)
        ? ancienneId
        : resultat[0]?.matiere_id || "",
    )

    setLoading(false)
  }

  useEffect(() => {
    void chargerBareme()
  }, [classeId, annee, attributions, establishmentId])

  // ==========================================================
  // MODIFICATION D'UNE MATIÈRE
  // ==========================================================

  const mettreAJourMatiere = (
    id: string,
    changement: Partial<MatiereBareme>,
  ) => {
    setMatieres((ancien) =>
      ancien.map((m) =>
        m.matiere_id === id
          ? { ...m, ...changement }
          : m,
      ),
    )
  }

  // ==========================================================
  // VALIDATION DU COEFFICIENT
  // ==========================================================

  const verifierCoefficient = (
    matiere: MatiereBareme,
  ): boolean => {
    const coefficient = matiere.coefficient

    if (
      coefficient === null ||
      !Number.isFinite(coefficient) ||
      coefficient <= 0
    ) {
      setError(
        `Saisissez un coefficient valide pour la matière "${matiere.nom}".`,
      )
      return false
    }

    return true
  }

  // ==========================================================
  // CRÉATION OU RÉCUPÉRATION DU BARÈME SCOLAIRE
  // ==========================================================

  const assurerBareme = async () => {
    if (baremeId) return baremeId

    const { data, error: insertError } = await supabase
      .from("baremes_scolaires")
      .upsert(
        {
          establishment_id: establishmentId,
          classe_id: classeId,
          annee_scolaire: annee,
          nom: "Barème principal",
          actif: true,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "establishment_id,classe_id,annee_scolaire",
        },
      )
      .select("id")
      .single()

    if (insertError) throw insertError

    setBaremeId(data.id)

    return data.id as string
  }

  // ==========================================================
  // ENREGISTRER LE COEFFICIENT DU BARÈME
  // ==========================================================

  const sauvegarderMatiere = async () => {
    if (!matiereActive) return

    if (!verifierCoefficient(matiereActive)) return

    setSaving(true)
    setError("")
    setMessage("")

    try {
      const idBareme = await assurerBareme()

      const { data, error: saveError } = await supabase
        .from("baremes_matieres")
        .upsert(
          {
            establishment_id: establishmentId,
            bareme_id: idBareme,
            matiere_id: matiereActive.matiere_id,
            coefficient: matiereActive.coefficient,
            actif: true,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "bareme_id,matiere_id",
          },
        )
        .select("id")
        .single()

      if (saveError) throw saveError

      mettreAJourMatiere(matiereActive.matiere_id, {
        bareme_matiere_id: data.id,
      })

      setMessage(
        "Coefficient du barème enregistré avec succès.",
      )
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : "Erreur lors de l'enregistrement du coefficient.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // AJOUTER UNE ÉVALUATION
  // ==========================================================

  const ajouterEvaluation = () => {
    if (!matiereActive) return

    const nom = nouvelleEvaluation.nom.trim()
    const maximum = Number(nouvelleEvaluation.note_max)

    if (!nom) {
      setError("Donnez un nom à cette évaluation.")
      return
    }

    if (!Number.isFinite(maximum) || maximum <= 0) {
      setError(
        "La note maximale doit être supérieure à zéro.",
      )
      return
    }

    // La contrainte SQL d'unicité concerne aussi les lignes
    // désactivées. On évite donc de recréer un nom déjà utilisé.
    const existe = matiereActive.evaluations.some(
      (e) =>
        e.semestre === semestre &&
        e.nom.trim().toLowerCase() === nom.toLowerCase(),
    )

    if (existe) {
      setError(
        "Une évaluation portant ce nom existe déjà dans ce semestre, même si elle est désactivée.",
      )
      return
    }

    const evaluation: Evaluation = {
      nom,
      code: "",
      semestre,
      note_max: maximum,
      ordre: matiereActive.evaluations.length + 1,
      actif: true,
    }

    mettreAJourMatiere(matiereActive.matiere_id, {
      evaluations: [
        ...matiereActive.evaluations,
        evaluation,
      ],
    })

    setNouvelleEvaluation({
      nom: "",
      note_max: "10",
    })

    setError("")
  }

  // ==========================================================
  // MODIFIER UNE ÉVALUATION
  // ==========================================================

  const modifierEvaluation = (
    index: number,
    changement: Partial<Evaluation>,
  ) => {
    if (!matiereActive) return

    const evaluations = [...matiereActive.evaluations]

    evaluations[index] = {
      ...evaluations[index],
      ...changement,
    }

    mettreAJourMatiere(matiereActive.matiere_id, {
      evaluations,
    })
  }

  // ==========================================================
  // DÉSACTIVER UNE ÉVALUATION
  // Aucune suppression physique dans Supabase.
  // ==========================================================

  const supprimerEvaluation = (index: number) => {
    if (!matiereActive) return

    const evaluations = matiereActive.evaluations.map(
      (e, i) =>
        i === index
          ? { ...e, actif: false }
          : e,
    )

    mettreAJourMatiere(matiereActive.matiere_id, {
      evaluations,
    })
  }

  // ==========================================================
  // ENREGISTRER LES ÉVALUATIONS
  // Les anciennes évaluations sont conservées et désactivées.
  // ==========================================================

  const sauvegarderEvaluations = async () => {
    if (!matiereActive) return

    if (!verifierCoefficient(matiereActive)) return

    const evaluationsActives =
      matiereActive.evaluations.filter((e) => e.actif)

    for (const evaluation of evaluationsActives) {
      if (!evaluation.nom.trim()) {
        setError(
          "Vérifiez le nom de chaque évaluation active.",
        )
        return
      }

      if (
        !Number.isFinite(evaluation.note_max) ||
        evaluation.note_max <= 0
      ) {
        setError(
          "La note maximale de chaque évaluation doit être supérieure à zéro.",
        )
        return
      }

      if (![1, 2].includes(evaluation.semestre)) {
        setError("Le semestre sélectionné est invalide.")
        return
      }
    }

    setSaving(true)
    setError("")
    setMessage("")

    try {
      const idBareme = await assurerBareme()

      // Enregistrer d'abord la configuration de la matière.
      const { data: config, error: configError } =
        await supabase
          .from("baremes_matieres")
          .upsert(
            {
              establishment_id: establishmentId,
              bareme_id: idBareme,
              matiere_id: matiereActive.matiere_id,
              coefficient: matiereActive.coefficient,
              actif: true,
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: "bareme_id,matiere_id",
            },
          )
          .select("id")
          .single()

      if (configError) throw configError

      // Conserver les évaluations déjà enregistrées,
      // qu'elles soient actives ou désactivées.
      // Une nouvelle évaluation désactivée avant sa sauvegarde
      // n'a pas besoin d'être insérée.
      const lignes = matiereActive.evaluations
        .filter((e) => Boolean(e.id) || e.actif)
        .map((e, index) => ({
          ...(e.id ? { id: e.id } : {}),
          establishment_id: establishmentId,
          bareme_matiere_id: config.id,
          nom: e.nom.trim(),
          code: e.code.trim() || null,
          semestre: e.semestre,
          note_max: e.note_max,
          ordre: index + 1,
          actif: e.actif,
          updated_at: new Date().toISOString(),
        }))

      if (lignes.length > 0) {
        const { error: evaluationError } = await supabase
          .from("baremes_epreuves")
          .upsert(lignes, {
            onConflict: "id",
          })

        if (evaluationError) throw evaluationError
      }

      setMessage(
        "Les évaluations ont été enregistrées. Les évaluations désactivées et leurs anciennes notes sont conservées.",
      )

      await chargerBareme()
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : "Erreur lors de l'enregistrement des évaluations.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  if (loading && classes.length === 0) {
    return (
      <div style={styles.page}>
        Chargement des classes et des cours...
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>
            Configuration des barèmes
          </h1>

          <div style={styles.subtitle}>
            Configurez les coefficients des matières et les
            points maximaux des évaluations.
          </div>
        </div>

        <button
          style={styles.secondary}
          onClick={onBack}
        >
          ← Retour
        </button>
      </div>

      {/* MESSAGES */}

      {error && (
        <div
          style={{
            ...styles.message,
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            ...styles.message,
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
          }}
        >
          {message}
        </div>
      )}

      {/* 1. SÉLECTION DE LA CLASSE */}

      <div style={styles.card}>
        <h3 style={{ marginTop: 0 }}>
          1. Sélection de la classe
        </h3>

        <div style={styles.grid}>
          <div>
            <label style={styles.label}>
              Année scolaire
            </label>

            <select
              style={styles.input}
              value={annee}
              onChange={(e) => {
                setAnnee(e.target.value)
                setClasseId("")
                setMatieres([])
                setBaremeId("")
                setMatiereId("")
              }}
            >
              <option value="">
                Sélectionner une année
              </option>

              {annees.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.label}>
              Classe
            </label>

            <select
              style={styles.input}
              value={classeId}
              onChange={(e) => {
                setClasseId(e.target.value)
                setMatieres([])
                setBaremeId("")
                setMatiereId("")
              }}
              disabled={!annee}
            >
              <option value="">
                Sélectionner une classe
              </option>

              {classesDisponibles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
        </div>

        {classes.length === 0 && (
          <p style={{ color: "#b45309", fontSize: 13 }}>
            Aucune classe active n'a été trouvée pour cet établissement.
          </p>
        )}

        {!loading && attributions.length === 0 && (
          <p style={{ color: "#b45309", fontSize: 13 }}>
            Aucun cours actif n'est attribué. Les classes restent
            visibles, mais vous devez d'abord configurer les
            attributions de cours pour pouvoir ajouter leurs matières
            au barème.
          </p>
        )}
      </div>

      {/* 2. MATIÈRES */}

      {classeId && annee && (
        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>
            2. Matières de la classe
          </h3>

          {loading ? (
            <p style={{ color: "#64748b", fontSize: 13 }}>
              Chargement des matières...
            </p>
          ) : matieres.length === 0 ? (
            <p style={{ color: "#64748b", fontSize: 13 }}>
              Aucune matière attribuée à cette classe pour cette
              année scolaire. Vérifiez d'abord le module
              Attributions des cours.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Matière</th>
                    <th style={styles.th}>
                      Coefficient du barème
                    </th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {matieres.map((m) => (
                    <tr
                      key={m.matiere_id}
                      style={{
                        background:
                          matiereId === m.matiere_id
                            ? "#eff6ff"
                            : "white",
                        cursor: "pointer",
                      }}
                      onClick={() =>
                        setMatiereId(m.matiere_id)
                      }
                    >
                      <td style={styles.td}>
                        <strong>{m.nom}</strong>
                      </td>

                      <td style={styles.td}>
                        {m.coefficient === null
                          ? (
                            <span style={{ color: "#b45309" }}>
                              Non configuré
                            </span>
                          )
                          : m.coefficient}
                      </td>

                      <td style={styles.td}>
                        <button
                          style={styles.secondary}
                          onClick={(e) => {
                            e.stopPropagation()
                            setMatiereId(m.matiere_id)
                          }}
                        >
                          Configurer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. COEFFICIENT DU BARÈME */}

      {matiereActive && (
        <>
          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}>
              3. Barème de la matière : {matiereActive.nom}
            </h3>

            <div style={{ maxWidth: 300 }}>
              <label style={styles.label}>
                Coefficient de cette matière dans le barème
              </label>

              <input
                style={styles.input}
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Saisir le coefficient officiel"
                value={matiereActive.coefficient ?? ""}
                onChange={(e) =>
                  mettreAJourMatiere(
                    matiereActive.matiere_id,
                    {
                      coefficient:
                        e.target.value === ""
                          ? null
                          : Number(e.target.value),
                    },
                  )
                }
              />
            </div>

            <p
              style={{
                color: "#64748b",
                fontSize: 12,
                lineHeight: 1.6,
              }}
            >
              Ce coefficient est propre au barème de cette
              classe et de cette année scolaire. Il est
              indépendant du coefficient de l'attribution
              du cours et du coefficient enregistré dans
              le catalogue des matières.
            </p>

            <button
              style={styles.button}
              disabled={saving}
              onClick={() => void sauvegarderMatiere()}
            >
              {saving
                ? "Enregistrement..."
                : "Enregistrer le coefficient"}
            </button>
          </div>

          {/* 4. ÉVALUATIONS */}

          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}>
              4. Évaluations et points maximaux
            </h3>

            <div style={{ marginBottom: 16 }}>
              <label style={styles.label}>
                Semestre
              </label>

              <select
                style={{
                  ...styles.input,
                  maxWidth: 300,
                }}
                value={semestre}
                onChange={(e) =>
                  setSemestre(Number(e.target.value))
                }
              >
                <option value={1}>
                  Premier semestre
                </option>

                <option value={2}>
                  Deuxième semestre
                </option>
              </select>
            </div>

            <div style={styles.grid}>
              <div>
                <label style={styles.label}>
                  Nom de l'évaluation
                </label>

                <input
                  style={styles.input}
                  value={nouvelleEvaluation.nom}
                  onChange={(e) =>
                    setNouvelleEvaluation((v) => ({
                      ...v,
                      nom: e.target.value,
                    }))
                  }
                  placeholder="Ex. Travail journalier 1"
                />
              </div>

              <div>
                <label style={styles.label}>
                  Note maximale
                </label>

                <input
                  style={styles.input}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={nouvelleEvaluation.note_max}
                  onChange={(e) =>
                    setNouvelleEvaluation((v) => ({
                      ...v,
                      note_max: e.target.value,
                    }))
                  }
                />
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "end",
                }}
              >
                <button
                  style={styles.button}
                  onClick={ajouterEvaluation}
                >
                  + Ajouter l'évaluation
                </button>
              </div>
            </div>

            <div
              style={{
                overflowX: "auto",
                marginTop: 20,
              }}
            >
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Évaluation
                    </th>
                    <th style={styles.th}>
                      Semestre
                    </th>
                    <th style={styles.th}>
                      Note maximale
                    </th>
                    <th style={styles.th}>
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {matiereActive.evaluations
                    .map((e, index) => ({
                      e,
                      index,
                    }))
                    .filter(
                      ({ e }) =>
                        e.semestre === semestre && e.actif,
                    )
                    .map(({ e, index }) => (
                      <tr
                        key={
                          e.id ||
                          `${e.nom}-${index}`
                        }
                      >
                        <td style={styles.td}>
                          <input
                            style={styles.input}
                            value={e.nom}
                            onChange={(event) =>
                              modifierEvaluation(index, {
                                nom: event.target.value,
                              })
                            }
                          />
                        </td>

                        <td style={styles.td}>
                          {e.semestre === 1
                            ? "Premier"
                            : "Deuxième"}
                        </td>

                        <td style={styles.td}>
                          <input
                            style={{
                              ...styles.input,
                              maxWidth: 120,
                            }}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={e.note_max}
                            onChange={(event) =>
                              modifierEvaluation(index, {
                                note_max:
                                  event.target.value === ""
                                    ? 0
                                    : Number(event.target.value),
                              })
                            }
                          />
                        </td>

                        <td style={styles.td}>
                          <button
                            style={styles.danger}
                            onClick={() =>
                              supprimerEvaluation(index)
                            }
                          >
                            Désactiver
                          </button>
                        </td>
                      </tr>
                    ))}

                  {matiereActive.evaluations.filter(
                    (e) =>
                      e.semestre === semestre && e.actif,
                  ).length === 0 && (
                    <tr>
                      <td
                        style={styles.td}
                        colSpan={4}
                      >
                        Aucune évaluation active configurée
                        pour ce semestre.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 18,
              }}
            >
              <strong>
                Total des points maximaux du semestre :{" "}
                {totalSemestre}
              </strong>

              <button
                style={styles.button}
                disabled={saving}
                onClick={() =>
                  void sauvegarderEvaluations()
                }
              >
                {saving
                  ? "Enregistrement..."
                  : "Enregistrer les évaluations"}
              </button>
            </div>

            <p
              style={{
                color: "#64748b",
                fontSize: 12,
                marginTop: 14,
                lineHeight: 1.6,
              }}
            >
              Les évaluations désactivées ne seront plus
              proposées pour la saisie de nouvelles notes.
              Elles restent conservées dans la base de données
              pour préserver l'historique des notes existantes.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
