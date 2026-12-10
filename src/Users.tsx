import { useCallback, useEffect, useMemo, useState } from "react"
import type { CSSProperties, FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

type UserRole = "admin" | "gerant" | "employe"

type UserProfile = {
  id: string
  etablissement_id: string
  nom: string
  telephone: string | null
  role: UserRole
  actif: boolean
  created_at?: string
}

type Props = {
  establishmentId: string
  onBack: () => void
}

type FormState = {
  nom: string
  telephone: string
  email: string
  password: string
  role: "gerant" | "employe"
}

const initialForm: FormState = {
  nom: "",
  telephone: "",
  email: "",
  password: "",
  role: "employe",
}

const roleLabel = (role: UserRole) => {
  if (role === "admin") return "Administrateur"
  if (role === "gerant") return "Responsable"
  return "Personnel scolaire"
}

const formatDate = (value?: string) => {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "—"

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export default function Users({ establishmentId, onBack }: Props) {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const [search, setSearch] = useState("")
  const [filterRole, setFilterRole] = useState<"tous" | UserRole>("tous")
  const [filterStatus, setFilterStatus] = useState<
    "tous" | "actifs" | "inactifs"
  >("tous")

  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null)
  const [form, setForm] = useState<FormState>(initialForm)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const loadUsers = useCallback(
    async (manual = false) => {
      if (!establishmentId) {
        setUsers([])
        setError("Aucun établissement n'est sélectionné.")
        setLoading(false)
        setRefreshing(false)
        return
      }

      if (manual) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError("")

      try {
        const { data, error: queryError } = await supabase
          .from("profils")
          .select(
            "id, etablissement_id, nom, telephone, role, actif, created_at",
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false })

        if (queryError) throw queryError

        const validUsers = (data ?? []).filter((item) =>
          ["admin", "gerant", "employe"].includes(item.role),
        ) as UserProfile[]

        setUsers(validUsers)
      } catch (err) {
        console.error("Erreur chargement utilisateurs :", err)

        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les utilisateurs. Vérifiez les autorisations Supabase.",
        )

        setUsers([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [establishmentId],
  )

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  const stats = useMemo(
    () => ({
      total: users.length,
      admins: users.filter((user) => user.role === "admin").length,
      responsables: users.filter((user) => user.role === "gerant").length,
      personnel: users.filter((user) => user.role === "employe").length,
      actifs: users.filter((user) => user.actif).length,
      inactifs: users.filter((user) => !user.actif).length,
    }),
    [users],
  )

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr")

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        (user.nom ?? "").toLocaleLowerCase("fr").includes(query) ||
        (user.telephone ?? "").toLocaleLowerCase("fr").includes(query) ||
        roleLabel(user.role).toLocaleLowerCase("fr").includes(query)

      const matchesRole =
        filterRole === "tous" || user.role === filterRole

      const matchesStatus =
        filterStatus === "tous" ||
        (filterStatus === "actifs" && user.actif) ||
        (filterStatus === "inactifs" && !user.actif)

      return matchesSearch && matchesRole && matchesStatus
    })
  }, [users, search, filterRole, filterStatus])

  const resetForm = () => {
    setForm(initialForm)
    setEditingUser(null)
    setShowForm(false)
    setMessage("")
    setError("")
  }

  const openCreateForm = () => {
    setEditingUser(null)
    setForm(initialForm)
    setMessage("")
    setError("")
    setShowForm(true)
  }

  const openEdit = (user: UserProfile) => {
    if (user.role === "admin") {
      setError("Le compte administrateur principal est protégé.")
      return
    }

    setEditingUser(user)

    setForm({
      nom: user.nom || "",
      telephone: user.telephone || "",
      email: "",
      password: "",
      role: user.role === "gerant" ? "gerant" : "employe",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError("")
    setMessage("")

    const nom = form.nom.trim()
    const telephone = form.telephone.trim()

    if (!nom) {
      setError("Veuillez saisir le nom complet de l'utilisateur.")
      return
    }

    if (!establishmentId) {
      setError("Établissement introuvable.")
      return
    }

    setSaving(true)

    try {
      if (editingUser) {
        const { error: updateError } = await supabase
          .from("profils")
          .update({
            nom,
            telephone: telephone || null,
            role: form.role,
          })
          .eq("id", editingUser.id)
          .eq("etablissement_id", establishmentId)

        if (updateError) throw updateError

        setMessage("Utilisateur modifié avec succès.")

        await loadUsers()

        window.setTimeout(() => {
          resetForm()
        }, 800)

        return
      }

      const email = form.email.trim().toLowerCase()

      if (!email) {
        setError("Veuillez saisir l'adresse e-mail.")
        return
      }

      if (!form.password) {
        setError("Veuillez saisir un mot de passe.")
        return
      }

      if (form.password.length < 6) {
        setError("Le mot de passe doit contenir au moins 6 caractères.")
        return
      }

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession()

      if (sessionError) throw sessionError

      if (!sessionData.session) {
        throw new Error(
          "Votre session a expiré. Veuillez vous reconnecter.",
        )
      }

      const { data, error: functionError } =
        await supabase.functions.invoke("creer-utilisateur", {
          body: {
            email,
            password: form.password,
            nom,
            telephone,
            role: form.role,
            etablissement_id: establishmentId,
          },
        })

      if (functionError) throw functionError

      if (!data?.success) {
        throw new Error(
          data?.message || "La création de l'utilisateur a échoué.",
        )
      }

      setMessage("Utilisateur scolaire créé avec succès.")
      setForm(initialForm)

      await loadUsers()

      window.setTimeout(() => {
        setShowForm(false)
        setMessage("")
      }, 1200)
    } catch (err) {
      console.error("Erreur enregistrement utilisateur :", err)

      setError(
        err instanceof Error
          ? err.message
          : "Une erreur inattendue s'est produite.",
      )
    } finally {
      setSaving(false)
    }
  }

  const toggleUser = async (user: UserProfile) => {
    setError("")
    setMessage("")

    if (user.role === "admin") {
      setError(
        "Le compte administrateur principal ne peut pas être désactivé ici.",
      )
      return
    }

    try {
      const { error: updateError } = await supabase
        .from("profils")
        .update({ actif: !user.actif })
        .eq("id", user.id)
        .eq("etablissement_id", establishmentId)

      if (updateError) throw updateError

      setMessage(user.actif ? "Compte désactivé." : "Compte activé.")

      await loadUsers()
    } catch (err) {
      console.error("Erreur changement statut :", err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut.",
      )
    }
  }

  const deleteProfile = async (user: UserProfile) => {
    setError("")
    setMessage("")

    if (user.role === "admin") {
      setError(
        "Le compte administrateur principal ne peut pas être supprimé ici.",
      )
      return
    }

    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer le profil de ${user.nom} ? Cette action supprime le profil de l'établissement.`,
    )

    if (!confirmed) return

    try {
      const { error: deleteError } = await supabase
        .from("profils")
        .delete()
        .eq("id", user.id)
        .eq("etablissement_id", establishmentId)

      if (deleteError) throw deleteError

      setMessage("Profil supprimé.")

      await loadUsers()
    } catch (err) {
      console.error("Erreur suppression profil :", err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le profil.",
      )
    }
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#f4f7fb",
      padding: "clamp(14px, 3vw, 28px)",
      color: "#172033",
      fontFamily: "Arial, sans-serif",
    },

    container: {
      maxWidth: 1250,
      margin: "0 auto",
    },

    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 16,
      flexWrap: "wrap",
      marginBottom: 22,
    },

    eyebrow: {
      color: "#2563eb",
      fontSize: 12,
      fontWeight: 800,
      letterSpacing: 1.2,
      marginBottom: 7,
    },

    title: {
      margin: 0,
      fontSize: 27,
      fontWeight: 800,
    },

    subtitle: {
      margin: "7px 0 0",
      color: "#64748b",
      fontSize: 14,
    },

    headerActions: {
      display: "flex",
      gap: 9,
      flexWrap: "wrap",
    },

    button: {
      border: 0,
      borderRadius: 9,
      padding: "11px 15px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: 13,
    },

    backButton: {
      background: "#e2e8f0",
      color: "#172033",
    },

    primaryButton: {
      background: "#1d4ed8",
      color: "#fff",
    },

    disabledButton: {
      opacity: 0.55,
      cursor: "not-allowed",
    },

    cards: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
      gap: 12,
      marginBottom: 18,
    },

    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 13,
      padding: 17,
      boxShadow: "0 2px 8px rgba(15,23,42,0.035)",
    },

    cardTop: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      color: "#64748b",
      fontSize: 12,
      fontWeight: 700,
    },

    cardNumber: {
      fontSize: 27,
      fontWeight: 800,
      marginTop: 10,
      color: "#172033",
    },

    cardHint: {
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 4,
    },

    notice: {
      background: "#eff6ff",
      border: "1px solid #bfdbfe",
      color: "#1e40af",
      borderRadius: 11,
      padding: "12px 14px",
      fontSize: 12,
      lineHeight: 1.55,
      marginBottom: 16,
    },

    message: {
      padding: "12px 14px",
      borderRadius: 10,
      background: "#dcfce7",
      color: "#166534",
      marginBottom: 14,
      fontWeight: 600,
      fontSize: 13,
    },

    error: {
      padding: "12px 14px",
      borderRadius: 10,
      background: "#fee2e2",
      color: "#991b1b",
      marginBottom: 14,
      fontWeight: 600,
      fontSize: 13,
      overflowWrap: "anywhere",
    },

    formCard: {
      background: "#fff",
      border: "1px solid #dbeafe",
      borderRadius: 14,
      padding: 20,
      marginBottom: 18,
    },

    formTitle: {
      margin: "0 0 6px",
      fontSize: 18,
    },

    formDescription: {
      color: "#64748b",
      fontSize: 13,
      margin: "0 0 18px",
    },

    formGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: 14,
    },

    field: {
      display: "flex",
      flexDirection: "column",
      gap: 7,
    },

    label: {
      fontWeight: 700,
      fontSize: 12,
      color: "#334155",
    },

    input: {
      width: "100%",
      minWidth: 0,
      boxSizing: "border-box",
      border: "1px solid #cbd5e1",
      borderRadius: 9,
      padding: "11px 12px",
      fontSize: 14,
      background: "#fff",
      color: "#172033",
    },

    formActions: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 9,
      flexWrap: "wrap",
      marginTop: 18,
    },

    toolbar: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 13,
      padding: 14,
      display: "flex",
      gap: 10,
      flexWrap: "wrap",
      marginBottom: 14,
    },

    toolbarInput: {
      flex: "1 1 240px",
    },

    tableContainer: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: 13,
      overflow: "auto",
    },

    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: 800,
    },

    th: {
      textAlign: "left",
      padding: 13,
      background: "#f8fafc",
      borderBottom: "1px solid #e2e8f0",
      color: "#64748b",
      fontSize: 11,
      textTransform: "uppercase",
      letterSpacing: 0.45,
      whiteSpace: "nowrap",
    },

    td: {
      padding: 13,
      borderBottom: "1px solid #f1f5f9",
      fontSize: 13,
      verticalAlign: "middle",
    },

    badge: {
      display: "inline-block",
      borderRadius: 999,
      padding: "5px 9px",
      fontSize: 11,
      fontWeight: 800,
      whiteSpace: "nowrap",
    },

    rowActions: {
      display: "flex",
      gap: 6,
      flexWrap: "wrap",
    },

    smallButton: {
      border: 0,
      borderRadius: 7,
      padding: "7px 9px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: 11,
    },

    empty: {
      padding: 42,
      textAlign: "center",
      color: "#64748b",
    },

    footer: {
      marginTop: 12,
      color: "#94a3b8",
      fontSize: 11,
      lineHeight: 1.5,
    },
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <div style={styles.eyebrow}>
              JM SCHOOL • ADMINISTRATION SCOLAIRE
            </div>

            <h1 style={styles.title}>
              👥 Gestion des utilisateurs
            </h1>

            <p style={styles.subtitle}>
              Gérez les comptes du personnel et les accès de votre établissement.
            </p>
          </div>

          <div style={styles.headerActions}>
            <button
              type="button"
              style={{
                ...styles.button,
                ...styles.backButton,
              }}
              onClick={onBack}
            >
              ← Retour
            </button>

            <button
              type="button"
              style={{
                ...styles.button,
                ...styles.primaryButton,
              }}
              onClick={openCreateForm}
            >
              + Ajouter un membre
            </button>
          </div>
        </header>

        {message && (
          <div role="status" style={styles.message}>
            {message}
          </div>
        )}

        {error && (
          <div role="alert" style={styles.error}>
            {error}
          </div>
        )}

        <div style={styles.cards}>
          <div style={styles.card}>
            <div style={styles.cardTop}>
              <span>👥</span>
              <span>Tous les comptes</span>
            </div>

            <div style={styles.cardNumber}>{stats.total}</div>

            <div style={styles.cardHint}>
              Utilisateurs de l'établissement
            </div>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTop}>
              <span>🛡️</span>
              <span>Administration</span>
            </div>

            <div style={styles.cardNumber}>{stats.admins}</div>

            <div style={styles.cardHint}>
              Administrateurs
            </div>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTop}>
              <span>🏫</span>
              <span>Responsables</span>
            </div>

            <div style={styles.cardNumber}>{stats.responsables}</div>

            <div style={styles.cardHint}>
              Direction et gestion
            </div>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTop}>
              <span>📚</span>
              <span>Personnel scolaire</span>
            </div>

            <div style={styles.cardNumber}>{stats.personnel}</div>

            <div style={styles.cardHint}>
              Personnel et collaborateurs
            </div>
          </div>

          <div style={styles.card}>
            <div style={styles.cardTop}>
              <span>🟢</span>
              <span>Comptes actifs</span>
            </div>

            <div style={styles.cardNumber}>{stats.actifs}</div>

            <div style={styles.cardHint}>
              {stats.inactifs} compte(s) désactivé(s)
            </div>
          </div>
        </div>

        <div style={styles.notice}>
          <strong>À propos des rôles :</strong> cette version conserve les
          trois rôles actuellement utilisés par votre base de données :
          Administrateur, Responsable (valeur technique « gerant ») et
          Personnel scolaire (valeur technique « employe »). Les profils
          spécialisés — enseignant, comptable, surveillant, secrétaire ou
          bibliothécaire — nécessitent d'abord une extension vérifiée de la
          structure des rôles et de la fonction sécurisée de création des
          comptes. Aucun rôle non pris en charge n'est envoyé à Supabase.
        </div>

        {showForm && (
          <section style={styles.formCard}>
            <h2 style={styles.formTitle}>
              {editingUser
                ? "✏️ Modifier le membre"
                : "➕ Ajouter un membre du personnel"}
            </h2>

            <p style={styles.formDescription}>
              Renseignez les informations du compte et son niveau d'accès actuel.
            </p>

            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label
                    style={styles.label}
                    htmlFor="user-nom"
                  >
                    Nom complet *
                  </label>

                  <input
                    id="user-nom"
                    style={styles.input}
                    value={form.nom}
                    onChange={(event) =>
                      setForm((old) => ({
                        ...old,
                        nom: event.target.value,
                      }))
                    }
                    placeholder="Ex. Jean Mwema"
                    disabled={saving}
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label
                    style={styles.label}
                    htmlFor="user-telephone"
                  >
                    Téléphone
                  </label>

                  <input
                    id="user-telephone"
                    style={styles.input}
                    value={form.telephone}
                    onChange={(event) =>
                      setForm((old) => ({
                        ...old,
                        telephone: event.target.value,
                      }))
                    }
                    placeholder="+243..."
                    disabled={saving}
                  />
                </div>

                {!editingUser && (
                  <>
                    <div style={styles.field}>
                      <label
                        style={styles.label}
                        htmlFor="user-email"
                      >
                        Adresse e-mail *
                      </label>

                      <input
                        id="user-email"
                        type="email"
                        style={styles.input}
                        value={form.email}
                        onChange={(event) =>
                          setForm((old) => ({
                            ...old,
                            email: event.target.value,
                          }))
                        }
                        placeholder="utilisateur@email.com"
                        autoComplete="off"
                        disabled={saving}
                        required
                      />
                    </div>

                    <div style={styles.field}>
                      <label
                        style={styles.label}
                        htmlFor="user-password"
                      >
                        Mot de passe temporaire *
                      </label>

                      <input
                        id="user-password"
                        type="password"
                        style={styles.input}
                        value={form.password}
                        onChange={(event) =>
                          setForm((old) => ({
                            ...old,
                            password: event.target.value,
                          }))
                        }
                        placeholder="Au moins 6 caractères"
                        autoComplete="new-password"
                        minLength={6}
                        disabled={saving}
                        required
                      />
                    </div>
                  </>
                )}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                    htmlFor="user-role"
                  >
                    Fonction / niveau d'accès *
                  </label>

                  <select
                    id="user-role"
                    style={styles.input}
                    value={form.role}
                    onChange={(event) =>
                      setForm((old) => ({
                        ...old,
                        role: event.target.value as FormState["role"],
                      }))
                    }
                    disabled={saving}
                  >
                    <option value="employe">
                      Personnel scolaire
                    </option>

                    <option value="gerant">
                      Responsable / Direction
                    </option>
                  </select>
                </div>
              </div>

              <div style={styles.formActions}>
                <button
                  type="button"
                  style={{
                    ...styles.button,
                    ...styles.backButton,
                  }}
                  onClick={resetForm}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={{
                    ...styles.button,
                    ...styles.primaryButton,
                    ...(saving ? styles.disabledButton : {}),
                  }}
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingUser
                      ? "Enregistrer les modifications"
                      : "Créer le compte"}
                </button>
              </div>
            </form>
          </section>
        )}

        <div style={styles.toolbar}>
          <input
            style={{
              ...styles.input,
              ...styles.toolbarInput,
            }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="🔎 Rechercher par nom, téléphone ou rôle..."
            aria-label="Rechercher un utilisateur"
          />

          <select
            style={styles.input}
            value={filterRole}
            onChange={(event) =>
              setFilterRole(event.target.value as typeof filterRole)
            }
            aria-label="Filtrer par rôle"
          >
            <option value="tous">Tous les rôles</option>
            <option value="admin">Administrateurs</option>
            <option value="gerant">Responsables</option>
            <option value="employe">Personnel scolaire</option>
          </select>

          <select
            style={styles.input}
            value={filterStatus}
            onChange={(event) =>
              setFilterStatus(event.target.value as typeof filterStatus)
            }
            aria-label="Filtrer par statut"
          >
            <option value="tous">Tous les statuts</option>
            <option value="actifs">Comptes actifs</option>
            <option value="inactifs">Comptes désactivés</option>
          </select>

          <button
            type="button"
            style={{
              ...styles.button,
              ...styles.backButton,
              ...(loading || refreshing ? styles.disabledButton : {}),
            }}
            onClick={() => void loadUsers(true)}
            disabled={loading || refreshing}
          >
            {refreshing ? "Actualisation..." : "↻ Actualiser"}
          </button>
        </div>

        <div style={styles.tableContainer}>
          {loading ? (
            <div style={styles.empty}>
              ⏳ Chargement des comptes...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div style={styles.empty}>
              <div style={{ fontSize: 34, marginBottom: 8 }}>
                👥
              </div>

              <strong>Aucun utilisateur trouvé</strong>

              <p style={{ margin: "7px 0 0", fontSize: 13 }}>
                Modifiez les filtres ou ajoutez un membre du personnel.
              </p>
            </div>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Utilisateur</th>
                  <th style={styles.th}>Téléphone</th>
                  <th style={styles.th}>Fonction / rôle</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Créé le</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td style={styles.td}>
                      <strong>
                        {user.nom || "Nom non renseigné"}
                      </strong>

                      {user.role === "admin" && (
                        <div
                          style={{
                            color: "#64748b",
                            fontSize: 11,
                            marginTop: 4,
                          }}
                        >
                          Compte principal de l'établissement
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {user.telephone || "—"}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.badge,
                          background:
                            user.role === "admin"
                              ? "#dbeafe"
                              : user.role === "gerant"
                                ? "#fef3c7"
                                : "#e0e7ff",
                          color:
                            user.role === "admin"
                              ? "#1d4ed8"
                              : user.role === "gerant"
                                ? "#92400e"
                                : "#3730a3",
                        }}
                      >
                        {roleLabel(user.role)}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.badge,
                          background: user.actif
                            ? "#dcfce7"
                            : "#fee2e2",
                          color: user.actif
                            ? "#166534"
                            : "#991b1b",
                        }}
                      >
                        {user.actif ? "Actif" : "Désactivé"}
                      </span>
                    </td>

                    <td style={styles.td}>
                      {formatDate(user.created_at)}
                    </td>

                    <td style={styles.td}>
                      {user.role === "admin" ? (
                        <span
                          style={{
                            color: "#64748b",
                            fontSize: 12,
                          }}
                        >
                          🔒 Compte protégé
                        </span>
                      ) : (
                        <div style={styles.rowActions}>
                          <button
                            type="button"
                            style={{
                              ...styles.smallButton,
                              background: "#e0e7ff",
                              color: "#3730a3",
                            }}
                            onClick={() => openEdit(user)}
                          >
                            ✏️ Modifier
                          </button>

                          <button
                            type="button"
                            style={{
                              ...styles.smallButton,
                              background: user.actif
                                ? "#fef3c7"
                                : "#dcfce7",
                              color: user.actif
                                ? "#92400e"
                                : "#166534",
                            }}
                            onClick={() => void toggleUser(user)}
                          >
                            {user.actif ? "Désactiver" : "Activer"}
                          </button>

                          <button
                            type="button"
                            style={{
                              ...styles.smallButton,
                              background: "#fee2e2",
                              color: "#991b1b",
                            }}
                            onClick={() => void deleteProfile(user)}
                          >
                            🗑️ Supprimer
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p style={styles.footer}>
          Les comptes sont chargés depuis la table <strong>profils</strong> de
          l'établissement sélectionné. La suppression ici concerne le profil
          de l'établissement ; elle ne garantit pas la suppression du compte
          d'authentification Supabase. Le compte administrateur est protégé.
        </p>
      </div>
    </div>
  )
}