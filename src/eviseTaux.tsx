import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Devise = {
  id: string
  establishment_id: string
  code: string
  nom: string
  symbole: string
  taux_vers_cdf: number
  actif: boolean
  date_taux: string
  created_at?: string
  updated_at?: string
}

type Props = {
  establishmentId: string
  onBack: () => void
}

type FormState = {
  code: string
  nom: string
  symbole: string
  taux: string
  actif: boolean
}

// ============================================================
// CONSTANTES
// ============================================================

const DEVISES_PAR_DEFAUT = [
  {
    code: "CDF",
    nom: "Franc congolais",
    symbole: "FC",
    taux: 1,
  },
  {
    code: "USD",
    nom: "Dollar américain",
    symbole: "$",
    taux: 2307.67,
  },
]

const emptyForm: FormState = {
  code: "",
  nom: "",
  symbole: "",
  taux: "",
  actif: true,
}

// ============================================================
// UTILITAIRES
// ============================================================

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)
}

function formatDate(value: string): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(
      (error as { message?: unknown }).message ?? "Erreur inconnue",
    )
  }

  return "Une erreur inconnue est survenue."
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function DeviseTaux({
  establishmentId,
  onBack,
}: Props) {
  const [devises, setDevises] = useState<Devise[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [form, setForm] = useState<FormState>(emptyForm)

  const [search, setSearch] = useState("")
  const [onlyActive, setOnlyActive] = useState(false)

  const [message, setMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  const loadDevises = useCallback(async () => {
    if (!establishmentId) {
      setDevises([])
      setLoading(false)
      return
    }

    setLoading(true)
    setErrorMessage("")

    try {
      const { data, error } = await supabase
        .from("devises_taux")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("code", {
          ascending: true,
        })

      if (error) {
        throw error
      }

      setDevises((data ?? []) as Devise[])
    } catch (error) {
      console.error("Erreur chargement devises :", error)

      setErrorMessage(
        "Impossible de charger les devises. Vérifie que la table « devises_taux » existe dans Supabase.",
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void loadDevises()
  }, [loadDevises])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const deviseCDF = useMemo(
    () =>
      devises.find(
        (item) => item.code.toUpperCase() === "CDF",
      ),
    [devises],
  )

  const deviseUSD = useMemo(
    () =>
      devises.find(
        (item) => item.code.toUpperCase() === "USD",
      ),
    [devises],
  )

  const activeCount = useMemo(
    () => devises.filter((item) => item.actif).length,
    [devises],
  )

  const filteredDevises = useMemo(() => {
    const term = search.trim().toLowerCase()

    return devises.filter((item) => {
      const matchesSearch =
        !term ||
        item.code.toLowerCase().includes(term) ||
        item.nom.toLowerCase().includes(term) ||
        item.symbole.toLowerCase().includes(term)

      const matchesActive =
        !onlyActive || item.actif

      return matchesSearch && matchesActive
    })
  }, [devises, search, onlyActive])

  // ==========================================================
  // FORMULAIRE
  // ==========================================================

  function openCreateForm() {
    setEditingId(null)
    setForm(emptyForm)
    setShowForm(true)
    setMessage("")
    setErrorMessage("")
  }

  function openEditForm(devise: Devise) {
    setEditingId(devise.id)

    setForm({
      code: devise.code,
      nom: devise.nom,
      symbole: devise.symbole,
      taux: String(devise.taux_vers_cdf),
      actif: devise.actif,
    })

    setShowForm(true)
    setMessage("")
    setErrorMessage("")
  }

  function closeForm() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function updateForm(
    field: keyof FormState,
    value: string | boolean,
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // ==========================================================
  // ENREGISTRER
  // ==========================================================

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage("")
    setErrorMessage("")

    const code = form.code.trim().toUpperCase()
    const nom = form.nom.trim()
    const symbole = form.symbole.trim()

    const taux = Number(
      form.taux.replace(",", "."),
    )

    if (!code) {
      setErrorMessage("Veuillez saisir le code de la devise.")
      return
    }

    if (!nom) {
      setErrorMessage("Veuillez saisir le nom de la devise.")
      return
    }

    if (!symbole) {
      setErrorMessage("Veuillez saisir le symbole.")
      return
    }

    if (!Number.isFinite(taux) || taux <= 0) {
      setErrorMessage(
        "Le taux doit être un nombre supérieur à zéro.",
      )
      return
    }

    if (
      devises.some(
        (item) =>
          item.code.toUpperCase() === code &&
          item.id !== editingId,
      )
    ) {
      setErrorMessage(
        `La devise ${code} existe déjà.`,
      )
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        code,
        nom,
        symbole,
        taux_vers_cdf: taux,
        actif: form.actif,
        date_taux: new Date().toISOString(),
      }

      if (editingId) {
        const { error } = await supabase
          .from("devises_taux")
          .update(payload)
          .eq("id", editingId)
          .eq(
            "establishment_id",
            establishmentId,
          )

        if (error) {
          throw error
        }

        setMessage(
          `La devise ${code} a été modifiée avec succès.`,
        )
      } else {
        const { error } = await supabase
          .from("devises_taux")
          .insert(payload)

        if (error) {
          throw error
        }

        setMessage(
          `La devise ${code} a été ajoutée avec succès.`,
        )
      }

      closeForm()
      await loadDevises()
    } catch (error) {
      console.error("Erreur enregistrement :", error)

      setErrorMessage(
        `Impossible d'enregistrer la devise : ${getErrorMessage(
          error,
        )}`,
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================================

  async function toggleActive(devise: Devise) {
    setMessage("")
    setErrorMessage("")

    try {
      const { error } = await supabase
        .from("devises_taux")
        .update({
          actif: !devise.actif,
          updated_at: new Date().toISOString(),
        })
        .eq("id", devise.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (error) {
        throw error
      }

      setMessage(
        `${devise.code} est maintenant ${
          !devise.actif ? "active" : "inactive"
        }.`,
      )

      await loadDevises()
    } catch (error) {
      console.error(
        "Erreur activation devise :",
        error,
      )

      setErrorMessage(
        `Impossible de modifier l'état de la devise : ${getErrorMessage(
          error,
        )}`,
      )
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteDevise(devise: Devise) {
    setMessage("")
    setErrorMessage("")

    if (
      devise.code.toUpperCase() === "CDF" ||
      devise.code.toUpperCase() === "USD"
    ) {
      setErrorMessage(
        "Les devises principales CDF et USD ne peuvent pas être supprimées. Vous pouvez les désactiver.",
      )
      return
    }

    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer la devise ${devise.code} ?`,
    )

    if (!confirmed) {
      return
    }

    try {
      const { error } = await supabase
        .from("devises_taux")
        .delete()
        .eq("id", devise.id)
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (error) {
        throw error
      }

      setMessage(
        `La devise ${devise.code} a été supprimée.`,
      )

      await loadDevises()
    } catch (error) {
      console.error("Erreur suppression :", error)

      setErrorMessage(
        `Impossible de supprimer la devise : ${getErrorMessage(
          error,
        )}`,
      )
    }
  }

  // ==========================================================
  // INITIALISATION CDF / USD
  // ==========================================================

  async function initializeDefaultCurrencies() {
    setMessage("")
    setErrorMessage("")
    setSaving(true)

    try {
      const missing = DEVISES_PAR_DEFAUT.filter(
        (defaultDevise) =>
          !devises.some(
            (item) =>
              item.code.toUpperCase() ===
              defaultDevise.code,
          ),
      )

      if (missing.length === 0) {
        setMessage(
          "Les devises CDF et USD existent déjà.",
        )
        return
      }

      const rows = missing.map((item) => ({
        establishment_id: establishmentId,
        code: item.code,
        nom: item.nom,
        symbole: item.symbole,
        taux_vers_cdf: item.taux,
        actif: true,
        date_taux: new Date().toISOString(),
      }))

      const { error } = await supabase
        .from("devises_taux")
        .insert(rows)

      if (error) {
        throw error
      }

      setMessage(
        "Les devises principales ont été initialisées.",
      )

      await loadDevises()
    } catch (error) {
      console.error(
        "Erreur initialisation :",
        error,
      )

      setErrorMessage(
        `Impossible d'initialiser les devises : ${getErrorMessage(
          error,
        )}`,
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printPage() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* =====================================================
          EN-TÊTE
      ===================================================== */}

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
              JM GESTION
            </div>

            <h1 style={styles.title}>
              💱 Devise & taux
            </h1>

            <p style={styles.subtitle}>
              Gestion des devises et des taux de
              change de l'établissement
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={printPage}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            style={styles.primaryButton}
          >
            ＋ Nouvelle devise
          </button>
        </div>
      </header>

      {/* =====================================================
          MESSAGES
      ===================================================== */}

      {message && (
        <div style={styles.successMessage}>
          <span>✓</span>
          <span>{message}</span>
        </div>
      )}

      {errorMessage && (
        <div style={styles.errorMessage}>
          <span>⚠️</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* =====================================================
          CARTES PRINCIPALES
      ===================================================== */}

      <section style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>💱</div>

          <div>
            <div style={styles.statLabel}>
              Devises configurées
            </div>

            <div style={styles.statValue}>
              {devises.length}
            </div>

            <div style={styles.statHint}>
              {activeCount} active
              {activeCount > 1 ? "s" : ""}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.currencyIcon}>
            FC
          </div>

          <div>
            <div style={styles.statLabel}>
              Devise principale
            </div>

            <div style={styles.statValueSmall}>
              CDF
            </div>

            <div style={styles.statHint}>
              Franc congolais
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.currencyIconDollar}>
            $
          </div>

          <div>
            <div style={styles.statLabel}>
              Taux USD → CDF
            </div>

            <div style={styles.statValueSmall}>
              {deviseUSD
                ? formatNumber(
                    deviseUSD.taux_vers_cdf,
                  )
                : "Non configuré"}
            </div>

            <div style={styles.statHint}>
              {deviseUSD
                ? `1 USD = ${formatNumber(
                    deviseUSD.taux_vers_cdf,
                  )} CDF`
                : "Ajoutez le taux USD"}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          AVERTISSEMENT
      ===================================================== */}

      <div style={styles.infoBox}>
        <div style={styles.infoIcon}>ℹ️</div>

        <div>
          <strong>
            Gestion financière recommandée
          </strong>

          <p style={styles.infoText}>
            Les montants en CDF et en USD sont
            conservés séparément. Le taux de change
            sert uniquement lorsque vous souhaitez
            effectuer une conversion.
          </p>
        </div>
      </div>

      {/* =====================================================
          BARRE OUTILS
      ===================================================== */}

      <section style={styles.toolbar}>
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
            placeholder="Rechercher une devise..."
            style={styles.searchInput}
          />
        </div>

        <label style={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={onlyActive}
            onChange={(event) =>
              setOnlyActive(event.target.checked)
            }
          />

          <span>
            Afficher uniquement les devises actives
          </span>
        </label>

        <button
          type="button"
          onClick={initializeDefaultCurrencies}
          disabled={saving}
          style={styles.outlineButton}
        >
          ⚙️ Initialiser CDF / USD
        </button>
      </section>

      {/* =====================================================
          TABLEAU
      ===================================================== */}

      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.cardTitle}>
              Liste des devises
            </h2>

            <p style={styles.cardSubtitle}>
              {filteredDevises.length} devise
              {filteredDevises.length !== 1
                ? "s"
                : ""} affichée
              {filteredDevises.length !== 1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner}>⟳</div>
            <p>Chargement des devises...</p>
          </div>
        ) : filteredDevises.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              💱
            </div>

            <h3 style={styles.emptyTitle}>
              Aucune devise configurée
            </h3>

            <p style={styles.emptyText}>
              Commencez par initialiser CDF et USD
              ou ajoutez une nouvelle devise.
            </p>

            <button
              type="button"
              onClick={initializeDefaultCurrencies}
              style={styles.primaryButton}
            >
              ⚙️ Initialiser CDF / USD
            </button>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Devise
                  </th>

                  <th style={styles.th}>
                    Code
                  </th>

                  <th style={styles.th}>
                    Symbole
                  </th>

                  <th style={styles.th}>
                    Taux vers CDF
                  </th>

                  <th style={styles.th}>
                    Date du taux
                  </th>

                  <th style={styles.th}>
                    État
                  </th>

                  <th style={styles.th}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredDevises.map((devise) => (
                  <tr key={devise.id}>
                    <td style={styles.td}>
                      <div style={styles.currencyCell}>
                        <div
                          style={
                            styles.currencyCircle
                          }
                        >
                          {devise.symbole}
                        </div>

                        <div>
                          <strong>
                            {devise.nom}
                          </strong>

                          {devise.code ===
                            "CDF" && (
                            <div
                              style={
                                styles.smallBadge
                              }
                            >
                              Devise principale
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {devise.code}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      <span
                        style={styles.symbolBadge}
                      >
                        {devise.symbole}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {formatNumber(
                          devise.taux_vers_cdf,
                        )}
                      </strong>

                      <span
                        style={styles.tauxSuffix}
                      >
                        {" "}
                        CDF
                      </span>
                    </td>

                    <td style={styles.td}>
                      {formatDate(
                        devise.date_taux,
                      )}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={
                          devise.actif
                            ? styles.activeBadge
                            : styles.inactiveBadge
                        }
                      >
                        {devise.actif
                          ? "● Active"
                          : "○ Inactive"}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div
                        style={
                          styles.actionButtons
                        }
                      >
                        <button
                          type="button"
                          onClick={() =>
                            openEditForm(devise)
                          }
                          style={
                            styles.editButton
                          }
                        >
                          ✏️
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            toggleActive(devise)
                          }
                          style={
                            styles.toggleButton
                          }
                        >
                          {devise.actif
                            ? "Désactiver"
                            : "Activer"}
                        </button>

                        {devise.code !==
                          "CDF" &&
                          devise.code !==
                            "USD" && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteDevise(
                                  devise,
                                )
                              }
                              style={
                                styles.deleteButton
                              }
                            >
                              🗑️
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =====================================================
          RÉSUMÉ DES TAUX
      ===================================================== */}

      <section style={styles.bottomGrid}>
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                📊 Résumé des taux
              </h2>

              <p style={styles.cardSubtitle}>
                Taux actuellement enregistrés
              </p>
            </div>
          </div>

          <div style={styles.rateList}>
            {devises
              .filter((item) => item.actif)
              .map((devise) => (
                <div
                  key={devise.id}
                  style={styles.rateRow}
                >
                  <div>
                    <strong>
                      {devise.code}
                    </strong>

                    <span
                      style={styles.rateName}
                    >
                      {devise.nom}
                    </span>
                  </div>

                  <div
                    style={styles.rateValue}
                  >
                    1 {devise.code} ={" "}
                    {formatNumber(
                      devise.taux_vers_cdf,
                    )}{" "}
                    CDF
                  </div>
                </div>
              ))}

            {activeCount === 0 && (
              <div style={styles.noRate}>
                Aucune devise active.
              </div>
            )}
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                🔐 Règle de conversion
              </h2>

              <p style={styles.cardSubtitle}>
                Fonctionnement recommandé
              </p>
            </div>
          </div>

          <div style={styles.ruleBox}>
            <div style={styles.ruleIcon}>
              💵
            </div>

            <div>
              <strong>
                USD → CDF
              </strong>

              <p style={styles.ruleText}>
                Montant USD × taux USD = montant CDF
              </p>
            </div>
          </div>

          <div style={styles.ruleBox}>
            <div style={styles.ruleIcon}>
              💰
            </div>

            <div>
              <strong>
                CDF → USD
              </strong>

              <p style={styles.ruleText}>
                Montant CDF ÷ taux USD = montant USD
              </p>
            </div>
          </div>

          <div style={styles.warningBox}>
            ⚠️ Le système ne doit pas convertir
            automatiquement les recettes ou les
            paiements enregistrés dans une devise.
          </div>
        </div>
      </section>

      {/* =====================================================
          FORMULAIRE MODAL
      ===================================================== */}

      {showForm && (
        <div
          style={styles.modalOverlay}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
            ) {
              closeForm()
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.eyebrow}>
                  JM GESTION
                </div>

                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier la devise"
                    : "Nouvelle devise"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeForm}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={styles.form}
            >
              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>
                    Code devise *
                  </label>

                  <input
                    type="text"
                    value={form.code}
                    maxLength={5}
                    onChange={(event) =>
                      updateForm(
                        "code",
                        event.target.value.toUpperCase(),
                      )
                    }
                    placeholder="Ex. USD"
                    style={styles.input}
                    disabled={
                      editingId !== null &&
                      (form.code === "CDF" ||
                        form.code === "USD")
                    }
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>
                    Symbole *
                  </label>

                  <input
                    type="text"
                    value={form.symbole}
                    maxLength={5}
                    onChange={(event) =>
                      updateForm(
                        "symbole",
                        event.target.value,
                      )
                    }
                    placeholder="Ex. $"
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Nom de la devise *
                </label>

                <input
                  type="text"
                  value={form.nom}
                  onChange={(event) =>
                    updateForm(
                      "nom",
                      event.target.value,
                    )
                  }
                  placeholder="Ex. Dollar américain"
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Taux vers CDF *
                </label>

                <div style={styles.inputWithSuffix}>
                  <input
                    type="number"
                    min="0.000001"
                    step="0.01"
                    value={form.taux}
                    onChange={(event) =>
                      updateForm(
                        "taux",
                        event.target.value,
                      )
                    }
                    placeholder="Ex. 2307.67"
                    style={
                      styles.inputNoBorder
                    }
                  />

                  <span
                    style={styles.inputSuffix}
                  >
                    CDF
                  </span>
                </div>

                <div style={styles.helpText}>
                  Exemple : si 1 USD vaut
                  2307,67 CDF, saisissez
                  2307,67.
                </div>
              </div>

              <label style={styles.switchRow}>
                <input
                  type="checkbox"
                  checked={form.actif}
                  onChange={(event) =>
                    updateForm(
                      "actif",
                      event.target.checked,
                    )
                  }
                />

                <span>
                  <strong>
                    Devise active
                  </strong>

                  <small
                    style={styles.switchHelp}
                  >
                    Cette devise pourra être utilisée
                    dans les opérations financières.
                  </small>
                </span>
              </label>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={styles.primaryButton}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "✓ Enregistrer les modifications"
                      : "✓ Ajouter la devise"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          INFORMATIONS TECHNIQUES
      ===================================================== */}

      <footer style={styles.footer}>
        <span>
          JM GESTION • Gestion professionnelle
        </span>

        <span>
          {deviseCDF
            ? "CDF configuré"
            : "CDF non configuré"}{" "}
          •{" "}
          {deviseUSD
            ? "USD configuré"
            : "USD non configuré"}
        </span>
      </footer>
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
      "linear-gradient(135deg, #f5f7fb 0%, #eef2f7 100%)",
    padding: "24px",
    color: "#172033",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    maxWidth: "1400px",
    margin: "0 auto 22px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "flex-start",
    gap: "16px",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.8px",
    textTransform: "uppercase",
    color: "#667085",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 850,
    color: "#101828",
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#667085",
    fontSize: "14px",
  },

  backButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "10px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #111827, #344054)",
    color: "#ffffff",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 750,
    boxShadow:
      "0 5px 14px rgba(16,24,40,0.14)",
  },

  secondaryButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "10px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 700,
  },

  outlineButton: {
    border: "1px solid #98a2b3",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  successMessage: {
    maxWidth: "1400px",
    margin: "0 auto 16px",
    background: "#ecfdf3",
    border: "1px solid #abefc6",
    color: "#067647",
    borderRadius: "11px",
    padding: "13px 16px",
    display: "flex",
    gap: "10px",
    alignItems: "center",
    fontWeight: 650,
  },

  errorMessage: {
    maxWidth: "1400px",
    margin: "0 auto 16px",
    background: "#fef3f2",
    border: "1px solid #fecdca",
    color: "#b42318",
    borderRadius: "11px",
    padding: "13px 16px",
    display: "flex",
    gap: "10px",
    alignItems: "center",
    fontWeight: 650,
  },

  statsGrid: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "15px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #eaecf0",
    borderRadius: "16px",
    padding: "19px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 3px 12px rgba(16,24,40,0.05)",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "13px",
    background: "#f2f4f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0,
  },

  currencyIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "13px",
    background: "#eef4ff",
    color: "#175cd3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  currencyIconDollar: {
    width: "48px",
    height: "48px",
    borderRadius: "13px",
    background: "#ecfdf3",
    color: "#027a48",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    fontWeight: 850,
    flexShrink: 0,
  },

  statLabel: {
    color: "#667085",
    fontSize: "12px",
    fontWeight: 700,
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "25px",
    fontWeight: 850,
    color: "#101828",
  },

  statValueSmall: {
    fontSize: "19px",
    fontWeight: 850,
    color: "#101828",
  },

  statHint: {
    color: "#667085",
    fontSize: "11px",
    marginTop: "3px",
  },

  infoBox: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    padding: "14px 17px",
    borderRadius: "12px",
    background: "#eff8ff",
    border: "1px solid #b2ddff",
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    color: "#175cd3",
  },

  infoIcon: {
    fontSize: "19px",
  },

  infoText: {
    margin: "4px 0 0",
    color: "#344054",
    fontSize: "13px",
    lineHeight: 1.5,
  },

  toolbar: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    background: "#ffffff",
    border: "1px solid #eaecf0",
    borderRadius: "14px",
    padding: "13px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },

  searchWrapper: {
    flex: "1 1 260px",
    minWidth: "220px",
    position: "relative",
  },

  searchIcon: {
    position: "absolute",
    left: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    color: "#98a2b3",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d0d5dd",
    borderRadius: "9px",
    padding: "10px 12px 10px 36px",
    outline: "none",
    fontSize: "14px",
    color: "#101828",
    background: "#ffffff",
  },

  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#475467",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },

  card: {
    maxWidth: "1400px",
    margin: "0 auto 18px",
    background: "#ffffff",
    border: "1px solid #eaecf0",
    borderRadius: "16px",
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(16,24,40,0.04)",
  },

  cardHeader: {
    padding: "18px 20px",
    borderBottom: "1px solid #eaecf0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },

  cardTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 800,
    color: "#101828",
  },

  cardSubtitle: {
    margin: "4px 0 0",
    color: "#667085",
    fontSize: "12px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "920px",
  },

  th: {
    background: "#f9fafb",
    color: "#667085",
    textAlign: "left",
    padding: "12px 16px",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    borderBottom: "1px solid #eaecf0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px 16px",
    borderBottom: "1px solid #f2f4f7",
    fontSize: "13px",
    color: "#344054",
    verticalAlign: "middle",
  },

  currencyCell: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
  },

  currencyCircle: {
    width: "38px",
    height: "38px",
    borderRadius: "10px",
    background: "#f2f4f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    color: "#344054",
    flexShrink: 0,
  },

  smallBadge: {
    marginTop: "3px",
    color: "#667085",
    fontSize: "10px",
  },

  symbolBadge: {
    display: "inline-flex",
    padding: "4px 8px",
    background: "#f2f4f7",
    borderRadius: "7px",
    fontWeight: 800,
  },

  tauxSuffix: {
    color: "#98a2b3",
    fontSize: "11px",
  },

  activeBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#ecfdf3",
    color: "#067647",
    fontSize: "11px",
    fontWeight: 750,
  },

  inactiveBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#f2f4f7",
    color: "#667085",
    fontSize: "11px",
    fontWeight: 750,
  },

  actionButtons: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flexWrap: "wrap",
  },

  editButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    borderRadius: "7px",
    padding: "7px 9px",
    cursor: "pointer",
  },

  toggleButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#475467",
    borderRadius: "7px",
    padding: "7px 9px",
    cursor: "pointer",
    fontSize: "11px",
    fontWeight: 650,
  },

  deleteButton: {
    border: "1px solid #fecdca",
    background: "#fef3f2",
    color: "#b42318",
    borderRadius: "7px",
    padding: "7px 9px",
    cursor: "pointer",
  },

  loading: {
    minHeight: "260px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#667085",
  },

  spinner: {
    fontSize: "32px",
    animation: "spin 1s linear infinite",
  },

  empty: {
    padding: "55px 20px",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "12px",
  },

  emptyTitle: {
    margin: "0 0 7px",
    fontSize: "18px",
    fontWeight: 800,
  },

  emptyText: {
    maxWidth: "500px",
    margin: "0 auto 18px",
    color: "#667085",
    lineHeight: 1.5,
    fontSize: "13px",
  },

  bottomGrid: {
    maxWidth: "1400px",
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(320px, 1fr))",
    gap: "18px",
  },

  rateList: {
    padding: "8px 20px 20px",
  },

  rateRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    padding: "13px 0",
    borderBottom: "1px solid #f2f4f7",
  },

  rateName: {
    display: "block",
    color: "#667085",
    fontSize: "11px",
    marginTop: "3px",
  },

  rateValue: {
    fontWeight: 800,
    fontSize: "13px",
    color: "#101828",
    textAlign: "right",
  },

  noRate: {
    padding: "25px 0",
    color: "#667085",
    textAlign: "center",
  },

  ruleBox: {
    margin: "14px 20px",
    padding: "13px",
    background: "#f9fafb",
    border: "1px solid #eaecf0",
    borderRadius: "10px",
    display: "flex",
    gap: "11px",
    alignItems: "flex-start",
  },

  ruleIcon: {
    fontSize: "20px",
  },

  ruleText: {
    margin: "4px 0 0",
    color: "#667085",
    fontSize: "12px",
  },

  warningBox: {
    margin: "0 20px 20px",
    padding: "11px 12px",
    background: "#fffaeb",
    border: "1px solid #fedf89",
    color: "#92400e",
    borderRadius: "9px",
    fontSize: "12px",
    lineHeight: 1.5,
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(16,24,40,0.58)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
  },

  modal: {
    width: "100%",
    maxWidth: "570px",
    maxHeight: "calc(100vh - 40px)",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "17px",
    boxShadow:
      "0 25px 70px rgba(16,24,40,0.25)",
  },

  modalHeader: {
    padding: "20px 22px",
    borderBottom: "1px solid #eaecf0",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
    color: "#101828",
  },

  closeButton: {
    width: "34px",
    height: "34px",
    borderRadius: "8px",
    border: "1px solid #eaecf0",
    background: "#ffffff",
    fontSize: "24px",
    lineHeight: 1,
    color: "#667085",
    cursor: "pointer",
  },

  form: {
    padding: "21px 22px 22px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "13px",
  },

  field: {
    marginBottom: "15px",
  },

  label: {
    display: "block",
    marginBottom: "6px",
    fontSize: "12px",
    fontWeight: 750,
    color: "#344054",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d0d5dd",
    borderRadius: "9px",
    outline: "none",
    fontSize: "14px",
    color: "#101828",
    background: "#ffffff",
  },

  inputWithSuffix: {
    display: "flex",
    alignItems: "center",
    border: "1px solid #d0d5dd",
    borderRadius: "9px",
    overflow: "hidden",
  },

  inputNoBorder: {
    flex: 1,
    minWidth: 0,
    border: "none",
    outline: "none",
    padding: "10px 11px",
    fontSize: "14px",
  },

  inputSuffix: {
    padding: "0 12px",
    color: "#667085",
    fontSize: "12px",
    fontWeight: 750,
    background: "#f9fafb",
    alignSelf: "stretch",
    display: "flex",
    alignItems: "center",
  },

  helpText: {
    marginTop: "5px",
    fontSize: "11px",
    color: "#667085",
    lineHeight: 1.4,
  },

  switchRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    padding: "12px",
    border: "1px solid #eaecf0",
    borderRadius: "10px",
    cursor: "pointer",
    marginBottom: "18px",
  },

  switchHelp: {
    display: "block",
    marginTop: "3px",
    color: "#667085",
    fontSize: "11px",
    fontWeight: 400,
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "9px",
    paddingTop: "17px",
    borderTop: "1px solid #eaecf0",
  },

  cancelButton: {
    border: "1px solid #d0d5dd",
    background: "#ffffff",
    color: "#344054",
    borderRadius: "9px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  footer: {
    maxWidth: "1400px",
    margin: "22px auto 0",
    padding: "14px 2px",
    color: "#98a2b3",
    fontSize: "11px",
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
  },
}