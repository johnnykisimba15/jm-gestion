
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "./lib/supabaseClient"

type Establishment = {
  id: string
  nom: string
  ville?: string | null
  telephone?: string | null
  email?: string | null
}

type Article = {
  id?: string
  depot_id?: string
  type_vetement: string
  marque: string
  modele: string
  couleur: string
  quantite: number
  service: string
  prix_unitaire: number
  total: number
}

type Depot = {
  id: string
  establishment_id: string
  reference: string
  client_nom: string
  client_telephone: string
  date_depot: string
  date_recuperation_prevue: string | null
  date_recuperation_reelle: string | null
  statut: string
  notes: string | null
  total: number
  montant_paye: number
  devise: string
  created_at: string
  updated_at: string
  articles: Article[]
}

type Payment = {
  id: string
  depot_id: string
  montant: number
  mode_paiement: string
  reference: string | null
  date_paiement: string
}

const STATUS = ["Déposé", "En lavage", "Prêt", "Récupéré", "Annulé"]
const SERVICES = [
  "Lavage",
  "Lavage + repassage",
  "Nettoyage à sec",
  "Repassage",
  "Autre",
]
const PAYMENT_METHODS = [
  "Espèces",
  "Airtel Money",
  "M-Pesa",
  "Orange Money",
  "Carte",
  "Autre",
]

const C = {
  red: "#C62828",
  dark: "#171717",
  black: "#242424",
  muted: "#737373",
  border: "#E5E5E5",
  bg: "#F6F6F6",
  white: "#FFFFFF",
  green: "#15803D",
}

