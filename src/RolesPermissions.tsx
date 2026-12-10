import { useEffect, useMemo, useState } from "react"
import type { CSSProperties } from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

interface RolesPermissionsProps {
  establishmentId: string
  onBack: () => void
}

interface PermissionSet {
  consulter: boolean
  ajouter: boolean
  modifier: boolean
  supprimer: boolean
  valider: boolean
}

type PermissionsMap = Record<string, PermissionSet>

interface Role {
  id: string
  establishment_id: string
  nom: string
  code: string
  description: string | null
  permissions: PermissionsMap
  actif: boolean
  created_at?: string
  updated_at?: string
}

// ============================================================
// MODULES DISPONIBLES
// ============================================================

const MODULES = [
  {
    key: "dashboard",
    label: "Tableau de bord",
    icon: "📊",
    description: "Vue générale de l'établissement",
  },
  {
    key: "eleves",
    label: "Élèves",
    icon: "🎓",
    description: "Gestion des élèves",
  },
  {
    key: "enseignants",
    label: "Enseignants",
    icon: "👨‍🏫",
    description: "Gestion des enseignants",
  },
  {
    key: "parents",
    label: "Parents",
    icon: "👨‍👩‍👧",
    description: "Gestion des parents",
  },
  {
    key: "classes",
    label: "Classes",
    icon: "🏫",
    description: "Gestion des classes",
  },
  {
    key: "matieres",
    label: "Matières",
    icon: "📚",
    description: "Gestion des matières",
  },
  {
    key: "presences",
    label: "Présences",
    icon: "🕐",
    description: "Suivi des présences",
  },
  {
    key: "notes",
    label: "Notes",
    icon: "📝",
    description: "Gestion des notes",
  },
  {
    key: "bulletins",
    label: "Bulletins",
    icon: "📄",
    description: "Gestion des bulletins",
  },
  {
    key: "frais-scolaires",
    label: "Frais scolaires",
    icon: "💰",
    description: "Configuration des frais",
  },
  {
    key: "paiements-scolaires",
    label: "Paiements scolaires",
    icon: "💳",
    description: "Paiements des élèves",
  },
  {
    key: "clients",
    label: "Clients",
    icon: "👥",
    description: "Gestion des clients",
  },
  {
    key: "stock",
    label: "Stock",
    icon: "📦",
    description: "Gestion du stock",
  },
  {
    key: "ventes",
    label: "Ventes",
    icon: "🛒",
    description: "Gestion des ventes",
  },
  {
    key: "factures",
    label: "Factures",
    icon: "🧾",
    description: "Gestion des factures",
  },
  {
    key: "paiements",
    label: "Paiements",
    icon: "💵",
    description: "Gestion des paiements",
  },
  {
    key: "depenses",
    label: "Dépenses",
    icon: "💸",
    description: "Gestion des dépenses",
  },
  {
    key: "rapports",
    label: "Rapports",
    icon: "📈",
    description: "Rapports et analyses",
  },
  {
    key: "journal",
    label: "Journal",
    icon: "📋",
    description: "Journal des activités",
  },
  {
    key: "users",
    label: "Utilisateurs",
    icon: "👤",
    description: "Gestion des utilisateurs",
  },
  {
    key: "roles-permissions",
    label: "Rôles & permissions",
    icon: "🔐",
    description: "Gestion des accès",
  },
  {
    key: "succursales",
    label: "Succursales",
    icon: "🏢",
    description: "Gestion des succursales",
  },
  {
    key: "parametres",
    label: "Paramètres",
    icon: "⚙️",
    description: "Configuration générale",
  },
  {
    key: "documents-scolaires",
    label: "Documents scolaires",
    icon: "📑",
    description: "Documents de l'établissement",
  },
  {
    key: "reservations",
    label: "Réservations",
    icon: "📅",
    description: "Gestion des réservations",
  },
]

// ============================================================
// PERMISSIONS VIDES
// ============================================================

function emptyPermission(): PermissionSet {
  return {
    consulter: false,
    ajouter: false,
    modifier: false,
    supprimer: false,
    valider: false,
  }
}

function createEmptyPermissions(): PermissionsMap {
  const result: PermissionsMap = {}

  MODULES.forEach((module) => {
    result[module.key] = emptyPermission()
  })

  return result
}

// ============================================================
// NORMALISATION DES PERMISSIONS
// ============================================================

function normalizePermissions(
  permissions: unknown,
): PermissionsMap {
  const base = createEmptyPermissions()

  if (!permissions || typeof permissions !== "object") {
    return base
  }

  const source = permissions as Record<string, unknown>

  MODULES.forEach((module) => {
    const value = source[module.key]

    if (value && typeof value === "object") {
      const permission = value as Record<string, unknown>

      base[module.key] = {
        consulter: Boolean(permission.consulter),
        ajouter: Boolean(permission.ajouter),
        modifier: Boolean(permission.modifier),
        supprimer: Boolean(permission.supprimer),
        valider: Boolean(permission.valider),
      }
    }
  })

  return base
}

// ============================================================
// MODÈLES DE RÔLES
// ============================================================

function createAdminPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  MODULES.forEach((module) => {
    permissions[module.key] = {
      consulter: true,
      ajouter: true,
      modifier: true,
      supprimer: true,
      valider: true,
    }
  })

  return permissions
}

function createManagerPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  MODULES.forEach((module) => {
    permissions[module.key] = {
      consulter: true,
      ajouter: true,
      modifier: true,
      supprimer: false,
      valider: true,
    }
  })

  permissions["roles-permissions"] = emptyPermission()

  permissions["users"] = {
    consulter: true,
    ajouter: false,
    modifier: false,
    supprimer: false,
    valider: false,
  }

  return permissions
}

function createTeacherPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  const allowed = [
    "dashboard",
    "eleves",
    "parents",
    "classes",
    "matieres",
    "presences",
    "notes",
    "bulletins",
    "documents-scolaires",
  ]

  allowed.forEach((module) => {
    permissions[module] = {
      consulter: true,
      ajouter: true,
      modifier: true,
      supprimer: false,
      valider:
        module === "notes" ||
        module === "bulletins",
    }
  })

  return permissions
}

function createCashierPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  const allowed = [
    "dashboard",
    "clients",
    "factures",
    "paiements",
    "ventes",
    "depenses",
    "rapports",
  ]

  allowed.forEach((module) => {
    permissions[module] = {
      consulter: true,
      ajouter: true,
      modifier: true,
      supprimer: false,
      valider: module === "paiements",
    }
  })

  permissions["stock"] = {
    consulter: true,
    ajouter: false,
    modifier: false,
    supprimer: false,
    valider: false,
  }

  return permissions
}

function createStockPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  const allowed = [
    "dashboard",
    "clients",
    "stock",
    "ventes",
    "factures",
    "rapports",
  ]

  allowed.forEach((module) => {
    permissions[module] = {
      consulter: true,
      ajouter: true,
      modifier: true,
      supprimer: false,
      valider: true,
    }
  })

  return permissions
}

function createBasicUserPermissions(): PermissionsMap {
  const permissions = createEmptyPermissions()

  permissions.dashboard = {
    consulter: true,
    ajouter: false,
    modifier: false,
    supprimer: false,
    valider: false,
  }

  return permissions
}
function getPresetPermissions(
  code: string,
): PermissionsMap {
  switch (code) {
    case "ADMIN":
      return createAdminPermissions()

    case "GESTIONNAIRE":
      return createManagerPermissions()

    case "ENSEIGNANT":
      return createTeacherPermissions()

    case "CAISSIER":
      return createCashierPermissions()

    case "STOCK":
      return createStockPermissions()

    case "UTILISATEUR":
      return createBasicUserPermissions()

    default:
      return createEmptyPermissions()
  }
}

// ============================================================
// UTILITAIRES
// ============================================================

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

function countPermissions(
  permissions: PermissionsMap,
) {
  let total = 0

  Object.values(permissions).forEach(
    (permission) => {
      if (permission.consulter) total++
      if (permission.ajouter) total++
      if (permission.modifier) total++
      if (permission.supprimer) total++
      if (permission.valider) total++
    },
  )

  return total
}

