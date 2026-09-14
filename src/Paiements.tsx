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

interface PaiementsProps {
  establishmentId: string
  onBack?: () => void
}

interface Eleve {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
  actif?: boolean | null
}

interface Classe {
  id: string
  nom: string
  niveau?: string | null
  section?: string | null
}

interface Frais {
  id: string
  eleve_id: string | null
  classe_id: string | null
  libelle: string
  montant: number
  devise: "CDF" | "USD"
  actif?: boolean | null
}

interface Paiement {
  id: string
  establishment_id: string
  eleve_id: string
  frais_id: string | null
  montant: number
  devise: "CDF" | "USD"
  date_paiement: string
  mode_paiement: string | null
  reference: string | null
  remarque: string | null
  statut: string | null
  created_at?: string
}

interface PaiementForm {
  eleve_id: string
  frais_id: string
  montant: string
  devise: "CDF" | "USD"
  date_paiement: string
  mode_paiement: string
  reference: string
  remarque: string
}

// ============================================================
// CONSTANTES
// ============================================================

const MODES_PAIEMENT = [
  "Espèces",
  "Mobile Money",
  "Virement bancaire",
  "Carte bancaire",
  "Chèque",
  "Autre",
]

const EMPTY_FORM: PaiementForm = {
  eleve_id: "",
  frais_id: "",
  montant: "",
  devise: "CDF",
  date_paiement: new Date().toISOString().slice(0, 10),
  mode_paiement: "Espèces",
  reference: "",
  remarque: "",
}

// ============================================================
// HELPERS
// ============================================================

function formatMoney(
  value: number,
  devise: "CDF" | "USD",
): string {
  const amount = Number.isFinite(value) ? value : 0

  return (
    new Intl.NumberFormat(
      devise === "USD" ? "en-US" : "fr-FR",
      {
        minimumFractionDigits: devise === "USD" ? 2 : 0,
        maximumFractionDigits: devise === "USD" ? 2 : 0,
      },
    ).format(amount) + ` ${devise}`
  )
}

