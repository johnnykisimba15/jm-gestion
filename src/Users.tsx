import { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type UserProfile = {
  id: string
  etablissement_id: string
  nom: string
  telephone: string | null
  role: "admin" | "gerant" | "employe"
  actif: boolean
  created_at?: string
}

type Props = {
  establishmentId: string
  onBack: () => void
}

export default function Users({
  establishmentId,
  onBack,
}: Props) {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState("")
  const [filterRole, setFilterRole] =
    useState<"tous" | "admin" | "gerant" | "employe">(
      "tous",
    )

  const [showForm, setShowForm] = useState(false)

  const [editingUser, setEditingUser] =
    useState<UserProfile | null>(null)

  const [form, setForm] = useState({
    nom: "",
    telephone: "",
    email: "",
    password: "",
    role: "employe" as "gerant" | "employe",
  })

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // =========================================================
  // CHARGER LES UTILISATEURS
  // =========================================================

  const loadUsers = async () => {
    if (!establishmentId) return

    setLoading(true)
    setError("")

    const { data, error } = await supabase
      .from("profils")
      .select(
        "id, etablissement_id, nom, telephone, role, actif, created_at",
      )
      .eq(
        "etablissement_id",
        establishmentId,
      )
      .order("created_at", {
        ascending: false,
      })

    if (error) {
      console.error(error)
      setError(
        "Impossible de charger les utilisateurs.",
      )
      setUsers([])
    } else {
      setUsers(
        (data || []) as UserProfile[],
      )
    }

    setLoading(false)
  }

  useEffect(() => {
    loadUsers()
  }, [establishmentId])

  // =========================================================
  // UTILISATEURS FILTRÉS
  // =========================================================

  const filteredUsers = useMemo(() => {
    const searchValue =
      search.trim().toLowerCase()

    return users.filter((user) => {
      const matchesSearch =
        !searchValue ||
        user.nom
          ?.toLowerCase()
          .includes(searchValue) ||
        user.telephone
          ?.toLowerCase()
          .includes(searchValue)

      const matchesRole =
        filterRole === "tous" ||
        user.role === filterRole

      return (
        matchesSearch &&
        matchesRole
      )
    })
  }, [users, search, filterRole])

  // =========================================================
  // STATISTIQUES
  // =========================================================

  const stats = useMemo(() => {
    return {
      total: users.length,
      admins: users.filter(
        (u) => u.role === "admin",
      ).length,
      gerants: users.filter(
        (u) => u.role === "gerant",
      ).length,
      employes: users.filter(
        (u) => u.role === "employe",
      ).length,
      actifs: users.filter(
        (u) => u.actif,
      ).length,
    }
  }, [users])

  // =========================================================
  // FORMULAIRE
  // =========================================================

  const resetForm = () => {
    setForm({
      nom: "",
      telephone: "",
      email: "",
      password: "",
      role: "employe",
    })

    setEditingUser(null)
    setShowForm(false)
    setMessage("")
    setError("")
  }

  const openCreateForm = () => {
    setEditingUser(null)

    setForm({
      nom: "",
      telephone: "",
      email: "",
      password: "",
      role: "employe",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  const handleChange = (
    field: keyof typeof form,
    value: string,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // =========================================================
  // CRÉER UTILISATEUR
  // =========================================================

  const createUser = async () => {
    setError("")
    setMessage("")

    const nom = form.nom.trim()
    const email = form.email
      .trim()
      .toLowerCase()
    const password = form.password

    if (!nom) {
      setError(
        "Veuillez saisir le nom de l'utilisateur.",
      )
      return
    }

    if (!email) {
      setError(
        "Veuillez saisir l'adresse email.",
      )
      return
    }

    if (!password) {
      setError(
        "Veuillez saisir le mot de passe.",
      )
      return
    }

    if (password.length < 6) {
      setError(
        "Le mot de passe doit contenir au moins 6 caractères.",
      )
      return
    }

    if (!establishmentId) {
      setError(
        "Établissement introuvable.",
      )
      return
    }

    setSaving(true)

    try {
      // Récupérer la session actuelle
      const {
        data: sessionData,
        error: sessionError,
      } = await supabase.auth.getSession()

      if (sessionError) {
        throw sessionError
      }

      const session =
        sessionData.session

      if (!session) {
        throw new Error(
          "Votre session a expiré. Veuillez vous reconnecter.",
        )
      }

      // Appeler l'Edge Function Supabase
      const { data, error } =
        await supabase.functions.invoke(
          "create-user",
          {
            body: {
              email,
              password,
              nom,
              telephone:
                form.telephone.trim(),
              role: form.role,
              etablissement_id:
                establishmentId,
            },
          },
        )

      if (error) {
        console.error(
          "Erreur Edge Function:",
          error,
        )

        throw new Error(
          error.message ||
            "Impossible de créer l'utilisateur.",
        )
      }

      if (!data?.success) {
        throw new Error(
          data?.message ||
            "La création de l'utilisateur a échoué.",
        )
      }

      setMessage(
        "Utilisateur créé avec succès.",
      )

      setForm({
        nom: "",
        telephone: "",
        email: "",
        password: "",
        role: "employe",
      })

      await loadUsers()

      setTimeout(() => {
        setShowForm(false)
        setMessage("")
      }, 1500)
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Une erreur inattendue s'est produite.",
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // ACTIVER / DÉSACTIVER
  // =========================================================

  const toggleUser = async (
    user: UserProfile,
  ) => {
    setError("")
    setMessage("")

    // Empêcher de désactiver un admin
    if (user.role === "admin") {
      setError(
        "Le compte administrateur ne peut pas être désactivé ici.",
      )
      return
    }

    const newStatus = !user.actif

    const { error } = await supabase
      .from("profils")
      .update({
        actif: newStatus,
      })
      .eq("id", user.id)
      .eq(
        "etablissement_id",
        establishmentId,
      )

    if (error) {
      console.error(error)

      setError(
        "Impossible de modifier le statut.",
      )
      return
    }

    setMessage(
      newStatus
        ? "Utilisateur activé."
        : "Utilisateur désactivé.",
    )

    await loadUsers()
  }

  // =========================================================
  // SUPPRIMER LE PROFIL
  // =========================================================

  const deleteProfile = async (
    user: UserProfile,
  ) => {
    setError("")
    setMessage("")

    if (user.role === "admin") {
      setError(
        "Le compte administrateur ne peut pas être supprimé ici.",
      )
      return
    }

    const confirmed =
      window.confirm(
        `Voulez-vous vraiment supprimer le profil de ${user.nom} ?`,
      )

    if (!confirmed) return

    const { error } = await supabase
      .from("profils")
      .delete()
      .eq("id", user.id)
      .eq(
        "etablissement_id",
        establishmentId,
      )

    if (error) {
      console.error(error)

      setError(
        "Impossible de supprimer le profil.",
      )
      return
    }

    setMessage(
      "Profil supprimé.",
    )

    await loadUsers()
  }

  // =========================================================
  // MODIFIER PROFIL
  // =========================================================

  const openEdit = (
    user: UserProfile,
  ) => {
    if (user.role === "admin") {
      setError(
        "Le profil administrateur ne peut pas être modifié ici.",
      )
      return
    }

    setEditingUser(user)

    setForm({
      nom: user.nom || "",
      telephone:
        user.telephone || "",
      email: "",
      password: "",
      role:
        user.role === "gerant"
          ? "gerant"
          : "employe",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  const updateUser = async () => {
    if (!editingUser) return

    setError("")
    setMessage("")

    const nom = form.nom.trim()

    if (!nom) {
      setError(
        "Le nom est obligatoire.",
      )
      return
    }

    setSaving(true)

    const { error } = await supabase
      .from("profils")
      .update({
        nom,
        telephone:
          form.telephone.trim() ||
          null,
        role: form.role,
      })
      .eq(
        "id",
        editingUser.id,
      )
      .eq(
        "etablissement_id",
        establishmentId,
      )

    if (error) {
      console.error(error)

      setError(
        "Impossible de modifier l'utilisateur.",
      )

      setSaving(false)
      return
    }

    setMessage(
      "Utilisateur modifié avec succès.",
    )

    await loadUsers()

    setSaving(false)

    setTimeout(() => {
      resetForm()
    }, 1000)
  }

  // =========================================================
  // SOUMISSION
  // =========================================================

  const handleSubmit = async (
    event: React.FormEvent,
  ) => {
    event.preventDefault()

    if (editingUser) {
      await updateUser()
    } else {
      await createUser()
    }
  }

  // =========================================================
  // STYLE
  // =========================================================

  const styles: Record<
    string,
    React.CSSProperties
  > = {
    page: {
      minHeight: "100vh",
      background: "#f8fafc",
      padding: "24px",
      color: "#0f172a",
    },

    container: {
      maxWidth: "1200px",
      margin: "0 auto",
    },

    header: {
      display: "flex",
      justifyContent:
        "space-between",
      alignItems: "center",
      gap: "16px",
      marginBottom: "24px",
      flexWrap: "wrap",
    },

    title: {
      margin: 0,
      fontSize: "28px",
      fontWeight: 800,
    },

    subtitle: {
      margin: "6px 0 0",
      color: "#64748b",
    },

    button: {
      border: "none",
      borderRadius: "10px",
      padding: "11px 16px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: "14px",
    },

    backButton: {
      background: "#e2e8f0",
      color: "#0f172a",
    },

    primaryButton: {
      background: "#2563eb",
      color: "#fff",
    },

    cards: {
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(170px, 1fr))",
      gap: "14px",
      marginBottom: "24px",
    },

    card: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      padding: "18px",
      boxShadow:
        "0 2px 8px rgba(15,23,42,0.04)",
    },

    cardNumber: {
      fontSize: "26px",
      fontWeight: 800,
      marginBottom: "4px",
    },

    cardLabel: {
      color: "#64748b",
      fontSize: "14px",
    },

    toolbar: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      padding: "16px",
      display: "flex",
      gap: "12px",
      marginBottom: "18px",
      flexWrap: "wrap",
    },

    input: {
      flex: 1,
      minWidth: "180px",
      border: "1px solid #cbd5e1",
      borderRadius: "9px",
      padding: "11px 12px",
      fontSize: "14px",
      outline: "none",
      boxSizing: "border-box",
    },

    select: {
      border: "1px solid #cbd5e1",
      borderRadius: "9px",
      padding: "11px 12px",
      background: "#fff",
      fontSize: "14px",
    },

    tableContainer: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      overflow: "auto",
    },

    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "750px",
    },

    th: {
      textAlign: "left",
      padding: "14px",
      background: "#f8fafc",
      borderBottom:
        "1px solid #e2e8f0",
      fontSize: "13px",
    },

    td: {
      padding: "14px",
      borderBottom:
        "1px solid #f1f5f9",
      fontSize: "14px",
    },

    badge: {
      display: "inline-block",
      borderRadius: "999px",
      padding: "5px 9px",
      fontSize: "12px",
      fontWeight: 700,
    },

    formCard: {
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "14px",
      padding: "20px",
      marginBottom: "20px",
    },

    formGrid: {
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(220px, 1fr))",
      gap: "15px",
    },

    field: {
      display: "flex",
      flexDirection: "column",
      gap: "7px",
    },

    label: {
      fontWeight: 700,
      fontSize: "13px",
    },

    formActions: {
      display: "flex",
      justifyContent: "flex-end",
      gap: "10px",
      marginTop: "20px",
    },

    message: {
      padding: "12px 14px",
      borderRadius: "10px",
      background: "#dcfce7",
      color: "#166534",
      marginBottom: "15px",
      fontWeight: 600,
    },

    error: {
      padding: "12px 14px",
      borderRadius: "10px",
      background: "#fee2e2",
      color: "#991b1b",
      marginBottom: "15px",
      fontWeight: 600,
    },
  }

  // =========================================================
  // AFFICHAGE
  // =========================================================

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* HEADER */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>
              👥 Utilisateurs
            </h1>

            <p style={styles.subtitle}>
              Gestion des comptes et des
              accès de votre établissement
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <button
              style={{
                ...styles.button,
                ...styles.backButton,
              }}
              onClick={onBack}
            >
              ← Retour
            </button>

            <button
              style={{
                ...styles.button,
                ...styles.primaryButton,
              }}
              onClick={openCreateForm}
            >
              + Nouvel utilisateur
            </button>
          </div>
        </div>

        {/* MESSAGE */}
        {message && (
          <div style={styles.message}>
            {message}
          </div>
        )}

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        {/* STATISTIQUES */}
        <div style={styles.cards}>
          <div style={styles.card}>
            <div
              style={styles.cardNumber}
            >
              {stats.total}
            </div>

            <div style={styles.cardLabel}>
              Total utilisateurs
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={styles.cardNumber}
            >
              {stats.admins}
            </div>

            <div style={styles.cardLabel}>
              Administrateurs
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={styles.cardNumber}
            >
              {stats.gerants}
            </div>

            <div style={styles.cardLabel}>
              Gérants
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={styles.cardNumber}
            >
              {stats.employes}
            </div>

            <div style={styles.cardLabel}>
              Employés
            </div>
          </div>

          <div style={styles.card}>
            <div
              style={styles.cardNumber}
            >
              {stats.actifs}
            </div>

            <div style={styles.cardLabel}>
              Comptes actifs
            </div>
          </div>
        </div>

        {/* FORMULAIRE */}
        {showForm && (
          <div style={styles.formCard}>
            <h2
              style={{
                marginTop: 0,
                marginBottom: "18px",
              }}
            >
              {editingUser
                ? "✏️ Modifier l'utilisateur"
                : "➕ Nouvel utilisateur"}
            </h2>

            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Nom complet *
                  </label>

                  <input
                    style={styles.input}
                    value={form.nom}
                    onChange={(e) =>
                      handleChange(
                        "nom",
                        e.target.value,
                      )
                    }
                    placeholder="Ex. Jean Mwema"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Téléphone
                  </label>

                  <input
                    style={styles.input}
                    value={form.telephone}
                    onChange={(e) =>
                      handleChange(
                        "telephone",
                        e.target.value,
                      )
                    }
                    placeholder="+243..."
                  />
                </div>

                {!editingUser && (
                  <>
                    <div style={styles.field}>
                      <label
                        style={styles.label}
                      >
                        Email *
                      </label>

                      <input
                        type="email"
                        style={styles.input}
                        value={form.email}
                        onChange={(e) =>
                          handleChange(
                            "email",
                            e.target.value,
                          )
                        }
                        placeholder="utilisateur@email.com"
                      />
                    </div>

                    <div style={styles.field}>
                      <label
                        style={styles.label}
                      >
                        Mot de passe *
                      </label>

                      <input
                        type="password"
                        style={styles.input}
                        value={form.password}
                        onChange={(e) =>
                          handleChange(
                            "password",
                            e.target.value,
                          )
                        }
                        placeholder="Minimum 6 caractères"
                      />
                    </div>
                  </>
                )}

                <div style={styles.field}>
                  <label style={styles.label}>
                    Rôle *
                  </label>

                  <select
                    style={styles.select}
                    value={form.role}
                    onChange={(e) =>
                      handleChange(
                        "role",
                        e.target.value,
                      )
                    }
                  >
                    <option value="employe">
                      Employé
                    </option>

                    <option value="gerant">
                      Gérant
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
                    opacity: saving
                      ? 0.6
                      : 1,
                  }}
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingUser
                    ? "Enregistrer les modifications"
                    : "Créer l'utilisateur"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* RECHERCHE */}
        <div style={styles.toolbar}>
          <input
            style={styles.input}
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="🔎 Rechercher un utilisateur..."
          />

          <select
            style={styles.select}
            value={filterRole}
            onChange={(e) =>
              setFilterRole(
                e.target.value as
                  | "tous"
                  | "admin"
                  | "gerant"
                  | "employe",
              )
            }
          >
            <option value="tous">
              Tous les rôles
            </option>

            <option value="admin">
              Administrateurs
            </option>

            <option value="gerant">
              Gérants
            </option>

            <option value="employe">
              Employés
            </option>
          </select>
        </div>

        {/* TABLEAU */}
        <div style={styles.tableContainer}>
          {loading ? (
            <div
              style={{
                padding: "40px",
                textAlign: "center",
                color: "#64748b",
              }}
            >
              Chargement des utilisateurs...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div
              style={{
                padding: "40px",
                textAlign: "center",
                color: "#64748b",
              }}
            >
              Aucun utilisateur trouvé.
            </div>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Utilisateur
                  </th>

                  <th style={styles.th}>
                    Téléphone
                  </th>

                  <th style={styles.th}>
                    Rôle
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
                {filteredUsers.map(
                  (user) => (
                    <tr key={user.id}>
                      <td style={styles.td}>
                        <strong>
                          {user.nom}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        {user.telephone ||
                          "—"}
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.badge,
                            background:
                              user.role ===
                              "admin"
                                ? "#dbeafe"
                                : user.role ===
                                  "gerant"
                                ? "#fef3c7"
                                : "#e2e8f0",
                            color:
                              user.role ===
                              "admin"
                                ? "#1d4ed8"
                                : user.role ===
                                  "gerant"
                                ? "#92400e"
                                : "#334155",
                          }}
                        >
                          {user.role ===
                          "admin"
                            ? "Administrateur"
                            : user.role ===
                              "gerant"
                            ? "Gérant"
                            : "Employé"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.badge,
                            background:
                              user.actif
                                ? "#dcfce7"
                                : "#fee2e2",
                            color:
                              user.actif
                                ? "#166534"
                                : "#991b1b",
                          }}
                        >
                          {user.actif
                            ? "Actif"
                            : "Désactivé"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {user.role ===
                        "admin" ? (
                          <span
                            style={{
                              color:
                                "#64748b",
                              fontSize:
                                "13px",
                            }}
                          >
                            Compte protégé
                          </span>
                        ) : (
                          <div
                            style={{
                              display:
                                "flex",
                              gap: "7px",
                              flexWrap:
                                "wrap",
                            }}
                          >
                            <button
                              style={{
                                ...styles.button,
                                background:
                                  "#e0e7ff",
                                color:
                                  "#3730a3",
                              }}
                              onClick={() =>
                                openEdit(
                                  user,
                                )
                              }
                            >
                              ✏️ Modifier
                            </button>

                            <button
                              style={{
                                ...styles.button,
                                background:
                                  user.actif
                                    ? "#fef3c7"
                                    : "#dcfce7",
                                color:
                                  user.actif
                                    ? "#92400e"
                                    : "#166534",
                              }}
                              onClick={() =>
                                toggleUser(
                                  user,
                                )
                              }
                            >
                              {user.actif
                                ? "Désactiver"
                                : "Activer"}
                            </button>

                            <button
                              style={{
                                ...styles.button,
                                background:
                                  "#fee2e2",
                                color:
                                  "#991b1b",
                              }}
                              onClick={() =>
                                deleteProfile(
                                  user,
                                )
                              }
                            >
                              🗑️
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}