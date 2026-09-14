import {
  useCallback,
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

type ParentsProps = {
  establishmentId: string
  onBack: () => void
}

type Parent = {
  id: string
  establishmentId: string
  nom: string
  postnom: string
  prenom: string
  sexe: string
  telephone: string
  telephoneSecondaire: string
  whatsapp: string
  email: string
  adresse: string
  profession: string
  lienParente: string
  actif: boolean
  createdAt: string
  updatedAt: string
}

type Eleve = {
  id: string
  nom: string
  postnom: string
  prenom: string
  matricule: string
  classe: string
  classeId: string
  parentId: string
}

type ParentForm = {
  nom: string
  postnom: string
  prenom: string
  sexe: string
  telephone: string
  telephoneSecondaire: string
  whatsapp: string
  email: string
  adresse: string
  profession: string
  lienParente: string
  actif: boolean
}

type RawRecord = Record<string, unknown>

// ============================================================
// HELPERS
// ============================================================

function texte(value: unknown): string {
  if (value === null || value === undefined) return ""
  return String(value)
}

function boolValue(value: unknown, fallback = true): boolean {
  if (value === null || value === undefined) return fallback

  if (typeof value === "boolean") return value

  if (typeof value === "string") {
    const normalized = value.toLowerCase().trim()

    if (
      normalized === "false" ||
      normalized === "0" ||
      normalized === "non" ||
      normalized === "inactive"
    ) {
      return false
    }

    if (
      normalized === "true" ||
      normalized === "1" ||
      normalized === "oui" ||
      normalized === "active"
    ) {
      return true
    }
  }

  return Boolean(value)
}

function dateCourte(value: string): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function nomCompletParent(parent: Parent): string {
  return [
    parent.nom,
    parent.postnom,
    parent.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function nomCompletEleve(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function normalizeParent(row: RawRecord): Parent {
  return {
    id: texte(row.id),

    establishmentId: texte(
      row.establishment_id ??
        row.etablissement_id ??
        row.establishmentId,
    ),

    nom: texte(
      row.nom ??
        row.last_name ??
        row.nom_famille,
    ),

    postnom: texte(
      row.postnom ??
        row.middle_name,
    ),

    prenom: texte(
      row.prenom ??
        row.first_name,
    ),

    sexe: texte(
      row.sexe ??
        row.gender,
    ),

    telephone: texte(
      row.telephone ??
        row.phone ??
        row.telephone_principal,
    ),

    telephoneSecondaire: texte(
      row.telephone_secondaire ??
        row.phone_secondary ??
        row.telephone2,
    ),

    whatsapp: texte(
      row.whatsapp ??
        row.whatsapp_number,
    ),

    email: texte(row.email),

    adresse: texte(
      row.adresse ??
        row.address,
    ),

    profession: texte(
      row.profession ??
        row.metier,
    ),

    lienParente: texte(
      row.lien_parente ??
        row.lien_parent ??
        row.relation ??
        row.relationship,
    ),

    actif: boolValue(
      row.actif ??
        row.active ??
        row.est_actif,
      true,
    ),

    createdAt: texte(
      row.created_at ??
        row.date_creation,
    ),

    updatedAt: texte(
      row.updated_at ??
        row.date_modification,
    ),
  }
}

function normalizeEleve(row: RawRecord): Eleve {
  return {
    id: texte(row.id),

    nom: texte(row.nom),

    postnom: texte(row.postnom),

    prenom: texte(row.prenom),

    matricule: texte(
      row.matricule ??
        row.numero_matricule,
    ),

    classe: texte(
      row.classe ??
        row.nom_classe,
    ),

    classeId: texte(
      row.classe_id ??
        row.class_id,
    ),

    parentId: texte(
      row.parent_id ??
        row.id_parent ??
        row.tuteur_id ??
        row.parent,
    ),
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Parents({
  establishmentId,
  onBack,
}: ParentsProps) {
  const [parents, setParents] = useState<Parent[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const [search, setSearch] = useState("")
  const [filterSexe, setFilterSexe] = useState("TOUS")
  const [filterStatut, setFilterStatut] = useState("TOUS")
  const [filterLien, setFilterLien] = useState("TOUS")

  const [showForm, setShowForm] = useState(false)
  const [editingParent, setEditingParent] =
    useState<Parent | null>(null)

  const [selectedParent, setSelectedParent] =
    useState<Parent | null>(null)

  const [form, setForm] = useState<ParentForm>({
    nom: "",
    postnom: "",
    prenom: "",
    sexe: "",
    telephone: "",
    telephoneSecondaire: "",
    whatsapp: "",
    email: "",
    adresse: "",
    profession: "",
    lienParente: "",
    actif: true,
  })

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [
        parentsResponse,
        elevesResponse,
      ] = await Promise.all([
        supabase
          .from("parents")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
      ])

      if (parentsResponse.error) {
        throw new Error(
          parentsResponse.error.message,
        )
      }

      if (elevesResponse.error) {
        throw new Error(
          elevesResponse.error.message,
        )
      }

      const parentsData = (
        parentsResponse.data ?? []
      ) as RawRecord[]

      const elevesData = (
        elevesResponse.data ?? []
      ) as RawRecord[]

      setParents(
        parentsData.map(normalizeParent),
      )

      setEleves(
        elevesData.map(normalizeEleve),
      )
    } catch (err) {
      const messageErreur =
        err instanceof Error
          ? err.message
          : "Impossible de charger les parents."

      setError(messageErreur)
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  function ouvrirAjout() {
    setEditingParent(null)

    setForm({
      nom: "",
      postnom: "",
      prenom: "",
      sexe: "",
      telephone: "",
      telephoneSecondaire: "",
      whatsapp: "",
      email: "",
      adresse: "",
      profession: "",
      lienParente: "",
      actif: true,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  function ouvrirModification(parent: Parent) {
    setEditingParent(parent)

    setForm({
      nom: parent.nom,
      postnom: parent.postnom,
      prenom: parent.prenom,
      sexe: parent.sexe,
      telephone: parent.telephone,
      telephoneSecondaire:
        parent.telephoneSecondaire,
      whatsapp: parent.whatsapp,
      email: parent.email,
      adresse: parent.adresse,
      profession: parent.profession,
      lienParente: parent.lienParente,
      actif: parent.actif,
    })

    setError("")
    setMessage("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return

    setShowForm(false)
    setEditingParent(null)
  }

  function modifierFormulaire(
    field: keyof ParentForm,
    value: string | boolean,
  ) {
    setForm((ancien) => ({
      ...ancien,
      [field]: value,
    }))
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function enregistrerParent(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError("")
    setMessage("")

    if (!form.nom.trim()) {
      setError("Le nom du parent est obligatoire.")
      return
    }

    if (
      !form.telephone.trim() &&
      !form.email.trim()
    ) {
      setError(
        "Veuillez renseigner au moins un numéro de téléphone ou une adresse e-mail.",
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        nom: form.nom.trim(),
        postnom: form.postnom.trim(),
        prenom: form.prenom.trim(),
        sexe: form.sexe,
        telephone: form.telephone.trim(),
        telephone_secondaire:
          form.telephoneSecondaire.trim(),
        whatsapp: form.whatsapp.trim(),
        email: form.email.trim(),
        adresse: form.adresse.trim(),
        profession: form.profession.trim(),
        lien_parente: form.lienParente,
        actif: form.actif,
      }

      if (editingParent) {
        const { error: updateError } =
          await supabase
            .from("parents")
            .update(payload)
            .eq("id", editingParent.id)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (updateError) {
          throw new Error(updateError.message)
        }

        setMessage(
          "Parent modifié avec succès.",
        )
      } else {
        const { error: insertError } =
          await supabase
            .from("parents")
            .insert(payload)

        if (insertError) {
          throw new Error(insertError.message)
        }

        setMessage(
          "Parent ajouté avec succès.",
        )
      }

      setShowForm(false)
      setEditingParent(null)

      await chargerDonnees()
    } catch (err) {
      const messageErreur =
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le parent."

      setError(messageErreur)
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function supprimerParent(parent: Parent) {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer ${nomCompletParent(parent)} ?`,
    )

    if (!confirmation) return

    setError("")
    setMessage("")

    try {
      const enfants = eleves.filter(
        (eleve) =>
          eleve.parentId === parent.id,
      )

      if (enfants.length > 0) {
        setError(
          "Ce parent est encore lié à un ou plusieurs élèves. Désactivez-le plutôt que de le supprimer.",
        )
        return
      }

      const { error: deleteError } =
        await supabase
          .from("parents")
          .delete()
          .eq("id", parent.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw new Error(deleteError.message)
      }

      setMessage(
        "Parent supprimé avec succès.",
      )

      if (
        selectedParent?.id === parent.id
      ) {
        setSelectedParent(null)
      }

      await chargerDonnees()
    } catch (err) {
      const messageErreur =
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le parent."

      setError(messageErreur)
    }
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function changerStatut(
    parent: Parent,
  ) {
    setError("")
    setMessage("")

    try {
      const { error: updateError } =
        await supabase
          .from("parents")
          .update({
            actif: !parent.actif,
          })
          .eq("id", parent.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw new Error(updateError.message)
      }

      setMessage(
        parent.actif
          ? "Parent désactivé."
          : "Parent activé.",
      )

      await chargerDonnees()
    } catch (err) {
      const messageErreur =
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut."

      setError(messageErreur)
    }
  }

  // ==========================================================
  // FILTRES
  // ==========================================================

  const liensDisponibles = useMemo(() => {
    const valeurs = parents
      .map((parent) =>
        parent.lienParente.trim(),
      )
      .filter(Boolean)

    return Array.from(
      new Set(valeurs),
    ).sort((a, b) =>
      a.localeCompare(b, "fr"),
    )
  }, [parents])

  const parentsFiltres = useMemo(() => {
    const recherche =
      search.trim().toLowerCase()

    return parents.filter((parent) => {
      const nom =
        nomCompletParent(parent)
          .toLowerCase()

      const correspondRecherche =
        !recherche ||
        nom.includes(recherche) ||
        parent.telephone
          .toLowerCase()
          .includes(recherche) ||
        parent.email
          .toLowerCase()
          .includes(recherche) ||
        parent.profession
          .toLowerCase()
          .includes(recherche)

      const correspondSexe =
        filterSexe === "TOUS" ||
        parent.sexe === filterSexe

      const correspondStatut =
        filterStatut === "TOUS" ||
        (filterStatut === "ACTIFS"
          ? parent.actif
          : !parent.actif)

      const correspondLien =
        filterLien === "TOUS" ||
        parent.lienParente === filterLien

      return (
        correspondRecherche &&
        correspondSexe &&
        correspondStatut &&
        correspondLien
      )
    })
  }, [
    parents,
    search,
    filterSexe,
    filterStatut,
    filterLien,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const statistiques = useMemo(() => {
    const actifs = parents.filter(
      (parent) => parent.actif,
    ).length

    const inactifs =
      parents.length - actifs

    const parentsAvecWhatsapp =
      parents.filter(
        (parent) =>
          Boolean(parent.whatsapp),
      ).length

    const parentsAvecEmail =
      parents.filter(
        (parent) =>
          Boolean(parent.email),
      ).length

    return {
      total: parents.length,
      actifs,
      inactifs,
      parentsAvecWhatsapp,
      parentsAvecEmail,
    }
  }, [parents])

  // ==========================================================
  // ENFANTS D'UN PARENT
  // ==========================================================

  function enfantsDuParent(
    parentId: string,
  ) {
    return eleves.filter(
      (eleve) =>
        eleve.parentId === parentId,
    )
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerListe() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* ==================================================
            HEADER
        ================================================== */}

        <header style={styles.header}>
          <div style={styles.headerLeft}>
            <button
              type="button"
              onClick={onBack}
              style={styles.backButton}
              className="no-print"
            >
              ← Retour
            </button>

            <div>
              <div style={styles.eyebrow}>
                JM GESTION • ÉCOLE
              </div>

              <h1 style={styles.title}>
                👨‍👩‍👧 Parents
              </h1>

              <p style={styles.subtitle}>
                Gestion des parents et tuteurs
                des élèves
              </p>
            </div>
          </div>

          <div
            style={styles.headerActions}
            className="no-print"
          >
            <button
              type="button"
              onClick={imprimerListe}
              style={styles.secondaryButton}
            >
              🖨️ Imprimer
            </button>

            <button
              type="button"
              onClick={ouvrirAjout}
              style={styles.primaryButton}
            >
              ＋ Nouveau parent
            </button>
          </div>
        </header>

        {/* ==================================================
            MESSAGES
        ================================================== */}

        {error && (
          <div style={styles.errorBox}>
            <strong>⚠️ Attention</strong>
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              style={styles.closeMessage}
              className="no-print"
            >
              ×
            </button>
          </div>
        )}

        {message && (
          <div style={styles.successBox}>
            <strong>✓ Succès</strong>
            <span>{message}</span>

            <button
              type="button"
              onClick={() => setMessage("")}
              style={styles.closeMessage}
              className="no-print"
            >
              ×
            </button>
          </div>
        )}

        {/* ==================================================
            STATISTIQUES
        ================================================== */}

        <section style={styles.statsGrid}>
          <StatCard
            icon="👨‍👩‍👧"
            label="Total parents"
            value={statistiques.total}
          />

          <StatCard
            icon="✓"
            label="Parents actifs"
            value={statistiques.actifs}
          />

          <StatCard
            icon="⏸️"
            label="Inactifs"
            value={statistiques.inactifs}
          />

          <StatCard
            icon="📱"
            label="Avec WhatsApp"
            value={
              statistiques.parentsAvecWhatsapp
            }
          />

          <StatCard
            icon="✉️"
            label="Avec e-mail"
            value={
              statistiques.parentsAvecEmail
            }
          />
        </section>

        {/* ==================================================
            FILTRES
        ================================================== */}

        <section
          style={styles.filterCard}
          className="no-print"
        >
          <div style={styles.filterHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                🔎 Recherche et filtres
              </h2>

              <p style={styles.sectionDescription}>
                Recherchez rapidement un parent
                ou un tuteur.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearch("")
                setFilterSexe("TOUS")
                setFilterStatut("TOUS")
                setFilterLien("TOUS")
              }}
              style={styles.resetButton}
            >
              Réinitialiser
            </button>
          </div>

          <div style={styles.filtersGrid}>
            <div style={styles.field}>
              <label style={styles.label}>
                Recherche
              </label>

              <input
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value,
                  )
                }
                placeholder="Nom, téléphone, e-mail, profession..."
                style={styles.input}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Sexe
              </label>

              <select
                value={filterSexe}
                onChange={(event) =>
                  setFilterSexe(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="TOUS">
                  Tous
                </option>
                <option value="M">
                  Masculin
                </option>
                <option value="F">
                  Féminin
                </option>
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Statut
              </label>

              <select
                value={filterStatut}
                onChange={(event) =>
                  setFilterStatut(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="TOUS">
                  Tous
                </option>
                <option value="ACTIFS">
                  Actifs
                </option>
                <option value="INACTIFS">
                  Inactifs
                </option>
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Lien de parenté
              </label>

              <select
                value={filterLien}
                onChange={(event) =>
                  setFilterLien(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="TOUS">
                  Tous
                </option>

                {liensDisponibles.map(
                  (lien) => (
                    <option
                      key={lien}
                      value={lien}
                    >
                      {lien}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>
        </section>

        {/* ==================================================
            TABLEAU
        ================================================== */}

        <section style={styles.tableCard}>
          <div style={styles.tableHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Liste des parents
              </h2>

              <p style={styles.sectionDescription}>
                {parentsFiltres.length} parent
                {parentsFiltres.length !== 1
                  ? "s"
                  : ""}{" "}
                affiché
                {parentsFiltres.length !== 1
                  ? "s"
                  : ""}
              </p>
            </div>
          </div>

          {loading ? (
            <div style={styles.loading}>
              <div style={styles.spinner}>
                ⟳
              </div>

              <strong>
                Chargement des parents...
              </strong>
            </div>
          ) : parentsFiltres.length ===
            0 ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}>
                👨‍👩‍👧
              </div>

              <h3 style={styles.emptyTitle}>
                Aucun parent trouvé
              </h3>

              <p style={styles.emptyText}>
                Ajoutez un parent ou modifiez
                vos critères de recherche.
              </p>

              <button
                type="button"
                onClick={ouvrirAjout}
                style={styles.primaryButton}
                className="no-print"
              >
                ＋ Ajouter un parent
              </button>
            </div>
          ) : (
            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>
                      Parent
                    </th>

                    <th style={styles.th}>
                      Contact
                    </th>

                    <th style={styles.th}>
                      Parenté
                    </th>

                    <th style={styles.th}>
                      Enfants
                    </th>

                    <th style={styles.th}>
                      Profession
                    </th>

                    <th style={styles.th}>
                      Statut
                    </th>

                    <th
                      style={styles.th}
                      className="no-print"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {parentsFiltres.map(
                    (parent) => {
                      const enfants =
                        enfantsDuParent(
                          parent.id,
                        )

                      return (
                        <tr
                          key={parent.id}
                          style={styles.tr}
                        >
                          <td
                            style={
                              styles.td
                            }
                          >
                            <div
                              style={
                                styles.personCell
                              }
                            >
                              <div
                                style={
                                  styles.avatar
                                }
                              >
                                {(
                                  parent.prenom ||
                                  parent.nom ||
                                  "P"
                                )
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div>
                                <strong
                                  style={
                                    styles.personName
                                  }
                                >
                                  {nomCompletParent(
                                    parent,
                                  )}
                                </strong>

                                {parent.email && (
                                  <span
                                    style={
                                      styles.smallText
                                    }
                                  >
                                    {parent.email}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <div
                              style={
                                styles.contactCell
                              }
                            >
                              {parent.telephone && (
                                <span>
                                  📞{" "}
                                  {
                                    parent.telephone
                                  }
                                </span>
                              )}

                              {parent.whatsapp && (
                                <span>
                                  📱{" "}
                                  {
                                    parent.whatsapp
                                  }
                                </span>
                              )}

                              {!parent.telephone &&
                                !parent.whatsapp && (
                                  <span
                                    style={
                                      styles.muted
                                    }
                                  >
                                    —
                                  </span>
                                )}
                            </div>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {parent.lienParente ? (
                              <span
                                style={
                                  styles.relationBadge
                                }
                              >
                                {
                                  parent.lienParente
                                }
                              </span>
                            ) : (
                              <span
                                style={
                                  styles.muted
                                }
                              >
                                Non précisé
                              </span>
                            )}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedParent(
                                  parent,
                                )
                              }
                              style={
                                styles.childrenButton
                              }
                            >
                              👨‍🎓{" "}
                              {
                                enfants.length
                              }
                            </button>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            {parent.profession ||
                              "—"}
                          </td>

                          <td
                            style={
                              styles.td
                            }
                          >
                            <span
                              style={
                                parent.actif
                                  ? styles.activeBadge
                                  : styles.inactiveBadge
                              }
                            >
                              {parent.actif
                                ? "Actif"
                                : "Inactif"}
                            </span>
                          </td>

                          <td
                            style={
                              styles.td
                            }
                            className="no-print"
                          >
                            <div
                              style={
                                styles.actions
                              }
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedParent(
                                    parent,
                                  )
                                }
                                style={
                                  styles.iconButton
                                }
                                title="Voir"
                              >
                                👁️
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  ouvrirModification(
                                    parent,
                                  )
                                }
                                style={
                                  styles.iconButton
                                }
                                title="Modifier"
                              >
                                ✏️
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  changerStatut(
                                    parent,
                                  )
                                }
                                style={
                                  styles.iconButton
                                }
                                title={
                                  parent.actif
                                    ? "Désactiver"
                                    : "Activer"
                                }
                              >
                                {parent.actif
                                  ? "⏸️"
                                  : "▶️"}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  supprimerParent(
                                    parent,
                                  )
                                }
                                style={{
                                  ...styles.iconButton,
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

        {/* ==================================================
            FORMULAIRE
        ================================================== */}

        {showForm && (
          <div
            style={styles.overlay}
            className="no-print"
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                fermerFormulaire()
              }
            }}
          >
            <div style={styles.modalLarge}>
              <div
                style={
                  styles.modalHeader
                }
              >
                <div>
                  <div
                    style={
                      styles.modalEyebrow
                    }
                  >
                    {editingParent
                      ? "MODIFICATION"
                      : "NOUVEAU PARENT"}
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    👨‍👩‍👧{" "}
                    {editingParent
                      ? "Modifier le parent"
                      : "Ajouter un parent"}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={
                    fermerFormulaire
                  }
                  style={
                    styles.modalClose
                  }
                >
                  ×
                </button>
              </div>

              <form
                onSubmit={
                  enregistrerParent
                }
              >
                <div
                  style={
                    styles.modalBody
                  }
                >
                  <div
                    style={
                      styles.formSection
                    }
                  >
                    <h3
                      style={
                        styles.formSectionTitle
                      }
                    >
                      👤 Identité
                    </h3>

                    <div
                      style={
                        styles.formGrid
                      }
                    >
                      <FormField
                        label="Nom *"
                        value={form.nom}
                        onChange={(value) =>
                          modifierFormulaire(
                            "nom",
                            value,
                          )
                        }
                        placeholder="Nom de famille"
                        required
                      />

                      <FormField
                        label="Postnom"
                        value={
                          form.postnom
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "postnom",
                            value,
                          )
                        }
                        placeholder="Postnom"
                      />

                      <FormField
                        label="Prénom"
                        value={
                          form.prenom
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "prenom",
                            value,
                          )
                        }
                        placeholder="Prénom"
                      />

                      <div
                        style={
                          styles.field
                        }
                      >
                        <label
                          style={
                            styles.label
                          }
                        >
                          Sexe
                        </label>

                        <select
                          value={
                            form.sexe
                          }
                          onChange={(
                            event,
                          ) =>
                            modifierFormulaire(
                              "sexe",
                              event.target
                                .value,
                            )
                          }
                          style={
                            styles.input
                          }
                        >
                          <option value="">
                            Non précisé
                          </option>

                          <option value="M">
                            Masculin
                          </option>

                          <option value="F">
                            Féminin
                          </option>
                        </select>
                      </div>

                      <div
                        style={
                          styles.field
                        }
                      >
                        <label
                          style={
                            styles.label
                          }
                        >
                          Lien de parenté
                        </label>

                        <select
                          value={
                            form.lienParente
                          }
                          onChange={(
                            event,
                          ) =>
                            modifierFormulaire(
                              "lienParente",
                              event.target
                                .value,
                            )
                          }
                          style={
                            styles.input
                          }
                        >
                          <option value="">
                            Non précisé
                          </option>

                          <option value="Père">
                            Père
                          </option>

                          <option value="Mère">
                            Mère
                          </option>

                          <option value="Tuteur">
                            Tuteur
                          </option>

                          <option value="Tutrice">
                            Tutrice
                          </option>

                          <option value="Frère">
                            Frère
                          </option>

                          <option value="Sœur">
                            Sœur
                          </option>

                          <option value="Oncle">
                            Oncle
                          </option>

                          <option value="Tante">
                            Tante
                          </option>

                          <option value="Grand-père">
                            Grand-père
                          </option>

                          <option value="Grand-mère">
                            Grand-mère
                          </option>

                          <option value="Autre">
                            Autre
                          </option>
                        </select>
                      </div>

                      <FormField
                        label="Profession"
                        value={
                          form.profession
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "profession",
                            value,
                          )
                        }
                        placeholder="Ex. Commerçant"
                      />
                    </div>
                  </div>

                  <div
                    style={
                      styles.formSection
                    }
                  >
                    <h3
                      style={
                        styles.formSectionTitle
                      }
                    >
                      📞 Coordonnées
                    </h3>

                    <div
                      style={
                        styles.formGrid
                      }
                    >
                      <FormField
                        label="Téléphone"
                        value={
                          form.telephone
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "telephone",
                            value,
                          )
                        }
                        placeholder="+243..."
                        type="tel"
                      />

                      <FormField
                        label="Téléphone secondaire"
                        value={
                          form.telephoneSecondaire
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "telephoneSecondaire",
                            value,
                          )
                        }
                        placeholder="+243..."
                        type="tel"
                      />

                      <FormField
                        label="WhatsApp"
                        value={
                          form.whatsapp
                        }
                        onChange={(value) =>
                          modifierFormulaire(
                            "whatsapp",
                            value,
                          )
                        }
                        placeholder="+243..."
                        type="tel"
                      />

                      <FormField
                        label="E-mail"
                        value={form.email}
                        onChange={(value) =>
                          modifierFormulaire(
                            "email",
                            value,
                          )
                        }
                        placeholder="parent@email.com"
                        type="email"
                      />

                      <div
                        style={{
                          ...styles.field,
                          gridColumn:
                            "1 / -1",
                        }}
                      >
                        <label
                          style={
                            styles.label
                          }
                        >
                          Adresse
                        </label>

                        <textarea
                          value={
                            form.adresse
                          }
                          onChange={(event) =>
                            modifierFormulaire(
                              "adresse",
                              event.target
                                .value,
                            )
                          }
                          placeholder="Adresse complète"
                          style={{
                            ...styles.input,
                            minHeight: 80,
                            resize: "vertical",
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div
                    style={
                      styles.statusBox
                    }
                  >
                    <div>
                      <strong>
                        Statut du parent
                      </strong>

                      <p
                        style={
                          styles.statusDescription
                        }
                      >
                        Un parent actif peut
                        être utilisé dans les
                        communications et le
                        suivi scolaire.
                      </p>
                    </div>

                    <label
                      style={
                        styles.switchLabel
                      }
                    >
                      <input
                        type="checkbox"
                        checked={
                          form.actif
                        }
                        onChange={(event) =>
                          modifierFormulaire(
                            "actif",
                            event.target
                              .checked,
                          )
                        }
                      />

                      <span>
                        {form.actif
                          ? "Actif"
                          : "Inactif"}
                      </span>
                    </label>
                  </div>
                </div>

                <div
                  style={
                    styles.modalFooter
                  }
                >
                  <button
                    type="button"
                    onClick={
                      fermerFormulaire
                    }
                    style={
                      styles.cancelButton
                    }
                    disabled={saving}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    style={
                      styles.primaryButton
                    }
                    disabled={saving}
                  >
                    {saving
                      ? "Enregistrement..."
                      : editingParent
                        ? "✓ Enregistrer les modifications"
                        : "✓ Ajouter le parent"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================================================
            MODAL DÉTAILS
        ================================================== */}

        {selectedParent && (
          <div
            style={styles.overlay}
            className="no-print"
            onMouseDown={(event) => {
              if (
                event.target ===
                event.currentTarget
              ) {
                setSelectedParent(null)
              }
            }}
          >
            <div style={styles.modal}>
              <div
                style={
                  styles.modalHeader
                }
              >
                <div>
                  <div
                    style={
                      styles.modalEyebrow
                    }
                  >
                    FICHE PARENT
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    👨‍👩‍👧{" "}
                    {
                      nomCompletParent(
                        selectedParent,
                      )
                    }
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedParent(
                      null,
                    )
                  }
                  style={
                    styles.modalClose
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
                    styles.detailProfile
                  }
                >
                  <div
                    style={
                      styles.bigAvatar
                    }
                  >
                    {(
                      selectedParent.prenom ||
                      selectedParent.nom ||
                      "P"
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div>
                    <h3
                      style={
                        styles.detailName
                      }
                    >
                      {nomCompletParent(
                        selectedParent,
                      )}
                    </h3>

                    <span
                      style={
                        selectedParent.actif
                          ? styles.activeBadge
                          : styles.inactiveBadge
                      }
                    >
                      {selectedParent.actif
                        ? "Actif"
                        : "Inactif"}
                    </span>
                  </div>
                </div>

                <div
                  style={
                    styles.detailGrid
                  }
                >
                  <DetailItem
                    label="Sexe"
                    value={
                      selectedParent.sexe ===
                      "M"
                        ? "Masculin"
                        : selectedParent.sexe ===
                            "F"
                          ? "Féminin"
                          : "Non précisé"
                    }
                  />

                  <DetailItem
                    label="Lien de parenté"
                    value={
                      selectedParent.lienParente ||
                      "Non précisé"
                    }
                  />

                  <DetailItem
                    label="Téléphone"
                    value={
                      selectedParent.telephone ||
                      "Non renseigné"
                    }
                  />

                  <DetailItem
                    label="WhatsApp"
                    value={
                      selectedParent.whatsapp ||
                      "Non renseigné"
                    }
                  />

                  <DetailItem
                    label="E-mail"
                    value={
                      selectedParent.email ||
                      "Non renseigné"
                    }
                  />

                  <DetailItem
                    label="Profession"
                    value={
                      selectedParent.profession ||
                      "Non renseignée"
                    }
                  />

                  <DetailItem
                    label="Adresse"
                    value={
                      selectedParent.adresse ||
                      "Non renseignée"
                    }
                  />

                  <DetailItem
                    label="Créé le"
                    value={dateCourte(
                      selectedParent.createdAt,
                    )}
                  />
                </div>

                <div
                  style={
                    styles.childrenSection
                  }
                >
                  <div
                    style={
                      styles.childrenHeader
                    }
                  >
                    <div>
                      <h3
                        style={
                          styles.formSectionTitle
                        }
                      >
                        👨‍🎓 Élèves liés
                      </h3>

                      <p
                        style={
                          styles.sectionDescription
                        }
                      >
                        Les élèves associés à ce
                        parent.
                      </p>
                    </div>

                    <span
                      style={
                        styles.countBadge
                      }
                    >
                      {
                        enfantsDuParent(
                          selectedParent.id,
                        ).length
                      }
                    </span>
                  </div>

                  {enfantsDuParent(
                    selectedParent.id,
                  ).length === 0 ? (
                    <div
                      style={
                        styles.noChildren
                      }
                    >
                      Aucun élève n'est
                      actuellement lié à ce
                      parent.
                    </div>
                  ) : (
                    <div
                      style={
                        styles.childrenList
                      }
                    >
                      {enfantsDuParent(
                        selectedParent.id,
                      ).map((eleve) => (
                        <div
                          key={eleve.id}
                          style={
                            styles.childRow
                          }
                        >
                          <div
                            style={
                              styles.childAvatar
                            }
                          >
                            {(
                              eleve.prenom ||
                              eleve.nom ||
                              "É"
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div
                            style={
                              styles.childInfo
                            }
                          >
                            <strong>
                              {nomCompletEleve(
                                eleve,
                              )}
                            </strong>

                            <span>
                              {eleve.matricule ||
                                "Sans matricule"}
                              {eleve.classe
                                ? ` • ${eleve.classe}`
                                : ""}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div
                style={
                  styles.modalFooter
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    ouvrirModification(
                      selectedParent,
                    )
                  }
                  style={
                    styles.primaryButton
                  }
                >
                  ✏️ Modifier
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedParent(null)
                  }
                  style={
                    styles.cancelButton
                  }
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================
          STYLES RESPONSIVES + IMPRESSION
      ====================================================== */}

      <style>
        {`
          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
          }

          @media (max-width: 1100px) {
            .parents-stats {
              grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            }
          }

          @media (max-width: 850px) {
            .parents-stats {
              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }

            .parents-header {
              flex-direction: column !important;
              align-items: stretch !important;
            }

            .parents-header-actions {
              width: 100% !important;
            }

            .parents-header-actions button {
              flex: 1 !important;
            }
          }

          @media (max-width: 650px) {
            .parents-stats {
              grid-template-columns: 1fr !important;
            }

            .parents-filters {
              grid-template-columns: 1fr !important;
            }

            .parents-form-grid {
              grid-template-columns: 1fr !important;
            }

            .parents-modal {
              width: calc(100% - 24px) !important;
              max-height: calc(100vh - 24px) !important;
            }

            .parents-table-card {
              overflow-x: auto !important;
            }
          }

          @media print {
            .no-print {
              display: none !important;
            }

            body {
              background: white !important;
            }

            .parents-page {
              background: white !important;
              min-height: auto !important;
            }

            .parents-container {
              max-width: none !important;
              padding: 0 !important;
            }

            .parents-table-card {
              box-shadow: none !important;
              border: 1px solid #ddd !important;
            }

            table {
              font-size: 10px !important;
            }

            th,
            td {
              padding: 7px !important;
            }
          }
        `}
      </style>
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
}: {
  icon: string
  label: string
  value: number
}) {
  return (
    <div
      style={styles.statCard}
      className="parents-stat-card"
    >
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div>
        <div style={styles.statValue}>
          {value}
        </div>

        <div style={styles.statLabel}>
          {label}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// FORM FIELD
// ============================================================

function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
}) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        required={required}
        style={styles.input}
      />
    </div>
  )
}

// ============================================================
// DETAIL ITEM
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
      <span style={styles.detailLabel}>
        {label}
      </span>

      <strong style={styles.detailValue}>
        {value}
      </strong>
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
    color: "#172033",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: 1500,
    margin: "0 auto",
    padding: "24px",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    marginBottom: 24,
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 18,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.14em",
    color: "#64748b",
    marginBottom: 5,
  },

  title: {
    margin: 0,
    fontSize: 30,
    lineHeight: 1.15,
    fontWeight: 800,
    color: "#0f172a",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  backButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#334155",
    borderRadius: 11,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    borderRadius: 11,
    padding: "11px 16px",
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 5px 14px rgba(37, 99, 235, 0.20)",
  },

  secondaryButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#334155",
    borderRadius: 11,
    padding: "11px 15px",
    fontWeight: 750,
    cursor: "pointer",
  },

  resetButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#475569",
    borderRadius: 9,
    padding: "9px 12px",
    fontWeight: 700,
    cursor: "pointer",
  },

  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "13px 15px",
    borderRadius: 12,
    background: "#fff1f2",
    border: "1px solid #fecdd3",
    color: "#9f1239",
    marginBottom: 18,
  },

  successBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "13px 15px",
    borderRadius: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    marginBottom: 18,
  },

  closeMessage: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    fontSize: 20,
    cursor: "pointer",
    color: "inherit",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(5, minmax(0, 1fr))",
    gap: 14,
    marginBottom: 20,
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 15,
    padding: 18,
    display: "flex",
    alignItems: "center",
    gap: 14,
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    display: "grid",
    placeItems: "center",
    background: "#eff6ff",
    fontSize: 20,
    flexShrink: 0,
  },

  statValue: {
    fontSize: 23,
    fontWeight: 850,
    color: "#0f172a",
  },

  statLabel: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },

  filterCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  filterHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 18,
  },

  sectionTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 800,
    color: "#0f172a",
  },

  sectionDescription: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 13,
  },

  filtersGrid: {
    display: "grid",
    gridTemplateColumns:
      "2fr repeat(3, 1fr)",
    gap: 14,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  label: {
    fontSize: 12,
    fontWeight: 750,
    color: "#475569",
  },

  input: {
    width: "100%",
    minHeight: 42,
    border: "1px solid #d8e0ea",
    borderRadius: 9,
    padding: "9px 11px",
    outline: "none",
    background: "#ffffff",
    color: "#172033",
    fontSize: 14,
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 15,
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  tableHeader: {
    padding: "18px 20px",
    borderBottom: "1px solid #e5e7eb",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1050,
  },

  th: {
    textAlign: "left",
    padding: "12px 15px",
    background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: 11,
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },

  tr: {
    borderBottom:
      "1px solid #edf1f5",
  },

  td: {
    padding: "13px 15px",
    verticalAlign: "middle",
    fontSize: 13,
    color: "#334155",
  },

  personCell: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  avatar: {
    width: 38,
    height: 38,
    borderRadius: 11,
    background:
      "linear-gradient(135deg, #dbeafe, #bfdbfe)",
    color: "#1d4ed8",
    display: "grid",
    placeItems: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  personName: {
    display: "block",
    color: "#0f172a",
    fontSize: 13,
  },

  smallText: {
    display: "block",
    color: "#94a3b8",
    fontSize: 11,
    marginTop: 3,
  },

  contactCell: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: 12,
  },

  muted: {
    color: "#94a3b8",
  },

  relationBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: 999,
    padding: "5px 9px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: 11,
    fontWeight: 750,
  },

  activeBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: 999,
    padding: "5px 9px",
    background: "#dcfce7",
    color: "#166534",
    fontSize: 11,
    fontWeight: 800,
  },

  inactiveBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: 999,
    padding: "5px 9px",
    background: "#f1f5f9",
    color: "#64748b",
    fontSize: 11,
    fontWeight: 800,
  },

  childrenButton: {
    border: "1px solid #dbeafe",
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: 8,
    padding: "6px 9px",
    fontWeight: 750,
    cursor: "pointer",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    gap: 5,
  },

  iconButton: {
    width: 34,
    height: 34,
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    borderRadius: 8,
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
    fontSize: 14,
  },

  deleteButton: {
    color: "#dc2626",
  },

  loading: {
    minHeight: 280,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    color: "#64748b",
  },

  spinner: {
    fontSize: 32,
  },

  empty: {
    minHeight: 300,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: 30,
  },

  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    display: "grid",
    placeItems: "center",
    background: "#eff6ff",
    fontSize: 30,
    marginBottom: 15,
  },

  emptyTitle: {
    margin: 0,
    fontSize: 19,
    color: "#0f172a",
  },

  emptyText: {
    margin: "7px 0 18px",
    color: "#64748b",
    fontSize: 13,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    zIndex: 1000,
  },

  modal: {
    width: "min(850px, 100%)",
    maxHeight: "calc(100vh - 36px)",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 18,
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
  },

  modalLarge: {
    width: "min(950px, 100%)",
    maxHeight: "calc(100vh - 36px)",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: 18,
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
  },

  modalHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    padding: "20px 22px",
    borderBottom: "1px solid #e5e7eb",
  },

  modalEyebrow: {
    color: "#64748b",
    fontSize: 10,
    fontWeight: 850,
    letterSpacing: "0.13em",
    marginBottom: 5,
  },

  modalTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: 21,
    fontWeight: 850,
  },

  modalClose: {
    width: 36,
    height: 36,
    border: "1px solid #e2e8f0",
    borderRadius: 9,
    background: "#ffffff",
    color: "#64748b",
    fontSize: 24,
    cursor: "pointer",
  },

  modalBody: {
    padding: 22,
  },

  formSection: {
    marginBottom: 24,
  },

  formSectionTitle: {
    margin: "0 0 14px",
    fontSize: 15,
    color: "#0f172a",
    fontWeight: 850,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 14,
  },

  statusBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: 15,
    borderRadius: 12,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  statusDescription: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: 12,
  },

  switchLabel: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    padding: "16px 22px",
    borderTop: "1px solid #e5e7eb",
  },

  cancelButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#475569",
    borderRadius: 10,
    padding: "10px 15px",
    fontWeight: 750,
    cursor: "pointer",
  },

  detailBody: {
    padding: 22,
  },

  detailProfile: {
    display: "flex",
    alignItems: "center",
    gap: 15,
    marginBottom: 22,
  },

  bigAvatar: {
    width: 58,
    height: 58,
    borderRadius: 16,
    display: "grid",
    placeItems: "center",
    background:
      "linear-gradient(135deg, #dbeafe, #bfdbfe)",
    color: "#1d4ed8",
    fontSize: 22,
    fontWeight: 850,
  },

  detailName: {
    margin: "0 0 7px",
    color: "#0f172a",
    fontSize: 20,
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: 10,
    marginBottom: 22,
  },

  detailItem: {
    padding: 13,
    borderRadius: 10,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  detailLabel: {
    display: "block",
    fontSize: 11,
    color: "#64748b",
    marginBottom: 5,
  },

  detailValue: {
    display: "block",
    color: "#1e293b",
    fontSize: 13,
    wordBreak: "break-word",
  },

  childrenSection: {
    borderTop: "1px solid #e5e7eb",
    paddingTop: 20,
  },

  childrenHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 12,
  },

  countBadge: {
    minWidth: 30,
    height: 30,
    borderRadius: 999,
    display: "grid",
    placeItems: "center",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontWeight: 850,
    fontSize: 12,
  },

  noChildren: {
    padding: 18,
    borderRadius: 10,
    background: "#f8fafc",
    color: "#64748b",
    textAlign: "center",
    fontSize: 13,
  },

  childrenList: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },

  childRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: 11,
    borderRadius: 10,
    border: "1px solid #e2e8f0",
    background: "#ffffff",
  },

  childAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    display: "grid",
    placeItems: "center",
    background: "#f1f5f9",
    color: "#475569",
    fontWeight: 850,
    flexShrink: 0,
  },

  childInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
    fontSize: 13,
    color: "#0f172a",
  },
}