
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Devise = "CDF" | "USD";

interface Produit {
  id: string;
  nom: string;
  reference: string | null;
  categorie: string | null;
  unite: string;
  quantite: number;
  prix_achat: number;
  prix_vente: number;
  devise: Devise;
  actif: boolean;
}

interface LignePanier {
  produit: Produit;
  quantite: number;
  prix_unitaire: number;
}

interface Achat {
  id: string;
  numero_achat: string;
  fournisseur: string;
  telephone_fournisseur: string | null;
  numero_facture: string | null;
  devise: Devise;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  mode_paiement: string | null;
  statut: string;
  notes: string | null;
  created_at: string;
}

interface LigneAchat {
  id: string;
  nom_produit: string;
  unite: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
  devise: Devise;
}

interface Props {
  establishmentId: string;
  onBack?: () => void;
}

const rouge = "#c62828";
const noir = "#171717";

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: 20,
    background: "#f5f5f5",
    color: noir,
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { marginTop: 6, color: "#666", fontSize: 13 },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },
  primary: { background: rouge, color: "#fff" },
  light: { background: "#fff", color: noir, border: "1px solid #ddd" },
  danger: { background: "#fff0f0", color: rouge, border: "1px solid #ffd0d0" },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
    gap: 12,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #eee",
    borderRadius: 12,
    padding: 16,
  },
  labelStat: { color: "#777", fontSize: 12, marginBottom: 8 },
  valueStat: { fontSize: 21, fontWeight: 800 },
  panel: {
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 12,
    padding: 16,
    minWidth: 0,
  },
  panelTitle: { margin: "0 0 14px", fontSize: 17, fontWeight: 800 },
  field: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: { fontSize: 12, fontWeight: 700, color: "#555" },
  input: {
    boxSizing: "border-box",
    width: "100%",
    padding: "10px 11px",
    border: "1px solid #d8d8d8",
    borderRadius: 7,
    background: "#fff",
    color: noir,
    fontSize: 14,
  },
  muted: { color: "#777", fontSize: 12 },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: { borderCollapse: "collapse", width: "100%", fontSize: 13, minWidth: 650 },
  th: {
    textAlign: "left",
    background: "#f6f6f6",
    padding: 10,
    borderBottom: "1px solid #ddd",
    whiteSpace: "nowrap",
  },
  td: { padding: 10, borderBottom: "1px solid #eee", verticalAlign: "middle" },
  message: {
    padding: 12,
    borderRadius: 8,
    background: "#fff",
    border: "1px solid #ddd",
    marginBottom: 14,
    whiteSpace: "pre-wrap",
  },
};

function nombre(value: number | string | null | undefined): number {
  const resultat = Number(value ?? 0);
  return Number.isFinite(resultat) ? resultat : 0;
}

function argent(value: number, devise: Devise): string {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value) + (devise === "CDF" ? " CDF" : " $")
  );
}

function dateTexte(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("fr-FR");
}

