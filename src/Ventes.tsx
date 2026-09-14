import {
  useEffect,
  useMemo,
  useState,
} from "react"
import { supabase } from "./lib/supabaseClient"

type VentesProps = {
  establishmentId: string
}

type StockItem = {
  id: string
  nom: string
  categorie: string | null
  unite: string | null
  quantite: number
  seuil_alerte: number
  prix_achat: number
  prix_vente: number
  devise: string
  description: string | null
  actif: boolean
}

type Client = {
  id: string
  nom: string
  postnom?: string | null
  prenom?: string | null
  telephone?: string | null
}

type CartItem = {
  stock_id: string
  nom: string
  unite: string
  quantite: number
  prix_unitaire: number
  devise: string
}

type Vente = {
  id: string
  etablissement_id: string
  utilisateur_id: string | null
  client_id: string | null
  numero_vente: string
  numero_facture: string
  date_vente: string
  devise: string
  sous_total: number
  remise: number
  montant_paye: number
  reste_a_payer: number
  mode_paiement: string | null
  statut: string
  notes: string | null
  created_at: string
}

type VenteLine = {
  id: string
  vente_id: string
  stock_id: string
  nom_produit: string
  unite: string
  quantite: number
  prix_unitaire: number
  total_ligne: number
  devise: string
}

const formatMoney = (value: number, devise = "CDF") => {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value || 0)) + ` ${devise}`
}

const getClientName = (client: Client) => {
  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ")
}

const getStatusLabel = (statut: string) => {
  switch (statut) {
    case "payee":
      return "Payée"
    case "partiellement_payee":
      return "Partiellement payée"
    case "credit":
      return "Crédit"
    default:
      return statut
  }
}

const getStatusClass = (statut: string) => {
  switch (statut) {
    case "payee":
      return "status-paid"
    case "partiellement_payee":
      return "status-partial"
    case "credit":
      return "status-credit"
    default:
      return "status-default"
  }
}

