
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type MenuItem = {
  id: string;
  nom: string;
  prix: number;
  devise: "CDF" | "USD";
  disponible: boolean;
  type_article: string;
};

type TableItem = {
  id: string;
  numero: string;
  capacite: number;
  statut: string;
  actif: boolean;
};

type ClientItem = {
  id: string;
  nom: string;
  telephone?: string | null;
};

type OrderLine = {
  menu_id: string;
  nom_article: string;
  quantite: number;
  prix_unitaire: number;
  notes: string;
};

type Order = {
  id: string;
  numero_commande: string;
  type_commande: string;
  statut: string;
  devise: string;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  table_id: string | null;
  client_id: string | null;
  notes: string | null;
  date_commande: string;
};

type DetailLine = {
  id: string;
  nom_article: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
  notes: string | null;
  statut_preparation: string;
};

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    const message = String(error.message);
    const code =
      "code" in error && error.code
        ? ` (code : ${String(error.code)})`
        : "";

    return `${message}${code}`;
  }

  return String(error);
}

const money = (value: number, currency: string) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${currency}`;

const orderTypes = [
  { value: "sur_place", label: "Sur place" },
  { value: "a_emporter", label: "À emporter" },
  { value: "livraison", label: "Livraison" },
];

const orderStatuses = [
  { value: "en_attente", label: "En attente" },
  { value: "en_preparation", label: "En préparation" },
  { value: "prete", label: "Prête" },
  { value: "servie", label: "Servie" },
  { value: "terminee", label: "Terminée" },
  { value: "annulee", label: "Annulée" },
];

const paymentModes = [
  { value: "especes", label: "Espèces" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "banque", label: "Banque" },
  { value: "carte", label: "Carte" },
  { value: "autre", label: "Autre" },
];

const statusLabel = (status: string) =>
  orderStatuses.find((item) => item.value === status)?.label ?? status;

export default function RestaurantCommandes({
  establishmentId,
  onBack,
}: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<TableItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("tous");
  const [showForm, setShowForm] = useState(false);

  const [typeCommande, setTypeCommande] = useState("sur_place");
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF");
  const [tableId, setTableId] = useState("");
  const [clientId, setClientId] = useState("");
  const [notes, setNotes] = useState("");
  const [remise, setRemise] = useState("0");
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lineNotes, setLineNotes] = useState("");
  const [lines, setLines] = useState<OrderLine[]>([]);

  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("especes");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentComment, setPaymentComment] = useState("");

  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailLines, setDetailLines] = useState<DetailLine[]>([]);

  const loadData = useCallback(async () => {
    if (!establishmentId) {
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [
        ordersResult,
        menuResult,
        tablesResult,
        clientsResult,
      ] = await Promise.all([
        supabase
          .from("restaurant_commandes")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_commande", { ascending: false })
          .limit(200),

        supabase
          .from("restaurant_menu")
          .select("id,nom,prix,devise,disponible,type_article")
          .eq("etablissement_id", establishmentId)
          .eq("disponible", true)
          .order("nom"),

        supabase
          .from("restaurant_tables")
          .select("id,numero,capacite,statut,actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("numero"),

        supabase
          .from("clients")
          .select("id,nom,telephone")
          .eq("etablissement_id", establishmentId)
          .order("nom")
          .limit(500),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (menuResult.error) throw menuResult.error;
      if (tablesResult.error) throw tablesResult.error;
      if (clientsResult.error) {
        console.warn("Chargement des clients :", clientsResult.error);
      }

      setOrders((ordersResult.data ?? []) as Order[]);
      setMenu((menuResult.data ?? []) as MenuItem[]);
      setTables((tablesResult.data ?? []) as TableItem[]);
      setClients(
        clientsResult.error
          ? []
          : ((clientsResult.data ?? []) as ClientItem[])
      );
    } catch (e: unknown) {
      console.error("Erreur détaillée de chargement :", e);
      setError(
        `Impossible de charger les commandes : ${getErrorMessage(e)}`
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableMenu = useMemo(
    () => menu.filter((item) => item.devise === devise),
    [menu, devise]
  );

  const subtotal = lines.reduce(
    (sum, line) => sum + line.quantite * line.prix_unitaire,
    0
  );

  const discount = Math.max(0, Number(remise) || 0);
  const total = Math.max(0, subtotal - discount);

  function resetForm() {
    setTypeCommande("sur_place");
    setDevise("CDF");
    setTableId("");
    setClientId("");
    setNotes("");
    setRemise("0");
    setSelectedMenuId("");
    setQuantity("1");
    setLineNotes("");
    setLines([]);
    setShowForm(false);
    setError("");
    setSuccess("");
  }

  function addLine() {
    setError("");
    setSuccess("");

    const item = availableMenu.find(
      (entry) => entry.id === selectedMenuId
    );
    const qty = Number(quantity);

    if (!item) {
      setError(
        "Sélectionne un article disponible dans la devise choisie."
      );
      return;
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      setError("La quantité doit être supérieure à zéro.");
      return;
    }

    setLines((current) => [
      ...current,
      {
        menu_id: item.id,
        nom_article: item.nom,
        quantite: qty,
        prix_unitaire: Number(item.prix),
        notes: lineNotes.trim(),
      },
    ]);

    setSelectedMenuId("");
    setQuantity("1");
    setLineNotes("");
  }

  function updateLineQuantity(index: number, value: string) {
    const qty = Number(value);

    if (!Number.isFinite(qty) || qty <= 0) return;

    setLines((current) =>
      current.map((line, i) =>
        i === index ? { ...line, quantite: qty } : line
      )
    );
  }

  async function createOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (lines.length === 0) {
      setError("Ajoute au moins un plat ou une boisson.");
      return;
    }

    if (!Number.isFinite(discount) || discount > subtotal) {
      setError(
        "La remise doit être positive et ne peut pas dépasser le sous-total."
      );
      return;
    }

    if (typeCommande === "sur_place" && !tableId) {
      setError("Sélectionne une table pour une commande sur place.");
      return;
    }

    if (typeCommande === "sur_place") {
      const chosenTable = tables.find(
        (table) => table.id === tableId
      );

      if (
        !chosenTable ||
        chosenTable.statut === "occupee" ||
        chosenTable.statut === "indisponible"
      ) {
        setError(
          "Cette table n'est pas disponible. Choisis une autre table."
        );
        return;
      }
    }

    setSaving(true);

    let newOrderId = "";

    try {
      const now = new Date();
      const orderNumber = `CMD-${now.getTime()}`;

      const { data: orderData, error: orderError } = await supabase
        .from("restaurant_commandes")
        .insert({
          etablissement_id: establishmentId,
          numero_commande: orderNumber,
          type_commande: typeCommande,
          statut: "en_attente",
          devise,
          table_id: typeCommande === "sur_place" ? tableId || null : null,
          client_id: clientId || null,
          sous_total: subtotal,
          remise: discount,
          total,
          montant_paye: 0,
          reste_a_payer: total,
          notes: notes.trim() || null,
          date_commande: now.toISOString(),
        })
        .select("id")
        .single();

      if (orderError) throw orderError;
      if (!orderData?.id) {
        throw new Error("La commande n'a pas été créée.");
      }

      newOrderId = orderData.id;

      const linePayload = lines.map((line) => ({
        commande_id: newOrderId,
        menu_id: line.menu_id,
        nom_article: line.nom_article,
        quantite: line.quantite,
        prix_unitaire: line.prix_unitaire,
        total_ligne: line.quantite * line.prix_unitaire,
        notes: line.notes || null,
        statut_preparation: "en_attente",
      }));

      const { error: linesError } = await supabase
        .from("restaurant_commande_lignes")
        .insert(linePayload);

      if (linesError) {
        console.error(
          "Échec d'insertion des articles de la commande :",
          linesError
        );

        // Tentative de nettoyage si les articles n'ont pas pu être enregistrés.
        const { error: deleteError } = await supabase
          .from("restaurant_commandes")
          .delete()
          .eq("id", newOrderId)
          .eq("etablissement_id", establishmentId);

        if (deleteError) {
          console.error(
            "Impossible de supprimer la commande incomplète :",
            deleteError
          );
        }

        throw new Error(
          `La commande a été créée, mais ses articles n'ont pas pu être enregistrés. ${getErrorMessage(linesError)}`
        );
      }

      if (typeCommande === "sur_place" && tableId) {
        const { error: tableError } = await supabase
          .from("restaurant_tables")
          .update({ statut: "occupee" })
          .eq("id", tableId)
          .eq("etablissement_id", establishmentId);

        if (tableError) {
          console.error(
            "Erreur de mise à jour de la table :",
            tableError
          );
          setSuccess(
            `Commande ${orderNumber} créée, mais le statut de la table n'a pas pu être mis à jour.`
          );
        }
      }

      if (!error) {
        setSuccess(`Commande ${orderNumber} créée avec succès.`);
      }

      resetForm();
      await loadData();
    } catch (e: unknown) {
      console.error("Erreur détaillée de création de commande :", e);

      setError(
        `Impossible de créer la commande : ${getErrorMessage(e)}`
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeOrderStatus(
    order: Order,
    nextStatus: string
  ) {
    setError("");
    setSuccess("");

    if (
      order.statut === "annulee" ||
      order.statut === "terminee"
    ) {
      setError("Cette commande est déjà terminée ou annulée.");
      return;
    }

    if (nextStatus === "annulee") {
      if (
        !window.confirm(
          `Annuler la commande ${order.numero_commande} ? Vérifie d'abord ses paiements.`
        )
      ) {
        return;
      }

      if (Number(order.montant_paye) > 0) {
        setError(
          "Cette commande a déjà reçu un paiement. Traite d'abord le remboursement ou la régularisation."
        );
        return;
      }
    }

    if (nextStatus === "en_preparation") {
      const { error: deductionError } = await supabase.rpc(
        "restaurant_deduire_ingredients_commande",
        { p_commande_id: order.id }
      );

      if (deductionError) {
        console.error(
          "Erreur de déduction des ingrédients :",
          deductionError
        );
        setError(
          `Impossible de lancer la préparation : ${getErrorMessage(deductionError)}`
        );
        return;
      }
    }

    const { error: updateError } = await supabase
      .from("restaurant_commandes")
      .update({
        statut: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("etablissement_id", establishmentId);

    if (updateError) {
      console.error(
        "Erreur de modification du statut :",
        updateError
      );
      setError(
        `Impossible de modifier le statut : ${getErrorMessage(updateError)}`
      );
      return;
    }

    if (order.table_id && nextStatus === "terminee") {
      const { error: tableError } = await supabase
        .from("restaurant_tables")
        .update({ statut: "libre" })
        .eq("id", order.table_id)
        .eq("etablissement_id", establishmentId);

      if (tableError) {
        console.error(
          "Erreur de libération de la table :",
          tableError
        );
      }
    }

    setSuccess(
      `Statut de ${order.numero_commande} mis à jour.`
    );
    await loadData();
  }

  async function openDetails(order: Order) {
    setDetailOrder(order);
    setDetailLines([]);
    setError("");

    const { data, error: detailsError } = await supabase
      .from("restaurant_commande_lignes")
      .select(
        "id,nom_article,quantite,prix_unitaire,total_ligne,notes,statut_preparation"
      )
      .eq("commande_id", order.id)
      .order("created_at");

    if (detailsError) {
      console.error(
        "Erreur de chargement des articles :",
        detailsError
      );
      setError(
        `Impossible de charger les articles : ${getErrorMessage(detailsError)}`
      );
      return;
    }

    setDetailLines((data ?? []) as DetailLine[]);
  }

  function openPayment(order: Order) {
    setPaymentOrder(order);
    setPaymentAmount(String(Number(order.reste_a_payer || 0)));
    setPaymentMode("especes");
    setPaymentReference("");
    setPaymentComment("");
    setError("");
    setSuccess("");
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!paymentOrder) return;

    setError("");
    setSuccess("");

    const amount = Number(paymentAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError(
        "Saisis un montant de paiement supérieur à zéro."
      );
      return;
    }

    if (amount > Number(paymentOrder.reste_a_payer)) {
      setError("Le montant dépasse le reste à payer.");
      return;
    }

    setSaving(true);

    try {
      const { error: paymentError } = await supabase.rpc(
        "restaurant_enregistrer_paiement",
        {
          p_commande_id: paymentOrder.id,
          p_montant: amount,
          p_devise: paymentOrder.devise,
          p_mode_paiement: paymentMode,
          p_reference: paymentReference.trim() || null,
          p_commentaire: paymentComment.trim() || null,
        }
      );

      if (paymentError) throw paymentError;

      const orderNumber = paymentOrder.numero_commande;

      setPaymentOrder(null);
      setSuccess(
        `Paiement enregistré pour ${orderNumber}.`
      );

      await loadData();
    } catch (e: unknown) {
      console.error(
        "Erreur détaillée d'enregistrement du paiement :",
        e
      );

      setError(
        `Impossible d'enregistrer le paiement : ${getErrorMessage(e)}`
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredOrders = orders.filter((order) => {
    const searchLower = search.toLowerCase();

    const matchesSearch =
      order.numero_commande.toLowerCase().includes(searchLower) ||
      order.statut.toLowerCase().includes(searchLower);

    const matchesStatus =
      filterStatus === "tous" || order.statut === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const pendingCount = orders.filter(
    (order) =>
      order.statut === "en_attente" ||
      order.statut === "en_preparation" ||
      order.statut === "prete"
  ).length;

  const unpaidCount = orders.filter(
    (order) =>
      Number(order.reste_a_payer) > 0 &&
      order.statut !== "annulee"
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-7">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-3 text-sm font-semibold text-red-700 hover:text-red-900"
            >
              ← Retour au restaurant
            </button>

            <h1 className="text-2xl font-bold md:text-3xl">
              Gestion des commandes
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Commandes, préparation, tables et encaissements
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="rounded-xl bg-red-700 px-5 py-3 font-semibold text-white shadow-sm hover:bg-red-800"
          >
            + Nouvelle commande
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span className="break-words">{error}</span>

            <button
              type="button"
              className="ml-3 font-bold"
              onClick={() => setError("")}
              aria-label="Fermer le message d'erreur"
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {success}

            <button
              type="button"
              className="ml-3 font-bold"
              onClick={() => setSuccess("")}
              aria-label="Fermer le message de succès"
            >
              ×
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Commandes enregistrées
            </p>
            <p className="mt-2 text-3xl font-bold">
              {orders.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">En cours</p>
            <p className="mt-2 text-3xl font-bold text-orange-600">
              {pendingCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">
              Paiements incomplets
            </p>
            <p className="mt-2 text-3xl font-bold text-red-700">
              {unpaidCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Tables actives</p>
            <p className="mt-2 text-3xl font-bold">
              {tables.length}
            </p>
          </div>
        </div>

        {showForm && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">
                Créer une commande
              </h2>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50"
              >
                Fermer
              </button>
            </div>

            <form onSubmit={createOrder} className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="space-y-2 text-sm font-medium">
                  Type de commande
                  <select
                    value={typeCommande}
                    onChange={(e) => {
                      setTypeCommande(e.target.value);
                      if (e.target.value !== "sur_place") {
                        setTableId("");
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3"
                  >
                    {orderTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2 text-sm font-medium">
                  Devise
                  <select
                    value={devise}
                    onChange={(e) => {
                      setDevise(e.target.value as "CDF" | "USD");
                      setSelectedMenuId("");
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3"
                  >
                    <option value="CDF">Franc congolais (CDF)</option>
                    <option value="USD">Dollar américain (USD)</option>
                  </select>
                </label>

                <label className="space-y-2 text-sm font-medium">
                  Client (facultatif)
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3"
                  >
                    <option value="">Client non précisé</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.nom}
                        {client.telephone
                          ? ` — ${client.telephone}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>

                {typeCommande === "sur_place" && (
                  <label className="space-y-2 text-sm font-medium">
                    Table
                    <select
                      required
                      value={tableId}
                      onChange={(e) => setTableId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white p-3"
                    >
                      <option value="">Choisir une table</option>

                      {tables
                        .filter(
                          (table) =>
                            table.statut === "libre" ||
                            table.statut === "reservee" ||
                            table.id === tableId
                        )
                        .map((table) => (
                          <option key={table.id} value={table.id}>
                            Table {table.numero} — {table.capacite} place(s)
                            {table.statut === "reservee"
                              ? " — Réservée"
                              : ""}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="mb-4 font-bold">Ajouter un article</h3>

                <div className="grid gap-3 md:grid-cols-4">
                  <label className="space-y-2 text-sm font-medium md:col-span-2">
                    Plat, boisson ou dessert
                    <select
                      value={selectedMenuId}
                      onChange={(e) =>
                        setSelectedMenuId(e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white p-3"
                    >
                      <option value="">
                        Sélectionner un article
                      </option>

                      {availableMenu.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nom} — {money(Number(item.prix), devise)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-2 text-sm font-medium">
                    Quantité
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 p-3"
                    />
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={addLine}
                      className="w-full rounded-xl bg-slate-900 p-3 font-semibold text-white hover:bg-slate-700"
                    >
                      Ajouter
                    </button>
                  </div>
                </div>

                <label className="mt-3 block space-y-2 text-sm font-medium">
                  Note pour cet article (facultatif)
                  <input
                    value={lineNotes}
                    onChange={(e) => setLineNotes(e.target.value)}
                    placeholder="Ex. sans piment, bien cuit..."
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-3">Article</th>
                      <th className="p-3">Prix unitaire</th>
                      <th className="p-3">Quantité</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {lines.map((line, index) => (
                      <tr
                        key={`${line.menu_id}-${index}`}
                        className="border-t"
                      >
                        <td className="p-3">
                          <div className="font-medium">
                            {line.nom_article}
                          </div>
                          {line.notes && (
                            <div className="text-xs text-slate-500">
                              {line.notes}
                            </div>
                          )}
                        </td>

                        <td className="p-3">
                          {money(line.prix_unitaire, devise)}
                        </td>

                        <td className="p-3">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={line.quantite}
                            onChange={(e) =>
                              updateLineQuantity(index, e.target.value)
                            }
                            className="w-24 rounded-lg border p-2"
                          />
                        </td>

                        <td className="p-3 font-semibold">
                          {money(
                            line.quantite * line.prix_unitaire,
                            devise
                          )}
                        </td>

                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() =>
                              setLines((current) =>
                                current.filter((_, i) => i !== index)
                              )
                            }
                            className="font-semibold text-red-700 hover:text-red-900"
                          >
                            Retirer
                          </button>
                        </td>
                      </tr>
                    ))}

                    {lines.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-6 text-center text-slate-500"
                        >
                          Aucun article ajouté pour le moment.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-sm font-medium">
                  Remise ({devise})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={remise}
                    onChange={(e) => setRemise(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>

                <label className="space-y-2 text-sm font-medium">
                  Notes générales
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instructions ou remarques..."
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-3 rounded-xl bg-slate-100 p-5 sm:ml-auto sm:max-w-sm">
                <div className="flex justify-between gap-4">
                  <span>Sous-total</span>
                  <strong>{money(subtotal, devise)}</strong>
                </div>

                <div className="flex justify-between gap-4">
                  <span>Remise</span>
                  <strong>{money(discount, devise)}</strong>
                </div>

                <div className="flex justify-between gap-4 border-t border-slate-300 pt-3 text-lg">
                  <span>Total à payer</span>
                  <strong className="text-red-700">
                    {money(total, devise)}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || lines.length === 0}
                className="w-full rounded-xl bg-red-700 px-5 py-3 font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "Enregistrement..."
                  : "Enregistrer la commande"}
              </button>
            </form>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              Historique des commandes
            </h2>

            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Actualiser
            </button>
          </div>

          <div className="mb-5 grid gap-3 md:grid-cols-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un numéro ou un statut..."
              className="rounded-xl border border-slate-300 p-3"
            />

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white p-3"
            >
              <option value="tous">Tous les statuts</option>
              {orderStatuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-slate-500">
              Chargement des commandes...
            </p>
          ) : filteredOrders.length === 0 ? (
            <p className="py-10 text-center text-slate-500">
              Aucune commande trouvée.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Numéro / Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Payé</th>
                    <th className="p-3">Reste</th>
                    <th className="p-3">Statut</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="border-t align-top">
                      <td className="p-3">
                        <div className="font-bold">
                          {order.numero_commande}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {new Date(order.date_commande).toLocaleString(
                            "fr-FR"
                          )}
                        </div>
                      </td>

                      <td className="p-3">
                        {orderTypes.find(
                          (item) => item.value === order.type_commande
                        )?.label ?? order.type_commande}
                      </td>

                      <td className="p-3 font-semibold">
                        {money(Number(order.total), order.devise)}
                      </td>

                      <td className="p-3 text-green-700">
                        {money(Number(order.montant_paye), order.devise)}
                      </td>

                      <td className="p-3 font-semibold text-red-700">
                        {money(Number(order.reste_a_payer), order.devise)}
                      </td>

                      <td className="p-3">
                        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
                          {statusLabel(order.statut)}
                        </span>
                      </td>

                      <td className="p-3">
                        <div className="flex min-w-40 flex-col items-start gap-2">
                          <button
                            type="button"
                            onClick={() => void openDetails(order)}
                            className="font-semibold text-slate-700 hover:text-black"
                          >
                            Voir les articles
                          </button>

                          {order.statut !== "terminee" &&
                            order.statut !== "annulee" && (
                              <label className="text-xs text-slate-500">
                                Statut
                                <select
                                  value={order.statut}
                                  onChange={(e) =>
                                    void changeOrderStatus(
                                      order,
                                      e.target.value
                                    )
                                  }
                                  className="mt-1 block rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900"
                                >
                                  {orderStatuses
                                    .filter(
                                      (status) =>
                                        status.value !== "annulee" ||
                                        order.statut === "en_attente"
                                    )
                                    .map((status) => (
                                      <option
                                        key={status.value}
                                        value={status.value}
                                      >
                                        {status.label}
                                      </option>
                                    ))}
                                </select>
                              </label>
                            )}

                          {Number(order.reste_a_payer) > 0 &&
                            order.statut !== "annulee" && (
                              <button
                                type="button"
                                onClick={() => openPayment(order)}
                                className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
                              >
                                Encaisser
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

        {detailOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <section className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">
                    {detailOrder.numero_commande}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Détail des articles commandés
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailOrder(null)}
                  className="rounded-lg border px-3 py-2"
                >
                  Fermer
                </button>
              </div>

              {detailLines.length === 0 ? (
                <p className="py-5 text-center text-slate-500">
                  Aucun article à afficher.
                </p>
              ) : (
                <div className="space-y-3">
                  {detailLines.map((line) => (
                    <div
                      key={line.id}
                      className="flex flex-wrap justify-between gap-3 rounded-xl border p-4"
                    >
                      <div>
                        <p className="font-semibold">
                          {line.nom_article}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Quantité : {line.quantite}
                        </p>

                        {line.notes && (
                          <p className="mt-1 text-sm text-slate-500">
                            Note : {line.notes}
                          </p>
                        )}

                        <p className="mt-1 text-xs text-slate-500">
                          Préparation : {line.statut_preparation}
                        </p>
                      </div>

                      <div className="font-bold">
                        {money(
                          Number(line.total_ligne),
                          detailOrder.devise
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 space-y-2 border-t pt-4">
                <div className="flex justify-between">
                  <span>Sous-total</span>
                  <strong>
                    {money(
                      Number(detailOrder.sous_total),
                      detailOrder.devise
                    )}
                  </strong>
                </div>

                <div className="flex justify-between">
                  <span>Remise</span>
                  <strong>
                    {money(
                      Number(detailOrder.remise),
                      detailOrder.devise
                    )}
                  </strong>
                </div>

                <div className="flex justify-between text-lg">
                  <span>Total</span>
                  <strong>
                    {money(
                      Number(detailOrder.total),
                      detailOrder.devise
                    )}
                  </strong>
                </div>
              </div>
            </section>
          </div>
        )}

        {paymentOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <section className="my-6 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">
                    Encaisser un paiement
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {paymentOrder.numero_commande}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPaymentOrder(null)}
                  className="rounded-lg border px-3 py-2"
                >
                  Fermer
                </button>
              </div>

              <div className="mb-5 rounded-xl bg-slate-100 p-4">
                <div className="flex justify-between gap-3">
                  <span>Total de la commande</span>
                  <strong>
                    {money(
                      Number(paymentOrder.total),
                      paymentOrder.devise
                    )}
                  </strong>
                </div>

                <div className="mt-2 flex justify-between gap-3">
                  <span>Déjà payé</span>
                  <strong>
                    {money(
                      Number(paymentOrder.montant_paye),
                      paymentOrder.devise
                    )}
                  </strong>
                </div>

                <div className="mt-2 flex justify-between gap-3 text-red-700">
                  <span>Reste à payer</span>
                  <strong>
                    {money(
                      Number(paymentOrder.reste_a_payer),
                      paymentOrder.devise
                    )}
                  </strong>
                </div>
              </div>

              <form onSubmit={recordPayment} className="space-y-4">
                <label className="block space-y-2 text-sm font-medium">
                  Montant ({paymentOrder.devise})
                  <input
                    required
                    type="number"
                    min="0.01"
                    max={paymentOrder.reste_a_payer}
                    step="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  Mode de paiement
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3"
                  >
                    {paymentModes.map((mode) => (
                      <option key={mode.value} value={mode.value}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  Référence (facultatif)
                  <input
                    value={paymentReference}
                    onChange={(e) =>
                      setPaymentReference(e.target.value)
                    }
                    placeholder="Référence Mobile Money, reçu..."
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  Commentaire (facultatif)
                  <textarea
                    rows={2}
                    value={paymentComment}
                    onChange={(e) =>
                      setPaymentComment(e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-green-700 p-3 font-bold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  {saving
                    ? "Enregistrement..."
                    : "Confirmer le paiement"}
                </button>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
