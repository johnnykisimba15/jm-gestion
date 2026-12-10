import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";
import ApercuImpressionTerrasse from "./ApercuImpressionTerrasse";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Compte = {
  id: string;
  numero_compte: string;
  nom_client: string | null;
  devise: "CDF" | "USD";
  montant_total: number;
  montant_paye: number;
  statut: string;
  table_id: string;
  date_ouverture: string;
  terrasse_tables?: { nom?: string } | null;
};

type LigneRecu = {
  id: string;
  nom_produit: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
  devise: string;
};

type RecuPaiement = {
  paiement: Paiement;
  compte: Compte;
  lignes: LigneRecu[];
};

type Paiement = {
  id: string;
  consommation_id: string;
  etablissement_id: string;
  montant: number;
  devise: "CDF" | "USD";
  mode_paiement: string;
  reference: string | null;
  utilisateur_id: string | null;
  date_paiement: string;
  observation: string | null;
};

const MODES = [
  { value: "especes", label: "Espèces" },
  { value: "mpesa", label: "M-Pesa" },
  { value: "airtel_money", label: "Airtel Money" },
  { value: "orange_money", label: "Orange Money" },
  { value: "virement", label: "Virement bancaire" },
  { value: "carte", label: "Carte bancaire" },
  { value: "autre", label: "Autre" },
];

const money = (value: number, devise: string) =>
  `${Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${devise}`;

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const buttonPrimary =
  "inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const buttonSecondary =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50";

