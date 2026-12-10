
import { useCallback, useEffect, useMemo, useState } from "react";

type Achat = {
  id: string;
  numero_achat: string;
  fournisseur: string;
  telephone_fournisseur?: string | null;
  numero_facture?: string | null;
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

type LigneAchat = {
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

const formaterMontant = (valeur: number, devise: string) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur) + (devise === "USD" ? " $" : " FC");

const formaterDate = (valeur: string) =>
  new Date(valeur).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });

export default function HistoriqueAchatsCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [achats, setAchats] = useState<Achat[]>([]);
  const [recherche, setRecherche] = useState("");
  const [dateDebut, setDateDebut] = useState(debutMois);
  const [dateFin, setDateFin] = useState(aujourdHui);
  const [statutFiltre, setStatutFiltre] = useState("tous");
  const [deviseFiltre, setDeviseFiltre] = useState("toutes");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [achatSelectionne, setAchatSelectionne] = useState<Achat | null>(null);
  const [lignesSelectionnees, setLignesSelectionnees] = useState<LigneAchat[]>([]);
  const [chargementDetails, setChargementDetails] = useState(false);

  const chargerAchats = useCallback(async () => {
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
        .from("cosmetique_achats")
        .select(
          "id, numero_achat, fournisseur, telephone_fournisseur, numero_facture, devise, sous_total, remise, total, montant_paye, reste_a_payer, mode_paiement, statut, notes, created_at"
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

      setAchats((data ?? []) as Achat[]);
    } catch (e: any) {
      setErreur(e?.message || "Impossible de charger l'historique des achats.");
      setAchats([]);
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase, dateDebut, dateFin]);

  useEffect(() => {
    void chargerAchats();
  }, [chargerAchats]);

  const achatsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return achats.filter((achat) => {
      const correspondRecherche =
        !terme ||
        [
          achat.numero_achat,
          achat.fournisseur,
          achat.telephone_fournisseur,
          achat.numero_facture,
          achat.mode_paiement,
        ].some((valeur) => String(valeur ?? "").toLowerCase().includes(terme));

      const correspondStatut =
        statutFiltre === "tous" || achat.statut === statutFiltre;

      const correspondDevise =
        deviseFiltre === "toutes" ||
        achat.devise?.toUpperCase() === deviseFiltre;

      return correspondRecherche && correspondStatut && correspondDevise;
    });
  }, [achats, recherche, statutFiltre, deviseFiltre]);

  const resume = useMemo(() => {
    const resultat = {
      CDF: { total: 0, paye: 0, reste: 0, nombre: 0 },
      USD: { total: 0, paye: 0, reste: 0, nombre: 0 },
    };

    for (const achat of achatsFiltres) {
      const devise = achat.devise?.toUpperCase();

      if (devise !== "CDF" && devise !== "USD") continue;

      resultat[devise].total += nombre(achat.total);
      resultat[devise].paye += nombre(achat.montant_paye);
      resultat[devise].reste += nombre(achat.reste_a_payer);
      resultat[devise].nombre += 1;
    }

    return resultat;
  }, [achatsFiltres]);

  const afficherDetails = async (achat: Achat) => {
    setAchatSelectionne(achat);
    setLignesSelectionnees([]);
    setChargementDetails(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_lignes_achat")
        .select(
          "id, nom_produit, unite, quantite, prix_unitaire, total_ligne, devise"
        )
        .eq("achat_id", achat.id)
        .eq("etablissement_id", etablissementId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      setLignesSelectionnees((data ?? []) as LigneAchat[]);
    } catch (e: any) {
      setErreur(e?.message || "Impossible de charger les articles de cet achat.");
    } finally {
      setChargementDetails(false);
    }
  };

  const imprimer = () => window.print();

  const cellule: React.CSSProperties = {
    padding: "11px 10px",
    borderBottom: "1px solid #e5e7eb",
    textAlign: "left",
    verticalAlign: "middle",
  };

  const carte: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 13,
    padding: 17,
    minWidth: 0,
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
      className="historique-achats-cosmetique"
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
          .historique-achats-cosmetique,
          .historique-achats-cosmetique * { visibility: visible; }
          .historique-achats-cosmetique {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0 !important;
            background: white !important;
          }
          .achats-commandes { display: none !important; }
          .historique-achats-cosmetique section { break-inside: avoid; }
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
            Historique des achats
          </h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
            Suivez les achats, les factures fournisseurs et les montants restant dus.
          </p>
        </div>

        <div className="achats-commandes" style={{ display: "flex", gap: 9 }}>
          <button
            type="button"
            style={bouton}
            onClick={() => void chargerAchats()}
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
            padding: 13,
            marginBottom: 15,
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: 9,
          }}
        >
          {erreur}
        </div>
      )}

      <section
        className="achats-commandes"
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
            htmlFor="achat-date-debut"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de début
          </label>
          <input
            id="achat-date-debut"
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
            htmlFor="achat-date-fin"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de fin
          </label>
          <input
            id="achat-date-fin"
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
            htmlFor="achat-recherche"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Recherche
          </label>
          <input
            id="achat-recherche"
            type="search"
            placeholder="N° achat, fournisseur, facture..."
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
            htmlFor="achat-statut"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Statut
          </label>
          <select
            id="achat-statut"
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
            <option value="valide">Validé</option>
            <option value="partiellement_paye">Partiellement payé</option>
            <option value="credit">À crédit</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="achat-devise"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Devise
          </label>
          <select
            id="achat-devise"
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
              Total des achats · {devise}
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>
              {formaterMontant(resume[devise].total, devise)}
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: "#64748b" }}>
              {resume[devise].nombre} achat(s)
            </div>
            <div style={{ marginTop: 12, fontSize: 13 }}>
              Payé : <strong>{formaterMontant(resume[devise].paye, devise)}</strong>
            </div>
            <div style={{ marginTop: 5, fontSize: 13, color: "#dc2626" }}>
              Reste dû : <strong>{formaterMontant(resume[devise].reste, devise)}</strong>
            </div>
          </section>
        ))}
      </div>

      <section style={{ ...carte, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: 17 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
            Liste des achats
          </h2>
          <p style={{ color: "#64748b", fontSize: 13, marginBottom: 0 }}>
            {achatsFiltres.length} résultat(s) correspondant aux filtres.
          </p>
        </div>

        {chargement ? (
          <p style={{ padding: 18 }}>Chargement de l'historique...</p>
        ) : achatsFiltres.length === 0 ? (
          <p style={{ padding: 18, color: "#64748b" }}>
            Aucun achat ne correspond à votre recherche.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {[
                    "Date",
                    "N° achat",
                    "Fournisseur",
                    "Facture fournisseur",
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
                {achatsFiltres.map((achat) => (
                  <tr key={achat.id}>
                    <td style={cellule}>{formaterDate(achat.created_at)}</td>
                    <td style={{ ...cellule, fontWeight: 700 }}>
                      {achat.numero_achat}
                    </td>
                    <td style={cellule}>
                      {achat.fournisseur}
                      {achat.telephone_fournisseur && (
                        <div style={{ color: "#64748b", fontSize: 11, marginTop: 4 }}>
                          {achat.telephone_fournisseur}
                        </div>
                      )}
                    </td>
                    <td style={cellule}>{achat.numero_facture || "—"}</td>
                    <td style={cellule}>
                      {formaterMontant(nombre(achat.total), achat.devise)}
                    </td>
                    <td style={cellule}>
                      {formaterMontant(nombre(achat.montant_paye), achat.devise)}
                    </td>
                    <td
                      style={{
                        ...cellule,
                        color: nombre(achat.reste_a_payer) > 0 ? "#dc2626" : "#15803d",
                        fontWeight: 700,
                      }}
                    >
                      {formaterMontant(nombre(achat.reste_a_payer), achat.devise)}
                    </td>
                    <td style={cellule}>{achat.statut || "—"}</td>
                    <td style={cellule}>
                      <button
                        type="button"
                        style={{ ...bouton, padding: "7px 10px", whiteSpace: "nowrap" }}
                        onClick={() => void afficherDetails(achat)}
                      >
                        Détails
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {achatSelectionne && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Détails de l'achat"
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
            if (e.target === e.currentTarget) setAchatSelectionne(null);
          }}
        >
          <div
            className="detail-achat-cosmetique"
            style={{
              background: "#fff",
              borderRadius: 14,
              padding: 22,
              width: "100%",
              maxWidth: 700,
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div
              className="achats-commandes"
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <button type="button" style={bouton} onClick={imprimer}>
                Imprimer
              </button>
              <button
                type="button"
                style={bouton}
                onClick={() => setAchatSelectionne(null)}
              >
                Fermer
              </button>
            </div>

            <div style={{ textAlign: "center", padding: "18px 0" }}>
              <div style={{ color: "#dc2626", fontWeight: 900, letterSpacing: 1 }}>
                MAISON COSMÉTIQUE
              </div>
              <h2 style={{ margin: "8px 0" }}>Fiche d'achat</h2>
              <div style={{ color: "#64748b", fontSize: 13 }}>
                {achatSelectionne.numero_achat}
              </div>
              <div style={{ color: "#64748b", fontSize: 13, marginTop: 5 }}>
                {formaterDate(achatSelectionne.created_at)}
              </div>
            </div>

            <div
              style={{
                borderTop: "1px dashed #cbd5e1",
                borderBottom: "1px dashed #cbd5e1",
                padding: "14px 0",
                lineHeight: 1.8,
              }}
            >
              <div>
                Fournisseur : <strong>{achatSelectionne.fournisseur}</strong>
              </div>
              {achatSelectionne.telephone_fournisseur && (
                <div>Téléphone : {achatSelectionne.telephone_fournisseur}</div>
              )}
              <div>Facture fournisseur : {achatSelectionne.numero_facture || "—"}</div>
              <div>Mode de paiement : {achatSelectionne.mode_paiement || "—"}</div>
            </div>

            <div style={{ overflowX: "auto", marginTop: 15 }}>
              {chargementDetails ? (
                <p>Chargement des articles...</p>
              ) : lignesSelectionnees.length === 0 ? (
                <p style={{ color: "#64748b" }}>
                  Aucun article trouvé pour cet achat.
                </p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr>
                      {["Produit", "Quantité", "Prix unitaire", "Total"].map((titre) => (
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
                          {formaterMontant(nombre(ligne.prix_unitaire), ligne.devise)}
                        </td>
                        <td style={cellule}>
                          {formaterMontant(nombre(ligne.total_ligne), ligne.devise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ marginTop: 16, marginLeft: "auto", maxWidth: 330 }}>
              {[
                ["Sous-total", achatSelectionne.sous_total],
                ["Remise", achatSelectionne.remise],
                ["Total", achatSelectionne.total],
                ["Montant payé", achatSelectionne.montant_paye],
                ["Reste à payer", achatSelectionne.reste_a_payer],
              ].map(([titre, valeur]) => (
                <div
                  key={String(titre)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "7px 0",
                    borderBottom: titre === "Total" ? "1px solid #d1d5db" : "none",
                    fontWeight: titre === "Total" || titre === "Reste à payer" ? 800 : 400,
                    color: titre === "Reste à payer" && nombre(valeur) > 0 ? "#dc2626" : "#111827",
                  }}
                >
                  <span>{titre}</span>
                  <span>
                    {formaterMontant(nombre(valeur), achatSelectionne.devise)}
                  </span>
                </div>
              ))}
            </div>

            {achatSelectionne.notes && (
              <p style={{ marginTop: 16, fontSize: 12 }}>
                Notes : {achatSelectionne.notes}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}