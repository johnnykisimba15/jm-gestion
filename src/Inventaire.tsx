import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type InventaireItem = {
  id: string
  establishment_id: string

  code: string | null
  designation: string
  categorie: string
  description: string | null

  unite: string

  quantite: number
  seuil_minimum: number

  prix_unitaire: number
  devise: string

  emplacement: string | null
  fournisseur: string | null

  date_acquisition: string | null

  statut: string
  observation: string | null

  created_at: string
  updated_at: string
}

type FormData = {
  code: string
  designation: string
  categorie: string
  description: string

  unite: string

  quantite: string
  seuil_minimum: string

  prix_unitaire: string
  devise: string

  emplacement: string
  fournisseur: string

  date_acquisition: string

  statut: string
  observation: string
}

type Props = {
  establishmentId: string
  onBack: () => void
}

// ============================================================
// CONSTANTES
// ============================================================

const CATEGORIES = [
  "Fournitures scolaires",
  "Mobilier",
  "Informatique",
  "Électronique",
  "Matériel pédagogique",
  "Produits d'entretien",
  "Documents",
  "Équipement",
  "Sécurité",
  "Autre",
]

const UNITES = [
  "Pièce",
  "Boîte",
  "Paquet",
  "Carton",
  "Rame",
  "Litre",
  "Kilogramme",
  "Mètre",
  "Autre",
]

const DEVISES = [
  "CDF",
  "USD",
]

const STATUTS = [
  "DISPONIBLE",
  "ENDOMMAGE",
  "HORS_SERVICE",
  "PERDU",
  "SORTI",
]

// ============================================================
// OUTILS
// ============================================================

function numberValue(
  value: string | number | null | undefined,
) {
  const n = Number(value ?? 0)

  return Number.isFinite(n) ? n : 0
}

function formatMoney(
  value: number,
  devise: string,
) {
  return `${value.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${devise}`
}

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function formatQuantity(
  value: number,
) {
  return value.toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })
}

function today() {
  return new Date()
    .toISOString()
    .slice(0, 10)
}

