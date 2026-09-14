import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Props = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  actif: boolean | null
}

type Matiere = {
  id: string
  nom: string
  code: string | null
  coefficient: number | null
  actif: boolean | null
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean | null
}

type Horaire = {
  id: string
  establishment_id: string
  classe_id: string
  matiere_id: string
  enseignant_id: string
  jour: string
  heure_debut: string
  heure_fin: string
  annee_scolaire: string | null
  salle: string | null
  remarque: string | null
  actif: boolean | null
  created_at: string
}

type HoraireForm = {
  classe_id: string
  matiere_id: string
  enseignant_id: string
  jour: string
  heure_debut: string
  heure_fin: string
  annee_scolaire: string
  salle: string
  remarque: string
  actif: boolean
}

// ============================================================
// CONSTANTES
// ============================================================

const JOURS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
]

const HEURES = [
  "07:00",
  "07:30",
  "08:00",
  "08:30",
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
]

const EMPTY_FORM: HoraireForm = {
  classe_id: "",
  matiere_id: "",
  enseignant_id: "",
  jour: "Lundi",
  heure_debut: "08:00",
  heure_fin: "09:00",
  annee_scolaire: "",
  salle: "",
  remarque: "",
  actif: true,
}

// ============================================================
// OUTILS
// ============================================================

function getTeacherName(enseignant: Enseignant) {
  return [
    enseignant.nom,
    enseignant.postnom,
    enseignant.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number)

  return hours * 60 + minutes
}

function isTimeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) {
  const aStart = timeToMinutes(startA)
  const aEnd = timeToMinutes(endA)
  const bStart = timeToMinutes(startB)
  const bEnd = timeToMinutes(endB)

  return aStart < bEnd && bStart < aEnd
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Horaires({
  establishmentId,
  onBack,
}: Props) {
  // ----------------------------------------------------------
  // DONNÉES
  // ----------------------------------------------------------

  const [horaires, setHoraires] = useState<Horaire[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [matieres, setMatieres] = useState<Matiere[]>([])
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])

  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [filterJour, setFilterJour] = useState("Tous")
  const [filterClasse, setFilterClasse] = useState("Toutes")
  const [filterStatus, setFilterStatus] = useState("Tous")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] = useState<HoraireForm>(EMPTY_FORM)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // ==========================================================
  // CHARGEMENT INITIAL
  // ==========================================================

  useEffect(() => {
    loadAll()
  }, [establishmentId])

  async function loadAll() {
    setLoading(true)
    setError("")

    try {
      const [
        horairesResult,
        classesResult,
        matieresResult,
        enseignantsResult,
      ] = await Promise.all([
        supabase
          .from("horaires")
          .select(
            `
              id,
              establishment_id,
              classe_id,
              matiere_id,
              enseignant_id,
              jour,
              heure_debut,
              heure_fin,
              annee_scolaire,
              salle,
              remarque,
              actif,
              created_at
            `,
          )
          .eq("establishment_id", establishmentId)
          .order("jour", { ascending: true })
          .order("heure_debut", { ascending: true }),

        supabase
          .from("classes")
          .select(
            `
              id,
              nom,
              niveau,
              section,
              actif
            `,
          )
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("matieres")
          .select(
            `
              id,
              nom,
              code,
              coefficient,
              actif
            `,
          )
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("enseignants")
          .select(
            `
              id,
              nom,
              postnom,
              prenom,
              matricule,
              actif
            `,
          )
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
      ])

      if (horairesResult.error) {
        throw new Error(
          `Erreur horaires : ${horairesResult.error.message}`,
        )
      }

      if (classesResult.error) {
        throw new Error(
          `Erreur classes : ${classesResult.error.message}`,
        )
      }

      if (matieresResult.error) {
        throw new Error(
          `Erreur matières : ${matieresResult.error.message}`,
        )
      }

      if (enseignantsResult.error) {
        throw new Error(
          `Erreur enseignants : ${enseignantsResult.error.message}`,
        )
      }

      setHoraires(
        (horairesResult.data ?? []) as Horaire[],
      )

      setClasses(
        (classesResult.data ?? []) as Classe[],
      )

      setMatieres(
        (matieresResult.data ?? []) as Matiere[],
      )

      setEnseignants(
        (enseignantsResult.data ?? []) as Enseignant[],
      )
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Une erreur est survenue."

      setError(message)
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // MAPPINGS
  // ==========================================================

  const classeMap = useMemo(() => {
    const map = new Map<string, Classe>()

    classes.forEach((item) => {
      map.set(item.id, item)
    })

    return map
  }, [classes])

  const matiereMap = useMemo(() => {
    const map = new Map<string, Matiere>()

    matieres.forEach((item) => {
      map.set(item.id, item)
    })

    return map
  }, [matieres])

  const enseignantMap = useMemo(() => {
    const map = new Map<string, Enseignant>()

    enseignants.forEach((item) => {
      map.set(item.id, item)
    })

    return map
  }, [enseignants])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredHoraires = useMemo(() => {
    const query = search.trim().toLowerCase()

    return horaires.filter((horaire) => {
      const classe = classeMap.get(horaire.classe_id)
      const matiere = matiereMap.get(horaire.matiere_id)
      const enseignant = enseignantMap.get(
        horaire.enseignant_id,
      )

      const classeName = classe?.nom ?? ""
      const matiereName = matiere?.nom ?? ""
      const enseignantName = enseignant
        ? getTeacherName(enseignant)
        : ""

      const matchesSearch =
        !query ||
        classeName.toLowerCase().includes(query) ||
        matiereName.toLowerCase().includes(query) ||
        enseignantName.toLowerCase().includes(query) ||
        horaire.jour.toLowerCase().includes(query) ||
        (horaire.salle ?? "")
          .toLowerCase()
          .includes(query) ||
        (horaire.annee_scolaire ?? "")
          .toLowerCase()
          .includes(query)

      const matchesJour =
        filterJour === "Tous" ||
        horaire.jour === filterJour

      const matchesClasse =
        filterClasse === "Toutes" ||
        horaire.classe_id === filterClasse

      const matchesStatus =
        filterStatus === "Tous" ||
        (filterStatus === "Actifs" &&
          horaire.actif === true) ||
        (filterStatus === "Inactifs" &&
          horaire.actif !== true)

      return (
        matchesSearch &&
        matchesJour &&
        matchesClasse &&
        matchesStatus
      )
    })
  }, [
    horaires,
    search,
    filterJour,
    filterClasse,
    filterStatus,
    classeMap,
    matiereMap,
    enseignantMap,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = horaires.length

    const actifs = horaires.filter(
      (item) => item.actif === true,
    ).length

    const inactifs = total - actifs

    const heures = horaires.reduce((sum, item) => {
      const start = timeToMinutes(item.heure_debut)
      const end = timeToMinutes(item.heure_fin)

      if (end <= start) return sum

      return sum + (end - start) / 60
    }, 0)

    const classesAvecHoraire = new Set(
      horaires
        .filter((item) => item.actif === true)
        .map((item) => item.classe_id),
    ).size

    return {
      total,
      actifs,
      inactifs,
      heures,
      classesAvecHoraire,
    }
  }, [horaires])

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(false)
    setMessage("")
    setError("")
  }

  function openAddForm() {
    const currentYear = new Date().getFullYear()

    setForm({
      ...EMPTY_FORM,
      annee_scolaire:
        `${currentYear}-${currentYear + 1}`,
    })

    setEditingId(null)
    setShowForm(true)
    setMessage("")
    setError("")
  }

  function openEditForm(horaire: Horaire) {
    setForm({
      classe_id: horaire.classe_id,
      matiere_id: horaire.matiere_id,
      enseignant_id: horaire.enseignant_id,
      jour: horaire.jour,
      heure_debut: horaire.heure_debut,
      heure_fin: horaire.heure_fin,
      annee_scolaire:
        horaire.annee_scolaire ?? "",
      salle: horaire.salle ?? "",
      remarque: horaire.remarque ?? "",
      actif: horaire.actif !== false,
    })

    setEditingId(horaire.id)
    setShowForm(true)
    setMessage("")
    setError("")
  }

  function updateField<K extends keyof HoraireForm>(
    field: K,
    value: HoraireForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // ==========================================================
  // VALIDATION DES CHEVAUCHEMENTS
  // ==========================================================

  function validateOverlap() {
    if (!form.classe_id) {
      return "Veuillez sélectionner une classe."
    }

    if (!form.matiere_id) {
      return "Veuillez sélectionner une matière."
    }

    if (!form.enseignant_id) {
      return "Veuillez sélectionner un enseignant."
    }

    if (!form.jour) {
      return "Veuillez sélectionner un jour."
    }

    if (!form.heure_debut || !form.heure_fin) {
      return "Veuillez renseigner les heures."
    }

    const start = timeToMinutes(form.heure_debut)
    const end = timeToMinutes(form.heure_fin)

    if (end <= start) {
      return "L'heure de fin doit être supérieure à l'heure de début."
    }

    const conflicts = horaires.filter((horaire) => {
      if (editingId && horaire.id === editingId) {
        return false
      }

      if (
        horaire.jour !== form.jour ||
        (horaire.annee_scolaire ?? "") !==
          form.annee_scolaire
      ) {
        return false
      }

      if (horaire.actif === false) {
        return false
      }

      return isTimeOverlap(
        form.heure_debut,
        form.heure_fin,
        horaire.heure_debut,
        horaire.heure_fin,
      )
    })

    const classConflict = conflicts.find(
      (horaire) =>
        horaire.classe_id === form.classe_id,
    )

    if (classConflict) {
      const classe = classeMap.get(
        classConflict.classe_id,
      )

      return `Conflit : la classe ${
        classe?.nom ?? "sélectionnée"
      } a déjà un cours de ${
        classConflict.heure_debut
      } à ${classConflict.heure_fin} le ${
        classConflict.jour
      }.`
    }

    const teacherConflict = conflicts.find(
      (horaire) =>
        horaire.enseignant_id ===
        form.enseignant_id,
    )

    if (teacherConflict) {
      const enseignant = enseignantMap.get(
        teacherConflict.enseignant_id,
      )

      return `Conflit : ${
        enseignant
          ? getTeacherName(enseignant)
          : "cet enseignant"
      } a déjà un cours de ${
        teacherConflict.heure_debut
      } à ${teacherConflict.heure_fin} le ${
        teacherConflict.jour
      }.`
    }

    return null
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage("")
    setError("")

    const validation = validateOverlap()

    if (validation) {
      setError(validation)
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        classe_id: form.classe_id,
        matiere_id: form.matiere_id,
        enseignant_id: form.enseignant_id,
        jour: form.jour,
        heure_debut: form.heure_debut,
        heure_fin: form.heure_fin,
        annee_scolaire:
          form.annee_scolaire.trim() || null,
        salle: form.salle.trim() || null,
        remarque: form.remarque.trim() || null,
        actif: form.actif,
      }

      if (editingId) {
        const { error: updateError } =
          await supabase
            .from("horaires")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (updateError) {
          throw updateError
        }

        setMessage(
          "L'horaire a été modifié avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("horaires")
            .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "L'horaire a été ajouté avec succès.",
        )
      }

      await loadAll()

      setForm(EMPTY_FORM)
      setEditingId(null)
      setShowForm(false)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer l'horaire."

      setError(message)
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(horaire: Horaire) {
    const classe = classeMap.get(horaire.classe_id)
    const matiere = matiereMap.get(horaire.matiere_id)

    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer l'horaire de ${
        matiere?.nom ?? "cette matière"
      } pour ${
        classe?.nom ?? "cette classe"
      } le ${horaire.jour} de ${
        horaire.heure_debut
      } à ${horaire.heure_fin} ?`,
    )

    if (!confirmed) return

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("horaires")
          .delete()
          .eq("id", horaire.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setHoraires((current) =>
        current.filter(
          (item) => item.id !== horaire.id,
        ),
      )

      setMessage("Horaire supprimé avec succès.")
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de supprimer l'horaire."

      setError(message)
    }
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function toggleStatus(horaire: Horaire) {
    setError("")
    setMessage("")

    try {
      const newStatus = horaire.actif !== true

      const { error: updateError } =
        await supabase
          .from("horaires")
          .update({
            actif: newStatus,
          })
          .eq("id", horaire.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setHoraires((current) =>
        current.map((item) =>
          item.id === horaire.id
            ? {
                ...item,
                actif: newStatus,
              }
            : item,
        ),
      )

      setMessage(
        newStatus
          ? "Horaire activé."
          : "Horaire désactivé.",
      )
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut."

      setError(message)
    }
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ================================================== */}
      {/* HEADER */}
      {/* ================================================== */}

      <header style={styles.header}>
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
              GESTION SCOLAIRE
            </div>

            <h1 style={styles.title}>
              📅 Horaires
            </h1>

            <p style={styles.subtitle}>
              Organisez les cours par classe,
              matière, enseignant et période.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          style={styles.primaryButton}
        >
          ＋ Nouvel horaire
        </button>
      </header>

      {/* ================================================== */}
      {/* MESSAGES */}
      {/* ================================================== */}

      {message && (
        <div style={styles.successMessage}>
          <span>✓</span>
          <span>{message}</span>

          <button
            type="button"
            onClick={() => setMessage("")}
            style={styles.messageClose}
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div style={styles.errorMessage}>
          <span>⚠</span>
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            style={styles.messageClose}
          >
            ×
          </button>
        </div>
      )}

      {/* ================================================== */}
      {/* STATISTIQUES */}
      {/* ================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="📅"
          label="Total horaires"
          value={stats.total}
          description="Tous les horaires"
        />

        <StatCard
          icon="✅"
          label="Actifs"
          value={stats.actifs}
          description="Horaires actifs"
        />

        <StatCard
          icon="⏸️"
          label="Inactifs"
          value={stats.inactifs}
          description="Horaires désactivés"
        />

        <StatCard
          icon="⏱️"
          label="Heures"
          value={`${stats.heures.toFixed(1)} h`}
          description="Volume hebdomadaire"
        />

        <StatCard
          icon="🏫"
          label="Classes"
          value={stats.classesAvecHoraire}
          description="Avec un horaire"
        />
      </section>

      {/* ================================================== */}
      {/* FORMULAIRE */}
      {/* ================================================== */}

      {showForm && (
        <section style={styles.formCard}>
          <div style={styles.formHeader}>
            <div>
              <div style={styles.sectionKicker}>
                {editingId
                  ? "MODIFICATION"
                  : "NOUVEL HORAIRE"}
              </div>

              <h2 style={styles.formTitle}>
                {editingId
                  ? "Modifier l'horaire"
                  : "Ajouter un horaire"}
              </h2>

              <p style={styles.formDescription}>
                Renseignez les informations du cours.
              </p>
            </div>

            <button
              type="button"
              onClick={resetForm}
              style={styles.closeButton}
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={styles.formGrid}>
              {/* CLASSE */}

              <Field
                label="Classe"
                required
              >
                <select
                  value={form.classe_id}
                  onChange={(event) =>
                    updateField(
                      "classe_id",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  <option value="">
                    Sélectionner une classe
                  </option>

                  {classes
                    .filter(
                      (item) =>
                        item.actif !== false,
                    )
                    .map((classe) => (
                      <option
                        key={classe.id}
                        value={classe.id}
                      >
                        {classe.nom}
                        {classe.niveau
                          ? ` — ${classe.niveau}`
                          : ""}
                      </option>
                    ))}
                </select>
              </Field>

              {/* MATIÈRE */}

              <Field
                label="Matière"
                required
              >
                <select
                  value={form.matiere_id}
                  onChange={(event) =>
                    updateField(
                      "matiere_id",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  <option value="">
                    Sélectionner une matière
                  </option>

                  {matieres
                    .filter(
                      (item) =>
                        item.actif !== false,
                    )
                    .map((matiere) => (
                      <option
                        key={matiere.id}
                        value={matiere.id}
                      >
                        {matiere.nom}
                        {matiere.code
                          ? ` (${matiere.code})`
                          : ""}
                      </option>
                    ))}
                </select>
              </Field>

              {/* ENSEIGNANT */}

              <Field
                label="Enseignant"
                required
              >
                <select
                  value={form.enseignant_id}
                  onChange={(event) =>
                    updateField(
                      "enseignant_id",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  <option value="">
                    Sélectionner un enseignant
                  </option>

                  {enseignants
                    .filter(
                      (item) =>
                        item.actif !== false,
                    )
                    .map((enseignant) => (
                      <option
                        key={enseignant.id}
                        value={enseignant.id}
                      >
                        {getTeacherName(
                          enseignant,
                        )}

                        {enseignant.matricule
                          ? ` — ${enseignant.matricule}`
                          : ""}
                      </option>
                    ))}
                </select>
              </Field>

              {/* JOUR */}

              <Field
                label="Jour"
                required
              >
                <select
                  value={form.jour}
                  onChange={(event) =>
                    updateField(
                      "jour",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  {JOURS.map((jour) => (
                    <option
                      key={jour}
                      value={jour}
                    >
                      {jour}
                    </option>
                  ))}
                </select>
              </Field>

              {/* HEURE DÉBUT */}

              <Field
                label="Heure de début"
                required
              >
                <select
                  value={form.heure_debut}
                  onChange={(event) =>
                    updateField(
                      "heure_debut",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  {HEURES.map((heure) => (
                    <option
                      key={heure}
                      value={heure}
                    >
                      {heure}
                    </option>
                  ))}
                </select>
              </Field>

              {/* HEURE FIN */}

              <Field
                label="Heure de fin"
                required
              >
                <select
                  value={form.heure_fin}
                  onChange={(event) =>
                    updateField(
                      "heure_fin",
                      event.target.value,
                    )
                  }
                  style={styles.input}
                  required
                >
                  {HEURES.map((heure) => (
                    <option
                      key={heure}
                      value={heure}
                    >
                      {heure}
                    </option>
                  ))}
                </select>
              </Field>

              {/* ANNÉE SCOLAIRE */}

              <Field label="Année scolaire">
                <input
                  type="text"
                  value={form.annee_scolaire}
                  onChange={(event) =>
                    updateField(
                      "annee_scolaire",
                      event.target.value,
                    )
                  }
                  placeholder="Ex : 2026-2027"
                  style={styles.input}
                />
              </Field>

              {/* SALLE */}

              <Field label="Salle">
                <input
                  type="text"
                  value={form.salle}
                  onChange={(event) =>
                    updateField(
                      "salle",
                      event.target.value,
                    )
                  }
                  placeholder="Ex : Salle 4"
                  style={styles.input}
                />
              </Field>

              {/* REMARQUE */}

              <div style={styles.fullWidth}>
                <Field label="Remarque">
                  <textarea
                    value={form.remarque}
                    onChange={(event) =>
                      updateField(
                        "remarque",
                        event.target.value,
                      )
                    }
                    placeholder="Information complémentaire..."
                    style={{
                      ...styles.input,
                      minHeight: 100,
                      resize: "vertical",
                    }}
                  />
                </Field>
              </div>

              {/* STATUT */}

              <div style={styles.fullWidth}>
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(event) =>
                      updateField(
                        "actif",
                        event.target.checked,
                      )
                    }
                  />

                  <span>
                    Horaire actif
                  </span>
                </label>
              </div>
            </div>

            {/* ACTIONS */}

            <div style={styles.formActions}>
              <button
                type="button"
                onClick={resetForm}
                style={styles.secondaryButton}
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={saving}
                style={{
                  ...styles.primaryButton,
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "✓ Enregistrer les modifications"
                    : "＋ Ajouter l'horaire"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.filterHeader}>
          <div>
            <div style={styles.sectionKicker}>
              RECHERCHE
            </div>

            <h2 style={styles.sectionTitle}>
              Planning des cours
            </h2>
          </div>

          <button
            type="button"
            onClick={loadAll}
            style={styles.refreshButton}
            disabled={loading}
          >
            ↻ Actualiser
          </button>
        </div>

        <div style={styles.filtersGrid}>
          <div style={styles.searchWrapper}>
            <span style={styles.searchIcon}>
              🔎
            </span>

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Rechercher une classe, matière, enseignant..."
              style={styles.searchInput}
            />
          </div>

          <select
            value={filterJour}
            onChange={(event) =>
              setFilterJour(event.target.value)
            }
            style={styles.input}
          >
            <option value="Tous">
              Tous les jours
            </option>

            {JOURS.map((jour) => (
              <option
                key={jour}
                value={jour}
              >
                {jour}
              </option>
            ))}
          </select>

          <select
            value={filterClasse}
            onChange={(event) =>
              setFilterClasse(event.target.value)
            }
            style={styles.input}
          >
            <option value="Toutes">
              Toutes les classes
            </option>

            {classes.map((classe) => (
              <option
                key={classe.id}
                value={classe.id}
              >
                {classe.nom}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(event) =>
              setFilterStatus(event.target.value)
            }
            style={styles.input}
          >
            <option value="Tous">
              Tous les statuts
            </option>

            <option value="Actifs">
              Actifs
            </option>

            <option value="Inactifs">
              Inactifs
            </option>
          </select>
        </div>
      </section>

      {/* ================================================== */}
      {/* TABLEAU */}
      {/* ================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Horaires enregistrés
            </h2>

            <p style={styles.tableCount}>
              {filteredHoraires.length} résultat
              {filteredHoraires.length > 1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.emptyState}>
            <div style={styles.loadingIcon}>
              ⏳
            </div>

            <h3 style={styles.emptyTitle}>
              Chargement...
            </h3>

            <p style={styles.emptyText}>
              Récupération des horaires.
            </p>
          </div>
        ) : filteredHoraires.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              📅
            </div>

            <h3 style={styles.emptyTitle}>
              Aucun horaire trouvé
            </h3>

            <p style={styles.emptyText}>
              Ajoutez votre premier horaire ou
              modifiez les filtres.
            </p>

            <button
              type="button"
              onClick={openAddForm}
              style={styles.primaryButton}
            >
              ＋ Ajouter un horaire
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Jour
                  </th>

                  <th style={styles.th}>
                    Heure
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Matière
                  </th>

                  <th style={styles.th}>
                    Enseignant
                  </th>

                  <th style={styles.th}>
                    Salle
                  </th>

                  <th style={styles.th}>
                    Année
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th
                    style={{
                      ...styles.th,
                      textAlign: "right",
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredHoraires.map(
                  (horaire) => {
                    const classe =
                      classeMap.get(
                        horaire.classe_id,
                      )

                    const matiere =
                      matiereMap.get(
                        horaire.matiere_id,
                      )

                    const enseignant =
                      enseignantMap.get(
                        horaire.enseignant_id,
                      )

                    return (
                      <tr key={horaire.id}>
                        <td style={styles.td}>
                          <div
                            style={
                              styles.dayBadge
                            }
                          >
                            {horaire.jour}
                          </div>
                        </td>

                        <td style={styles.td}>
                          <div
                            style={
                              styles.timeBlock
                            }
                          >
                            <strong>
                              {
                                horaire.heure_debut
                              }
                            </strong>

                            <span>
                              →
                            </span>

                            <strong>
                              {horaire.heure_fin}
                            </strong>
                          </div>
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {classe?.nom ??
                              "Classe inconnue"}
                          </strong>

                          {classe?.niveau && (
                            <div
                              style={
                                styles.mutedText
                              }
                            >
                              {classe.niveau}
                            </div>
                          )}
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {matiere?.nom ??
                              "Matière inconnue"}
                          </strong>

                          {matiere?.code && (
                            <div
                              style={
                                styles.mutedText
                              }
                            >
                              {matiere.code}
                            </div>
                          )}
                        </td>

                        <td style={styles.td}>
                          {enseignant
                            ? getTeacherName(
                                enseignant,
                              )
                            : "Enseignant inconnu"}
                        </td>

                        <td style={styles.td}>
                          {horaire.salle ? (
                            <span
                              style={
                                styles.roomBadge
                              }
                            >
                              🏫{" "}
                              {horaire.salle}
                            </span>
                          ) : (
                            <span
                              style={
                                styles.mutedText
                              }
                            >
                              Non définie
                            </span>
                          )}
                        </td>

                        <td style={styles.td}>
                          {horaire.annee_scolaire ??
                            "-"}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(horaire.actif
                                ? styles.statusActive
                                : styles.statusInactive),
                            }}
                          >
                            {horaire.actif
                              ? "Actif"
                              : "Inactif"}
                          </span>
                        </td>

                        <td
                          style={{
                            ...styles.td,
                            textAlign: "right",
                          }}
                        >
                          <div
                            style={
                              styles.actionGroup
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                openEditForm(
                                  horaire,
                                )
                              }
                              style={
                                styles.editButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                toggleStatus(
                                  horaire,
                                )
                              }
                              style={
                                styles.statusButton
                              }
                              title={
                                horaire.actif
                                  ? "Désactiver"
                                  : "Activer"
                              }
                            >
                              {horaire.actif
                                ? "⏸️"
                                : "▶️"}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleDelete(
                                  horaire,
                                )
                              }
                              style={
                                styles.deleteButton
                              }
                              title="Supprimer"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  },
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================== */}
      {/* INFORMATIONS */}
      {/* ================================================== */}

      <section style={styles.infoCard}>
        <div style={styles.infoIcon}>
          💡
        </div>

        <div>
          <h3 style={styles.infoTitle}>
            Gestion intelligente des horaires
          </h3>

          <p style={styles.infoText}>
            Le système empêche automatiquement
            qu'une même classe ou qu'un même
            enseignant ait deux cours qui se
            chevauchent le même jour et pendant
            la même année scolaire.
          </p>
        </div>
      </section>
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon,
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: string | number
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div style={styles.statContent}>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div style={styles.statDescription}>
          {description}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// FIELD
// ============================================================

function Field({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}

        {required && (
          <span style={styles.required}>
            *
          </span>
        )}
      </label>

      {children}
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    padding: "28px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

  header: {
    maxWidth: 1500,
    margin: "0 auto 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: 18,
  },

  backButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#344054",
    borderRadius: 12,
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14,
    boxShadow:
      "0 3px 10px rgba(15, 23, 42, 0.05)",
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.4,
    color: "#64748b",
    marginBottom: 5,
  },

  title: {
    margin: 0,
    fontSize: 30,
    lineHeight: 1.15,
    fontWeight: 850,
    letterSpacing: -0.7,
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#667085",
    fontSize: 14,
    lineHeight: 1.5,
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    borderRadius: 12,
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: 14,
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.2)",
  },

  secondaryButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#344054",
    borderRadius: 12,
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14,
  },

  refreshButton: {
    border: "1px solid #d7dee9",
    background: "#ffffff",
    color: "#344054",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 13,
  },

  successMessage: {
    maxWidth: 1500,
    margin: "0 auto 18px",
    padding: "13px 16px",
    borderRadius: 12,
    background: "#ecfdf3",
    border: "1px solid #a7f3d0",
    color: "#047857",
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontSize: 14,
    fontWeight: 700,
  },

  errorMessage: {
    maxWidth: 1500,
    margin: "0 auto 18px",
    padding: "13px 16px",
    borderRadius: 12,
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b42318",
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontSize: 14,
    fontWeight: 700,
  },

  messageClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "inherit",
    fontSize: 20,
    cursor: "pointer",
    lineHeight: 1,
  },

  statsGrid: {
    maxWidth: 1500,
    margin: "0 auto 22px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e4e9f0",
    borderRadius: 16,
    padding: 17,
    display: "flex",
    alignItems: "center",
    gap: 14,
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statLabel: {
    color: "#667085",
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 3,
  },

  statValue: {
    color: "#101828",
    fontSize: 24,
    fontWeight: 850,
    lineHeight: 1.1,
  },

  statDescription: {
    color: "#98a2b3",
    fontSize: 11,
    marginTop: 4,
  },

  formCard: {
    maxWidth: 1500,
    margin: "0 auto 22px",
    background: "#ffffff",
    border: "1px solid #e4e9f0",
    borderRadius: 18,
    padding: 22,
    boxShadow:
      "0 10px 30px rgba(15, 23, 42, 0.06)",
  },

  formHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 15,
    marginBottom: 22,
  },

  sectionKicker: {
    fontSize: 10,
    fontWeight: 850,
    letterSpacing: 1.2,
    color: "#2563eb",
    marginBottom: 5,
  },

  formTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 850,
  },

  formDescription: {
    margin: "6px 0 0",
    color: "#667085",
    fontSize: 13,
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    border: "1px solid #e4e9f0",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: 23,
    color: "#667085",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(230px, 1fr))",
    gap: 17,
  },

  fullWidth: {
    gridColumn: "1 / -1",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: 750,
    color: "#344054",
  },

  required: {
    color: "#dc2626",
    marginLeft: 3,
  },

  input: {
    width: "100%",
    minHeight: 44,
    boxSizing: "border-box",
    border: "1px solid #d7dee9",
    borderRadius: 10,
    background: "#ffffff",
    color: "#172033",
    padding: "10px 12px",
    outline: "none",
    fontSize: 14,
  },

  checkboxLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: 9,
    fontSize: 14,
    fontWeight: 700,
    color: "#344054",
    cursor: "pointer",
  },

  formActions: {
    marginTop: 22,
    paddingTop: 18,
    borderTop: "1px solid #edf0f4",
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    flexWrap: "wrap",
  },

  filterCard: {
    maxWidth: 1500,
    margin: "0 auto 18px",
    background: "#ffffff",
    border: "1px solid #e4e9f0",
    borderRadius: 18,
    padding: 20,
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  filterHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 17,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 850,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(280px, 2fr) repeat(3, minmax(160px, 1fr))",
    gap: 10,
  },

  searchWrapper: {
    position: "relative",
  },

  searchIcon: {
    position: "absolute",
    left: 13,
    top: "50%",
    transform: "translateY(-50%)",
    fontSize: 16,
    zIndex: 1,
  },

  searchInput: {
    width: "100%",
    minHeight: 44,
    boxSizing: "border-box",
    border: "1px solid #d7dee9",
    borderRadius: 10,
    background: "#ffffff",
    color: "#172033",
    padding:
      "10px 12px 10px 39px",
    outline: "none",
    fontSize: 14,
  },

  tableCard: {
    maxWidth: 1500,
    margin: "0 auto 20px",
    background: "#ffffff",
    border: "1px solid #e4e9f0",
    borderRadius: 18,
    overflow: "hidden",
    boxShadow:
      "0 8px 25px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    padding: "18px 20px",
    borderBottom: "1px solid #edf0f4",
  },

  tableCount: {
    margin: "5px 0 0",
    color: "#98a2b3",
    fontSize: 12,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1100,
  },

  th: {
    background: "#f8fafc",
    borderBottom: "1px solid #e4e9f0",
    color: "#667085",
    fontSize: 11,
    fontWeight: 850,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    padding: "12px 14px",
    textAlign: "left",
    whiteSpace: "nowrap",
  },

  td: {
    borderBottom: "1px solid #edf0f4",
    padding: "14px",
    color: "#344054",
    fontSize: 13,
    verticalAlign: "middle",
  },

  dayBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: 8,
    padding: "6px 9px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontWeight: 800,
    fontSize: 12,
    whiteSpace: "nowrap",
  },

  timeBlock: {
    display: "flex",
    alignItems: "center",
    gap: 5,
    whiteSpace: "nowrap",
    color: "#172033",
  },

  roomBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    background: "#f8fafc",
    border: "1px solid #e4e9f0",
    borderRadius: 8,
    padding: "6px 8px",
    fontSize: 12,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  mutedText: {
    color: "#98a2b3",
    fontSize: 11,
    marginTop: 3,
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: 999,
    padding: "5px 9px",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusActive: {
    background: "#ecfdf3",
    color: "#047857",
  },

  statusInactive: {
    background: "#f2f4f7",
    color: "#667085",
  },

  actionGroup: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 6,
  },

  editButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    border: "1px solid #bfdbfe",
    background: "#eff6ff",
    cursor: "pointer",
  },

  statusButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    border: "1px solid #d7dee9",
    background: "#ffffff",
    cursor: "pointer",
  },

  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    border: "1px solid #fecaca",
    background: "#fef2f2",
    cursor: "pointer",
  },

  emptyState: {
    padding: "65px 20px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: 44,
    marginBottom: 12,
  },

  loadingIcon: {
    fontSize: 36,
    marginBottom: 12,
  },

  emptyTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 850,
    color: "#344054",
  },

  emptyText: {
    margin: "7px auto 18px",
    color: "#98a2b3",
    fontSize: 13,
    maxWidth: 500,
  },

  infoCard: {
    maxWidth: 1500,
    margin: "0 auto",
    display: "flex",
    alignItems: "flex-start",
    gap: 13,
    padding: 17,
    borderRadius: 15,
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
  },

  infoIcon: {
    fontSize: 24,
  },

  infoTitle: {
    margin: "0 0 5px",
    fontSize: 14,
    fontWeight: 850,
    color: "#1e40af",
  },

  infoText: {
    margin: 0,
    color: "#365486",
    fontSize: 13,
    lineHeight: 1.55,
  },
}