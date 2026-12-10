
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Produit = {
  id: string;
  nom: string;
  reference: string | null;
  code_barres: string | null;
  categorie: string | null;
  unite: string;
  quantite: number;
  prix_vente: number;
  devise: "CDF" | "USD";
  actif: boolean;
};

type Ligne = {
  produit_id: string;
  nom_produit: string;
  unite: string;
  quantite: number;
  prix_unitaire: number;
  devise: "CDF" | "USD";
  stock_disponible: number;
};

type Vente = {
  id: string;
  numero_vente: string;
  client_nom: string | null;
  client_telephone: string | null;
  devise: "CDF" | "USD";
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  mode_paiement: string | null;
  statut: string;
  notes?: string | null;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const rouge = "#c62828";
const noir = "#181818";
const gris = "#f5f5f5";

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    background: "#f4f5f7",
    minHeight: "100%",
    color: noir,
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { margin: "6px 0 0", color: "#666", fontSize: 13 },
  button: {
    padding: "10px 14px",
    border: "none",
    borderRadius: 8,
    background: rouge,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    padding: "9px 12px",
    border: "1px solid #ddd",
    borderRadius: 8,
    background: "#fff",
    color: noir,
    fontWeight: 600,
    cursor: "pointer",
  },
  card: {
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    boxShadow: "0 2px 8px #00000006",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
  },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 6,
    color: "#444",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d7d7d7",
    borderRadius: 7,
    background: "#fff",
    color: noir,
    outlineColor: rouge,
  },
  stat: {
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 10,
    padding: 15,
  },
  statLabel: { fontSize: 12, color: "#666", marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: 800 },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: { borderCollapse: "collapse", width: "100%", fontSize: 13 },
  th: {
    padding: 11,
    background: "#222",
    color: "#fff",
    textAlign: "left",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 11,
    borderBottom: "1px solid #eee",
    verticalAlign: "middle",
  },
  alert: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
    background: "#fff1f1",
    color: "#a31919",
    border: "1px solid #ffd4d4",
  },
  success: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
    background: "#effaf1",
    color: "#176b2c",
    border: "1px solid #ccebd3",
  },
};