function hasAnyPermission(
  permission: PermissionSet,
) {
  return (
    permission.consulter ||
    permission.ajouter ||
    permission.modifier ||
    permission.supprimer ||
    permission.valider
  )
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function RolesPermissions({
  establishmentId,
  onBack,
}: RolesPermissionsProps) {
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<
      "tous" | "actifs" | "inactifs"
    >("tous")

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [showPermissions, setShowPermissions] =
    useState(false)

  const [editingRole, setEditingRole] =
    useState<Role | null>(null)

  const [selectedRole, setSelectedRole] =
    useState<Role | null>(null)

  const [saving, setSaving] = useState(false)

  const [deletingId, setDeletingId] =
    useState<string | null>(null)

  const [form, setForm] = useState({
    nom: "",
    code: "",
    description: "",
    actif: true,
  })

  const [formPermissions, setFormPermissions] =
    useState<PermissionsMap>(
      createEmptyPermissions,
    )

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadRoles() {
    if (!establishmentId) return

    setLoading(true)
    setError("")

    const { data, error: supabaseError } =
      await supabase
        .from("roles_permissions")
        .select("*")
        .eq(
          "establishment_id",
          establishmentId,
        )
        .order("nom", {
          ascending: true,
        })

    if (supabaseError) {
      console.error(supabaseError)

      setError(
        "Impossible de charger les rôles. Vérifie que la table roles_permissions existe dans Supabase.",
      )

      setRoles([])
      setLoading(false)
      return
    }

    const normalized: Role[] =
      (data ?? []).map((item) => ({
        id: item.id,
        establishment_id:
          item.establishment_id,
        nom: item.nom,
        code: item.code,
        description:
          item.description ?? null,
        permissions:
          normalizePermissions(
            item.permissions,
          ),
        actif: item.actif !== false,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }))

    setRoles(normalized)
    setLoading(false)
  }

  useEffect(() => {
    void loadRoles()
  }, [establishmentId])

  // ==========================================================
  // RESET
  // ==========================================================

  function resetForm() {
    setForm({
      nom: "",
      code: "",
      description: "",
      actif: true,
    })

    setFormPermissions(
      createEmptyPermissions(),
    )

    setEditingRole(null)
  }

  // ==========================================================
  // NOUVEAU RÔLE
  // ==========================================================

  function openCreate() {
    resetForm()
    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // MODIFIER
  // ==========================================================

  function openEdit(role: Role) {
    setEditingRole(role)

    setForm({
      nom: role.nom,
      code: role.code,
      description:
        role.description ?? "",
      actif: role.actif,
    })

    setFormPermissions(
      normalizePermissions(
        role.permissions,
      ),
    )

    setShowForm(true)
    setError("")
    setSuccess("")
  }

  // ==========================================================
  // APPLIQUER UN MODÈLE
  // ==========================================================

  function applyPreset(code: string) {
    setFormPermissions(
      getPresetPermissions(code),
    )
  }

  // ==========================================================
  // SAUVEGARDE DU RÔLE
  // ==========================================================

  async function saveRole() {
    const nom = form.nom.trim()

    const code = slugify(
      form.code.trim() ||
        form.nom.trim(),
    )

    if (!nom) {
      setError(
        "Le nom du rôle est obligatoire.",
      )
      return
    }

    if (!code) {
      setError(
        "Le code du rôle est obligatoire.",
      )
      return
    }

    setSaving(true)
    setError("")
    setSuccess("")

    const payload = {
      establishment_id: establishmentId,
      nom,
      code,
      description:
        form.description.trim() ||
        null,
      permissions: formPermissions,
      actif: form.actif,
      updated_at:
        new Date().toISOString(),
    }

    if (editingRole) {
      const { error: updateError } =
        await supabase
          .from("roles_permissions")
          .update(payload)
          .eq(
            "id",
            editingRole.id,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        console.error(updateError)

        setError(
          updateError.message.includes(
            "duplicate",
          )
            ? "Ce code de rôle existe déjà."
            : `Erreur lors de la modification : ${updateError.message}`,
        )

        setSaving(false)
        return
      }

      setSuccess(
        "Rôle modifié avec succès.",
      )
    } else {
      const { error: insertError } =
        await supabase
          .from("roles_permissions")
          .insert({
            ...payload,
            created_at:
              new Date().toISOString(),
          })

      if (insertError) {
        console.error(insertError)

        setError(
          insertError.message.includes(
            "duplicate",
          )
            ? "Ce code de rôle existe déjà."
            : `Erreur lors de la création : ${insertError.message}`,
        )

        setSaving(false)
        return
      }

      setSuccess(
        "Rôle créé avec succès.",
      )
    }

    setSaving(false)
    setShowForm(false)
    resetForm()

    await loadRoles()
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function toggleRole(role: Role) {
    setError("")
    setSuccess("")

    const { error: updateError } =
      await supabase
        .from("roles_permissions")
        .update({
          actif: !role.actif,
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", role.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

    if (updateError) {
      console.error(updateError)

      setError(
        `Impossible de modifier le statut : ${updateError.message}`,
      )

      return
    }

    setSuccess(
      role.actif
        ? `Le rôle "${role.nom}" a été désactivé.`
        : `Le rôle "${role.nom}" a été activé.`,
    )

    await loadRoles()
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteRole(role: Role) {
    const confirmation =
      window.confirm(
        `Voulez-vous vraiment supprimer le rôle "${role.nom}" ?\n\nCette action est définitive.`,
      )

    if (!confirmation) return

    setDeletingId(role.id)
    setError("")
    setSuccess("")

    const { error: deleteError } =
      await supabase
        .from("roles_permissions")
        .delete()
        .eq("id", role.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

    if (deleteError) {
      console.error(deleteError)

      setError(
        `Impossible de supprimer le rôle : ${deleteError.message}`,
      )

      setDeletingId(null)
      return
    }

    setSuccess(
      `Le rôle "${role.nom}" a été supprimé.`,
    )

    setDeletingId(null)

    await loadRoles()
  }
      // ==========================================================
  // PERMISSIONS
  // ==========================================================

  function openPermissions(role: Role) {
    setSelectedRole({
      ...role,
      permissions:
        normalizePermissions(
          role.permissions,
        ),
    })

    setShowPermissions(true)
    setError("")
  }

  function closePermissions() {
    const isTemporary = selectedRole?.id === "temporary"

    setShowPermissions(false)
    setSelectedRole(null)

    // Revenir au formulaire sans perdre les données du nouveau rôle.
    if (isTemporary) {
      setShowForm(true)
    }
  }

  function updatePermission(
    moduleKey: string,
    permissionKey: keyof PermissionSet,
    value: boolean,
  ) {
    setSelectedRole((previous) => {
      if (!previous) return previous

      return {
        ...previous,
        permissions: {
          ...previous.permissions,
          [moduleKey]: {
            ...(previous.permissions[moduleKey] || emptyPermission()),
            [permissionKey]: value,
          },
        },
      }
    })
  }

  // ==========================================================
  // PERMISSION PAR COLONNE
  // ==========================================================

  function togglePermissionColumn(
    permissionKey: keyof PermissionSet,
    value: boolean,
  ) {
    setSelectedRole((previous) => {
      if (!previous) return previous

      const updated = {
        ...previous.permissions,
      }

      MODULES.forEach((module) => {
        updated[module.key] = {
          ...(updated[module.key] || emptyPermission()),
          [permissionKey]: value,
        }
      })

      return {
        ...previous,
        permissions: updated,
      }
    })
  }

  // ==========================================================
  // SAUVEGARDE DES PERMISSIONS
  // ==========================================================

  async function savePermissions() {
    if (!selectedRole) return

    // Nouveau rôle : conserver les permissions dans le formulaire.
    // saveRole() enregistrera ensuite le rôle et ses permissions ensemble.
    if (selectedRole.id === "temporary") {
      setFormPermissions(
        normalizePermissions(selectedRole.permissions),
      )
      setShowPermissions(false)
      setSelectedRole(null)
      setShowForm(true)
      setError("")
      setSuccess("Permissions configurées. Elles seront enregistrées avec le nouveau rôle.")
      return
    }

    setSaving(true)
    setError("")
    setSuccess("")

    const { error: updateError } =
      await supabase
        .from("roles_permissions")
        .update({
          permissions:
            selectedRole.permissions,
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          selectedRole.id,
        )
        .eq(
          "establishment_id",
          establishmentId,
        )

    if (updateError) {
      console.error(updateError)

      setError(
        `Impossible d'enregistrer les permissions : ${updateError.message}`,
      )

      setSaving(false)
      return
    }

    setSuccess(
      `Les permissions du rôle "${selectedRole.nom}" ont été enregistrées.`,
    )

    setSaving(false)
    setShowPermissions(false)
    setSelectedRole(null)

    await loadRoles()
  }

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredRoles = useMemo(() => {
    const normalizedSearch =
      search.trim().toLowerCase()

    return roles.filter((role) => {
      const matchesSearch =
        !normalizedSearch ||
        role.nom
          .toLowerCase()
          .includes(normalizedSearch) ||
        role.code
          .toLowerCase()
          .includes(normalizedSearch) ||
        (role.description ?? "")
          .toLowerCase()
          .includes(normalizedSearch)

      const matchesStatus =
        statusFilter === "tous" ||
        (statusFilter === "actifs" &&
          role.actif) ||
        (statusFilter === "inactifs" &&
          !role.actif)

      return (
        matchesSearch &&
        matchesStatus
      )
    })
  }, [
    roles,
    search,
    statusFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = roles.length

    const actifs = roles.filter(
      (role) => role.actif,
    ).length

    const inactifs = roles.filter(
      (role) => !role.actif,
    ).length

    const permissions =
      roles.reduce(
        (
          totalPermissions,
          role,
        ) =>
          totalPermissions +
          countPermissions(
            role.permissions,
          ),
        0,
      )

    return {
      total,
      actifs,
      inactifs,
      permissions,
    }
  }, [roles])

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ======================================================
          EN-TÊTE
      ====================================================== */}

      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <div style={styles.breadcrumb}>
              Administration / Rôles & permissions
            </div>

            <h1 style={styles.title}>
              🔐 Rôles & permissions
            </h1>

            <p style={styles.subtitle}>
              Contrôlez précisément les accès
              des utilisateurs de votre
              établissement.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          style={styles.primaryButton}
        >
          ＋ Nouveau rôle
        </button>
      </div>
            {/* ======================================================
          MESSAGES
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span>⚠️</span>

          <span>{error}</span>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            style={
              styles.closeMessage
            }
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          <span>✅</span>

          <span>{success}</span>

          <button
            type="button"
            onClick={() =>
              setSuccess("")
            }
            style={
              styles.closeMessage
            }
          >
            ×
          </button>
        </div>
      )}

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>
        <StatCard
          icon="🔐"
          title="Rôles"
          value={String(stats.total)}
          description="Rôles configurés"
        />

        <StatCard
          icon="🟢"
          title="Actifs"
          value={String(stats.actifs)}
          description="Rôles disponibles"
        />

        <StatCard
          icon="⚪"
          title="Inactifs"
          value={String(stats.inactifs)}
          description="Rôles désactivés"
        />

        <StatCard
          icon="🛡️"
          title="Permissions"
          value={String(
            stats.permissions,
          )}
          description="Droits configurés"
        />
      </div>

      {/* ======================================================
          BARRE DE RECHERCHE
      ====================================================== */}

      <div style={styles.toolbar}>
        <div
          style={
            styles.searchWrapper
          }
        >
          <span
            style={
              styles.searchIcon
            }
          >
            🔎
          </span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher un rôle, un code..."
            style={
              styles.searchInput
            }
          />

          {search && (
            <button
              type="button"
              onClick={() =>
                setSearch("")
              }
              style={
                styles.clearSearch
              }
            >
              ×
            </button>
          )}
        </div>

        <div
          style={styles.filterGroup}
        >
          <button
            type="button"
            onClick={() =>
              setStatusFilter("tous")
            }
            style={{
              ...styles.filterButton,
              ...(statusFilter ===
              "tous"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            Tous
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter("actifs")
            }
            style={{
              ...styles.filterButton,
              ...(statusFilter ===
              "actifs"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            🟢 Actifs
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter(
                "inactifs",
              )
            }
            style={{
              ...styles.filterButton,
              ...(statusFilter ===
              "inactifs"
                ? styles.filterButtonActive
                : {}),
            }}
          >
            ⚪ Inactifs
          </button>
        </div>
      </div>

      {/* ======================================================
          INFORMATION
      ====================================================== */}

      <div style={styles.infoBanner}>
        <div style={styles.infoIcon}>
          💡
        </div>

        <div>
          <strong
            style={styles.infoTitle}
          >
            Comment fonctionnent les
            permissions ?
          </strong>

          <p style={styles.infoText}>
            Chaque rôle peut recevoir
            des droits différents pour
            chaque module : consulter,
            ajouter, modifier,
            supprimer et valider.
          </p>
        </div>
      </div>

      {/* ======================================================
          LISTE
      ====================================================== */}

      {loading ? (
        <div
          style={styles.loadingCard}
        >
          <div
            style={styles.spinner}
          >
            ⏳
          </div>

          <h3
            style={
              styles.loadingTitle
            }
          >
            Chargement des rôles...
          </h3>

          <p
            style={
              styles.loadingText
            }
          >
            Récupération des rôles et
            permissions.
          </p>
        </div>
      ) : filteredRoles.length ===
        0 ? (
        <div style={styles.emptyCard}>
          <div
            style={styles.emptyIcon}
          >
            🔐
          </div>

          <h2
            style={
              styles.emptyTitle
            }
          >
            Aucun rôle trouvé
          </h2>

          <p
            style={styles.emptyText}
          >
            {roles.length === 0
              ? "Commencez par créer votre premier rôle."
              : "Aucun rôle ne correspond à votre recherche."}
          </p>

          {roles.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              style={
                styles.primaryButton
              }
            >
              ＋ Créer le premier rôle
            </button>
          )}
        </div>
      ) : (
        <div
          style={styles.rolesGrid}
        >
          {filteredRoles.map(
            (role) => {
              const permissionCount =
                countPermissions(
                  role.permissions,
                )

              return (
                <div
                  key={role.id}
                  style={
                    styles.roleCard
                  }
                >
                  <div
                    style={styles.roleTop}
                  >
                    <div
                      style={
                        styles.roleIcon
                      }
                    >
                      🔐
                    </div>

                    <div
                      style={
                        styles.roleIdentity
                      }
                    >
                      <div
                        style={
                          styles.roleNameRow
                        }
                      >
                        <h3
                          style={
                            styles.roleName
                          }
                        >
                          {role.nom}
                        </h3>

                        <span
                          style={{
                            ...styles.statusBadge,
                            ...(role.actif
                              ? styles.statusActive
                              : styles.statusInactive),
                          }}
                        >
                          {role.actif
                            ? "Actif"
                            : "Inactif"}
                        </span>
                      </div>

                      <div
                        style={
                          styles.roleCode
                        }
                      >
                        {role.code}
                      </div>
                    </div>
                  </div>

                  <p
                    style={
                      styles.roleDescription
                    }
                  >
                    {role.description ||
                      "Aucune description pour ce rôle."}
                  </p>

                  <div
                    style={
                      styles.permissionSummary
                    }
                  >
                    <div>
                      <strong
                        style={
                          styles.permissionNumber
                        }
                      >
                        {
                          permissionCount
                        }
                      </strong>

                      <span
                        style={
                          styles.permissionLabel
                        }
                      >
                        droits actifs
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        openPermissions(
                          role,
                        )
                      }
                      style={
                        styles.permissionButton
                      }
                    >
                      🔐 Permissions
                    </button>
                  </div>

                  <div
                    style={
                      styles.roleActions
                    }
                  >
                    <button
                      type="button"
                      onClick={() =>
                        openEdit(role)
                      }
                      style={
                        styles.secondaryButton
                      }
                    >
                      ✏️ Modifier
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        toggleRole(
                          role,
                        )
                      }
                      style={
                        styles.secondaryButton
                      }
                    >
                      {role.actif
                        ? "⏸️ Désactiver"
                        : "▶️ Activer"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        deleteRole(
                          role,
                        )
                      }
                      disabled={
                        deletingId ===
                        role.id
                      }
                      style={
                        styles.dangerButton
                      }
                    >
                      {deletingId ===
                      role.id
                        ? "..."
                        : "🗑️"}
                    </button>
                  </div>
                </div>
              )
            },
          )}
        </div>
      )}

      {/* ======================================================
          MODAL CRÉATION / MODIFICATION
      ====================================================== */}

      {showForm && (
        <div
          style={
            styles.modalOverlay
          }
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
                  ADMINISTRATION
                </div>

                <h2
                  style={
                    styles.modalTitle
                  }
                >
                  {editingRole
                    ? "Modifier le rôle"
                    : "Nouveau rôle"}
                </h2>

                <p
                  style={
                    styles.modalSubtitle
                  }
                >
                  Configurez l'identité et
                  les droits du rôle.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  resetForm()
                }}
                style={
                  styles.modalClose
                }
              >
                ×
              </button>
            </div>

            <div
              style={styles.modalBody}
            >
              <div
                style={styles.formGrid}
              >
                <div
                  style={styles.field}
                >
                  <label
                    style={styles.label}
                  >
                    Nom du rôle *
                  </label>

                  <input
                    value={form.nom}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        nom: event.target
                          .value,
                      })
                    }
                    placeholder="Ex. Gestionnaire"
                    style={styles.input}
                  />
                </div>

                <div
                  style={styles.field}
                >
                  <label
                    style={styles.label}
                  >
                    Code du rôle *
                  </label>

                  <input
                    value={form.code}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        code: event.target
                          .value,
                      })
                    }
                    placeholder="Ex. GESTIONNAIRE"
                    style={styles.input}
                  />

                  <small
                    style={
                      styles.helpText
                    }
                  >
                    Le code sera normalisé
                    automatiquement lors de
                    l'enregistrement.
                  </small>
                </div>
              </div>

              <div
                style={styles.field}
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
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description:
                        event.target.value,
                    })
                  }
                  placeholder="Décrivez le rôle..."
                  rows={4}
                  style={
                    styles.textarea
                  }
                />
              </div>

              <div
                style={styles.field}
              >
                <label
                  style={styles.label}
                >
                  Modèle de permissions
                </label>

                <div
                  style={
                    styles.presetsGrid
                  }
                >
                  <PresetButton
                    icon="👑"
                    title="Administrateur"
                    description="Tous les droits"
                    onClick={() =>
                      applyPreset(
                        "ADMIN",
                      )
                    }
                  />

                  <PresetButton
                    icon="🧑‍💼"
                    title="Gestionnaire"
                    description="Gestion générale"
                    onClick={() =>
                      applyPreset(
                        "GESTIONNAIRE",
                      )
                    }
                  />

                  <PresetButton
                    icon="👨‍🏫"
                    title="Enseignant"
                    description="Gestion pédagogique"
                    onClick={() =>
                      applyPreset(
                        "ENSEIGNANT",
                      )
                    }
                  />

                  <PresetButton
                    icon="💵"
                    title="Caissier"
                    description="Gestion financière"
                    onClick={() =>
                      applyPreset(
                        "CAISSIER",
                      )
                    }
                  />

                  <PresetButton
                    icon="📦"
                    title="Responsable stock"
                    description="Stock et ventes"
                    onClick={() =>
                      applyPreset(
                        "STOCK",
                      )
                    }
                  />

                  <PresetButton
                    icon="👤"
                    title="Utilisateur"
                    description="Accès limité"
                    onClick={() =>
                      applyPreset(
                        "UTILISATEUR",
                      )
                    }
                  />
                </div>
              </div>
                            <div
                style={
                  styles.permissionPreview
                }
              >
                <div>
                  <strong>
                    Permissions
                    configurées
                  </strong>

                  <p
                    style={
                      styles.previewText
                    }
                  >
                    {countPermissions(
                      formPermissions,
                    )}{" "}
                    droits actifs sur{" "}
                    {MODULES.length * 5}.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const temporaryRole: Role =
                      {
                        id: "temporary",
                        establishment_id:
                          establishmentId,
                        nom:
                          form.nom ||
                          "Nouveau rôle",
                        code:
                          form.code ||
                          "NOUVEAU_ROLE",
                        description:
                          form.description ||
                          null,
                        permissions:
                          formPermissions,
                        actif:
                          form.actif,
                      }

                    setSelectedRole(
                      temporaryRole,
                    )

                    setShowForm(false)
                    setShowPermissions(
                      true,
                    )
                  }}
                  style={
                    styles.permissionButton
                  }
                >
                  🔐 Configurer
                </button>
              </div>

              <label
                style={
                  styles.checkboxRow
                }
              >
                <input
                  type="checkbox"
                  checked={form.actif}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      actif:
                        event.target
                          .checked,
                    })
                  }
                  style={
                    styles.checkbox
                  }
                />

                <span>
                  Rôle actif et disponible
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
                onClick={() => {
                  setShowForm(false)
                  resetForm()
                }}
                style={
                  styles.cancelButton
                }
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={saveRole}
                disabled={saving}
                style={
                  styles.primaryButton
                }
              >
                {saving
                  ? "Enregistrement..."
                  : editingRole
                    ? "💾 Enregistrer"
                    : "＋ Créer le rôle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================
          MODAL PERMISSIONS
      ====================================================== */}

      {showPermissions &&
        selectedRole && (
          <div
            style={
              styles.modalOverlay
            }
          >
            <div
              style={{
                ...styles.modal,
                ...styles.permissionsModal,
              }}
            >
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
                    PERMISSIONS
                  </div>

                  <h2
                    style={
                      styles.modalTitle
                    }
                  >
                    {selectedRole.nom}
                  </h2>

                  <p
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {selectedRole.code} —{" "}
                    {countPermissions(
                      selectedRole.permissions,
                    )}{" "}
                    droits actifs
                  </p>
                </div>

                <button
                  type="button"
                  onClick={
                    closePermissions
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
                  styles.permissionsBody
                }
              >
                <div
                  style={
                    styles.permissionsTopActions
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRole({
                        ...selectedRole,
                        permissions:
                          createAdminPermissions(),
                      })
                    }
                    style={
                      styles.smallAction
                    }
                  >
                    ✓ Tout autoriser
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRole({
                        ...selectedRole,
                        permissions:
                          createEmptyPermissions(),
                      })
                    }
                    style={
                      styles.smallAction
                    }
                  >
                    ✕ Tout retirer
                  </button>
                </div>

                <div
                  style={
                    styles.permissionsTableWrapper
                  }
                >
                  <table
                    style={
                      styles.permissionsTable
                    }
                  >
                    <thead>
                      <tr>
                        <th
                          style={{
                            ...styles.tableHead,
                            ...styles.moduleHead,
                          }}
                        >
                          Module
                        </th>

                        {(
                          [
                            "consulter",
                            "ajouter",
                            "modifier",
                            "supprimer",
                            "valider",
                          ] as Array<
                            keyof PermissionSet
                          >
                        ).map(
                          (
                            permission,
                          ) => (
                            <th
                              key={
                                permission
                              }
                              style={
                                styles.tableHead
                              }
                            >
                              <div
                                style={
                                  styles.columnHead
                                }
                              >
                                <span>
                                  {permission ===
                                  "consulter"
                                    ? "👁️"
                                    : permission ===
                                        "ajouter"
                                      ? "＋"
                                      : permission ===
                                          "modifier"
                                        ? "✏️"
                                        : permission ===
                                            "supprimer"
                                          ? "🗑️"
                                          : "✓"}
                                </span>

                                <span>
                                  {permission
                                    .charAt(
                                      0,
                                    )
                                    .toUpperCase() +
                                    permission.slice(
                                      1,
                                    )}
                                </span>
                              </div>

                              <input
                                type="checkbox"
                                checked={MODULES.every(
                                  (
                                    module,
                                  ) =>
                                    selectedRole
                                      .permissions[
                                      module
                                        .key
                                    ]?.[
                                      permission
                                    ],
                                )}
                                onChange={(
                                  event,
                                ) =>
                                  togglePermissionColumn(
                                    permission,
                                    event
                                      .target
                                      .checked,
                                  )
                                }
                                style={
                                  styles.checkbox
                                }
                                title={`Tout ${permission}`}
                              />
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>

                    <tbody>
                      {MODULES.map(
                        (module) => {
                          const permission =
                            selectedRole
                              .permissions[
                              module.key
                            ] ||
                            emptyPermission()

                          const allEnabled =
                            hasAnyPermission(
                              permission,
                            ) &&
                            permission.consulter &&
                            permission.ajouter &&
                            permission.modifier &&
                            permission.supprimer &&
                            permission.valider

                          return (
                            <tr
                              key={
                                module.key
                              }
                            >
                              <td
                                style={{
                                  ...styles.tableCell,
                                  ...styles.moduleCell,
                                }}
                              >
                                <div
                                  style={
                                    styles.moduleCellContent
                                  }
                                >
                                  <span
                                    style={
                                      styles.moduleIcon
                                    }
                                  >
                                    {
                                      module.icon
                                    }
                                  </span>

                                  <div>
                                    <strong>
                                      {
                                        module.label
                                      }
                                    </strong>

                                    <small
                                      style={
                                        styles.moduleDescription
                                      }
                                    >
                                      {
                                        module.description
                                      }
                                    </small>
                                  </div>
                                </div>
                              </td>
                                                            {(
                                [
                                  "consulter",
                                  "ajouter",
                                  "modifier",
                                  "supprimer",
                                  "valider",
                                ] as Array<
                                  keyof PermissionSet
                                >
                              ).map(
                                (
                                  permissionKey,
                                ) => (
                                  <td
                                    key={
                                      permissionKey
                                    }
                                    style={
                                      styles.tableCell
                                    }
                                  >
                                    <input
                                      type="checkbox"
                                      checked={
                                        permission[
                                          permissionKey
                                        ]
                                      }
                                      onChange={(
                                        event,
                                      ) =>
                                        updatePermission(
                                          module.key,
                                          permissionKey,
                                          event
                                            .target
                                            .checked,
                                        )
                                      }
                                      style={
                                        styles.largeCheckbox
                                      }
                                    />
                                  </td>
                                ),
                              )}

                              <td
                                style={{
                                  ...styles.tableCell,
                                  display:
                                    "none",
                                }}
                              >
                                {allEnabled}
                              </td>
                            </tr>
                          )
                        },
                      )}
                    </tbody>
                  </table>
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
                    closePermissions
                  }
                  style={
                    styles.cancelButton
                  }
                >
                  Annuler
                </button>

                <button
                  type="button"
                  onClick={
                    savePermissions
                  }
                  disabled={saving}
                  style={
                    styles.primaryButton
                  }
                >
                  {saving
                    ? "Enregistrement..."
                    : "💾 Enregistrer les permissions"}
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon,
  title,
  value,
  description,
}: {
  icon: string
  title: string
  value: string
  description: string
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        {icon}
      </div>

      <div
        style={styles.statContent}
      >
        <span
          style={styles.statTitle}
        >
          {title}
        </span>

        <strong
          style={styles.statValue}
        >
          {value}
        </strong>

        <span
          style={
            styles.statDescription
          }
        >
          {description}
        </span>
      </div>
    </div>
  )
}

// ============================================================
// PRESET BUTTON
// ============================================================

function PresetButton({
  icon,
  title,
  description,
  onClick,
}: {
  icon: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={styles.presetButton}
    >
      <span
        style={styles.presetIcon}
      >
        {icon}
      </span>

      <span
        style={styles.presetContent}
      >
        <strong>{title}</strong>

        <small>
          {description}
        </small>
      </span>
    </button>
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
    padding: "28px",
    background:
      "linear-gradient(180deg, #f7f9fc 0%, #eef2f7 100%)",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "26px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  backButton: {
    border:
      "1px solid #d9e0ea",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "12px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "14px",
    boxShadow:
      "0 2px 8px rgba(15, 23, 42, 0.05)",
  },

  breadcrumb: {
    fontSize: "12px",
    color: "#748096",
    fontWeight: 700,
    marginBottom: "7px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "9px 0 0",
    color: "#69758a",
    fontSize: "14px",
    lineHeight: 1.6,
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #111827, #273449)",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "14px",
    boxShadow:
      "0 8px 18px rgba(17, 24, 39, 0.16)",
  },

  secondaryButton: {
    border:
      "1px solid #dce2eb",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "10px",
    padding: "9px 12px",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "12px",
  },

  dangerButton: {
    border:
      "1px solid #f1c8c8",
    background: "#fff7f7",
    color: "#c53b3b",
    borderRadius: "10px",
    padding: "9px 12px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
    minWidth: "42px",
  },

  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#fff1f1",
    border:
      "1px solid #f4caca",
    color: "#a92f2f",
    borderRadius: "12px",
    padding: "13px 15px",
    marginBottom: "18px",
    fontSize: "13px",
    fontWeight: 600,
  },

  successBox: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#effaf3",
    border:
      "1px solid #c8ecd5",
    color: "#247746",
    borderRadius: "12px",
    padding: "13px 15px",
    marginBottom: "18px",
    fontSize: "13px",
    fontWeight: 600,
  },

  closeMessage: {
    marginLeft: "auto",
    border: "none",
    background: "transparent",
    color: "inherit",
    cursor: "pointer",
    fontSize: "18px",
    lineHeight: 1,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "16px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "13px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f1f4f8",
    fontSize: "21px",
    flexShrink: 0,
  },

  statContent: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  statTitle: {
    fontSize: "12px",
    color: "#7a8597",
    fontWeight: 700,
  },

  statValue: {
    fontSize: "24px",
    color: "#172033",
    lineHeight: 1.1,
  },
    statDescription: {
    fontSize: "11px",
    color: "#8b95a5",
  },

  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "14px",
    flexWrap: "wrap",
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "15px",
    padding: "13px",
    marginBottom: "18px",
  },

  searchWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    flex: "1 1 300px",
    minWidth: "250px",
    border:
      "1px solid #dce3ec",
    background: "#f9fafc",
    borderRadius: "11px",
    padding: "0 11px",
  },

  searchIcon: {
    fontSize: "15px",
  },

  searchInput: {
    flex: 1,
    border: "none",
    outline: "none",
    background: "transparent",
    padding: "11px 4px",
    fontSize: "13px",
    color: "#1f2937",
  },

  clearSearch: {
    border: "none",
    background: "transparent",
    color: "#8791a1",
    cursor: "pointer",
    fontSize: "18px",
  },

  filterGroup: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  filterButton: {
    border:
      "1px solid #dde3eb",
    background: "#ffffff",
    color: "#667085",
    borderRadius: "9px",
    padding: "9px 12px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 700,
  },

  filterButtonActive: {
    background: "#172033",
    color: "#ffffff",
    borderColor: "#172033",
  },

  infoBanner: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#f4f7fb",
    border:
      "1px solid #dce5ef",
    borderRadius: "14px",
    padding: "15px 17px",
    marginBottom: "20px",
  },

  infoIcon: {
    fontSize: "21px",
  },

  infoTitle: {
    display: "block",
    fontSize: "13px",
    marginBottom: "3px",
  },

  infoText: {
    margin: 0,
    color: "#68758a",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  loadingCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "18px",
    padding: "60px 20px",
    textAlign: "center",
  },

  spinner: {
    fontSize: "32px",
    marginBottom: "10px",
  },

  loadingTitle: {
    margin: 0,
    fontSize: "18px",
  },

  loadingText: {
    margin: "8px 0 0",
    color: "#788397",
    fontSize: "13px",
  },

  emptyCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "18px",
    padding: "70px 20px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "48px",
    marginBottom: "10px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "20px",
  },

  emptyText: {
    margin: "8px auto 20px",
    maxWidth: "430px",
    color: "#788397",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  rolesGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(290px, 1fr))",
    gap: "16px",
  },

  roleCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "17px",
    padding: "18px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.045)",
  },

  roleTop: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
  },

  roleIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background: "#f0f3f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0,
  },

  roleIdentity: {
    minWidth: 0,
    flex: 1,
  },

  roleNameRow: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    flexWrap: "wrap",
  },

  roleName: {
    margin: 0,
    fontSize: "16px",
    fontWeight: 800,
  },

  roleCode: {
    marginTop: "3px",
    color: "#8a95a6",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "0.5px",
  },

  statusBadge: {
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "10px",
    fontWeight: 800,
  },

  statusActive: {
    background: "#eaf8ef",
    color: "#267547",
  },

  statusInactive: {
    background: "#f1f3f5",
    color: "#707a89",
  },

  roleDescription: {
    minHeight: "42px",
    margin: "15px 0",
    color: "#6d788a",
    fontSize: "12px",
    lineHeight: 1.55,
  },

  permissionSummary: {
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "10px",
    borderTop:
      "1px solid #edf0f4",
    borderBottom:
      "1px solid #edf0f4",
    padding: "12px 0",
  },

  permissionNumber: {
    fontSize: "18px",
  },

  permissionLabel: {
    marginLeft: "5px",
    color: "#7b8595",
    fontSize: "11px",
  },

  permissionButton: {
    border:
      "1px solid #d9e0e9",
    background: "#f8fafc",
    color: "#1f2a3d",
    borderRadius: "9px",
    padding: "8px 10px",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 800,
  },

  roleActions: {
    display: "flex",
    gap: "7px",
    marginTop: "13px",
    flexWrap: "wrap",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 9999,
  },

  modal: {
    width: "100%",
    maxWidth: "760px",
    maxHeight: "92vh",
    overflow: "hidden",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 70px rgba(15, 23, 42, 0.25)",
    display: "flex",
    flexDirection: "column",
  },

  permissionsModal: {
    maxWidth: "1200px",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent:
      "space-between",
    gap: "20px",
    padding: "21px 23px",
    borderBottom:
      "1px solid #e8ecf1",
  },

  modalEyebrow: {
    fontSize: "10px",
    color: "#8a95a5",
    fontWeight: 900,
    letterSpacing: "1px",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
  },

  modalSubtitle: {
    margin: "5px 0 0",
    color: "#7a8596",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  modalClose: {
    width: "34px",
    height: "34px",
    border:
      "1px solid #e0e5ec",
    background: "#ffffff",
    borderRadius: "10px",
    cursor: "pointer",
    fontSize: "21px",
    color: "#687386",
    flexShrink: 0,
  },

  modalBody: {
    padding: "22px 23px",
    overflowY: "auto",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "16px",
  },

  field: {
    marginBottom: "18px",
  },

  label: {
    display: "block",
    fontSize: "12px",
    fontWeight: 800,
    color: "#344054",
    marginBottom: "7px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #d8dfe8",
    borderRadius: "10px",
    padding: "11px 12px",
    outline: "none",
    fontSize: "13px",
    color: "#1f2937",
    background: "#ffffff",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #d8dfe8",
    borderRadius: "10px",
    padding: "11px 12px",
    outline: "none",
    fontSize: "13px",
    color: "#1f2937",
    background: "#ffffff",
    resize: "vertical",
    fontFamily: "inherit",
  },

  helpText: {
    display: "block",
    marginTop: "5px",
    color: "#8a95a6",
    fontSize: "10px",
    lineHeight: 1.4,
  },

  presetsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "9px",
  },

  presetButton: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    textAlign: "left",
    border:
      "1px solid #dce2ea",
    background: "#fafbfd",
    borderRadius: "11px",
    padding: "11px",
    cursor: "pointer",
  },

  presetIcon: {
    fontSize: "20px",
    width: "28px",
    textAlign: "center",
  },

  presetContent: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },

  permissionPreview: {
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "15px",
    padding: "14px",
    background: "#f7f9fc",
    border:
      "1px solid #e0e6ee",
    borderRadius: "12px",
    marginBottom: "17px",
  },

  previewText: {
    margin: "3px 0 0",
    color: "#7b8595",
    fontSize: "11px",
  },

  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#354052",
    cursor: "pointer",
  },

  checkbox: {
    width: "16px",
    height: "16px",
    cursor: "pointer",
  },

  modalFooter: {
    display: "flex",
    justifyContent:
      "flex-end",
    gap: "9px",
    padding: "15px 23px",
    borderTop:
      "1px solid #e8ecf1",
    background: "#fbfcfd",
  },

  cancelButton: {
    border:
      "1px solid #dce2e9",
    background: "#ffffff",
    color: "#465267",
    borderRadius: "10px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 750,
    fontSize: "12px",
  },

  permissionsBody: {
    padding: "18px",
    overflow: "auto",
  },

  permissionsTopActions: {
    display: "flex",
    justifyContent:
      "flex-end",
    gap: "8px",
    marginBottom: "13px",
    flexWrap: "wrap",
  },

  smallAction: {
    border:
      "1px solid #dce2ea",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 800,
  },

  permissionsTableWrapper: {
    width: "100%",
    overflowX: "auto",
    border:
      "1px solid #e1e6ed",
    borderRadius: "13px",
  },

  permissionsTable: {
    width: "100%",
    minWidth: "850px",
    borderCollapse:
      "collapse",
    fontSize: "12px",
  },

  tableHead: {
    background: "#f5f7fa",
    borderBottom:
      "1px solid #dfe5ec",
    padding: "10px 8px",
    textAlign: "center",
    fontWeight: 800,
    color: "#3c4759",
    verticalAlign: "middle",
  },

  moduleHead: {
    textAlign: "left",
    minWidth: "250px",
  },

  columnHead: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "3px",
    marginBottom: "5px",
  },

  tableCell: {
    borderBottom:
      "1px solid #edf0f3",
    padding: "9px 8px",
    textAlign: "center",
    verticalAlign: "middle",
  },

  moduleCell: {
    textAlign: "left",
  },

  moduleCellContent: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
  },

  moduleIcon: {
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    background: "#f1f4f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "15px",
    flexShrink: 0,
  },

  moduleDescription: {
    display: "block",
    marginTop: "2px",
    color: "#929baa",
    fontSize: "9px",
  },

  largeCheckbox: {
    width: "18px",
    height: "18px",
    cursor: "pointer",
  },
}
