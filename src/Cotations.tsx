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

type CotationsProps = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// TYPES
// ============================================================

type Matiere = {
  id: string
  nom: string
  code: string | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
}

type TypeEpreuve = {
  id: string
  nom: string
  code: string | null
  categorie: string
  coefficient: number
  bareme: number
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
  establishment_id: string
  matiere_id: string
  classe_id: string
  type_epreuve_id: string
  periode_id: string | null
  nom: string
  code: string | null
  annee_scolaire: string
  bareme: number
  coefficient: number
  date_evaluation: string | null
  description: string | null
  actif: boolean
  created_at: string
  updated_at: string | null
}

type FormData = {
  matiere_id: string
  classe_id: string
  type_epreuve_id: string
  periode_id: string
  nom: string
  code: string
  annee_scolaire: string
  bareme: string
  coefficient: string
  date_evaluation: string
  description: string
  actif: boolean
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Cotations({
  establishmentId,
  onBack,
}: CotationsProps) {
  // ==========================================================
  // DONNÉES
  // ==========================================================

  const [cotations, setCotations] =
    useState<COTATION[]>([])

  const [matieres, setMatieres] =
    useState<Matiere[]>([])

  const [classes, setClasses] =
    useState<Classe[]>([])

  const [typesEpreuves, setTypesEpreuves] =
    useState<TypeEpreuve[]>([])

  const [periodes, setPeriodes] =
    useState<Periode[]>([])

  // ==========================================================
  // ÉTATS
  // ==========================================================

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [search, setSearch] =
    useState("")

  const [filterMatiere, setFilterMatiere] =
    useState("toutes")

  const [filterClasse, setFilterClasse] =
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
    useState<COTATION | null>(null)

  const [message, setMessage] =
    useState("")

  const [error, setError] =
    useState("")

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  const emptyForm: FormData = {
    matiere_id: "",
    classe_id: "",
    type_epreuve_id: "",
    periode_id: "",
    nom: "",
    code: "",
    annee_scolaire: "",
    bareme: "20",
    coefficient: "1",
    date_evaluation: "",
    description: "",
    actif: true,
  }

  const [form, setForm] =
    useState<FormData>(emptyForm)

  // ==========================================================
  // CHARGEMENT DES DONNÉES
  // ==========================================================

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        cotationsResult,
        matieresResult,
        classesResult,
        typesResult,
        periodesResult,
      ] = await Promise.all([
        supabase
          .from("cotations")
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
          .from("types_epreuves")
          .select(
            "id, nom, code, categorie, coefficient, bareme, annee_scolaire",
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
          .order(
            "date_debut",
            {
              ascending: true,
            },
          ),
      ])

      if (cotationsResult.error) {
        throw cotationsResult.error
      }

      if (matieresResult.error) {
        throw matieresResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (typesResult.error) {
        throw typesResult.error
      }

      if (periodesResult.error) {
        throw periodesResult.error
      }

      setCotations(
        (cotationsResult.data ??
          []) as COTATION[],
      )

      setMatieres(
        (matieresResult.data ??
          []) as Matiere[],
      )

      setClasses(
        (classesResult.data ??
          []) as Classe[],
      )

      setTypesEpreuves(
        (typesResult.data ??
          []) as TypeEpreuve[],
      )

      setPeriodes(
        (periodesResult.data ??
          []) as Periode[],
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
  // ANNÉES SCOLAIRES
  // ==========================================================

  const anneesScolaires =
    useMemo(() => {
      const values = new Set<string>()

      cotations.forEach((item) => {
        if (item.annee_scolaire) {
          values.add(
            item.annee_scolaire,
          )
        }
      })

      typesEpreuves.forEach((item) => {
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
      cotations,
      typesEpreuves,
      periodes,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total =
      cotations.length

    const actifs =
      cotations.filter(
        (item) => item.actif,
      ).length

    const inactifs =
      total - actifs

    const matieresUtilisees =
      new Set(
        cotations.map(
          (item) => item.matiere_id,
        ),
      ).size

    const classesUtilisees =
      new Set(
        cotations.map(
          (item) => item.classe_id,
        ),
      ).size

    const coefficientMoyen =
      total > 0
        ? cotations.reduce(
            (sum, item) =>
              sum +
              Number(
                item.coefficient || 0,
              ),
            0,
          ) / total
        : 0

    const baremeMoyen =
      total > 0
        ? cotations.reduce(
            (sum, item) =>
              sum +
              Number(
                item.bareme || 0,
              ),
            0,
          ) / total
        : 0

    return {
      total,
      actifs,
      inactifs,
      matieresUtilisees,
      classesUtilisees,
      coefficientMoyen,
      baremeMoyen,
    }
  }, [cotations])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredCotations =
    useMemo(() => {
      const searchValue =
        search.trim().toLowerCase()

      return cotations.filter(
        (item) => {
          const matiere =
            matieres.find(
              (element) =>
                element.id ===
                item.matiere_id,
            )

          const classe =
            classes.find(
              (element) =>
                element.id ===
                item.classe_id,
            )

          const type =
            typesEpreuves.find(
              (element) =>
                element.id ===
                item.type_epreuve_id,
            )

          const periode =
            periodes.find(
              (element) =>
                element.id ===
                item.periode_id,
            )

          const searchable = [
            item.nom,
            item.code ?? "",
            item.annee_scolaire,
            item.description ?? "",
            matiere?.nom ?? "",
            classe?.nom ?? "",
            type?.nom ?? "",
            type?.categorie ?? "",
            periode?.nom ?? "",
          ]
            .join(" ")
            .toLowerCase()

          const matchSearch =
            !searchValue ||
            searchable.includes(
              searchValue,
            )

          const matchMatiere =
            filterMatiere ===
              "toutes" ||
            item.matiere_id ===
              filterMatiere

          const matchClasse =
            filterClasse === "toutes" ||
            item.classe_id ===
              filterClasse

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
            (filterStatut === "actif" &&
              item.actif) ||
            (filterStatut ===
              "inactif" &&
              !item.actif)

          return (
            matchSearch &&
            matchMatiere &&
            matchClasse &&
            matchType &&
            matchPeriode &&
            matchAnnee &&
            matchStatut
          )
        },
      )
    }, [
      cotations,
      matieres,
      classes,
      typesEpreuves,
      periodes,
      search,
      filterMatiere,
      filterClasse,
      filterType,
      filterPeriode,
      filterAnnee,
      filterStatut,
    ])

  // ==========================================================
  // LIBELLÉS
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

  function getClasseName(
    id: string,
  ): string {
    return (
      classes.find(
        (item) => item.id === id,
      )?.nom ?? "Classe inconnue"
    )
  }

  function getTypeName(
    id: string,
  ): string {
    return (
      typesEpreuves.find(
        (item) => item.id === id,
      )?.nom ??
      "Type d'épreuve inconnu"
    )
  }

  function getPeriodeName(
    id: string | null,
  ): string {
    if (!id) return "Aucune période"

    return (
      periodes.find(
        (item) => item.id === id,
      )?.nom ?? "Période inconnue"
    )
  }

  // ==========================================================
  // NOUVEAU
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
    item: COTATION,
  ) {
    setEditingId(item.id)

    setForm({
      matiere_id:
        item.matiere_id,
      classe_id:
        item.classe_id,
      type_epreuve_id:
        item.type_epreuve_id,
      periode_id:
        item.periode_id ?? "",
      nom: item.nom,
      code:
        item.code ?? "",
      annee_scolaire:
        item.annee_scolaire,
      bareme: String(
        item.bareme,
      ),
      coefficient: String(
        item.coefficient,
      ),
      date_evaluation:
        item.date_evaluation ??
        "",
      description:
        item.description ??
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
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm({
      ...emptyForm,
    })
  }

  // ==========================================================
  // CHANGEMENT MATIÈRE
  // ==========================================================

  function handleMatiereChange(
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      matiere_id: value,
    }))
  }

  // ==========================================================
  // CHANGEMENT TYPE
  // ==========================================================

  function handleTypeChange(
    value: string,
  ) {
    const selected =
      typesEpreuves.find(
        (item) =>
          item.id === value,
      )

    if (!selected) {
      setForm((current) => ({
        ...current,
        type_epreuve_id:
          value,
      }))
      return
    }

    setForm((current) => ({
      ...current,
      type_epreuve_id:
        value,
      coefficient:
        String(
          selected.coefficient ??
            current.coefficient,
        ),
      bareme:
        String(
          selected.bareme ??
            current.bareme,
        ),
      annee_scolaire:
        selected.annee_scolaire ||
        current.annee_scolaire,
    }))
  }

  // ==========================================================
  // VALIDATION
  // ==========================================================

  function validateForm(): boolean {
    if (!form.matiere_id) {
      setError(
        "Veuillez sélectionner une matière.",
      )
      return false
    }

    if (!form.classe_id) {
      setError(
        "Veuillez sélectionner une classe.",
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

    if (!form.nom.trim()) {
      setError(
        "Veuillez saisir le nom de la cotation.",
      )
      return false
    }

    const bareme =
      Number(form.bareme)

    if (
      !Number.isFinite(bareme) ||
      bareme <= 0
    ) {
      setError(
        "Le barème doit être supérieur à 0.",
      )
      return false
    }

    const coefficient =
      Number(form.coefficient)

    if (
      !Number.isFinite(coefficient) ||
      coefficient <= 0
    ) {
      setError(
        "Le coefficient doit être supérieur à 0.",
      )
      return false
    }

    if (
      form.date_evaluation &&
      !/^\d{4}-\d{2}-\d{2}$/.test(
        form.date_evaluation,
      )
    ) {
      setError(
        "La date d'évaluation est invalide.",
      )
      return false
    }

    return true
  }

  // ==========================================================
  // DOUBLON
  // ==========================================================

  function hasDuplicate(): boolean {
    return cotations.some(
      (item) => {
        if (
          editingId &&
          item.id === editingId
        ) {
          return false
        }

        return (
          item.matiere_id ===
            form.matiere_id &&
          item.classe_id ===
            form.classe_id &&
          item.type_epreuve_id ===
            form.type_epreuve_id &&
          item.periode_id ===
            (form.periode_id ||
              null) &&
          item.annee_scolaire ===
            form.annee_scolaire.trim() &&
          item.nom
            .trim()
            .toLowerCase() ===
            form.nom
              .trim()
              .toLowerCase()
        )
      },
    )
  }

  // ==========================================================
  // ENREGISTREMENT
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
        "Cette cotation existe déjà pour cette matière, cette classe, cette épreuve, cette période et cette année.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,

        matiere_id:
          form.matiere_id,

        classe_id:
          form.classe_id,

        type_epreuve_id:
          form.type_epreuve_id,

        periode_id:
          form.periode_id ||
          null,

        nom:
          form.nom.trim(),

        code:
          form.code.trim() ||
          null,

        annee_scolaire:
          form.annee_scolaire.trim(),

        bareme:
          Number(form.bareme),

        coefficient:
          Number(form.coefficient),

        date_evaluation:
          form.date_evaluation ||
          null,

        description:
          form.description.trim() ||
          null,

        actif: form.actif,

        updated_at:
          new Date().toISOString(),
      }

      if (editingId) {
        const {
          error: updateError,
        } = await supabase
          .from("cotations")
          .update(payload)
          .eq(
            "id",
            editingId,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

        if (updateError) {
          throw updateError
        }

        setMessage(
          "Cotation modifiée avec succès.",
        )
      } else {
        const {
          error: insertError,
        } = await supabase
          .from("cotations")
          .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Cotation créée avec succès.",
        )
      }

      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la cotation.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function handleDelete(
    item: COTATION,
  ) {
    const confirmed =
      window.confirm(
        `Voulez-vous supprimer la cotation « ${item.nom} » ?`,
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
        .from("cotations")
        .delete()
        .eq("id", item.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (deleteError) {
        throw deleteError
      }

      setCotations((current) =>
        current.filter(
          (element) =>
            element.id !== item.id,
        ),
      )

      setMessage(
        "Cotation supprimée avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer la cotation.",
      )
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleActive(
    item: COTATION,
  ) {
    setError("")
    setMessage("")

    try {
      const nouveauStatut =
        !item.actif

      const {
        error: updateError,
      } = await supabase
        .from("cotations")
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

      setCotations((current) =>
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
          ? "Cotation activée."
          : "Cotation désactivée.",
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
              🎯 Cotations
            </h1>

            <p style={styles.subtitle}>
              Configurez les évaluations et
              leurs paramètres de notation.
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
            + Nouvelle cotation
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
          icon="🎯"
          label="Total cotations"
          value={String(stats.total)}
        />

        <StatCard
          icon="🟢"
          label="Actives"
          value={String(stats.actifs)}
        />

        <StatCard
          icon="⚪"
          label="Inactives"
          value={String(stats.inactifs)}
        />

        <StatCard
          icon="📚"
          label="Matières"
          value={String(
            stats.matieresUtilisees,
          )}
        />

        <StatCard
          icon="🏫"
          label="Classes"
          value={String(
            stats.classesUtilisees,
          )}
        />

        <StatCard
          icon="✖️"
          label="Coeff. moyen"
          value={formatNumber(
            stats.coefficientMoyen,
          )}
        />

        <StatCard
          icon="📊"
          label="Barème moyen"
          value={formatNumber(
            stats.baremeMoyen,
          )}
        />
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section
        style={{
          ...styles.filterCard,
          ...styles.filterGrid,
        }}
        className="cotations-filters"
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
            placeholder="Rechercher une cotation..."
            style={styles.searchInput}
          />
        </div>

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
            setFilterMatiere("toutes")
            setFilterClasse("toutes")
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
              Liste des cotations
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredCotations.length} élément
              {filteredCotations.length >
              1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />

            Chargement des cotations...
          </div>
        ) : filteredCotations.length ===
          0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              🎯
            </div>

            <h3>
              Aucune cotation
            </h3>

            <p>
              Commencez par créer une
              nouvelle cotation.
            </p>

            <button
              type="button"
              onClick={openCreate}
              style={styles.primaryButton}
            >
              + Nouvelle cotation
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Cotation
                  </th>

                  <th style={styles.th}>
                    Matière
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Épreuve
                  </th>

                  <th style={styles.th}>
                    Période
                  </th>

                  <th style={styles.th}>
                    Barème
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
                {filteredCotations.map(
                  (item) => (
                    <tr
                      key={item.id}
                    >
                      <td style={styles.td}>
                        <div
                          style={
                            styles.typeName
                          }
                        >
                          🎯 {item.nom}
                        </div>

                        {item.code && (
                          <span
                            style={
                              styles.codeBadge
                            }
                          >
                            {item.code}
                          </span>
                        )}
                      </td>

                      <td style={styles.td}>
                        {
                          getMatiereName(
                            item.matiere_id,
                          )
                        }
                      </td>

                      <td style={styles.td}>
                        {
                          getClasseName(
                            item.classe_id,
                          )
                        }
                      </td>

                      <td style={styles.td}>
                        <span
                          style={
                            styles.categoryBadge
                          }
                        >
                          {
                            getTypeName(
                              item.type_epreuve_id,
                            )
                          }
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
                            styles.baremeBadge
                          }
                        >
                          /{" "}
                          {formatNumber(
                            Number(
                              item.bareme,
                            ),
                          )}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <strong>
                          ×{" "}
                          {formatNumber(
                            Number(
                              item.coefficient,
                            ),
                          )}
                        </strong>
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
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================== */}
      {/* FORMULAIRE */}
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
                    ? "Modifier la cotation"
                    : "Nouvelle cotation"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Définissez les paramètres de
                  cette évaluation.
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
                {/* MATIÈRE */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Matière *
                  </label>

                  <select
                    value={
                      form.matiere_id
                    }
                    onChange={(event) =>
                      handleMatiereChange(
                        event.target
                          .value,
                      )
                    }
                    style={styles.input}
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
                          {matiere.code
                            ? ` (${matiere.code})`
                            : ""}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* CLASSE + TYPE */}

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
                      Classe *
                    </label>

                    <select
                      value={
                        form.classe_id
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            classe_id:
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
                            {type.code
                              ? ` (${type.code})`
                              : ""}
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

                {/* NOM + CODE */}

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
                      Nom de la cotation *
                    </label>

                    <input
                      value={form.nom}
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            nom: event
                              .target
                              .value,
                          }),
                        )
                      }
                      placeholder="Ex. Interrogation 1"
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
                      Code
                    </label>

                    <input
                      value={form.code}
                      onChange={(
                        event,
                      ) =>
                        setForm(
                          (current) => ({
                            ...current,
                            code: event
                              .target
                              .value
                              .toUpperCase(),
                          }),
                        )
                      }
                      placeholder="Ex. INT1"
                      style={
                        styles.input
                      }
                    />
                  </div>
                </div>

                {/* BARÈME + COEFFICIENT */}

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

                    <small
                      style={
                        styles.helperText
                      }
                    >
                      Exemple : 10, 20 ou 100
                    </small>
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
                </div>

                {/* DATE */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Date de l'évaluation
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_evaluation
                    }
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          date_evaluation:
                            event
                              .target
                              .value,
                        }),
                      )
                    }
                    style={styles.input}
                  />
                </div>

                {/* DESCRIPTION */}

                <div
                  style={
                    styles.formGroup
                  }
                >
                  <label
                    style={styles.label}
                  >
                    Description
                  </label>

                  <textarea
                    value={
                      form.description
                    }
                    onChange={(
                      event,
                    ) =>
                      setForm(
                        (current) => ({
                          ...current,
                          description:
                            event
                              .target
                              .value,
                        }),
                      )
                    }
                    rows={4}
                    placeholder="Description ou remarque..."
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
                    Cotation active
                  </span>
                </label>
              </div>

              {/* FOOTER */}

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
                      : "Créer la cotation"}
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
                  🎯 {details.nom}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Détails de la cotation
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
                  styles.detailGrid
                }
              >
                <DetailItem
                  label="Nom"
                  value={details.nom}
                />

                <DetailItem
                  label="Code"
                  value={
                    details.code ??
                    "—"
                  }
                />

                <DetailItem
                  label="Matière"
                  value={getMatiereName(
                    details.matiere_id,
                  )}
                />

                <DetailItem
                  label="Classe"
                  value={getClasseName(
                    details.classe_id,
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
                  label="Barème"
                  value={`/${formatNumber(
                    Number(
                      details.bareme,
                    ),
                  )}`}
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
                    details.date_evaluation ??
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

              {details.description && (
                <div
                  style={
                    styles.descriptionBox
                  }
                >
                  <h3>
                    Description
                  </h3>

                  <p>
                    {
                      details.description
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
      {/* STYLE RESPONSIVE / IMPRESSION */}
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

            .cotations-filters {
              display: none !important;
            }
          }

          @media (max-width: 1250px) {
            .cotations-filters {
              grid-template-columns: repeat(3, minmax(150px, 1fr)) !important;
            }
          }

          @media (max-width: 750px) {
            .cotations-filters {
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
// FORMATAGE NOMBRE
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
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(230px, 1.5fr) repeat(3, minmax(140px, 1fr))",
    gap: "10px",
    alignItems: "center",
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
    minWidth: "1250px",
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

  typeName: {
    fontWeight: 750,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginBottom: "5px",
  },

  codeBadge: {
    display: "inline-flex",
    padding: "4px 7px",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "6px",
    fontWeight: 700,
    fontSize: "11px",
  },

  categoryBadge: {
    display: "inline-flex",
    padding: "6px 9px",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  baremeBadge: {
    display: "inline-flex",
    padding: "5px 8px",
    background: "#f0fdf4",
    color: "#15803d",
    borderRadius: "7px",
    fontWeight: 700,
    fontSize: "12px",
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
    width: "min(800px, 100%)",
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