function formatDate(
  value: string | null | undefined,
): string {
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

function getEleveName(
  eleve?: Eleve,
): string {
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

function getClasseName(
  classeId: string | null | undefined,
  classes: Classe[],
): string {
  if (!classeId) {
    return "Sans classe"
  }

  const classe = classes.find(
    (item) => item.id === classeId,
  )

  if (!classe) {
    return "Sans classe"
  }

  return [
    classe.nom,
    classe.niveau,
    classe.section,
  ]
    .filter(Boolean)
    .join(" — ")
}

function getToday(): string {
  return new Date().toISOString().slice(0, 10)
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Paiements({
  establishmentId,
  onBack,
}: PaiementsProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [frais, setFrais] = useState<Frais[]>([])
  const [paiements, setPaiements] = useState<Paiement[]>([])

  const [form, setForm] =
    useState<PaiementForm>(EMPTY_FORM)

  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("all")

  const [deviseFilter, setDeviseFilter] =
    useState<"all" | "CDF" | "USD">("all")

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [deletingId, setDeletingId] =
    useState<string | null>(null)

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [selectedPayment, setSelectedPayment] =
    useState<Paiement | null>(null)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        elevesResult,
        classesResult,
        fraisResult,
        paiementsResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("nom", {
            ascending: true,
          }),

        supabase
          .from("frais_scolaires")
          .select(
            "id, eleve_id, classe_id, libelle, montant, devise, actif",
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("libelle", {
            ascending: true,
          }),

        supabase
          .from("paiements_scolaires")
          .select(
            `
              id,
              establishment_id,
              eleve_id,
              frais_id,
              montant,
              devise,
              date_paiement,
              mode_paiement,
              reference,
              remarque,
              statut,
              created_at
            `,
          )
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order(
            "date_paiement",
            {
              ascending: false,
            },
          )
          .order("created_at", {
            ascending: false,
          }),
      ])

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (fraisResult.error) {
        throw fraisResult.error
      }

      if (paiementsResult.error) {
        throw paiementsResult.error
      }

      setEleves(
        (elevesResult.data ?? []) as Eleve[],
      )

      setClasses(
        (classesResult.data ?? []) as Classe[],
      )

      setFrais(
        (fraisResult.data ?? []).map(
          (item) => ({
            ...item,
            devise:
              item.devise === "USD"
                ? "USD"
                : "CDF",
            montant:
              Number(item.montant) || 0,
          }),
        ) as Frais[],
      )

      setPaiements(
        (paiementsResult.data ?? []).map(
          (item) => ({
            ...item,
            devise:
              item.devise === "USD"
                ? "USD"
                : "CDF",
            montant:
              Number(item.montant) || 0,
          }),
        ) as Paiement[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les paiements.",
      )
    } finally {
      setLoading(false)
    }
  }

  // ==========================================================
  // ÉLÈVES ACTIFS
  // ==========================================================

  const activeEleves = useMemo(
    () =>
      eleves.filter(
        (eleve) => eleve.actif !== false,
      ),
    [eleves],
  )

  // ==========================================================
  // FRAIS DISPONIBLES
  // ==========================================================

  const fraisDisponibles = useMemo(() => {
    if (!form.eleve_id) {
      return frais.filter(
        (item) => item.actif !== false,
      )
    }

    const eleve = eleves.find(
      (item) =>
        item.id === form.eleve_id,
    )

    return frais.filter((item) => {
      if (item.actif === false) {
        return false
      }

      if (
        item.eleve_id ===
        form.eleve_id
      ) {
        return true
      }

      if (
        !item.eleve_id &&
        eleve?.classe_id &&
        item.classe_id ===
          eleve.classe_id
      ) {
        return true
      }

      return false
    })
  }, [
    frais,
    form.eleve_id,
    eleves,
  ])

  // ==========================================================
  // PAIEMENTS FILTRÉS
  // ==========================================================

  const filteredPaiements = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase()

    return paiements.filter(
      (paiement) => {
        const eleve = eleves.find(
          (item) =>
            item.id ===
            paiement.eleve_id,
        )

        const classeId =
          eleve?.classe_id ?? null

        if (
          classeFilter !== "all" &&
          classeId !== classeFilter
        ) {
          return false
        }

        if (
          deviseFilter !== "all" &&
          paiement.devise !== deviseFilter
        ) {
          return false
        }

        if (!query) {
          return true
        }

        const eleveName =
          getEleveName(eleve).toLowerCase()

        const matricule =
          eleve?.matricule?.toLowerCase() ??
          ""

        const reference =
          paiement.reference?.toLowerCase() ??
          ""

        const mode =
          paiement.mode_paiement?.toLowerCase() ??
          ""

        return (
          eleveName.includes(query) ||
          matricule.includes(query) ||
          reference.includes(query) ||
          mode.includes(query)
        )
      },
    )
  }, [
    paiements,
    eleves,
    search,
    classeFilter,
    deviseFilter,
  ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const cdf = paiements
      .filter(
        (item) =>
          item.devise === "CDF",
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )

    const usd = paiements
      .filter(
        (item) =>
          item.devise === "USD",
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )

    const today = getToday()

    const todayCdf = paiements
      .filter(
        (item) =>
          item.devise === "CDF" &&
          item.date_paiement?.slice(
            0,
            10,
          ) === today,
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )

    const todayUsd = paiements
      .filter(
        (item) =>
          item.devise === "USD" &&
          item.date_paiement?.slice(
            0,
            10,
          ) === today,
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )

    return {
      total: paiements.length,
      cdf,
      usd,
      todayCdf,
      todayUsd,
    }
  }, [paiements])

  // ==========================================================
  // TOTAL PAYÉ PAR ÉLÈVE
  // ==========================================================

  function getPaidForEleve(
    eleveId: string,
    devise: "CDF" | "USD",
    excludePaymentId?: string,
  ): number {
    return paiements
      .filter(
        (item) =>
          item.eleve_id === eleveId &&
          item.devise === devise &&
          item.id !== excludePaymentId,
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )
  }

  // ==========================================================
  // TOTAL PAYÉ POUR UN FRAIS
  // ==========================================================

  function getPaidForFrais(
    eleveId: string,
    fraisId: string,
    devise: "CDF" | "USD",
    excludePaymentId?: string,
  ): number {
    return paiements
      .filter(
        (item) =>
          item.eleve_id === eleveId &&
          item.frais_id === fraisId &&
          item.devise === devise &&
          item.id !== excludePaymentId,
      )
      .reduce(
        (total, item) =>
          total +
          Number(item.montant || 0),
        0,
      )
  }

  // ==========================================================
  // CHANGEMENT ÉLÈVE
  // ==========================================================

  function handleEleveChange(
    eleveId: string,
  ) {
    const eleve = eleves.find(
      (item) =>
        item.id === eleveId,
    )

    setForm((current) => ({
      ...current,
      eleve_id: eleveId,
      frais_id: "",
      montant: "",
    }))

    if (eleve) {
      const firstFrais = frais.find(
        (item) => {
          if (item.actif === false) {
            return false
          }

          if (
            item.eleve_id ===
            eleveId
          ) {
            return true
          }

          return (
            !item.eleve_id &&
            !!eleve.classe_id &&
            item.classe_id ===
              eleve.classe_id
          )
        },
      )

      if (firstFrais) {
        setForm((current) => ({
          ...current,
          eleve_id: eleveId,
          frais_id:
            firstFrais.id,
          devise:
            firstFrais.devise,
          montant: "",
        }))
      }
    }
  }

  // ==========================================================
  // CHANGEMENT FRAIS
  // ==========================================================

  function handleFraisChange(
    fraisId: string,
  ) {
    const selected = frais.find(
      (item) =>
        item.id === fraisId,
    )

    setForm((current) => ({
      ...current,
      frais_id: fraisId,
      devise:
        selected?.devise ??
        current.devise,
      montant: "",
    }))
  }

  // ==========================================================
  // OUVRIR AJOUT
  // ==========================================================

  function openAddForm() {
    setEditingId(null)

    setForm({
      ...EMPTY_FORM,
      date_paiement: getToday(),
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // OUVRIR MODIFICATION
  // ==========================================================

  function openEditForm(
    paiement: Paiement,
  ) {
    setEditingId(paiement.id)

    setForm({
      eleve_id:
        paiement.eleve_id,
      frais_id:
        paiement.frais_id ?? "",
      montant:
        String(paiement.montant),
      devise: paiement.devise,
      date_paiement:
        paiement.date_paiement?.slice(
          0,
          10,
        ) ?? getToday(),
      mode_paiement:
        paiement.mode_paiement ??
        "Espèces",
      reference:
        paiement.reference ?? "",
      remarque:
        paiement.remarque ?? "",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  // ==========================================================
  // FERMER FORMULAIRE
  // ==========================================================

  function closeForm() {
    if (saving) return

    setShowForm(false)
    setEditingId(null)

    setForm({
      ...EMPTY_FORM,
      date_paiement: getToday(),
    })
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

    if (!form.eleve_id) {
      setError(
        "Veuillez sélectionner un élève.",
      )
      return
    }

    const montant = Number(
      form.montant,
    )

    if (
      !Number.isFinite(montant) ||
      montant <= 0
    ) {
      setError(
        "Veuillez saisir un montant supérieur à zéro.",
      )
      return
    }

    if (!form.date_paiement) {
      setError(
        "Veuillez sélectionner la date du paiement.",
      )
      return
    }

    const fraisSelectionne =
      frais.find(
        (item) =>
          item.id ===
          form.frais_id,
      )

    // --------------------------------------------------------
    // VÉRIFICATION DU FRAIS
    // --------------------------------------------------------

    if (fraisSelectionne) {
      if (
        fraisSelectionne.devise !==
        form.devise
      ) {
        setError(
          `Ce frais est prévu en ${fraisSelectionne.devise}. Veuillez utiliser cette devise.`,
        )
        return
      }

      const dejaPayePourFrais =
        getPaidForFrais(
          form.eleve_id,
          fraisSelectionne.id,
          form.devise,
          editingId ?? undefined,
        )

      const montantTotalFrais =
        Number(
          fraisSelectionne.montant || 0,
        )

      if (
        montantTotalFrais > 0 &&
        dejaPayePourFrais +
          montant >
          montantTotalFrais
      ) {
        const reste =
          Math.max(
            0,
            montantTotalFrais -
              dejaPayePourFrais,
          )

        setError(
          `Le montant dépasse le reste à payer pour ce frais. Reste disponible : ${formatMoney(
            reste,
            form.devise,
          )}.`,
        )
        return
      }
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id:
          establishmentId,
        eleve_id:
          form.eleve_id,
        frais_id:
          form.frais_id || null,
        montant,
        devise:
          form.devise,
        date_paiement:
          form.date_paiement,
        mode_paiement:
          form.mode_paiement ||
          null,
        reference:
          form.reference.trim() ||
          null,
        remarque:
          form.remarque.trim() ||
          null,
        statut: "payé",
      }

      if (editingId) {
        const {
          error: updateError,
        } = await supabase
          .from(
            "paiements_scolaires",
          )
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
          "Paiement modifié avec succès.",
        )
      } else {
        const {
          error: insertError,
        } = await supabase
          .from(
            "paiements_scolaires",
          )
          .insert(payload)

        if (insertError) {
          throw insertError
        }

        setMessage(
          "Paiement enregistré avec succès.",
        )
      }

      await loadData()
      closeForm()
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le paiement.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRIMER
  // ==========================================================

  async function handleDelete(
    paiement: Paiement,
  ) {
    const eleve = eleves.find(
      (item) =>
        item.id ===
        paiement.eleve_id,
    )

    const confirmed =
      window.confirm(
        `Supprimer le paiement de ${getEleveName(
          eleve,
        )} d'un montant de ${formatMoney(
          paiement.montant,
          paiement.devise,
        )} ?`,
      )

    if (!confirmed) return

    setDeletingId(paiement.id)
    setError("")
    setMessage("")

    try {
      const {
        error: deleteError,
      } = await supabase
        .from(
          "paiements_scolaires",
        )
        .delete()
        .eq(
          "id",
          paiement.id,
        )
        .eq(
          "establishment_id",
          establishmentId,
        )

      if (deleteError) {
        throw deleteError
      }

      setPaiements((current) =>
        current.filter(
          (item) =>
            item.id !==
            paiement.id,
        ),
      )

      setMessage(
        "Paiement supprimé avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le paiement.",
      )
    } finally {
      setDeletingId(null)
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function handlePrint() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div
      className="jm-paiements-page"
      style={styles.page}
    >
      <div style={styles.container}>
        {/* ==================================================
            HEADER
        ================================================== */}

        <header
          className="jm-paiements-header"
          style={styles.header}
        >
          <div>
            <div style={styles.eyebrow}>
              JM GESTION • ÉCOLE
            </div>

            <h1
              className="jm-paiements-title"
              style={styles.title}
            >
              💰 Paiements scolaires
            </h1>

            <p style={styles.subtitle}>
              Gérez les paiements,
              les paiements partiels
              et l'historique financier
              des élèves.
            </p>
          </div>

          <div
            className="jm-paiements-header-actions"
            style={styles.headerActions}
          >
            {onBack && (
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={onBack}
              >
                ← Retour
              </button>
            )}

            <button
              type="button"
              style={styles.printButton}
              onClick={handlePrint}
            >
              🖨️ Imprimer
            </button>

            <button
              type="button"
              style={styles.primaryButton}
              onClick={openAddForm}
            >
              + Nouveau paiement
            </button>
          </div>
        </header>

        {/* ==================================================
            MESSAGES
        ================================================== */}

        {message && (
          <div style={styles.successBanner}>
            <span>✓</span>
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div style={styles.errorBanner}>
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}

        {/* ==================================================
            STATISTIQUES
        ================================================== */}

        <section
          className="jm-paiements-stats"
          style={styles.statsGrid}
        >
          <StatCard
            icon="🧾"
            label="Paiements"
            value={String(stats.total)}
            description="Transactions enregistrées"
          />

          <StatCard
            icon="🇨🇩"
            label="Total CDF"
            value={formatMoney(
              stats.cdf,
              "CDF",
            )}
            description="Tous les paiements en CDF"
          />

          <StatCard
            icon="💵"
            label="Total USD"
            value={formatMoney(
              stats.usd,
              "USD",
            )}
            description="Tous les paiements en USD"
          />

          <StatCard
            icon="📅"
            label="Aujourd'hui"
            value={formatMoney(
              stats.todayCdf,
              "CDF",
            )}
            description={formatMoney(
              stats.todayUsd,
              "USD",
            )}
          />
        </section>

        {/* ==================================================
            FILTRES
        ================================================== */}

        <section style={styles.filterCard}>
          <div style={styles.filterTitle}>
            🔎 Rechercher et filtrer
          </div>

          <div
            className="jm-paiements-filters"
            style={styles.filterGrid}
          >
            <div style={styles.field}>
              <label style={styles.label}>
                Recherche
              </label>

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value,
                  )
                }
                placeholder="Nom, matricule, référence..."
                style={styles.input}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Classe
              </label>

              <select
                value={classeFilter}
                onChange={(event) =>
                  setClasseFilter(
                    event.target.value,
                  )
                }
                style={styles.input}
              >
                <option value="all">
                  Toutes les classes
                </option>

                {classes.map(
                  (classe) => (
                    <option
                      key={classe.id}
                      value={classe.id}
                    >
                      {classe.nom}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>
                Devise
              </label>

              <select
                value={deviseFilter}
                onChange={(event) =>
                  setDeviseFilter(
                    event.target.value as
                      | "all"
                      | "CDF"
                      | "USD",
                  )
                }
                style={styles.input}
              >
                <option value="all">
                  Toutes les devises
                </option>

                <option value="CDF">
                  CDF
                </option>

                <option value="USD">
                  USD
                </option>
              </select>
            </div>

            <div style={styles.filterSummary}>
              <span>Résultats</span>

              <strong>
                {filteredPaiements.length}
              </strong>
            </div>
          </div>
        </section>

        {/* ==================================================
            TABLEAU
        ================================================== */}

        <section
          className="jm-paiements-table-card"
          style={styles.tableCard}
        >
          <div
            className="jm-paiements-table-header"
            style={styles.tableHeader}
          >
            <div>
              <h2 style={styles.sectionTitle}>
                Historique des paiements
              </h2>

              <p
                style={
                  styles.sectionDescription
                }
              >
                Tous les paiements
                enregistrés pour cet
                établissement.
              </p>
            </div>

            <button
              type="button"
              style={styles.refreshButton}
              onClick={() =>
                void loadData()
              }
              disabled={loading}
            >
              🔄 Actualiser
            </button>
          </div>

          {loading ? (
            <div style={styles.loading}>
              <div style={styles.spinner} />

              <span>
                Chargement des paiements...
              </span>
            </div>
          ) : filteredPaiements.length ===
            0 ? (
            <div style={styles.empty}>
              <div
                style={styles.emptyIcon}
              >
                💰
              </div>

              <h3
                style={styles.emptyTitle}
              >
                Aucun paiement trouvé
              </h3>

              <p style={styles.emptyText}>
                Aucun paiement ne
                correspond aux critères
                actuels.
              </p>

              <button
                type="button"
                style={styles.primaryButton}
                onClick={openAddForm}
              >
                + Ajouter un paiement
              </button>
            </div>
          ) : (
            <div style={styles.tableWrapper}>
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
                      Classe
                    </th>

                    <th style={styles.th}>
                      Référence
                    </th>

                    <th style={styles.th}>
                      Mode
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        textAlign:
                          "right",
                      }}
                    >
                      Montant
                    </th>

                    <th style={styles.th}>
                      Statut
                    </th>

                    <th
                      style={{
                        ...styles.th,
                        textAlign:
                          "center",
                      }}
                    >
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPaiements.map(
                    (paiement) => {
                      const eleve =
                        eleves.find(
                          (item) =>
                            item.id ===
                            paiement.eleve_id,
                        )

                      return (
                        <tr
                          key={paiement.id}
                          style={styles.tr}
                        >
                          <td
                            style={styles.td}
                          >
                            {formatDate(
                              paiement.date_paiement,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            <div
                              style={
                                styles.studentCell
                              }
                            >
                              <div
                                style={
                                  styles.studentAvatar
                                }
                              >
                                {(
                                  eleve?.nom ??
                                  "?"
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
                                  {getEleveName(
                                    eleve,
                                  )}
                                </strong>

                                {eleve?.matricule && (
                                  <span
                                    style={
                                      styles.studentMatricule
                                    }
                                  >
                                    {
                                      eleve.matricule
                                    }
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td
                            style={styles.td}
                          >
                            {getClasseName(
                              eleve?.classe_id,
                              classes,
                            )}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {paiement.reference ||
                              "—"}
                          </td>

                          <td
                            style={styles.td}
                          >
                            {paiement.mode_paiement ||
                              "—"}
                          </td>

                          <td
                            style={{
                              ...styles.td,
                              textAlign:
                                "right",
                            }}
                          >
                            <strong
                              style={
                                styles.amount
                              }
                            >
                              {formatMoney(
                                paiement.montant,
                                paiement.devise,
                              )}
                            </strong>
                          </td>

                          <td
                            style={styles.td}
                          >
                            <span
                              style={
                                styles.statusBadge
                              }
                            >
                              ✓{" "}
                              {paiement.statut ||
                                "payé"}
                            </span>
                          </td>

                          <td
                            style={{
                              ...styles.td,
                              textAlign:
                                "center",
                            }}
                          >
                            <div
                              style={
                                styles.actionButtons
                              }
                            >
                              <button
                                type="button"
                                title="Voir"
                                style={
                                  styles.iconButton
                                }
                                onClick={() =>
                                  setSelectedPayment(
                                    paiement,
                                  )
                                }
                              >
                                👁️
                              </button>

                              <button
                                type="button"
                                title="Modifier"
                                style={
                                  styles.iconButton
                                }
                                onClick={() =>
                                  openEditForm(
                                    paiement,
                                  )
                                }
                              >
                                ✏️
                              </button>

                              <button
                                type="button"
                                title="Supprimer"
                                style={
                                  styles.deleteButton
                                }
                                disabled={
                                  deletingId ===
                                  paiement.id
                                }
                                onClick={() =>
                                  void handleDelete(
                                    paiement,
                                  )
                                }
                              >
                                {deletingId ===
                                paiement.id
                                  ? "..."
                                  : "🗑️"}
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
      </div>

      {/* ====================================================
          MODAL PAIEMENT
      ==================================================== */}

      {showForm && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  FINANCES SCOLAIRES
                </div>

                <h2
                  style={styles.modalTitle}
                >
                  {editingId
                    ? "Modifier le paiement"
                    : "Nouveau paiement"}
                </h2>
              </div>

              <button
                type="button"
                style={styles.closeButton}
                onClick={closeForm}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={styles.form}
            >
              <div
                className="jm-paiements-form-grid"
                style={styles.formGrid}
              >
                {/* Élève */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Élève *
                  </label>

                  <select
                    value={form.eleve_id}
                    onChange={(event) =>
                      handleEleveChange(
                        event.target.value,
                      )
                    }
                    style={styles.input}
                    required
                  >
                    <option value="">
                      Sélectionner un élève
                    </option>

                    {activeEleves.map(
                      (eleve) => (
                        <option
                          key={eleve.id}
                          value={eleve.id}
                        >
                          {getEleveName(
                            eleve,
                          )}{" "}
                          {eleve.matricule
                            ? `(${eleve.matricule})`
                            : ""}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* Classe */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Classe
                  </label>

                  <input
                    type="text"
                    value={getClasseName(
                      eleves.find(
                        (item) =>
                          item.id ===
                          form.eleve_id,
                      )?.classe_id,
                      classes,
                    )}
                    style={{
                      ...styles.input,
                      background:
                        "#f8fafc",
                    }}
                    readOnly
                  />
                </div>

                {/* Frais */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Frais concerné
                  </label>

                  <select
                    value={form.frais_id}
                    onChange={(event) =>
                      handleFraisChange(
                        event.target.value,
                      )
                    }
                    style={styles.input}
                  >
                    <option value="">
                      Paiement général
                    </option>

                    {fraisDisponibles.map(
                      (item) => {
                        const paid =
                          form.eleve_id
                            ? getPaidForFrais(
                                form.eleve_id,
                                item.id,
                                item.devise,
                                editingId ??
                                  undefined,
                              )
                            : 0

                        const remaining =
                          Math.max(
                            0,
                            item.montant -
                              paid,
                          )

                        return (
                          <option
                            key={item.id}
                            value={item.id}
                          >
                            {item.libelle} —{" "}
                            {formatMoney(
                              item.montant,
                              item.devise,
                            )}
                            {form.eleve_id
                              ? ` • Reste ${formatMoney(
                                  remaining,
                                  item.devise,
                                )}`
                              : ""}
                          </option>
                        )
                      },
                    )}
                  </select>
                </div>

                {/* Devise */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Devise *
                  </label>

                  <select
                    value={form.devise}
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          devise:
                            event.target
                              .value as
                              | "CDF"
                              | "USD",
                        }),
                      )
                    }
                    style={styles.input}
                    required
                  >
                    <option value="CDF">
                      CDF — Franc congolais
                    </option>

                    <option value="USD">
                      USD — Dollar américain
                    </option>
                  </select>
                </div>

                {/* Montant */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Montant payé *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.montant}
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          montant:
                            event.target
                              .value,
                        }),
                      )
                    }
                    placeholder={
                      form.devise ===
                      "USD"
                        ? "Ex. 50"
                        : "Ex. 50000"
                    }
                    style={styles.input}
                    required
                  />
                </div>

                {/* Date */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Date du paiement *
                  </label>

                  <input
                    type="date"
                    value={
                      form.date_paiement
                    }
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          date_paiement:
                            event.target
                              .value,
                        }),
                      )
                    }
                    style={styles.input}
                    required
                  />
                </div>

                {/* Mode */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Mode de paiement
                  </label>

                  <select
                    value={
                      form.mode_paiement
                    }
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          mode_paiement:
                            event.target
                              .value,
                        }),
                      )
                    }
                    style={styles.input}
                  >
                    {MODES_PAIEMENT.map(
                      (mode) => (
                        <option
                          key={mode}
                          value={mode}
                        >
                          {mode}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* Référence */}

                <div style={styles.field}>
                  <label
                    style={styles.label}
                  >
                    Référence
                  </label>

                  <input
                    type="text"
                    value={form.reference}
                    onChange={(event) =>
                      setForm(
                        (current) => ({
                          ...current,
                          reference:
                            event.target
                              .value,
                        }),
                      )
                    }
                    placeholder="N° reçu ou référence"
                    style={styles.input}
                  />
                </div>
              </div>

              {/* ==================================================
                  INFORMATIONS PAIEMENT
              ================================================== */}

              {form.eleve_id && (
                <div
                  style={styles.infoBox}
                >
                  <div
                    style={
                      styles.infoIcon
                    }
                  >
                    💡
                  </div>

                  <div style={{ flex: 1 }}>
                    <strong>
                      Situation financière
                    </strong>

                    <p
                      style={
                        styles.infoText
                      }
                    >
                      Total déjà payé par
                      cet élève dans cette
                      devise :
                    </p>

                    <strong
                      style={{
                        color:
                          "#b8860b",
                        fontSize:
                          "15px",
                      }}
                    >
                      {formatMoney(
                        getPaidForEleve(
                          form.eleve_id,
                          form.devise,
                          editingId ??
                            undefined,
                        ),
                        form.devise,
                      )}
                    </strong>

                    {form.frais_id && (
                      <>
                        <p
                          style={{
                            ...styles.infoText,
                            marginTop:
                              "10px",
                          }}
                        >
                          Déjà payé pour ce
                          frais :
                        </p>

                        <strong
                          style={{
                            color:
                              "#b45309",
                          }}
                        >
                          {formatMoney(
                            getPaidForFrais(
                              form.eleve_id,
                              form.frais_id,
                              form.devise,
                              editingId ??
                                undefined,
                            ),
                            form.devise,
                          )}
                        </strong>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Remarque */}

              <div
                style={{
                  ...styles.field,
                  marginTop: "18px",
                }}
              >
                <label
                  style={styles.label}
                >
                  Remarque
                </label>

                <textarea
                  value={form.remarque}
                  onChange={(event) =>
                    setForm(
                      (current) => ({
                        ...current,
                        remarque:
                          event.target
                            .value,
                      }),
                    )
                  }
                  placeholder="Observation éventuelle..."
                  style={styles.textarea}
                  rows={3}
                />
              </div>

              {/* Footer */}

              <div
                style={styles.modalFooter}
              >
                <button
                  type="button"
                  style={
                    styles.cancelButton
                  }
                  onClick={closeForm}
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
                    : editingId
                      ? "✓ Enregistrer les modifications"
                      : "✓ Enregistrer le paiement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================
          MODAL DÉTAIL
      ==================================================== */}

      {selectedPayment && (
        <div style={styles.overlay}>
          <div
            style={styles.detailModal}
          >
            <div
              style={styles.modalHeader}
            >
              <div>
                <div
                  style={
                    styles.modalEyebrow
                  }
                >
                  DÉTAIL DU PAIEMENT
                </div>

                <h2
                  style={styles.modalTitle}
                >
                  Reçu de paiement
                </h2>
              </div>

              <button
                type="button"
                style={styles.closeButton}
                onClick={() =>
                  setSelectedPayment(
                    null,
                  )
                }
              >
                ×
              </button>
            </div>

            <div
              style={
                styles.receiptAmount
              }
            >
              {formatMoney(
                selectedPayment.montant,
                selectedPayment.devise,
              )}
            </div>

            <div
              style={
                styles.receiptStatus
              }
            >
              ✓ Paiement enregistré
            </div>

            <div
              className="jm-paiements-detail-grid"
              style={styles.detailGrid}
            >
              <DetailItem
                label="Élève"
                value={getEleveName(
                  eleves.find(
                    (item) =>
                      item.id ===
                      selectedPayment.eleve_id,
                  ),
                )}
              />

              <DetailItem
                label="Classe"
                value={getClasseName(
                  eleves.find(
                    (item) =>
                      item.id ===
                      selectedPayment.eleve_id,
                  )?.classe_id,
                  classes,
                )}
              />

              <DetailItem
                label="Date"
                value={formatDate(
                  selectedPayment.date_paiement,
                )}
              />

              <DetailItem
                label="Mode"
                value={
                  selectedPayment.mode_paiement ||
                  "—"
                }
              />

              <DetailItem
                label="Référence"
                value={
                  selectedPayment.reference ||
                  "—"
                }
              />

              <DetailItem
                label="Statut"
                value={
                  selectedPayment.statut ||
                  "payé"
                }
              />
            </div>

            {selectedPayment.frais_id && (
              <div
                style={{
                  margin:
                    "18px 18px 0",
                  padding: "13px",
                  borderRadius:
                    "11px",
                  background:
                    "#fffbeb",
                  border:
                    "1px solid #fde68a",
                }}
              >
                <strong
                  style={{
                    fontSize: "12px",
                    color:
                      "#92400e",
                  }}
                >
                  Frais concerné
                </strong>

                <p
                  style={{
                    margin:
                      "5px 0 0",
                    fontSize:
                      "13px",
                    color:
                      "#78350f",
                  }}
                >
                  {frais.find(
                    (item) =>
                      item.id ===
                      selectedPayment.frais_id,
                  )?.libelle ||
                    "Frais scolaire"}
                </p>
              </div>
            )}

            {selectedPayment.remarque && (
              <div
                style={
                  styles.remarkBox
                }
              >
                <strong>
                  Remarque
                </strong>

                <p>
                  {
                    selectedPayment.remarque
                  }
                </p>
              </div>
            )}

            <div
              style={styles.modalFooter}
            >
              <button
                type="button"
                style={
                  styles.cancelButton
                }
                onClick={() =>
                  setSelectedPayment(
                    null,
                  )
                }
              >
                Fermer
              </button>

              <button
                type="button"
                style={
                  styles.primaryButton
                }
                onClick={() => {
                  const payment =
                    selectedPayment

                  setSelectedPayment(
                    null,
                  )

                  openEditForm(
                    payment,
                  )
                }}
              >
                ✏️ Modifier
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
  label,
  value,
  description,
}: {
  icon: string
  label: string
  value: string
  description: string
}) {
  return (
    <div
      className="jm-paiements-stat-card"
      style={styles.statCard}
    >
      <div style={styles.statTop}>
        <div style={styles.statIcon}>
          {icon}
        </div>

        <span style={styles.statLabel}>
          {label}
        </span>
      </div>

      <div style={styles.statValue}>
        {value}
      </div>

      <div
        style={styles.statDescription}
      >
        {description}
      </div>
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
      <span
        style={styles.detailLabel}
      >
        {label}
      </span>

      <strong
        style={styles.detailValue}
      >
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
    minHeight: "100%",
    background:
      "linear-gradient(135deg, #fffdf7 0%, #f8fafc 48%, #f1f5f9 100%)",
    padding: "28px",
    boxSizing: "border-box",
  },

  container: {
    width: "100%",
    maxWidth: "1500px",
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent:
      "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "1.8px",
    textTransform: "uppercase",
    marginBottom: "8px",
    color: "#b8860b",
  },

  title: {
    margin: 0,
    fontSize: "32px",
    lineHeight: 1.15,
    fontWeight: 900,
    letterSpacing: "-0.8px",
    color: "#172033",
  },

  subtitle: {
    margin: "9px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "700px",
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "10px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    borderRadius: "12px",
    padding: "11px 16px",
    background:
      "linear-gradient(135deg, #c99719, #a87500)",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 850,
    cursor: "pointer",
    boxShadow:
      "0 8px 20px rgba(168, 117, 0, 0.22)",
  },

  secondaryButton: {
    border:
      "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "10px 15px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "13px",
    fontWeight: 750,
    cursor: "pointer",
  },

  printButton: {
    border:
      "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "10px 15px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "13px",
    fontWeight: 750,
    cursor: "pointer",
  },

  successBanner: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#ecfdf5",
    color: "#047857",
    border:
      "1px solid #a7f3d0",
    borderRadius: "12px",
    padding: "12px 15px",
    marginBottom: "16px",
    fontSize: "13px",
    fontWeight: 700,
  },

  errorBanner: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#fff1f2",
    color: "#b91c1c",
    border:
      "1px solid #fecdd3",
    borderRadius: "12px",
    padding: "12px 15px",
    marginBottom: "16px",
    fontSize: "13px",
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "18px",
  },

  statCard: {
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: "17px",
    padding: "18px",
    boxShadow:
      "0 10px 35px rgba(15, 23, 42, 0.06)",
    position: "relative",
    overflow: "hidden",
  },

  statTop: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "14px",
  },

  statIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #fff8dc, #fff3c4)",
    color: "#a87500",
    fontSize: "19px",
  },

  statLabel: {
    fontSize: "11px",
    fontWeight: 850,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: "0.6px",
  },

  statValue: {
    fontSize: "22px",
    fontWeight: 900,
    color: "#172033",
    wordBreak: "break-word",
  },

  statDescription: {
    marginTop: "6px",
    color: "#94a3b8",
    fontSize: "12px",
    lineHeight: 1.4,
  },

  filterCard: {
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: "17px",
    padding: "18px",
    marginBottom: "18px",
    boxShadow:
      "0 10px 35px rgba(15, 23, 42, 0.05)",
  },

  filterTitle: {
    fontSize: "14px",
    fontWeight: 900,
    marginBottom: "14px",
    color: "#172033",
  },

  filterGrid: {
    display: "grid",
    gridTemplateColumns:
      "minmax(220px, 1.5fr) repeat(2, minmax(160px, 1fr)) minmax(120px, auto)",
    gap: "12px",
    alignItems: "end",
  },

  filterSummary: {
    minHeight: "42px",
    borderRadius: "10px",
    background:
      "linear-gradient(135deg, #fffaf0, #f8fafc)",
    border:
      "1px solid #f1e3bd",
    padding: "8px 12px",
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "12px",
    color: "#64748b",
    fontSize: "12px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 800,
    color: "#334155",
  },

  input: {
    width: "100%",
    minHeight: "42px",
    boxSizing: "border-box",
    border:
      "1px solid #dbe2ea",
    borderRadius: "10px",
    padding: "9px 11px",
    outline: "none",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "13px",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    border:
      "1px solid #dbe2ea",
    borderRadius: "10px",
    padding: "10px 11px",
    outline: "none",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "13px",
    resize: "vertical",
    fontFamily: "inherit",
  },

  tableCard: {
    background: "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: "17px",
    overflow: "hidden",
    boxShadow:
      "0 10px 35px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent:
      "space-between",
    gap: "15px",
    padding: "18px 20px",
    borderBottom:
      "1px solid #e5e7eb",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "17px",
    fontWeight: 900,
    color: "#172033",
  },

  sectionDescription: {
    margin: "4px 0 0",
    color: "#94a3b8",
    fontSize: "12px",
  },

  refreshButton: {
    border:
      "1px solid #e2e8f0",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#334155",
    padding: "8px 12px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: 750,
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse:
      "collapse",
    minWidth: "1050px",
  },

  th: {
    background:
      "linear-gradient(180deg, #fffdf7, #f8fafc)",
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 850,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    padding: "12px 14px",
    textAlign: "left",
    whiteSpace: "nowrap",
    borderBottom:
      "1px solid #e2e8f0",
  },

  tr: {
    borderBottom:
      "1px solid #eef2f7",
  },

  td: {
    padding: "13px 14px",
    fontSize: "12px",
    color: "#334155",
    verticalAlign: "middle",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    minWidth: "190px",
  },

  studentAvatar: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    background:
      "linear-gradient(135deg, #fff4c4, #fef3c7)",
    color: "#9a6700",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: 850,
    flexShrink: 0,
  },

  studentName: {
    display: "block",
    color: "#0f172a",
    fontSize: "12px",
  },

  studentMatricule: {
    display: "block",
    marginTop: "2px",
    color: "#94a3b8",
    fontSize: "10px",
  },

  amount: {
    color: "#a87500",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "5px 8px",
    borderRadius: "999px",
    background: "#ecfdf5",
    color: "#047857",
    fontSize: "10px",
    fontWeight: 850,
    whiteSpace: "nowrap",
  },

  actionButtons: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
  },

  iconButton: {
    width: "31px",
    height: "31px",
    border:
      "1px solid #e2e8f0",
    borderRadius: "8px",
    background: "#ffffff",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
  },

  deleteButton: {
    width: "31px",
    height: "31px",
    border:
      "1px solid #fecaca",
    borderRadius: "8px",
    background: "#fffafa",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
  },

  loading: {
    minHeight: "260px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: "12px",
    color: "#64748b",
    fontSize: "13px",
  },

  spinner: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    border:
      "3px solid #f1f5f9",
    borderTopColor:
      "#c99719",
    animation:
      "jm-spin 0.8s linear infinite",
  },

  empty: {
    minHeight: "300px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    textAlign: "center",
    padding: "30px",
  },

  emptyIcon: {
    width: "58px",
    height: "58px",
    borderRadius: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg, #fff8dc, #f8fafc)",
    fontSize: "26px",
    marginBottom: "12px",
  },

  emptyTitle: {
    margin: 0,
    fontSize: "17px",
    color: "#172033",
  },

  emptyText: {
    margin:
      "7px 0 18px",
    color: "#94a3b8",
    fontSize: "13px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background:
      "rgba(15, 23, 42, 0.58)",
    backdropFilter:
      "blur(5px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    boxSizing: "border-box",
  },

  modal: {
    width: "100%",
    maxWidth: "760px",
    maxHeight: "92vh",
    overflowY: "auto",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.25)",
  },

  detailModal: {
    width: "100%",
    maxWidth: "620px",
    background: "#ffffff",
    borderRadius: "20px",
    boxShadow:
      "0 25px 80px rgba(15, 23, 42, 0.25)",
    overflow: "hidden",
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent:
      "space-between",
    gap: "15px",
    padding: "20px 22px",
    borderBottom:
      "1px solid #e2e8f0",
  },

  modalEyebrow: {
    color: "#b8860b",
    fontSize: "10px",
    fontWeight: 850,
    letterSpacing: "1.2px",
    marginBottom: "5px",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
    color: "#172033",
  },

  closeButton: {
    width: "34px",
    height: "34px",
    border:
      "1px solid #e2e8f0",
    borderRadius: "9px",
    background: "#ffffff",
    cursor: "pointer",
    fontSize: "22px",
    lineHeight: 1,
    color: "#64748b",
    flexShrink: 0,
  },

  form: {
    padding: "22px",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "15px",
  },

  infoBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    marginTop: "17px",
    padding: "13px",
    borderRadius: "12px",
    background:
      "linear-gradient(135deg, #fffdf4, #f8fafc)",
    border:
      "1px solid #f1e3bd",
    fontSize: "12px",
  },

  infoIcon: {
    fontSize: "16px",
  },

  infoText: {
    margin: "4px 0 0",
    color: "#64748b",
    lineHeight: 1.5,
  },

  modalFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "10px",
    paddingTop: "20px",
    marginTop: "20px",
    borderTop:
      "1px solid #e2e8f0",
  },

  cancelButton: {
    border:
      "1px solid #dbe2ea",
    borderRadius: "11px",
    padding: "10px 15px",
    background: "#ffffff",
    color: "#475569",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 750,
  },

  receiptAmount: {
    textAlign: "center",
    padding:
      "25px 20px 5px",
    fontSize: "30px",
    fontWeight: 900,
    color: "#b8860b",
  },

  receiptStatus: {
    textAlign: "center",
    color: "#047857",
    fontSize: "12px",
    fontWeight: 800,
    paddingBottom: "22px",
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "1px",
    background: "#e2e8f0",
    borderTop:
      "1px solid #e2e8f0",
    borderBottom:
      "1px solid #e2e8f0",
  },

  detailItem: {
    background: "#ffffff",
    padding: "14px 18px",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },

  detailLabel: {
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.4px",
  },

  detailValue: {
    color: "#0f172a",
    fontSize: "12px",
  },

  remarkBox: {
    margin: "18px",
    padding: "13px",
    borderRadius: "11px",
    background: "#f8fafc",
    color: "#334155",
    fontSize: "12px",
  },
}

// ============================================================
// STYLES CSS RESPONSIVE + IMPRESSION
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-paiements-styles",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-paiements-styles"

  style.textContent = `
    @keyframes jm-spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    input:focus,
    select:focus,
    textarea:focus {
      border-color: #c99719 !important;
      box-shadow:
        0 0 0 3px
        rgba(201, 151, 25, 0.14);
    }

    button {
      transition:
        transform 0.15s ease,
        box-shadow 0.15s ease,
        border-color 0.15s ease;
    }

    button:not(:disabled):hover {
      transform: translateY(-1px);
    }

    @media (max-width: 1100px) {
      .jm-paiements-stats {
        grid-template-columns:
          repeat(2, minmax(0, 1fr)) !important;
      }

      .jm-paiements-filters {
        grid-template-columns:
          repeat(2, minmax(0, 1fr)) !important;
      }
    }

    @media (max-width: 800px) {
      .jm-paiements-page {
        padding: 20px !important;
      }

      .jm-paiements-header {
        flex-direction: column !important;
      }

      .jm-paiements-header-actions {
        width: 100% !important;
        justify-content: flex-start !important;
      }

      .jm-paiements-title {
        font-size: 27px !important;
      }

      .jm-paiements-form-grid {
        grid-template-columns:
          1fr !important;
      }

      .jm-paiements-detail-grid {
        grid-template-columns:
          1fr !important;
      }
    }

    @media (max-width: 600px) {
      .jm-paiements-page {
        padding: 14px !important;
      }

      .jm-paiements-stats {
        grid-template-columns:
          1fr !important;
      }

      .jm-paiements-filters {
        grid-template-columns:
          1fr !important;
      }

      .jm-paiements-title {
        font-size: 24px !important;
      }

      .jm-paiements-header-actions {
        flex-direction: column !important;
        align-items: stretch !important;
      }

      .jm-paiements-header-actions button {
        width: 100% !important;
      }

      .jm-paiements-table-header {
        align-items: flex-start !important;
        flex-direction: column !important;
      }

      .jm-paiements-table-header button {
        width: 100% !important;
      }

      .jm-paiements-page .modalFooter {
        flex-direction: column !important;
      }
    }

    @media print {
      body {
        background: white !important;
      }

      button {
        display: none !important;
      }

      .jm-paiements-page {
        padding: 0 !important;
        background: white !important;
      }

      .jm-paiements-header-actions,
      .jm-paiements-filters {
        display: none !important;
      }

      .jm-paiements-stat-card {
        box-shadow: none !important;
      }

      .jm-paiements-table-card {
        border: none !important;
        box-shadow: none !important;
      }

      .jm-paiements-page table {
        min-width: 0 !important;
      }

      .jm-paiements-page th,
      .jm-paiements-page td {
        font-size: 10px !important;
        padding: 7px !important;
      }

      .jm-paiements-page .studentAvatar {
        display: none !important;
      }

      .jm-paiements-page .actionButtons {
        display: none !important;
      }
    }
  `

  document.head.appendChild(style)
}