export default function AchatsCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [achats, setAchats] = useState<Achat[]>([]);
  const [panier, setPanier] = useState<LignePanier[]>([]);
  const [devise, setDevise] = useState<Devise>("CDF");
  const [recherche, setRecherche] = useState("");
  const [fournisseur, setFournisseur] = useState("");
  const [telephone, setTelephone] = useState("");
  const [numeroFacture, setNumeroFacture] = useState("");
  const [remise, setRemise] = useState("0");
  const [montantPaye, setMontantPaye] = useState("");
  const [modePaiement, setModePaiement] = useState("cash");
  const [notes, setNotes] = useState("");
  const [onglet, setOnglet] = useState<"nouveau" | "historique">("nouveau");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [achatDetail, setAchatDetail] = useState<Achat | null>(null);
  const [lignesDetail, setLignesDetail] = useState<LigneAchat[]>([]);
  const [chargementDetail, setChargementDetail] = useState(false);

  const chargerProduits = useCallback(async () => {
    const { data, error } = await supabase
      .from("cosmetique_produits")
      .select(
        "id,nom,reference,categorie,unite,quantite,prix_achat,prix_vente,devise,actif"
      )
      .eq("etablissement_id", establishmentId)
      .eq("actif", true)
      .order("nom");

    if (error) throw error;
    setProduits((data ?? []) as Produit[]);
  }, [establishmentId]);

  const chargerAchats = useCallback(async () => {
    const { data, error } = await supabase
      .from("cosmetique_achats")
      .select(
        "id,numero_achat,fournisseur,telephone_fournisseur,numero_facture,devise,sous_total,remise,total,montant_paye,reste_a_payer,mode_paiement,statut,notes,created_at"
      )
      .eq("etablissement_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;
    setAchats((data ?? []) as Achat[]);
  }, [establishmentId]);

  const chargerDonnees = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      await Promise.all([chargerProduits(), chargerAchats()]);
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Impossible de charger les achats."
      );
    } finally {
      setChargement(false);
    }
  }, [chargerProduits, chargerAchats]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return produits.filter((p) => {
      const texte = [p.nom, p.reference, p.categorie]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr");

      return p.devise === devise && (!terme || texte.includes(terme));
    });
  }, [produits, devise, recherche]);

  const sousTotal = useMemo(
    () =>
      panier.reduce(
        (total, ligne) => total + ligne.quantite * ligne.prix_unitaire,
        0
      ),
    [panier]
  );

  const remiseNombre = Math.max(0, nombre(remise));
  const total = Math.max(0, sousTotal - remiseNombre);
  const payeNombre = Math.max(0, nombre(montantPaye));
  const reste = Math.max(0, total - payeNombre);

  const achatsDevise = useMemo(
    () => achats.filter((achat) => achat.devise === devise),
    [achats, devise]
  );

  const totalAchats = useMemo(
    () => achatsDevise.reduce((s, a) => s + nombre(a.total), 0),
    [achatsDevise]
  );

  const totalReste = useMemo(
    () => achatsDevise.reduce((s, a) => s + nombre(a.reste_a_payer), 0),
    [achatsDevise]
  );

  const achatsDuJour = useMemo(
    () =>
      achats.filter(
        (a) =>
          a.devise === devise &&
          new Date(a.created_at).toDateString() === new Date().toDateString()
      ),
    [achats, devise]
  );

  function changerDevise(value: Devise) {
    setDevise(value);
    setPanier([]);
    setRemise("0");
    setMontantPaye("");
    setErreur("");
    setSucces("");
  }

  function ajouterProduit(produit: Produit) {
    setErreur("");
    setSucces("");

    setPanier((ancien) => {
      const existant = ancien.find((l) => l.produit.id === produit.id);

      if (existant) {
        return ancien.map((l) =>
          l.produit.id === produit.id
            ? { ...l, quantite: l.quantite + 1 }
            : l
        );
      }

      return [
        ...ancien,
        {
          produit,
          quantite: 1,
          prix_unitaire: nombre(produit.prix_achat),
        },
      ];
    });
  }

  function modifierLigne(
    produitId: string,
    champ: "quantite" | "prix_unitaire",
    valeur: string
  ) {
    const parsed = Number(valeur);

    if (!Number.isFinite(parsed) || parsed < 0) return;
    if (champ === "quantite" && parsed <= 0) return;

    setPanier((ancien) =>
      ancien.map((ligne) =>
        ligne.produit.id === produitId
          ? {
              ...ligne,
              [champ]:
                champ === "quantite"
                  ? Math.round(parsed * 1000) / 1000
                  : Math.round(parsed * 100) / 100,
            }
          : ligne
      )
    );
  }

  async function enregistrerAchat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!fournisseur.trim()) {
      setErreur("Le nom du fournisseur est obligatoire.");
      return;
    }

    if (panier.length === 0) {
      setErreur("Ajoute au moins un produit à l'achat.");
      return;
    }

    if (remiseNombre > sousTotal) {
      setErreur("La remise ne peut pas dépasser le sous-total.");
      return;
    }

    if (payeNombre > total) {
      setErreur("Le paiement ne peut pas dépasser le total.");
      return;
    }

    setEnregistrement(true);

    try {
      const lignes = panier.map((ligne) => ({
        produit_id: ligne.produit.id,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
      }));

      const { data, error } = await supabase.rpc(
        "cosmetique_enregistrer_achat",
        {
          p_etablissement_id: establishmentId,
          p_fournisseur: fournisseur.trim(),
          p_telephone_fournisseur: telephone.trim() || null,
          p_numero_facture: numeroFacture.trim() || null,
          p_devise: devise,
          p_remise: remiseNombre,
          p_montant_paye: payeNombre,
          p_mode_paiement: modePaiement,
          p_lignes: lignes,
          p_notes: notes.trim() || null,
        }
      );

      if (error) throw error;

      const resultat = data as
        | {
            success?: boolean;
            message?: string;
            numero_achat?: string;
            total?: number;
            reste_a_payer?: number;
          }
        | null;

      if (!resultat || resultat.success !== true) {
        throw new Error(
          resultat?.message || "La base de données n'a pas confirmé l'achat."
        );
      }

      setSucces(
        `Approvisionnement enregistré : ${resultat.numero_achat ?? ""}\n` +
          `Total : ${argent(nombre(resultat.total), devise)}\n` +
          `Reste à payer : ${argent(nombre(resultat.reste_a_payer), devise)}`
      );

      setPanier([]);
      setFournisseur("");
      setTelephone("");
      setNumeroFacture("");
      setRemise("0");
      setMontantPaye("");
      setModePaiement("cash");
      setNotes("");

      await Promise.all([chargerProduits(), chargerAchats()]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer l'achat. Vérifie les droits et la fonction SQL."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function ouvrirDetail(achat: Achat) {
    setAchatDetail(achat);
    setLignesDetail([]);
    setChargementDetail(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_lignes_achat")
        .select(
          "id,nom_produit,unite,quantite,prix_unitaire,total_ligne,devise"
        )
        .eq("achat_id", achat.id)
        .eq("etablissement_id", establishmentId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setLignesDetail((data ?? []) as LigneAchat[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger le détail de cet achat."
      );
    } finally {
      setChargementDetail(false);
    }
  }

  function echapperHTML(texte: string): string {
    return texte.replace(/[&<>"']/g, (c) => {
      const table: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return table[c];
    });
  }

  function imprimerAchat(achat: Achat, lignes: LigneAchat[]) {
    const fenetre = window.open("", "_blank", "width=850,height=700");

    if (!fenetre) {
      setErreur("Autorise les fenêtres contextuelles pour imprimer.");
      return;
    }

    const contenu = lignes
      .map(
        (l) => `
          <tr>
            <td>${echapperHTML(l.nom_produit)}</td>
            <td>${nombre(l.quantite)} ${echapperHTML(l.unite)}</td>
            <td>${argent(nombre(l.prix_unitaire), achat.devise)}</td>
            <td>${argent(nombre(l.total_ligne), achat.devise)}</td>
          </tr>`
      )
      .join("");

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Achat ${echapperHTML(achat.numero_achat)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #171717; }
          h1 { color: #c62828; }
          table { border-collapse: collapse; width: 100%; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 9px; text-align: left; }
          th { background: #f5f5f5; }
          .total { text-align: right; margin-top: 22px; line-height: 1.9; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h1>JM GESTION — MAISON COSMÉTIQUE</h1>
        <h2>Fiche d'approvisionnement</h2>
        <p><strong>Numéro :</strong> ${echapperHTML(achat.numero_achat)}</p>
        <p><strong>Date :</strong> ${echapperHTML(dateTexte(achat.created_at))}</p>
        <p><strong>Fournisseur :</strong> ${echapperHTML(achat.fournisseur)}</p>
        <p><strong>Téléphone :</strong> ${echapperHTML(achat.telephone_fournisseur || "—")}</p>
        <p><strong>Facture fournisseur :</strong> ${echapperHTML(achat.numero_facture || "—")}</p>
        <table>
          <thead><tr><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead>
          <tbody>${contenu}</tbody>
        </table>
        <div class="total">
          <div>Sous-total : ${argent(nombre(achat.sous_total), achat.devise)}</div>
          <div>Remise : ${argent(nombre(achat.remise), achat.devise)}</div>
          <h3>Total : ${argent(nombre(achat.total), achat.devise)}</h3>
          <div>Payé : ${argent(nombre(achat.montant_paye), achat.devise)}</div>
          <div>Reste à payer : ${argent(nombre(achat.reste_a_payer), achat.devise)}</div>
          <div>Statut : ${echapperHTML(achat.statut)}</div>
        </div>
        <p>${echapperHTML(achat.notes || "")}</p>
        <button onclick="window.print()">Imprimer</button>
      </body>
      </html>
    `);

    fenetre.document.close();
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Achats et approvisionnement</h1>
          <div style={styles.subtitle}>
            Maison cosmétique · Fournisseurs, entrées de stock et factures
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onBack && (
            <button
              style={{ ...styles.button, ...styles.light }}
              onClick={onBack}
            >
              ← Retour
            </button>
          )}
          <button
            style={{ ...styles.button, ...styles.light }}
            onClick={() => void chargerDonnees()}
            disabled={chargement || enregistrement}
          >
            ↻ Actualiser
          </button>
        </div>
      </div>

      <div style={styles.grid}>
        <div style={styles.stat}>
          <div style={styles.labelStat}>Achats enregistrés</div>
          <div style={styles.valueStat}>{achats.length}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.labelStat}>Achats du jour</div>
          <div style={styles.valueStat}>{achatsDuJour.length}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.labelStat}>Total des achats ({devise})</div>
          <div style={styles.valueStat}>{argent(totalAchats, devise)}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.labelStat}>Dette fournisseur ({devise})</div>
          <div style={styles.valueStat}>{argent(totalReste, devise)}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <button
          style={{
            ...styles.button,
            ...(onglet === "nouveau" ? styles.primary : styles.light),
          }}
          onClick={() => setOnglet("nouveau")}
        >
          + Nouvel achat
        </button>
        <button
          style={{
            ...styles.button,
            ...(onglet === "historique" ? styles.primary : styles.light),
          }}
          onClick={() => setOnglet("historique")}
        >
          Historique des achats
        </button>
      </div>

      {erreur && (
        <div role="alert" style={{ ...styles.message, color: rouge }}>
          {erreur}
          <button
            style={{ ...styles.button, ...styles.light, marginLeft: 10 }}
            onClick={() => setErreur("")}
          >
            Fermer
          </button>
        </div>
      )}

      {succes && (
        <div
          role="status"
          style={{
            ...styles.message,
            color: "#176b36",
            borderColor: "#bde5ca",
            background: "#f0fff4",
          }}
        >
          <strong>Achat enregistré</strong>
          {"\n"}
          {succes}
          <button
            style={{ ...styles.button, ...styles.light, marginTop: 10 }}
            onClick={() => setSucces("")}
          >
            Fermer
          </button>
        </div>
      )}

      {chargement ? (
        <section style={styles.panel}>Chargement des achats et produits…</section>
      ) : onglet === "nouveau" ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))",
            gap: 18,
            alignItems: "start",
          }}
        >
          <section style={styles.panel}>
            <h2 style={styles.panelTitle}>1. Sélectionner les produits reçus</h2>

            <div style={{ ...styles.field, marginBottom: 12 }}>
              <label style={styles.label}>Devise de l'achat</label>
              <select
                style={styles.input}
                value={devise}
                onChange={(e) => changerDevise(e.target.value as Devise)}
              >
                <option value="CDF">Franc congolais (CDF)</option>
                <option value="USD">Dollar américain (USD)</option>
              </select>
            </div>

            <div style={{ ...styles.field, marginBottom: 14 }}>
              <label style={styles.label}>Rechercher un produit</label>
              <input
                style={styles.input}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, référence, catégorie…"
              />
            </div>

            {produitsFiltres.length === 0 ? (
              <p style={styles.muted}>
                Aucun produit trouvé dans cette devise. Crée d'abord le produit
                dans le module Produits cosmétiques.
              </p>
            ) : (
              <div style={{ display: "grid", gap: 9 }}>
                {produitsFiltres.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      border: "1px solid #eee",
                      borderRadius: 9,
                      padding: 12,
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      alignItems: "center",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong>{p.nom}</strong>
                      <div style={styles.muted}>
                        {p.reference ? `Réf. ${p.reference} · ` : ""}
                        {p.categorie || "Sans catégorie"}
                      </div>
                      <div style={{ fontSize: 13, marginTop: 5 }}>
                        Stock actuel : {p.quantite} {p.unite}
                      </div>
                      <div style={{ fontSize: 13 }}>
                        Prix d'achat actuel : {argent(nombre(p.prix_achat), devise)}
                      </div>
                    </div>
                    <button
                      style={{ ...styles.button, ...styles.primary, flexShrink: 0 }}
                      onClick={() => ajouterProduit(p)}
                    >
                      Ajouter
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={styles.panel}>
            <h2 style={styles.panelTitle}>2. Informations de l'achat</h2>

            <form onSubmit={enregistrerAchat}>
              <div style={{ display: "grid", gap: 12 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Nom du fournisseur *</label>
                  <input
                    required
                    maxLength={150}
                    style={styles.input}
                    value={fournisseur}
                    onChange={(e) => setFournisseur(e.target.value)}
                    placeholder="Nom du fournisseur"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Téléphone du fournisseur</label>
                  <input
                    maxLength={40}
                    style={styles.input}
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="+243…"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Numéro de facture fournisseur</label>
                  <input
                    maxLength={100}
                    style={styles.input}
                    value={numeroFacture}
                    onChange={(e) => setNumeroFacture(e.target.value)}
                    placeholder="Référence de la facture"
                  />
                </div>
              </div>

              <h3 style={{ fontSize: 15, margin: "22px 0 12px" }}>
                Produits de l'approvisionnement
              </h3>

              {panier.length === 0 ? (
                <p style={styles.muted}>
                  Ajoute des produits depuis la liste à gauche.
                </p>
              ) : (
                <div style={styles.tableWrap}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Produit</th>
                        <th style={styles.th}>Quantité</th>
                        <th style={styles.th}>Prix unitaire</th>
                        <th style={styles.th}>Total</th>
                        <th style={styles.th}>Retirer</th>
                      </tr>
                    </thead>
                    <tbody>
                      {panier.map((ligne) => (
                        <tr key={ligne.produit.id}>
                          <td style={styles.td}>
                            <strong>{ligne.produit.nom}</strong>
                            <div style={styles.muted}>{ligne.produit.unite}</div>
                          </td>
                          <td style={styles.td}>
                            <input
                              aria-label={`Quantité de ${ligne.produit.nom}`}
                              style={{ ...styles.input, minWidth: 80 }}
                              type="number"
                              min="0.001"
                              step="0.001"
                              required
                              value={ligne.quantite}
                              onChange={(e) =>
                                modifierLigne(
                                  ligne.produit.id,
                                  "quantite",
                                  e.target.value
                                )
                              }
                            />
                          </td>
                          <td style={styles.td}>
                            <input
                              aria-label={`Prix d'achat de ${ligne.produit.nom}`}
                              style={{ ...styles.input, minWidth: 100 }}
                              type="number"
                              min="0"
                              step="0.01"
                              required
                              value={ligne.prix_unitaire}
                              onChange={(e) =>
                                modifierLigne(
                                  ligne.produit.id,
                                  "prix_unitaire",
                                  e.target.value
                                )
                              }
                            />
                          </td>
                          <td style={styles.td}>
                            {argent(
                              ligne.quantite * ligne.prix_unitaire,
                              devise
                            )}
                          </td>
                          <td style={styles.td}>
                            <button
                              type="button"
                              style={{
                                ...styles.button,
                                ...styles.danger,
                                padding: "5px 9px",
                              }}
                              onClick={() =>
                                setPanier((ancien) =>
                                  ancien.filter(
                                    (l) => l.produit.id !== ligne.produit.id
                                  )
                                )
                              }
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Remise ({devise})</label>
                  <input
                    style={styles.input}
                    type="number"
                    min="0"
                    max={sousTotal}
                    step="0.01"
                    value={remise}
                    onChange={(e) => setRemise(e.target.value)}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Mode de paiement</label>
                  <select
                    style={styles.input}
                    value={modePaiement}
                    onChange={(e) => setModePaiement(e.target.value)}
                  >
                    <option value="cash">Espèces</option>
                    <option value="mobile_money">Mobile Money</option>
                    <option value="banque">Banque</option>
                    <option value="credit">Crédit fournisseur</option>
                    <option value="virement">Virement</option>
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Montant payé ({devise})</label>
                  <input
                    style={styles.input}
                    type="number"
                    min="0"
                    max={total}
                    step="0.01"
                    value={montantPaye}
                    onChange={(e) => setMontantPaye(e.target.value)}
                    placeholder="0"
                  />
                  <button
                    type="button"
                    style={{
                      ...styles.button,
                      ...styles.light,
                      alignSelf: "flex-start",
                    }}
                    onClick={() => setMontantPaye(String(total))}
                  >
                    Paiement intégral
                  </button>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Notes</label>
                  <textarea
                    style={{ ...styles.input, minHeight: 65, resize: "vertical" }}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observations sur la facture ou la livraison…"
                  />
                </div>
              </div>

              <div
                style={{
                  background: "#f8f8f8",
                  borderRadius: 9,
                  padding: 14,
                  marginTop: 18,
                  lineHeight: 2,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Sous-total</span>
                  <strong>{argent(sousTotal, devise)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Remise</span>
                  <strong>- {argent(remiseNombre, devise)}</strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderTop: "1px solid #ddd",
                    paddingTop: 7,
                    fontSize: 18,
                  }}
                >
                  <strong>Total</strong>
                  <strong style={{ color: rouge }}>{argent(total, devise)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Montant payé</span>
                  <strong>{argent(payeNombre, devise)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Dette fournisseur</span>
                  <strong>{argent(reste, devise)}</strong>
                </div>
              </div>

              <div
                style={{
                  background: "#fff7e6",
                  border: "1px solid #ffe0a3",
                  borderRadius: 8,
                  padding: 10,
                  marginTop: 14,
                  fontSize: 12,
                  color: "#775500",
                }}
              >
                Attention : valider cet achat augmentera réellement les stocks.
                Vérifie le fournisseur, les produits, les quantités et les prix
                avant de confirmer.
              </div>

              <button
                type="submit"
                disabled={enregistrement || panier.length === 0}
                style={{
                  ...styles.button,
                  ...styles.primary,
                  width: "100%",
                  marginTop: 14,
                  padding: 14,
                  opacity: enregistrement || panier.length === 0 ? 0.6 : 1,
                }}
              >
                {enregistrement
                  ? "Enregistrement de l'achat…"
                  : "Valider l'achat et augmenter le stock"}
              </button>
            </form>
          </section>
        </div>
      ) : (
        <section style={styles.panel}>
          <h2 style={styles.panelTitle}>Historique des approvisionnements</h2>

          {achats.length === 0 ? (
            <p style={styles.muted}>Aucun achat enregistré pour le moment.</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Numéro</th>
                    <th style={styles.th}>Fournisseur</th>
                    <th style={styles.th}>Total</th>
                    <th style={styles.th}>Payé</th>
                    <th style={styles.th}>Reste</th>
                    <th style={styles.th}>Statut</th>
                    <th style={styles.th}>Détails</th>
                  </tr>
                </thead>
                <tbody>
                  {achats.map((achat) => (
                    <tr key={achat.id}>
                      <td style={styles.td}>{dateTexte(achat.created_at)}</td>
                      <td style={styles.td}>{achat.numero_achat}</td>
                      <td style={styles.td}>{achat.fournisseur}</td>
                      <td style={styles.td}>
                        {argent(nombre(achat.total), achat.devise)}
                      </td>
                      <td style={styles.td}>
                        {argent(nombre(achat.montant_paye), achat.devise)}
                      </td>
                      <td style={styles.td}>
                        {argent(nombre(achat.reste_a_payer), achat.devise)}
                      </td>
                      <td style={styles.td}>{achat.statut}</td>
                      <td style={styles.td}>
                        <button
                          style={{ ...styles.button, ...styles.light }}
                          onClick={() => void ouvrirDetail(achat)}
                        >
                          Voir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {achatDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Détail de l'achat"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,.55)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
          onClick={() => setAchatDetail(null)}
        >
          <div
            style={{
              ...styles.panel,
              width: "min(900px, 100%)",
              maxHeight: "90vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h2 style={styles.panelTitle}>Détail de l'approvisionnement</h2>
                <div style={styles.muted}>
                  {achatDetail.numero_achat} · {dateTexte(achatDetail.created_at)}
                </div>
              </div>
              <button
                style={{ ...styles.button, ...styles.light }}
                onClick={() => setAchatDetail(null)}
              >
                Fermer
              </button>
            </div>

            <p><strong>Fournisseur :</strong> {achatDetail.fournisseur}</p>
            <p><strong>Téléphone :</strong> {achatDetail.telephone_fournisseur || "—"}</p>
            <p><strong>Facture :</strong> {achatDetail.numero_facture || "—"}</p>

            {chargementDetail ? (
              <p>Chargement des lignes…</p>
            ) : lignesDetail.length === 0 ? (
              <p style={styles.muted}>Aucune ligne trouvée.</p>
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
                    {lignesDetail.map((ligne) => (
                      <tr key={ligne.id}>
                        <td style={styles.td}>{ligne.nom_produit}</td>
                        <td style={styles.td}>{ligne.quantite} {ligne.unite}</td>
                        <td style={styles.td}>
                          {argent(nombre(ligne.prix_unitaire), achatDetail.devise)}
                        </td>
                        <td style={styles.td}>
                          {argent(nombre(ligne.total_ligne), achatDetail.devise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div
              style={{
                background: "#f8f8f8",
                borderRadius: 9,
                padding: 14,
                marginTop: 16,
                lineHeight: 1.9,
              }}
            >
              <div>Sous-total : {argent(nombre(achatDetail.sous_total), achatDetail.devise)}</div>
              <div>Remise : {argent(nombre(achatDetail.remise), achatDetail.devise)}</div>
              <div><strong>Total : {argent(nombre(achatDetail.total), achatDetail.devise)}</strong></div>
              <div>Payé : {argent(nombre(achatDetail.montant_paye), achatDetail.devise)}</div>
              <div>Reste : {argent(nombre(achatDetail.reste_a_payer), achatDetail.devise)}</div>
              <div>Statut : {achatDetail.statut}</div>
              {achatDetail.notes && <div>Notes : {achatDetail.notes}</div>}
            </div>

            <button
              style={{ ...styles.button, ...styles.primary, marginTop: 14 }}
              disabled={chargementDetail || lignesDetail.length === 0}
              onClick={() => imprimerAchat(achatDetail, lignesDetail)}
            >
              Imprimer la fiche d'achat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
