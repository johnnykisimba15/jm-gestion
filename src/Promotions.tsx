import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

type PromotionsProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  establishment_id?: string | null
  nom?: string | null
  postnom?: string | null
  prenom?: string | null
  sexe?: string | null
  matricule?: string | null
  classe?: string | null
  classe_id?: string | null
  statut?: string | null
  email?: string | null
  telephone?: string | null
}

type Classe = {
  id: string
  nom?: string | null
  libelle?: string | null
  niveau?: string | null
  section?: string | null
  establishment_id?: string | null
}

type PromotionDecision =
  | "admis"
  | "redoublant"
  | "non_admis"
  | "exclu"

type HistoryItem = {
  id: string
  eleve_id: string
  nom_complet: string
  matricule: string
  ancienne_classe: string
  nouvelle_classe: string
  decision: PromotionDecision
  annee_source: string
  annee_destination: string
  date_operation: string
  operateur: string
}

type PromotionForm = {
  decision: PromotionDecision
  classeDestination: string
  anneeSource: string
  anneeDestination: string
  commentaire: string
  operateur: string
}

const DEFAULT_FORM: PromotionForm = {
  decision: "admis",
  classeDestination: "",
  anneeSource: "",
  anneeDestination: "",
  commentaire: "",
  operateur: "Administration",
}

const DECISIONS: Array<{
  value: PromotionDecision
  label: string
  icon: string
  description: string
}> = [
  {
    value: "admis",
    label: "Admis",
    icon: "✅",
    description: "L'élève passe dans une nouvelle classe.",
  },
  {
    value: "redoublant",
    label: "Redoublant",
    icon: "🔄",
    description: "L'élève reprend la classe actuelle.",
  },
  {
    value: "non_admis",
    label: "Non admis",
    icon: "⚠️",
    description: "L'élève n'est pas admis pour l'année suivante.",
  },
  {
    value: "exclu",
    label: "Exclu",
    icon: "⛔",
    description: "L'élève est exclu de l'établissement.",
  },
]

function getFullName(eleve: Eleve) {
  return [eleve.nom, eleve.postnom, eleve.prenom]
    .filter(Boolean)
    .join(" ")
    .trim() || "Élève sans nom"
}

function getClassName(eleve: Eleve) {
  return (
    eleve.classe ||
    eleve.classe_id ||
    "Classe non définie"
  )
}