function emptyForm(): FormData {
  return {
    code: "",
    designation: "",
    categorie:
      "Fournitures scolaires",
    description: "",

    unite: "Pièce",

    quantite: "0",
    seuil_minimum: "0",

    prix_unitaire: "0",
    devise: "CDF",

    emplacement: "",
    fournisseur: "",

    date_acquisition: today(),

    statut: "DISPONIBLE",
    observation: "",
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function Inventaire({
  establishmentId,
  onBack,
}: Props) {
  const [items, setItems] =
    useState<InventaireItem[]>([])

  const [loading, setLoading] =
    useState(true)

  const [saving, setSaving] =
    useState(false)

  const [showForm, setShowForm] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [search, setSearch] =
    useState("")

  const [filterCategorie, setFilterCategorie] =
    useState("TOUS")

  const [filterStatut, setFilterStatut] =
    useState("TOUS")

  const [filterDevise, setFilterDevise] =
    useState("TOUS")

  const [stockFilter, setStockFilter] =
    useState("TOUS")

  const [form, setForm] =
    useState<FormData>(emptyForm())

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadInventaire() {
    try {
      setLoading(true)

      const { data, error } =
        await supabase
          .from("inventaire")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )
          .order("designation", {
            ascending: true,
          })

      if (error) {
        throw error
      }

      setItems(
        (data ?? []) as InventaireItem[],
      )
    } catch (error) {
      console.error(error)

      alert(
        "Impossible de charger l'inventaire.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadInventaire()
  }, [establishmentId])

  // ==========================================================
  // FORM
  // ==========================================================

  function updateForm(
    field: keyof FormData,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // ==========================================================
  // VALEUR FORMULAIRE
  // ==========================================================

  const formTotal = useMemo(() => {
    return (
      numberValue(form.quantite) *
      numberValue(form.prix_unitaire)
    )
  }, [
    form.quantite,
    form.prix_unitaire,
  ])

  // ==========================================================
  // NOUVEL ARTICLE
  // ==========================================================

  function openNewForm() {
    setEditingId(null)
    setForm(emptyForm())
    setShowForm(true)
  }

  // ==========================================================
  // MODIFICATION
  // ==========================================================

  function openEditForm(
    item: InventaireItem,
  ) {
    setEditingId(item.id)

    setForm({
      code: item.code ?? "",

      designation:
        item.designation,

      categorie:
        item.categorie,

      description:
        item.description ?? "",

      unite:
        item.unite,

      quantite:
        String(item.quantite),

      seuil_minimum:
        String(item.seuil_minimum),

      prix_unitaire:
        String(item.prix_unitaire),

      devise:
        item.devise,

      emplacement:
        item.emplacement ?? "",

      fournisseur:
        item.fournisseur ?? "",

      date_acquisition:
        item.date_acquisition ??
        today(),

      statut:
        item.statut,

      observation:
        item.observation ?? "",
    })

    setShowForm(true)
  }

  // ==========================================================
  // ENREGISTREMENT
  // ==========================================================

  async function saveItem() {
    if (!form.designation.trim()) {
      alert(
        "Veuillez saisir la désignation de l'article.",
      )
      return
    }

    const quantite =
      numberValue(form.quantite)

    const seuil =
      numberValue(form.seuil_minimum)

    const prix =
      numberValue(form.prix_unitaire)

    if (quantite < 0) {
      alert(
        "La quantité ne peut pas être négative.",
      )
      return
    }

    if (seuil < 0) {
      alert(
        "Le seuil minimum ne peut pas être négatif.",
      )
      return
    }

    if (prix < 0) {
      alert(
        "Le prix unitaire ne peut pas être négatif.",
      )
      return
    }

    const payload = {
      establishment_id:
        establishmentId,

      code:
        form.code.trim() || null,

      designation:
        form.designation.trim(),

      categorie:
        form.categorie,

      description:
        form.description.trim() || null,

      unite:
        form.unite,

      quantite,

      seuil_minimum:
        seuil,

      prix_unitaire:
        prix,

      devise:
        form.devise,

      emplacement:
        form.emplacement.trim() || null,

      fournisseur:
        form.fournisseur.trim() || null,

      date_acquisition:
        form.date_acquisition || null,

      statut:
        form.statut,

      observation:
        form.observation.trim() || null,
    }

    try {
      setSaving(true)

      if (editingId) {
        const { error } =
          await supabase
            .from("inventaire")
            .update(payload)
            .eq("id", editingId)
            .eq(
              "establishment_id",
              establishmentId,
            )

        if (error) {
          throw error
        }

        alert(
          "Article modifié avec succès.",
        )
      } else {
        const { error } =
          await supabase
            .from("inventaire")
            .insert(payload)

        if (error) {
          throw error
        }

        alert(
          "Article ajouté à l'inventaire.",
        )
      }

      setShowForm(false)
      setEditingId(null)
      setForm(emptyForm())

      await loadInventaire()
    } catch (error) {
      console.error(error)

      alert(
        "Erreur lors de l'enregistrement de l'article.",
      )
    } finally {
      setSaving(false)
    }
  }

  // ==========================================================
  // SUPPRESSION
  // ==========================================================

  async function deleteItem(
    item: InventaireItem,
  ) {
    const confirmed =
      window.confirm(
        `Supprimer "${item.designation}" de l'inventaire ?`,
      )

    if (!confirmed) {
      return
    }

    try {
      const { error } =
        await supabase
          .from("inventaire")
          .delete()
          .eq("id", item.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (error) {
        throw error
      }

      await loadInventaire()
    } catch (error) {
      console.error(error)

      alert(
        "Impossible de supprimer cet article.",
      )
    }
  }

  // ==========================================================
  // DUPLIQUER
  // ==========================================================

  function duplicateItem(
    item: InventaireItem,
  ) {
    setEditingId(null)

    setForm({
      code: item.code
        ? `${item.code}-COPIE`
        : "",

      designation:
        `${item.designation} - Copie`,

      categorie:
        item.categorie,

      description:
        item.description ?? "",

      unite:
        item.unite,

      quantite:
        String(item.quantite),

      seuil_minimum:
        String(item.seuil_minimum),

      prix_unitaire:
        String(item.prix_unitaire),

      devise:
        item.devise,

      emplacement:
        item.emplacement ?? "",

      fournisseur:
        item.fournisseur ?? "",

      date_acquisition:
        today(),

      statut:
        "DISPONIBLE",

      observation:
        item.observation ?? "",
    })

    setShowForm(true)
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function printInventory(mode: "print" | "pdf" = "print") {
    const popup = window.open("", "_blank", "width=1100,height=750")

    if (!popup) {
      alert("Veuillez autoriser les fenêtres pop-up pour imprimer ou enregistrer le PDF.")
      return
    }

    const rows = filteredItems.map((item) => {
      const total = numberValue(item.quantite) * numberValue(item.prix_unitaire)
      return `
        <tr>
          <td>${escapeHtml(item.code)}</td>
          <td><strong>${escapeHtml(item.designation)}</strong>${item.description ? `<small>${escapeHtml(item.description)}</small>` : ""}</td>
          <td>${escapeHtml(item.categorie)}</td>
          <td>${escapeHtml(formatQuantity(numberValue(item.quantite)))} ${escapeHtml(item.unite)}</td>
          <td>${escapeHtml(formatQuantity(numberValue(item.seuil_minimum)))}</td>
          <td>${escapeHtml(formatMoney(numberValue(item.prix_unitaire), item.devise))}</td>
          <td><strong>${escapeHtml(formatMoney(total, item.devise))}</strong></td>
          <td>${escapeHtml(item.emplacement)}</td>
          <td>${escapeHtml(item.statut.replace(/_/g, " "))}</td>
        </tr>
      `
    }).join("")

    const dateImpression = new Date().toLocaleString("fr-FR")
    const totalCDF = formatMoney(stats.valeurCDF, "CDF")
    const totalUSD = formatMoney(stats.valeurUSD, "USD")

    popup.document.open()
    popup.document.write(`<!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${mode === "pdf" ? "Export PDF" : "Inventaire"} - JM SCHOOL</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; color: #202938; margin: 0; padding: 25px; }
          .top { border-bottom: 3px solid #8F1D1D; padding-bottom: 14px; }
          .brand { color: #8F1D1D; font-size: 12px; font-weight: 800; letter-spacing: 1.5px; }
          h1 { margin: 7px 0 4px; font-size: 24px; }
          .subtitle, .date { color: #64748b; font-size: 12px; }
          .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin: 18px 0; }
          .stat { border: 1px solid #dbe1e8; border-radius: 7px; padding: 10px; }
          .stat span { display: block; color: #64748b; font-size: 10px; margin-bottom: 5px; }
          .stat strong { font-size: 13px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th, td { border: 1px solid #d7dde5; padding: 7px; font-size: 9px; text-align: left; vertical-align: top; }
          th { background: #F4E2E2; color: #5F0F0F; text-transform: uppercase; font-size: 8px; }
          td small { display: block; color: #64748b; margin-top: 3px; }
          .empty { padding: 25px; text-align: center; color: #64748b; }
          .footer { margin-top: 25px; border-top: 1px solid #dbe1e8; padding-top: 9px; text-align: center; color: #64748b; font-size: 9px; }
          @page { size: A4 landscape; margin: 12mm; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="top">
          <div class="brand">JM SCHOOL • GESTION SCOLAIRE</div>
          <h1>État général de l'inventaire</h1>
          <div class="subtitle">Matériel et biens de l'établissement</div>
          <div class="date">Document généré le ${escapeHtml(dateImpression)} · ${filteredItems.length} article(s)</div>
        </div>
        <div class="stats">
          <div class="stat"><span>ARTICLES</span><strong>${stats.totalArticles}</strong></div>
          <div class="stat"><span>QUANTITÉ TOTALE</span><strong>${escapeHtml(formatQuantity(stats.totalQuantite))}</strong></div>
          <div class="stat"><span>VALEUR CDF</span><strong>${escapeHtml(totalCDF)}</strong></div>
          <div class="stat"><span>VALEUR USD</span><strong>${escapeHtml(totalUSD)}</strong></div>
        </div>
        ${filteredItems.length ? `<table>
          <thead><tr><th>Code</th><th>Désignation</th><th>Catégorie</th><th>Quantité</th><th>Seuil</th><th>Prix unitaire</th><th>Valeur totale</th><th>Emplacement</th><th>Statut</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>` : `<div class="empty">Aucun article à imprimer avec les filtres actuels.</div>`}
        <div class="footer">JM SCHOOL · Document d'inventaire · ${escapeHtml(dateImpression)}</div>
        <script>window.addEventListener("load", function () { window.setTimeout(function () { window.print(); }, 300); });</script>
      </body>
      </html>`)
    popup.document.close()
  }

  // FILTRAGE
  // ==========================================================

  const filteredItems =
    useMemo(() => {
      const text =
        search.trim().toLowerCase()

      return items.filter((item) => {
        const matchesSearch =
          !text ||
          item.designation
            .toLowerCase()
            .includes(text) ||
          (item.code ?? "")
            .toLowerCase()
            .includes(text) ||
          item.categorie
            .toLowerCase()
            .includes(text) ||
          (item.emplacement ?? "")
            .toLowerCase()
            .includes(text)

        const matchesCategory =
          filterCategorie === "TOUS" ||
          item.categorie ===
            filterCategorie

        const matchesStatus =
          filterStatut === "TOUS" ||
          item.statut === filterStatut

        const matchesCurrency =
          filterDevise === "TOUS" ||
          item.devise === filterDevise

        const stockFaible =
          numberValue(item.quantite) <=
          numberValue(
            item.seuil_minimum,
          )

        const matchesStock =
          stockFilter === "TOUS" ||
          (stockFilter === "FAIBLE" &&
            stockFaible) ||
          (stockFilter === "NORMAL" &&
            !stockFaible)

        return (
          matchesSearch &&
          matchesCategory &&
          matchesStatus &&
          matchesCurrency &&
          matchesStock
        )
      })
    }, [
      items,
      search,
      filterCategorie,
      filterStatut,
      filterDevise,
      stockFilter,
    ])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats =
    useMemo(() => {
      let totalArticles = items.length
      let totalQuantite = 0

      let valeurCDF = 0
      let valeurUSD = 0

      let stockFaible = 0
      let horsService = 0

      for (const item of items) {
        const quantite =
          numberValue(item.quantite)

        const prix =
          numberValue(
            item.prix_unitaire,
          )

        totalQuantite += quantite

        const valeur =
          quantite * prix

        if (item.devise === "USD") {
          valeurUSD += valeur
        } else {
          valeurCDF += valeur
        }

        if (
          quantite <=
          numberValue(
            item.seuil_minimum,
          )
        ) {
          stockFaible++
        }

        if (
          item.statut ===
            "HORS_SERVICE" ||
          item.statut === "PERDU"
        ) {
          horsService++
        }
      }

      return {
        totalArticles,
        totalQuantite,
        valeurCDF,
        valeurUSD,
        stockFaible,
        horsService,
      }
    }, [items])

  // ==========================================================
  // RESET
  // ==========================================================

  function resetFilters() {
    setSearch("")
    setFilterCategorie("TOUS")
    setFilterStatut("TOUS")
    setFilterDevise("TOUS")
    setStockFilter("TOUS")
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>

      {/* ======================================================
          HEADER
      ====================================================== */}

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
              DIRECTION & RESSOURCES
            </div>

            <h1 style={styles.title}>
              📦 Inventaire
            </h1>

            <p style={styles.subtitle}>
              Gestion du matériel et des biens de
              l'établissement
            </p>

          </div>

        </div>

        <div style={styles.headerActions}>

          <button
            type="button"
            onClick={() => printInventory("print")}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={() => printInventory("pdf")}
            style={styles.downloadButton}
            title="Choisir Enregistrer au format PDF dans la fenêtre d'impression"
          >
            ⬇️ Télécharger PDF
          </button>

          <button
            type="button"
            onClick={openNewForm}
            style={styles.primaryButton}
          >
            ＋ Nouvel article
          </button>

        </div>

      </header>

      {/* ======================================================
          STATISTIQUES
      ====================================================== */}

      <div style={styles.statsGrid}>

        <StatCard
          icon="📦"
          title="Articles"
          value={String(
            stats.totalArticles,
          )}
          description="Articles enregistrés"
        />

        <StatCard
          icon="🔢"
          title="Quantité totale"
          value={formatQuantity(
            stats.totalQuantite,
          )}
          description="Toutes unités confondues"
        />

        <StatCard
          icon="🇨🇩"
          title="Valeur CDF"
          value={formatMoney(
            stats.valeurCDF,
            "CDF",
          )}
          description="Valeur estimée"
        />

        <StatCard
          icon="🇺🇸"
          title="Valeur USD"
          value={formatMoney(
            stats.valeurUSD,
            "USD",
          )}
          description="Valeur estimée"
        />

        <StatCard
          icon="⚠️"
          title="Stock faible"
          value={String(
            stats.stockFaible,
          )}
          description="À réapprovisionner"
        />

        <StatCard
          icon="🔧"
          title="Hors service"
          value={String(
            stats.horsService,
          )}
          description="À vérifier"
        />

      </div>

      {/* ======================================================
          ALERT STOCK FAIBLE
      ====================================================== */}

      {stats.stockFaible > 0 && (
        <div style={styles.alert}>

          <div style={styles.alertIcon}>
            ⚠️
          </div>

          <div>
            <strong>
              Attention : stock faible
            </strong>

            <p style={styles.alertText}>
              {stats.stockFaible} article(s)
              ont atteint ou sont passés sous
              leur seuil minimum.
            </p>
          </div>

        </div>
      )}

      {/* ======================================================
          FILTRES
      ====================================================== */}

      <section style={styles.filterCard}>

        <div style={styles.filterTitle}>
          🔎 Recherche et filtres
        </div>

        <div style={styles.filters}>

          <input
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher un article..."
            style={styles.input}
          />

          <select
            value={filterCategorie}
            onChange={(event) =>
              setFilterCategorie(
                event.target.value,
              )
            }
            style={styles.input}
          >

            <option value="TOUS">
              Toutes les catégories
            </option>

            {CATEGORIES.map(
              (category) => (
                <option
                  key={category}
                  value={category}
                >
                  {category}
                </option>
              ),
            )}

          </select>

          <select
            value={stockFilter}
            onChange={(event) =>
              setStockFilter(
                event.target.value,
              )
            }
            style={styles.input}
          >

            <option value="TOUS">
              Tous les stocks
            </option>

            <option value="NORMAL">
              Stock normal
            </option>

            <option value="FAIBLE">
              Stock faible
            </option>

          </select>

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
              Tous les statuts
            </option>

            {STATUTS.map(
              (status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status}
                </option>
              ),
            )}

          </select>

          <select
            value={filterDevise}
            onChange={(event) =>
              setFilterDevise(
                event.target.value,
              )
            }
            style={styles.input}
          >

            <option value="TOUS">
              Toutes les devises
            </option>

            {DEVISES.map(
              (devise) => (
                <option
                  key={devise}
                  value={devise}
                >
                  {devise}
                </option>
              ),
            )}

          </select>

          <button
            type="button"
            onClick={resetFilters}
            style={styles.secondaryButton}
          >
            Réinitialiser
          </button>

        </div>

      </section>

      {/* ======================================================
          TABLEAU
      ====================================================== */}

      <section style={styles.tableCard}>

        <div style={styles.tableHeader}>

          <div>

            <h2 style={styles.sectionTitle}>
              État de l'inventaire
            </h2>

            <p style={styles.sectionDescription}>
              {filteredItems.length} article(s)
              affiché(s)
            </p>

          </div>

          <button
            type="button"
            onClick={() =>
              void loadInventaire()
            }
            style={styles.refreshButton}
          >
            ↻ Actualiser
          </button>

        </div>

        {loading ? (
          <div style={styles.empty}>

            <div style={styles.emptyIcon}>
              ⏳
            </div>

            <h3>
              Chargement...
            </h3>

          </div>
        ) : filteredItems.length === 0 ? (
          <div style={styles.empty}>

            <div style={styles.emptyIcon}>
              📦
            </div>

            <h3>
              Aucun article trouvé
            </h3>

            <p>
              Ajoute ton premier article à
              l'inventaire.
            </p>

            <button
              type="button"
              onClick={openNewForm}
              style={styles.primaryButton}
            >
              ＋ Ajouter un article
            </button>

          </div>
        ) : (
          <div style={styles.tableWrapper}>

            <table style={styles.table}>

              <thead>

                <tr>

                  <th style={styles.th}>
                    Article
                  </th>

                  <th style={styles.th}>
                    Catégorie
                  </th>

                  <th style={styles.th}>
                    Quantité
                  </th>

                  <th style={styles.th}>
                    Seuil
                  </th>

                  <th style={styles.th}>
                    Prix unitaire
                  </th>

                  <th style={styles.th}>
                    Valeur totale
                  </th>

                  <th style={styles.th}>
                    Emplacement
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

                {filteredItems.map(
                  (item) => {
                    const total =
                      numberValue(
                        item.quantite,
                      ) *
                      numberValue(
                        item.prix_unitaire,
                      )

                    const lowStock =
                      numberValue(
                        item.quantite,
                      ) <=
                      numberValue(
                        item.seuil_minimum,
                      )

                    return (
                      <tr key={item.id}>

                        <td style={styles.td}>

                          <div
                            style={
                              styles.itemCell
                            }
                          >

                            <div
                              style={
                                styles.itemIcon
                              }
                            >
                              📦
                            </div>

                            <div>

                              <strong>
                                {
                                  item.designation
                                }
                              </strong>

                              <div
                                style={
                                  styles.smallText
                                }
                              >
                                Code :
                                {" "}
                                {item.code ??
                                  "—"}
                              </div>

                            </div>

                          </div>

                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.categoryBadge
                            }
                          >
                            {
                              item.categorie
                            }
                          </span>
                        </td>

                        <td style={styles.td}>

                          <strong>
                            {formatQuantity(
                              item.quantite,
                            )}
                          </strong>

                          {" "}

                          <span
                            style={
                              styles.smallText
                            }
                          >
                            {item.unite}
                          </span>

                        </td>

                        <td style={styles.td}>

                          <span
                            style={
                              lowStock
                                ? styles.lowStock
                                : styles.normalStock
                            }
                          >
                            {formatQuantity(
                              item.seuil_minimum,
                            )}
                          </span>

                        </td>

                        <td style={styles.td}>
                          {formatMoney(
                            item.prix_unitaire,
                            item.devise,
                          )}
                        </td>

                        <td style={styles.td}>

                          <strong>
                            {formatMoney(
                              total,
                              item.devise,
                            )}
                          </strong>

                        </td>

                        <td style={styles.td}>
                          {item.emplacement ??
                            "—"}
                        </td>

                        <td style={styles.td}>

                          <StatusBadge
                            status={
                              item.statut
                            }
                          />

                        </td>

                        <td style={styles.td}>

                          <div
                            style={
                              styles.actions
                            }
                          >

                            <button
                              type="button"
                              onClick={() =>
                                openEditForm(
                                  item,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Modifier"
                            >
                              ✏️
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                duplicateItem(
                                  item,
                                )
                              }
                              style={
                                styles.actionButton
                              }
                              title="Dupliquer"
                            >
                              📋
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void deleteItem(
                                  item,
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

      {/* ======================================================
          MODAL
      ====================================================== */}

      {showForm && (
        <div style={styles.overlay}>

          <div style={styles.modal}>

            <div style={styles.modalHeader}>

              <div>

                <div style={styles.eyebrow}>
                  INVENTAIRE
                </div>

                <h2 style={styles.modalTitle}>
                  {editingId
                    ? "Modifier l'article"
                    : "Nouvel article"}
                </h2>

              </div>

              <button
                type="button"
                onClick={() =>
                  setShowForm(false)
                }
                style={styles.closeButton}
              >
                ×
              </button>

            </div>

            <div style={styles.modalBody}>

              {/* IDENTIFICATION */}

              <div style={styles.formSection}>

                <h3
                  style={
                    styles.formSectionTitle
                  }
                >
                  📦 Identification
                </h3>

                <div style={styles.formGrid}>

                  <div>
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
                        updateForm(
                          "code",
                          event.target.value,
                        )
                      }
                      placeholder="Ex. INV-001"
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Désignation *
                    </label>

                    <input
                      value={
                        form.designation
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "designation",
                          event.target.value,
                        )
                      }
                      placeholder="Ex. Ordinateur portable"
                      style={
                        styles.input
                      }
                    />
                  </div>

                </div>

                <div
                  style={
                    styles.formGrid
                  }
                >

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Catégorie
                    </label>

                    <select
                      value={
                        form.categorie
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "categorie",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {CATEGORIES.map(
                        (
                          category,
                        ) => (
                          <option
                            key={
                              category
                            }
                            value={
                              category
                            }
                          >
                            {category}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Unité
                    </label>

                    <select
                      value={
                        form.unite
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "unite",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {UNITES.map(
                        (unit) => (
                          <option
                            key={
                              unit
                            }
                            value={
                              unit
                            }
                          >
                            {unit}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                </div>

                <div>
                  <label
                    style={
                      styles.label
                    }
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
                      updateForm(
                        "description",
                        event.target.value,
                      )
                    }
                    placeholder="Description de l'article..."
                    rows={3}
                    style={
                      styles.textarea
                    }
                  />
                </div>

              </div>

              {/* STOCK */}

              <div style={styles.formSection}>

                <h3
                  style={
                    styles.formSectionTitle
                  }
                >
                  🔢 Stock et valeur
                </h3>

                <div
                  style={
                    styles.formGrid
                  }
                >

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Quantité
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.quantite
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "quantite",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Seuil minimum
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.seuil_minimum
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "seuil_minimum",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>

                </div>

                <div
                  style={
                    styles.formGrid
                  }
                >

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Prix unitaire
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.prix_unitaire
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "prix_unitaire",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Devise
                    </label>

                    <select
                      value={
                        form.devise
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "devise",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {DEVISES.map(
                        (devise) => (
                          <option
                            key={
                              devise
                            }
                            value={
                              devise
                            }
                          >
                            {devise}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                </div>

                <div
                  style={
                    styles.totalPreview
                  }
                >

                  <div>
                    <span
                      style={
                        styles.totalLabel
                      }
                    >
                      VALEUR TOTALE
                    </span>

                    <small
                      style={
                        styles.totalDescription
                      }
                    >
                      Quantité × prix unitaire
                    </small>
                  </div>

                  <strong
                    style={
                      styles.totalValue
                    }
                  >
                    {formatMoney(
                      formTotal,
                      form.devise,
                    )}
                  </strong>

                </div>

              </div>

              {/* LOCALISATION */}

              <div style={styles.formSection}>

                <h3
                  style={
                    styles.formSectionTitle
                  }
                >
                  📍 Informations complémentaires
                </h3>

                <div
                  style={
                    styles.formGrid
                  }
                >

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Emplacement
                    </label>

                    <input
                      value={
                        form.emplacement
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "emplacement",
                          event.target.value,
                        )
                      }
                      placeholder="Ex. Bureau direction"
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Fournisseur
                    </label>

                    <input
                      value={
                        form.fournisseur
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "fournisseur",
                          event.target.value,
                        )
                      }
                      placeholder="Nom du fournisseur"
                      style={
                        styles.input
                      }
                    />
                  </div>

                </div>

                <div
                  style={
                    styles.formGrid
                  }
                >

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Date d'acquisition
                    </label>

                    <input
                      type="date"
                      value={
                        form.date_acquisition
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "date_acquisition",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    />
                  </div>

                  <div>
                    <label
                      style={
                        styles.label
                      }
                    >
                      Statut
                    </label>

                    <select
                      value={
                        form.statut
                      }
                      onChange={(
                        event,
                      ) =>
                        updateForm(
                          "statut",
                          event.target.value,
                        )
                      }
                      style={
                        styles.input
                      }
                    >
                      {STATUTS.map(
                        (status) => (
                          <option
                            key={
                              status
                            }
                            value={
                              status
                            }
                          >
                            {status}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                </div>

                <div>
                  <label
                    style={
                      styles.label
                    }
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
                      updateForm(
                        "observation",
                        event.target.value,
                      )
                    }
                    placeholder="Remarque..."
                    rows={3}
                    style={
                      styles.textarea
                    }
                  />
                </div>

              </div>

            </div>

            {/* FOOTER */}

            <div style={styles.modalFooter}>

              <button
                type="button"
                onClick={() =>
                  setShowForm(false)
                }
                style={
                  styles.secondaryButton
                }
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveItem()
                }
                style={
                  styles.primaryButton
                }
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Ajouter à l'inventaire"}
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

      <div style={styles.statContent}>

        <div style={styles.statTitle}>
          {title}
        </div>

        <div style={styles.statValue}>
          {value}
        </div>

        <div
          style={
            styles.statDescription
          }
        >
          {description}
        </div>

      </div>

    </div>
  )
}

// ============================================================
// STATUS BADGE
// ============================================================

function StatusBadge({
  status,
}: {
  status: string
}) {
  let badgeStyle =
    styles.statusAvailable

  let label = "✓ Disponible"

  if (status === "ENDOMMAGE") {
    badgeStyle =
      styles.statusWarning
    label = "⚠ Endommagé"
  }

  if (status === "HORS_SERVICE") {
    badgeStyle =
      styles.statusDanger
    label = "✕ Hors service"
  }

  if (status === "PERDU") {
    badgeStyle =
      styles.statusDanger
    label = "✕ Perdu"
  }

  if (status === "SORTI") {
    badgeStyle =
      styles.statusNeutral
    label = "↗ Sorti"
  }

  return (
    <span
      style={{
        ...styles.statusBadge,
        ...badgeStyle,
      }}
    >
      {label}
    </span>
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
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
    marginBottom: "25px",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  backButton: {
    border:
      "1px solid #d7dee8",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "12px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1.5px",
    color: "#64748b",
    marginBottom: "5px",
    textTransform: "uppercase",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.1,
    fontWeight: 850,
  },

  subtitle: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  primaryButton: {
    border: "none",
    background: "#111827",
    color: "#ffffff",
    borderRadius: "12px",
    padding: "12px 18px",
    cursor: "pointer",
    fontWeight: 800,
    boxShadow:
      "0 8px 20px rgba(15, 23, 42, 0.12)",
  },

  secondaryButton: {
    border:
      "1px solid #d5dce5",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "11px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },

  downloadButton: {
    border: "1px solid #8F1D1D",
    background: "#F4E2E2",
    color: "#5F0F0F",
    borderRadius: "11px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 800,
  },

  refreshButton: {
    border:
      "1px solid #d5dce5",
    background: "#ffffff",
    color: "#374151",
    borderRadius: "10px",
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 700,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "15px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "17px",
    padding: "18px",
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.05)",
  },

  statIcon: {
    width: "43px",
    height: "43px",
    borderRadius: "12px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  statContent: {
    minWidth: 0,
  },

  statTitle: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 700,
  },

  statValue: {
    fontSize: "18px",
    fontWeight: 850,
    marginTop: "4px",
    overflowWrap: "anywhere",
  },

  statDescription: {
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "3px",
  },

  alert: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 17px",
    marginBottom: "20px",
    borderRadius: "14px",
    background: "#fff7ed",
    border:
      "1px solid #fed7aa",
    color: "#9a3412",
  },

  alertIcon: {
    fontSize: "22px",
  },

  alertText: {
    margin: "4px 0 0",
    fontSize: "12px",
  },

  filterCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "17px",
    padding: "18px",
    marginBottom: "20px",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.04)",
  },

  filterTitle: {
    fontSize: "14px",
    fontWeight: 850,
    marginBottom: "13px",
  },

  filters: {
    display: "grid",
    gridTemplateColumns:
      "minmax(190px, 2fr) repeat(4, minmax(125px, 1fr)) auto",
    gap: "9px",
    alignItems: "center",
  },

  input: {
    width: "100%",
    border:
      "1px solid #d6dde7",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    padding: "11px 12px",
    outline: "none",
    fontSize: "14px",
    boxSizing: "border-box",
  },

  textarea: {
    width: "100%",
    border:
      "1px solid #d6dde7",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#172033",
    padding: "11px 12px",
    outline: "none",
    fontSize: "14px",
    resize: "vertical",
    boxSizing: "border-box",
    fontFamily: "inherit",
  },

  tableCard: {
    background: "#ffffff",
    border:
      "1px solid #e1e7ef",
    borderRadius: "17px",
    overflow: "hidden",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    padding: "20px",
    borderBottom:
      "1px solid #edf1f5",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 850,
  },

  sectionDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse:
      "collapse",
    minWidth: "1200px",
  },

  th: {
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "10px",
    textTransform:
      "uppercase",
    letterSpacing: "0.5px",
    fontWeight: 800,
    textAlign: "left",
    padding: "13px 14px",
    borderBottom:
      "1px solid #e5eaf0",
    whiteSpace:
      "nowrap",
  },

  td: {
    padding: "13px 14px",
    borderBottom:
      "1px solid #edf1f5",
    fontSize: "13px",
    verticalAlign:
      "middle",
  },

  itemCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: "200px",
  },

  itemIcon: {
    width: "37px",
    height: "37px",
    borderRadius: "10px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  smallText: {
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "3px",
  },

  categoryBadge: {
    display: "inline-block",
    background: "#f1f5f9",
    color: "#475569",
    borderRadius: "8px",
    padding: "5px 8px",
    fontSize: "10px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  lowStock: {
    display: "inline-block",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "8px",
    padding: "5px 8px",
    fontWeight: 800,
  },

  normalStock: {
    display: "inline-block",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "8px",
    padding: "5px 8px",
    fontWeight: 700,
  },

  actions: {
    display: "flex",
    gap: "6px",
  },

  actionButton: {
    width: "33px",
    height: "33px",
    borderRadius: "9px",
    border:
      "1px solid #dce3eb",
    background: "#ffffff",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    width: "33px",
    height: "33px",
    borderRadius: "9px",
    border:
      "1px solid #fecaca",
    background: "#fff7f7",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    borderRadius: "999px",
    padding: "6px 9px",
    fontSize: "10px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusAvailable: {
    background: "#dcfce7",
    color: "#166534",
  },

  statusWarning: {
    background: "#fef3c7",
    color: "#92400e",
  },

  statusDanger: {
    background: "#fee2e2",
    color: "#991b1b",
  },

  statusNeutral: {
    background: "#e2e8f0",
    color: "#475569",
  },

  empty: {
    textAlign: "center",
    padding: "70px 25px",
    color: "#64748b",
  },

  emptyIcon: {
    fontSize: "45px",
    marginBottom: "12px",
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background:
      "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },

  modal: {
    width:
      "min(780px, 100%)",
    maxHeight: "93vh",
    background: "#ffffff",
    borderRadius: "20px",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxShadow:
      "0 30px 80px rgba(0,0,0,0.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 22px",
    borderBottom:
      "1px solid #edf1f5",
  },

  modalTitle: {
    margin: 0,
    fontSize: "21px",
    fontWeight: 850,
  },

  closeButton: {
    width: "38px",
    height: "38px",
    border: "none",
    borderRadius: "10px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "25px",
    cursor: "pointer",
  },

  modalBody: {
    padding: "22px",
    overflowY: "auto",
  },

  modalFooter: {
    padding: "16px 22px",
    borderTop:
      "1px solid #edf1f5",
    background: "#f8fafc",
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
  },

  formSection: {
    borderTop:
      "1px solid #edf1f5",
    paddingTop: "17px",
    marginTop: "17px",
    marginBottom: "20px",
  },

  formSectionTitle: {
    margin: "0 0 13px",
    fontSize: "14px",
    fontWeight: 850,
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap: "14px",
    marginBottom: "14px",
  },

  label: {
    display: "block",
    fontSize: "12px",
    fontWeight: 800,
    color: "#475569",
    marginBottom: "7px",
  },

  totalPreview: {
    marginTop: "8px",
    borderRadius: "14px",
    background: "#111827",
    color: "#ffffff",
    padding: "17px 19px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
  },

  totalLabel: {
    display: "block",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1px",
  },

  totalDescription: {
    display: "block",
    marginTop: "4px",
    color: "#cbd5e1",
    fontSize: "11px",
  },

  totalValue: {
    fontSize: "22px",
    fontWeight: 900,
  },
}