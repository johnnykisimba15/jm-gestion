import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Devise = "CDF" | "USD";
type StatutCompte = "ouverte" | "partiellement_payee" | "payee" | "annulee";

type CompteDette = {
  id: string;
  etablissement_id: string;
  table_id: string | null;
  numero_compte: string | null;
  nom_client: string | null;
  devise: Devise;
  montant_total: number | string | null;
  montant_paye: number | string | null;
  statut: StatutCompte;
  date_ouverture: string;
  date_cloture: string | null;
  commentaire: string | null;
  tables?: { nom?: string | null } | null;
};

type Paiement = {
  id: string;
  consommation_id: string;
  montant: number | string;
  devise: Devise;
  mode_paiement: string;
  reference: string | null;
  date_paiement: string;
  observation: string | null;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const nombre = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const argent = (v: number, devise: Devise) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(v)} ${devise}`;

const dateFR = (v?: string | null) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
};

const dateHeureFR = (v?: string | null) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
};

const statutTexte = (s: StatutCompte) => {
  if (s === "partiellement_payee") return "Partiellement payée";
  if (s === "ouverte") return "Non réglée";
  if (s === "payee") return "Payée";
  return "Annulée";
};

export default function DettesTerrasse({ establishmentId, onBack }: Props) {
  const [comptes, setComptes] = useState<CompteDette[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreDevise, setFiltreDevise] = useState<"TOUS" | Devise>("TOUS");
  const [filtreStatut, setFiltreStatut] = useState<"TOUS" | "ouverte" | "partiellement_payee">("TOUS");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [selection, setSelection] = useState<CompteDette | null>(null);
  const [paiementEnCours, setPaiementEnCours] = useState(false);
  const [montantPaiement, setMontantPaiement] = useState("");
  const [modePaiement, setModePaiement] = useState("especes");
  const [reference, setReference] = useState("");
  const [observation, setObservation] = useState("");
  const [message, setMessage] = useState("");

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l’établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");
    const [comptesRes, paiementsRes] = await Promise.all([
      supabase
        .from("terrasse_consommations")
        .select(`
          id, etablissement_id, table_id, numero_compte, nom_client, devise,
          montant_total, montant_paye, statut, date_ouverture, date_cloture,
          commentaire, tables:terrasse_tables(nom)
        `)
        .eq("etablissement_id", establishmentId)
        .in("statut", ["ouverte", "partiellement_payee"])
        .order("date_ouverture", { ascending: false }),
      supabase
        .from("terrasse_consommation_paiements")
        .select("id, consommation_id, montant, devise, mode_paiement, reference, date_paiement, observation")
        .eq("etablissement_id", establishmentId)
        .order("date_paiement", { ascending: false }),
    ]);

    if (comptesRes.error) {
      setErreur(comptesRes.error.message);
      setComptes([]);
    } else {
      setComptes((comptesRes.data ?? []) as unknown as CompteDette[]);
    }

    if (paiementsRes.error) {
      // Les dettes restent consultables même si l'historique des paiements ne charge pas.
      setPaiements([]);
    } else {
      setPaiements((paiementsRes.data ?? []) as Paiement[]);
    }
    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const comptesAvecSolde = useMemo(
    () =>
      comptes
        .map((c) => ({
          ...c,
          total: nombre(c.montant_total),
          paye: nombre(c.montant_paye),
          solde: Math.max(0, nombre(c.montant_total) - nombre(c.montant_paye)),
        }))
        .filter((c) => c.solde > 0),
    [comptes]
  );

  const comptesFiltres = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr");
    return comptesAvecSolde.filter((c) => {
      const texte = [
        c.nom_client ?? "",
        c.numero_compte ?? "",
        c.tables?.nom ?? "",
        c.commentaire ?? "",
      ].join(" ").toLocaleLowerCase("fr");
      const d = new Date(c.date_ouverture);
      const apresDebut = !dateDebut || d >= new Date(`${dateDebut}T00:00:00`);
      const avantFin = !dateFin || d <= new Date(`${dateFin}T23:59:59`);
      return (
        (!q || texte.includes(q)) &&
        (filtreDevise === "TOUS" || c.devise === filtreDevise) &&
        (filtreStatut === "TOUS" || c.statut === filtreStatut) &&
        apresDebut &&
        avantFin
      );
    });
  }, [comptesAvecSolde, recherche, filtreDevise, filtreStatut, dateDebut, dateFin]);

  const totaux = useMemo(() => {
    return (["CDF", "USD"] as Devise[]).map((devise) => {
      const lignes = comptesAvecSolde.filter((c) => c.devise === devise);
      return {
        devise,
        total: lignes.reduce((s, c) => s + c.total, 0),
        paye: lignes.reduce((s, c) => s + c.paye, 0),
        solde: lignes.reduce((s, c) => s + c.solde, 0),
        nombre: lignes.length,
      };
    });
  }, [comptesAvecSolde]);

  const paiementsSelection = useMemo(
    () => (selection ? paiements.filter((p) => p.consommation_id === selection.id) : []),
    [paiements, selection]
  );

  const enregistrerPaiement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selection) return;
    const montant = Number(montantPaiement);
    const solde = Math.max(0, nombre(selection.montant_total) - nombre(selection.montant_paye));

    if (!Number.isFinite(montant) || montant <= 0) {
      setMessage("Saisissez un montant valide.");
      return;
    }
    if (montant > solde) {
      setMessage("Le montant dépasse le solde restant.");
      return;
    }

    setPaiementEnCours(true);
    setMessage("");
    const { error: rpcError } = await supabase.rpc("terrasse_enregistrer_paiement_compte", {
      p_etablissement_id: establishmentId,
      p_consommation_id: selection.id,
      p_montant: montant,
      p_devise: selection.devise,
      p_mode_paiement: modePaiement,
      p_reference: reference.trim() || null,
      p_observation: observation.trim() || null,
    });

    setPaiementEnCours(false);
    if (rpcError) {
      setMessage(
        `Paiement non enregistré : ${rpcError.message}. Vérifiez que la fonction SQL terrasse_enregistrer_paiement_compte est créée.`
      );
      return;
    }

    setMessage("Paiement enregistré.");
    setMontantPaiement("");
    setReference("");
    setObservation("");
    await charger();
    setSelection((current) => current ? (comptes.find((c) => c.id === current.id) ?? current) : null);
  };

  const imprimer = () => {
    if (!selection) return;
    window.print();
  };

  return (
    <div className="dt-page">
      <style>{`
        .dt-page{width:100%;max-width:1500px;margin:0 auto;padding:clamp(12px,2vw,24px);color:var(--foreground,#172033)}
        .dt-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}
        .dt-title{font-size:clamp(21px,3vw,29px);font-weight:800;margin:0}
        .dt-subtitle{color:var(--muted-foreground,#64748b);font-size:13px;margin:5px 0 0}
        .dt-actions{display:flex;gap:8px;flex-wrap:wrap}
        .dt-btn{border:1px solid var(--border,#dbe1ea);background:var(--card,#fff);color:inherit;border-radius:10px;padding:9px 13px;font-weight:650;cursor:pointer}
        .dt-btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}
        .dt-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:16px}
        .dt-card{background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:15px;min-width:0}
        .dt-card-label{font-size:12px;color:var(--muted-foreground,#64748b);font-weight:650}
        .dt-card-value{font-size:clamp(18px,2.5vw,25px);font-weight:800;margin-top:7px;overflow-wrap:anywhere}
        .dt-card-meta{font-size:12px;color:var(--muted-foreground,#64748b);margin-top:4px}
        .dt-filters{display:grid;grid-template-columns:minmax(180px,2fr) repeat(5,minmax(120px,1fr));gap:9px;margin-bottom:14px}
        .dt-input,.dt-select{width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--border,#dbe1ea);border-radius:10px;padding:10px 11px;background:var(--card,#fff);color:inherit;font:inherit}
        .dt-table-wrap{overflow:auto;border:1px solid var(--border,#e2e8f0);border-radius:14px;background:var(--card,#fff)}
        .dt-table{width:100%;border-collapse:collapse;min-width:780px}
        .dt-table th,.dt-table td{padding:12px 13px;text-align:left;border-bottom:1px solid var(--border,#edf0f4);font-size:13px}
        .dt-table th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted-foreground,#64748b);background:var(--muted,#f8fafc)}
        .dt-table tr:last-child td{border-bottom:0}
        .dt-link{border:0;background:none;color:#2563eb;font-weight:750;cursor:pointer;padding:0;text-align:left}
        .dt-badge{display:inline-flex;border-radius:999px;padding:4px 8px;font-size:11px;font-weight:750;background:#fff7ed;color:#c2410c}
        .dt-empty,.dt-loading{padding:30px;text-align:center;color:var(--muted-foreground,#64748b)}
        .dt-error{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:10px;padding:11px;margin-bottom:12px;font-size:13px}
        .dt-modal-backdrop{position:fixed;inset:0;background:#0f172a88;z-index:1000;display:flex;justify-content:flex-end}
        .dt-drawer{width:min(560px,100%);height:100%;overflow:auto;background:var(--background,#fff);padding:20px;box-shadow:-10px 0 35px #0002}
        .dt-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
        .dt-drawer h2{font-size:20px;margin:0 0 5px}
        .dt-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:15px 0}
        .dt-detail{padding:12px;border:1px solid var(--border,#e2e8f0);border-radius:11px}
        .dt-detail small{display:block;color:var(--muted-foreground,#64748b);margin-bottom:5px}
        .dt-detail strong{overflow-wrap:anywhere}
        .dt-form{display:grid;gap:10px;border-top:1px solid var(--border,#e2e8f0);padding-top:16px;margin-top:16px}
        .dt-form label{font-size:12px;font-weight:700;display:grid;gap:5px}
        .dt-history{margin-top:18px}
        .dt-history-item{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border,#edf0f4);font-size:13px}
        .dt-message{font-size:13px;padding:9px;border-radius:9px;background:var(--muted,#f1f5f9)}
        @media(max-width:850px){.dt-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.dt-filters .dt-search{grid-column:1/-1}}
        @media(max-width:560px){.dt-page{padding:12px}.dt-header{align-items:flex-start}.dt-actions{width:100%}.dt-actions .dt-btn{flex:1}.dt-summary{grid-template-columns:1fr 1fr;gap:8px}.dt-card{padding:12px}.dt-card-value{font-size:17px}.dt-filters{grid-template-columns:1fr 1fr;gap:7px}.dt-filters .dt-search{grid-column:1/-1}.dt-input,.dt-select{font-size:13px;padding:10px 8px}.dt-detail-grid{grid-template-columns:1fr 1fr}.dt-drawer{padding:15px}}
        @media print{.dt-no-print{display:none!important}.dt-page{max-width:none;padding:0}.dt-table-wrap{overflow:visible}.dt-table{min-width:0}.dt-table th,.dt-table td{font-size:10px;padding:7px}}
      `}</style>

      <div className="dt-header">
        <div>
          <h1 className="dt-title">📒 Dettes de la terrasse</h1>
          <p className="dt-subtitle">Suivi des comptes clients qui ont un solde restant à payer</p>
        </div>
        <div className="dt-actions dt-no-print">
          {onBack && <button className="dt-btn" onClick={onBack}>← Retour</button>}
          <button className="dt-btn primary" onClick={() => void charger()}>↻ Actualiser</button>
        </div>
      </div>

      {erreur && <div className="dt-error">Impossible de charger les comptes : {erreur}</div>}

      <div className="dt-summary">
        {totaux.map((t) => (
          <div className="dt-card" key={t.devise}>
            <div className="dt-card-label">Solde débiteur en {t.devise}</div>
            <div className="dt-card-value">{argent(t.solde, t.devise)}</div>
            <div className="dt-card-meta">{t.nombre} compte(s) débiteur(s) · Total : {argent(t.total, t.devise)}</div>
          </div>
        ))}
      </div>

      <div className="dt-filters dt-no-print">
        <input className="dt-input dt-search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher client, table, compte…" />
        <select className="dt-select" value={filtreDevise} onChange={(e) => setFiltreDevise(e.target.value as "TOUS" | Devise)}>
          <option value="TOUS">Toutes devises</option><option value="CDF">CDF</option><option value="USD">USD</option>
        </select>
        <select className="dt-select" value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value as typeof filtreStatut)}>
          <option value="TOUS">Tous statuts</option><option value="ouverte">Non réglées</option><option value="partiellement_payee">Partiellement payées</option>
        </select>
        <input className="dt-input" type="date" aria-label="Date début" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
        <input className="dt-input" type="date" aria-label="Date fin" value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
        <button className="dt-btn" onClick={() => { setRecherche(""); setFiltreDevise("TOUS"); setFiltreStatut("TOUS"); setDateDebut(""); setDateFin(""); }}>Effacer</button>
      </div>

      <div className="dt-table-wrap">
        {chargement ? <div className="dt-loading">Chargement des dettes…</div> : comptesFiltres.length === 0 ? (
          <div className="dt-empty">Aucune dette ne correspond aux filtres.</div>
        ) : (
          <table className="dt-table">
            <thead><tr><th>Compte / Client</th><th>Table</th><th>Date</th><th>Total</th><th>Déjà payé</th><th>Solde restant</th><th>Statut</th><th className="dt-no-print">Détails</th></tr></thead>
            <tbody>
              {comptesFiltres.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.numero_compte || "Compte"}</strong><br /><span>{c.nom_client || "Client non renseigné"}</span></td>
                  <td>{c.tables?.nom || "Comptoir"}</td>
                  <td>{dateFR(c.date_ouverture)}</td>
                  <td>{argent(c.total, c.devise)}</td>
                  <td>{argent(c.paye, c.devise)}</td>
                  <td><strong>{argent(c.solde, c.devise)}</strong></td>
                  <td><span className="dt-badge">{statutTexte(c.statut)}</span></td>
                  <td className="dt-no-print"><button className="dt-link" onClick={() => { setSelection(c); setMessage(""); }}>Voir / encaisser</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!chargement && (
        <p className="dt-subtitle" style={{ marginTop: 12 }}>
          {comptesFiltres.length} dette(s) affichée(s). Les montants CDF et USD ne sont jamais additionnés entre eux.
        </p>
      )}

      {selection && (
        <div className="dt-modal-backdrop dt-no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelection(null); }}>
          <section className="dt-drawer" role="dialog" aria-modal="true" aria-label="Détails de la dette">
            <div className="dt-drawer-head">
              <div><h2>Détail de la dette</h2><p className="dt-subtitle">{selection.numero_compte || "Compte"} · {selection.nom_client || "Client non renseigné"}</p></div>
              <button className="dt-btn" onClick={() => setSelection(null)}>✕ Fermer</button>
            </div>
            <div className="dt-detail-grid">
              <div className="dt-detail"><small>Table</small><strong>{selection.tables?.nom || "Comptoir"}</strong></div>
              <div className="dt-detail"><small>Date d’ouverture</small><strong>{dateHeureFR(selection.date_ouverture)}</strong></div>
              <div className="dt-detail"><small>Montant total</small><strong>{argent(nombre(selection.montant_total), selection.devise)}</strong></div>
              <div className="dt-detail"><small>Déjà payé</small><strong>{argent(nombre(selection.montant_paye), selection.devise)}</strong></div>
              <div className="dt-detail" style={{ gridColumn: "1/-1" }}><small>Solde restant</small><strong style={{ color: "#c2410c", fontSize: 20 }}>{argent(Math.max(0, nombre(selection.montant_total) - nombre(selection.montant_paye)), selection.devise)}</strong></div>
            </div>

            <form className="dt-form" onSubmit={enregistrerPaiement}>
              <strong>Enregistrer un remboursement</strong>
              <label>Montant ({selection.devise})
                <input className="dt-input" type="number" min="0.01" step="0.01" max={Math.max(0, nombre(selection.montant_total) - nombre(selection.montant_paye))} required value={montantPaiement} onChange={(e) => setMontantPaiement(e.target.value)} placeholder="Montant reçu" />
              </label>
              <label>Mode de paiement
                <select className="dt-select" value={modePaiement} onChange={(e) => setModePaiement(e.target.value)}>
                  <option value="especes">Espèces</option><option value="mpesa">M-Pesa</option><option value="airtel_money">Airtel Money</option><option value="orange_money">Orange Money</option><option value="virement">Virement</option><option value="autre">Autre</option>
                </select>
              </label>
              <label>Référence (facultatif)<input className="dt-input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Référence de transaction" /></label>
              <label>Observation (facultatif)<input className="dt-input" value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="Note sur le remboursement" /></label>
              {message && <div className="dt-message" role="status">{message}</div>}
              <button className="dt-btn primary" type="submit" disabled={paiementEnCours}>{paiementEnCours ? "Enregistrement…" : "Enregistrer le paiement"}</button>
            </form>

            <div className="dt-history">
              <strong>Historique des paiements</strong>
              {paiementsSelection.length === 0 ? <p className="dt-subtitle">Aucun paiement trouvé pour ce compte.</p> : paiementsSelection.map((p) => (
                <div className="dt-history-item" key={p.id}>
                  <div><strong>{argent(nombre(p.montant), p.devise)}</strong><br /><span className="dt-subtitle">{dateHeureFR(p.date_paiement)} · {p.mode_paiement}</span>{p.reference && <div className="dt-subtitle">Réf. : {p.reference}</div>}</div>
                  <span>{p.observation || ""}</span>
                </div>
              ))}
            </div>
            <button className="dt-btn" style={{ marginTop: 16 }} onClick={imprimer}>Imprimer le détail</button>
          </section>
        </div>
      )}
    </div>
  );
}
