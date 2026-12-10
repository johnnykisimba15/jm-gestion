
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

interface Props {
  establishmentId: string;
  onBack: () => void;
}

interface Etablissement {
  id: string;
  nom: string;
  ville: string;
  telephone: string;
  email: string;
  adresse: string | null;
  logo_url: string | null;
  devise_principale: string;
  devise_secondaire: string | null;
  email_facture: string | null;
  pied_facture: string | null;
}

interface Commande {
  id: string;
  etablissement_id: string;
  table_id: string | null;
  client_id: string | null;
  numero_commande: string;
  type_commande: string;
  statut: string;
  devise: string;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  mode_paiement: string | null;
  notes: string | null;
  date_commande: string;
  created_at: string;
}

interface Ligne {
  id: string;
  commande_id: string;
  nom_article: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
  notes: string | null;
}

interface Paiement {
  id: string;
  commande_id: string;
  montant: number;
  devise: string;
  mode_paiement: string;
  reference_paiement: string | null;
  date_paiement: string;
  commentaire: string | null;
}

interface TableRestaurant {
  id: string;
  numero: string;
}

const nombre = (valeur: number | string | null | undefined) =>
  Number(valeur ?? 0);

const montant = (valeur: number, devise: string) =>
  `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur)} ${devise}`;

const dateFr = (valeur: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(valeur));

const dateHeureFr = (valeur: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(valeur));