export default function Ventes({
  establishmentId,
}: VentesProps) {
  const [stock, setStock] = useState<StockItem[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [ventes, setVentes] = useState<Vente[]>([])
  const [selectedVente, setSelectedVente] = useState<Vente | null>(null)
  const [selectedVenteLines, setSelectedVenteLines] = useState<VenteLine[]>([])

  const [cart, setCart] = useState<CartItem[]>([])

  const [searchProduct, setSearchProduct] = useState("")
  const [searchClient, setSearchClient] = useState("")
  const [searchVente, setSearchVente] = useState("")

  const [selectedProductId, setSelectedProductId] = useState("")
  const [selectedClientId, setSelectedClientId] = useState("")

  const [devise, setDevise] = useState("CDF")
  const [quantite, setQuantite] = useState(1)
  const [remise, setRemise] = useState(0)
  const [montantPaye, setMontantPaye] = useState(0)

  const [modePaiement, setModePaiement] = useState("Espèces")
  const [referencePaiement, setReferencePaiement] = useState("")

  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [message, setMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")

  const [showNewSale, setShowNewSale] = useState(true)
  const [showDetails, setShowDetails] = useState(false)

  // ============================================================
  // CHARGEMENT DES DONNÉES
  // ============================================================

  const loadStock = async () => {
    const { data, error } = await supabase
      .from("stock")
      .select(`
        id,
        nom,
        categorie,
        unite,
        quantite,
        seuil_alerte,
        prix_achat,
        prix_vente,
        devise,
        description,
        actif
      `)
      .eq("etablissement_id", establishmentId)
      .eq("actif", true)
      .order("nom", { ascending: true })

    if (error) {
      console.error("Erreur stock :", error)
      setErrorMessage("Impossible de charger le stock.")
      return
    }

    setStock(data || [])
  }

  const loadClients = async () => {
    const { data, error } = await supabase
      .from("clients")
      .select(`
        id,
        nom,
        postnom,
        prenom,
        telephone
      `)
      .eq("etablissement_id", establishmentId)
      .order("nom", { ascending: true })

    if (error) {
      console.error("Erreur clients :", error)

      // On ne bloque pas les ventes si les clients
      // ne sont pas disponibles.
      setClients([])
      return
    }

    setClients(data || [])
  }

  const loadVentes = async () => {
    const { data, error } = await supabase
      .from("ventes")
      .select(`
        id,
        etablissement_id,
        utilisateur_id,
        client_id,
        numero_vente,
        numero_facture,
        date_vente,
        devise,
        sous_total,
        remise,
        montant_paye,
        reste_a_payer,
        mode_paiement,
        statut,
        notes,
        created_at
      `)
      .eq("etablissement_id", establishmentId)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Erreur ventes :", error)
      setErrorMessage("Impossible de charger l'historique des ventes.")
      return
    }

    setVentes(data || [])
  }

  const loadData = async () => {
    setLoadingData(true)
    setErrorMessage("")

    await Promise.all([
      loadStock(),
      loadClients(),
      loadVentes(),
    ])

    setLoadingData(false)
  }

  useEffect(() => {
    if (!establishmentId) return

    loadData()
  }, [establishmentId])

  // ============================================================
  // PRODUITS FILTRÉS
  // ============================================================

  const filteredProducts = useMemo(() => {
    const search = searchProduct.trim().toLowerCase()

    return stock.filter((product) => {
      const matchesSearch =
        !search ||
        product.nom.toLowerCase().includes(search) ||
        (product.categorie || "").toLowerCase().includes(search)

      const matchesCurrency =
        product.devise.toUpperCase() === devise.toUpperCase()

      return matchesSearch && matchesCurrency
    })
  }, [stock, searchProduct, devise])

  // ============================================================
  // CLIENTS FILTRÉS
  // ============================================================

  const filteredClients = useMemo(() => {
    const search = searchClient.trim().toLowerCase()

    return clients.filter((client) => {
      const name = getClientName(client).toLowerCase()
      const phone = (client.telephone || "").toLowerCase()

      return (
        !search ||
        name.includes(search) ||
        phone.includes(search)
      )
    })
  }, [clients, searchClient])

  // ============================================================
  // TOTAL PANIER
  // ============================================================

  const sousTotal = useMemo(() => {
    return cart.reduce(
      (total, item) =>
        total + item.quantite * item.prix_unitaire,
      0
    )
  }, [cart])

  const remiseValue = Math.max(
    0,
    Math.min(Number(remise) || 0, sousTotal)
  )

  const total = Math.max(
    0,
    sousTotal - remiseValue
  )

  const reste = Math.max(
    0,
    total - (Number(montantPaye) || 0)
  )

  const statutCalcule = useMemo(() => {
    if (total <= 0) return "credit"

    if (Number(montantPaye) >= total) {
      return "payee"
    }

    if (Number(montantPaye) > 0) {
      return "partiellement_payee"
    }

    return "credit"
  }, [total, montantPaye])

  // ============================================================
  // AJOUTER PRODUIT AU PANIER
  // ============================================================

  const addProductToCart = () => {
    setErrorMessage("")
    setMessage("")

    if (!selectedProductId) {
      setErrorMessage("Sélectionnez un produit.")
      return
    }

    const product = stock.find(
      (item) => item.id === selectedProductId
    )

    if (!product) {
      setErrorMessage("Produit introuvable.")
      return
    }

    const qty = Number(quantite)

    if (!Number.isFinite(qty) || qty <= 0) {
      setErrorMessage("La quantité doit être supérieure à 0.")
      return
    }

    const existing = cart.find(
      (item) => item.stock_id === product.id
    )

    const newQuantity =
      (existing?.quantite || 0) + qty

    if (newQuantity > Number(product.quantite)) {
      setErrorMessage(
        `Stock insuffisant. Disponible : ${product.quantite} ${product.unite || ""}.`
      )
      return
    }

    if (existing) {
      setCart((current) =>
        current.map((item) =>
          item.stock_id === product.id
            ? {
                ...item,
                quantite: newQuantity,
              }
            : item
        )
      )
    } else {
      setCart((current) => [
        ...current,
        {
          stock_id: product.id,
          nom: product.nom,
          unite: product.unite || "unité",
          quantite: qty,
          prix_unitaire: Number(product.prix_vente),
          devise: product.devise,
        },
      ])
    }

    setSelectedProductId("")
    setQuantite(1)
    setSearchProduct("")
  }

  // ============================================================
  // MODIFIER QUANTITÉ
  // ============================================================

  const updateCartQuantity = (
    stockId: string,
    value: number
  ) => {
    const product = stock.find(
      (item) => item.id === stockId
    )

    if (!product) return

    if (value <= 0) {
      removeFromCart(stockId)
      return
    }

    if (value > Number(product.quantite)) {
      setErrorMessage(
        `Stock insuffisant pour ${product.nom}. Disponible : ${product.quantite}.`
      )
      return
    }

    setCart((current) =>
      current.map((item) =>
        item.stock_id === stockId
          ? {
              ...item,
              quantite: value,
            }
          : item
      )
    )

    setErrorMessage("")
  }

  // ============================================================
  // SUPPRIMER PRODUIT
  // ============================================================

  const removeFromCart = (stockId: string) => {
    setCart((current) =>
      current.filter(
        (item) => item.stock_id !== stockId
      )
    )
  }

  // ============================================================
  // RÉINITIALISER FORMULAIRE
  // ============================================================

  const resetSaleForm = () => {
    setCart([])
    setSelectedProductId("")
    setSelectedClientId("")
    setSearchProduct("")
    setSearchClient("")
    setQuantite(1)
    setRemise(0)
    setMontantPaye(0)
    setModePaiement("Espèces")
    setReferencePaiement("")
    setErrorMessage("")
    setMessage("")
  }

  // ============================================================
  // ENREGISTRER VENTE
  // ============================================================

  const handleSaveSale = async () => {
    setErrorMessage("")
    setMessage("")

    if (!establishmentId) {
      setErrorMessage(
        "Établissement introuvable. Veuillez vous reconnecter."
      )
      return
    }

    if (cart.length === 0) {
      setErrorMessage(
        "Ajoutez au moins un produit à la vente."
      )
      return
    }

    if (total <= 0) {
      setErrorMessage(
        "Le montant total de la vente doit être supérieur à 0."
      )
      return
    }

    const payment = Number(montantPaye) || 0

    if (payment < 0) {
      setErrorMessage(
        "Le montant payé ne peut pas être négatif."
      )
      return
    }

    if (payment > total) {
      setErrorMessage(
        "Le montant payé ne peut pas dépasser le total."
      )
      return
    }

    if (
      payment > 0 &&
      !modePaiement
    ) {
      setErrorMessage(
        "Veuillez sélectionner le mode de paiement."
      )
      return
    }

    if (
      payment > 0 &&
      (modePaiement === "Mobile Money" ||
        modePaiement === "Banque") &&
      !referencePaiement.trim()
    ) {
      setErrorMessage(
        "Veuillez saisir la référence du paiement."
      )
      return
    }

    // Format attendu par la fonction enregistrer_vente
    const lignes = cart.map((item) => ({
      stock_id: item.stock_id,
      quantite: item.quantite,
    }))

    try {
      setLoading(true)

      const { data, error } = await supabase.rpc(
        "enregistrer_vente",
        {
          p_etablissement_id: establishmentId,
          p_client_id: selectedClientId || null,
          p_devise: devise,
          p_remise: remiseValue,
          p_montant_paye: payment,
          p_mode_paiement:
            payment > 0 ? modePaiement : null,
          p_reference_paiement:
            payment > 0
              ? referencePaiement.trim() || null
              : null,
          p_lignes: lignes,
        }
      )

      if (error) {
        console.error(
          "Erreur enregistrer_vente :",
          error
        )

        setErrorMessage(
          error.message ||
            "Impossible d'enregistrer la vente."
        )

        return
      }

      console.log("Vente enregistrée :", data)

      setMessage(
        "Vente enregistrée avec succès."
      )

      resetSaleForm()

      await Promise.all([
        loadStock(),
        loadVentes(),
      ])
    } catch (error) {
      console.error(error)

      setErrorMessage(
        "Une erreur inattendue est survenue pendant l'enregistrement."
      )
    } finally {
      setLoading(false)
    }
  }

  // ============================================================
  // AFFICHER DÉTAILS VENTE
  // ============================================================

  const showVenteDetails = async (
    vente: Vente
  ) => {
    setErrorMessage("")
    setMessage("")

    setSelectedVente(vente)
    setShowDetails(true)
    setSelectedVenteLines([])

    const { data, error } = await supabase
      .from("lignes_vente")
      .select(`
        id,
        vente_id,
        stock_id,
        nom_produit,
        unite,
        quantite,
        prix_unitaire,
        total_ligne,
        devise
      `)
      .eq("vente_id", vente.id)
      .order("id", { ascending: true })

    if (error) {
      console.error(
        "Erreur lignes vente :",
        error
      )

      setErrorMessage(
        "Impossible de charger les détails de la vente."
      )

      return
    }

    setSelectedVenteLines(data || [])
  }

  // ============================================================
  // VENTES FILTRÉES
  // ============================================================

  const filteredVentes = useMemo(() => {
    const search = searchVente
      .trim()
      .toLowerCase()

    if (!search) return ventes

    return ventes.filter((vente) => {
      return (
        vente.numero_vente
          .toLowerCase()
          .includes(search) ||
        vente.numero_facture
          .toLowerCase()
          .includes(search) ||
        vente.statut
          .toLowerCase()
          .includes(search) ||
        (vente.mode_paiement || "")
          .toLowerCase()
          .includes(search)
      )
    })
  }, [ventes, searchVente])

  // ============================================================
  // IMPRESSION
  // ============================================================

  const printVente = () => {
    if (!selectedVente) return

    const client = clients.find(
      (item) =>
        item.id === selectedVente.client_id
    )

    const clientName = client
      ? getClientName(client)
      : "Client comptant"

    const linesHtml =
      selectedVenteLines
        .map(
          (line) => `
            <tr>
              <td>${line.nom_produit}</td>
              <td>${line.quantite}</td>
              <td>${formatMoney(
                line.prix_unitaire,
                line.devise
              )}</td>
              <td>${formatMoney(
                line.total_ligne,
                line.devise
              )}</td>
            </tr>
          `
        )
        .join("")

    const printWindow = window.open(
      "",
      "_blank",
      "width=900,height=700"
    )

    if (!printWindow) {
      setErrorMessage(
        "La fenêtre d'impression a été bloquée par le navigateur."
      )
      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Facture ${selectedVente.numero_facture}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            color: #111;
          }

          .header {
            display: flex;
            justify-content: space-between;
            border-bottom: 2px solid #111;
            padding-bottom: 20px;
            margin-bottom: 25px;
          }

          h1 {
            margin: 0;
          }

          .info {
            margin: 5px 0;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 25px;
          }

          th,
          td {
            border: 1px solid #ccc;
            padding: 10px;
            text-align: left;
          }

          th {
            background: #f2f2f2;
          }

          .totals {
            width: 350px;
            margin-left: auto;
            margin-top: 25px;
          }

          .total-line {
            display: flex;
            justify-content: space-between;
            padding: 7px 0;
          }

          .grand-total {
            border-top: 2px solid #111;
            font-size: 20px;
            font-weight: bold;
            padding-top: 10px;
          }

          .footer {
            margin-top: 50px;
            text-align: center;
            color: #666;
          }
        </style>
      </head>

      <body>
        <div class="header">
          <div>
            <h1>FACTURE</h1>
            <p class="info">
              Facture : ${selectedVente.numero_facture}
            </p>
            <p class="info">
              Vente : ${selectedVente.numero_vente}
            </p>
          </div>

          <div>
            <p class="info">
              Date :
              ${new Date(
                selectedVente.date_vente
              ).toLocaleString("fr-FR")}
            </p>
            <p class="info">
              Client : ${clientName}
            </p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th>Quantité</th>
              <th>Prix unitaire</th>
              <th>Total</th>
            </tr>
          </thead>

          <tbody>
            ${linesHtml}
          </tbody>
        </table>

        <div class="totals">
          <div class="total-line">
            <span>Sous-total</span>
            <strong>
              ${formatMoney(
                Number(selectedVente.sous_total),
                selectedVente.devise
              )}
            </strong>
          </div>

          <div class="total-line">
            <span>Remise</span>
            <strong>
              ${formatMoney(
                Number(selectedVente.remise),
                selectedVente.devise
              )}
            </strong>
          </div>

          <div class="total-line grand-total">
            <span>Total</span>
            <strong>
              ${formatMoney(
                Number(selectedVente.sous_total) -
                  Number(selectedVente.remise),
                selectedVente.devise
              )}
            </strong>
          </div>

          <div class="total-line">
            <span>Montant payé</span>
            <strong>
              ${formatMoney(
                Number(selectedVente.montant_paye),
                selectedVente.devise
              )}
            </strong>
          </div>

          <div class="total-line">
            <span>Reste à payer</span>
            <strong>
              ${formatMoney(
                Number(selectedVente.reste_a_payer),
                selectedVente.devise
              )}
            </strong>
          </div>
        </div>

        <div class="footer">
          Merci pour votre confiance.
        </div>
      </body>
      </html>
    `)

    printWindow.document.close()
    printWindow.focus()

    setTimeout(() => {
      printWindow.print()
    }, 400)
  }

  // ============================================================
  // CHARGEMENT
  // ============================================================

  if (loadingData) {
    return (
      <div className="sales-page">
        <div className="loading-card">
          <div className="spinner"></div>
          <h2>Chargement des ventes...</h2>
          <p>
            Préparation du stock et de l'historique.
          </p>
        </div>

        <style>{styles}</style>
      </div>
    )
  }

  // ============================================================
  // RENDU
  // ============================================================

  return (
    <div className="sales-page">
      <style>{styles}</style>

      {/* ======================================================
          EN-TÊTE
      ====================================================== */}

      <div className="page-header">
        <div>
          <div className="eyebrow">
            JM GESTION
          </div>

          <h1>💰 Ventes</h1>

          <p>
            Enregistrer et suivre les ventes de
            votre établissement.
          </p>
        </div>

        <div className="header-actions">
          <button
            className={
              showNewSale
                ? "button primary"
                : "button secondary"
            }
            onClick={() =>
              setShowNewSale(true)
            }
          >
            + Nouvelle vente
          </button>

          <button
            className={
              !showNewSale
                ? "button primary"
                : "button secondary"
            }
            onClick={() =>
              setShowNewSale(false)
            }
          >
            📋 Historique
          </button>
        </div>
      </div>

      {/* ======================================================
          MESSAGES
      ====================================================== */}

      {errorMessage && (
        <div className="alert error">
          <span>⚠️</span>
          <span>{errorMessage}</span>

          <button
            onClick={() =>
              setErrorMessage("")
            }
          >
            ×
          </button>
        </div>
      )}

      {message && (
        <div className="alert success">
          <span>✅</span>
          <span>{message}</span>

          <button
            onClick={() =>
              setMessage("")
            }
          >
            ×
          </button>
        </div>
      )}

      {/* ======================================================
          NOUVELLE VENTE
      ====================================================== */}

      {showNewSale && (
        <div className="sale-layout">
          <div className="main-card">
            <div className="card-header">
              <div>
                <h2>Nouvelle vente</h2>
                <p>
                  Ajoutez les produits vendus.
                </p>
              </div>

              <div className="currency-switch">
                <button
                  className={
                    devise === "CDF"
                      ? "currency active"
                      : "currency"
                  }
                  onClick={() =>
                    setDevise("CDF")
                  }
                >
                  CDF
                </button>

                <button
                  className={
                    devise === "USD"
                      ? "currency active"
                      : "currency"
                  }
                  onClick={() =>
                    setDevise("USD")
                  }
                >
                  USD
                </button>
              </div>
            </div>

            {/* PRODUIT */}

            <div className="form-section">
              <label>
                Rechercher un produit
              </label>

              <input
                className="input"
                value={searchProduct}
                onChange={(e) =>
                  setSearchProduct(
                    e.target.value
                  )
                }
                placeholder="Nom ou catégorie..."
              />

              <div className="product-grid">
                {filteredProducts.length === 0 ? (
                  <div className="empty-box">
                    Aucun produit disponible en{" "}
                    {devise}.
                  </div>
                ) : (
                  filteredProducts
                    .slice(0, 20)
                    .map((product) => (
                      <button
                        key={product.id}
                        className={
                          selectedProductId ===
                          product.id
                            ? "product-card selected"
                            : "product-card"
                        }
                        onClick={() =>
                          setSelectedProductId(
                            product.id
                          )
                        }
                      >
                        <div className="product-icon">
                          📦
                        </div>

                        <div className="product-name">
                          {product.nom}
                        </div>

                        <div className="product-price">
                          {formatMoney(
                            Number(
                              product.prix_vente
                            ),
                            product.devise
                          )}
                        </div>

                        <div
                          className={
                            Number(
                              product.quantite
                            ) <=
                            Number(
                              product.seuil_alerte
                            )
                              ? "stock-low"
                              : "stock-ok"
                          }
                        >
                          Stock :{" "}
                          {product.quantite}{" "}
                          {product.unite || ""}
                        </div>
                      </button>
                    ))
                )}
              </div>

              <div className="add-product-row">
                <div className="quantity-box">
                  <label>Quantité</label>

                  <input
                    className="input"
                    type="number"
                    min="1"
                    value={quantite}
                    onChange={(e) =>
                      setQuantite(
                        Math.max(
                          1,
                          Number(
                            e.target.value
                          ) || 1
                        )
                      )
                    }
                  />
                </div>

                <button
                  className="button primary add-button"
                  onClick={addProductToCart}
                  disabled={!selectedProductId}
                >
                  + Ajouter au panier
                </button>
              </div>
            </div>

            {/* PANIER */}

            <div className="form-section">
              <div className="section-title">
                <div>
                  <h3>🛒 Produits de la vente</h3>
                  <span>
                    {cart.length} produit(s)
                  </span>
                </div>
              </div>

              {cart.length === 0 ? (
                <div className="empty-cart">
                  <div className="empty-icon">
                    🛒
                  </div>

                  <h3>
                    Aucun produit ajouté
                  </h3>

                  <p>
                    Sélectionnez un produit
                    ci-dessus pour commencer.
                  </p>
                </div>
              ) : (
                <div className="cart-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Produit</th>
                        <th>Prix</th>
                        <th>Quantité</th>
                        <th>Total</th>
                        <th></th>
                      </tr>
                    </thead>

                    <tbody>
                      {cart.map((item) => (
                        <tr
                          key={item.stock_id}
                        >
                          <td>
                            <strong>
                              {item.nom}
                            </strong>
                            <small>
                              {item.unite}
                            </small>
                          </td>

                          <td>
                            {formatMoney(
                              item.prix_unitaire,
                              item.devise
                            )}
                          </td>

                          <td>
                            <input
                              className="quantity-input"
                              type="number"
                              min="1"
                              value={
                                item.quantite
                              }
                              onChange={(e) =>
                                updateCartQuantity(
                                  item.stock_id,
                                  Number(
                                    e.target.value
                                  )
                                )
                              }
                            />
                          </td>

                          <td>
                            <strong>
                              {formatMoney(
                                item.quantite *
                                  item.prix_unitaire,
                                item.devise
                              )}
                            </strong>
                          </td>

                          <td>
                            <button
                              className="delete-button"
                              onClick={() =>
                                removeFromCart(
                                  item.stock_id
                                )
                              }
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* ==================================================
              RÉSUMÉ
          ================================================== */}

          <div className="side-column">
            <div className="summary-card">
              <h2>Résumé</h2>

              <div className="summary-line">
                <span>Sous-total</span>

                <strong>
                  {formatMoney(
                    sousTotal,
                    devise
                  )}
                </strong>
              </div>

              <div className="summary-field">
                <label>Remise</label>

                <div className="money-input">
                  <input
                    type="number"
                    min="0"
                    value={remise}
                    onChange={(e) =>
                      setRemise(
                        Math.max(
                          0,
                          Number(
                            e.target.value
                          ) || 0
                        )
                      )
                    }
                  />

                  <span>{devise}</span>
                </div>
              </div>

              <div className="summary-total">
                <span>Total</span>

                <strong>
                  {formatMoney(
                    total,
                    devise
                  )}
                </strong>
              </div>

              {/* CLIENT */}

              <div className="summary-section">
                <h3>👤 Client</h3>

                <input
                  className="input"
                  value={searchClient}
                  onChange={(e) =>
                    setSearchClient(
                      e.target.value
                    )
                  }
                  placeholder="Rechercher un client..."
                />

                <select
                  className="input"
                  value={selectedClientId}
                  onChange={(e) =>
                    setSelectedClientId(
                      e.target.value
                    )
                  }
                >
                  <option value="">
                    Client comptant
                  </option>

                  {filteredClients.map(
                    (client) => (
                      <option
                        key={client.id}
                        value={client.id}
                      >
                        {getClientName(
                          client
                        )}
                        {client.telephone
                          ? ` — ${client.telephone}`
                          : ""}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* PAIEMENT */}

              <div className="summary-section">
                <h3>💳 Paiement</h3>

                <label>
                  Montant payé
                </label>

                <div className="money-input">
                  <input
                    type="number"
                    min="0"
                    max={total}
                    value={montantPaye}
                    onChange={(e) =>
                      setMontantPaye(
                        Math.max(
                          0,
                          Number(
                            e.target.value
                          ) || 0
                        )
                      )
                    }
                  />

                  <span>{devise}</span>
                </div>

                <label>
                  Mode de paiement
                </label>

                <select
                  className="input"
                  value={modePaiement}
                  onChange={(e) =>
                    setModePaiement(
                      e.target.value
                    )
                  }
                >
                  <option value="Espèces">
                    Espèces
                  </option>
                  <option value="Mobile Money">
                    Mobile Money
                  </option>
                  <option value="Banque">
                    Banque
                  </option>
                  <option value="Carte">
                    Carte
                  </option>
                  <option value="Autre">
                    Autre
                  </option>
                </select>

                {montantPaye > 0 &&
                  (modePaiement ===
                    "Mobile Money" ||
                    modePaiement ===
                      "Banque") && (
                    <>
                      <label>
                        Référence du paiement
                      </label>

                      <input
                        className="input"
                        value={
                          referencePaiement
                        }
                        onChange={(e) =>
                          setReferencePaiement(
                            e.target.value
                          )
                        }
                        placeholder="Ex : TXN-123456"
                      />
                    </>
                  )}
              </div>

              <div className="payment-status">
                <span>Statut</span>

                <strong
                  className={getStatusClass(
                    statutCalcule
                  )}
                >
                  {getStatusLabel(
                    statutCalcule
                  )}
                </strong>
              </div>

              <div className="summary-line remaining">
                <span>Reste à payer</span>

                <strong>
                  {formatMoney(
                    reste,
                    devise
                  )}
                </strong>
              </div>

              <button
                className="button primary full-button"
                onClick={handleSaveSale}
                disabled={
                  loading ||
                  cart.length === 0
                }
              >
                {loading
                  ? "Enregistrement..."
                  : "✓ Enregistrer la vente"}
              </button>

              <button
                className="button secondary full-button"
                onClick={resetSaleForm}
                disabled={loading}
              >
                Réinitialiser
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================
          HISTORIQUE
      ====================================================== */}

      {!showNewSale && (
        <div className="history-card">
          <div className="history-header">
            <div>
              <h2>📋 Historique des ventes</h2>

              <p>
                Consultez toutes les ventes de
                votre établissement.
              </p>
            </div>

            <button
              className="button secondary"
              onClick={loadVentes}
            >
              🔄 Actualiser
            </button>
          </div>

          <div className="search-history">
            <input
              className="input"
              value={searchVente}
              onChange={(e) =>
                setSearchVente(
                  e.target.value
                )
              }
              placeholder="Rechercher par numéro de vente, facture ou statut..."
            />
          </div>

          {filteredVentes.length === 0 ? (
            <div className="empty-box large">
              <div className="empty-icon">
                📋
              </div>

              <h3>
                Aucune vente trouvée
              </h3>

              <p>
                Les ventes enregistrées
                apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>N° Vente</th>
                    <th>N° Facture</th>
                    <th>Devise</th>
                    <th>Sous-total</th>
                    <th>Remise</th>
                    <th>Payé</th>
                    <th>Reste</th>
                    <th>Statut</th>
                    <th></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredVentes.map(
                    (vente) => (
                      <tr key={vente.id}>
                        <td>
                          {new Date(
                            vente.date_vente
                          ).toLocaleDateString(
                            "fr-FR"
                          )}
                        </td>

                        <td>
                          <strong>
                            {vente.numero_vente}
                          </strong>
                        </td>

                        <td>
                          {vente.numero_facture}
                        </td>

                        <td>
                          <span className="currency-badge">
                            {vente.devise}
                          </span>
                        </td>

                        <td>
                          {formatMoney(
                            Number(
                              vente.sous_total
                            ),
                            vente.devise
                          )}
                        </td>

                        <td>
                          {formatMoney(
                            Number(
                              vente.remise
                            ),
                            vente.devise
                          )}
                        </td>

                        <td>
                          {formatMoney(
                            Number(
                              vente.montant_paye
                            ),
                            vente.devise
                          )}
                        </td>

                        <td>
                          <strong>
                            {formatMoney(
                              Number(
                                vente.reste_a_payer
                              ),
                              vente.devise
                            )}
                          </strong>
                        </td>

                        <td>
                          <span
                            className={`status-badge ${getStatusClass(
                              vente.statut
                            )}`}
                          >
                            {getStatusLabel(
                              vente.statut
                            )}
                          </span>
                        </td>

                        <td>
                          <button
                            className="details-button"
                            onClick={() =>
                              showVenteDetails(
                                vente
                              )
                            }
                          >
                            Voir
                          </button>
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

      {/* ======================================================
          MODAL DÉTAILS
      ====================================================== */}

      {showDetails &&
        selectedVente && (
          <div
            className="modal-overlay"
            onClick={() =>
              setShowDetails(false)
            }
          >
            <div
              className="modal"
              onClick={(e) =>
                e.stopPropagation()
              }
            >
              <div className="modal-header">
                <div>
                  <div className="eyebrow">
                    DÉTAIL DE LA VENTE
                  </div>

                  <h2>
                    {selectedVente.numero_vente}
                  </h2>

                  <p>
                    Facture :{" "}
                    {
                      selectedVente.numero_facture
                    }
                  </p>
                </div>

                <button
                  className="close-button"
                  onClick={() =>
                    setShowDetails(false)
                  }
                >
                  ×
                </button>
              </div>

              <div className="detail-info-grid">
                <div>
                  <span>Date</span>

                  <strong>
                    {new Date(
                      selectedVente.date_vente
                    ).toLocaleString(
                      "fr-FR"
                    )}
                  </strong>
                </div>

                <div>
                  <span>Devise</span>

                  <strong>
                    {selectedVente.devise}
                  </strong>
                </div>

                <div>
                  <span>Statut</span>

                  <strong>
                    {getStatusLabel(
                      selectedVente.statut
                    )}
                  </strong>
                </div>

                <div>
                  <span>Paiement</span>

                  <strong>
                    {
                      selectedVente.mode_paiement
                    }
                  </strong>
                </div>
              </div>

              <div className="modal-table">
                {selectedVenteLines.length ===
                0 ? (
                  <div className="empty-box">
                    Chargement des produits...
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Produit</th>
                        <th>Qté</th>
                        <th>Prix</th>
                        <th>Total</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedVenteLines.map(
                        (line) => (
                          <tr key={line.id}>
                            <td>
                              {
                                line.nom_produit
                              }
                            </td>

                            <td>
                              {
                                line.quantite
                              }{" "}
                              {line.unite}
                            </td>

                            <td>
                              {formatMoney(
                                Number(
                                  line.prix_unitaire
                                ),
                                line.devise
                              )}
                            </td>

                            <td>
                              <strong>
                                {formatMoney(
                                  Number(
                                    line.total_ligne
                                  ),
                                  line.devise
                                )}
                              </strong>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="modal-totals">
                <div>
                  <span>Sous-total</span>

                  <strong>
                    {formatMoney(
                      Number(
                        selectedVente.sous_total
                      ),
                      selectedVente.devise
                    )}
                  </strong>
                </div>

                <div>
                  <span>Remise</span>

                  <strong>
                    {formatMoney(
                      Number(
                        selectedVente.remise
                      ),
                      selectedVente.devise
                    )}
                  </strong>
                </div>

                <div className="modal-grand-total">
                  <span>Total</span>

                  <strong>
                    {formatMoney(
                      Number(
                        selectedVente.sous_total
                      ) -
                        Number(
                          selectedVente.remise
                        ),
                      selectedVente.devise
                    )}
                  </strong>
                </div>

                <div>
                  <span>Montant payé</span>

                  <strong>
                    {formatMoney(
                      Number(
                        selectedVente.montant_paye
                      ),
                      selectedVente.devise
                    )}
                  </strong>
                </div>

                <div>
                  <span>Reste</span>

                  <strong>
                    {formatMoney(
                      Number(
                        selectedVente.reste_a_payer
                      ),
                      selectedVente.devise
                    )}
                  </strong>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  className="button secondary"
                  onClick={() =>
                    setShowDetails(false)
                  }
                >
                  Fermer
                </button>

                <button
                  className="button primary"
                  onClick={printVente}
                  disabled={
                    selectedVenteLines.length ===
                    0
                  }
                >
                  🖨️ Imprimer
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles = `
  * {
    box-sizing: border-box;
  }

  .sales-page {
    width: 100%;
    min-height: 100%;
    padding: 24px;
    background: #f7f8fa;
    color: #172033;
  }

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 20px;
    margin-bottom: 24px;
  }

  .eyebrow {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: #64748b;
    margin-bottom: 5px;
  }

  .page-header h1 {
    margin: 0;
    font-size: 30px;
    font-weight: 800;
  }

  .page-header p,
  .card-header p,
  .history-header p {
    margin: 7px 0 0;
    color: #64748b;
  }

  .header-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }

  .button {
    border: none;
    border-radius: 10px;
    padding: 11px 16px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: 0.2s;
  }

  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .button.primary {
    background: #172033;
    color: white;
  }

  .button.primary:hover:not(:disabled) {
    transform: translateY(-1px);
    opacity: 0.92;
  }

  .button.secondary {
    background: white;
    color: #172033;
    border: 1px solid #dce1e8;
  }

  .button.secondary:hover:not(:disabled) {
    background: #f1f3f6;
  }

  .alert {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 15px;
    border-radius: 10px;
    margin-bottom: 18px;
    font-size: 14px;
  }

  .alert button {
    margin-left: auto;
    border: none;
    background: transparent;
    font-size: 20px;
    cursor: pointer;
  }

  .alert.error {
    background: #fff1f2;
    color: #be123c;
    border: 1px solid #fecdd3;
  }

  .alert.success {
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
  }

  .sale-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 20px;
    align-items: start;
  }

  .main-card,
  .summary-card,
  .history-card {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 16px;
    box-shadow: 0 4px 15px rgba(15, 23, 42, 0.04);
  }

  .main-card {
    overflow: hidden;
  }

  .card-header,
  .history-header {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    align-items: center;
    padding: 22px;
    border-bottom: 1px solid #edf0f3;
  }

  .card-header h2,
  .history-header h2,
  .summary-card h2 {
    margin: 0;
    font-size: 19px;
  }

  .currency-switch {
    display: flex;
    padding: 3px;
    background: #f1f3f6;
    border-radius: 9px;
  }

  .currency {
    border: none;
    background: transparent;
    padding: 8px 15px;
    border-radius: 7px;
    font-weight: 700;
    cursor: pointer;
  }

  .currency.active {
    background: white;
    box-shadow: 0 1px 5px rgba(0,0,0,0.08);
  }

  .form-section {
    padding: 22px;
    border-bottom: 1px solid #edf0f3;
  }

  .form-section > label,
  .summary-section label,
  .summary-field label {
    display: block;
    font-size: 13px;
    font-weight: 700;
    margin-bottom: 7px;
  }

  .input {
    width: 100%;
    border: 1px solid #d8dee7;
    border-radius: 9px;
    padding: 11px 12px;
    font-size: 14px;
    outline: none;
    background: white;
    color: #172033;
  }

  .input:focus {
    border-color: #64748b;
    box-shadow: 0 0 0 3px rgba(100,116,139,0.1);
  }

  .product-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
    gap: 10px;
    margin-top: 14px;
  }

  .product-card {
    text-align: left;
    background: white;
    border: 1px solid #e2e6ec;
    border-radius: 12px;
    padding: 13px;
    cursor: pointer;
    transition: 0.2s;
  }

  .product-card:hover {
    border-color: #94a3b8;
    transform: translateY(-1px);
  }

  .product-card.selected {
    border: 2px solid #172033;
    background: #f8fafc;
  }

  .product-icon {
    font-size: 22px;
    margin-bottom: 8px;
  }

  .product-name {
    font-weight: 800;
    font-size: 14px;
    margin-bottom: 6px;
  }

  .product-price {
    font-weight: 700;
    margin-bottom: 6px;
  }

  .stock-ok,
  .stock-low {
    font-size: 12px;
  }

  .stock-ok {
    color: #15803d;
  }

  .stock-low {
    color: #dc2626;
    font-weight: 700;
  }

  .add-product-row {
    display: flex;
    align-items: end;
    gap: 12px;
    margin-top: 15px;
  }

  .quantity-box {
    width: 130px;
  }

  .quantity-box label {
    display: block;
    font-size: 13px;
    font-weight: 700;
    margin-bottom: 7px;
  }

  .add-button {
    height: 43px;
  }

  .section-title {
    display: flex;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .section-title h3 {
    margin: 0;
    font-size: 16px;
  }

  .section-title span {
    color: #64748b;
    font-size: 13px;
  }

  .empty-cart,
  .empty-box {
    border: 1px dashed #d7dde6;
    border-radius: 12px;
    padding: 35px;
    text-align: center;
    color: #64748b;
  }

  .empty-box.large {
    padding: 70px 30px;
  }

  .empty-icon {
    font-size: 34px;
    margin-bottom: 10px;
  }

  .empty-cart h3,
  .empty-box h3 {
    color: #172033;
    margin: 0 0 6px;
  }

  .empty-cart p,
  .empty-box p {
    margin: 0;
  }

  .cart-table-wrapper,
  .table-container,
  .modal-table {
    overflow-x: auto;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
  }

  .data-table th {
    background: #f8fafc;
    color: #64748b;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: .5px;
    text-align: left;
    padding: 12px;
    white-space: nowrap;
  }

  .data-table td {
    border-top: 1px solid #edf0f3;
    padding: 13px 12px;
    font-size: 13px;
    vertical-align: middle;
  }

  .data-table td small {
    display: block;
    color: #94a3b8;
    margin-top: 3px;
  }

  .quantity-input {
    width: 75px;
    padding: 8px;
    border: 1px solid #d8dee7;
    border-radius: 7px;
  }

  .delete-button,
  .details-button {
    border: none;
    border-radius: 7px;
    padding: 7px 10px;
    cursor: pointer;
  }

  .delete-button {
    background: #fff1f2;
    color: #be123c;
  }

  .details-button {
    background: #f1f5f9;
    color: #172033;
    font-weight: 700;
  }

  .side-column {
    position: sticky;
    top: 20px;
  }

  .summary-card {
    padding: 20px;
  }

  .summary-card h2 {
    margin-bottom: 20px;
  }

  .summary-line,
  .summary-total,
  .payment-status,
  .modal-totals > div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
  }

  .summary-line {
    padding: 9px 0;
    color: #64748b;
  }

  .summary-line strong {
    color: #172033;
  }

  .summary-field {
    margin: 12px 0;
  }

  .money-input {
    display: flex;
    border: 1px solid #d8dee7;
    border-radius: 9px;
    overflow: hidden;
    background: white;
  }

  .money-input input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    padding: 11px;
    font-size: 14px;
  }

  .money-input span {
    padding: 11px;
    background: #f8fafc;
    color: #64748b;
    font-size: 12px;
    font-weight: 700;
  }

  .summary-total {
    padding: 16px 0;
    border-top: 1px solid #e5e7eb;
    border-bottom: 1px solid #e5e7eb;
    margin: 12px 0;
  }

  .summary-total strong {
    font-size: 20px;
  }

  .summary-section {
    padding: 17px 0;
    border-bottom: 1px solid #edf0f3;
  }

  .summary-section h3 {
    margin: 0 0 12px;
    font-size: 14px;
  }

  .summary-section .input {
    margin-bottom: 9px;
  }

  .payment-status {
    padding: 15px 0;
  }

  .status-badge,
  .status-paid,
  .status-partial,
  .status-credit,
  .status-default {
    display: inline-block;
    padding: 5px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
  }

  .status-paid {
    color: #047857;
    background: #ecfdf5;
  }

  .status-partial {
    color: #b45309;
    background: #fffbeb;
  }

  .status-credit {
    color: #be123c;
    background: #fff1f2;
  }

  .status-default {
    color: #475569;
    background: #f1f5f9;
  }

  .remaining {
    margin-bottom: 14px;
  }

  .remaining strong {
    color: #be123c;
  }

  .full-button {
    width: 100%;
    margin-top: 9px;
  }

  .history-card {
    overflow: hidden;
  }

  .search-history {
    padding: 18px 22px;
    border-bottom: 1px solid #edf0f3;
  }

  .table-container {
    padding: 0;
  }

  .currency-badge {
    background: #f1f5f9;
    padding: 4px 7px;
    border-radius: 5px;
    font-size: 11px;
    font-weight: 800;
  }

  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15,23,42,.55);
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
    z-index: 9999;
  }

  .modal {
    width: min(950px, 100%);
    max-height: 90vh;
    overflow-y: auto;
    background: white;
    border-radius: 16px;
    box-shadow: 0 25px 70px rgba(0,0,0,.2);
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    padding: 22px;
    border-bottom: 1px solid #edf0f3;
  }

  .modal-header h2 {
    margin: 0;
  }

  .modal-header p {
    margin: 5px 0 0;
    color: #64748b;
  }

  .close-button {
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 8px;
    background: #f1f5f9;
    font-size: 24px;
    cursor: pointer;
  }

  .detail-info-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    padding: 18px 22px;
    background: #f8fafc;
  }

  .detail-info-grid div {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .detail-info-grid span {
    color: #64748b;
    font-size: 11px;
  }

  .detail-info-grid strong {
    font-size: 13px;
  }

  .modal-table {
    padding: 20px 22px;
  }

  .modal-totals {
    width: min(390px, calc(100% - 44px));
    margin: 0 22px 20px auto;
    border-top: 1px solid #e5e7eb;
  }

  .modal-totals > div {
    padding: 8px 0;
    font-size: 13px;
  }

  .modal-grand-total {
    border-top: 2px solid #172033;
    font-size: 18px !important;
    padding-top: 13px !important;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 18px 22px;
    border-top: 1px solid #edf0f3;
  }

  .loading-card {
    min-height: 400px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    background: white;
    border-radius: 16px;
  }

  .loading-card h2 {
    margin: 15px 0 5px;
  }

  .loading-card p {
    color: #64748b;
    margin: 0;
  }

  .spinner {
    width: 38px;
    height: 38px;
    border: 4px solid #e5e7eb;
    border-top-color: #172033;
    border-radius: 50%;
    animation: spin .8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 1000px) {
    .sale-layout {
      grid-template-columns: 1fr;
    }

    .side-column {
      position: static;
    }
  }

  @media (max-width: 700px) {
    .sales-page {
      padding: 14px;
    }

    .page-header {
      flex-direction: column;
    }

    .header-actions {
      width: 100%;
    }

    .header-actions .button {
      flex: 1;
    }

    .product-grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .detail-info-grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .add-product-row {
      flex-direction: column;
      align-items: stretch;
    }

    .quantity-box {
      width: 100%;
    }

    .card-header {
      align-items: flex-start;
      flex-direction: column;
    }
  }
`