function nombre(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function montant(value: number, devise: string): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(nombre(value))} ${devise}`;
}

function dateLisible(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

function statutLisible(statut: string): string {
  switch (statut) {
    case "payee":
      return "Payée";
    case "partiellement_payee":
      return "Partiellement payée";
    case "credit":
      return "À crédit";
    default:
      return statut || "Inconnu";
  }
}

export default function VentesCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF");

  const [clientNom, setClientNom] = useState("");
  const [clientTelephone, setClientTelephone] = useState("");
  const [remise, setRemise] = useState("0");
  const [montantPaye, setMontantPaye] = useState("0");
  const [modePaiement, setModePaiement] = useState("cash");
  const [rechercheProduit, setRechercheProduit] = useState("");
  const [rechercheVente, setRechercheVente] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [venteSelectionnee, setVenteSelectionnee] =
    useState<Vente | null>(null);
  const [detailsVente, setDetailsVente] = useState<Record<string, unknown>[]>(
    [],
  );
  const [chargementDetails, setChargementDetails] = useState(false);

  const chargerProduits = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("cosmetique_produits")
      .select(
        "id,nom,reference,code_barres,categorie,unite,quantite,prix_vente,devise,actif",
      )
      .eq("etablissement_id", establishmentId)
      .eq("actif", true)
      .order("nom");

    if (queryError) throw queryError;
    setProduits((data ?? []) as Produit[]);
  }, [establishmentId]);

  const chargerVentes = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("cosmetique_ventes")
      .select(
        "id,numero_vente,client_nom,client_telephone,devise,sous_total,remise,total,montant_paye,reste_a_payer,mode_paiement,statut,notes,created_at",
      )
      .eq("etablissement_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(500);

    if (queryError) throw queryError;
    setVentes((data ?? []) as Vente[]);
  }, [establishmentId]);

  const chargerTout = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      await Promise.all([chargerProduits(), chargerVentes()]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les produits et les ventes.",
      );
    } finally {
      setChargement(false);
    }
  }, [chargerProduits, chargerVentes]);

  useEffect(() => {
    void chargerTout();
  }, [chargerTout]);

  const produitsFiltres = useMemo(() => {
    const q = rechercheProduit.trim().toLowerCase();
    return produits.filter((p) => {
      const correspond =
        !q ||
        p.nom.toLowerCase().includes(q) ||
        (p.reference ?? "").toLowerCase().includes(q) ||
        (p.code_barres ?? "").toLowerCase().includes(q) ||
        (p.categorie ?? "").toLowerCase().includes(q);
      return correspond && p.devise === devise && nombre(p.quantite) > 0;
    });
  }, [produits, rechercheProduit, devise]);

  const sousTotal = useMemo(
    () =>
      lignes.reduce(
        (total, ligne) =>
          total + nombre(ligne.quantite) * nombre(ligne.prix_unitaire),
        0,
      ),
    [lignes],
  );

  const remiseNombre = Math.max(0, nombre(remise));
  const total = Math.max(0, sousTotal - remiseNombre);
  const paye = Math.max(0, nombre(montantPaye));
  const reste = Math.max(0, total - paye);

  const ventesFiltrees = useMemo(() => {
    const q = rechercheVente.trim().toLowerCase();

    return ventes.filter((vente) => {
      const date = new Date(vente.created_at).toISOString().slice(0, 10);
      const correspondTexte =
        !q ||
        vente.numero_vente.toLowerCase().includes(q) ||
        (vente.client_nom ?? "").toLowerCase().includes(q) ||
        (vente.client_telephone ?? "").toLowerCase().includes(q);

      return (
        correspondTexte &&
        (!dateDebut || date >= dateDebut) &&
        (!dateFin || date <= dateFin)
      );
    });
  }, [ventes, rechercheVente, dateDebut, dateFin]);

  const ajouterProduit = (produit: Produit) => {
    setErreur("");
    setMessage("");

    setLignes((anciennes) => {
      const existante = anciennes.find(
        (ligne) => ligne.produit_id === produit.id,
      );

      if (existante) {
        if (existante.quantite + 1 > nombre(produit.quantite)) {
          setErreur(`Stock insuffisant pour ${produit.nom}.`);
          return anciennes;
        }

        return anciennes.map((ligne) =>
          ligne.produit_id === produit.id
            ? { ...ligne, quantite: ligne.quantite + 1 }
            : ligne,
        );
      }

      return [
        ...anciennes,
        {
          produit_id: produit.id,
          nom_produit: produit.nom,
          unite: produit.unite,
          quantite: 1,
          prix_unitaire: nombre(produit.prix_vente),
          devise: produit.devise,
          stock_disponible: nombre(produit.quantite),
        },
      ];
    });
  };

  const modifierQuantite = (produitId: string, valeur: string) => {
    const quantite = Number(valeur);
    if (!Number.isFinite(quantite) || quantite <= 0) return;

    setLignes((anciennes) =>
      anciennes.map((ligne) => {
        if (ligne.produit_id !== produitId) return ligne;

        return {
          ...ligne,
          quantite: Math.min(quantite, ligne.stock_disponible),
        };
      }),
    );
  };

  const modifierPrix = (produitId: string, valeur: string) => {
    const prix = Number(valeur);
    if (!Number.isFinite(prix) || prix < 0) return;

    setLignes((anciennes) =>
      anciennes.map((ligne) =>
        ligne.produit_id === produitId
          ? { ...ligne, prix_unitaire: prix }
          : ligne,
      ),
    );
  };

  const retirerLigne = (produitId: string) => {
    setLignes((anciennes) =>
      anciennes.filter((ligne) => ligne.produit_id !== produitId),
    );
  };

  const changerDevise = (nouvelleDevise: "CDF" | "USD") => {
    setDevise(nouvelleDevise);
    setLignes([]);
    setRemise("0");
    setMontantPaye("0");
    setErreur("");
    setMessage("");
  };

  const enregistrerVente = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (lignes.length === 0) {
      setErreur("Ajoute au moins un produit à la vente.");
      return;
    }

    if (remiseNombre > sousTotal) {
      setErreur("La remise ne peut pas dépasser le sous-total.");
      return;
    }

    if (paye > total) {
      setErreur("Le montant payé ne peut pas dépasser le total.");
      return;
    }

    for (const ligne of lignes) {
      if (ligne.quantite <= 0) {
        setErreur(`Quantité invalide pour ${ligne.nom_produit}.`);
        return;
      }
      if (ligne.quantite > ligne.stock_disponible) {
        setErreur(`Stock insuffisant pour ${ligne.nom_produit}.`);
        return;
      }
      if (ligne.devise !== devise) {
        setErreur("Tous les produits doivent utiliser la même devise.");
        return;
      }
    }

    setEnregistrement(true);

    try {
      const lignesJson = lignes.map((ligne) => ({
        produit_id: ligne.produit_id,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
      }));

      const { data, error: rpcError } = await supabase.rpc(
        "cosmetique_enregistrer_vente",
        {
          p_etablissement_id: establishmentId,
          p_client_nom: clientNom.trim() || null,
          p_client_telephone: clientTelephone.trim() || null,
          p_devise: devise,
          p_remise: remiseNombre,
          p_montant_paye: paye,
          p_mode_paiement: modePaiement,
          p_lignes: lignesJson,
        },
      );

      if (rpcError) throw rpcError;

      const resultat = data as
        | {
            success?: boolean;
            message?: string;
            numero_vente?: string;
            total?: number;
            reste_a_payer?: number;
            [key: string]: unknown;
          }
        | null;

      if (!resultat || resultat.success !== true) {
        throw new Error(
          resultat?.message || "La fonction n'a pas confirmé la vente.",
        );
      }

      setMessage(
        `Vente enregistrée${resultat.numero_vente ? ` : ${resultat.numero_vente}` : ""}.`,
      );
      setClientNom("");
      setClientTelephone("");
      setLignes([]);
      setRemise("0");
      setMontantPaye("0");
      setModePaiement("cash");

      await Promise.all([chargerProduits(), chargerVentes()]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer la vente.",
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const ouvrirDetails = async (vente: Vente) => {
    setVenteSelectionnee(vente);
    setDetailsVente([]);
    setChargementDetails(true);
    setErreur("");

    try {
      const { data, error: queryError } = await supabase
        .from("cosmetique_lignes_vente")
        .select(
          "nom_produit,unite,quantite,prix_unitaire,total_ligne,devise",
        )
        .eq("etablissement_id", establishmentId)
        .eq("vente_id", vente.id)
        .order("created_at");

      if (queryError) throw queryError;
      setDetailsVente((data ?? []) as Record<string, unknown>[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les détails de la vente.",
      );
    } finally {
      setChargementDetails(false);
    }
  };

  const imprimerVente = () => {
    if (!venteSelectionnee) return;

    const lignesHtml = detailsVente
      .map(
        (ligne) => `
          <tr>
            <td>${echapper(String(ligne.nom_produit ?? ""))}</td>
            <td>${echapper(String(ligne.quantite ?? ""))} ${echapper(String(ligne.unite ?? ""))}</td>
            <td>${montant(nombre(ligne.prix_unitaire), venteSelectionnee.devise)}</td>
            <td>${montant(nombre(ligne.total_ligne), venteSelectionnee.devise)}</td>
          </tr>`,
      )
      .join("");

    const fenetre = window.open("", "_blank", "width=850,height=700");
    if (!fenetre) {
      setErreur("Autorise les fenêtres contextuelles pour imprimer le reçu.");
      return;
    }

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <title>Reçu ${echapper(venteSelectionnee.numero_vente)}</title>
        <style>
          body{font-family:Arial,sans-serif;padding:28px;color:#181818}
          h1{color:#c62828;margin-bottom:4px}
          .muted{color:#666;font-size:13px}
          table{width:100%;border-collapse:collapse;margin-top:20px}
          th{background:#222;color:#fff;text-align:left}
          th,td{padding:10px;border:1px solid #ddd}
          .totaux{margin-top:20px;margin-left:auto;width:300px}
          .totaux div{display:flex;justify-content:space-between;padding:6px 0}
          @media print{button{display:none}}
        </style>
      </head>
      <body>
        <h1>JM GESTION — MAISON COSMÉTIQUE</h1>
        <div class="muted">Reçu de vente</div>
        <hr />
        <p><strong>N° :</strong> ${echapper(venteSelectionnee.numero_vente)}</p>
        <p><strong>Date :</strong> ${echapper(dateLisible(venteSelectionnee.created_at))}</p>
        <p><strong>Client :</strong> ${echapper(venteSelectionnee.client_nom || "Client comptant")}</p>
        <p><strong>Téléphone :</strong> ${echapper(venteSelectionnee.client_telephone || "—")}</p>
        <table>
          <thead><tr><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead>
          <tbody>${lignesHtml}</tbody>
        </table>
        <div class="totaux">
          <div><span>Sous-total</span><strong>${montant(nombre(venteSelectionnee.sous_total), venteSelectionnee.devise)}</strong></div>
          <div><span>Remise</span><strong>${montant(nombre(venteSelectionnee.remise), venteSelectionnee.devise)}</strong></div>
          <div><span>Total</span><strong>${montant(nombre(venteSelectionnee.total), venteSelectionnee.devise)}</strong></div>
          <div><span>Payé</span><strong>${montant(nombre(venteSelectionnee.montant_paye), venteSelectionnee.devise)}</strong></div>
          <div><span>Reste à payer</span><strong>${montant(nombre(venteSelectionnee.reste_a_payer), venteSelectionnee.devise)}</strong></div>
          <div><span>Statut</span><strong>${echapper(statutLisible(venteSelectionnee.statut))}</strong></div>
        </div>
        <p style="margin-top:32px;text-align:center">Merci pour votre confiance !</p>
        <button onclick="window.print()">Imprimer le reçu</button>
      </body>
      </html>
    `);
    fenetre.document.close();
  };

  const ventesDuJour = useMemo(() => {
    const aujourdHui = new Date().toLocaleDateString("fr-CA");
    return ventes.filter(
      (vente) =>
        new Date(vente.created_at).toLocaleDateString("fr-CA") === aujourdHui,
    );
  }, [ventes]);

  const totalJourCDF = ventesDuJour
    .filter((vente) => vente.devise === "CDF")
    .reduce((somme, vente) => somme + nombre(vente.total), 0);

  const totalJourUSD = ventesDuJour
    .filter((vente) => vente.devise === "USD")
    .reduce((somme, vente) => somme + nombre(vente.total), 0);

  if (chargement) {
    return (
      <div style={styles.page}>
        <p>Chargement des produits cosmétiques et des ventes...</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Ventes cosmétiques</h1>
          <p style={styles.subtitle}>
            Caisse, reçus, paiements et historique des ventes.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styles.secondary}
            onClick={() => void chargerTout()}
          >
            Actualiser
          </button>
          {onBack && (
            <button type="button" style={styles.secondary} onClick={onBack}>
              Retour
            </button>
          )}
        </div>
      </header>

      {erreur && <div style={styles.alert}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <div style={styles.grid}>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Ventes du jour — CDF</div>
          <div style={styles.statValue}>{montant(totalJourCDF, "CDF")}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Ventes du jour — USD</div>
          <div style={styles.statValue}>{montant(totalJourUSD, "USD")}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Nombre de ventes chargées</div>
          <div style={styles.statValue}>{ventes.length}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Produits actifs en stock</div>
          <div style={styles.statValue}>
            {produits.filter((p) => nombre(p.quantite) > 0).length}
          </div>
        </div>
      </div>

      <form style={styles.card} onSubmit={enregistrerVente}>
        <h2 style={{ marginTop: 0 }}>Nouvelle vente</h2>

        <div style={styles.grid}>
          <div>
            <label style={styles.label}>Devise de la vente</label>
            <select
              style={styles.input}
              value={devise}
              onChange={(e) =>
                changerDevise(e.target.value as "CDF" | "USD")
              }
            >
              <option value="CDF">Franc congolais (CDF)</option>
              <option value="USD">Dollar américain (USD)</option>
            </select>
          </div>
          <div>
            <label style={styles.label}>Nom du client (facultatif)</label>
            <input
              style={styles.input}
              value={clientNom}
              onChange={(e) => setClientNom(e.target.value)}
              placeholder="Nom du client"
              maxLength={150}
            />
          </div>
          <div>
            <label style={styles.label}>Téléphone du client</label>
            <input
              style={styles.input}
              value={clientTelephone}
              onChange={(e) => setClientTelephone(e.target.value)}
              placeholder="+243..."
              maxLength={40}
            />
          </div>
        </div>

        <h3>Ajouter des produits</h3>
        <div style={{ marginBottom: 12 }}>
          <input
            style={styles.input}
            value={rechercheProduit}
            onChange={(e) => setRechercheProduit(e.target.value)}
            placeholder="Rechercher par nom, référence, code-barres ou catégorie..."
          />
        </div>

        {produitsFiltres.length === 0 ? (
          <p style={{ color: "#666", fontSize: 13 }}>
            Aucun produit actif avec du stock disponible dans cette devise.
            Vérifie le stock et le prix de vente dans le module Produits.
          </p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Produit</th>
                  <th style={styles.th}>Référence</th>
                  <th style={styles.th}>Stock</th>
                  <th style={styles.th}>Prix de vente</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {produitsFiltres.map((produit) => (
                  <tr key={produit.id}>
                    <td style={styles.td}>
                      <strong>{produit.nom}</strong>
                      <div style={{ color: "#777", fontSize: 11 }}>
                        {produit.categorie || "Sans catégorie"}
                      </div>
                    </td>
                    <td style={styles.td}>{produit.reference || "—"}</td>
                    <td style={styles.td}>
                      {nombre(produit.quantite)} {produit.unite}
                    </td>
                    <td style={styles.td}>
                      {montant(nombre(produit.prix_vente), devise)}
                    </td>
                    <td style={styles.td}>
                      <button
                        type="button"
                        style={styles.button}
                        onClick={() => ajouterProduit(produit)}
                      >
                        + Ajouter
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Panier de vente</h3>
        {lignes.length === 0 ? (
          <p style={{ color: "#777" }}>Aucun produit dans le panier.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Produit</th>
                  <th style={styles.th}>Quantité</th>
                  <th style={styles.th}>Prix unitaire</th>
                  <th style={styles.th}>Total ligne</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((ligne) => (
                  <tr key={ligne.produit_id}>
                    <td style={styles.td}>
                      <strong>{ligne.nom_produit}</strong>
                      <div style={{ color: "#777", fontSize: 11 }}>
                        Stock disponible : {ligne.stock_disponible}{" "}
                        {ligne.unite}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <input
                        style={{ ...styles.input, minWidth: 85 }}
                        type="number"
                        min="0.001"
                        max={ligne.stock_disponible}
                        step="any"
                        value={ligne.quantite}
                        onChange={(e) =>
                          modifierQuantite(ligne.produit_id, e.target.value)
                        }
                        required
                      />
                    </td>
                    <td style={styles.td}>
                      <input
                        style={{ ...styles.input, minWidth: 110 }}
                        type="number"
                        min="0"
                        step="any"
                        value={ligne.prix_unitaire}
                        onChange={(e) =>
                          modifierPrix(ligne.produit_id, e.target.value)
                        }
                        required
                      />
                    </td>
                    <td style={styles.td}>
                      <strong>
                        {montant(
                          ligne.quantite * ligne.prix_unitaire,
                          devise,
                        )}
                      </strong>
                    </td>
                    <td style={styles.td}>
                      <button
                        type="button"
                        style={styles.secondary}
                        onClick={() => retirerLigne(ligne.produit_id)}
                      >
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ ...styles.grid, marginTop: 18 }}>
          <div>
            <label style={styles.label}>Remise ({devise})</label>
            <input
              style={styles.input}
              type="number"
              min="0"
              max={sousTotal}
              step="any"
              value={remise}
              onChange={(e) => setRemise(e.target.value)}
              required
            />
          </div>
          <div>
            <label style={styles.label}>Montant payé ({devise})</label>
            <input
              style={styles.input}
              type="number"
              min="0"
              max={total}
              step="any"
              value={montantPaye}
              onChange={(e) => setMontantPaye(e.target.value)}
              required
            />
          </div>
          <div>
            <label style={styles.label}>Mode de paiement</label>
            <select
              style={styles.input}
              value={modePaiement}
              onChange={(e) => setModePaiement(e.target.value)}
            >
              <option value="cash">Espèces</option>
              <option value="mobile_money">Mobile Money</option>
              <option value="banque">Banque</option>
              <option value="carte">Carte bancaire</option>
              <option value="autre">Autre</option>
            </select>
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            padding: 16,
            background: gris,
            borderRadius: 10,
            maxWidth: 420,
            marginLeft: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span>Sous-total</span>
            <strong>{montant(sousTotal, devise)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span>Remise</span>
            <strong>{montant(remiseNombre, devise)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 10, borderTop: "1px solid #ddd", fontSize: 18 }}>
            <strong>Total à payer</strong>
            <strong style={{ color: rouge }}>{montant(total, devise)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
            <span>Montant payé</span>
            <strong>{montant(paye, devise)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
            <span>Reste à payer</span>
            <strong style={{ color: reste > 0 ? rouge : "#176b2c" }}>
              {montant(reste, devise)}
            </strong>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
          <button
            type="submit"
            style={{
              ...styles.button,
              opacity: enregistrement || lignes.length === 0 ? 0.6 : 1,
            }}
            disabled={enregistrement || lignes.length === 0}
          >
            {enregistrement ? "Enregistrement..." : "Valider la vente"}
          </button>
          <button
            type="button"
            style={styles.secondary}
            onClick={() => {
              setLignes([]);
              setRemise("0");
              setMontantPaye("0");
              setErreur("");
              setMessage("");
            }}
          >
            Vider le panier
          </button>
        </div>
        <p style={{ color: "#777", fontSize: 12, marginBottom: 0 }}>
          La validation utilise la fonction SQL sécurisée. Ne valide pas deux
          fois la même vente si le chargement est lent.
        </p>
      </form>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Historique des ventes</h2>
        <div style={{ ...styles.grid, marginBottom: 14 }}>
          <div>
            <label style={styles.label}>Recherche</label>
            <input
              style={styles.input}
              value={rechercheVente}
              onChange={(e) => setRechercheVente(e.target.value)}
              placeholder="N° de vente, client ou téléphone"
            />
          </div>
          <div>
            <label style={styles.label}>Date de début</label>
            <input
              style={styles.input}
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>
          <div>
            <label style={styles.label}>Date de fin</label>
            <input
              style={styles.input}
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>
        </div>

        {ventesFiltrees.length === 0 ? (
          <p style={{ color: "#777" }}>Aucune vente correspondant aux filtres.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>N° vente</th>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Client</th>
                  <th style={styles.th}>Total</th>
                  <th style={styles.th}>Payé</th>
                  <th style={styles.th}>Reste</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Détails</th>
                </tr>
              </thead>
              <tbody>
                {ventesFiltrees.map((vente) => (
                  <tr key={vente.id}>
                    <td style={styles.td}>
                      <strong>{vente.numero_vente}</strong>
                    </td>
                    <td style={styles.td}>{dateLisible(vente.created_at)}</td>
                    <td style={styles.td}>
                      {vente.client_nom || "Client comptant"}
                      {vente.client_telephone && (
                        <div style={{ color: "#777", fontSize: 11 }}>
                          {vente.client_telephone}
                        </div>
                      )}
                    </td>
                    <td style={styles.td}>
                      {montant(nombre(vente.total), vente.devise)}
                    </td>
                    <td style={styles.td}>
                      {montant(nombre(vente.montant_paye), vente.devise)}
                    </td>
                    <td style={styles.td}>
                      {montant(nombre(vente.reste_a_payer), vente.devise)}
                    </td>
                    <td style={styles.td}>{statutLisible(vente.statut)}</td>
                    <td style={styles.td}>
                      <button
                        type="button"
                        style={styles.secondary}
                        onClick={() => void ouvrirDetails(vente)}
                      >
                        Voir / reçu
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
            background: "#0009",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 12,
              padding: 20,
              width: "min(850px, 100%)",
              maxHeight: "90vh",
              overflow: "auto",
            }}
          >
            <div style={styles.header}>
              <div>
                <h2 style={{ margin: 0 }}>Détails de la vente</h2>
                <p style={styles.subtitle}>
                  {venteSelectionnee.numero_vente}
                </p>
              </div>
              <button
                type="button"
                style={styles.secondary}
                onClick={() => setVenteSelectionnee(null)}
              >
                Fermer
              </button>
            </div>

            <p>
              <strong>Client :</strong>{" "}
              {venteSelectionnee.client_nom || "Client comptant"}
            </p>
            <p>
              <strong>Date :</strong>{" "}
              {dateLisible(venteSelectionnee.created_at)}
            </p>
            <p>
              <strong>Statut :</strong>{" "}
              {statutLisible(venteSelectionnee.statut)}
            </p>

            {chargementDetails ? (
              <p>Chargement des lignes...</p>
            ) : detailsVente.length === 0 ? (
              <p>Aucune ligne trouvée pour cette vente.</p>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Produit</th>
                      <th style={styles.th}>Quantité</th>
                      <th style={styles.th}>Prix unitaire</th>
                      <th style={styles.th}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailsVente.map((ligne, index) => (
                      <tr key={`${String(ligne.nom_produit)}-${index}`}>
                        <td style={styles.td}>
                          {String(ligne.nom_produit ?? "")}
                        </td>
                        <td style={styles.td}>
                          {String(ligne.quantite ?? "")}{" "}
                          {String(ligne.unite ?? "")}
                        </td>
                        <td style={styles.td}>
                          {montant(
                            nombre(ligne.prix_unitaire),
                            venteSelectionnee.devise,
                          )}
                        </td>
                        <td style={styles.td}>
                          {montant(
                            nombre(ligne.total_ligne),
                            venteSelectionnee.devise,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ ...styles.card, marginTop: 16, marginBottom: 0 }}>
              <p>
                Sous-total :{" "}
                <strong>
                  {montant(
                    nombre(venteSelectionnee.sous_total),
                    venteSelectionnee.devise,
                  )}
                </strong>
              </p>
              <p>
                Remise :{" "}
                <strong>
                  {montant(
                    nombre(venteSelectionnee.remise),
                    venteSelectionnee.devise,
                  )}
                </strong>
              </p>
              <p>
                Total :{" "}
                <strong>
                  {montant(
                    nombre(venteSelectionnee.total),
                    venteSelectionnee.devise,
                  )}
                </strong>
              </p>
              <p>
                Payé :{" "}
                <strong>
                  {montant(
                    nombre(venteSelectionnee.montant_paye),
                    venteSelectionnee.devise,
                  )}
                </strong>
              </p>
              <p>
                Reste à payer :{" "}
                <strong>
                  {montant(
                    nombre(venteSelectionnee.reste_a_payer),
                    venteSelectionnee.devise,
                  )}
                </strong>
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button
                type="button"
                style={styles.button}
                disabled={chargementDetails || detailsVente.length === 0}
                onClick={imprimerVente}
              >
                Imprimer le reçu
              </button>
              <button
                type="button"
                style={styles.secondary}
                onClick={() => setVenteSelectionnee(null)}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function echapper(value: string): string {
  return value.replace(/[&<>"']/g, (caractere) => {
    const correspondances: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return correspondances[caractere] ?? caractere;
  });
}
