import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// PROPS
// ============================================================

type NotesProps = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// TYPES
// ============================================================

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
}

type Matiere = {
  id: string
  nom: string
  code: string | null
}

type TypeEpreuve = {
  id: string
  nom: string
  code: string | null
  categorie: string
  bareme: number
  coefficient: number
  annee_scolaire: string
}

type Periode = {
  id: string
  nom: string
  code: string | null
  annee_scolaire: string
  type: string
  date_debut: string
  date_fin: string
}

type COTATION = {
  id: string
  nom: string
  code: string | null
  matiere_id: string
  classe_id: string
  type_epreuve_id: string
  periode_id: string | null
  annee_scolaire: string
  bareme: number
  coefficient: number
  actif: boolean
}

type NOTE = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string
  matiere_id: string
  type_epreuve_id: string
  cotation_id: string | null
  periode_id: string | null
  annee_scolaire: string
  note: number
  bareme: number
  coefficient: number
  date_note: string | null
  observation: string | null
  actif: boolean
  created_at: string
  updated_at: string | null
}

type FormData = {
  eleve_id: string
  classe_id: string
  matiere_id: string
  type_epreuve_id: string
  cotation_id: string
  periode_id: string
  annee_scolaire: string
  note: string
  bareme: string
  coefficient: string
  date_note: string
  observation: string
  actif: boolean
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Notes({
  establishmentId,
  onBack,
}: NotesProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [notes, setNotes] =
    useState<NOTE[]>([])

  const [eleves, setEleves] =
    useState<Eleve[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [matieres, setMatieres] =
    useState<Matiere[]>([])

  const [typesEpreuves, setTypesEpreuves] =
    useState<TypeEpreuve[]>([])

  const [periodes, setPeriodes] =
    useState<Periode[]>([])

  const [cotations, setCotations] =
    useState<COTATION[]>([])

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [search, setSearch] =
    useState("")

  const [filterClasse, setFilterClasse] =
    useState("toutes")

  const [filterMatiere, setFilterMatiere] =
    useState("toutes")

  const [filterType, setFilterType] =
    useState("tous")

  const [filterPeriode, setFilterPeriode] =
    useState("toutes")

  const [filterAnnee, setFilterAnnee] =
    useState("toutes")

  const [filterStatut, setFilterStatut] =
    useState("tous")

  const [showForm, setShowForm] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [details, setDetails] =
    useState<NOTE | null>(null)

  const [message, setMessage] =
    useState("")

  const [error, setError] =
    useState("")

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const emptyForm: FormData = {
    eleve_id: "",
    classe_id: "",
    matiere_id: "",
    type_epreuve_id: "",
    cotation_id: "",
    periode_id: "",
    annee_scolaire: "",
    note: "",
    bareme: "20",
    coefficient: "1",
    date_note: "",
    observation: "",
    actif: true,
  }

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        notesResult,
        elevesResult,
        classesResult,
        matieresResult,
        typesResult,
        periodesResult,
        cotationsResult,
      ] = await Promise.all([
        supabase
          .from("notes")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("annee_scolaire", {
            ascending: false,
          })
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom"),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom"),

        supabase
          .from("matieres")
          .select(
            "id, nom, code",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom"),

        supabase
          .from("types_epreuves")
          .select(
            "id, nom, code, categorie, bareme, coefficient, annee_scolaire",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom"),

        supabase
          .from("periodes")
          .select(
            "id, nom, code, annee_scolaire, type, date_debut, date_fin",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("date_debut"),

        supabase
          .from("cotations")
          .select(
            "id, nom, code, matiere_id, classe_id, type_epreuve_id, periode_id, annee_scolaire, bareme, coefficient, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .eq("actif", true)
          .order("nom"),
      ])

      if (notesResult.error) {
        throw notesResult.error
      }

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (matieresResult.error) {
        throw matieresResult.error
      }

      if (typesResult.error) {
        throw typesResult.error
      }

      if (periodesResult.error) {
        throw periodesResult.error
      }

      if (cotationsResult.error) {
        throw cotationsResult.error
      }

      setNotes(
        (notesResult.data ??
          []) as NOTE[],
      )

      setEleves(
        (elevesResult.data ??
          []) as Eleve[],
      )

      setClasses(
        (classesResult.data ??
          []) as Classe[],
      )

      setMatieres(
        (matieresResult.data ??
          []) as Matiere[],
      )

      setTypesEpreuves(
        (typesResult.data ??
          []) as TypeEpreuve[],
      )

      setPeriodes(
        (periodesResult.data ??
          []) as Periode[],
      )

      setCotations(
        (cotationsResult.data ??
          []) as COTATION[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // NOM ÉLÈVE
  // ==========================================================

  function getEleveName(
    id: string,
  ): string {
    const eleve =
      eleves.find(
        (item) => item.id === id,
      )

    if (!eleve) {
      return "Élève inconnu"
    }

    return [
      eleve.nom,
      eleve.postnom,
      eleve.prenom,
    ]
      .filter(Boolean)
      .join(" ")
  }

  // ==========================================================
  // MATIÈRE
  // ==========================================================

  function getMatiereName(
    id: string,
  ): string {
    return (
      matieres.find(
        (item) => item.id === id,
      )?.nom ?? "Matière inconnue"
    )
  }

  // ==========================================================
  // CLASSE
  // ==========================================================

  function getClasseName(
    id: string,
  ): string {
    return (
      classes.find(
        (item) => item.id === id,
      )?.nom ?? "Classe inconnue"
    )
  }

  // ==========================================================
  // TYPE
  // ==========================================================

  function getTypeName(
    id: string,
  ): string {
    return (
      typesEpreuves.find(
        (item) => item.id === id,
      )?.nom ??
      "Type inconnu"
    )
  }

  // ==========================================================
  // PÉRIODE
  // ==========================================================

  function getPeriodeName(
    id: string | null,
  ): string {
    if (!id) {
      return "Aucune période"
    }

    return (
      periodes.find(
        (item) => item.id === id,
      )?.nom ??
      "Période inconnue"
    )
  }

  // ==========================================================
  // NOM COMPLET
  // ==========================================================

  function getEleveMatricule(
    id: string,
  ): string {
    return (
      eleves.find(
        (item) => item.id === id,
      )?.matricule ?? ""
    )
  }

  // ==========================================================
  // POURCENTAGE
  // ==========================================================

  function calculatePercentage(
    note: number,
    bareme: number,
  ): number {
    if (!bareme || bareme <= 0) {
      return 0
    }

    return (
      (note / bareme) *
      100
    )
  }

  // ==========================================================
  // ANNÉES
  // ==========================================================

  const anneesScolaires =
    useMemo(() => {
      const values = new Set<string>()

      notes.forEach((item) => {
        if (item.annee_scolaire) {
          values.add(
            item.annee_scolaire,
          )
        }
      })

      cotations.forEach((item) => {
        if (item.annee_scolaire) {
          values.add(
            item.annee_scolaire,
          )
        }
      })

      periodes.forEach((item) => {
        if (item.annee_scolaire) {
          values.add(
            item.annee_scolaire,
          )
        }
      })

      return Array.from(values).sort()
    }, [
      notes,
      cotations,
      periodes,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total =
      notes.length

    const actifs =
      notes.filter(
        (item) => item.actif,
      ).length

    const inactifs =
      total - actifs

    const moyenne =
      total > 0
        ? notes.reduce(
            (sum, item) =>
              sum +
              calculatePercentage(
                Number(item.note),
                Number(item.bareme),
              ),
            0,
          ) / total
        : 0

    const totalEleves =
      new Set(
        notes.map(
          (item) => item.eleve_id,
        ),
      ).size

    const totalMatieres =
      new Set(
        notes.map(
          (item) => item.matiere_id,
        ),
      ).size

    const totalClasses =
      new Set(
        notes.map(
          (item) => item.classe_id,
        ),
      ).size

    return {
      total,
      actifs,
      inactifs,
      moyenne,
      totalEleves,
      totalMatieres,
      totalClasses,
    }
  }, [notes])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredNotes =
    useMemo(() => {
      const value =
        search
          .trim()
          .toLowerCase()

      return notes.filter(
        (item) => {
          const eleve =
            eleves.find(
              (element) =>
                element.id ===
                item.eleve_id,
            )

          const searchable = [
            eleve?.nom ?? "",
            eleve?.postnom ?? "",
            eleve?.prenom ?? "",
            eleve?.matricule ?? "",
            getMatiereName(
              item.matiere_id,
            ),
            getClasseName(
              item.classe_id,
            ),
            getTypeName(
              item.type_epreuve_id,
            ),
            getPeriodeName(
              item.periode_id,
            ),
            item.annee_scolaire,
            item.observation ?? "",
          ]
            .join(" ")
            .toLowerCase()

          const matchSearch =
            !value ||
            searchable.includes(value)

          const matchClasse =
            filterClasse ===
              "toutes" ||
            item.classe_id ===
              filterClasse

          const matchMatiere =
            filterMatiere ===
              "toutes" ||
            item.matiere_id ===
              filterMatiere

          const matchType =
            filterType === "tous" ||
            item.type_epreuve_id ===
              filterType

          const matchPeriode =
            filterPeriode ===
              "toutes" ||
            item.periode_id ===
              filterPeriode

          const matchAnnee =
            filterAnnee === "toutes" ||
            item.annee_scolaire ===
              filterAnnee

          const matchStatut =
            filterStatut === "tous" ||
            (filterStatut ===
              "actif" &&
              item.actif) ||
            (filterStatut ===
              "inactif" &&
              !item.actif)

          return (
            matchSearch &&
            matchClasse &&
            matchMatiere &&
            matchType &&
            matchPeriode &&
            matchAnnee &&
            matchStatut
          )
        },
      )
    }, [
      notes,
      eleves,
      search,
      filterClasse,
      filterMatiere,
      filterType,
      filterPeriode,
      filterAnnee,
      filterStatut,
    ])

  // ==========================================================
  // OUVRIR CRÉATION
  // ==========================================================

  function openCreate() {
    setEditingId(null)

    setForm({
      ...emptyForm,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function openEdit(
    item: NOTE,
  ) {
    setEditingId(item.id)

    setForm({
      eleve_id:
        item.eleve_id,
      classe_id:
        item.classe_id,
      matiere_id:
        item.matiere_id,
      type_epreuve_id:
        item.type_epreuve_id,
      cotation_id:
        item.cotation_id ??
        "",
      periode_id:
        item.periode_id ??
        "",
      annee_scolaire:
        item.annee_scolaire,
      note: String(
        item.note,
      ),
      bareme: String(
        item.bareme,
      ),
      coefficient: String(
        item.coefficient,
      ),
      date_note:
        item.date_note ??
        "",
      observation:
        item.observation ??
        "",
      actif: item.actif,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  // ==========================================================
  // FERMER
  // ==========================================================

  function closeForm() {
    if (saving) {
      return
    }

    setShowForm(false)
    setEditingId(null)

    setForm({
      ...emptyForm,
    })
  }

  // ==========================================================
  // CHANGEMENT ÉLÈVE
  // ==========================================================

  function handleEleveChange(
    value: string,
  ) {
    const eleve =
      eleves.find(
        (item) =>
          item.id === value,
      )

    setForm((current) => ({
      ...current,
      eleve_id: value,
      classe_id:
        eleve?.classe_id ??
        current.classe_id,
    }))
  }

  // ==========================================================
  // CHANGEMENT CLASSE
  // ==========================================================

  function handleClasseChange(
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      classe_id: value,
      eleve_id: "",
    }))
  }

  // ==========================================================
  // CHANGEMENT COTATION
  // ==========================================================

  function handleCotationChange(
    value: string,
  ) {
    const cotation =
      cotations.find(
        (item) =>
          item.id === value,
      )

    if (!cotation) {
      setForm((current) => ({
        ...current,
        cotation_id: value,
      }))

      return
    }

    setForm((current) => ({
      ...current,
      cotation_id: value,
      matiere_id:
        cotation.matiere_id,
      classe_id:
        cotation.classe_id,
      type_epreuve_id:
        cotation.type_epreuve_id,
      periode_id:
        cotation.periode_id ??
        "",
      annee_scolaire:
        cotation.annee_scolaire,
      bareme: String(
        cotation.bareme,
      ),
      coefficient: String(
        cotation.coefficient,
      ),
    }))
  }

  // ==========================================================
  // CHANGEMENT TYPE D'ÉPREUVE
  // ==========================================================

  function handleTypeChange(
    value: string,
  ) {
    const type =
      typesEpreuves.find(
        (item) =>
          item.id === value,
      )

    setForm((current) => ({
      ...current,
      type_epreuve_id: value,
      bareme: type
        ? String(type.bareme)
        : current.bareme,
      coefficient: type
        ? String(
            type.coefficient,
          )
        : current.coefficient,
      annee_scolaire:
        type?.annee_scolaire ||
        current.annee_scolaire,
    }))
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validateForm(): boolean {
    if (!form.eleve_id) {
      setError(
        "Veuillez sélectionner un élève.",
      )
      return false
    }

    if (!form.classe_id) {
      setError(
        "Veuillez sélectionner une classe.",
      )
      return false
    }

    if (!form.matiere_id) {
      setError(
        "Veuillez sélectionner une matière.",
      )
      return false
    }

    if (!form.type_epreuve_id) {
      setError(
        "Veuillez sélectionner un type d'épreuve.",
      )
      return false
    }

    if (!form.annee_scolaire.trim()) {
      setError(
        "Veuillez saisir l'année scolaire.",
      )
      return false
    }

    const note =
      Number(form.note)

    const bareme =
      Number(form.bareme)

    const coefficient =
      Number(form.coefficient)

    if (
      !Number.isFinite(note) ||
      note < 0
    ) {
      setError(
        "La note doit être supérieure ou égale à 0.",
      )
      return false
    }

    if (
      !Number.isFinite(bareme) ||
      bareme <= 0
    ) {
      setError(
        "Le barème doit être supérieur à 0.",
      )
      return false
    }

    if (note > bareme) {
      setError(
        `La note (${note}) ne peut pas dépasser le barème (${bareme}).`,
      )
      return false
    }

    if (
      !Number.isFinite(
        coefficient,
      ) ||
      coefficient <= 0
    ) {
      setError(
        "Le coefficient doit être supérieur à 0.",
      )
      return false
    }

    return true
  }

  // ==========================================================
  // DOUBLON
  // ==========================================================

  function hasDuplicate(): boolean {
    return notes.some(
      (item) => {
        if (
          editingId &&
          item.id === editingId
        ) {
          return false
        }

        return (
          item.eleve_id ===
            form.eleve_id &&
          item.matiere_id ===
            form.matiere_id &&
          item.type_epreuve_id ===
            form.type_epreuve_id &&
          item.periode_id ===
            (form.periode_id ||
              null) &&
          item.annee_scolaire ===
            form.annee_scolaire.trim()
        )
      },
    )
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    if (!validateForm()) {
      return
    }

    if (hasDuplicate()) {
      setError(
        "Une note existe déjà pour cet élève, cette matière, cette épreuve, cette période et cette année scolaire.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,

        eleve_id:
          form.eleve_id,

        classe_id:
          form.classe_id,

        matiere_id:
          form.matiere_id,

        type_epreuve_id:
          form.type_epreuve_id,

        cotation_id:
          form.cotation_id ||
          null,

        periode_id:
          form.periode_id ||
          null,

        annee_scolaire:
          form.annee_scolaire.trim(),

        note:
          Number(form.note),

        bareme:
          Number(form.bareme),

        coefficient:
          Number(form.coefficient),

        date_note:
          form.date_note ||
          null,

        observation:
          form.observation.trim() ||
          null,

        actif:
          form.actif,

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const {
          error: updateError,
        } = await supabase
          .from("notes")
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
          "Note modifiée avec succès.",
        )
      } else {
        const {
          error: insertError,
        } = await supabase
          .from("notes")
          .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Note enregistrée avec succès.",
        )
      }

      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la note.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function handleDelete(
    item: NOTE,
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous supprimer la note de ${getEleveName(
          item.eleve_id,
        )} ?`,
      )

    if (!confirmed) {
      return
    }

    setError("")
    setMessage("")

    try {
      const {
        error: deleteError,
      } = await supabase
        .from("notes")
        .delete()
        .eq("id", item.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (deleteError) {
        throw deleteError
      }

      setNotes((current) =>
        current.filter(
          (element) =>
            element.id !== item.id,
        ),
      )

      setMessage(
        "Note supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer la note.",
      )
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleActive(
    item: NOTE,
  ) {
    setError("")
    setMessage("")

    try {
      const nouveauStatut =
        !item.actif

      const {
        error: updateError,
      } = await supabase
        .from("notes")
        .update({
          actif: nouveauStatut,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", item.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (updateError) {
        throw updateError
      }

      setNotes((current) =>
        current.map((element) =>
          element.id === item.id
            ? {
                ...element,
                actif:
                  nouveauStatut,
              }
            : element,
        ),
      )

      setMessage(
        nouveauStatut
          ? "Note activée."
          : "Note désactivée.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut.",
      )
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimer() {
    window.print()
  }

  // ==========================================================
  // RENDU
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
            <h1 style={styles.title}>
              📝 Notes
            </h1>

            <p style={styles.subtitle}>
              Gestion des notes et résultats des
              élèves.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              void loadData()
            }
            style={styles.secondaryButton}
          >
            ↻ Actualiser
          </button>

          <button
            type="button"
            onClick={imprimer}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={openCreate}
            style={styles.primaryButton}
          >
            + Ajouter une note
          </button>
        </div>
      </header>

      {/* ================================================== */}
      {/* MESSAGES */}
      {/* ================================================== */}

      {message && (
        <div style={styles.successMessage}>
          ✓ {message}
        </div>
      )}

      {error && (
        <div style={styles.errorMessage}>
          ⚠️ {error}
        </div>
      )}

      {/* ================================================== */}
      {/* STATISTIQUES */}
      {/* ================================================== */}

      <section style={styles.statsGrid}>
        <StatCard
          icon="📝"
          label="Total notes"
          value={String(stats.total)}
        />

        <StatCard
          icon="🟢"
          label="Actives"
          value={String(stats.actifs)}
        />

        <StatCard
          icon="👨‍🎓"
          label="Élèves concernés"
          value={String(
            stats.totalEleves,
          )}
        />

        <StatCard
          icon="📚"
          label="Matières"
          value={String(
            stats.totalMatieres,
          )}
        />

        <StatCard
          icon="🏫"
          label="Classes"
          value={String(
            stats.totalClasses,
          )}
        />

        <StatCard
          icon="📊"
          label="Moyenne générale"
          value={`${formatNumber(
            stats.moyenne,
          )}%`}
        />
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section
        style={styles.filterCard}
        className="notes-filters"
      >
        <div style={styles.searchWrapper}>
          <span>🔎</span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher un élève, matricule, matière..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterClasse}
          onChange={(event) =>
            setFilterClasse(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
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
          value={filterMatiere}
          onChange={(event) =>
            setFilterMatiere(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les matières
          </option>

          {matieres.map(
            (matiere) => (
              <option
                key={matiere.id}
                value={matiere.id}
              >
                {matiere.nom}
              </option>
            ),
          )}
        </select>

        <select
          value={filterType}
          onChange={(event) =>
            setFilterType(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les types
          </option>

          {typesEpreuves.map(
            (type) => (
              <option
                key={type.id}
                value={type.id}
              >
                {type.nom}
              </option>
            ),
          )}
        </select>

        <select
          value={filterPeriode}
          onChange={(event) =>
            setFilterPeriode(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les périodes
          </option>

          {periodes.map(
            (periode) => (
              <option
                key={periode.id}
                value={periode.id}
              >
                {periode.nom}
              </option>
            ),
          )}
        </select>

        <select
          value={filterAnnee}
          onChange={(event) =>
            setFilterAnnee(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les années
          </option>

          {anneesScolaires.map(
            (annee) => (
              <option
                key={annee}
                value={annee}
              >
                {annee}
              </option>
            ),
          )}
        </select>

        <select
          value={filterStatut}
          onChange={(event) =>
            setFilterStatut(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les statuts
          </option>

          <option value="actif">
            Actives
          </option>

          <option value="inactif">
            Inactives
          </option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterClasse("toutes")
            setFilterMatiere("toutes")
            setFilterType("tous")
            setFilterPeriode("toutes")
            setFilterAnnee("toutes")
            setFilterStatut("tous")
          }}
          style={styles.resetButton}
        >
          Réinitialiser
        </button>
      </section>

      {/* ================================================== */}
      {/* TABLEAU */}
      {/* ================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.tableTitle}>
              Liste des notes
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredNotes.length} note
              {filteredNotes.length > 1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />
            Chargement des notes...
          </div>
        ) : filteredNotes.length ===
          0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              📝
            </div>

            <h3>
              Aucune note
            </h3>

            <p>
              Commencez par enregistrer une
              note.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Ajouter une note
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Élève
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Matière
                  </th>

                  <th style={styles.th}>
                    Épreuve
                  </th>

                  <th style={styles.th}>
                    Période
                  </th>

                  <th style={styles.th}>
                    Note
                  </th>

                  <th style={styles.th}>
                    Pourcentage
                  </th>

                  <th style={styles.th}>
                    Coeff.
                  </th>

                  <th style={styles.th}>
                    Année
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th style={styles.th}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredNotes.map(
                  (item) => {
                    const percentage =
                      calculatePercentage(
                        Number(item.note),
                        Number(item.bareme),
                      )

                    return (
                      <tr
                        key={item.id}
                      >
                        <td style={styles.td}>
                          <div
                            style={
                              styles.studentName
                            }
                          >
                            👨‍🎓{" "}
                            {getEleveName(
                              item.eleve_id,
                            )}
                          </div>

                          {getEleveMatricule(
                            item.eleve_id,
                          ) && (
                            <span
                              style={
                                styles.matricule
                              }
                            >
                              {getEleveMatricule(
                                item.eleve_id,
                              )}
                            </span>
                          )}
                        </td>

                        <td style={styles.td}>
                          {getClasseName(
                            item.classe_id,
                          )}
                        </td>

                        <td style={styles.td}>
                          {getMatiereName(
                            item.matiere_id,
                          )}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.typeBadge
                            }
                          >
                            {getTypeName(
                              item.type_epreuve_id,
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {getPeriodeName(
                            item.periode_id,
                          )}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.noteBadge
                            }
                          >
                            {formatNumber(
                              Number(
                                item.note,
                              ),
                            )}
                            /
                            {formatNumber(
                              Number(
                                item.bareme,
                              ),
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.percentageBadge,
                              ...(percentage >=
                              50
                                ? styles.successPercentage
                                : styles.lowPercentage),
                            }}
                          >
                            {formatNumber(
                              percentage,
                            )}
                            %
                          </span>
                        </td>

                        <td style={styles.td}>
                          ×{" "}
                          {formatNumber(
                            Number(
                              item.coefficient,
                            ),
                          )}
                        </td>

                        <td style={styles.td}>
                          {
                            item.annee_scolaire
                          }
                        </td>

                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(item.actif
                                ? styles.activeBadge
                                : styles.inactiveBadge),
                            }}
                          >
                            {item.actif
                              ? "Active"
                              : "Inactive"}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <div
                            style={
                              styles.actionGroup
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setDetails(
                                  item,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Détails"
                            >
                              👁️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openEdit(
                                  item,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void toggleActive(
                                  item,
                                )
                              }
                              style={
                                styles.smallButton
                              }
                              title={
                                item.actif
                                  ? "Désactiver"
                                  : "Activer"
                              }
                            >
                              {item.actif
                                ? "⏸️"
                                : "▶️"}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void handleDelete(
                                  item,
                                )
                              }
                              style={{
                                ...styles.smallButton,
                                ...styles.deleteButton,
                              }}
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
      {/* MODALE FORMULAIRE */}
      {/* ================================================== */}

      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {editingId
                    ? "Modifier la note"
                    : "Nouvelle note"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Enregistrez le résultat d'un
                  élève.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(event) =>
                void handleSubmit(event)
              }
            >
              <div
                style={styles.modalBody}
              >
                {/* CLASSE */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Classe *
                  </label>

                  <select
                    value={
                      form.classe_id
                    }
                    onChange={(event) =>
                      handleClasseChange(
                        event.target
                          .value,
                      )
                    }
                    style={styles.input}
                  >
                    <option value="">
                      Sélectionner une classe
                    </option>

                    {classes.map(
                      (classe) => (
                        <option
                          key={
                            classe.id
                          }
                          value={
                            classe.id
                          }
                        >
                          {classe.nom}
                          {classe.niveau
                            ? ` — ${classe.niveau}`
                            : ""}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* ÉLÈVE */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Élève *
                  </label>

                  <select
                    value={
                      form.eleve_id
                    }
                    onChange={(event) =>
                      handleEleveChange(
                        event.target
                          .value,
                      )
                    }
                    style={styles.input}
                  >
                    <option value="">
                      Sélectionner un élève
                    </option>

                    {eleves
                      .filter(
                        (eleve) =>
                          !form.classe_id ||
                          eleve.classe_id ===
                            form.classe_id,
                      )
                      .map(
                        (eleve) => (
                          <option
                            key={
                              eleve.id
                            }
                            value={
                              eleve.id
                            }
                          >
                            {getEleveName(
                              eleve.id,
                            )}
                            {eleve.matricule
                              ? ` — ${eleve.matricule}`
                              : ""}
                          </option>
                        ),
                      )}
                  </select>
                </div>

                {/* COTATION */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Cotation
                  </label>

                  <select
                    value={
                      form.cotation_id
                    }
                    onChange={(event) =>
                      handleCotationChange(
                        event.target
                          .value,
                      )
                    }
                    style={styles.input}
                  >
                    <option value="">
                      Sélectionner une cotation
                    </option>

                    {cotations
                      .filter(
                        (cotation) =>
                          (!form.classe_id ||
                            cotation.classe_id ===
                              form.classe_id) &&
                          (!form.matiere_id ||
                            cotation.matiere_id ===
                              form.matiere_id),
                      )
                      .map(
                        (cotation) => (
                          <option
                            key={
                              cotation.id
                            }
                            value={
                              cotation.id
                            }
                          >
                            {cotation.nom} —{" "}
                            {
                              cotation.annee_scolaire
                            }
                          </option>
                        ),
                      )}
                  </select>

                  <small
                    style={
                      styles.helperText
                    }
                  >
                    La sélection d'une cotation
                    remplit automatiquement le
                    barème et le coefficient.
                  </small>
                </div>

                {/* MATIÈRE + TYPE */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Matière *
                    </label>

                    <select
                      value={
                        form.matiere_id
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            matiere_id:
                              event
                                .target
                                .value,
                            cotation_id:
                              "",
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      <option value="">
                        Sélectionner une matière
                      </option>

                      {matieres.map(
                        (matiere) => (
                          <option
                            key={
                              matiere.id
                            }
                            value={
                              matiere.id
                            }
                          >
                            {matiere.nom}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Type d'épreuve *
                    </label>

                    <select
                      value={
                        form.type_epreuve_id
                      }
                      onChange={(
                        event,
                      ) =>
                        handleTypeChange(
                          event.target
                            .value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      <option value="">
                        Sélectionner une épreuve
                      </option>

                      {typesEpreuves.map(
                        (type) => (
                          <option
                            key={type.id}
                            value={
                              type.id
                            }
                          >
                            {type.nom}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>

                {/* PÉRIODE + ANNÉE */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Période scolaire
                    </label>

                    <select
                      value={
                        form.periode_id
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            periode_id:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      <option value="">
                        Aucune période
                      </option>

                      {periodes
                        .filter(
                          (periode) =>
                            !form
                              .annee_scolaire ||
                            periode.annee_scolaire ===
                              form.annee_scolaire,
                        )
                        .map(
                          (
                            periode,
                          ) => (
                            <option
                              key={
                                periode.id
                              }
                              value={
                                periode.id
                              }
                            >
                              {
                                periode.nom
                              }{" "}
                              —{" "}
                              {
                                periode.annee_scolaire
                              }
                            </option>
                          ),
                        )}
                    </select>
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Année scolaire *
                    </label>

                    <input
                      value={
                        form.annee_scolaire
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            annee_scolaire:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      placeholder="Ex. 2026-2027"
                      style={
                        styles.input
                      }
                    />
                  </div>
                </div>

                {/* NOTE + BARÈME */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Note obtenue *
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.note
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            note: event
                              .target
                              .value,
                          }),
                        )
                      }
                      placeholder="Ex. 15"
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Barème *
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={
                        form.bareme
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            bareme:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>
                </div>

                {/* COEFFICIENT + DATE */}

                <div
                  style={styles.formGrid}
                >
                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Coefficient *
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={
                        form.coefficient
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            coefficient:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div
                    style={
                      styles.formGroup
                    }
                  >
                    <label
                      style={
                        styles.label
                      }
                    >
                      Date de la note
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_note
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            date_note:
                              event
                                .target
                                .value,
                          }),
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>
                </div>

                {/* APERÇU */}

                {form.note !== "" &&
                  form.bareme !== "" && (
                    <div
                      style={
                        styles.previewBox
                      }
                    >
                      <div>
                        <span
                          style={
                            styles.previewLabel
                          }
                        >
                          Résultat
                        </span>

                        <strong
                          style={
                            styles.previewValue
                          }
                        >
                          {formatNumber(
                            Number(
                              form.note,
                            ),
                          )}
                          /
                          {formatNumber(
                            Number(
                              form.bareme,
                            ),
                          )}
                        </strong>
                      </div>

                      <div>
                        <span
                          style={
                            styles.previewLabel
                          }
                        >
                          Pourcentage
                        </span>

                        <strong
                          style={
                            styles.previewValue
                          }
                        >
                          {formatNumber(
                            calculatePercentage(
                              Number(
                                form.note,
                              ),
                              Number(
                                form.bareme,
                              ),
                            ),
                          )}
                          %
                        </strong>
                      </div>

                      <div>
                        <span
                          style={
                            styles.previewLabel
                          }
                        >
                          Points pondérés
                        </span>

                        <strong
                          style={
                            styles.previewValue
                          }
                        >
                          {formatNumber(
                            Number(
                              form.note,
                            ) *
                              Number(
                                form.coefficient ||
                                  0,
                              ),
                          )}
                        </strong>
                      </div>
                    </div>
                  )}

                {/* OBSERVATION */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Observation
                  </label>

                  <textarea
                    value={
                      form.observation
                    }
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          observation:
                            event
                              .target
                              .value,
                        }),
                      )
                    }
                    rows={4}
                    placeholder="Observation concernant la note..."
                    style={
                      styles.textarea
                    }
                  />
                </div>

                {/* ACTIF */}

                <label
                  style={
                    styles.checkboxRow
                  }
                >
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          actif:
                            event
                              .target
                              .checked,
                        }),
                      )
                    }
                  />

                  <span>
                    Note active
                  </span>
                </label>
              </div>

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={
                    styles.cancelButton
                  }
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={
                    styles.primaryButton
                  }
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Enregistrer la note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* MODALE DÉTAILS */}
      {/* ================================================== */}

      {details && (
        <div style={styles.overlay}>
          <div
            style={
              styles.detailModal
            }
          >
            <div
              style={
                styles.modalHeader
              }
            >
              <div>
                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  📝 Note de{" "}
                  {getEleveName(
                    details.eleve_id,
                  )}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Détails du résultat
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDetails(null)
                }
                style={
                  styles.closeButton
                }
              >
                ×
              </button>
            </div>

            <div
              style={
                styles.detailBody
              }
            >
              <div
                style={
                  styles.resultHighlight
                }
              >
                <div
                  style={
                    styles.resultMain
                  }
                >
                  {formatNumber(
                    Number(
                      details.note,
                    ),
                  )}
                  <span>
                    /
                    {formatNumber(
                      Number(
                        details.bareme,
                      ),
                    )}
                  </span>
                </div>

                <div
                  style={
                    styles.resultPercent
                  }
                >
                  {formatNumber(
                    calculatePercentage(
                      Number(
                        details.note,
                      ),
                      Number(
                        details.bareme,
                      ),
                    ),
                  )}
                  %
                </div>
              </div>

              <div
                style={
                  styles.detailGrid
                }
              >
                <DetailItem
                  label="Élève"
                  value={getEleveName(
                    details.eleve_id,
                  )}
                />

                <DetailItem
                  label="Matricule"
                  value={
                    getEleveMatricule(
                      details.eleve_id,
                    ) || "—"
                  }
                />

                <DetailItem
                  label="Classe"
                  value={getClasseName(
                    details.classe_id,
                  )}
                />

                <DetailItem
                  label="Matière"
                  value={getMatiereName(
                    details.matiere_id,
                  )}
                />

                <DetailItem
                  label="Type d'épreuve"
                  value={getTypeName(
                    details.type_epreuve_id,
                  )}
                />

                <DetailItem
                  label="Période"
                  value={getPeriodeName(
                    details.periode_id,
                  )}
                />

                <DetailItem
                  label="Coefficient"
                  value={`× ${formatNumber(
                    Number(
                      details.coefficient,
                    ),
                  )}`}
                />

                <DetailItem
                  label="Année scolaire"
                  value={
                    details.annee_scolaire
                  }
                />

                <DetailItem
                  label="Date"
                  value={
                    details.date_note ??
                    "Non définie"
                  }
                />

                <DetailItem
                  label="Statut"
                  value={
                    details.actif
                      ? "Active"
                      : "Inactive"
                  }
                />
              </div>

              {details.observation && (
                <div
                  style={
                    styles.descriptionBox
                  }
                >
                  <h3>
                    Observation
                  </h3>

                  <p>
                    {
                      details.observation
                    }
                  </p>
                </div>
              )}
            </div>

            <div
              style={
                styles.modalFooter
              }
            >
              <button
                type="button"
                onClick={() =>
                  setDetails(null)
                }
                style={
                  styles.cancelButton
                }
              >
                Fermer
              </button>

              <button
                type="button"
                onClick={() => {
                  setDetails(null)
                  openEdit(details)
                }}
                style={
                  styles.primaryButton
                }
              >
                ✏️ Modifier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================== */}
      {/* RESPONSIVE / IMPRESSION */}
      {/* ================================================== */}

      <style>
        {`
          @media print {
            body {
              background: white !important;
            }

            button,
            input,
            select,
            textarea {
              display: none !important;
            }

            .notes-filters {
              display: none !important;
            }
          }

          @media (max-width: 1100px) {
            .notes-filters {
              grid-template-columns: repeat(3, minmax(150px, 1fr)) !important;
            }
          }

          @media (max-width: 700px) {
            .notes-filters {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>
    </div>
  )
}

// ============================================================
// CARTE STATISTIQUE
// ============================================================

function StatCard({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statLabel}>
          {label}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DÉTAIL
// ============================================================

function DetailItem({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div style={styles.detailItem}>
      <div style={styles.detailLabel}>
        {label}
      </div>

      <div style={styles.detailValue}>
        {value}
      </div>
    </div>
  )
}

// ============================================================
// FORMATAGE
// ============================================================

function formatNumber(
  value: number,
): string {
  return new Intl.NumberFormat(
    "fr-FR",
    {
      maximumFractionDigits: 2,
    },
  ).format(value)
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
    background: "#f4f7fb",
    padding: "24px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },

  backButton: {
    border: "none",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
    boxShadow:
      "0 2px 8px rgba(15, 23, 42, 0.06)",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "9px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    boxShadow:
      "0 4px 12px rgba(37, 99, 235, 0.2)",
  },

  secondaryButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  successMessage: {
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  errorMessage: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "17px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "11px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  statLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "21px",
    fontWeight: 800,
  },

  filterCard: {
    display: "grid",
    gridTemplateColumns:
      "minmax(240px, 1.5fr) repeat(3, minmax(150px, 1fr))",
    gap: "10px",
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },

  searchWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#ffffff",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    padding: "11px 4px",
    fontSize: "14px",
  },

  select: {
    width: "100%",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "#ffffff",
    color: "#334155",
    outline: "none",
  },

  resetButton: {
    border: "1px solid #dbe3ef",
    background: "#f8fafc",
    color: "#475569",
    padding: "10px 13px",
    borderRadius: "10px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  tableHeader: {
    padding: "18px 20px",
    borderBottom:
      "1px solid #edf1f6",
  },

  tableTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  tableSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1400px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.3px",
    borderBottom:
      "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom:
      "1px solid #edf1f6",
    fontSize: "14px",
    verticalAlign: "middle",
  },

  studentName: {
    fontWeight: 750,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginBottom: "4px",
  },

  matricule: {
    display: "inline-flex",
    padding: "3px 7px",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "6px",
    fontSize: "11px",
    fontWeight: 700,
  },

  typeBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  noteBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "8px",
    fontWeight: 800,
    fontSize: "13px",
  },

  percentageBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: "8px",
    fontWeight: 800,
    fontSize: "12px",
  },

  successPercentage: {
    background: "#dcfce7",
    color: "#166534",
  },

  lowPercentage: {
    background: "#fee2e2",
    color: "#b91c1c",
  },

  statusBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
  },

  activeBadge: {
    background: "#dcfce7",
    color: "#166534",
  },

  inactiveBadge: {
    background: "#f1f5f9",
    color: "#64748b",
  },

  actionGroup: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  smallButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #dbe3ef",
    borderRadius: "8px",
    background: "#ffffff",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    color: "#dc2626",
  },

  loading: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    color: "#64748b",
  },

  spinner: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    border: "3px solid #dbeafe",
    borderTopColor: "#2563eb",
  },

  empty: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#64748b",
    padding: "30px",
  },

  emptyIcon: {
    fontSize: "44px",
    marginBottom: "10px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width: "min(850px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  detailModal: {
    width: "min(760px, 100%)",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.28)",
  },

  modalHeader: {
    padding: "20px 22px",
    borderBottom:
      "1px solid #edf1f6",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 800,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  closeButton: {
    width: "36px",
    height: "36px",
    border: "none",
    borderRadius: "9px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "24px",
    cursor: "pointer",
  },

  modalBody: {
    padding: "22px",
  },

  formGroup: {
    marginBottom: "17px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "16px",
  },

  label: {
    display: "block",
    marginBottom: "7px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    fontSize: "14px",
    outline: "none",
    background: "#ffffff",
    color: "#172033",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    fontSize: "14px",
    outline: "none",
    resize: "vertical",
    fontFamily: "inherit",
  },

  helperText: {
    display: "block",
    marginTop: "5px",
    color: "#64748b",
    fontSize: "12px",
  },

  previewBox: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(0, 1fr))",
    gap: "10px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "12px",
    padding: "15px",
    marginBottom: "17px",
  },

  previewLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "11px",
    marginBottom: "4px",
  },

  previewValue: {
    color: "#1d4ed8",
    fontSize: "18px",
    fontWeight: 800,
  },

  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#334155",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #edf1f6",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
  },

  cancelButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    color: "#475569",
    padding: "10px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  detailBody: {
    padding: "22px",
  },

  resultHighlight: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "14px",
    padding: "20px",
    marginBottom: "18px",
  },

  resultMain: {
    color: "#1d4ed8",
    fontSize: "32px",
    fontWeight: 900,
  },

  resultPercent: {
    color: "#166534",
    background: "#dcfce7",
    borderRadius: "10px",
    padding: "10px 15px",
    fontSize: "22px",
    fontWeight: 900,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  detailItem: {
    padding: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
  },

  detailLabel: {
    color: "#64748b",
    fontSize: "12px",
    marginBottom: "5px",
  },

  detailValue: {
    color: "#172033",
    fontWeight: 700,
  },

  descriptionBox: {
    marginTop: "16px",
    padding: "15px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
  },
}