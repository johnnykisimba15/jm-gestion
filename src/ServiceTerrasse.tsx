
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Vente = {
  id: string;
  etablissement_id: string;
  numero_vente: string;
  table_id: string | null;
  nom_client: string | null;
  utilisateur_id: string | null;
  date_vente: string;
  montant_total: number;
  montant_paye: number;
  devise: "CDF" | "USD";
  mode_paiement: string | null;
  statut: "en_attente" | "payee" | "annulee" | string;
  commentaire: string | null;
  personnel_id: string | null;
  consommation_id: string | null;
};

type Personnel = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  poste: string;
  statut: string;
};

type TableTerrasse = { id: string; nom: string };
type Compte = { id: string; numero_compte: string; nom_client: string | null };

type LigneVente = {
  id: string;
  vente_id: string;
  nom_produit: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
  devise: "CDF" | "USD";
};

type VenteVue = Vente & {
  personnel?: Personnel;
  table?: TableTerrasse;
  compte?: Compte;
  lignes: LigneVente[];
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-800 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-100";

const formatMoney = (value: number, currency: string) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${currency}`;

const getFullName = (p?: Personnel) =>
  p ? [p.nom, p.postnom, p.prenom].filter(Boolean).join(" ") : "Non attribué";

const formatDate = (value: string) =>
  new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function ServiceTerrasse({ establishmentId, onBack }: Props) {
  const [ventes, setVentes] = useState<VenteVue[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("tous");
  const [saleFilter, setSaleFilter] = useState("actives");
  const [dateFilter, setDateFilter] = useState("jour");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const chargerService = useCallback(async () => {
    if (!establishmentId) return;

    setLoading(true);
    setError("");

    try {
      const [salesResult, staffResult, tablesResult, accountsResult] =
        await Promise.all([
          supabase
            .from("terrasse_ventes")
            .select(
              "id, etablissement_id, numero_vente, table_id, nom_client, utilisateur_id, date_vente, montant_total, montant_paye, devise, mode_paiement, statut, commentaire, personnel_id, consommation_id"
            )
            .eq("etablissement_id", establishmentId)
            .order("date_vente", { ascending: false })
            .limit(300),

          supabase
            .from("personnel")
            .select("id, nom, postnom, prenom, poste, statut")
            .eq("establishment_id", establishmentId)
            .order("nom", { ascending: true }),

          supabase
            .from("terrasse_tables")
            .select("id, nom")
            .eq("etablissement_id", establishmentId),

          supabase
            .from("terrasse_consommations")
            .select("id, numero_compte, nom_client")
            .eq("etablissement_id", establishmentId),
        ]);

      if (salesResult.error) throw salesResult.error;
      if (staffResult.error) throw staffResult.error;
      if (tablesResult.error) throw tablesResult.error;
      if (accountsResult.error) throw accountsResult.error;

      const sales = (salesResult.data || []) as Vente[];
      const saleIds = sales.map((s) => s.id);
      let lines: LigneVente[] = [];

      if (saleIds.length > 0) {
        const { data, error: linesError } = await supabase
          .from("terrasse_vente_lignes")
          .select(
            "id, vente_id, nom_produit, quantite, prix_unitaire, montant_ligne, devise"
          )
          .in("vente_id", saleIds);

        if (linesError) throw linesError;
        lines = (data || []) as LigneVente[];
      }

      const staff = (staffResult.data || []) as Personnel[];
      const tables = (tablesResult.data || []) as TableTerrasse[];
      const accounts = (accountsResult.data || []) as Compte[];

      const staffMap = new Map(staff.map((p) => [p.id, p]));
      const tableMap = new Map(tables.map((t) => [t.id, t]));
      const accountMap = new Map(accounts.map((c) => [c.id, c]));
      const linesMap = new Map<string, LigneVente[]>();

      lines.forEach((line) => {
        const current = linesMap.get(line.vente_id) || [];
        current.push(line);
        linesMap.set(line.vente_id, current);
      });

      setPersonnel(staff);
      setVentes(
        sales.map((sale) => ({
          ...sale,
          personnel: sale.personnel_id
            ? staffMap.get(sale.personnel_id)
            : undefined,
          table: sale.table_id ? tableMap.get(sale.table_id) : undefined,
          compte: sale.consommation_id
            ? accountMap.get(sale.consommation_id)
            : undefined,
          lignes: linesMap.get(sale.id) || [],
        }))
      );
    } catch (e: any) {
      setError(
        e?.message || "Impossible de charger les informations du service."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerService();
  }, [chargerService]);

  const filteredVentes = useMemo(() => {
    const now = new Date();
    const startToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const startWeek = new Date(startToday);
    startWeek.setDate(startWeek.getDate() - 7);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return ventes.filter((v) => {
      const assigned = Boolean(v.personnel_id);
      const q = search.trim().toLowerCase();

      const text = [
        v.numero_vente,
        v.nom_client || "",
        v.table?.nom || "",
        v.compte?.numero_compte || "",
        getFullName(v.personnel),
        ...v.lignes.map((l) => l.nom_produit),
      ]
        .join(" ")
        .toLowerCase();

      if (q && !text.includes(q)) return false;
      if (serviceFilter === "a_attribuer" && assigned) return false;
      if (serviceFilter === "attribue" && !assigned) return false;

      if (
        saleFilter === "actives" &&
        !["en_attente", "payee"].includes(v.statut)
      )
        return false;

      if (saleFilter === "en_attente" && v.statut !== "en_attente")
        return false;
      if (saleFilter === "payees" && v.statut !== "payee") return false;
      if (saleFilter === "annulees" && v.statut !== "annulee")
        return false;

      const d = new Date(v.date_vente);

      if (dateFilter === "jour" && d < startToday) return false;
      if (dateFilter === "semaine" && d < startWeek) return false;
      if (dateFilter === "mois" && d < startMonth) return false;

      return true;
    });
  }, [ventes, search, serviceFilter, saleFilter, dateFilter]);

  const stats = useMemo(() => {
    const today = new Date();
    const start = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const todaySales = ventes.filter(
      (v) => new Date(v.date_vente) >= start && v.statut !== "annulee"
    );

    return {
      today: todaySales.length,
      assigned: todaySales.filter((v) => Boolean(v.personnel_id)).length,
      unassigned: todaySales.filter((v) => !v.personnel_id).length,
      activeStaff: personnel.filter((p) => p.statut === "actif").length,
    };
  }, [ventes, personnel]);

  const attribuerPersonnel = async (
    vente: VenteVue,
    personnelId: string
  ) => {
    setError("");
    setSuccess("");
    setSavingId(vente.id);

    try {
      const { error: updateError } = await supabase
        .from("terrasse_ventes")
        .update({ personnel_id: personnelId || null })
        .eq("id", vente.id)
        .eq("etablissement_id", establishmentId);

      if (updateError) throw updateError;

      const selected = personnel.find((p) => p.id === personnelId);

      setVentes((current) =>
        current.map((v) =>
          v.id === vente.id
            ? {
                ...v,
                personnel_id: personnelId || null,
                personnel: selected,
              }
            : v
        )
      );

      setSuccess(
        personnelId
          ? `${getFullName(selected)} a été associé(e) à la vente ${vente.numero_vente}.`
          : `L'attribution de la vente ${vente.numero_vente} a été retirée.`
      );
    } catch (e: any) {
      setError(
        e?.message || "Impossible de modifier l'attribution du service."
      );
    } finally {
      setSavingId(null);
    }
  };

  const statutLabel = (status: string) => {
    if (status === "en_attente") return "En attente";
    if (status === "payee") return "Payée";
    if (status === "annulee") return "Annulée";
    return status;
  };

  return (
    <div className="min-h-full bg-gradient-to-b from-slate-50 via-white to-slate-50 px-3 py-4 sm:px-5 sm:py-6 lg:px-7">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* En-tête */}
        <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#641515] via-[#8F1D1D] to-[#B83232] p-5 text-white shadow-xl shadow-red-950/15 ring-1 ring-red-900/10 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-2xl shadow-inner sm:h-16 sm:w-16">
                🍽️
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-red-100">
                  JM GESTION • TERRASSE
                </p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Gestion du service
                </h1>
                <p className="mt-1 text-sm text-red-100">
                  Suivi des commandes et attribution du personnel
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  ← Retour
                </button>
              )}

              <button
                type="button"
                onClick={() => void chargerService()}
                disabled={loading}
                className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-red-800 shadow-sm transition hover:bg-red-50 disabled:opacity-60"
              >
                ↻ Actualiser
              </button>
            </div>
          </div>
        </header>

        {/* Messages */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span className="text-lg">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <span className="text-lg">✓</span>
            <span>{success}</span>
          </div>
        )}

        {/* Statistiques */}
        <section className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 lg:grid-cols-4">
          <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-100 hover:shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                Commandes aujourd'hui
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-lg">
                🧾
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-gray-900">
              {stats.today}
            </p>
            <p className="mt-1 text-xs text-gray-400">Commandes enregistrées</p>
          </div>

          <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-100 hover:shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                Services attribués
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-50 text-lg">
                ✓
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-green-700">
              {stats.assigned}
            </p>
            <p className="mt-1 text-xs text-gray-400">Personnel responsable</p>
          </div>

          <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-100 hover:shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                À attribuer
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-lg">
                ⏳
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-amber-600">
              {stats.unassigned}
            </p>
            <p className="mt-1 text-xs text-gray-400">En attente d'affectation</p>
          </div>

          <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-100 hover:shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-gray-500 sm:text-sm">
                Personnel actif
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-lg">
                👥
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-gray-900">
              {stats.activeStaff}
            </p>
            <p className="mt-1 text-xs text-gray-400">Serveuses et barmans</p>
          </div>
        </section>

        {/* Recherche et filtres */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/50 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-lg">
              🔎
            </span>
            <div>
              <h2 className="font-bold text-gray-900">
                Recherche et filtres
              </h2>
              <p className="text-xs text-gray-500">
                Retrouvez rapidement une commande
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <input
              className={inputClass}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔎 Commande, table, serveur..."
              aria-label="Rechercher une commande"
            />

            <select
              className={inputClass}
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              aria-label="Filtrer par attribution"
            >
              <option value="tous">Tous les services</option>
              <option value="a_attribuer">À attribuer</option>
              <option value="attribue">Déjà attribués</option>
            </select>

            <select
              className={inputClass}
              value={saleFilter}
              onChange={(e) => setSaleFilter(e.target.value)}
              aria-label="Filtrer par statut de commande"
            >
              <option value="actives">Commandes actives</option>
              <option value="en_attente">En attente de paiement</option>
              <option value="payees">Payées</option>
              <option value="annulees">Annulées</option>
              <option value="toutes">Toutes les commandes</option>
            </select>

            <select
              className={inputClass}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filtrer par période"
            >
              <option value="jour">Aujourd'hui</option>
              <option value="semaine">7 derniers jours</option>
              <option value="mois">Ce mois</option>
              <option value="tous">Toutes les dates</option>
            </select>
          </div>
        </section>

        {/* Liste des commandes */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-md shadow-slate-200/50">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-white to-slate-50/80 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-gray-900">
                Suivi des commandes
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Attribution et suivi du personnel de service
              </p>
            </div>

            <span className="inline-flex w-fit items-center rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
              {filteredVentes.length} commande(s)
            </span>
          </div>

          {loading ? (
            <div className="p-10 text-center">
              <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-red-100 border-t-red-700" />
              <p className="text-sm font-medium text-gray-500">
                Chargement des commandes...
              </p>
            </div>
          ) : filteredVentes.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-3xl">
                🍽️
              </div>
              <p className="mt-4 font-bold text-gray-800">
                Aucune commande trouvée
              </p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">
                Les commandes enregistrées dans le module Ventes apparaîtront
                ici. Vérifiez également vos filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setServiceFilter("tous");
                  setSaleFilter("actives");
                  setDateFilter("jour");
                }}
                className="mt-4 text-sm font-bold text-red-700 hover:text-red-800"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredVentes.map((v) => {
                const expanded = expandedId === v.id;
                const remaining = Math.max(
                  0,
                  Number(v.montant_total) - Number(v.montant_paye)
                );

                return (
                  <article
                    key={v.id}
                    className="p-4 transition hover:bg-red-50/20 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-gray-900">
                            {v.numero_vente}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              v.personnel_id
                                ? "bg-green-50 text-green-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {v.personnel_id
                              ? "✓ Service attribué"
                              : "À attribuer"}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              v.statut === "payee"
                                ? "bg-blue-50 text-blue-700"
                                : v.statut === "annulee"
                                  ? "bg-gray-100 text-gray-600"
                                  : "bg-orange-50 text-orange-700"
                            }`}
                          >
                            {statutLabel(v.statut)}
                          </span>
                        </div>

                        <p className="mt-2 text-xs text-gray-500">
                          📅 {formatDate(v.date_vente)}
                        </p>

                        <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                          <p className="text-gray-500">
                            Table :{" "}
                            <strong className="text-gray-900">
                              {v.table?.nom || "Comptoir"}
                            </strong>
                          </p>

                          {v.compte?.numero_compte && (
                            <p className="text-gray-500">
                              Compte :{" "}
                              <strong className="text-gray-900">
                                {v.compte.numero_compte}
                              </strong>
                            </p>
                          )}

                          <p className="text-gray-500">
                            Client :{" "}
                            <strong className="text-gray-900">
                              {v.nom_client || v.compte?.nom_client || "—"}
                            </strong>
                          </p>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-gray-50 p-3 sm:grid-cols-3">
                          <div>
                            <p className="text-xs text-gray-500">Total</p>
                            <p className="mt-1 font-extrabold text-gray-900">
                              {formatMoney(Number(v.montant_total), v.devise)}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-500">Payé</p>
                            <p className="mt-1 font-extrabold text-green-700">
                              {formatMoney(Number(v.montant_paye), v.devise)}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-500">Reste</p>
                            <p className="mt-1 font-extrabold text-red-700">
                              {formatMoney(remaining, v.devise)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Attribution du personnel */}
                      <div className="w-full rounded-2xl border border-red-100 bg-gradient-to-br from-red-50/80 to-white p-4 shadow-sm xl:max-w-sm">
                        <label className="mb-2 block text-xs font-bold text-gray-700">
                          👤 Serveuse / Barman responsable
                        </label>

                        <select
                          className={inputClass}
                          value={v.personnel_id || ""}
                          disabled={
                            savingId === v.id || v.statut === "annulee"
                          }
                          onChange={(e) =>
                            void attribuerPersonnel(v, e.target.value)
                          }
                        >
                          <option value="">Non attribué</option>
                          {personnel
                            .filter(
                              (p) =>
                                p.statut === "actif" ||
                                p.id === v.personnel_id
                            )
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {getFullName(p)} — {p.poste}
                                {p.statut !== "actif" ? " (inactif)" : ""}
                              </option>
                            ))}
                        </select>

                        {savingId === v.id && (
                          <p className="mt-2 text-xs font-semibold text-red-700">
                            Enregistrement en cours...
                          </p>
                        )}

                        {v.statut === "annulee" && (
                          <p className="mt-2 text-xs text-gray-500">
                            Cette commande annulée ne peut pas être attribuée.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Responsable et détails */}
                    <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-gray-500">
                        Responsable :{" "}
                        <strong className="text-gray-800">
                          {getFullName(v.personnel)}
                        </strong>
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expanded ? null : v.id)
                        }
                        className="inline-flex items-center justify-center rounded-xl border border-red-100 bg-white px-3 py-2 text-sm font-bold text-red-700 transition hover:bg-red-50"
                      >
                        {expanded
                          ? "Masquer les articles ▲"
                          : `Voir les articles (${v.lignes.length}) ▼`}
                      </button>
                    </div>

                    {expanded && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-gray-200">
                        <div className="border-b border-gray-100 bg-gray-50 px-4 py-3">
                          <h4 className="text-sm font-bold text-gray-800">
                            Détails de la commande
                          </h4>
                        </div>

                        {v.lignes.length === 0 ? (
                          <p className="p-4 text-sm text-gray-500">
                            Aucun détail de produit disponible pour cette
                            commande.
                          </p>
                        ) : (
                          <div className="divide-y divide-gray-100">
                            {v.lignes.map((line) => (
                              <div
                                key={line.id}
                                className="flex items-center justify-between gap-3 p-3 text-sm"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-gray-800">
                                    {line.nom_produit}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-500">
                                    {line.quantite} ×{" "}
                                    {formatMoney(
                                      Number(line.prix_unitaire),
                                      line.devise
                                    )}
                                  </p>
                                </div>

                                <strong className="shrink-0 text-gray-900">
                                  {formatMoney(
                                    Number(line.montant_ligne),
                                    line.devise
                                  )}
                                </strong>
                              </div>
                            ))}
                          </div>
                        )}

                        {v.commentaire && (
                          <p className="border-t border-gray-100 bg-amber-50 p-3 text-xs text-gray-700">
                            📝 Note : {v.commentaire}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Information */}
        <div className="rounded-3xl border border-red-100/80 bg-gradient-to-br from-white to-red-50/30 p-4 shadow-sm sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl">
              ℹ️
            </span>
            <div>
              <h3 className="font-bold text-gray-900">
                À propos du suivi du service
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                L'attribution est enregistrée sur chaque commande. Ainsi, une
                même table peut avoir plusieurs commandes successives
                attribuées à des membres différents du personnel. Les commandes
                et les mouvements de stock ne sont pas modifiés par ce module.
              </p>
              <p className="mt-2 text-xs font-semibold text-red-700">
                JM GESTION • JM DIGITAL • TERRASSE
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
