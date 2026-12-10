
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Payment = {
  id: string;
  etablissement_id: string;
  commande_id: string;
  montant: number;
  devise: string;
  mode_paiement: string;
  reference_paiement: string | null;
  commentaire: string | null;
  utilisateur_id: string | null;
  date_paiement: string;
};

type Order = {
  id: string;
  numero_commande: string;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  devise: string;
  statut: string;
  date_commande: string;
};

const paymentModes = [
  { value: "especes", label: "Espèces" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "banque", label: "Banque" },
  { value: "carte", label: "Carte bancaire" },
  { value: "autre", label: "Autre" },
];

const money = (amount: number, currency: string) =>
  `${Number(amount || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${currency}`;

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });

export default function RestaurantPaiements({
  establishmentId,
  onBack,
}: Props) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("toutes");
  const [modeFilter, setModeFilter] = useState("tous");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("especes");
  const [reference, setReference] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    if (!establishmentId) {
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [paymentResult, orderResult] = await Promise.all([
        supabase
          .from("restaurant_paiements")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_paiement", { ascending: false })
          .limit(1000),

        supabase
          .from("restaurant_commandes")
          .select(
            "id,numero_commande,total,montant_paye,reste_a_payer,devise,statut,date_commande"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_commande", { ascending: false })
          .limit(1000),
      ]);

      if (paymentResult.error) throw paymentResult.error;
      if (orderResult.error) throw orderResult.error;

      setPayments((paymentResult.data ?? []) as Payment[]);
      setOrders((orderResult.data ?? []) as Order[]);
    } catch (e) {
      console.error(e);
      setError(
        "Impossible de charger les paiements. Vérifie les politiques RLS et les droits Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const orderById = useMemo(
    () => new Map(orders.map((order) => [order.id, order])),
    [orders]
  );

  const unpaidOrders = orders.filter(
    (order) =>
      Number(order.reste_a_payer) > 0 &&
      order.statut !== "annulee"
  );

  const filteredPayments = payments.filter((payment) => {
    const order = orderById.get(payment.commande_id);
    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      (order?.numero_commande ?? "").toLowerCase().includes(query) ||
      (payment.reference_paiement ?? "").toLowerCase().includes(query) ||
      (payment.commentaire ?? "").toLowerCase().includes(query);

    const matchesCurrency =
      currencyFilter === "toutes" || payment.devise === currencyFilter;

    const matchesMode =
      modeFilter === "tous" || payment.mode_paiement === modeFilter;

    const paymentDate = new Date(payment.date_paiement);
    const matchesFrom =
      !dateFrom ||
      paymentDate >= new Date(`${dateFrom}T00:00:00`);

    const matchesTo =
      !dateTo ||
      paymentDate <= new Date(`${dateTo}T23:59:59.999`);

    return (
      matchesSearch &&
      matchesCurrency &&
      matchesMode &&
      matchesFrom &&
      matchesTo
    );
  });

  const totals = useMemo(() => {
    const result = {
      CDF: 0,
      USD: 0,
      CDFCount: 0,
      USDCount: 0,
    };

    for (const payment of filteredPayments) {
      const value = Number(payment.montant) || 0;

      if (payment.devise === "CDF") {
        result.CDF += value;
        result.CDFCount += 1;
      } else if (payment.devise === "USD") {
        result.USD += value;
        result.USDCount += 1;
      }
    }

    return result;
  }, [filteredPayments]);

  const selectedOrder = orders.find(
    (order) => order.id === selectedOrderId
  );

  async function submitPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedOrder) {
      setError("Sélectionne une commande à encaisser.");
      return;
    }

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      setError("Le montant doit être supérieur à zéro.");
      return;
    }

    if (value > Number(selectedOrder.reste_a_payer)) {
      setError("Le montant dépasse le reste à payer.");
      return;
    }

    setSaving(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "restaurant_enregistrer_paiement",
        {
          p_commande_id: selectedOrder.id,
          p_montant: value,
          p_devise: selectedOrder.devise,
          p_mode_paiement: mode,
          p_reference: reference.trim() || null,
          p_commentaire: comment.trim() || null,
        }
      );

      if (rpcError) throw rpcError;

      setSuccess(
        `Paiement enregistré pour ${selectedOrder.numero_commande}.`
      );
      setSelectedOrderId("");
      setAmount("");
      setMode("especes");
      setReference("");
      setComment("");
      await loadData();
    } catch (e) {
      console.error(e);
      setError(
        "Échec de l'encaissement. Vérifie le solde, la devise et les droits de la fonction SQL."
      );
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    const rows = [
      [
        "Date",
        "Commande",
        "Montant",
        "Devise",
        "Mode",
        "Référence",
        "Commentaire",
      ],
      ...filteredPayments.map((payment) => [
        dateLabel(payment.date_paiement),
        orderById.get(payment.commande_id)?.numero_commande ??
          payment.commande_id,
        String(payment.montant),
        payment.devise,
        paymentModes.find((item) => item.value === payment.mode_paiement)
          ?.label ?? payment.mode_paiement,
        payment.reference_paiement ?? "",
        payment.commentaire ?? "",
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(";")
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `paiements-restaurant-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-7">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-3 text-sm font-semibold text-red-700 hover:text-red-900"
            >
              ← Retour au restaurant
            </button>
            <h1 className="text-2xl font-bold md:text-3xl">
              Paiements du restaurant
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Encaissements, soldes, références et historique des paiements
            </p>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredPayments.length === 0}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold hover:bg-slate-100 disabled:opacity-50"
          >
            Exporter en CSV
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-3 font-bold"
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
              onClick={() => setSuccess("")}
              className="ml-3 font-bold"
            >
              ×
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Encaissements en CDF</p>
            <p className="mt-2 text-2xl font-bold text-green-700">
              {money(totals.CDF, "CDF")}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {totals.CDFCount} paiement(s) dans la sélection
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Encaissements en USD</p>
            <p className="mt-2 text-2xl font-bold text-green-700">
              {money(totals.USD, "USD")}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {totals.USDCount} paiement(s) dans la sélection
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Commandes à solder</p>
            <p className="mt-2 text-2xl font-bold text-red-700">
              {unpaidOrders.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Commandes ayant un reste à payer
            </p>
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <h2 className="mb-5 text-xl font-bold">Enregistrer un paiement</h2>

          <form onSubmit={submitPayment} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-medium">
                Commande à encaisser
                <select
                  required
                  value={selectedOrderId}
                  onChange={(e) => {
                    setSelectedOrderId(e.target.value);
                    const order = orders.find(
                      (item) => item.id === e.target.value
                    );
                    setAmount(
                      order ? String(Number(order.reste_a_payer)) : ""
                    );
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  <option value="">Choisir une commande</option>
                  {unpaidOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.numero_commande} — reste{" "}
                      {money(Number(order.reste_a_payer), order.devise)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium">
                Montant à recevoir
                <input
                  required
                  type="number"
                  min="0.01"
                  max={selectedOrder?.reste_a_payer}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={!selectedOrder}
                  className="w-full rounded-xl border border-slate-300 p-3 disabled:bg-slate-100"
                />
              </label>

              <label className="space-y-2 text-sm font-medium">
                Mode de paiement
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  {paymentModes.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium">
                Référence du paiement
                <input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="N° transaction, reçu ou référence"
                  className="w-full rounded-xl border border-slate-300 p-3"
                />
              </label>
            </div>

            <label className="block space-y-2 text-sm font-medium">
              Commentaire (facultatif)
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Informations supplémentaires..."
                className="w-full rounded-xl border border-slate-300 p-3"
              />
            </label>

            {selectedOrder && (
              <div className="rounded-xl bg-slate-100 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span>Total de la commande</span>
                  <strong>
                    {money(
                      Number(selectedOrder.total),
                      selectedOrder.devise
                    )}
                  </strong>
                </div>
                <div className="mt-2 flex justify-between gap-3">
                  <span>Déjà encaissé</span>
                  <strong>
                    {money(
                      Number(selectedOrder.montant_paye),
                      selectedOrder.devise
                    )}
                  </strong>
                </div>
                <div className="mt-2 flex justify-between gap-3 text-red-700">
                  <span>Reste avant paiement</span>
                  <strong>
                    {money(
                      Number(selectedOrder.reste_a_payer),
                      selectedOrder.devise
                    )}
                  </strong>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving || !selectedOrder}
              className="rounded-xl bg-red-700 px-6 py-3 font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Enregistrement..." : "Confirmer l'encaissement"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Historique des paiements</h2>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Actualiser
            </button>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Commande ou référence..."
              className="rounded-xl border border-slate-300 p-3 lg:col-span-2"
            />

            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white p-3"
            >
              <option value="toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white p-3"
            >
              <option value="tous">Tous les modes</option>
              {paymentModes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCurrencyFilter("toutes");
                setModeFilter("tous");
                setDateFrom("");
                setDateTo("");
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50"
            >
              Effacer les filtres
            </button>

            <label className="space-y-1 text-xs text-slate-500">
              Du
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="block w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
              />
            </label>

            <label className="space-y-1 text-xs text-slate-500">
              Au
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="block w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
              />
            </label>
          </div>

          {loading ? (
            <p className="py-10 text-center text-slate-500">
              Chargement des paiements...
            </p>
          ) : filteredPayments.length === 0 ? (
            <p className="py-10 text-center text-slate-500">
              Aucun paiement trouvé pour ces critères.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Commande</th>
                    <th className="p-3">Montant</th>
                    <th className="p-3">Mode</th>
                    <th className="p-3">Référence</th>
                    <th className="p-3">Commentaire</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="border-t">
                      <td className="whitespace-nowrap p-3">
                        {dateLabel(payment.date_paiement)}
                      </td>
                      <td className="p-3 font-semibold">
                        {orderById.get(payment.commande_id)
                          ?.numero_commande ?? "Commande"}
                      </td>
                      <td className="whitespace-nowrap p-3 font-bold text-green-700">
                        {money(Number(payment.montant), payment.devise)}
                      </td>
                      <td className="p-3">
                        {paymentModes.find(
                          (item) => item.value === payment.mode_paiement
                        )?.label ?? payment.mode_paiement}
                      </td>
                      <td className="p-3">
                        {payment.reference_paiement || "—"}
                      </td>
                      <td className="max-w-xs p-3">
                        {payment.commentaire || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && (
            <p className="mt-4 text-sm text-slate-500">
              {filteredPayments.length} paiement(s) affiché(s). Les totaux CDF
              et USD sont calculés séparément.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
