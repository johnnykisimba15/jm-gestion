import { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type StockItem = {
  id: string
  etablissement_id: string
  nom: string
  categorie: string | null
  unite: string
  quantite: number
  seuil_alerte: number
  prix_achat: number
  prix_vente: number
  devise: "CDF" | "USD"
  description: string | null
  actif: boolean
  created_at: string
  updated_at: string
}

type MouvementStock = {
  id: string
  etablissement_id: string
  stock_id: string
  utilisateur_id: string | null
  type_mouvement: "entree" | "sortie" | "ajustement"
  quantite: number
  ancienne_quantite: number
  nouvelle_quantite: number
  motif: string | null
  created_at: string
}

type StockForm = {
  nom: string
  categorie: string
  unite: string
  quantite: string
  seuil_alerte: string
  prix_achat: string
  prix_vente: string
  devise: "CDF" | "USD"
  description: string
}

type MouvementForm = {
  type: "entree" | "sortie" | "ajustement"
  quantite: string
  motif: string
}

type StockProps = {
  establishmentId: string
  onBack: () => void
}

const initialForm: StockForm = {
  nom: "",
  categorie: "",
  unite: "pièce",
  quantite: "0",
  seuil_alerte: "10",
  prix_achat: "0",
  prix_vente: "0",
  devise: "CDF",
  description: "",
}

const initialMouvementForm: MouvementForm = {
  type: "entree",
  quantite: "",
  motif: "",
}

export default function Stock({
  establishmentId,
  onBack,
}: StockProps) {
  const [stock, setStock] = useState<StockItem[]>([])
  const [stockTous, setStockTous] = useState<StockItem[]>([])
  const [mouvements, setMouvements] = useState<MouvementStock[]>([])

  const [loading, setLoading] = useState(true)
  const [loadingHistorique, setLoadingHistorique] = useState(false)

  const [saving, setSaving] = useState(false)
  const [savingMouvement, setSavingMouvement] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [showMouvementForm, setShowMouvementForm] =
    useState(false)
  const [showHistorique, setShowHistorique] =
    useState(false)

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [mouvementStock, setMouvementStock] =
    useState<StockItem | null>(null)

  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] =
    useState("Toutes")

  const [form, setForm] =
    useState<StockForm>(initialForm)

  const [mouvementForm, setMouvementForm] =
    useState<MouvementForm>(
      initialMouvementForm
    )

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // =========================
  // CHARGER LE STOCK
  // =========================

  const loadStock = async () => {
    try {
      setLoading(true)
      setError("")

      const { data, error } = await supabase
        .from("stock")
        .select("*")
        .eq("etablissement_id", establishmentId)
        .order("nom", {
          ascending: true,
        })

      if (error) {
        throw error
      }

      const tous = (data || []) as StockItem[]

      setStockTous(tous)

      setStock(
        tous.filter(
          (item) => item.actif === true
        )
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger le stock."
      )
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // CHARGER HISTORIQUE
  // =========================

  const loadHistorique = async () => {
    try {
      setLoadingHistorique(true)
      setError("")

      const { data, error } = await supabase
        .from("mouvements_stock")
        .select("*")
        .eq(
          "etablissement_id",
          establishmentId
        )
        .order("created_at", {
          ascending: false,
        })

      if (error) {
        throw error
      }

      setMouvements(
        (data || []) as MouvementStock[]
      )
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de charger l'historique."
      )
    } finally {
      setLoadingHistorique(false)
    }
  }

  useEffect(() => {
    loadStock()
  }, [establishmentId])

  // =========================
  // CATEGORIES
  // =========================

  const categories = useMemo(() => {
    const values = stock
      .map((item) =>
        item.categorie?.trim()
      )
      .filter(Boolean) as string[]

    return [
      "Toutes",
      ...Array.from(
        new Set(values)
      ).sort(),
    ]
  }, [stock])

  // =========================
  // FILTRAGE
  // =========================

  const filteredStock = useMemo(() => {
    const searchValue = search
      .trim()
      .toLowerCase()

    return stock.filter((item) => {
      const matchesSearch =
        !searchValue ||
        item.nom
          .toLowerCase()
          .includes(searchValue) ||
        item.categorie
          ?.toLowerCase()
          .includes(searchValue)

      const matchesCategory =
        categoryFilter === "Toutes" ||
        item.categorie === categoryFilter

      return (
        matchesSearch &&
        matchesCategory
      )
    })
  }, [
    stock,
    search,
    categoryFilter,
  ])

  // =========================
  // STATISTIQUES
  // =========================

  const totalProduits = stock.length

  const stockFaible = stock.filter(
    (item) =>
      Number(item.quantite) <=
      Number(item.seuil_alerte)
  ).length

  const totalUnites = stock.reduce(
    (total, item) =>
      total + Number(item.quantite),
    0
  )

  const valeurStockCDF = stock
    .filter(
      (item) => item.devise === "CDF"
    )
    .reduce(
      (total, item) =>
        total +
        Number(item.quantite) *
          Number(item.prix_achat),
      0
    )

  const valeurStockUSD = stock
    .filter(
      (item) => item.devise === "USD"
    )
    .reduce(
      (total, item) =>
        total +
        Number(item.quantite) *
          Number(item.prix_achat),
      0
    )

  const totalEntrees = mouvements
    .filter(
      (mouvement) =>
        mouvement.type_mouvement ===
        "entree"
    )
    .reduce(
      (total, mouvement) =>
        total +
        Number(mouvement.quantite),
      0
    )

  const totalSorties = mouvements
    .filter(
      (mouvement) =>
        mouvement.type_mouvement ===
        "sortie"
    )
    .reduce(
      (total, mouvement) =>
        total +
        Number(mouvement.quantite),
      0
    )

  const totalAjustements = mouvements
    .filter(
      (mouvement) =>
        mouvement.type_mouvement ===
        "ajustement"
    ).length

  // =========================
  // FORMULAIRE PRODUIT
  // =========================

  const updateForm = (
    field: keyof StockForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const openCreateForm = () => {
    setEditingId(null)
    setForm(initialForm)
    setMessage("")
    setError("")
    setShowForm(true)
  }

  const openEditForm = (
    item: StockItem
  ) => {
    setEditingId(item.id)

    setForm({
      nom: item.nom,
      categorie:
        item.categorie || "",
      unite: item.unite,
      quantite: String(
        item.quantite
      ),
      seuil_alerte: String(
        item.seuil_alerte
      ),
      prix_achat: String(
        item.prix_achat
      ),
      prix_vente: String(
        item.prix_vente
      ),
      devise: item.devise,
      description:
        item.description || "",
    })

    setMessage("")
    setError("")
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(initialForm)
  }

  // =========================
  // FORMULAIRE MOUVEMENT
  // =========================

  const openMouvementForm = (
    item: StockItem,
    type:
      | "entree"
      | "sortie"
      | "ajustement"
  ) => {
    setMouvementStock(item)

    setMouvementForm({
      type,
      quantite: "",
      motif: "",
    })

    setMessage("")
    setError("")
    setShowMouvementForm(true)
  }

  const closeMouvementForm = () => {
    setShowMouvementForm(false)
    setMouvementStock(null)
    setMouvementForm(
      initialMouvementForm
    )
  }

  const updateMouvementForm = (
    field: keyof MouvementForm,
    value: string
  ) => {
    setMouvementForm(
      (previous) => ({
        ...previous,
        [field]: value,
      })
    )
  }

  // =========================
  // MOUVEMENT DE STOCK
  // =========================

  const handleMouvement = async (
    event: React.FormEvent
  ) => {
    event.preventDefault()

    if (!mouvementStock) {
      return
    }

    setSavingMouvement(true)
    setMessage("")
    setError("")

    try {
      const quantite = Number(
        mouvementForm.quantite
      )

      if (
        Number.isNaN(quantite) ||
        quantite < 0
      ) {
        throw new Error(
          "La quantité est invalide."
        )
      }

      // Entrée et sortie doivent être > 0
      if (
        mouvementForm.type !==
          "ajustement" &&
        quantite <= 0
      ) {
        throw new Error(
          "La quantité doit être supérieure à zéro."
        )
      }

      // Pour une sortie, vérifier le stock disponible
      if (
        mouvementForm.type ===
          "sortie" &&
        quantite >
          Number(
            mouvementStock.quantite
          )
      ) {
        throw new Error(
          `Stock insuffisant. Stock disponible : ${formatNumber(
            Number(
              mouvementStock.quantite
            )
          )} ${mouvementStock.unite}.`
        )
      }

      // Pour un ajustement, zéro est autorisé
      if (
        mouvementForm.type ===
          "ajustement" &&
        quantite < 0
      ) {
        throw new Error(
          "La nouvelle quantité ne peut pas être négative."
        )
      }

      const { data, error } =
        await supabase.rpc(
          "effectuer_mouvement_stock",
          {
            p_stock_id:
              mouvementStock.id,

            p_type_mouvement:
              mouvementForm.type,

            p_quantite:
              quantite,

            p_motif:
              mouvementForm.motif.trim() ||
              null,
          }
        )

      if (error) {
        throw error
      }

      if (!data) {
        throw new Error(
          "Le mouvement n'a pas pu être enregistré."
        )
      }

      let texte =
        "Mouvement enregistré avec succès."

      if (
        mouvementForm.type ===
        "entree"
      ) {
        texte =
          "Entrée de stock enregistrée avec succès."
      }

      if (
        mouvementForm.type ===
        "sortie"
      ) {
        texte =
          "Sortie de stock enregistrée avec succès."
      }

      if (
        mouvementForm.type ===
        "ajustement"
      ) {
        texte =
          "Ajustement de stock enregistré avec succès."
      }

      closeMouvementForm()

      setMessage(texte)

      await loadStock()

      if (showHistorique) {
        await loadHistorique()
      }
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible d'enregistrer le mouvement."
      )
    } finally {
      setSavingMouvement(false)
    }
  }

  // =========================
  // ENREGISTRER PRODUIT
  // =========================

  const handleSubmit = async (
    event: React.FormEvent
  ) => {
    event.preventDefault()

    setSaving(true)
    setMessage("")
    setError("")

    try {
      if (!form.nom.trim()) {
        throw new Error(
          "Le nom du produit est obligatoire."
        )
      }

      const quantite =
        Number(form.quantite)

      const seuilAlerte =
        Number(form.seuil_alerte)

      const prixAchat =
        Number(form.prix_achat)

      const prixVente =
        Number(form.prix_vente)

      if (
        Number.isNaN(quantite) ||
        quantite < 0
      ) {
        throw new Error(
          "La quantité est invalide."
        )
      }

      if (
        Number.isNaN(seuilAlerte) ||
        seuilAlerte < 0
      ) {
        throw new Error(
          "Le seuil d'alerte est invalide."
        )
      }

      if (
        Number.isNaN(prixAchat) ||
        prixAchat < 0
      ) {
        throw new Error(
          "Le prix d'achat est invalide."
        )
      }

      if (
        Number.isNaN(prixVente) ||
        prixVente < 0
      ) {
        throw new Error(
          "Le prix de vente est invalide."
        )
      }

      // =========================
      // MODIFICATION
      // =========================

      if (editingId) {
        // IMPORTANT :
        // On ne modifie PAS la quantité ici.
        // Toute modification de quantité doit
        // passer par Entrée / Sortie / Ajustement.

        const payload = {
          nom: form.nom.trim(),

          categorie:
            form.categorie.trim() ||
            null,

          unite:
            form.unite.trim() ||
            "pièce",

          seuil_alerte:
            seuilAlerte,

          prix_achat:
            prixAchat,

          prix_vente:
            prixVente,

          devise:
            form.devise,

          description:
            form.description.trim() ||
            null,

          updated_at:
            new Date().toISOString(),
        }

        const { error } =
          await supabase
            .from("stock")
            .update(payload)
            .eq(
              "id",
              editingId
            )
            .eq(
              "etablissement_id",
              establishmentId
            )

        if (error) {
          throw error
        }

        setMessage(
          "Produit modifié avec succès. La quantité n'a pas été modifiée."
        )
      }

      // =========================
      // NOUVEAU PRODUIT
      // =========================

      else {
        const payload = {
          nom: form.nom.trim(),

          categorie:
            form.categorie.trim() ||
            null,

          unite:
            form.unite.trim() ||
            "pièce",

          quantite,

          seuil_alerte:
            seuilAlerte,

          prix_achat:
            prixAchat,

          prix_vente:
            prixVente,

          devise:
            form.devise,

          description:
            form.description.trim() ||
            null,

          actif: true,

          etablissement_id:
            establishmentId,
        }

        const { data, error } =
          await supabase
            .from("stock")
            .insert(payload)
            .select()
            .single()

        if (error) {
          throw error
        }

        // Si le produit est créé avec une quantité initiale,
        // on essaie de créer une trace d'entrée.
        if (
          data &&
          quantite > 0
        ) {
          const {
            error:
              mouvementError,
          } = await supabase.rpc(
            "effectuer_mouvement_stock",
            {
              p_stock_id:
                data.id,

              p_type_mouvement:
                "ajustement",

              p_quantite:
                quantite,

              p_motif:
                "Stock initial lors de la création du produit",
            }
          )

          // On ne bloque pas le produit si la trace
          // automatique n'est pas disponible.
          if (mouvementError) {
            console.warn(
              "Trace initiale non enregistrée :",
              mouvementError
            )
          }
        }

        setMessage(
          "Produit ajouté avec succès."
        )
      }

      closeForm()

      await loadStock()

      if (showHistorique) {
        await loadHistorique()
      }
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Une erreur est survenue."
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================
  // SUPPRIMER / DÉSACTIVER
  // =========================

  const handleDelete = async (
    item: StockItem
  ) => {
    const confirmed =
      window.confirm(
        `Voulez-vous désactiver le produit "${item.nom}" ?\n\nLe produit ne sera plus proposé dans les nouvelles ventes, mais son historique sera conservé.`
      )

    if (!confirmed) {
      return
    }

    try {
      setError("")
      setMessage("")

      const { error } =
        await supabase
          .from("stock")
          .update({
            actif: false,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            item.id
          )
          .eq(
            "etablissement_id",
            establishmentId
          )

      if (error) {
        throw error
      }

      setMessage(
        "Produit désactivé avec succès. Son historique est conservé."
      )

      await loadStock()
    } catch (err: any) {
      console.error(err)

      setError(
        err?.message ||
          "Impossible de désactiver le produit."
      )
    }
  }

  // =========================
  // HISTORIQUE
  // =========================

  const toggleHistorique = async () => {
    setMessage("")
    setError("")

    if (!showHistorique) {
      await loadHistorique()
    }

    setShowHistorique(
      (previous) => !previous
    )
  }

  // =========================
  // FORMATAGE
  // =========================

  const formatNumber = (
    value: number
  ) => {
    return new Intl.NumberFormat(
      "fr-FR",
      {
        maximumFractionDigits: 2,
      }
    ).format(value)
  }

  const formatMoney = (
    value: number,
    devise: "CDF" | "USD"
  ) => {
    return `${formatNumber(
      value
    )} ${devise}`
  }

  const formatDate = (
    value: string
  ) => {
    return new Intl.DateTimeFormat(
      "fr-FR",
      {
        dateStyle: "short",
        timeStyle: "short",
      }
    ).format(
      new Date(value)
    )
  }

  const getMouvementLabel = (
    type: MouvementStock["type_mouvement"]
  ) => {
    if (type === "entree") {
      return "➕ Entrée"
    }

    if (type === "sortie") {
      return "➖ Sortie"
    }

    return "🔄 Ajustement"
  }

  const getMouvementColor = (
    type: MouvementStock["type_mouvement"]
  ) => {
    if (type === "entree") {
      return "#166534"
    }

    if (type === "sortie") {
      return "#991b1b"
    }

    return "#92400e"
  }

  const getMouvementBackground = (
    type: MouvementStock["type_mouvement"]
  ) => {
    if (type === "entree") {
      return "#dcfce7"
    }

    if (type === "sortie") {
      return "#fee2e2"
    }

    return "#fef3c7"
  }

  const getProductName = (
    stockId: string
  ) => {
    const item =
      stockTous.find(
        (product) =>
          product.id === stockId
      )

    return (
      item?.nom ||
      "Produit supprimé"
    )
  }

  // =========================
  // INTERFACE
  // =========================

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fa",
        padding: "24px",
        fontFamily:
          "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1500px",
          margin: "0 auto",
        }}
      >
        {/* =========================
            HEADER
        ========================= */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            alignItems: "center",
            gap: "16px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <button
              onClick={onBack}
              style={{
                border: "none",
                background:
                  "transparent",
                cursor: "pointer",
                padding: 0,
                marginBottom:
                  "8px",
                color: "#2563eb",
                fontWeight: 600,
              }}
            >
              ← Retour
            </button>

            <h1
              style={{
                margin: 0,
                fontSize: "30px",
              }}
            >
              📦 Gestion du Stock
            </h1>

            <p
              style={{
                marginTop: "6px",
                color: "#64748b",
              }}
            >
              Gérez vos produits,
              quantités, prix,
              entrées, sorties,
              ajustements et alertes.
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
              onClick={toggleHistorique}
              style={{
                border:
                  "1px solid #cbd5e1",
                borderRadius: "10px",
                padding:
                  "12px 18px",
                background:
                  "#ffffff",
                color: "#334155",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              📋{" "}
              {showHistorique
                ? "Masquer l'historique"
                : "Historique"}
            </button>

            <button
              onClick={openCreateForm}
              style={{
                border: "none",
                borderRadius: "10px",
                padding:
                  "12px 18px",
                background:
                  "#2563eb",
                color: "white",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              + Ajouter un produit
            </button>
          </div>
        </div>

        {/* =========================
            MESSAGES
        ========================= */}

        {message && (
          <div
            style={{
              background:
                "#dcfce7",
              color: "#166534",
              padding:
                "12px 16px",
              borderRadius: "8px",
              marginBottom:
                "16px",
            }}
          >
            ✅ {message}
          </div>
        )}

        {error && (
          <div
            style={{
              background:
                "#fee2e2",
              color: "#991b1b",
              padding:
                "12px 16px",
              borderRadius: "8px",
              marginBottom:
                "16px",
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* =========================
            STATISTIQUES
        ========================= */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              📦 Produits
            </div>

            <strong
              style={{
                fontSize: "28px",
              }}
            >
              {totalProduits}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Produits actifs
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              🔢 Stock disponible
            </div>

            <strong
              style={{
                fontSize: "28px",
              }}
            >
              {formatNumber(
                totalUnites
              )}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Toutes unités confondues
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              ➕ Entrées
            </div>

            <strong
              style={{
                fontSize: "28px",
                color: "#16a34a",
              }}
            >
              {formatNumber(
                totalEntrees
              )}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Mouvements enregistrés
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              ➖ Sorties
            </div>

            <strong
              style={{
                fontSize: "28px",
                color: "#dc2626",
              }}
            >
              {formatNumber(
                totalSorties
              )}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Mouvements enregistrés
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              ⚠️ Stock faible
            </div>

            <strong
              style={{
                fontSize: "28px",
                color:
                  stockFaible > 0
                    ? "#dc2626"
                    : "#16a34a",
              }}
            >
              {stockFaible}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Sous le seuil d'alerte
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              💰 Valeur CDF
            </div>

            <strong
              style={{
                fontSize: "19px",
              }}
            >
              {formatMoney(
                valeurStockCDF,
                "CDF"
              )}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Au prix d'achat
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              💵 Valeur USD
            </div>

            <strong
              style={{
                fontSize: "19px",
              }}
            >
              {formatMoney(
                valeurStockUSD,
                "USD"
              )}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Au prix d'achat
            </div>
          </div>

          <div style={statCardStyle}>
            <div
              style={
                statTitleStyle
              }
            >
              🔄 Ajustements
            </div>

            <strong
              style={{
                fontSize: "28px",
                color: "#d97706",
              }}
            >
              {totalAjustements}
            </strong>

            <div
              style={
                statDescriptionStyle
              }
            >
              Corrections d'inventaire
            </div>
          </div>
        </div>

        {/* =========================
            ALERTE STOCK FAIBLE
        ========================= */}

        {stockFaible > 0 && (
          <div
            style={{
              background:
                "#fff7ed",
              border:
                "1px solid #fed7aa",
              borderRadius: "12px",
              padding: "16px",
              marginBottom:
                "24px",
            }}
          >
            <div
              style={{
                fontWeight: 700,
                color: "#9a3412",
                marginBottom:
                  "8px",
              }}
            >
              ⚠️ Attention : certains produits
              ont atteint leur seuil d'alerte
            </div>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              {stock
                .filter(
                  (item) =>
                    Number(
                      item.quantite
                    ) <=
                    Number(
                      item.seuil_alerte
                    )
                )
                .map(
                  (item) => (
                    <span
                      key={item.id}
                      style={{
                        background:
                          "#fee2e2",
                        color:
                          "#991b1b",
                        padding:
                          "6px 10px",
                        borderRadius:
                          "8px",
                        fontSize:
                          "13px",
                        fontWeight:
                          600,
                      }}
                    >
                      {item.nom} :{" "}
                      {formatNumber(
                        Number(
                          item.quantite
                        )
                      )}{" "}
                      {item.unite}
                    </span>
                  )
                )}
            </div>
          </div>
        )}

        {/* =========================
            FORMULAIRE PRODUIT
        ========================= */}

        {showForm && (
          <div
            style={{
              background:
                "white",
              borderRadius:
                "12px",
              padding: "24px",
              marginBottom:
                "24px",
              boxShadow:
                "0 2px 8px rgba(0,0,0,0.06)",
            }}
          >
            <h2
              style={{
                marginTop: 0,
              }}
            >
              {editingId
                ? "✏️ Modifier le produit"
                : "➕ Ajouter un produit"}
            </h2>

            {editingId && (
              <div
                style={{
                  background:
                    "#eff6ff",
                  color:
                    "#1d4ed8",
                  padding:
                    "12px 14px",
                  borderRadius:
                    "8px",
                  marginBottom:
                    "18px",
                  fontSize:
                    "14px",
                }}
              >
                ℹ️ La quantité ne peut
                pas être modifiée ici.
                Utilisez les boutons
                <strong>
                  {" "}
                  Entrée, Sortie ou Ajustement
                </strong>{" "}
                afin de conserver
                l'historique des mouvements.
              </div>
            )}

            <form
              onSubmit={
                handleSubmit
              }
            >
              <div
                style={{
                  display:
                    "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                <label
                  style={
                    labelStyle
                  }
                >
                  Nom du produit *

                  <input
                    style={
                      inputStyle
                    }
                    value={
                      form.nom
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "nom",
                        e.target
                          .value
                      )
                    }
                    required
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Catégorie

                  <input
                    style={
                      inputStyle
                    }
                    value={
                      form.categorie
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "categorie",
                        e.target
                          .value
                      )
                    }
                    placeholder="Boissons"
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Unité

                  <input
                    style={
                      inputStyle
                    }
                    value={
                      form.unite
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "unite",
                        e.target
                          .value
                      )
                    }
                    placeholder="pièce"
                    required
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Quantité initiale
                  {editingId &&
                    " / actuelle"}

                  <input
                    style={{
                      ...inputStyle,
                      background:
                        editingId
                          ? "#f1f5f9"
                          : "#ffffff",
                      cursor:
                        editingId
                          ? "not-allowed"
                          : "text",
                    }}
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.quantite
                    }
                    disabled={
                      !!editingId
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "quantite",
                        e.target
                          .value
                      )
                    }
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Seuil d'alerte

                  <input
                    style={
                      inputStyle
                    }
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.seuil_alerte
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "seuil_alerte",
                        e.target
                          .value
                      )
                    }
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Prix d'achat

                  <input
                    style={
                      inputStyle
                    }
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.prix_achat
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "prix_achat",
                        e.target
                          .value
                      )
                    }
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Prix de vente

                  <input
                    style={
                      inputStyle
                    }
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.prix_vente
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "prix_vente",
                        e.target
                          .value
                      )
                    }
                  />
                </label>

                <label
                  style={
                    labelStyle
                  }
                >
                  Devise

                  <select
                    style={
                      inputStyle
                    }
                    value={
                      form.devise
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "devise",
                        e.target
                          .value as
                          | "CDF"
                          | "USD"
                      )
                    }
                  >
                    <option value="CDF">
                      CDF
                    </option>

                    <option value="USD">
                      USD
                    </option>
                  </select>
                </label>

                <label
                  style={{
                    ...labelStyle,
                    gridColumn:
                      "1 / -1",
                  }}
                >
                  Description

                  <textarea
                    style={
                      inputStyle
                    }
                    value={
                      form.description
                    }
                    onChange={(
                      e
                    ) =>
                      updateForm(
                        "description",
                        e.target
                          .value
                      )
                    }
                    rows={3}
                  />
                </label>
              </div>

              <div
                style={{
                  display:
                    "flex",
                  gap: "10px",
                  marginTop:
                    "20px",
                  flexWrap:
                    "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={
                    saving
                  }
                  style={{
                    ...primaryActionStyle,
                    background:
                      "#16a34a",
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Ajouter le produit"}
                </button>

                <button
                  type="button"
                  onClick={
                    closeForm
                  }
                  style={
                    secondaryActionStyle
                  }
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        )}

        {/* =========================
            FORMULAIRE MOUVEMENT
        ========================= */}

        {showMouvementForm &&
          mouvementStock && (
            <div
              style={{
                background:
                  "white",
                borderRadius:
                  "12px",
                padding: "24px",
                marginBottom:
                  "24px",
                boxShadow:
                  "0 2px 8px rgba(0,0,0,0.06)",
                border:
                  "2px solid #2563eb",
              }}
            >
              <h2
                style={{
                  marginTop: 0,
                  marginBottom:
                    "8px",
                }}
              >
                📦 Mouvement de stock
              </h2>

              <p
                style={{
                  color:
                    "#64748b",
                  marginTop: 0,
                }}
              >
                Produit :{" "}
                <strong>
                  {
                    mouvementStock.nom
                  }
                </strong>
                {" — "}
                Stock actuel :{" "}
                <strong>
                  {formatNumber(
                    Number(
                      mouvementStock.quantite
                    )
                  )}{" "}
                  {
                    mouvementStock.unite
                  }
                </strong>
              </p>

              <form
                onSubmit={
                  handleMouvement
                }
              >
                <div
                  style={{
                    display:
                      "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "16px",
                  }}
                >
                  <label
                    style={
                      labelStyle
                    }
                  >
                    Type de mouvement

                    <select
                      style={
                        inputStyle
                      }
                      value={
                        mouvementForm.type
                      }
                      onChange={(
                        e
                      ) =>
                        updateMouvementForm(
                          "type",
                          e.target
                            .value
                        )
                      }
                    >
                      <option value="entree">
                        ➕ Entrée
                      </option>

                      <option value="sortie">
                        ➖ Sortie
                      </option>

                      <option value="ajustement">
                        🔄 Ajustement
                      </option>
                    </select>
                  </label>

                  <label
                    style={
                      labelStyle
                    }
                  >
                    {mouvementForm.type ===
                    "ajustement"
                      ? "Nouvelle quantité"
                      : "Quantité"}

                    <input
                      style={
                        inputStyle
                      }
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        mouvementForm.quantite
                      }
                      onChange={(
                        e
                      ) =>
                        updateMouvementForm(
                          "quantite",
                          e.target
                            .value
                        )
                      }
                      required
                    />
                  </label>

                  <label
                    style={{
                      ...labelStyle,
                      gridColumn:
                        "1 / -1",
                    }}
                  >
                    Motif / Observation

                    <textarea
                      style={
                        inputStyle
                      }
                      rows={3}
                      value={
                        mouvementForm.motif
                      }
                      onChange={(
                        e
                      ) =>
                        updateMouvementForm(
                          "motif",
                          e.target
                            .value
                        )
                      }
                      placeholder={
                        mouvementForm.type ===
                        "entree"
                          ? "Ex. Achat fournisseur"
                          : mouvementForm.type ===
                              "sortie"
                            ? "Ex. Vente, casse, perte..."
                            : "Ex. Inventaire / correction de quantité"
                      }
                    />
                  </label>
                </div>

                <div
                  style={{
                    marginTop:
                      "18px",
                    padding:
                      "14px",
                    background:
                      "#f8fafc",
                    borderRadius:
                      "8px",
                  }}
                >
                  <strong>
                    {mouvementForm.type ===
                    "ajustement"
                      ? "Nouvelle quantité : "
                      : "Nouvelle quantité estimée : "}
                  </strong>

                  {mouvementForm.quantite &&
                  !Number.isNaN(
                    Number(
                      mouvementForm.quantite
                    )
                  ) ? (
                    <span>
                      {" "}
                      {formatNumber(
                        mouvementForm.type ===
                          "entree"
                          ? Number(
                              mouvementStock.quantite
                            ) +
                              Number(
                                mouvementForm.quantite
                              )
                          : mouvementForm.type ===
                              "sortie"
                            ? Number(
                                mouvementStock.quantite
                              ) -
                                Number(
                                  mouvementForm.quantite
                                )
                            : Number(
                                mouvementForm.quantite
                              )
                      )}{" "}
                      {
                        mouvementStock.unite
                      }
                    </span>
                  ) : (
                    <span>
                      —{" "}
                      {
                        mouvementStock.unite
                      }
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display:
                      "flex",
                    gap: "10px",
                    marginTop:
                      "20px",
                    flexWrap:
                      "wrap",
                  }}
                >
                  <button
                    type="submit"
                    disabled={
                      savingMouvement
                    }
                    style={{
                      ...primaryActionStyle,
                      background:
                        mouvementForm.type ===
                        "entree"
                          ? "#16a34a"
                          : mouvementForm.type ===
                              "sortie"
                            ? "#dc2626"
                            : "#d97706",
                    }}
                  >
                    {savingMouvement
                      ? "Enregistrement..."
                      : "Enregistrer le mouvement"}
                  </button>

                  <button
                    type="button"
                    onClick={
                      closeMouvementForm
                    }
                    style={
                      secondaryActionStyle
                    }
                  >
                    Annuler
                  </button>
                </div>
              </form>
            </div>
          )}

        {/* =========================
            HISTORIQUE
        ========================= */}

        {showHistorique && (
          <div
            style={{
              background:
                "white",
              borderRadius:
                "12px",
              padding: "20px",
              marginBottom:
                "24px",
              boxShadow:
                "0 2px 8px rgba(0,0,0,0.06)",
            }}
          >
            <div
              style={{
                display:
                  "flex",
                justifyContent:
                  "space-between",
                alignItems:
                  "center",
                gap: "10px",
                marginBottom:
                  "16px",
                flexWrap:
                  "wrap",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                  }}
                >
                  📋 Historique des mouvements
                </h2>

                <p
                  style={{
                    margin:
                      "6px 0 0",
                    color:
                      "#64748b",
                  }}
                >
                  Toutes les entrées,
                  sorties et
                  corrections de stock.
                </p>
              </div>

              <button
                onClick={
                  loadHistorique
                }
                style={
                  secondaryActionStyle
                }
              >
                🔄 Actualiser
              </button>
            </div>

            {loadingHistorique ? (
              <div
                style={{
                  padding:
                    "30px",
                  textAlign:
                    "center",
                }}
              >
                Chargement de
                l'historique...
              </div>
            ) : mouvements.length ===
              0 ? (
              <div
                style={{
                  padding:
                    "30px",
                  textAlign:
                    "center",
                  color:
                    "#64748b",
                  background:
                    "#f8fafc",
                  borderRadius:
                    "8px",
                }}
              >
                Aucun mouvement
                enregistré.
              </div>
            ) : (
              <div
                style={{
                  overflowX:
                    "auto",
                }}
              >
                <table
                  style={{
                    width:
                      "100%",
                    borderCollapse:
                      "collapse",
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Date
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Produit
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Type
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Quantité
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Avant
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Après
                      </th>

                      <th
                        style={
                          tableHeaderStyle
                        }
                      >
                        Motif
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {mouvements.map(
                      (
                        mouvement
                      ) => (
                        <tr
                          key={
                            mouvement.id
                          }
                        >
                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            {formatDate(
                              mouvement.created_at
                            )}
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            <strong>
                              {getProductName(
                                mouvement.stock_id
                              )}
                            </strong>
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            <span
                              style={{
                                background:
                                  getMouvementBackground(
                                    mouvement.type_mouvement
                                  ),
                                color:
                                  getMouvementColor(
                                    mouvement.type_mouvement
                                  ),
                                padding:
                                  "5px 8px",
                                borderRadius:
                                  "6px",
                                fontSize:
                                  "12px",
                                fontWeight:
                                  600,
                              }}
                            >
                              {getMouvementLabel(
                                mouvement.type_mouvement
                              )}
                            </span>
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            {formatNumber(
                              Number(
                                mouvement.quantite
                              )
                            )}
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            {formatNumber(
                              Number(
                                mouvement.ancienne_quantite
                              )
                            )}
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            <strong>
                              {formatNumber(
                                Number(
                                  mouvement.nouvelle_quantite
                                )
                              )}
                            </strong>
                          </td>

                          <td
                            style={
                              tableCellStyle
                            }
                          >
                            {mouvement.motif ||
                              "—"}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* =========================
            FILTRES
        ========================= */}

        <div
          style={{
            background:
              "white",
            borderRadius:
              "12px",
            padding: "16px",
            marginBottom:
              "16px",
            display:
              "flex",
            gap: "12px",
            flexWrap:
              "wrap",
          }}
        >
          <input
            value={search}
            onChange={(e) =>
              setSearch(
                e.target.value
              )
            }
            placeholder="🔎 Rechercher un produit..."
            style={{
              ...inputStyle,
              flex: 1,
              minWidth:
                "240px",
            }}
          />

          <select
            value={
              categoryFilter
            }
            onChange={(e) =>
              setCategoryFilter(
                e.target.value
              )
            }
            style={{
              ...inputStyle,
              width:
                "auto",
              minWidth:
                "160px",
            }}
          >
            {categories.map(
              (
                category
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
              )
            )}
          </select>
        </div>

        {/* =========================
            TABLEAU STOCK
        ========================= */}

        <div
          style={{
            background:
              "white",
            borderRadius:
              "12px",
            overflow:
              "auto",
            boxShadow:
              "0 2px 8px rgba(0,0,0,0.06)",
          }}
        >
          {loading ? (
            <div
              style={{
                padding:
                  "40px",
                textAlign:
                  "center",
              }}
            >
              Chargement du stock...
            </div>
          ) : filteredStock.length ===
            0 ? (
            <div
              style={{
                padding:
                  "40px",
                textAlign:
                  "center",
                color:
                  "#64748b",
              }}
            >
              Aucun produit
              trouvé.
            </div>
          ) : (
            <table
              style={{
                width:
                  "100%",
                borderCollapse:
                  "collapse",
              }}
            >
              <thead>
                <tr>
                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Produit
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Catégorie
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Disponible
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Seuil
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Prix achat
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Prix vente
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Devise
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Statut
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Mouvements
                  </th>

                  <th
                    style={
                      tableHeaderStyle
                    }
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStock.map(
                  (item) => {
                    const quantite =
                      Number(
                        item.quantite
                      )

                    const seuil =
                      Number(
                        item.seuil_alerte
                      )

                    const faible =
                      quantite <=
                      seuil

                    const rupture =
                      quantite === 0

                    return (
                      <tr
                        key={
                          item.id
                        }
                      >
                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          <strong>
                            {
                              item.nom
                            }
                          </strong>

                          {item.description && (
                            <div
                              style={{
                                color:
                                  "#94a3b8",
                                fontSize:
                                  "12px",
                                marginTop:
                                  "4px",
                              }}
                            >
                              {
                                item.description
                              }
                            </div>
                          )}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          {item.categorie ||
                            "—"}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          <strong
                            style={{
                              color:
                                rupture
                                  ? "#dc2626"
                                  : faible
                                    ? "#d97706"
                                    : "#166534",
                            }}
                          >
                            {formatNumber(
                              quantite
                            )}
                          </strong>{" "}
                          {item.unite}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          {formatNumber(
                            seuil
                          )}{" "}
                          {item.unite}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          {formatNumber(
                            Number(
                              item.prix_achat
                            )
                          )}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          {formatNumber(
                            Number(
                              item.prix_vente
                            )
                          )}
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          <span
                            style={{
                              background:
                                item.devise ===
                                "CDF"
                                  ? "#eff6ff"
                                  : "#f0fdf4",
                              color:
                                item.devise ===
                                "CDF"
                                  ? "#1d4ed8"
                                  : "#166534",
                              padding:
                                "5px 8px",
                              borderRadius:
                                "6px",
                              fontSize:
                                "12px",
                              fontWeight:
                                700,
                            }}
                          >
                            {item.devise}
                          </span>
                        </td>

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          {rupture ? (
                            <span
                              style={{
                                background:
                                  "#dc2626",
                                color:
                                  "white",
                                padding:
                                  "5px 8px",
                                borderRadius:
                                  "6px",
                                fontSize:
                                  "12px",
                                fontWeight:
                                  700,
                              }}
                            >
                              🚫 RUPTURE
                            </span>
                          ) : faible ? (
                            <span
                              style={{
                                background:
                                  "#fee2e2",
                                color:
                                  "#991b1b",
                                padding:
                                  "5px 8px",
                                borderRadius:
                                  "6px",
                                fontSize:
                                  "12px",
                                fontWeight:
                                  600,
                              }}
                            >
                              ⚠️ STOCK FAIBLE
                            </span>
                          ) : (
                            <span
                              style={{
                                background:
                                  "#dcfce7",
                                color:
                                  "#166534",
                                padding:
                                  "5px 8px",
                                borderRadius:
                                  "6px",
                                fontSize:
                                  "12px",
                                fontWeight:
                                  600,
                              }}
                            >
                              ✓ NORMAL
                            </span>
                          )}
                        </td>

                        {/* MOUVEMENTS */}

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          <div
                            style={{
                              display:
                                "flex",
                              gap:
                                "6px",
                              flexWrap:
                                "wrap",
                            }}
                          >
                            <button
                              onClick={() =>
                                openMouvementForm(
                                  item,
                                  "entree"
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  "#16a34a",
                                color:
                                  "white",
                                padding:
                                  "7px 9px",
                                borderRadius:
                                  "6px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  600,
                              }}
                              title="Entrée de stock"
                            >
                              ➕
                            </button>

                            <button
                              onClick={() =>
                                openMouvementForm(
                                  item,
                                  "sortie"
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  "#dc2626",
                                color:
                                  "white",
                                padding:
                                  "7px 9px",
                                borderRadius:
                                  "6px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  600,
                              }}
                              title="Sortie de stock"
                            >
                              ➖
                            </button>

                            <button
                              onClick={() =>
                                openMouvementForm(
                                  item,
                                  "ajustement"
                                )
                              }
                              style={{
                                border:
                                  "none",
                                background:
                                  "#d97706",
                                color:
                                  "white",
                                padding:
                                  "7px 9px",
                                borderRadius:
                                  "6px",
                                cursor:
                                  "pointer",
                                fontWeight:
                                  600,
                              }}
                              title="Ajustement de stock"
                            >
                              🔄
                            </button>
                          </div>
                        </td>

                        {/* ACTIONS */}

                        <td
                          style={
                            tableCellStyle
                          }
                        >
                          <div
                            style={{
                              display:
                                "flex",
                              gap:
                                "6px",
                            }}
                          >
                            <button
                              onClick={() =>
                                openEditForm(
                                  item
                                )
                              }
                              style={{
                                border:
                                  "1px solid #cbd5e1",
                                background:
                                  "white",
                                padding:
                                  "7px 9px",
                                borderRadius:
                                  "6px",
                                cursor:
                                  "pointer",
                              }}
                              title="Modifier les informations"
                            >
                              ✏️
                            </button>

                            <button
                              onClick={() =>
                                handleDelete(
                                  item
                                )
                              }
                              style={{
                                border:
                                  "1px solid #fecaca",
                                background:
                                  "#fff1f2",
                                padding:
                                  "7px 9px",
                                borderRadius:
                                  "6px",
                                cursor:
                                  "pointer",
                              }}
                              title="Désactiver le produit"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  }
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* =========================
            INFORMATION BAS DE PAGE
        ========================= */}

        <div
          style={{
            marginTop:
              "18px",
            padding:
              "14px 16px",
            background:
              "#eff6ff",
            color:
              "#1e40af",
            borderRadius:
              "10px",
            fontSize:
              "13px",
          }}
        >
          💡 <strong>Important :</strong>{" "}
          les ventes enregistrées
          par le module Ventes doivent
          utiliser le système
          d'enregistrement prévu afin
          que le stock soit
          automatiquement diminué et
          que le mouvement de sortie
          soit conservé dans
          l'historique.
        </div>
      </div>
    </div>
  )
}

/* =========================
   STYLES
   ========================= */

const statCardStyle = {
  background: "white",
  borderRadius: "12px",
  padding: "20px",
  boxShadow:
    "0 2px 8px rgba(0,0,0,0.06)",
}

const statTitleStyle = {
  color: "#64748b",
  fontSize: "14px",
  marginBottom: "8px",
  fontWeight: 600,
}

const statDescriptionStyle = {
  color: "#94a3b8",
  fontSize: "12px",
  marginTop: "6px",
}

const labelStyle = {
  display: "flex",
  flexDirection:
    "column" as const,
  gap: "7px",
  fontWeight: 600,
  color: "#334155",
}

const inputStyle = {
  padding:
    "10px 12px",
  border:
    "1px solid #cbd5e1",
  borderRadius:
    "8px",
  fontSize:
    "14px",
  outline: "none",
  background:
    "#ffffff",
  color:
    "#111827",
}

const primaryActionStyle = {
  border: "none",
  borderRadius:
    "8px",
  padding:
    "11px 18px",
  color: "white",
  cursor:
    "pointer",
  fontWeight:
    600,
}

const secondaryActionStyle = {
  border:
    "1px solid #cbd5e1",
  borderRadius:
    "8px",
  padding:
    "11px 18px",
  background:
    "white",
  color:
    "#334155",
  cursor:
    "pointer",
  fontWeight:
    600,
}

const tableHeaderStyle = {
  textAlign:
    "left" as const,
  padding:
    "12px",
  background:
    "#f8fafc",
  borderBottom:
    "1px solid #e5e7eb",
  fontSize:
    "13px",
  color:
    "#475569",
  whiteSpace:
    "nowrap" as const,
}

const tableCellStyle = {
  padding:
    "12px",
  borderBottom:
    "1px solid #e5e7eb",
  color:
    "#334155",
  fontSize:
    "14px",
}