const money = (value: number | string | null | undefined, currency = "USD") => {
  const amount = Number(value ?? 0)
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)} ${currency}`
}

const dateText = (value?: string | null) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("fr-FR")
}

const dateTimeText = (value?: string | null) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString("fr-FR")
}

const localDate = () => {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }
    return entities[character]
  })

function printDocument(
  title: string,
  establishment: Establishment,
  depot: Depot,
  payment?: Payment | null,
) {
  const popup = window.open("", "_blank", "width=900,height=750")

  if (!popup) {
    alert("Autorise les fenêtres contextuelles pour imprimer le document.")
    return
  }

  const articles = depot.articles ?? []
  const rows = articles
    .map(
      (article) => `
        <tr>
          <td>${escapeHtml(article.type_vetement)}</td>
          <td>${escapeHtml(article.service)}</td>
          <td>${escapeHtml(article.couleur || "—")}</td>
          <td>${Number(article.quantite || 0)}</td>
          <td>${money(article.prix_unitaire, depot.devise)}</td>
          <td>${money(article.total, depot.devise)}</td>
        </tr>
      `,
    )
    .join("")

  const solde = Math.max(
    Number(depot.total || 0) - Number(depot.montant_paye || 0),
    0,
  )

  popup.document.write(`
    <!doctype html>
    <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(title)} - ${escapeHtml(depot.reference)}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; color: #222; padding: 28px; }
          .top { display: flex; justify-content: space-between; gap: 20px; }
          h1 { color: #c62828; margin-bottom: 5px; }
          h2 { margin-top: 28px; font-size: 17px; }
          .muted { color: #666; font-size: 12px; }
          .ref { font-size: 18px; font-weight: bold; }
          .box { border: 1px solid #ddd; padding: 14px; border-radius: 8px; margin-top: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th, td { padding: 9px 6px; border-bottom: 1px solid #ddd; text-align: left; font-size: 12px; }
          th { background: #f4f4f4; }
          .totals { margin: 20px 0 0 auto; width: 270px; }
          .line { display: flex; justify-content: space-between; padding: 6px 0; }
          .grand { font-weight: bold; border-top: 2px solid #222; margin-top: 6px; padding-top: 10px; }
          .footer { margin-top: 35px; border-top: 1px solid #ddd; padding-top: 12px; font-size: 11px; color: #666; }
          @media print { button { display:none; } body { padding:0; } }
        </style>
      </head>
      <body>
        <div class="top">
          <div>
            <h1>${escapeHtml(establishment.nom || "JM GESTION")}</h1>
            <div>${escapeHtml(establishment.ville || "")}</div>
            <div>${escapeHtml(establishment.telephone || "")}</div>
            <div>${escapeHtml(establishment.email || "")}</div>
          </div>
          <div style="text-align:right">
            <h2>${escapeHtml(title)}</h2>
            <div class="ref">${escapeHtml(depot.reference)}</div>
            <div class="muted">Date : ${escapeHtml(dateTimeText(new Date().toISOString()))}</div>
          </div>
        </div>

        <div class="box">
          <strong>Client :</strong> ${escapeHtml(depot.client_nom)}<br>
          <strong>Téléphone :</strong> ${escapeHtml(depot.client_telephone)}<br>
          <strong>Date du dépôt :</strong> ${escapeHtml(dateTimeText(depot.date_depot))}<br>
          <strong>Récupération prévue :</strong> ${escapeHtml(dateText(depot.date_recuperation_prevue))}<br>
          <strong>Statut :</strong> ${escapeHtml(depot.statut)}
        </div>

        <h2>Articles déposés</h2>
        <table>
          <thead>
            <tr><th>Vêtement</th><th>Service</th><th>Couleur</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <div class="totals">
          <div class="line"><span>Total</span><strong>${money(depot.total, depot.devise)}</strong></div>
          <div class="line"><span>Déjà payé</span><strong>${money(depot.montant_paye, depot.devise)}</strong></div>
          <div class="line"><span>Solde restant</span><strong>${money(solde, depot.devise)}</strong></div>
        </div>

        ${
          payment
            ? `<div class="box">
                <strong>Détail du paiement</strong><br>
                Montant : ${money(payment.montant, depot.devise)}<br>
                Mode : ${escapeHtml(payment.mode_paiement)}<br>
                Référence : ${escapeHtml(payment.reference || "—")}<br>
                Date : ${escapeHtml(dateTimeText(payment.date_paiement))}
              </div>`
            : ""
        }

        <div class="footer">
          Merci pour votre confiance. Conservez ce document pour le retrait des vêtements.
          <br>Document généré par JM GESTION.
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
    </html>
  `)

  popup.document.close()
}

const newArticle = (): Article => ({
  type_vetement: "",
  marque: "",
  modele: "",
  couleur: "",
  quantite: 1,
  service: "Lavage",
  prix_unitaire: 0,
  total: 0,
})

export default function Pressing({
  establishment,
  onBack,
}: {
  establishment: Establishment
  onBack?: () => void
}) {
  const [depots, setDepots] = useState<Depot[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("Tous")
  const [showForm, setShowForm] = useState(false)
  const [selected, setSelected] = useState<Depot | null>(null)
  const [latestPayment, setLatestPayment] = useState<Payment | null>(null)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [clientNom, setClientNom] = useState("")
  const [clientTelephone, setClientTelephone] = useState("")
  const [dateRecuperation, setDateRecuperation] = useState("")
  const [notes, setNotes] = useState("")
  const [devise, setDevise] = useState("USD")
  const [articles, setArticles] = useState<Article[]>([newArticle()])

  const loadDepots = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const { data, error: depotError } = await supabase
        .from("pressing_depots")
        .select("*")
        .eq("establishment_id", establishment.id)
        .order("date_depot", { ascending: false })

      if (depotError) throw depotError

      const depotRows = (data ?? []) as Omit<Depot, "articles">[]
      const ids = depotRows.map((depot) => depot.id)
      let articleRows: Article[] = []

      if (ids.length > 0) {
        const { data: itemData, error: itemError } = await supabase
          .from("pressing_articles")
          .select("*")
          .in("depot_id", ids)

        if (itemError) throw itemError
        articleRows = (itemData ?? []) as Article[]
      }

      const articleMap = new Map<string, Article[]>()

      for (const article of articleRows) {
        const id = article.depot_id
        if (!id) continue
        const list = articleMap.get(id) ?? []
        list.push(article)
        articleMap.set(id, list)
      }

      setDepots(
        depotRows.map((depot) => ({
          ...depot,
          articles: articleMap.get(depot.id) ?? [],
        })) as Depot[],
      )
    } catch (e) {
      console.error("Erreur de chargement du pressing :", e)
      setError("Impossible de charger les dépôts. Vérifie la connexion et les droits Supabase.")
    } finally {
      setLoading(false)
    }
  }, [establishment.id])

  useEffect(() => {
    void loadDepots()
  }, [loadDepots])

  const totals = useMemo(() => {
    const today = localDate()
    const active = depots.filter((d) => d.statut !== "Annulé")
    return {
      deposits: active.length,
      washing: depots.filter((d) => d.statut === "En lavage").length,
      ready: depots.filter((d) => d.statut === "Prêt").length,
      pickups: depots.filter(
        (d) => d.statut === "Prêt" && d.date_recuperation_prevue === today,
      ).length,
      revenue: active.reduce((sum, d) => sum + Number(d.montant_paye || 0), 0),
      unpaid: active.reduce(
        (sum, d) =>
          sum + Math.max(Number(d.total || 0) - Number(d.montant_paye || 0), 0),
        0,
      ),
    }
  }, [depots])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return depots.filter((depot) => {
      const matchesStatus =
        statusFilter === "Tous" || depot.statut === statusFilter

      const matchesSearch =
        !query ||
        [
          depot.reference,
          depot.client_nom,
          depot.client_telephone,
          depot.statut,
        ].some((value) => String(value ?? "").toLowerCase().includes(query))

      return matchesStatus && matchesSearch
    })
  }, [depots, search, statusFilter])

  const formTotal = useMemo(
    () =>
      articles.reduce(
        (sum, article) =>
          sum +
          Math.max(0, Number(article.quantite) || 0) *
            Math.max(0, Number(article.prix_unitaire) || 0),
        0,
      ),
    [articles],
  )

  const resetForm = () => {
    setClientNom("")
    setClientTelephone("")
    setDateRecuperation("")
    setNotes("")
    setDevise("USD")
    setArticles([newArticle()])
    setError("")
    setShowForm(false)
  }

  const updateArticle = (
    index: number,
    field: keyof Article,
    value: string | number,
  ) => {
    setArticles((current) =>
      current.map((article, i) => {
        if (i !== index) return article
        const updated = { ...article, [field]: value }
        updated.total =
          Math.max(0, Number(updated.quantite) || 0) *
          Math.max(0, Number(updated.prix_unitaire) || 0)
        return updated
      }),
    )
  }

  const createDepot = async () => {
    setError("")
    setSuccess("")

    if (!clientNom.trim()) {
      setError("Saisis le nom du client.")
      return
    }

    if (!clientTelephone.trim()) {
      setError("Saisis le numéro de téléphone du client.")
      return
    }

    const validArticles = articles.filter(
      (article) =>
        article.type_vetement.trim() &&
        Number(article.quantite) > 0 &&
        Number(article.prix_unitaire) >= 0,
    )

    if (validArticles.length === 0) {
      setError("Ajoute au moins un vêtement avec une quantité valide.")
      return
    }

    if (formTotal <= 0) {
      setError("Le total doit être supérieur à zéro.")
      return
    }

    setSaving(true)

    let createdDepotId: string | null = null

    try {
      const { data: depotData, error: depotError } = await supabase
        .from("pressing_depots")
        .insert({
          establishment_id: establishment.id,
          client_nom: clientNom.trim(),
          client_telephone: clientTelephone.trim(),
          date_recuperation_prevue: dateRecuperation || null,
          notes: notes.trim() || null,
          total: 0,
          montant_paye: 0,
          devise,
          statut: "Déposé",
        })
        .select("*")
        .single()

      if (depotError) throw depotError
      createdDepotId = depotData.id

      const articlePayload = validArticles.map((article) => ({
        depot_id: createdDepotId,
        type_vetement: article.type_vetement.trim(),
        marque: article.marque.trim() || null,
        modele: article.modele.trim() || null,
        couleur: article.couleur.trim() || null,
        quantite: Number(article.quantite),
        service: article.service,
        prix_unitaire: Number(article.prix_unitaire),
        total:
          Number(article.quantite) * Number(article.prix_unitaire),
      }))

      const { error: articleError } = await supabase
        .from("pressing_articles")
        .insert(articlePayload)

      if (articleError) {
        // Supprime le dépôt vide si l'ajout des articles échoue.
        const { error: cleanupError } = await supabase
          .from("pressing_depots")
          .delete()
          .eq("id", createdDepotId)
          .eq("establishment_id", establishment.id)

        if (cleanupError) {
          console.error("Nettoyage du dépôt incomplet impossible :", cleanupError)
        }

        throw articleError
      }

      resetForm()
      setSuccess("Dépôt créé avec succès.")
      await loadDepots()
    } catch (e) {
      console.error("Erreur de création du dépôt :", e)
      setError(
        "Impossible de créer le dépôt. Vérifie les champs, les règles Supabase et la connexion.",
      )
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async (depot: Depot, status: string) => {
    setError("")
    setSuccess("")

    if (!STATUS.includes(status)) {
      setError("Statut invalide.")
      return
    }

    if (depot.statut === "Annulé" && status !== "Annulé") {
      setError("Un dépôt annulé ne peut pas être réactivé depuis cet écran.")
      return
    }

    if (status === "Récupéré" && Number(depot.montant_paye) < Number(depot.total)) {
      const confirmUnpaid = window.confirm(
        "Ce dépôt n'est pas entièrement payé. Confirmer quand même la récupération ?",
      )
      if (!confirmUnpaid) return
    }

    if (status === "Annulé") {
      const confirmed = window.confirm(
        "Annuler ce dépôt ? Cette opération ne supprime pas son historique.",
      )
      if (!confirmed) return
    }

    setSaving(true)

    try {
      const { error: updateError } = await supabase
        .from("pressing_depots")
        .update({
          statut: status,
          date_recuperation_reelle:
            status === "Récupéré" ? new Date().toISOString() : null,
        })
        .eq("id", depot.id)
        .eq("establishment_id", establishment.id)

      if (updateError) throw updateError

      setSuccess(`Statut modifié : ${status}.`)
      await loadDepots()

      setSelected((current) =>
        current?.id === depot.id
          ? {
              ...current,
              statut: status,
              date_recuperation_reelle:
                status === "Récupéré" ? new Date().toISOString() : null,
            }
          : current,
      )
    } catch (e) {
      console.error("Erreur de changement de statut :", e)
      setError("Impossible de modifier le statut du dépôt.")
    } finally {
      setSaving(false)
    }
  }

  const loadPayment = async (depotId: string) => {
    const { data, error: paymentError } = await supabase
      .from("pressing_paiements")
      .select("*")
      .eq("depot_id", depotId)
      .order("date_paiement", { ascending: false })
      .limit(1)

    if (paymentError) {
      console.error("Erreur de chargement du paiement :", paymentError)
      setLatestPayment(null)
      return
    }

    setLatestPayment(((data ?? [])[0] as Payment | undefined) ?? null)
  }

  const openDepot = async (depot: Depot) => {
    setSelected(depot)
    setLatestPayment(null)
    await loadPayment(depot.id)
  }

  const registerPayment = async (depot: Depot) => {
    setError("")
    setSuccess("")

    if (depot.statut === "Annulé") {
      setError("Impossible d'encaisser un dépôt annulé.")
      return
    }

    const solde = Math.max(
      Number(depot.total || 0) - Number(depot.montant_paye || 0),
      0,
    )

    if (solde <= 0) {
      setError("Ce dépôt est déjà entièrement payé.")
      return
    }

    const amountText = window.prompt(
      `Montant à encaisser (${depot.devise}). Solde : ${solde.toFixed(2)}`,
      String(solde),
    )

    if (amountText === null) return

    const amount = Number(amountText.trim().replace(",", "."))

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Le montant doit être un nombre supérieur à zéro.")
      return
    }

    if (amount > solde) {
      setError("Le montant dépasse le solde restant.")
      return
    }

    const mode = window.prompt(
      `Mode de paiement : ${PAYMENT_METHODS.join(", ")}`,
      PAYMENT_METHODS[0],
    )

    if (mode === null) return

    if (!PAYMENT_METHODS.includes(mode)) {
      setError("Mode de paiement invalide. Respecte exactement le nom proposé.")
      return
    }

    const reference =
      window.prompt("Référence du paiement (facultatif)")?.trim() || null

    setSaving(true)

    try {
      const { error: paymentError } = await supabase
        .from("pressing_paiements")
        .insert({
          depot_id: depot.id,
          montant: amount,
          mode_paiement: mode,
          reference,
          date_paiement: new Date().toISOString(),
        })

      if (paymentError) throw paymentError

      // Le déclencheur SQL synchronise automatiquement montant_paye.
      await loadDepots()

      const { data: updatedDepot, error: reloadError } = await supabase
        .from("pressing_depots")
        .select("*")
        .eq("id", depot.id)
        .eq("establishment_id", establishment.id)
        .single()

      if (reloadError) throw reloadError

      const { data: updatedArticles, error: updatedArticlesError } =
        await supabase
          .from("pressing_articles")
          .select("*")
          .eq("depot_id", depot.id)

      if (updatedArticlesError) throw updatedArticlesError

      const fullDepot = {
        ...updatedDepot,
        articles: (updatedArticles ?? []) as Article[],
      } as Depot

      setSelected((current) =>
        current?.id === depot.id ? fullDepot : current,
      )

      const { data: paymentRows, error: newPaymentError } = await supabase
        .from("pressing_paiements")
        .select("*")
        .eq("depot_id", depot.id)
        .order("date_paiement", { ascending: false })
        .limit(1)

      if (newPaymentError) throw newPaymentError

      const newPayment = ((paymentRows ?? [])[0] as Payment | undefined) ?? null
      setLatestPayment(newPayment)

      setSuccess("Paiement enregistré avec succès.")

      if (newPayment) {
        const printNow = window.confirm(
          "Paiement enregistré. Veux-tu imprimer le reçu maintenant ?",
        )
        if (printNow) {
          printDocument("REÇU DE PAIEMENT", establishment, fullDepot, newPayment)
        }
      }
    } catch (e) {
      console.error("Erreur de paiement :", e)
      setError(
        "Impossible d'enregistrer le paiement. Vérifie le solde, tes droits et les règles de sécurité Supabase.",
      )
    } finally {
      setSaving(false)
    }
  }

  const printFor = (depot: Depot, title: string) => {
    printDocument(title, establishment, depot)
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div style={styles.brand}>
          <div style={styles.logo}>JM</div>
          <div>
            <div style={styles.brandTitle}>JM GESTION</div>
            <div style={styles.brandSub}>PRESSING & LAVERIE</div>
          </div>
        </div>

        <div style={styles.headerActions}>
          {onBack && (
            <button style={styles.secondaryButton} onClick={onBack}>
              ← Retour
            </button>
          )}
          <button
            style={styles.primaryButton}
            onClick={() => {
              setError("")
              setSuccess("")
              setShowForm(true)
            }}
          >
            + Nouveau dépôt
          </button>
        </div>
      </div>

      <div style={styles.intro}>
        <div>
          <div style={styles.eyebrow}>GESTION DE L'ACTIVITÉ</div>
          <h1 style={styles.pageTitle}>Pressing / Laverie</h1>
          <p style={styles.subtitle}>
            Suis les vêtements déposés, les traitements, les paiements et les retraits.
          </p>
          <div style={styles.establishment}>
            Établissement : <strong>{establishment.nom}</strong>
          </div>
        </div>
        <div style={styles.introMark}>PL</div>
      </div>

      {error && (
        <div style={styles.errorBanner}>
          <span>{error}</span>
          <button style={styles.closeMessage} onClick={() => setError("")}>×</button>
        </div>
      )}

      {success && (
        <div style={styles.successBanner}>
          <span>{success}</span>
          <button style={styles.closeMessage} onClick={() => setSuccess("")}>×</button>
        </div>
      )}

      <div style={styles.metrics}>
        <Metric label="Dépôts actifs" value={String(totals.deposits)} detail="Dépôts non annulés" />
        <Metric label="En lavage" value={String(totals.washing)} detail="Traitement en cours" />
        <Metric label="Prêts au retrait" value={String(totals.ready)} detail={`${totals.pickups} prévus aujourd'hui`} />
        <Metric label="Montants encaissés" value={money(totals.revenue)} detail="Toutes devises confondues" />
      </div>

      <div style={styles.notice}>
        <div>
          <div style={styles.noticeLabel}>Solde restant à encaisser</div>
          <div style={styles.noticeValue}>{money(totals.unpaid)}</div>
        </div>
        <div style={styles.noticeIcon}>₣</div>
      </div>

      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>Suivi des dépôts</h2>
            <p style={styles.panelSub}>Recherche un client, une référence ou un statut.</p>
          </div>
          <button style={styles.refreshButton} onClick={() => void loadDepots()} disabled={loading}>
            ↻ Actualiser
          </button>
        </div>

        <div style={styles.filters}>
          <div style={styles.searchBox}>
            <span>⌕</span>
            <input
              style={styles.searchInput}
              placeholder="Rechercher par référence, client, téléphone..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            style={styles.select}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="Tous">Tous les statuts</option>
            {STATUS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div style={styles.empty}>
            <div style={styles.spinner}>↻</div>
            Chargement des dépôts...
          </div>
        ) : filtered.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>▤</div>
            <strong>Aucun dépôt trouvé</strong>
            <p>Crée un nouveau dépôt ou modifie tes critères de recherche.</p>
            <button style={styles.primaryButton} onClick={() => setShowForm(true)}>
              + Créer un dépôt
            </button>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Référence / Date</th>
                  <th>Client</th>
                  <th>Articles</th>
                  <th>Récupération</th>
                  <th>Total</th>
                  <th>Payé / Solde</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((depot) => {
                  const solde = Math.max(
                    Number(depot.total) - Number(depot.montant_paye),
                    0,
                  )

                  return (
                    <tr key={depot.id}>
                      <td>
                        <strong style={styles.reference}>{depot.reference}</strong>
                        <div style={styles.smallMuted}>{dateText(depot.date_depot)}</div>
                      </td>
                      <td>
                        <strong>{depot.client_nom}</strong>
                        <div style={styles.smallMuted}>{depot.client_telephone}</div>
                      </td>
                      <td>
                        <strong>{depot.articles.length} ligne(s)</strong>
                        <div style={styles.smallMuted}>
                          {depot.articles.reduce((sum, item) => sum + Number(item.quantite || 0), 0)} vêtement(s)
                        </div>
                      </td>
                      <td>{dateText(depot.date_recuperation_prevue)}</td>
                      <td><strong>{money(depot.total, depot.devise)}</strong></td>
                      <td>
                        <div style={{ color: C.green, fontWeight: 700 }}>
                          {money(depot.montant_paye, depot.devise)}
                        </div>
                        <div style={{ color: solde > 0 ? C.red : C.muted, fontSize: 12 }}>
                          Solde : {money(solde, depot.devise)}
                        </div>
                      </td>
                      <td><StatusBadge status={depot.statut} /></td>
                      <td>
                        <div style={styles.actionGroup}>
                          <button
                            style={styles.iconButton}
                            title="Voir les détails"
                            onClick={() => void openDepot(depot)}
                          >
                            Voir
                          </button>
                          <button
                            style={styles.iconButton}
                            title="Imprimer la facture"
                            onClick={() => printFor(depot, "FACTURE DE DÉPÔT")}
                          >
                            Facture
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={styles.tableFooter}>
          <span>{filtered.length} dépôt(s) affiché(s)</span>
          <span>Les montants sont présentés dans la devise de chaque dépôt.</span>
        </div>
      </div>

      {showForm && (
        <Modal title="Nouveau dépôt" subtitle="Enregistre les vêtements confiés par un client." onClose={resetForm} wide>
          <div style={styles.formGrid}>
            <Field label="Nom du client *">
              <input style={styles.input} value={clientNom} onChange={(e) => setClientNom(e.target.value)} placeholder="Nom complet" />
            </Field>
            <Field label="Téléphone *">
              <input style={styles.input} value={clientTelephone} onChange={(e) => setClientTelephone(e.target.value)} placeholder="+243..." />
            </Field>
            <Field label="Date de récupération prévue">
              <input style={styles.input} type="date" min={localDate()} value={dateRecuperation} onChange={(e) => setDateRecuperation(e.target.value)} />
            </Field>
            <Field label="Devise">
              <select style={styles.input} value={devise} onChange={(e) => setDevise(e.target.value)}>
                <option value="USD">USD — Dollar américain</option>
                <option value="CDF">CDF — Franc congolais</option>
              </select>
            </Field>
          </div>

          <div style={styles.sectionHeading}>
            <div>
              <h3 style={styles.sectionTitle}>Vêtements et services</h3>
              <p style={styles.panelSub}>Ajoute une ligne pour chaque type de vêtement ou service.</p>
            </div>
            <button style={styles.secondaryButton} onClick={() => setArticles((current) => [...current, newArticle()])}>
              + Ajouter un article
            </button>
          </div>

          <div style={styles.articleList}>
            {articles.map((article, index) => (
              <div key={index} style={styles.articleCard}>
                <div style={styles.articleHeader}>
                  <strong>Article {index + 1}</strong>
                  {articles.length > 1 && (
                    <button
                      style={styles.removeButton}
                      onClick={() => setArticles((current) => current.filter((_, i) => i !== index))}
                    >
                      Supprimer
                    </button>
                  )}
                </div>

                <div style={styles.articleGrid}>
                  <Field label="Type de vêtement *">
                    <input style={styles.input} value={article.type_vetement} onChange={(e) => updateArticle(index, "type_vetement", e.target.value)} placeholder="Chemise, pantalon..." />
                  </Field>
                  <Field label="Service">
                    <select style={styles.input} value={article.service} onChange={(e) => updateArticle(index, "service", e.target.value)}>
                      {SERVICES.map((service) => <option key={service}>{service}</option>)}
                    </select>
                  </Field>
                  <Field label="Marque">
                    <input style={styles.input} value={article.marque} onChange={(e) => updateArticle(index, "marque", e.target.value)} placeholder="Facultatif" />
                  </Field>
                  <Field label="Modèle">
                    <input style={styles.input} value={article.modele} onChange={(e) => updateArticle(index, "modele", e.target.value)} placeholder="Facultatif" />
                  </Field>
                  <Field label="Couleur">
                    <input style={styles.input} value={article.couleur} onChange={(e) => updateArticle(index, "couleur", e.target.value)} placeholder="Ex. : noir" />
                  </Field>
                  <Field label="Quantité *">
                    <input style={styles.input} type="number" min="1" step="1" value={article.quantite} onChange={(e) => updateArticle(index, "quantite", Math.max(1, Number(e.target.value) || 1))} />
                  </Field>
                  <Field label={`Prix unitaire (${devise}) *`}>
                    <input style={styles.input} type="number" min="0" step="0.01" value={article.prix_unitaire} onChange={(e) => updateArticle(index, "prix_unitaire", Math.max(0, Number(e.target.value) || 0))} />
                  </Field>
                  <Field label="Total de la ligne">
                    <div style={styles.readonlyValue}>{money(article.quantite * article.prix_unitaire, devise)}</div>
                  </Field>
                </div>
              </div>
            ))}
          </div>

          <Field label="Notes / observations">
            <textarea style={styles.textarea} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tache particulière, vêtement délicat, remarques..." rows={3} />
          </Field>

          <div style={styles.totalBox}>
            <div>
              <div style={styles.smallMuted}>TOTAL DU DÉPÔT</div>
              <div style={styles.totalNumber}>{money(formTotal, devise)}</div>
            </div>
            <div style={styles.totalHint}>Le montant payé initial est de 0. Le paiement peut être enregistré après la création du dépôt.</div>
          </div>

          <div style={styles.modalActions}>
            <button style={styles.secondaryButton} onClick={resetForm} disabled={saving}>Annuler</button>
            <button style={{ ...styles.primaryButton, opacity: saving ? 0.7 : 1 }} onClick={() => void createDepot()} disabled={saving}>
              {saving ? "Enregistrement..." : "Enregistrer le dépôt"}
            </button>
          </div>
        </Modal>
      )}

      {selected && (
        <Modal title={`Dépôt ${selected.reference}`} subtitle={`Client : ${selected.client_nom}`} onClose={() => { setSelected(null); setLatestPayment(null) }} wide>
          <div style={styles.detailGrid}>
            <Detail label="Référence" value={selected.reference} />
            <Detail label="Téléphone" value={selected.client_telephone} />
            <Detail label="Date du dépôt" value={dateTimeText(selected.date_depot)} />
            <Detail label="Récupération prévue" value={dateText(selected.date_recuperation_prevue)} />
            <Detail label="Récupération réelle" value={dateTimeText(selected.date_recuperation_reelle)} />
            <Detail label="Statut" value={selected.statut} />
          </div>

          {selected.notes && (
            <div style={styles.notesBox}>
              <strong>Notes :</strong> {selected.notes}
            </div>
          )}

          <h3 style={styles.sectionTitle}>Articles du dépôt</h3>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Vêtement</th>
                  <th>Service</th>
                  <th>Couleur</th>
                  <th>Quantité</th>
                  <th>Prix unitaire</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {selected.articles.map((article, index) => (
                  <tr key={article.id ?? index}>
                    <td>
                      <strong>{article.type_vetement}</strong>
                      <div style={styles.smallMuted}>{[article.marque, article.modele].filter(Boolean).join(" · ") || "—"}</div>
                    </td>
                    <td>{article.service}</td>
                    <td>{article.couleur || "—"}</td>
                    <td>{article.quantite}</td>
                    <td>{money(article.prix_unitaire, selected.devise)}</td>
                    <td><strong>{money(article.total, selected.devise)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={styles.detailTotals}>
            <Detail label="Total" value={money(selected.total, selected.devise)} />
            <Detail label="Montant payé" value={money(selected.montant_paye, selected.devise)} />
            <Detail label="Solde restant" value={money(Math.max(Number(selected.total) - Number(selected.montant_paye), 0), selected.devise)} />
          </div>

          {latestPayment && (
            <div style={styles.paymentBox}>
              <strong>Dernier paiement</strong>
              <div style={styles.paymentLine}>
                <span>{money(latestPayment.montant, selected.devise)} · {latestPayment.mode_paiement}</span>
                <span>{dateTimeText(latestPayment.date_paiement)}</span>
              </div>
              {latestPayment.reference && (
                <div style={styles.smallMuted}>Référence : {latestPayment.reference}</div>
              )}
              <button style={styles.secondaryButton} onClick={() => printDocument("REÇU DE PAIEMENT", establishment, selected, latestPayment)}>
                Imprimer le dernier reçu
              </button>
            </div>
          )}

          <div style={styles.statusControl}>
            <Field label="Modifier le statut">
              <select
                style={styles.input}
                value={selected.statut}
                disabled={selected.statut === "Annulé" || saving}
                onChange={(e) => void changeStatus(selected, e.target.value)}
              >
                {STATUS.map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
            <div style={styles.statusHint}>Le changement de statut est enregistré dans Supabase.</div>
          </div>

          <div style={styles.modalActions}>
            <button style={styles.secondaryButton} onClick={() => printFor(selected, "FACTURE DE DÉPÔT")}>
              Imprimer la facture
            </button>
            <button
              style={styles.primaryButton}
              disabled={saving || selected.statut === "Annulé" || Number(selected.montant_paye) >= Number(selected.total)}
              onClick={() => void registerPayment(selected)}
            >
              {saving ? "Traitement..." : "＋ Enregistrer un paiement"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div style={styles.metric}>
      <div style={styles.metricTop}>
        <span style={styles.metricLabel}>{label}</span>
        <span style={styles.metricDot} />
      </div>
      <div style={styles.metricValue}>{value}</div>
      <div style={styles.metricDetail}>{detail}</div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, { bg: string; color: string }> = {
    "Déposé": { bg: "#F3F4F6", color: "#4B5563" },
    "En lavage": { bg: "#DBEAFE", color: "#1D4ED8" },
    "Prêt": { bg: "#DCFCE7", color: "#166534" },
    "Récupéré": { bg: "#E5E7EB", color: "#374151" },
    "Annulé": { bg: "#FEE2E2", color: "#991B1B" },
  }

  const color = colors[status] ?? colors["Déposé"]

  return (
    <span style={{
      display: "inline-block",
      background: color.bg,
      color: color.color,
      borderRadius: 30,
      padding: "6px 10px",
      fontSize: 11,
      fontWeight: 800,
      whiteSpace: "nowrap",
    }}>
      {status}
    </span>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label style={styles.field}>
      <span style={styles.fieldLabel}>{label}</span>
      {children}
    </label>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.detail}>
      <div style={styles.detailLabel}>{label}</div>
      <div style={styles.detailValue}>{value}</div>
    </div>
  )
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div style={styles.overlay} onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose()
    }}>
      <div style={{ ...styles.modal, maxWidth: wide ? 1050 : 650 }}>
        <div style={styles.modalHeader}>
          <div>
            <h2 style={styles.modalTitle}>{title}</h2>
            {subtitle && <p style={styles.panelSub}>{subtitle}</p>}
          </div>
          <button style={styles.modalClose} onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <div style={styles.modalBody}>{children}</div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: C.bg,
    color: C.dark,
    padding: "24px clamp(12px, 3vw, 34px) 40px",
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
    paddingBottom: 22,
    borderBottom: `1px solid ${C.border}`,
  },
  brand: { display: "flex", alignItems: "center", gap: 12 },
  logo: {
    width: 48,
    height: 48,
    display: "grid",
    placeItems: "center",
    background: C.red,
    color: C.white,
    borderRadius: 13,
    fontSize: 18,
    fontWeight: 900,
    letterSpacing: -1,
    boxShadow: "0 6px 16px #c6282825",
  },
  brandTitle: { fontSize: 16, fontWeight: 900, letterSpacing: 1 },
  brandSub: { fontSize: 10, color: C.muted, fontWeight: 800, letterSpacing: 2, marginTop: 3 },
  headerActions: { display: "flex", gap: 10, flexWrap: "wrap" },
  primaryButton: {
    background: C.red,
    color: C.white,
    border: "1px solid transparent",
    padding: "11px 16px",
    borderRadius: 9,
    fontSize: 13,
    fontWeight: 800,
    cursor: "pointer",
  },
  secondaryButton: {
    background: C.white,
    color: C.dark,
    border: `1px solid ${C.border}`,
    padding: "10px 14px",
    borderRadius: 9,
    fontSize: 12,
    fontWeight: 750,
    cursor: "pointer",
  },
  intro: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: "28px 0 24px",
  },
  eyebrow: { color: C.red, fontSize: 10, fontWeight: 900, letterSpacing: 2 },
  pageTitle: { fontSize: "clamp(24px, 3vw, 34px)", margin: "8px 0 7px", letterSpacing: -1.2 },
  subtitle: { color: C.muted, fontSize: 13, margin: 0, lineHeight: 1.6 },
  establishment: { fontSize: 12, marginTop: 12, color: C.muted },
  introMark: {
    width: 76,
    height: 76,
    borderRadius: 22,
    background: C.dark,
    color: C.white,
    display: "grid",
    placeItems: "center",
    fontSize: 24,
    fontWeight: 900,
    flexShrink: 0,
  },
  errorBanner: {
    background: "#FEF2F2",
    border: "1px solid #FECACA",
    color: "#991B1B",
    borderRadius: 10,
    padding: "12px 14px",
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    fontSize: 13,
    marginBottom: 12,
  },
  successBanner: {
    background: "#F0FDF4",
    border: "1px solid #BBF7D0",
    color: "#166534",
    borderRadius: 10,
    padding: "12px 14px",
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    fontSize: 13,
    marginBottom: 12,
  },
  closeMessage: { border: 0, background: "transparent", color: "inherit", fontSize: 20, cursor: "pointer" },
  metrics: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
    marginBottom: 14,
  },
  metric: {
    background: C.white,
    border: `1px solid ${C.border}`,
    borderRadius: 13,
    padding: "18px 18px 17px",
    minWidth: 0,
  },
  metricTop: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  metricLabel: { color: C.muted, fontSize: 12, fontWeight: 700 },
  metricDot: { width: 8, height: 8, borderRadius: 99, background: C.red, flexShrink: 0 },
  metricValue: { fontSize: 25, fontWeight: 900, letterSpacing: -0.7, marginTop: 15, overflowWrap: "anywhere" },
  metricDetail: { color: C.muted, fontSize: 11, marginTop: 7 },
  notice: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: C.dark,
    color: C.white,
    borderRadius: 13,
    padding: "17px 20px",
    marginBottom: 22,
  },
  noticeLabel: { fontSize: 12, color: "#D4D4D4", fontWeight: 650 },
  noticeValue: { fontSize: 23, fontWeight: 900, marginTop: 5 },
  noticeIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    background: C.red,
    display: "grid",
    placeItems: "center",
    fontSize: 22,
    fontWeight: 900,
  },
  panel: { background: C.white, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden" },
  panelHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap", padding: "20px 20px 15px" },
  panelTitle: { margin: 0, fontSize: 17, fontWeight: 850, letterSpacing: -0.3 },
  panelSub: { margin: "6px 0 0", color: C.muted, fontSize: 12, lineHeight: 1.5 },
  refreshButton: { border: `1px solid ${C.border}`, borderRadius: 8, padding: "9px 12px", background: C.white, cursor: "pointer", fontSize: 12, fontWeight: 750 },
  filters: { display: "flex", gap: 10, padding: "0 20px 17px", flexWrap: "wrap" },
  searchBox: { display: "flex", alignItems: "center", gap: 9, border: `1px solid ${C.border}`, borderRadius: 9, padding: "0 12px", flex: "1 1 300px", minWidth: 0 },
  searchInput: { border: 0, outline: 0, padding: "11px 0", width: "100%", fontSize: 12, background: "transparent", color: C.dark },
  select: { border: `1px solid ${C.border}`, borderRadius: 9, padding: "10px 12px", fontSize: 12, background: C.white, color: C.dark, minWidth: 155 },
  tableWrap: { width: "100%", overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 12, minWidth: 920 },
  smallMuted: { color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 1.5 },
  reference: { color: C.red, fontSize: 12 },
  actionGroup: { display: "flex", gap: 6, flexWrap: "wrap" },
  iconButton: { border: `1px solid ${C.border}`, background: C.white, padding: "7px 9px", borderRadius: 7, fontSize: 11, fontWeight: 750, cursor: "pointer", whiteSpace: "nowrap" },
  tableFooter: { display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "13px 20px", borderTop: `1px solid ${C.border}`, color: C.muted, fontSize: 11 },
  empty: { display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "48px 20px", color: C.muted, gap: 9 },
  emptyIcon: { width: 54, height: 54, borderRadius: 16, background: "#FEE2E2", color: C.red, display: "grid", placeItems: "center", fontSize: 24, marginBottom: 5 },
  spinner: { fontSize: 30, color: C.red },
  overlay: { position: "fixed", inset: 0, zIndex: 9999, background: "#00000085", display: "flex", justifyContent: "center", alignItems: "center", padding: 14 },
  modal: { width: "100%", maxHeight: "94vh", background: C.white, borderRadius: 15, overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: "0 25px 80px #0003" },
  modalHeader: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 15, padding: "20px 22px", borderBottom: `1px solid ${C.border}` },
  modalTitle: { margin: 0, fontSize: 20, fontWeight: 900, letterSpacing: -0.5 },
  modalClose: { border: 0, background: "#F3F4F6", color: C.dark, borderRadius: 8, width: 33, height: 33, fontSize: 22, cursor: "pointer", flexShrink: 0 },
  modalBody: { padding: 22, overflowY: "auto" },
  formGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 15, marginBottom: 23 },
  field: { display: "flex", flexDirection: "column", gap: 7, minWidth: 0, marginBottom: 13 },
  fieldLabel: { fontSize: 12, fontWeight: 800, color: "#404040" },
  input: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 11px", outlineColor: C.red, background: C.white, color: C.dark, fontSize: 12 },
  textarea: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.border}`, borderRadius: 8, padding: 11, resize: "vertical", fontFamily: "inherit", fontSize: 12, outlineColor: C.red },
  sectionHeading: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "6px 0 14px" },
  sectionTitle: { margin: "0 0 6px", fontSize: 15, fontWeight: 850 },
  articleList: { display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 },
  articleCard: { border: `1px solid ${C.border}`, borderRadius: 11, padding: 15, background: "#FCFCFC" },
  articleHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14, fontSize: 13 },
  removeButton: { background: "transparent", border: 0, color: C.red, fontSize: 11, fontWeight: 800, cursor: "pointer" },
  articleGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0 12px" },
  readonlyValue: { border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 11px", background: "#F5F5F5", fontSize: 12, fontWeight: 850 },
  totalBox: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18, flexWrap: "wrap", background: "#F9FAFB", border: `1px solid ${C.border}`, borderRadius: 11, padding: 17, marginTop: 8 },
  smallMutedBlock: { color: C.muted, fontSize: 11 },
  totalNumber: { fontSize: 25, color: C.red, fontWeight: 900, marginTop: 5 },
  totalHint: { maxWidth: 300, color: C.muted, fontSize: 11, lineHeight: 1.6 },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${C.border}`, paddingTop: 17, marginTop: 18 },
  detailGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 22 },
  detail: { border: `1px solid ${C.border}`, borderRadius: 9, padding: 12, minWidth: 0 },
  detailLabel: { color: C.muted, fontSize: 11, marginBottom: 7 },
  detailValue: { fontSize: 12, fontWeight: 800, overflowWrap: "anywhere" },
  notesBox: { background: "#F9FAFB", borderRadius: 8, padding: 13, marginBottom: 20, fontSize: 12, lineHeight: 1.6 },
  detailTotals: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginTop: 16 },
  paymentBox: { background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 10, padding: 14, marginTop: 18, display: "flex", flexDirection: "column", gap: 10, fontSize: 12 },
  paymentLine: { display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  statusControl: { marginTop: 20, display: "grid", gridTemplateColumns: "minmax(200px, 1fr) minmax(180px, 1fr)", alignItems: "center", gap: 15 },
  statusHint: { color: C.muted, fontSize: 11, lineHeight: 1.6 },
}