function normalize(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function formatDate(value: string) {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function getDecisionLabel(decision: PromotionDecision) {
  switch (decision) {
    case "admis":
      return "Admis"
    case "redoublant":
      return "Redoublant"
    case "non_admis":
      return "Non admis"
    case "exclu":
      return "Exclu"
    default:
      return decision
  }
}

function getDecisionTone(decision: PromotionDecision) {
  switch (decision) {
    case "admis":
      return styles.successTone

    case "redoublant":
      return styles.warningTone

    case "non_admis":
      return styles.dangerTone

    case "exclu":
      return styles.darkTone

    default:
      return styles.neutralTone
  }
}

export default function Promotions({
  establishmentId,
  onBack,
}: PromotionsProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [history, setHistory] = useState<HistoryItem[]>([])

  const [loading, setLoading] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("all")
  const [decisionFilter, setDecisionFilter] = useState("all")
  const [historySearch, setHistorySearch] = useState("")

  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const [showForm, setShowForm] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  const [form, setForm] =
    useState<PromotionForm>(DEFAULT_FORM)

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [elevesResult, classesResult] =
        await Promise.all([
          supabase
            .from("eleves")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("nom", { ascending: true }),

          supabase
            .from("classes")
            .select("*")
            .eq("establishment_id", establishmentId)
            .order("nom", { ascending: true }),
        ])

      if (elevesResult.error) {
        throw elevesResult.error
      }

      setEleves((elevesResult.data ?? []) as Eleve[])

      if (!classesResult.error) {
        setClasses((classesResult.data ?? []) as Classe[])
      } else {
        setClasses([])
      }
    } catch (err) {
      console.error(err)

      setError(
        "Impossible de charger les élèves. Vérifiez la connexion à Supabase et la table eleves."
      )
    } finally {
      setLoading(false)
    }
  }

  async function loadHistory() {
    setLoadingHistory(true)

    try {
      const result = await supabase
        .from("promotions")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("created_at", { ascending: false })

      if (result.error) {
        throw result.error
      }

      const rows = (result.data ?? []) as Array<
        Record<string, unknown>
      >

      const mapped: HistoryItem[] = rows.map((row) => ({
        id: String(row.id ?? ""),
        eleve_id: String(row.eleve_id ?? ""),
        nom_complet: String(
          row.nom_complet ??
            row.eleve_nom ??
            "Élève"
        ),
        matricule: String(row.matricule ?? "—"),
        ancienne_classe: String(
          row.ancienne_classe ?? "—"
        ),
        nouvelle_classe: String(
          row.nouvelle_classe ?? "—"
        ),
        decision:
          (row.decision as PromotionDecision) ??
          "admis",
        annee_source: String(
          row.annee_source ?? "—"
        ),
        annee_destination: String(
          row.annee_destination ?? "—"
        ),
        date_operation: String(
          row.created_at ??
            row.date_operation ??
            ""
        ),
        operateur: String(
          row.operateur ?? "Administration"
        ),
      }))

      setHistory(mapped)
    } catch (err) {
      console.error(err)

      setHistory([])

      setError(
        "L'historique n'est pas encore disponible. La table promotions doit exister dans Supabase."
      )
    } finally {
      setLoadingHistory(false)
    }
  }

  const classesNames = useMemo(() => {
    const values = new Set<string>()

    eleves.forEach((eleve) => {
      const classe = getClassName(eleve)

      if (classe !== "Classe non définie") {
        values.add(classe)
      }
    })

    classes.forEach((classe) => {
      const name =
        classe.nom ||
        classe.libelle ||
        classe.niveau ||
        ""

      if (name.trim()) {
        values.add(name.trim())
      }
    })

    return Array.from(values).sort((a, b) =>
      a.localeCompare(b, "fr")
    )
  }, [eleves, classes])

  const filteredEleves = useMemo(() => {
    const query = normalize(search)

    return eleves.filter((eleve) => {
      const matchesSearch =
        !query ||
        normalize(getFullName(eleve)).includes(query) ||
        normalize(eleve.matricule).includes(query) ||
        normalize(eleve.telephone).includes(query)

      const matchesClasse =
        classeFilter === "all" ||
        normalize(getClassName(eleve)) ===
          normalize(classeFilter)

      const matchesDecision =
        decisionFilter === "all" ||
        normalize(eleve.statut) ===
          normalize(decisionFilter)

      return (
        matchesSearch &&
        matchesClasse &&
        matchesDecision
      )
    })
  }, [
    eleves,
    search,
    classeFilter,
    decisionFilter,
  ])

  const selectedEleves = useMemo(
    () =>
      eleves.filter((eleve) =>
        selectedIds.includes(eleve.id)
      ),
    [eleves, selectedIds]
  )

  const filteredHistory = useMemo(() => {
    const query = normalize(historySearch)

    if (!query) return history

    return history.filter((item) =>
      [
        item.nom_complet,
        item.matricule,
        item.ancienne_classe,
        item.nouvelle_classe,
        item.annee_source,
        item.annee_destination,
        item.operateur,
        getDecisionLabel(item.decision),
      ]
        .map(normalize)
        .some((value) =>
          value.includes(query)
        )
    )
  }, [history, historySearch])

  const stats = useMemo(() => {
    const total = eleves.length

    const admis = history.filter(
      (item) => item.decision === "admis"
    ).length

    const redoublants = history.filter(
      (item) => item.decision === "redoublant"
    ).length

    const nonAdmis = history.filter(
      (item) => item.decision === "non_admis"
    ).length

    const exclus = history.filter(
      (item) => item.decision === "exclu"
    ).length

    return {
      total,
      selection: selectedIds.length,
      admis,
      redoublants,
      nonAdmis,
      exclus,
    }
  }, [eleves, history, selectedIds])

  function toggleStudent(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    )
  }

  function toggleAllFiltered() {
    const filteredIds = filteredEleves.map(
      (eleve) => eleve.id
    )

    const allSelected = filteredIds.every((id) =>
      selectedIds.includes(id)
    )

    if (allSelected) {
      setSelectedIds((current) =>
        current.filter(
          (id) => !filteredIds.includes(id)
        )
      )
    } else {
      setSelectedIds((current) =>
        Array.from(
          new Set([...current, ...filteredIds])
        )
      )
    }
  }

  function openPromotionForm() {
    if (selectedIds.length === 0) {
      setError(
        "Sélectionnez au moins un élève avant de continuer."
      )
      return
    }

    setError("")
    setSuccess("")

    setForm({
      ...DEFAULT_FORM,
      classeDestination:
        selectedEleves.length === 1
          ? getClassName(selectedEleves[0])
          : "",
    })

    setShowForm(true)
  }

  function closePromotionForm() {
    if (saving) return

    setShowForm(false)
    setError("")
  }

  function updateForm(
    field: keyof PromotionForm,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function confirmPromotion() {
    setError("")
    setSuccess("")

    if (selectedEleves.length === 0) {
      setError("Aucun élève sélectionné.")
      return
    }

    if (!form.anneeSource.trim()) {
      setError("Veuillez saisir l'année scolaire source.")
      return
    }

    if (!form.anneeDestination.trim()) {
      setError(
        "Veuillez saisir l'année scolaire destination."
      )
      return
    }

    if (
      form.decision === "admis" &&
      !form.classeDestination.trim()
    ) {
      setError(
        "Pour une admission, indiquez la nouvelle classe."
      )
      return
    }

    setSaving(true)

    try {
      const now = new Date().toISOString()

      const promotionRows = selectedEleves.map(
        (eleve) => {
          const ancienneClasse =
            getClassName(eleve)

          let nouvelleClasse =
            form.classeDestination.trim()

          if (form.decision === "redoublant") {
            nouvelleClasse = ancienneClasse
          }

          if (
            form.decision === "non_admis" ||
            form.decision === "exclu"
          ) {
            nouvelleClasse = ancienneClasse
          }

          return {
            establishment_id: establishmentId,
            eleve_id: eleve.id,
            nom_complet: getFullName(eleve),
            matricule: eleve.matricule ?? "",
            ancienne_classe: ancienneClasse,
            nouvelle_classe: nouvelleClasse,
            decision: form.decision,
            annee_source:
              form.anneeSource.trim(),
            annee_destination:
              form.anneeDestination.trim(),
            commentaire:
              form.commentaire.trim() || null,
            operateur:
              form.operateur.trim() ||
              "Administration",
            created_at: now,
          }
        }
      )

      const insertResult = await supabase
        .from("promotions")
        .insert(promotionRows)

      if (insertResult.error) {
        throw insertResult.error
      }

      /*
       * Mise à jour de la classe actuelle uniquement
       * lorsqu'une admission est confirmée.
       *
       * On utilise la colonne "classe" parce que le schéma
       * exact de eleves n'est pas encore figé.
       */
      if (form.decision === "admis") {
        for (const eleve of selectedEleves) {
          const updateResult = await supabase
            .from("eleves")
            .update({
              classe:
                form.classeDestination.trim(),
            })
            .eq("id", eleve.id)
            .eq(
              "establishment_id",
              establishmentId
            )

          if (updateResult.error) {
            console.warn(
              "Mise à jour de la classe impossible :",
              updateResult.error
            )
          }
        }
      }

      setSuccess(
        `${selectedEleves.length} élève(s) ont été enregistrés dans l'historique des promotions.`
      )

      setShowForm(false)
      setSelectedIds([])

      await loadData()

      if (showHistory) {
        await loadHistory()
      }
    } catch (err) {
      console.error(err)

      setError(
        "Impossible d'enregistrer la promotion. Vérifiez que la table promotions existe dans Supabase et que ses colonnes correspondent au module."
      )
    } finally {
      setSaving(false)
    }
  }

  async function openHistory() {
    setShowHistory(true)
    setError("")
    await loadHistory()
  }

  function clearSelection() {
    setSelectedIds([])
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* HEADER */}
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
                🎓 GESTION SCOLAIRE
              </div>

              <h1 style={styles.title}>
                Promotions
              </h1>

              <p style={styles.subtitle}>
                Gérez les admissions, redoublements et
                décisions scolaires avec un historique
                complet.
              </p>
            </div>
          </div>

          <div style={styles.headerActions}>
            <button
              type="button"
              onClick={openHistory}
              style={styles.secondaryButton}
            >
              📚 Historique
            </button>

            <button
              type="button"
              onClick={openPromotionForm}
              style={styles.primaryButton}
            >
              🎓 Nouvelle promotion
            </button>
          </div>
        </header>

        {/* ALERTES */}
        {error && (
          <div style={styles.errorAlert}>
            <span>⚠️</span>
            <div>{error}</div>

            <button
              type="button"
              onClick={() => setError("")}
              style={styles.alertClose}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successAlert}>
            <span>✅</span>
            <div>{success}</div>

            <button
              type="button"
              onClick={() => setSuccess("")}
              style={styles.alertClose}
            >
              ×
            </button>
          </div>
        )}

        {/* STATS */}
        <section style={styles.statsGrid}>
          <StatCard
            icon="👨‍🎓"
            label="Total élèves"
            value={stats.total}
            tone="blue"
          />

          <StatCard
            icon="☑️"
            label="Sélectionnés"
            value={stats.selection}
            tone="purple"
          />

          <StatCard
            icon="✅"
            label="Admis"
            value={stats.admis}
            tone="green"
          />

          <StatCard
            icon="🔄"
            label="Redoublants"
            value={stats.redoublants}
            tone="orange"
          />

          <StatCard
            icon="⚠️"
            label="Non admis"
            value={stats.nonAdmis}
            tone="red"
          />

          <StatCard
            icon="⛔"
            label="Exclus"
            value={stats.exclus}
            tone="dark"
          />
        </section>

        {/* CONTROLES */}
        <section style={styles.controlCard}>
          <div style={styles.controlTop}>
            <div>
              <h2 style={styles.sectionTitle}>
                👥 Sélection des élèves
              </h2>

              <p style={styles.sectionSubtitle}>
                Sélectionnez un ou plusieurs élèves
                pour préparer une décision scolaire.
              </p>
            </div>

            <div style={styles.selectionActions}>
              <button
                type="button"
                onClick={toggleAllFiltered}
                style={styles.smallButton}
              >
                ☑️{" "}
                {filteredEleves.length > 0 &&
                filteredEleves.every((e) =>
                  selectedIds.includes(e.id)
                )
                  ? "Désélectionner"
                  : "Tout sélectionner"}
              </button>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  style={styles.smallDangerButton}
                >
                  Effacer sélection
                </button>
              )}
            </div>
          </div>

          <div style={styles.filtersGrid}>
            <div style={styles.field}>
              <label style={styles.label}>
                Rechercher
              </label>

              <div style={styles.searchBox}>
                <span>🔎</span>

                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Nom, prénom, matricule..."
                  style={styles.searchInput}
                />
              </div>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Classe
              </label>

              <select
                value={classeFilter}
                onChange={(event) =>
                  setClasseFilter(event.target.value)
                }
                style={styles.input}
              >
                <option value="all">
                  Toutes les classes
                </option>

                {classesNames.map((classe) => (
                  <option
                    key={classe}
                    value={classe}
                  >
                    {classe}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Statut actuel
              </label>

              <select
                value={decisionFilter}
                onChange={(event) =>
                  setDecisionFilter(
                    event.target.value
                  )
                }
                style={styles.input}
              >
                <option value="all">
                  Tous les statuts
                </option>
                <option value="actif">
                  Actifs
                </option>
                <option value="inactif">
                  Inactifs
                </option>
                <option value="admis">
                  Admis
                </option>
                <option value="redoublant">
                  Redoublants
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* SELECTION */}
        {selectedIds.length > 0 && (
          <section style={styles.selectionBar}>
            <div>
              <strong>
                {selectedIds.length}
              </strong>{" "}
              élève(s) sélectionné(s)
            </div>

            <button
              type="button"
              onClick={openPromotionForm}
              style={styles.selectionButton}
            >
              🎓 Préparer la promotion →
            </button>
          </section>
        )}

        {/* LISTE */}
        <section style={styles.listCard}>
          <div style={styles.listHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Liste des élèves
              </h2>

              <p style={styles.sectionSubtitle}>
                {filteredEleves.length} résultat(s)
              </p>
            </div>
          </div>

          {loading ? (
            <LoadingState />
          ) : filteredEleves.length === 0 ? (
            <EmptyState />
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      <input
                        type="checkbox"
                        checked={
                          filteredEleves.length > 0 &&
                          filteredEleves.every((e) =>
                            selectedIds.includes(
                              e.id
                            )
                          )
                        }
                        onChange={toggleAllFiltered}
                      />
                    </th>

                    <th style={styles.th}>
                      Élève
                    </th>

                    <th style={styles.th}>
                      Matricule
                    </th>

                    <th style={styles.th}>
                      Classe actuelle
                    </th>

                    <th style={styles.th}>
                      Sexe
                    </th>

                    <th style={styles.th}>
                      Statut
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEleves.map((eleve) => {
                    const selected =
                      selectedIds.includes(
                        eleve.id
                      )

                    return (
                      <tr
                        key={eleve.id}
                        style={
                          selected
                            ? styles.selectedRow
                            : styles.row
                        }
                      >
                        <td style={styles.td}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleStudent(
                                eleve.id
                              )
                            }
                          />
                        </td>

                        <td style={styles.td}>
                          <div style={styles.studentCell}>
                            <div
                              style={styles.avatar}
                            >
                              {getFullName(
                                eleve
                              )
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <strong
                                style={
                                  styles.studentName
                                }
                              >
                                {getFullName(
                                  eleve
                                )}
                              </strong>

                              <div
                                style={
                                  styles.studentMeta
                                }
                              >
                                {eleve.telephone ||
                                  "Téléphone non renseigné"}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td style={styles.td}>
                          {eleve.matricule ||
                            "—"}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.classBadge
                            }
                          >
                            {getClassName(eleve)}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {eleve.sexe || "—"}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.statusBadge
                            }
                          >
                            {eleve.statut ||
                              "Actif"}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* FORMULAIRE PROMOTION */}
      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.eyebrow}>
                  🎓 OPÉRATION SCOLAIRE
                </div>

                <h2 style={styles.modalTitle}>
                  Nouvelle promotion
                </h2>

                <p style={styles.modalSubtitle}>
                  {selectedEleves.length} élève(s)
                  sélectionné(s)
                </p>
              </div>

              <button
                type="button"
                onClick={closePromotionForm}
                style={styles.modalClose}
              >
                ×
              </button>
            </div>

            <div style={styles.modalBody}>
              <div style={styles.selectedStudentsBox}>
                <strong>
                  Élèves concernés
                </strong>

                <div style={styles.selectedNames}>
                  {selectedEleves
                    .slice(0, 8)
                    .map((eleve) => (
                      <span
                        key={eleve.id}
                        style={
                          styles.selectedNameBadge
                        }
                      >
                        {getFullName(eleve)}
                      </span>
                    ))}

                  {selectedEleves.length > 8 && (
                    <span
                      style={
                        styles.selectedNameBadge
                      }
                    >
                      +{selectedEleves.length - 8}{" "}
                      autres
                    </span>
                  )}
                </div>
              </div>

              <div style={styles.decisionGrid}>
                {DECISIONS.map((decision) => {
                  const active =
                    form.decision ===
                    decision.value

                  return (
                    <button
                      key={decision.value}
                      type="button"
                      onClick={() =>
                        updateForm(
                          "decision",
                          decision.value
                        )
                      }
                      style={{
                        ...styles.decisionCard,
                        ...(active
                          ? styles.decisionCardActive
                          : {}),
                      }}
                    >
                      <span
                        style={
                          styles.decisionIcon
                        }
                      >
                        {decision.icon}
                      </span>

                      <strong>
                        {decision.label}
                      </strong>

                      <span
                        style={
                          styles.decisionDescription
                        }
                      >
                        {decision.description}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>
                    Année scolaire source *
                  </label>

                  <input
                    value={form.anneeSource}
                    onChange={(event) =>
                      updateForm(
                        "anneeSource",
                        event.target.value
                      )
                    }
                    placeholder="Ex. 2025-2026"
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Année scolaire destination *
                  </label>

                  <input
                    value={form.anneeDestination}
                    onChange={(event) =>
                      updateForm(
                        "anneeDestination",
                        event.target.value
                      )
                    }
                    placeholder="Ex. 2026-2027"
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Nouvelle classe
                    {form.decision ===
                      "admis" && " *"}
                  </label>

                  {classesNames.length > 0 ? (
                    <select
                      value={
                        form.classeDestination
                      }
                      onChange={(event) =>
                        updateForm(
                          "classeDestination",
                          event.target.value
                        )
                      }
                      style={styles.input}
                    >
                      <option value="">
                        Sélectionner une classe
                      </option>

                      {classesNames.map(
                        (classe) => (
                          <option
                            key={classe}
                            value={classe}
                          >
                            {classe}
                          </option>
                        )
                      )}
                    </select>
                  ) : (
                    <input
                      value={
                        form.classeDestination
                      }
                      onChange={(event) =>
                        updateForm(
                          "classeDestination",
                          event.target.value
                        )
                      }
                      placeholder="Ex. 2ème des Humanités"
                      style={styles.input}
                    />
                  )}
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Opérateur
                  </label>

                  <input
                    value={form.operateur}
                    onChange={(event) =>
                      updateForm(
                        "operateur",
                        event.target.value
                      )
                    }
                    placeholder="Administration"
                    style={styles.input}
                  />
                </div>

                <div
                  style={{
                    ...styles.field,
                    gridColumn: "1 / -1",
                  }}
                >
                  <label style={styles.label}>
                    Commentaire
                  </label>

                  <textarea
                    value={form.commentaire}
                    onChange={(event) =>
                      updateForm(
                        "commentaire",
                        event.target.value
                      )
                    }
                    placeholder="Observation ou commentaire sur la décision..."
                    rows={4}
                    style={
                      styles.textarea
                    }
                  />
                </div>
              </div>

              <div style={styles.warningBox}>
                <span>ℹ️</span>

                <div>
                  <strong>
                    Vérification avant confirmation
                  </strong>

                  <p
                    style={
                      styles.warningText
                    }
                  >
                    Vérifiez les élèves, l'année
                    scolaire, la décision et la
                    classe destination avant
                    d'enregistrer. L'opération sera
                    conservée dans l'historique.
                  </p>
                </div>
              </div>
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={closePromotionForm}
                disabled={saving}
                style={styles.cancelButton}
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={confirmPromotion}
                disabled={saving}
                style={styles.confirmButton}
              >
                {saving
                  ? "Enregistrement..."
                  : "✓ Confirmer la promotion"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HISTORIQUE */}
      {showHistory && (
        <div style={styles.overlay}>
          <div
            style={{
              ...styles.modal,
              maxWidth: "1200px",
            }}
          >
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.eyebrow}>
                  📚 ARCHIVES
                </div>

                <h2 style={styles.modalTitle}>
                  Historique des promotions
                </h2>

                <p style={styles.modalSubtitle}>
                  Toutes les décisions enregistrées
                  pour cet établissement.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowHistory(false)
                }
                style={styles.modalClose}
              >
                ×
              </button>
            </div>

            <div style={styles.historyBody}>
              <div style={styles.historyToolbar}>
                <div
                  style={styles.searchBox}
                >
                  <span>🔎</span>

                  <input
                    value={historySearch}
                    onChange={(event) =>
                      setHistorySearch(
                        event.target.value
                      )
                    }
                    placeholder="Rechercher dans l'historique..."
                    style={styles.searchInput}
                  />
                </div>

                <div style={styles.historyCount}>
                  {filteredHistory.length} opération(s)
                </div>
              </div>

              {loadingHistory ? (
                <LoadingState />
              ) : filteredHistory.length === 0 ? (
                <div style={styles.historyEmpty}>
                  <div style={styles.emptyIcon}>
                    📚
                  </div>

                  <h3>
                    Aucun historique
                  </h3>

                  <p>
                    Les promotions enregistrées
                    apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div
                  style={
                    styles.historyTableWrapper
                  }
                >
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>
                          Date
                        </th>

                        <th style={styles.th}>
                          Élève
                        </th>

                        <th style={styles.th}>
                          Décision
                        </th>

                        <th style={styles.th}>
                          Ancienne classe
                        </th>

                        <th style={styles.th}>
                          Nouvelle classe
                        </th>

                        <th style={styles.th}>
                          Année
                        </th>

                        <th style={styles.th}>
                          Opérateur
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredHistory.map(
                        (item) => (
                          <tr
                            key={item.id}
                            style={styles.row}
                          >
                            <td style={styles.td}>
                              {formatDate(
                                item.date_operation
                              )}
                            </td>

                            <td style={styles.td}>
                              <strong>
                                {
                                  item.nom_complet
                                }
                              </strong>

                              <div
                                style={
                                  styles.studentMeta
                                }
                              >
                                {item.matricule}
                              </div>
                            </td>

                            <td style={styles.td}>
                              <span
                                style={{
                                  ...styles.historyBadge,
                                  ...getDecisionTone(
                                    item.decision
                                  ),
                                }}
                              >
                                {getDecisionLabel(
                                  item.decision
                                )}
                              </span>
                            </td>

                            <td style={styles.td}>
                              {
                                item.ancienne_classe
                              }
                            </td>

                            <td style={styles.td}>
                              {
                                item.nouvelle_classe
                              }
                            </td>

                            <td style={styles.td}>
                              <div>
                                {
                                  item.annee_source
                                }
                              </div>

                              <div
                                style={
                                  styles.studentMeta
                                }
                              >
                                →
                                {" "}
                                {
                                  item.annee_destination
                                }
                              </div>
                            </td>

                            <td style={styles.td}>
                              {
                                item.operateur
                              }
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                onClick={() =>
                  setShowHistory(false)
                }
                style={styles.cancelButton}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: string
  label: string
  value: number
  tone:
    | "blue"
    | "purple"
    | "green"
    | "orange"
    | "red"
    | "dark"
}) {
  const toneMap = {
    blue: styles.statBlue,
    purple: styles.statPurple,
    green: styles.statGreen,
    orange: styles.statOrange,
    red: styles.statRed,
    dark: styles.statDark,
  }

  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          ...toneMap[tone],
        }}
      >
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

function LoadingState() {
  return (
    <div style={styles.centerState}>
      <div style={styles.spinner}>⏳</div>

      <strong>
        Chargement...
      </strong>

      <span>
        Veuillez patienter.
      </span>
    </div>
  )
}

function EmptyState() {
  return (
    <div style={styles.centerState}>
      <div style={styles.emptyIcon}>
        👨‍🎓
      </div>

      <strong>
        Aucun élève trouvé
      </strong>

      <span>
        Modifiez les filtres ou vérifiez les
        élèves enregistrés.
      </span>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg, #f5f7fb 0%, #eef2f7 100%)",
    color: "#172033",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    padding: "24px",
    boxSizing: "border-box",
  },

  container: {
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  backButton: {
    border: "1px solid #d7dce5",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "12px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "0.12em",
    color: "#63708a",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "32px",
    lineHeight: 1.1,
    fontWeight: 850,
    letterSpacing: "-0.03em",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#68758c",
    fontSize: "14px",
    maxWidth: "700px",
    lineHeight: 1.6,
  },

  headerActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 800,
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.22)",
  },

  secondaryButton: {
    border: "1px solid #d5dbe6",
    background: "#ffffff",
    color: "#243149",
    borderRadius: "12px",
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 800,
  },

  errorAlert: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    borderRadius: "14px",
    marginBottom: "18px",
  },

  successAlert: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
    borderRadius: "14px",
    marginBottom: "18px",
  },

  alertClose: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    fontSize: "22px",
    cursor: "pointer",
    color: "inherit",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "14px",
    marginBottom: "18px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e7ef",
    borderRadius: "18px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 5px 18px rgba(25, 35, 55, 0.05)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  statBlue: {
    background: "#eff6ff",
  },

  statPurple: {
    background: "#f5f3ff",
  },

  statGreen: {
    background: "#ecfdf5",
  },

  statOrange: {
    background: "#fff7ed",
  },

  statRed: {
    background: "#fff1f2",
  },

  statDark: {
    background: "#f1f5f9",
  },

  statLabel: {
    color: "#738096",
    fontSize: "12px",
    fontWeight: 700,
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "24px",
    fontWeight: 850,
  },

  controlCard: {
    background: "#ffffff",
    border: "1px solid #e2e7ef",
    borderRadius: "18px",
    padding: "20px",
    marginBottom: "14px",
    boxShadow:
      "0 5px 18px rgba(25, 35, 55, 0.05)",
  },

  controlTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "18px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 850,
  },

  sectionSubtitle: {
    margin: "5px 0 0",
    color: "#748096",
    fontSize: "13px",
  },

  selectionActions: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },

  smallButton: {
    border: "1px solid #d6dce7",
    background: "#ffffff",
    color: "#344158",
    borderRadius: "10px",
    padding: "9px 12px",
    cursor: "pointer",
    fontWeight: 700,
  },

  smallDangerButton: {
    border: "1px solid #fecdd3",
    background: "#fff1f2",
    color: "#be123c",
    borderRadius: "10px",
    padding: "9px 12px",
    cursor: "pointer",
    fontWeight: 700,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(240px, 2fr) repeat(2, minmax(180px, 1fr))",
    gap: "12px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 800,
    color: "#4d5a70",
  },

  searchBox: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    border: "1px solid #d7dde7",
    background: "#ffffff",
    borderRadius: "11px",
    padding: "0 12px",
    minHeight: "43px",
    boxSizing: "border-box",
  },

  searchInput: {
    border: "none",
    outline: "none",
    width: "100%",
    fontSize: "13px",
    background: "transparent",
    color: "#172033",
  },

  input: {
    width: "100%",
    minHeight: "43px",
    boxSizing: "border-box",
    border: "1px solid #d7dde7",
    borderRadius: "11px",
    padding: "0 12px",
    outline: "none",
    background: "#ffffff",
    color: "#172033",
    fontSize: "13px",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d7dde7",
    borderRadius: "11px",
    padding: "12px",
    outline: "none",
    resize: "vertical",
    background: "#ffffff",
    color: "#172033",
    fontSize: "13px",
    fontFamily: "inherit",
  },

  selectionBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "13px 16px",
    marginBottom: "14px",
    borderRadius: "14px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    flexWrap: "wrap",
  },

  selectionButton: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 800,
  },

  listCard: {
    background: "#ffffff",
    border: "1px solid #e2e7ef",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow:
      "0 5px 18px rgba(25, 35, 55, 0.05)",
  },

  listHeader: {
    padding: "20px",
    borderBottom: "1px solid #edf0f4",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "850px",
  },

  th: {
    textAlign: "left",
    padding: "13px 16px",
    background: "#f8fafc",
    color: "#68758a",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    fontWeight: 850,
    borderBottom: "1px solid #e6eaf0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px 16px",
    borderBottom: "1px solid #edf0f4",
    color: "#334155",
    fontSize: "13px",
    verticalAlign: "middle",
  },

  row: {
    background: "#ffffff",
  },

  selectedRow: {
    background: "#f0f7ff",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
  },

  avatar: {
    width: "38px",
    height: "38px",
    borderRadius: "12px",
    background:
      "linear-gradient(135deg, #dbeafe, #e0e7ff)",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  studentName: {
    color: "#172033",
    fontSize: "13px",
  },

  studentMeta: {
    marginTop: "3px",
    color: "#8490a4",
    fontSize: "11px",
  },

  classBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 9px",
    borderRadius: "8px",
    background: "#f1f5f9",
    color: "#334155",
    fontWeight: 750,
    fontSize: "12px",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 9px",
    borderRadius: "8px",
    background: "#ecfdf5",
    color: "#047857",
    fontWeight: 750,
    fontSize: "12px",
  },

  centerState: {
    minHeight: "250px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: "7px",
    color: "#718096",
    textAlign: "center",
    padding: "30px",
  },

  spinner: {
    fontSize: "30px",
    marginBottom: "4px",
  },

  emptyIcon: {
    fontSize: "40px",
    marginBottom: "5px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "1050px",
    maxHeight: "92vh",
    overflow: "auto",
    background: "#ffffff",
    borderRadius: "22px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.3)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    padding: "22px",
    borderBottom: "1px solid #e8ecf2",
  },

  modalTitle: {
    margin: 0,
    fontSize: "24px",
    fontWeight: 850,
  },

  modalSubtitle: {
    margin: "6px 0 0",
    color: "#758197",
    fontSize: "13px",
  },

  modalClose: {
    width: "38px",
    height: "38px",
    borderRadius: "11px",
    border: "1px solid #dce2eb",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: "22px",
    color: "#526075",
    flexShrink: 0,
  },

  modalBody: {
    padding: "22px",
  },

  selectedStudentsBox: {
    padding: "15px",
    borderRadius: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    marginBottom: "18px",
  },

  selectedNames: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
    marginTop: "10px",
  },

  selectedNameBadge: {
    padding: "6px 9px",
    borderRadius: "8px",
    background: "#ffffff",
    border: "1px solid #dce3ec",
    color: "#435169",
    fontSize: "12px",
    fontWeight: 700,
  },

  decisionGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "10px",
    marginBottom: "20px",
  },

  decisionCard: {
    border: "1px solid #dce2eb",
    background: "#ffffff",
    borderRadius: "14px",
    padding: "15px",
    textAlign: "left",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    color: "#253149",
  },

  decisionCardActive: {
    border: "2px solid #2563eb",
    background: "#eff6ff",
  },

  decisionIcon: {
    fontSize: "24px",
  },

  decisionDescription: {
    color: "#718096",
    fontSize: "11px",
    lineHeight: 1.5,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "14px",
  },

  warningBox: {
    display: "flex",
    gap: "10px",
    marginTop: "18px",
    padding: "14px",
    borderRadius: "12px",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    color: "#92400e",
  },

  warningText: {
    margin: "4px 0 0",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    padding: "17px 22px",
    borderTop: "1px solid #e8ecf2",
  },

  cancelButton: {
    border: "1px solid #d7dde7",
    background: "#ffffff",
    color: "#405069",
    borderRadius: "11px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
  },

  confirmButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #16a34a, #15803d)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "11px 17px",
    cursor: "pointer",
    fontWeight: 850,
  },

  historyBody: {
    padding: "20px",
  },

  historyToolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "15px",
    flexWrap: "wrap",
  },

  historyCount: {
    color: "#64748b",
    fontSize: "13px",
    fontWeight: 750,
  },

  historyTableWrapper: {
    overflowX: "auto",
    border: "1px solid #e5e9ef",
    borderRadius: "12px",
  },

  historyBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 9px",
    borderRadius: "8px",
    fontWeight: 800,
    fontSize: "11px",
  },

  successTone: {
    background: "#dcfce7",
    color: "#166534",
  },

  warningTone: {
    background: "#ffedd5",
    color: "#9a3412",
  },

  dangerTone: {
    background: "#ffe4e6",
    color: "#be123c",
  },

  darkTone: {
    background: "#e2e8f0",
    color: "#334155",
  },

  neutralTone: {
    background: "#f1f5f9",
    color: "#475569",
  },

  historyEmpty: {
    minHeight: "250px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#718096",
  },
}