export default function RestaurantFactures({
  establishmentId,
  onBack,
}: Props) {
  const [etablissement, setEtablissement] =
    useState<Etablissement | null>(null);
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [tables, setTables] = useState<TableRestaurant[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtrePaiement, setFiltrePaiement] = useState("TOUS");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [factureSelectionnee, setFactureSelectionnee] =
    useState<Commande | null>(null);

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        resultatEtablissement,
        resultatCommandes,
        resultatTables,
      ] = await Promise.all([
        supabase
          .from("etablissements")
          .select(
            "id, nom, ville, telephone, email, adresse, logo_url, devise_principale, devise_secondaire, email_facture, pied_facture"
          )
          .eq("id", establishmentId)
          .maybeSingle(),

        supabase
          .from("restaurant_commandes")
          .select(
            "id, etablissement_id, table_id, client_id, numero_commande, type_commande, statut, devise, sous_total, remise, total, montant_paye, reste_a_payer, mode_paiement, notes, date_commande, created_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_commande", { ascending: false })
          .limit(1000),

        supabase
          .from("restaurant_tables")
          .select("id, numero")
          .eq("etablissement_id", establishmentId),
      ]);

      if (resultatEtablissement.error) {
        throw resultatEtablissement.error;
      }
      if (resultatCommandes.error) {
        throw resultatCommandes.error;
      }
      if (resultatTables.error) {
        throw resultatTables.error;
      }

      const commandesChargees =
        (resultatCommandes.data ?? []) as Commande[];
      const ids = commandesChargees.map((commande) => commande.id);

      setEtablissement(
        (resultatEtablissement.data as Etablissement | null) ?? null
      );
      setCommandes(commandesChargees);
      setTables((resultatTables.data ?? []) as TableRestaurant[]);

      if (ids.length === 0) {
        setLignes([]);
        setPaiements([]);
        return;
      }

      const [resultatLignes, resultatPaiements] = await Promise.all([
        supabase
          .from("restaurant_commande_lignes")
          .select(
            "id, commande_id, nom_article, quantite, prix_unitaire, total_ligne, notes"
          )
          .in("commande_id", ids),

        supabase
          .from("restaurant_paiements")
          .select(
            "id, commande_id, montant, devise, mode_paiement, reference_paiement, date_paiement, commentaire"
          )
          .eq("etablissement_id", establishmentId)
          .in("commande_id", ids)
          .order("date_paiement", { ascending: true }),
      ]);

      if (resultatLignes.error) throw resultatLignes.error;
      if (resultatPaiements.error) throw resultatPaiements.error;

      setLignes((resultatLignes.data ?? []) as Ligne[]);
      setPaiements((resultatPaiements.data ?? []) as Paiement[]);
    } catch (err) {
      console.error("Erreur de chargement des factures :", err);
      setErreur(
        "Impossible de charger les factures. Vérifie les droits Supabase et les politiques RLS des tables concernées."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const lignesCommande = (commandeId: string) =>
    lignes.filter((ligne) => ligne.commande_id === commandeId);

  const paiementsCommande = (commandeId: string) =>
    paiements.filter((paiement) => paiement.commande_id === commandeId);

  const nomTable = (tableId: string | null) => {
    if (!tableId) return "Sans table";
    return (
      tables.find((table) => table.id === tableId)?.numero ??
      "Table non identifiée"
    );
  };

  const statutPaiement = (commande: Commande) => {
    const total = nombre(commande.total);
    const paye = nombre(commande.montant_paye);
    const reste = nombre(commande.reste_a_payer);

    if (total > 0 && paye >= total && reste <= 0) return "PAYÉE";
    if (paye > 0) return "PARTIELLE";
    return "IMPAYÉE";
  };

  const commandesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return commandes.filter((commande) => {
      const correspondRecherche =
        !terme ||
        [
          commande.numero_commande,
          commande.statut,
          commande.type_commande,
          commande.devise,
          commande.mode_paiement ?? "",
          commande.notes ?? "",
        ].some((valeur) => valeur.toLocaleLowerCase().includes(terme));

      const statut = statutPaiement(commande);
      const correspondPaiement =
        filtrePaiement === "TOUS" || statut === filtrePaiement;

      const jour = new Date(commande.date_commande)
        .toLocaleDateString("en-CA");

      return (
        correspondRecherche &&
        correspondPaiement &&
        (!dateDebut || jour >= dateDebut) &&
        (!dateFin || jour <= dateFin)
      );
    });
  }, [commandes, recherche, filtrePaiement, dateDebut, dateFin]);

  const totalFactures = commandesFiltrees.length;
  const totalEncaisse = commandesFiltrees.reduce(
    (somme, commande) => somme + nombre(commande.montant_paye),
    0
  );
  const totalRestant = commandesFiltrees.reduce(
    (somme, commande) => somme + Math.max(0, nombre(commande.reste_a_payer)),
    0
  );

  const imprimer = (commande: Commande) => {
    setFactureSelectionnee(commande);
    window.setTimeout(() => window.print(), 100);
  };

  const imprimerListe = () => window.print();

  const devise = (commande: Commande) => commande.devise || "CDF";

  return (
    <div className="rf-page">
      <style>{`
        .rf-page {
          min-height: 100%;
          padding: 24px;
          color: #202020;
          background: #f5f5f5;
          font-family: Arial, Helvetica, sans-serif;
        }
        .rf-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 22px;
        }
        .rf-heading { display: flex; align-items: center; gap: 13px; }
        .rf-icon {
          width: 52px; height: 52px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          border-radius: 12px; background: #b91c1c; color: white;
          font-size: 25px; font-weight: 800;
        }
        .rf-title { margin: 0 0 5px; font-size: 25px; font-weight: 800; }
        .rf-subtitle { margin: 0; color: #666; font-size: 13px; }
        .rf-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .rf-btn {
          border: 0; border-radius: 8px; padding: 11px 14px;
          font-size: 13px; font-weight: 700; cursor: pointer;
        }
        .rf-btn:hover { opacity: .86; }
        .rf-back { background: #e5e5e5; color: #222; }
        .rf-refresh { background: #262626; color: white; }
        .rf-print { background: #b91c1c; color: white; }
        .rf-stats {
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px; margin-bottom: 20px;
        }
        .rf-stat {
          padding: 18px; background: white; border: 1px solid #e5e5e5;
          border-radius: 12px; min-width: 0;
        }
        .rf-stat-label { color: #666; font-size: 12px; margin-bottom: 9px; }
        .rf-stat-value { font-size: 23px; font-weight: 800; overflow-wrap: anywhere; }
        .rf-red { color: #b91c1c; }
        .rf-panel {
          background: white; border: 1px solid #e5e5e5;
          border-radius: 12px; overflow: hidden; margin-bottom: 18px;
        }
        .rf-panel-title {
          padding: 17px 19px; border-bottom: 1px solid #eee;
          font-size: 15px; font-weight: 800;
        }
        .rf-filters {
          display: grid; grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 12px; padding: 17px;
        }
        .rf-field label {
          display: block; margin-bottom: 7px; font-size: 12px;
          font-weight: 700; color: #555;
        }
        .rf-field input, .rf-field select {
          width: 100%; min-width: 0; box-sizing: border-box;
          padding: 11px 10px; border: 1px solid #d6d6d6;
          border-radius: 8px; background: white; font-size: 13px;
        }
        .rf-table-wrap { overflow-x: auto; width: 100%; }
        .rf-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .rf-table th {
          padding: 13px; background: #262626; color: white;
          text-align: left; white-space: nowrap;
        }
        .rf-table td { padding: 13px; border-bottom: 1px solid #eee; }
        .rf-table tr:hover td { background: #fff7f7; }
        .rf-number { font-weight: 800; }
        .rf-status {
          display: inline-block; border-radius: 6px; padding: 5px 8px;
          background: #f3f4f6; color: #333; font-size: 10px;
          font-weight: 800; white-space: nowrap;
        }
        .rf-status-paid { background: #dcfce7; color: #166534; }
        .rf-status-partial { background: #fef3c7; color: #92400e; }
        .rf-status-unpaid { background: #fee2e2; color: #991b1b; }
        .rf-empty { padding: 38px 15px; text-align: center; color: #666; }
        .rf-error {
          padding: 14px; border-radius: 9px; margin-bottom: 15px;
          color: #991b1b; background: #fee2e2; border: 1px solid #fecaca;
        }
        .rf-footer { padding: 13px 18px; font-size: 12px; color: #666; }
        .rf-invoice { display: none; }
        .rf-invoice-head {
          display: flex; justify-content: space-between; gap: 20px;
          border-bottom: 3px solid #b91c1c; padding-bottom: 20px;
        }
        .rf-invoice h2 { font-size: 26px; margin: 0 0 8px; }
        .rf-invoice p { margin: 5px 0; font-size: 12px; }
        .rf-invoice h3 { font-size: 15px; margin: 22px 0 10px; }
        .rf-invoice-total {
          width: 320px; max-width: 100%; margin: 18px 0 0 auto;
          border-top: 2px solid #222; padding-top: 10px;
        }
        .rf-total-line {
          display: flex; justify-content: space-between; gap: 15px;
          padding: 5px 0; font-size: 13px;
        }
        .rf-total-final {
          margin-top: 7px; padding-top: 10px;
          border-top: 1px solid #aaa; font-size: 17px; font-weight: 800;
        }
        .rf-invoice-foot {
          margin-top: 30px; border-top: 1px solid #ddd;
          padding-top: 12px; text-align: center; font-size: 11px;
        }
        @media (max-width: 800px) {
          .rf-page { padding: 14px; }
          .rf-stats { grid-template-columns: 1fr; }
          .rf-filters { grid-template-columns: 1fr 1fr; }
          .rf-title { font-size: 21px; }
        }
        @media (max-width: 480px) {
          .rf-filters { grid-template-columns: 1fr; }
          .rf-actions { width: 100%; }
          .rf-btn { flex: 1; }
        }
        @media print {
          @page { size: A4; margin: 12mm; }
          body { background: white !important; }
          body * { visibility: hidden; }
          .rf-invoice, .rf-invoice * { visibility: visible; }
          .rf-invoice {
            display: block !important; position: absolute;
            left: 0; top: 0; width: 100%; color: #111;
            background: white;
          }
          body.rf-print-list .rf-page,
          body.rf-print-list .rf-page * { visibility: visible; }
          body.rf-print-list .rf-invoice { display: none !important; }
          .rf-no-print { display: none !important; }
          .rf-table th {
            background: #333 !important; color: white !important;
            print-color-adjust: exact; -webkit-print-color-adjust: exact;
          }
        }
      `}</style>

      <header className="rf-header rf-no-print">
        <div className="rf-heading">
          <div className="rf-icon">▤</div>
          <div>
            <h1 className="rf-title">Factures du restaurant</h1>
            <p className="rf-subtitle">
              Consultation, suivi des paiements et impression
            </p>
          </div>
        </div>
        <div className="rf-actions">
          <button className="rf-btn rf-back" onClick={onBack}>
            ← Retour
          </button>
          <button
            className="rf-btn rf-refresh"
            onClick={() => void charger()}
            disabled={chargement}
          >
            ↻ Actualiser
          </button>
          <button className="rf-btn rf-print" onClick={imprimerListe}>
            Imprimer la liste
          </button>
        </div>
      </header>

      {erreur && <div className="rf-error rf-no-print">{erreur}</div>}

      <div className="rf-stats rf-no-print">
        <div className="rf-stat">
          <div className="rf-stat-label">Factures / commandes</div>
          <div className="rf-stat-value">{totalFactures}</div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-label">Montant payé — devises mélangées</div>
          <div className="rf-stat-value rf-red">
            {montant(totalEncaisse, "")}
          </div>
        </div>
        <div className="rf-stat">
          <div className="rf-stat-label">Solde restant — devises mélangées</div>
          <div className="rf-stat-value">
            {montant(totalRestant, "")}
          </div>
        </div>
      </div>

      <section className="rf-panel rf-no-print">
        <div className="rf-panel-title">Recherche et filtres</div>
        <div className="rf-filters">
          <div className="rf-field">
            <label htmlFor="rf-search">Numéro ou informations</label>
            <input
              id="rf-search"
              type="search"
              placeholder="Rechercher une commande..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </div>
          <div className="rf-field">
            <label htmlFor="rf-payment">État du paiement</label>
            <select
              id="rf-payment"
              value={filtrePaiement}
              onChange={(e) => setFiltrePaiement(e.target.value)}
            >
              <option value="TOUS">Tous</option>
              <option value="PAYÉE">Payées</option>
              <option value="PARTIELLE">Partiellement payées</option>
              <option value="IMPAYÉE">Impayées</option>
            </select>
          </div>
          <div className="rf-field">
            <label htmlFor="rf-start">Date de début</label>
            <input
              id="rf-start"
              type="date"
              value={dateDebut}
              max={dateFin || undefined}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>
          <div className="rf-field">
            <label htmlFor="rf-end">Date de fin</label>
            <input
              id="rf-end"
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="rf-panel rf-no-print">
        <div className="rf-panel-title">Historique des factures</div>
        {chargement ? (
          <div className="rf-empty">Chargement des factures...</div>
        ) : erreur ? (
          <div className="rf-empty">Chargement impossible.</div>
        ) : commandesFiltrees.length === 0 ? (
          <div className="rf-empty">
            Aucune commande ne correspond aux critères.
          </div>
        ) : (
          <div className="rf-table-wrap">
            <table className="rf-table">
              <thead>
                <tr>
                  <th>N° commande / facture</th>
                  <th>Date</th>
                  <th>Table</th>
                  <th>Total</th>
                  <th>Payé</th>
                  <th>Reste</th>
                  <th>État</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {commandesFiltrees.map((commande) => {
                  const statut = statutPaiement(commande);
                  return (
                    <tr key={commande.id}>
                      <td className="rf-number">
                        {commande.numero_commande}
                      </td>
                      <td>{dateHeureFr(commande.date_commande)}</td>
                      <td>{nomTable(commande.table_id)}</td>
                      <td>{montant(nombre(commande.total), devise(commande))}</td>
                      <td>
                        {montant(nombre(commande.montant_paye), devise(commande))}
                      </td>
                      <td>
                        {montant(nombre(commande.reste_a_payer), devise(commande))}
                      </td>
                      <td>
                        <span
                          className={
                            "rf-status " +
                            (statut === "PAYÉE"
                              ? "rf-status-paid"
                              : statut === "PARTIELLE"
                                ? "rf-status-partial"
                                : "rf-status-unpaid")
                          }
                        >
                          {statut}
                        </span>
                      </td>
                      <td>
                        <button
                          className="rf-btn rf-print"
                          onClick={() => imprimer(commande)}
                        >
                          Voir / imprimer
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="rf-footer">
          Les commandes sont utilisées comme source des factures. Les montants
          de devises différentes ne doivent pas être additionnés pour établir
          un total comptable unique.
        </div>
      </section>

      {factureSelectionnee && (
        <section className="rf-invoice">
          {(() => {
            const commande = factureSelectionnee;
            const articles = lignesCommande(commande.id);
            const reglements = paiementsCommande(commande.id);
            const deviseCommande = devise(commande);

            return (
              <>
                <div className="rf-invoice-head">
                  <div>
                    {etablissement?.logo_url && (
                      <img
                        src={etablissement.logo_url}
                        alt="Logo de l'établissement"
                        style={{
                          maxWidth: 100,
                          maxHeight: 75,
                          objectFit: "contain",
                          marginBottom: 10,
                        }}
                      />
                    )}
                    <h2>{etablissement?.nom ?? "Restaurant"}</h2>
                    <p>{etablissement?.adresse ?? etablissement?.ville ?? ""}</p>
                    {etablissement?.telephone && (
                      <p>Téléphone : {etablissement.telephone}</p>
                    )}
                    {(etablissement?.email_facture || etablissement?.email) && (
                      <p>
                        E-mail : {etablissement.email_facture || etablissement.email}
                      </p>
                    )}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <h2>FACTURE</h2>
                    <p>
                      <strong>N° :</strong> {commande.numero_commande}
                    </p>
                    <p>
                      <strong>Date :</strong> {dateFr(commande.date_commande)}
                    </p>
                    <p>
                      <strong>Table :</strong> {nomTable(commande.table_id)}
                    </p>
                    <p>
                      <strong>Type :</strong> {commande.type_commande}
                    </p>
                    <p>
                      <strong>Statut :</strong> {commande.statut}
                    </p>
                  </div>
                </div>

                <h3>Détail des articles commandés</h3>
                <table className="rf-table">
                  <thead>
                    <tr>
                      <th>Article</th>
                      <th>Quantité</th>
                      <th>Prix unitaire</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articles.map((ligne) => (
                      <tr key={ligne.id}>
                        <td>
                          {ligne.nom_article}
                          {ligne.notes && (
                            <div style={{ color: "#666", fontSize: 11 }}>
                              {ligne.notes}
                            </div>
                          )}
                        </td>
                        <td>{nombre(ligne.quantite)}</td>
                        <td>
                          {montant(nombre(ligne.prix_unitaire), deviseCommande)}
                        </td>
                        <td>
                          {montant(nombre(ligne.total_ligne), deviseCommande)}
                        </td>
                      </tr>
                    ))}
                    {articles.length === 0 && (
                      <tr>
                        <td colSpan={4}>
                          Aucun article trouvé pour cette commande.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div className="rf-invoice-total">
                  <div className="rf-total-line">
                    <span>Sous-total</span>
                    <strong>
                      {montant(nombre(commande.sous_total), deviseCommande)}
                    </strong>
                  </div>
                  <div className="rf-total-line">
                    <span>Remise</span>
                    <strong>
                      − {montant(nombre(commande.remise), deviseCommande)}
                    </strong>
                  </div>
                  <div className="rf-total-line rf-total-final">
                    <span>TOTAL</span>
                    <span>
                      {montant(nombre(commande.total), deviseCommande)}
                    </span>
                  </div>
                  <div className="rf-total-line">
                    <span>Total payé</span>
                    <strong>
                      {montant(nombre(commande.montant_paye), deviseCommande)}
                    </strong>
                  </div>
                  <div className="rf-total-line">
                    <span>Solde restant</span>
                    <strong>
                      {montant(nombre(commande.reste_a_payer), deviseCommande)}
                    </strong>
                  </div>
                </div>

                <h3>Historique des paiements</h3>
                {reglements.length > 0 ? (
                  <table className="rf-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Mode de paiement</th>
                        <th>Référence</th>
                        <th>Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reglements.map((paiement) => (
                        <tr key={paiement.id}>
                          <td>{dateHeureFr(paiement.date_paiement)}</td>
                          <td>{paiement.mode_paiement}</td>
                          <td>{paiement.reference_paiement || "—"}</td>
                          <td>{montant(nombre(paiement.montant), paiement.devise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>Aucun règlement détaillé enregistré.</p>
                )}

                {commande.notes && (
                  <>
                    <h3>Observations</h3>
                    <p>{commande.notes}</p>
                  </>
                )}

                <div className="rf-invoice-foot">
                  {etablissement?.pied_facture ||
                    "Merci pour votre confiance. À bientôt !"}
                </div>
              </>
            );
          })()}
        </section>
      )}
    </div>
  );
}