export default function PaiementsTerrasse({ establishmentId, onBack }: Props) {
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("tous");
  const [currencyFilter, setCurrencyFilter] = useState("toutes");
  const [dateFilter, setDateFilter] = useState("tous");
  const [showForm, setShowForm] = useState(false);
  const [selectedCompte, setSelectedCompte] = useState("");
  const [montant, setMontant] = useState("");
  const [mode, setMode] = useState("especes");
  const [reference, setReference] = useState("");
  const [observation, setObservation] = useState("");
  const [recu, setRecu] = useState<RecuPaiement | null>(null);
  const [chargementRecu, setChargementRecu] = useState(false);

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) return;
    setLoading(true);
    setError("");
    try {
      const [paymentsResult, accountsResult] = await Promise.all([
        supabase
          .from("terrasse_consommation_paiements")
          .select("id, consommation_id, etablissement_id, montant, devise, mode_paiement, reference, utilisateur_id, date_paiement, observation")
          .eq("etablissement_id", establishmentId)
          .order("date_paiement", { ascending: false }),
        supabase
          .from("terrasse_consommations")
          .select("id, numero_compte, nom_client, devise, montant_total, montant_paye, statut, table_id, date_ouverture, terrasse_tables(nom)")
          .eq("etablissement_id", establishmentId)
          .order("date_ouverture", { ascending: false }),
      ]);

      if (paymentsResult.error) throw paymentsResult.error;
      if (accountsResult.error) throw accountsResult.error;

      setPaiements((paymentsResult.data || []) as Paiement[]);
      setComptes((accountsResult.data || []) as unknown as Compte[]);
    } catch (e: any) {
      setError(e?.message || "Impossible de charger les paiements de la terrasse.");
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const comptesMap = useMemo(() => {
    const map = new Map<string, Compte>();
    comptes.forEach((c) => map.set(c.id, c));
    return map;
  }, [comptes]);

  const filtered = useMemo(() => {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWeek = new Date(startToday);
    startWeek.setDate(startWeek.getDate() - 7);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return paiements.filter((p) => {
      const compte = comptesMap.get(p.consommation_id);
      const haystack = [
        p.reference || "",
        p.mode_paiement,
        p.observation || "",
        compte?.numero_compte || "",
        compte?.nom_client || "",
        compte?.terrasse_tables?.nom || "",
      ].join(" ").toLowerCase();

      if (search.trim() && !haystack.includes(search.trim().toLowerCase())) return false;
      if (modeFilter !== "tous" && p.mode_paiement !== modeFilter) return false;
      if (currencyFilter !== "toutes" && p.devise !== currencyFilter) return false;

      const d = new Date(p.date_paiement);
      if (dateFilter === "jour" && d < startToday) return false;
      if (dateFilter === "semaine" && d < startWeek) return false;
      if (dateFilter === "mois" && d < startMonth) return false;
      return true;
    });
  }, [paiements, comptesMap, search, modeFilter, currencyFilter, dateFilter]);

  const totals = useMemo(() => {
    const rows = filtered;
    return {
      cdf: rows.filter((p) => p.devise === "CDF").reduce((s, p) => s + Number(p.montant || 0), 0),
      usd: rows.filter((p) => p.devise === "USD").reduce((s, p) => s + Number(p.montant || 0), 0),
      count: rows.length,
    };
  }, [filtered]);

  const compteChoisi = comptes.find((c) => c.id === selectedCompte) || null;
  const montantRestant = compteChoisi
    ? Math.max(0, Number(compteChoisi.montant_total) - Number(compteChoisi.montant_paye))
    : 0;

  const ouvrirFormulaire = () => {
    setError("");
    setSuccess("");
    const disponibles = comptes.filter((c) => ["ouverte", "partiellement_payee"].includes(c.statut));
    setSelectedCompte(disponibles[0]?.id || "");
    setMontant("");
    setMode("especes");
    setReference("");
    setObservation("");
    setShowForm(true);
  };

  const enregistrerPaiement = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedCompte || !compteChoisi) {
      setError("Sélectionnez un compte de table.");
      return;
    }
    const amount = Number(montant);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Saisissez un montant valide supérieur à zéro.");
      return;
    }
    if (amount > montantRestant + 0.000001) {
      setError("Le montant dépasse le solde restant du compte.");
      return;
    }

    setSaving(true);
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "terrasse_enregistrer_paiement_compte",
        {
          p_etablissement_id: establishmentId,
          p_consommation_id: selectedCompte,
          p_montant: amount,
          p_devise: compteChoisi.devise,
          p_mode_paiement: mode,
          p_reference: reference.trim() || null,
          p_observation: observation.trim() || null,
        }
      );

      if (rpcError) throw rpcError;
      if (data && data.success === false) {
        throw new Error(data.message || "Le paiement n'a pas pu être enregistré.");
      }

      setSuccess("Paiement enregistré avec succès.");
      setShowForm(false);
      await chargerDonnees();
    } catch (e: any) {
      setError(
        e?.message ||
          "La fonction d'enregistrement du paiement n'est pas encore disponible. Elle sera créée lors de l'étape SQL."
      );
    } finally {
      setSaving(false);
    }
  };

  const imprimerRecu = async (p: Paiement) => {
    const compte = comptesMap.get(p.consommation_id);
    if (!compte) {
      setError("Le compte associé à ce paiement est introuvable.");
      return;
    }

    setError("");
    setChargementRecu(true);
    try {
      const { data: ventes, error: ventesError } = await supabase
        .from("terrasse_ventes")
        .select("id")
        .eq("etablissement_id", p.etablissement_id)
        .eq("consommation_id", p.consommation_id)
        .order("date_vente", { ascending: true });
      if (ventesError) throw ventesError;

      const venteIds = (ventes || []).map((vente) => vente.id);
      let lignes: LigneRecu[] = [];
      if (venteIds.length > 0) {
        const { data: lignesData, error: lignesError } = await supabase
          .from("terrasse_vente_lignes")
          .select("id,vente_id,nom_produit,quantite,prix_unitaire,montant_ligne,devise")
          .in("vente_id", venteIds)
          .order("created_at", { ascending: true });
        if (lignesError) throw lignesError;
        lignes = (lignesData || []).map((ligne) => ({
          id: ligne.id,
          nom_produit: ligne.nom_produit,
          quantite: Number(ligne.quantite),
          prix_unitaire: Number(ligne.prix_unitaire),
          montant_ligne: Number(ligne.montant_ligne),
          devise: ligne.devise || compte.devise,
        }));
      }

      setRecu({ paiement: p, compte, lignes });
    } catch (e: any) {
      setError(e?.message || "Impossible de charger les consommations du compte.");
    } finally {
      setChargementRecu(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-3 sm:p-5">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            {onBack && (
              <button type="button" onClick={onBack} className={buttonSecondary} aria-label="Retour">←</button>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">JM GESTION • TERRASSE</p>
              <h1 className="text-2xl font-bold text-slate-900">💳 Paiements</h1>
              <p className="mt-1 text-sm text-slate-500">Suivi des encaissements et reçus des comptes de table</p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => void chargerDonnees()} className={buttonSecondary}>↻ Actualiser</button>
            <button type="button" onClick={ouvrirFormulaire} disabled={!comptes.some((c) => ["ouverte", "partiellement_payee"].includes(c.statut))} className={buttonPrimary}>＋ Nouveau paiement</button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Nombre de paiements</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{totals.count}</p>
            <p className="text-xs text-slate-400">Selon les filtres actifs</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Total encaissé en CDF</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{money(totals.cdf, "CDF")}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Total encaissé en USD</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{money(totals.usd, "USD")}</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher compte, client, table…" />
            <select className={inputClass} value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
              <option value="tous">Tous les modes</option>
              {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <select className={inputClass} value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)}>
              <option value="toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
            <select className={inputClass} value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
              <option value="tous">Toutes les dates</option>
              <option value="jour">Aujourd'hui</option>
              <option value="semaine">7 derniers jours</option>
              <option value="mois">Ce mois</option>
            </select>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="font-bold text-slate-900">Historique des paiements</h2>
            <span className="text-xs text-slate-500">{filtered.length} résultat(s)</span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Chargement des paiements…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center">
              <div className="text-3xl">🧾</div>
              <p className="mt-2 font-semibold text-slate-700">Aucun paiement trouvé</p>
              <p className="mt-1 text-sm text-slate-500">Les paiements enregistrés apparaîtront ici.</p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Compte / Table</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Référence</th>
                      <th className="px-4 py-3 text-right">Montant</th>
                      <th className="px-4 py-3 text-right">Reçu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((p) => {
                      const c = comptesMap.get(p.consommation_id);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">{dateLabel(p.date_paiement)}</td>
                          <td className="px-4 py-3"><div className="font-semibold text-slate-800">{c?.numero_compte || "Compte"}</div><div className="text-xs text-slate-500">{c?.terrasse_tables?.nom || "Table non disponible"}</div></td>
                          <td className="px-4 py-3 text-slate-600">{c?.nom_client || "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{MODES.find(m => m.value === p.mode_paiement)?.label || p.mode_paiement}</td>
                          <td className="px-4 py-3 text-slate-500">{p.reference || "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">{money(Number(p.montant), p.devise)}</td>
                          <td className="px-4 py-3 text-right"><button type="button" onClick={() => imprimerRecu(p)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Imprimer</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-slate-100 md:hidden">
                {filtered.map((p) => {
                  const c = comptesMap.get(p.consommation_id);
                  return (
                    <article key={p.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div><p className="font-bold text-slate-900">{money(Number(p.montant), p.devise)}</p><p className="text-xs text-slate-500">{dateLabel(p.date_paiement)}</p></div>
                        <button type="button" onClick={() => imprimerRecu(p)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Reçu</button>
                      </div>
                      <div className="text-sm text-slate-700"><strong>{c?.numero_compte || "Compte"}</strong> · {c?.terrasse_tables?.nom || "Table"}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{c?.nom_client || "Client non précisé"}</span>
                        <span>{MODES.find(m => m.value === p.mode_paiement)?.label || p.mode_paiement}</span>
                        {p.reference && <span>Réf. {p.reference}</span>}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4">
            <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><h2 className="text-lg font-bold text-slate-900">Nouveau paiement</h2><p className="text-xs text-slate-500">Associer l'encaissement à un compte de table</p></div>
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">✕</button>
              </div>
              <form onSubmit={enregistrerPaiement} className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">Compte de table</label>
                  <select className={inputClass} value={selectedCompte} onChange={(e) => { setSelectedCompte(e.target.value); setMontant(""); }} required>
                    <option value="">Sélectionner un compte</option>
                    {comptes.filter((c) => ["ouverte", "partiellement_payee"].includes(c.statut)).map((c) => <option key={c.id} value={c.id}>{c.numero_compte} · {c.terrasse_tables?.nom || "Table"} · {c.nom_client || "Client"} · Solde {money(Number(c.montant_total) - Number(c.montant_paye), c.devise)}</option>)}
                  </select>
                </div>
                {compteChoisi && (
                  <div className="rounded-xl bg-blue-50 p-3 text-sm">
                    <div className="flex justify-between gap-3"><span className="text-slate-600">Total du compte</span><strong>{money(Number(compteChoisi.montant_total), compteChoisi.devise)}</strong></div>
                    <div className="mt-1 flex justify-between gap-3"><span className="text-slate-600">Déjà payé</span><strong>{money(Number(compteChoisi.montant_paye), compteChoisi.devise)}</strong></div>
                    <div className="mt-2 flex justify-between gap-3 border-t border-blue-100 pt-2"><span className="font-semibold text-slate-700">Reste à payer</span><strong className="text-blue-700">{money(montantRestant, compteChoisi.devise)}</strong></div>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div><label className="mb-1 block text-sm font-semibold text-slate-700">Montant ({compteChoisi?.devise || "—"})</label><input className={inputClass} type="number" min="0.01" step="0.01" max={montantRestant || undefined} value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="Ex. 25000" required /></div>
                  <div><label className="mb-1 block text-sm font-semibold text-slate-700">Mode de paiement</label><select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                </div>
                <div><label className="mb-1 block text-sm font-semibold text-slate-700">Référence (facultatif)</label><input className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Référence de transaction" /></div>
                <div><label className="mb-1 block text-sm font-semibold text-slate-700">Observation (facultatif)</label><textarea className={inputClass} rows={3} value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="Note sur le paiement…" /></div>
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setShowForm(false)} className={buttonSecondary}>Annuler</button>
                  <button type="submit" disabled={saving || !compteChoisi || montantRestant <= 0} className={buttonPrimary}>{saving ? "Enregistrement…" : "Enregistrer le paiement"}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      <ApercuImpressionTerrasse
        open={!!recu}
        title="Reçu de paiement · JM TERRASSE"
        onClose={() => setRecu(null)}
      >
        {recu && (
          <div style={{ color: "#111827", fontFamily: "Arial, sans-serif", padding: 16, maxWidth: 760, margin: "0 auto" }}>
            <div style={{ textAlign: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>REÇU DE PAIEMENT</h2>
              <p style={{ margin: "5px 0", fontSize: 12 }}>JM GESTION · TERRASSE</p>
            </div>
            <hr />
            <p><strong>Compte :</strong> {recu.compte.numero_compte}</p>
            <p><strong>Table :</strong> {recu.compte.terrasse_tables?.nom || "—"}</p>
            <p><strong>Client :</strong> {recu.compte.nom_client || "—"}</p>
            <p><strong>Date du paiement :</strong> {dateLabel(recu.paiement.date_paiement)}</p>
            <hr />
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>Détail des consommations</h3>
            {recu.lignes.length > 0 ? (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead><tr>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #999", padding: "6px 3px" }}>Article</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Qté</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Prix</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Total</th>
                </tr></thead>
                <tbody>{recu.lignes.map((ligne) => (
                  <tr key={ligne.id}>
                    <td style={{ borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{ligne.nom_produit}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{ligne.quantite}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{money(ligne.prix_unitaire, ligne.devise)}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{money(ligne.montant_ligne, ligne.devise)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p style={{ fontSize: 12 }}>Aucune ligne de consommation trouvée pour ce compte.</p>}
            <hr />
            <p><strong>Total du compte :</strong> {money(Number(recu.compte.montant_total), recu.compte.devise)}</p>
            <p><strong>Total payé à ce jour :</strong> {money(Number(recu.compte.montant_paye), recu.compte.devise)}</p>
            <p><strong>Solde restant :</strong> {money(Math.max(0, Number(recu.compte.montant_total) - Number(recu.compte.montant_paye)), recu.compte.devise)}</p>
            <hr />
            <p><strong>Montant de ce paiement :</strong> {money(Number(recu.paiement.montant), recu.paiement.devise)}</p>
            <p><strong>Mode :</strong> {MODES.find((m) => m.value === recu.paiement.mode_paiement)?.label || recu.paiement.mode_paiement}</p>
            <p><strong>Référence :</strong> {recu.paiement.reference || "—"}</p>
            {recu.paiement.observation && <p><strong>Observation :</strong> {recu.paiement.observation}</p>}
            <p style={{ textAlign: "center", marginTop: 20, fontWeight: 700 }}>Merci de votre visite !</p>
          </div>
        )}
      </ApercuImpressionTerrasse>
      {chargementRecu && <div role="status" className="text-sm text-slate-500">Chargement du reçu…</div>}
    </div>
  );
}
