
import { useCallback, useEffect, useMemo, useState } from "react";

type Vente = {
  id: string;
  numero_vente?: string | null;
  client_nom?: string | null;
  client_telephone?: string | null;
  devise: string;
  sous_total?: number | string | null;
  remise?: number | string | null;
  total: number | string;
  montant_paye?: number | string | null;
  reste_a_payer?: number | string | null;
  mode_paiement?: string | null;
  statut?: string | null;
  notes?: string | null;
  created_at: string;
};

type LigneVente = {
  id: string;
  nom_produit: string;
  unite?: string | null;
  quantite: number | string;
  prix_unitaire: number | string;
  total_ligne: number | string;
  devise: string;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

const aujourdHui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
};

const debutMois = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-01`;
};

const nombre = (valeur: unknown): number => {
  const n = Number(valeur ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const montantFormate = (valeur: number, devise: string) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur) + (devise === "USD" ? " $" : " FC");

const dateFormatee = (valeur: string) =>
  new Date(valeur).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });

export default function HistoriqueVentesCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [recherche, setRecherche] = useState("");
  const [dateDebut, setDateDebut] = useState(debutMois);
  const [dateFin, setDateFin] = useState(aujourdHui);
  const [statutFiltre, setStatutFiltre] = useState("tous");
  const [deviseFiltre, setDeviseFiltre] = useState("toutes");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [venteSelectionnee, setVenteSelectionnee] = useState<Vente | null>(null);
  const [lignesSelectionnees, setLignesSelectionnees] = useState<LigneVente[]>([]);
  const [chargementDetails, setChargementDetails] = useState(false);

  const chargerVentes = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (dateDebut && dateFin && dateDebut > dateFin) {
      setErreur("La date de début doit être antérieure à la date de fin.");
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      let requete = supabase
        .from("cosmetique_ventes")
        .select(
          "id, numero_vente, client_nom, client_telephone, devise, sous_total, remise, total, montant_paye, reste_a_payer, mode_paiement, statut, notes, created_at"
        )
        .eq("etablissement_id", etablissementId)
        .order("created_at", { ascending: false });

      if (dateDebut) {
        requete = requete.gte("created_at", `${dateDebut}T00:00:00`);
      }

      if (dateFin) {
        const lendemain = new Date(`${dateFin}T00:00:00`);
        lendemain.setDate(lendemain.getDate() + 1);
        const borne = `${lendemain.getFullYear()}-${String(
          lendemain.getMonth() + 1
        ).padStart(2, "0")}-${String(lendemain.getDate()).padStart(2, "0")}`;

        requete = requete.lt("created_at", `${borne}T00:00:00`);
      }

      const { data, error } = await requete;

      if (error) throw error;

      setVentes((data ?? []) as Vente[]);
    } catch (e: any) {
      setErreur(
        e?.message || "Impossible de charger l'historique des ventes."
      );
      setVentes([]);
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase, dateDebut, dateFin]);

  useEffect(() => {
    void chargerVentes();
  }, [chargerVentes]);

  const ventesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return ventes.filter((vente) => {
      const correspondRecherche =
        !terme ||
        [
          vente.numero_vente,
          vente.client_nom,
          vente.client_telephone,
          vente.mode_paiement,
        ].some((valeur) => String(valeur ?? "").toLowerCase().includes(terme));

      const correspondStatut =
        statutFiltre === "tous" || vente.statut === statutFiltre;

      const correspondDevise =
        deviseFiltre === "toutes" ||
        vente.devise?.toUpperCase() === deviseFiltre;

      return correspondRecherche && correspondStatut && correspondDevise;
    });
  }, [ventes, recherche, statutFiltre, deviseFiltre]);

  const resume = useMemo(() => {
    const resultat = {
      CDF: { total: 0, paye: 0, reste: 0, nombre: 0 },
      USD: { total: 0, paye: 0, reste: 0, nombre: 0 },
    };

    for (const vente of ventesFiltrees) {
      if (vente.statut === "annulee" || vente.statut === "annulée") continue;

      const devise = vente.devise?.toUpperCase();
      if (devise !== "CDF" && devise !== "USD") continue;

      resultat[devise].total += nombre(vente.total);
      resultat[devise].paye += nombre(vente.montant_paye);
      resultat[devise].reste += nombre(vente.reste_a_payer);
      resultat[devise].nombre += 1;
    }

    return resultat;
  }, [ventesFiltrees]);

  const afficherDetails = async (vente: Vente) => {
    setVenteSelectionnee(vente);
    setLignesSelectionnees([]);
    setChargementDetails(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_lignes_vente")
        .select(
          "id, nom_produit, unite, quantite, prix_unitaire, total_ligne, devise"
        )
        .eq("vente_id", vente.id)
        .eq("etablissement_id", etablissementId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      setLignesSelectionnees((data ?? []) as LigneVente[]);
    } catch (e: any) {
      setErreur(
        e?.message || "Impossible de charger les lignes de cette vente."
      );
    } finally {
      setChargementDetails(false);
    }
  };

  const imprimer = () => window.print();

  const imprimerTicket = () => {
    if (!venteSelectionnee) return;
    window.print();
  };

  const carte: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 13,
    padding: 17,
    minWidth: 0,
  };

  const cellule: React.CSSProperties = {
    padding: "11px 10px",
    borderBottom: "1px solid #e5e7eb",
    textAlign: "left",
    verticalAlign: "middle",
  };

  const bouton: React.CSSProperties = {
    padding: "10px 13px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    color: "#111827",
    cursor: "pointer",
    fontWeight: 700,
  };

  return (
    <div
      className="historique-ventes-cosmetique"
      style={{
        padding: 20,
        minHeight: "100%",
        background: "#f8fafc",
        color: "#111827",
      }}
    >
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .historique-ventes-cosmetique,
          .historique-ventes-cosmetique * { visibility: visible; }
          .historique-ventes-cosmetique {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0 !important;
            background: white !important;
          }
          .historique-commandes { display: none !important; }
          .historique-ventes-cosmetique section {
            break-inside: avoid;
          }
        }
      `}</style>

      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 15,
          marginBottom: 22,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: "#dc2626",
              letterSpacing: 1,
            }}
          >
            MAISON COSMÉTIQUE
          </div>
          <h1 style={{ margin: "6px 0", fontSize: 26, fontWeight: 800 }}>
            Historique des ventes
          </h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
            Recherchez les ventes, vérifiez les paiements et consultez les tickets.
          </p>
        </div>

        <div
          className="historique-commandes"
          style={{ display: "flex", gap: 9, flexWrap: "wrap" }}
        >
          <button
            type="button"
            style={bouton}
            onClick={() => void chargerVentes()}
            disabled={chargement}
          >
            {chargement ? "Chargement..." : "Actualiser"}
          </button>
          <button type="button" style={bouton} onClick={imprimer}>
            Imprimer la liste
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            marginBottom: 15,
            padding: 13,
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: 9,
          }}
        >
          {erreur}
        </div>
      )}

      <section
        className="historique-commandes"
        style={{
          ...carte,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div>
          <label
            htmlFor="historique-debut"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de début
          </label>
          <input
            id="historique-debut"
            type="date"
            value={dateDebut}
            max={dateFin}
            onChange={(e) => setDateDebut(e.target.value)}
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: 10,
              border: "1px solid #d1d5db",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label
            htmlFor="historique-fin"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de fin
          </label>
          <input
            id="historique-fin"
            type="date"
            value={dateFin}
            min={dateDebut}
            max={aujourdHui()}
            onChange={(e) => setDateFin(e.target.value)}
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: 10,
              border: "1px solid #d1d5db",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label
            htmlFor="historique-recherche"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Recherche
          </label>
          <input
            id="historique-recherche"
            type="search"
            placeholder="N° vente, client, téléphone..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: 10,
              border: "1px solid #d1d5db",
              borderRadius: 8,
            }}
          />
        </div>

        <div>
          <label
            htmlFor="historique-statut"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Statut du paiement
          </label>
          <select
            id="historique-statut"
            value={statutFiltre}
            onChange={(e) => setStatutFiltre(e.target.value)}
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: 10,
              border: "1px solid #d1d5db",
              borderRadius: 8,
              background: "#fff",
            }}
          >
            <option value="tous">Tous les statuts</option>
            <option value="payee">Payée</option>
            <option value="partiellement_payee">Partiellement payée</option>
            <option value="credit">Crédit</option>
            <option value="annulee">Annulée</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="historique-devise"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Devise
          </label>
          <select
            id="historique-devise"
            value={deviseFiltre}
            onChange={(e) => setDeviseFiltre(e.target.value)}
            style={{
              boxSizing: "border-box",
              width: "100%",
              padding: 10,
              border: "1px solid #d1d5db",
              borderRadius: 8,
              background: "#fff",
            }}
          >
            <option value="toutes">Toutes les devises</option>
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 13,
          marginBottom: 20,
        }}
      >
        {(["CDF", "USD"] as const).map((devise) => (
          <section key={devise} style={carte}>
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Total des ventes · {devise}
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
              {montantFormate(resume[devise].total, devise)}
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: "#64748b" }}>
              {resume[devise].nombre} vente(s)
            </div>
            <div style={{ marginTop: 12, fontSize: 13 }}>
              Payé : <strong>{montantFormate(resume[devise].paye, devise)}</strong>
            </div>
            <div style={{ marginTop: 5, fontSize: 13, color: "#dc2626" }}>
              Reste dû : <strong>{montantFormate(resume[devise].reste, devise)}</strong>
            </div>
          </section>
        ))}
      </div>

      <section style={{ ...carte, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: 17 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
            Liste des ventes
          </h2>
          <p style={{ color: "#64748b", fontSize: 13, marginBottom: 0 }}>
            {ventesFiltrees.length} résultat(s) correspondant aux filtres.
          </p>
        </div>

        {chargement ? (
          <p style={{ padding: 18 }}>Chargement de l'historique...</p>
        ) : ventesFiltrees.length === 0 ? (
          <p style={{ padding: 18, color: "#64748b" }}>
            Aucune vente ne correspond à votre recherche.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {[
                    "Date",
                    "N° vente",
                    "Client",
                    "Total",
                    "Payé",
                    "Reste dû",
                    "Statut",
                    "Actions",
                  ].map((titre) => (
                    <th key={titre} style={cellule}>
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ventesFiltrees.map((vente) => (
                  <tr key={vente.id}>
                    <td style={cellule}>{dateFormatee(vente.created_at)}</td>
                    <td style={{ ...cellule, fontWeight: 700 }}>
                      {vente.numero_vente || vente.id.slice(0, 8)}
                    </td>
                    <td style={cellule}>
                      {vente.client_nom || "Client comptant"}
                      {vente.client_telephone && (
                        <div style={{ color: "#64748b", fontSize: 11, marginTop: 4 }}>
                          {vente.client_telephone}
                        </div>
                      )}
                    </td>
                    <td style={cellule}>
                      {montantFormate(nombre(vente.total), vente.devise)}
                    </td>
                    <td style={cellule}>
                      {montantFormate(nombre(vente.montant_paye), vente.devise)}
                    </td>
                    <td
                      style={{
                        ...cellule,
                        color: nombre(vente.reste_a_payer) > 0 ? "#dc2626" : "#15803d",
                        fontWeight: 700,
                      }}
                    >
                      {montantFormate(nombre(vente.reste_a_payer), vente.devise)}
                    </td>
                    <td style={cellule}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "5px 8px",
                          borderRadius: 20,
                          fontSize: 11,
                          fontWeight: 700,
                          background:
                            vente.statut === "payee"
                              ? "#dcfce7"
                              : vente.statut === "credit"
                                ? "#fee2e2"
                                : "#fef3c7",
                          color:
                            vente.statut === "payee"
                              ? "#166534"
                              : vente.statut === "credit"
                                ? "#991b1b"
                                : "#92400e",
                        }}
                      >
                        {vente.statut || "—"}
                      </span>
                    </td>
                    <td style={cellule}>
                      <button
                        type="button"
                        style={{
                          ...bouton,
                          padding: "7px 10px",
                          whiteSpace: "nowrap",
                        }}
                        onClick={() => void afficherDetails(vente)}
                      >
                        Détails / ticket
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {venteSelectionnee && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Détails de la vente"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(15,23,42,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            overflowY: "auto",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setVenteSelectionnee(null);
          }}
        >
          <div
            className="ticket-cosmetique"
            style={{
              background: "#fff",
              borderRadius: 14,
              padding: 22,
              width: "100%",
              maxWidth: 650,
              maxHeight: "90vh",
              overflowY: "auto",
              color: "#111827",
            }}
          >
            <div className="historique-commandes" style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" style={bouton} onClick={imprimerTicket}>
                Imprimer le ticket
              </button>
              <button
                type="button"
                style={bouton}
                onClick={() => setVenteSelectionnee(null)}
              >
                Fermer
              </button>
            </div>

            <div style={{ textAlign: "center", padding: "18px 0" }}>
              <div style={{ color: "#dc2626", fontWeight: 900, letterSpacing: 1 }}>
                MAISON COSMÉTIQUE
              </div>
              <h2 style={{ margin: "8px 0" }}>Ticket de vente</h2>
              <div style={{ color: "#64748b", fontSize: 13 }}>
                {venteSelectionnee.numero_vente || venteSelectionnee.id}
              </div>
              <div style={{ color: "#64748b", fontSize: 13, marginTop: 5 }}>
                {dateFormatee(venteSelectionnee.created_at)}
              </div>
            </div>

            <div style={{ borderTop: "1px dashed #cbd5e1", borderBottom: "1px dashed #cbd5e1", padding: "14px 0" }}>
              <div>
                Client : <strong>{venteSelectionnee.client_nom || "Client comptant"}</strong>
              </div>
              {venteSelectionnee.client_telephone && (
                <div style={{ marginTop: 5 }}>
                  Téléphone : {venteSelectionnee.client_telephone}
                </div>
              )}
              <div style={{ marginTop: 5 }}>
                Paiement : {venteSelectionnee.mode_paiement || "—"}
              </div>
            </div>

            <div style={{ overflowX: "auto", marginTop: 15 }}>
              {chargementDetails ? (
                <p>Chargement des articles...</p>
              ) : lignesSelectionnees.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  Aucun article trouvé pour cette vente.
                </p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr>
                      {["Article", "Qté", "Prix", "Total"].map((titre) => (
                        <th key={titre} style={cellule}>{titre}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lignesSelectionnees.map((ligne) => (
                      <tr key={ligne.id}>
                        <td style={{ ...cellule, whiteSpace: "normal" }}>
                          {ligne.nom_produit}
                        </td>
                        <td style={cellule}>
                          {nombre(ligne.quantite)} {ligne.unite || ""}
                        </td>
                        <td style={cellule}>
                          {montantFormate(nombre(ligne.prix_unitaire), ligne.devise)}
                        </td>
                        <td style={cellule}>
                          {montantFormate(nombre(ligne.total_ligne), ligne.devise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ marginTop: 16, marginLeft: "auto", maxWidth: 320 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                <span>Sous-total</span>
                <strong>
                  {montantFormate(nombre(venteSelectionnee.sous_total), venteSelectionnee.devise)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                <span>Remise</span>
                <strong>
                  {montantFormate(nombre(venteSelectionnee.remise), venteSelectionnee.devise)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid #d1d5db", paddingTop: 10, fontSize: 16 }}>
                <strong>Total</strong>
                <strong>
                  {montantFormate(nombre(venteSelectionnee.total), venteSelectionnee.devise)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 8 }}>
                <span>Montant payé</span>
                <strong>
                  {montantFormate(nombre(venteSelectionnee.montant_paye), venteSelectionnee.devise)}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 8, color: "#dc2626" }}>
                <strong>Reste à payer</strong>
                <strong>
                  {montantFormate(nombre(venteSelectionnee.reste_a_payer), venteSelectionnee.devise)}
                </strong>
              </div>
            </div>

            {venteSelectionnee.notes && (
              <p style={{ marginTop: 16, fontSize: 12 }}>
                Note : {venteSelectionnee.notes}
              </p>
            )}

            <p style={{ textAlign: "center", fontSize: 12, color: "#64748b", marginTop: 24 }}>
              Merci pour votre confiance !
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
